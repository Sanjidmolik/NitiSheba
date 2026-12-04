import crypto from 'node:crypto';
import express, { type Request, type Response } from 'express';
import { db, hashPassword, verifyPassword, writeAuditLog } from '../common/db.ts';
import { createRateLimiter } from '../common/rateLimit.ts';
import {
  authenticateBearer,
  createSession,
  deleteSessionByHash,
  getAdminBootstrapStatus,
  getUserById,
  verifyAdminCredential,
  type AuthenticatedRequest,
} from './auth.ts';


const hashVerificationCode = (code: string) => crypto.createHash('sha256').update(code).digest('hex');

async function deliverVerificationEmail(email: string, name: string, code: string): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.VERIFICATION_EMAIL_FROM;
  if (!apiKey || !from) return false;
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from,
      to: [email],
      subject: 'Your NitiSheba verification code',
      html: `<div style="font-family:Arial,sans-serif"><h2>NitiSheba email verification</h2><p>Hello ${name.replace(/[<>&"]/g, '')},</p><p>Your verification code is:</p><div style="font-size:28px;font-weight:bold;letter-spacing:6px">${code}</div><p>This code expires in 10 minutes. Do not share it with anyone.</p></div>`,
    }),
  });
  return response.ok;
}

export function createAccountsRouter(): express.Router {
  const router = express.Router();
  const authRateLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 30,
    message: 'Too many authentication attempts. Please wait a minute and retry.',
  });

  router.get('/auth/bootstrap-status', (_req: Request, res: Response) => {
    res.json(getAdminBootstrapStatus());
  });

  router.post('/auth/claim-admin', authRateLimiter, (req: Request, res: Response) => {
    const status = getAdminBootstrapStatus();
    if (!status.needsClaim) {
      res.status(409).json({ error: 'Administrator access is already configured.' });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const fullName =
      typeof req.body?.full_name === 'string' && req.body.full_name.trim()
        ? req.body.full_name.trim()
        : 'NitiSheba System Administrator';
    if (password.length < 8) {
      res.status(400).json({ error: 'Admin password must be at least 8 characters.' });
      return;
    }

    const existingAdmin = db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get();
    if (existingAdmin) {
      res.status(409).json({ error: 'Administrator already claimed.' });
      return;
    }

    const now = new Date().toISOString();
    const insertedId = Number(
      db
        .prepare(
          `INSERT INTO users (full_name, email, phone, nid_number, password_hash, role, preferred_language, is_active, created_at, updated_at)
           VALUES (?, ?, ?, '', ?, 'admin', 'en', 1, ?, ?)`
        )
        .run(fullName, 'admin@nitisheba.bd', '+8801700000000', hashPassword(password), now, now).lastInsertRowid
    );

    db.prepare('INSERT INTO user_profiles (user_id, email_verified, updated_at) VALUES (?, 1, ?)').run(insertedId, now);
    writeAuditLog({
      actorId: insertedId,
      action: 'ADMIN_CLAIMED',
      entityType: 'users',
      entityId: insertedId,
      details: 'Initial Administrator access claimed via bootstrap flow.',
    });

    const user = getUserById(insertedId)!;
    const token = createSession(user.id);
    res.status(201).json({ token, user });
  });

  router.post('/auth/admin-login', authRateLimiter, (req: Request, res: Response) => {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    if (!passcode) {
      res.status(400).json({ error: 'Admin passcode is required.' });
      return;
    }
    const status = getAdminBootstrapStatus();
    if (status.needsClaim) {
      res.status(400).json({ error: 'Admin access has not been claimed yet. Complete first-run setup first.' });
      return;
    }
    const adminUser = verifyAdminCredential(passcode);
    if (!adminUser) {
      res.status(401).json({ error: 'Invalid administrator passcode.' });
      return;
    }
    writeAuditLog({
      actorId: adminUser.id,
      action: 'ADMIN_LOGIN',
      entityType: 'users',
      entityId: adminUser.id,
      details: 'Administrator signed into governance console.',
    });
    const token = createSession(adminUser.id);
    res.json({ token, user: adminUser });
  });

  router.post('/auth/register', authRateLimiter, (req: Request, res: Response) => {
    const fullName = typeof req.body?.full_name === 'string' ? req.body.full_name.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    const nidNumber = typeof req.body?.nid_number === 'string' ? req.body.nid_number.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const role = req.body?.role;
    const preferredLang = req.body?.preferred_language === 'bn' ? 'bn' : 'en';

    if (!fullName || fullName.length < 2) {
      res.status(400).json({ error: 'Full name is required.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (!phone || phone.length < 8) {
      res.status(400).json({ error: 'A valid contact phone number is required.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }
    if (!['tenant', 'landlord', 'mediator'].includes(role)) {
      res.status(403).json({ error: 'Selected registration role is not permitted.' });
      return;
    }

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    if (role === 'mediator') {
      const licenseNo = typeof req.body?.license_no === 'string' ? req.body.license_no.trim() : '';
      const specialization = typeof req.body?.specialization === 'string' ? req.body.specialization.trim() : '';
      const organization = typeof req.body?.organization === 'string' ? req.body.organization.trim() : '';
      if (!licenseNo || !specialization || !organization) {
        res.status(400).json({ error: 'Mediators must provide license number, specialization, and organization.' });
        return;
      }
    }

    const now = new Date().toISOString();

    const userId = Number(
      db
        .prepare(
          `INSERT INTO users (full_name, email, phone, nid_number, password_hash, role, preferred_language, is_active, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
        )
        .run(fullName, email, phone, nidNumber, hashPassword(password), role, preferredLang, now, now).lastInsertRowid
    );

    db.prepare(
      `INSERT INTO user_profiles (user_id, email_verified, verification_code, updated_at)
       VALUES (?, 0, NULL, ?)`
    ).run(userId, now);

    if (role === 'mediator') {
      db.prepare(
        `INSERT INTO mediators (user_id, license_no, specialization, organization, bio_en, bio_bn, verification_status, cases_resolved)
         VALUES (?, ?, ?, ?, ?, ?, 'pending', 0)`
      ).run(
        userId,
        String(req.body.license_no).trim(),
        String(req.body.specialization).trim(),
        String(req.body.organization).trim(),
        typeof req.body?.bio_en === 'string' ? req.body.bio_en.trim() : 'Legal and tenancy dispute mediator.',
        typeof req.body?.bio_bn === 'string' ? req.body.bio_bn.trim() : 'নিরপেক্ষ ভাড়া বিরোধ মধ্যস্থতাকারী।'
      );
    }

    writeAuditLog({
      actorId: userId,
      action: 'USER_REGISTERED',
      entityType: 'users',
      entityId: userId,
      details: `Registered new ${role} account (${email}).`,
    });

    const user = getUserById(userId)!;
    const token = createSession(user.id);
    res.status(201).json({
      token,
      user,
      verificationHint: 'Use the Profile section to complete email verification with your issued code.',
    });
  });

  router.post('/auth/login', authRateLimiter, (req: Request, res: Response) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as
      | { id: number; password_hash: string; role: string; is_active: number }
      | undefined;

    if (!row) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    if (!row.is_active) {
      res.status(403).json({ error: 'This account has been deactivated by an administrator.' });
      return;
    }
    if (row.role === 'admin') {
      const adminUser = verifyAdminCredential(password);
      if (!adminUser) {
        res.status(401).json({ error: 'Invalid administrator credentials.' });
        return;
      }
      const token = createSession(adminUser.id);
      res.json({ token, user: adminUser });
      return;
    }

    if (!verifyPassword(password, row.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const user = getUserById(row.id)!;
    const token = createSession(user.id);
    res.json({ token, user });
  });

  router.post('/auth/demo-signin', (req: Request, res: Response) => {
    const role = req.body?.role;
    const allowedDemoEmails: Record<string, string> = {
      tenant: 'tanvir.tenant@nitisheba.bd',
      landlord: 'farhana.landlord@nitisheba.bd',
      mediator: 'adv.mahmud@nitisheba.bd',
    };
    const email = allowedDemoEmails[role];
    if (!email) {
      res.status(400).json({ error: 'Sample sign-in is available only for Tenant, Landlord, or Mediator roles.' });
      return;
    }
    const row = db.prepare('SELECT id, is_active FROM users WHERE email = ?').get(email) as
      | { id: number; is_active: number }
      | undefined;
    if (!row || !row.is_active) {
      res.status(404).json({ error: 'Sample account unavailable.' });
      return;
    }
    const user = getUserById(row.id)!;
    const token = createSession(user.id);
    res.json({ token, user });
  });

  router.post('/auth/logout', authenticateBearer, (req: AuthenticatedRequest, res: Response) => {
    if (req.tokenHash) {
      deleteSessionByHash(req.tokenHash);
    }
    res.json({ ok: true });
  });

  router.get('/auth/me', authenticateBearer, (req: AuthenticatedRequest, res: Response) => {
    let mediatorProfile = null;
    if (req.user?.role === 'mediator') {
      mediatorProfile = db.prepare('SELECT * FROM mediators WHERE user_id = ?').get(req.user.id) ?? null;
    }
    res.json({ user: req.user, mediatorProfile });
  });

  // Password Reset Request & Confirm
  router.post('/auth/password-reset/request', authRateLimiter, (req: Request, res: Response) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!email) {
      res.status(400).json({ error: 'Email address is required.' });
      return;
    }
    const user = db.prepare("SELECT id, role FROM users WHERE email = ? AND role != 'admin'").get(email) as
      | { id: number; role: string }
      | undefined;

    if (!user) {
      // Return generic confirmation to prevent account enumeration
      res.json({ message: 'If an eligible account exists for this email, a reset token has been generated.' });
      return;
    }

    const resetToken = crypto.randomBytes(6).toString('hex').toUpperCase();
    const expires = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    db.prepare('UPDATE user_profiles SET password_reset_token = ?, reset_expires_at = ?, updated_at = ? WHERE user_id = ?')
      .run(resetToken, expires, new Date().toISOString(), user.id);

    writeAuditLog({
      actorId: user.id,
      action: 'PASSWORD_RESET_REQUESTED',
      entityType: 'users',
      entityId: user.id,
      details: 'Password reset token issued.',
    });

    res.json({
      message: 'Password reset code generated (valid for 30 minutes).',
      previewResetCode: process.env.NODE_ENV === 'production' ? undefined : resetToken,
    });
  });

  router.post('/auth/password-reset/confirm', authRateLimiter, (req: Request, res: Response) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const token = typeof req.body?.token === 'string' ? req.body.token.trim().toUpperCase() : '';
    const newPassword = typeof req.body?.new_password === 'string' ? req.body.new_password : '';

    if (!email || !token || newPassword.length < 8) {
      res.status(400).json({ error: 'Valid email, reset code, and new password (min 8 chars) are required.' });
      return;
    }

    const row = db.prepare(`
      SELECT u.id, up.password_reset_token, up.reset_expires_at
      FROM users u
      JOIN user_profiles up ON up.user_id = u.id
      WHERE u.email = ? AND u.role != 'admin'
    `).get(email) as { id: number; password_reset_token: string | null; reset_expires_at: string | null } | undefined;

    if (!row || !row.password_reset_token || row.password_reset_token !== token) {
      res.status(400).json({ error: 'Invalid password reset code.' });
      return;
    }
    if (!row.reset_expires_at || new Date(row.reset_expires_at).getTime() < Date.now()) {
      res.status(400).json({ error: 'Reset code has expired.' });
      return;
    }

    const now = new Date().toISOString();
    db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(hashPassword(newPassword), now, row.id);
    db.prepare('UPDATE user_profiles SET password_reset_token = NULL, reset_expires_at = NULL, updated_at = ? WHERE user_id = ?').run(now, row.id);
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(row.id);

    writeAuditLog({
      actorId: row.id,
      action: 'PASSWORD_RESET_COMPLETED',
      entityType: 'users',
      entityId: row.id,
      details: 'Password updated via reset token and existing sessions revoked.',
    });

    res.json({ ok: true, message: 'Password updated successfully. Please sign in.' });
  });

  // Email verification: hashed one-time code, expiry and attempt limit.
  router.post('/auth/verify-email/request', authenticateBearer, authRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
    const user = getUserById(req.user!.id)!;
    const code = String(crypto.randomInt(100000, 1000000));
    const now = new Date().toISOString();
    const expires = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    db.prepare(`INSERT INTO email_verification_codes (user_id, code_hash, expires_at, attempts, created_at)
      VALUES (?, ?, ?, 0, ?) ON CONFLICT(user_id) DO UPDATE SET code_hash=excluded.code_hash,
      expires_at=excluded.expires_at, attempts=0, created_at=excluded.created_at`)
      .run(user.id, hashVerificationCode(code), expires, now);
    try {
      const sent = await deliverVerificationEmail(user.email, user.full_name, code);
      if (!sent) {
        db.prepare('DELETE FROM email_verification_codes WHERE user_id = ?').run(user.id);
        res.status(503).json({ error: 'Email delivery is not configured. The verification code was not sent. Please contact the platform administrator.' });
        return;
      }
      res.json({ message: 'Verification code sent to your email. It expires in 10 minutes.' });
    } catch {
      db.prepare('DELETE FROM email_verification_codes WHERE user_id = ?').run(user.id);
      res.status(502).json({ error: 'Email provider could not send the verification code. Please try again later.' });
    }
  });

  router.post('/auth/verify-email/confirm', authenticateBearer, (req: AuthenticatedRequest, res: Response) => {
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    const row = db.prepare('SELECT code_hash, expires_at, attempts FROM email_verification_codes WHERE user_id = ?')
      .get(req.user!.id) as { code_hash: string; expires_at: string; attempts: number } | undefined;
    if (!row || new Date(row.expires_at).getTime() < Date.now() || row.attempts >= 5) {
      res.status(400).json({ error: 'Code expired or unavailable. Request a new code.' });
      return;
    }
    if (!/^\d{6}$/.test(code) || hashVerificationCode(code) !== row.code_hash) {
      db.prepare('UPDATE email_verification_codes SET attempts = attempts + 1 WHERE user_id = ?').run(req.user!.id);
      res.status(400).json({ error: 'Invalid verification code.' });
      return;
    }
    const now = new Date().toISOString();
    db.prepare('UPDATE user_profiles SET email_verified = 1, verification_code = NULL, updated_at = ? WHERE user_id = ?')
      .run(now, req.user!.id);
    db.prepare('DELETE FROM email_verification_codes WHERE user_id = ?').run(req.user!.id);
    writeAuditLog({ actorId: req.user!.id, action: 'EMAIL_VERIFIED', entityType: 'user_profiles', entityId: req.user!.id, details: 'User verified email address using expiring OTP.' });
    res.json({ user: getUserById(req.user!.id) });
  });

  router.get('/users/lookup', authenticateBearer, (req: AuthenticatedRequest, res: Response) => {
    const email = typeof req.query.email === 'string' ? req.query.email.trim().toLowerCase() : '';
    if (!email) {
      res.status(400).json({ error: 'Email query parameter is required.' });
      return;
    }
    const found = db.prepare(`
      SELECT id, full_name, email, phone, role
      FROM users
      WHERE email = ? AND is_active = 1 AND role IN ('tenant', 'landlord')
    `).get(email);
    if (!found) {
      res.status(404).json({ error: 'No active registered user found with that email.' });
      return;
    }
    res.json({ user: found });
  });

  return router;
}
