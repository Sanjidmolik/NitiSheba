import crypto from 'node:crypto';
import express, { type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { authenticateBearer, requireRole, type AuthenticatedRequest } from './accounts/auth.ts';
import { db, writeAuditLog } from './common/db.ts';
import { createNotification } from './common/notifications.ts';
import { createRateLimiter } from './common/rateLimit.ts';
import { resolveConfinedFile, VERIFICATION_STORAGE_DIR, verificationDocumentUpload } from './common/storage.ts';

type VerificationType = 'identity' | 'landlord' | 'mediator';
const validTypes: VerificationType[] = ['identity', 'landlord', 'mediator'];
const sha = (value: string) => crypto.createHash('sha256').update(value).digest('hex');

async function sendSms(phone: string, code: string): Promise<boolean> {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_PHONE_NUMBER;
  if (!sid || !token || !from) return false;
  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ To: phone, From: from, Body: `Your NitiSheba phone verification code is ${code}. It expires in 5 minutes.` }),
  });
  return response.ok;
}

export function createVerificationRouter(): express.Router {
  const router = express.Router();
  const otpLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 5, message: 'Too many verification code requests. Try again later.' });

  router.get('/verification/me', authenticateBearer, (req: AuthenticatedRequest, res: Response) => {
    const applications = db.prepare(`
      SELECT id, verification_type, status, nid_number, submitted_notes, rejection_reason, created_at, updated_at, reviewed_at
      FROM verification_applications WHERE user_id = ?
      ORDER BY created_at DESC
    `).all(req.user!.id);
    const profile = db.prepare('SELECT email_verified FROM user_profiles WHERE user_id = ?')
      .get(req.user!.id) as { email_verified: number } | undefined;
    const phone = db.prepare('SELECT verified_at FROM phone_verification_status WHERE user_id = ?')
      .get(req.user!.id) as { verified_at: string | null } | undefined;
    res.json({
      emailVerified: Boolean(profile?.email_verified),
      phoneVerified: Boolean(phone?.verified_at),
      applications,
    });
  });

  router.post('/verification/phone/request', authenticateBearer, otpLimiter, async (req: AuthenticatedRequest, res: Response) => {
    let phone = String(req.user!.phone || '').replace(/[^\d+]/g, '');
    if (/^01[3-9]\d{8}$/.test(phone)) phone = `+88${phone}`;
    if (!/^\+8801[3-9]\d{8}$/.test(phone)) {
      res.status(400).json({ error: 'Add a valid Bangladesh mobile number in +8801XXXXXXXXX format to your profile first.' });
      return;
    }
    const code = String(crypto.randomInt(100000, 1000000));
    const expires = new Date(Date.now() + 5 * 60 * 1000).toISOString();
    const now = new Date().toISOString();
    db.prepare(`INSERT INTO phone_verification_codes (user_id, code_hash, expires_at, attempts, created_at)
      VALUES (?, ?, ?, 0, ?) ON CONFLICT(user_id) DO UPDATE SET code_hash=excluded.code_hash,
      expires_at=excluded.expires_at, attempts=0, created_at=excluded.created_at`)
      .run(req.user!.id, sha(code), expires, now);

    try {
      const sent = await sendSms(phone, code);
      if (!sent && process.env.NODE_ENV === 'production') {
        db.prepare('DELETE FROM phone_verification_codes WHERE user_id = ?').run(req.user!.id);
        res.status(503).json({ error: 'SMS verification is not configured. Contact the platform administrator.' });
        return;
      }
      res.json({
        message: sent ? 'SMS verification code sent. It expires in 5 minutes.' : 'Development verification code generated. It expires in 5 minutes.',
        previewCode: process.env.NODE_ENV === 'production' ? undefined : code,
      });
    } catch {
      res.status(502).json({ error: 'SMS provider could not send the verification code.' });
    }
  });

  router.post('/verification/phone/confirm', authenticateBearer, (req: AuthenticatedRequest, res: Response) => {
    const code = String(req.body?.code || '').trim();
    const row = db.prepare('SELECT code_hash, expires_at, attempts FROM phone_verification_codes WHERE user_id = ?')
      .get(req.user!.id) as { code_hash: string; expires_at: string; attempts: number } | undefined;
    if (!row || new Date(row.expires_at).getTime() < Date.now() || row.attempts >= 5) {
      res.status(400).json({ error: 'Code expired or unavailable. Request a new code.' });
      return;
    }
    if (!/^\d{6}$/.test(code) || sha(code) !== row.code_hash) {
      db.prepare('UPDATE phone_verification_codes SET attempts = attempts + 1 WHERE user_id = ?').run(req.user!.id);
      res.status(400).json({ error: 'Invalid verification code.' });
      return;
    }
    const now = new Date().toISOString();
    db.prepare('INSERT INTO phone_verification_status (user_id, verified_at) VALUES (?, ?)\n      ON CONFLICT(user_id) DO UPDATE SET verified_at=excluded.verified_at').run(req.user!.id, now);
    db.prepare('DELETE FROM phone_verification_codes WHERE user_id = ?').run(req.user!.id);
    writeAuditLog({ actorId: req.user!.id, action: 'PHONE_VERIFIED', entityType: 'users', entityId: req.user!.id, details: 'Phone number ownership verified using OTP.' });
    res.json({ phoneVerified: true });
  });

  router.post('/verification/applications/:type', authenticateBearer, (req: AuthenticatedRequest, res: Response) => {
    const type = String(req.params.type) as VerificationType;
    if (!validTypes.includes(type)) {
      res.status(400).json({ error: 'Unsupported verification type.' });
      return;
    }
    if (type === 'landlord' && req.user!.role !== 'landlord') {
      res.status(403).json({ error: 'Only landlord accounts can submit property ownership verification.' });
      return;
    }
    if (type === 'mediator' && req.user!.role !== 'mediator') {
      res.status(403).json({ error: 'Only mediator accounts can submit professional verification.' });
      return;
    }
    verificationDocumentUpload.single('document')(req, res, (uploadError: unknown) => {
      if (uploadError) {
        res.status(400).json({ error: uploadError instanceof Error ? uploadError.message : 'Document upload failed.' });
        return;
      }
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'A supporting document (PDF, JPG, PNG or WEBP; max 5 MB) is required.' });
        return;
      }
      const nid = String(req.body?.nid_number || '').trim();
      const notes = String(req.body?.notes || '').trim().slice(0, 1000);
      if (type === 'identity' && !/^(?:\d{10}|\d{13}|\d{17})$/.test(nid.replace(/\s/g, ''))) {
        fs.unlink(file.path, () => undefined);
        res.status(400).json({ error: 'Enter a valid 10–17 digit NID number.' });
        return;
      }
      const existing = db.prepare(`SELECT id FROM verification_applications
        WHERE user_id = ? AND verification_type = ? AND status IN ('pending', 'approved')`).get(req.user!.id, type);
      if (existing) {
        fs.unlink(file.path, () => undefined);
        res.status(409).json({ error: 'You already have a pending application of this type.' });
        return;
      }
      const now = new Date().toISOString();
      const result = db.prepare(`INSERT INTO verification_applications
        (user_id, verification_type, status, nid_number, document_filename, document_original_name,
         document_mime_type, document_size_bytes, submitted_notes, created_at, updated_at)
        VALUES (?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(req.user!.id, type, type === 'identity' ? `${'*'.repeat(Math.max(0, nid.replace(/\s/g, '').length - 4))}${nid.replace(/\s/g, '').slice(-4)}` : '', file.filename, file.originalname.slice(0, 200),
          file.mimetype, file.size, notes, now, now);
      writeAuditLog({ actorId: req.user!.id, action: 'VERIFICATION_SUBMITTED', entityType: 'verification_applications',
        entityId: Number(result.lastInsertRowid), details: `Submitted ${type} verification application.` });
      res.status(201).json({ ok: true, message: 'Verification application submitted for admin review.' });
    });
  });

  router.get('/admin/verifications', authenticateBearer, requireRole('admin'), (_req: AuthenticatedRequest, res: Response) => {
    const applications = db.prepare(`
      SELECT v.*, u.full_name, u.email, u.phone, u.role
      FROM verification_applications v JOIN users u ON u.id = v.user_id
      ORDER BY CASE v.status WHEN 'pending' THEN 0 WHEN 'rejected' THEN 1 ELSE 2 END, v.created_at DESC
    `).all();
    res.json({ applications });
  });

  router.get('/admin/verifications/:id/document', authenticateBearer, requireRole('admin'), (req: AuthenticatedRequest, res: Response) => {
    const app = db.prepare('SELECT document_filename, document_original_name, document_mime_type FROM verification_applications WHERE id = ?')
      .get(Number(req.params.id)) as { document_filename: string; document_original_name: string; document_mime_type: string } | undefined;
    if (!app) { res.status(404).json({ error: 'Verification document not found.' }); return; }
    const filePath = resolveConfinedFile(VERIFICATION_STORAGE_DIR, app.document_filename);
    if (!filePath) { res.status(404).json({ error: 'Stored verification document is unavailable.' }); return; }
    res.setHeader('Content-Type', app.document_mime_type);
    res.setHeader('Content-Disposition', `inline; filename="${path.basename(app.document_original_name).replace(/["\r\n]/g, '')}"`);
    fs.createReadStream(filePath).pipe(res);
  });

  router.patch('/admin/verifications/:id/review', authenticateBearer, requireRole('admin'), (req: AuthenticatedRequest, res: Response) => {
    const id = Number(req.params.id);
    const status = String(req.body?.status || '');
    const reason = String(req.body?.rejection_reason || '').trim().slice(0, 500);
    if (!['approved', 'rejected'].includes(status) || (status === 'rejected' && reason.length < 3)) {
      res.status(400).json({ error: 'Choose approve, or provide a rejection reason.' });
      return;
    }
    const application = db.prepare('SELECT * FROM verification_applications WHERE id = ?').get(id) as
      | { id: number; user_id: number; verification_type: VerificationType; status: string; nid_number: string } | undefined;
    if (!application) { res.status(404).json({ error: 'Application not found.' }); return; }
    if (application.status !== 'pending') { res.status(409).json({ error: 'This application has already been reviewed.' }); return; }
    const now = new Date().toISOString();
    db.prepare(`UPDATE verification_applications SET status=?, rejection_reason=?, reviewed_by=?, reviewed_at=?, updated_at=? WHERE id=?`)
      .run(status, status === 'rejected' ? reason : '', req.user!.id, now, now, id);
    if (status === 'approved' && application.verification_type === 'identity') {
      db.prepare(`UPDATE users SET nid_number = CASE WHEN ? <> '' THEN ? ELSE nid_number END, updated_at=? WHERE id=?`)
        .run(application.nid_number, application.nid_number, now, application.user_id);
    }
    if (application.verification_type === 'mediator') {
      db.prepare('UPDATE mediators SET verification_status = ?, verified_by = ?, verified_at = ? WHERE user_id = ?')
        .run(status === 'approved' ? 'verified' : 'pending', req.user!.id, status === 'approved' ? now : null, application.user_id);
    }
    createNotification({
      userId: application.user_id,
      titleEn: `Your ${application.verification_type} verification was ${status}`,
      titleBn: `আপনার ${application.verification_type} যাচাইকরণ ${status === 'approved' ? 'অনুমোদিত' : 'প্রত্যাখ্যাত'} হয়েছে`,
      bodyEn: status === 'approved' ? 'Your verification has been approved by NitiSheba administration.' : `Your application was rejected: ${reason}`,
      bodyBn: status === 'approved' ? 'নীতিসেবা প্রশাসন আপনার যাচাইকরণ অনুমোদন করেছে।' : `আপনার আবেদন প্রত্যাখ্যান হয়েছে: ${reason}`,
      linkTab: 'profile',
      referenceId: id,
    });
    writeAuditLog({ actorId: req.user!.id, action: `VERIFICATION_${status.toUpperCase()}`, entityType: 'verification_applications',
      entityId: id, details: `Reviewed ${application.verification_type} verification for user #${application.user_id}: ${status}${reason ? ` (${reason})` : ''}.` });
    res.json({ ok: true });
  });

  return router;
}
