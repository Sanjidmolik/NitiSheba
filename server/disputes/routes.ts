import express, { type NextFunction, type Response } from 'express';
import fs from 'node:fs';
import { authenticateBearer, requireRole, type AuthenticatedRequest, type AuthUser } from '../accounts/auth.ts';
import { db, writeAuditLog } from '../common/db.ts';
import { createNotification, isNonNegativeInt, nextSerial } from '../common/notifications.ts';
import { paginateArray } from '../common/pagination.ts';
import { evidenceUpload, PRIVATE_STORAGE_DIR, resolveConfinedFile } from '../common/storage.ts';

export function getAuthorizedDispute(disputeId: number, user: AuthUser) {
  const dispute = db.prepare(`
    SELECT d.*,
           a.agreement_code,
           p.title AS property_title, p.unit_number AS property_unit,
           f.full_name AS filed_by_name, f.role AS filed_by_role, f.email AS filed_by_email,
           r.full_name AS respondent_name, r.role AS respondent_role, r.email AS respondent_email,
           m.full_name AS mediator_name, m.email AS mediator_email
    FROM disputes d
    LEFT JOIN agreements a ON a.id = d.agreement_id
    LEFT JOIN properties p ON p.id = a.property_id
    JOIN users f ON f.id = d.filed_by
    JOIN users r ON r.id = d.respondent_id
    LEFT JOIN users m ON m.id = d.mediator_id
    WHERE d.id = ?
  `).get(disputeId) as
    | (Record<string, unknown> & { filed_by: number; respondent_id: number; mediator_id: number | null; case_number: string })
    | undefined;

  if (!dispute) return { error: 404 as const, dispute: null };

  const isParticipant =
    user.role === 'admin' ||
    dispute.filed_by === user.id ||
    dispute.respondent_id === user.id ||
    (user.role === 'mediator' && dispute.mediator_id === user.id);

  if (!isParticipant) return { error: 403 as const, dispute: null };
  return { error: null, dispute };
}

export function createDisputesRouter(): express.Router {
  const router = express.Router();

  router.get('/disputes', authenticateBearer, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const selectClause = `
      SELECT d.*,
             a.agreement_code,
             p.title AS property_title,
             f.full_name AS filed_by_name,
             r.full_name AS respondent_name,
             m.full_name AS mediator_name,
             (SELECT COUNT(*) FROM messages msg WHERE msg.dispute_id = d.id) AS message_count,
             (SELECT COUNT(*) FROM dispute_evidence ev WHERE ev.dispute_id = d.id) AS evidence_count
      FROM disputes d
      LEFT JOIN agreements a ON a.id = d.agreement_id
      LEFT JOIN properties p ON p.id = a.property_id
      JOIN users f ON f.id = d.filed_by
      JOIN users r ON r.id = d.respondent_id
      LEFT JOIN users m ON m.id = d.mediator_id
    `;
    let rows: Array<Record<string, unknown>>;
    if (user.role === 'admin') {
      rows = db.prepare(`${selectClause} ORDER BY d.updated_at DESC`).all() as Array<Record<string, unknown>>;
    } else if (user.role === 'mediator') {
      rows = db.prepare(`${selectClause} WHERE d.mediator_id = ? ORDER BY d.updated_at DESC`).all(user.id) as Array<Record<string, unknown>>;
    } else {
      rows = db.prepare(`${selectClause} WHERE d.filed_by = ? OR d.respondent_id = ? ORDER BY d.updated_at DESC`).all(user.id, user.id) as Array<Record<string, unknown>>;
    }

    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';

    const filtered = rows.filter((d) => {
      if (status && status !== 'all' && d.status !== status) return false;
      if (category && category !== 'all' && d.category !== category) return false;
      if (q) {
        const hay = `${d.case_number} ${d.title} ${d.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const { items: disputes, pagination } = paginateArray(filtered, req.query as Record<string, unknown>);
    res.json({ disputes, pagination });
  });

  router.get('/disputes/:id', authenticateBearer, (req: AuthenticatedRequest, res: Response) => {
    const disputeId = Number(req.params.id);
    const { error, dispute } = getAuthorizedDispute(disputeId, req.user!);
    if (error === 404) {
      res.status(404).json({ error: 'Dispute case not found.' });
      return;
    }
    if (error === 403) {
      res.status(403).json({ error: 'You are not authorized to inspect this dispute.' });
      return;
    }

    const messages = db.prepare(`
      SELECT msg.*, u.full_name AS sender_name, u.role AS sender_role
      FROM messages msg
      JOIN users u ON u.id = msg.sender_id
      WHERE msg.dispute_id = ?
      ORDER BY msg.created_at ASC, msg.id ASC
    `).all(disputeId);

    const evidence = db.prepare(`
      SELECT ev.id, ev.dispute_id, ev.uploaded_by, ev.original_filename, ev.mime_type, ev.file_size_bytes, ev.caption, ev.created_at,
             u.full_name AS uploaded_by_name
      FROM dispute_evidence ev
      JOIN users u ON u.id = ev.uploaded_by
      WHERE ev.dispute_id = ?
      ORDER BY ev.created_at DESC
    `).all(disputeId);

    const sessions = db.prepare(`
      SELECT ms.*, u.full_name AS mediator_name
      FROM mediation_sessions ms
      JOIN users u ON u.id = ms.mediator_id
      WHERE ms.dispute_id = ?
      ORDER BY ms.scheduled_at DESC
    `).all(disputeId);

    const settlement = db.prepare(`
      SELECT s.*, u.full_name AS mediator_name
      FROM settlements s
      JOIN users u ON u.id = s.mediator_id
      WHERE s.dispute_id = ?
    `).get(disputeId) ?? null;

    res.json({ dispute, messages, evidence, sessions, settlement });
  });

  router.post('/disputes', authenticateBearer, requireRole('tenant', 'landlord'), (req: AuthenticatedRequest, res: Response) => {
    const { agreement_id, respondent_email, category, title, description, claimed_amount_bdt } = req.body ?? {};
    const validCategories = [
      'unpaid_rent',
      'security_deposit',
      'rent_increase',
      'eviction_notice',
      'maintenance',
      'property_damage',
      'utility_billing',
      'contract_breach',
      'other',
    ];
    if (!validCategories.includes(category)) {
      res.status(400).json({ error: 'Please select a valid dispute category.' });
      return;
    }
    if (!title || String(title).trim().length < 5 || !description || String(description).trim().length < 15) {
      res.status(400).json({ error: 'Please provide a clear title and detailed description (minimum 15 characters).' });
      return;
    }
    const claimed = Number(claimed_amount_bdt ?? 0);
    if (!isNonNegativeInt(claimed)) {
      res.status(400).json({ error: 'Claimed amount must be a non-negative integer.' });
      return;
    }

    let agrId: number | null = null;
    let respondentId: number | null = null;

    if (agreement_id) {
      const agr = db.prepare('SELECT id, landlord_id, tenant_id FROM agreements WHERE id = ?').get(Number(agreement_id)) as
        | { id: number; landlord_id: number; tenant_id: number }
        | undefined;
      if (!agr || (agr.landlord_id !== req.user!.id && agr.tenant_id !== req.user!.id)) {
        res.status(403).json({ error: 'Selected rental agreement does not belong to your account.' });
        return;
      }
      agrId = agr.id;
      respondentId = agr.landlord_id === req.user!.id ? agr.tenant_id : agr.landlord_id;
    } else if (respondent_email) {
      const targetEmail = String(respondent_email).trim().toLowerCase();
      const target = db.prepare("SELECT id FROM users WHERE email = ? AND role IN ('tenant', 'landlord') AND is_active = 1").get(targetEmail) as
        | { id: number }
        | undefined;
      if (!target || target.id === req.user!.id) {
        res.status(404).json({ error: 'Valid counterparty user not found for that email.' });
        return;
      }
      respondentId = target.id;
    } else {
      res.status(400).json({ error: 'Select an active agreement or specify a counterparty email.' });
      return;
    }

    const now = new Date().toISOString();
    const caseNumber = nextSerial('NS-DSP', 'disputes');

    const id = Number(
      db
        .prepare(
          `INSERT INTO disputes (
            case_number, agreement_id, filed_by, respondent_id, mediator_id,
            category, title, description, claimed_amount_bdt, status, created_at, updated_at
          ) VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?, 'submitted', ?, ?)`
        )
        .run(
          caseNumber,
          agrId,
          req.user!.id,
          respondentId,
          category,
          String(title).trim(),
          String(description).trim(),
          claimed,
          now,
          now
        ).lastInsertRowid
    );

    const convId = Number(
      db
        .prepare(
          `INSERT INTO conversations (subject, dispute_id, agreement_id, participant_one_id, participant_two_id, mediator_id, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, NULL, ?, ?)`
        )
        .run(`Case ${caseNumber} — ${String(title).trim().slice(0, 60)}`, id, agrId, req.user!.id, respondentId, now, now).lastInsertRowid
    );

    db.prepare(`
      INSERT INTO messages (conversation_id, dispute_id, sender_id, body, message_type, is_read, created_at)
      VALUES (?, ?, ?, ?, 'system_event', 1, ?)
    `).run(convId, id, req.user!.id, `Case ${caseNumber} opened under category: ${category}.`, now);

    createNotification({
      userId: respondentId,
      titleEn: `New dispute filed: ${caseNumber}`,
      titleBn: `নতুন বিরোধ মামলা দায়ের: ${caseNumber}`,
      bodyEn: `${req.user!.full_name} opened case "${String(title).trim()}". You may respond or upload evidence.`,
      bodyBn: `${req.user!.full_name} "${String(title).trim()}" বিষয়ে একটি অভিযোগ দাখিল করেছেন।`,
      linkTab: 'disputes',
      referenceId: id,
    });

    writeAuditLog({
      actorId: req.user!.id,
      action: 'DISPUTE_FILED',
      entityType: 'disputes',
      entityId: id,
      details: `Filed dispute ${caseNumber} (${category}).`,
    });

    res.status(201).json({ dispute: db.prepare('SELECT * FROM disputes WHERE id = ?').get(id) });
  });

  router.patch('/disputes/:id/status', authenticateBearer, (req: AuthenticatedRequest, res: Response) => {
    const disputeId = Number(req.params.id);
    const { error, dispute } = getAuthorizedDispute(disputeId, req.user!);
    if (error === 404) {
      res.status(404).json({ error: 'Dispute not found.' });
      return;
    }
    if (error === 403 || !dispute) {
      res.status(403).json({ error: 'Unauthorized to update dispute status.' });
      return;
    }

    const nextStatus = req.body?.status;
    const allowed = ['under_review', 'direct_negotiation', 'mediation_assigned', 'in_mediation', 'resolved', 'closed'];
    if (!allowed.includes(nextStatus)) {
      res.status(400).json({ error: 'Invalid dispute status.' });
      return;
    }

    if ((nextStatus === 'in_mediation' || nextStatus === 'resolved') && req.user!.role !== 'mediator' && req.user!.role !== 'admin') {
      res.status(403).json({ error: 'Only an assigned mediator or administrator may move a case into mediation or mark it resolved.' });
      return;
    }

    const now = new Date().toISOString();
    db.prepare('UPDATE disputes SET status = ?, updated_at = ? WHERE id = ?').run(nextStatus, now, disputeId);

    const conv = db.prepare('SELECT id FROM conversations WHERE dispute_id = ?').get(disputeId) as { id: number } | undefined;
    if (conv) {
      db.prepare(`
        INSERT INTO messages (conversation_id, dispute_id, sender_id, body, message_type, is_read, created_at)
        VALUES (?, ?, ?, ?, 'system_event', 1, ?)
      `).run(conv.id, disputeId, req.user!.id, `Case status updated to "${nextStatus.replace(/_/g, ' ')}" by ${req.user!.full_name}.`, now);
    }

    writeAuditLog({
      actorId: req.user!.id,
      action: 'DISPUTE_STATUS_UPDATED',
      entityType: 'disputes',
      entityId: disputeId,
      details: `Updated ${dispute.case_number} status to ${nextStatus}.`,
    });

    res.json({ dispute: db.prepare('SELECT * FROM disputes WHERE id = ?').get(disputeId) });
  });

  router.post('/disputes/:id/evidence', authenticateBearer, (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const disputeId = Number(req.params.id);
    const { error } = getAuthorizedDispute(disputeId, req.user!);
    if (error === 404) {
      res.status(404).json({ error: 'Dispute not found.' });
      return;
    }
    if (error === 403) {
      res.status(403).json({ error: 'Unauthorized to upload evidence to this dispute.' });
      return;
    }

    evidenceUpload.single('file')(req, res, (uploadErr: unknown) => {
      if (uploadErr) {
        const msg = uploadErr instanceof Error ? uploadErr.message : 'File upload failed.';
        res.status(400).json({ error: msg });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'Please attach a valid PDF or image file (max 5 MB).' });
        return;
      }

      const caption = typeof req.body?.caption === 'string' ? req.body.caption.trim() : '';
      const safeOriginalName = req.file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
      const now = new Date().toISOString();

      const id = Number(
        db
          .prepare(
            `INSERT INTO dispute_evidence (dispute_id, uploaded_by, original_filename, stored_filename, mime_type, file_size_bytes, caption, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(disputeId, req.user!.id, safeOriginalName, req.file.filename, req.file.mimetype, req.file.size, caption, now).lastInsertRowid
      );

      db.prepare('UPDATE disputes SET updated_at = ? WHERE id = ?').run(now, disputeId);
      const fileRecord = db.prepare(`
        SELECT ev.id, ev.dispute_id, ev.uploaded_by, ev.original_filename, ev.mime_type, ev.file_size_bytes, ev.caption, ev.created_at,
               u.full_name AS uploaded_by_name
        FROM dispute_evidence ev
        JOIN users u ON u.id = ev.uploaded_by
        WHERE ev.id = ?
      `).get(id);

      res.status(201).json({ evidence: fileRecord });
    });
    void next;
  });

  router.get('/evidence/:id/download', authenticateBearer, (req: AuthenticatedRequest, res: Response) => {
    const evidenceId = Number(req.params.id);
    const ev = db.prepare('SELECT * FROM dispute_evidence WHERE id = ?').get(evidenceId) as
      | { id: number; dispute_id: number; original_filename: string; stored_filename: string; mime_type: string }
      | undefined;
    if (!ev) {
      res.status(404).json({ error: 'Evidence file not found.' });
      return;
    }

    const { error } = getAuthorizedDispute(ev.dispute_id, req.user!);
    if (error) {
      res.status(403).json({ error: 'You do not have permission to access this private evidence file.' });
      return;
    }

    const resolved = resolveConfinedFile(PRIVATE_STORAGE_DIR, ev.stored_filename);
    if (!resolved) {
      res.status(404).json({ error: 'Evidence file unavailable in private storage.' });
      return;
    }

    res.setHeader('Content-Type', ev.mime_type);
    res.setHeader('Content-Disposition', `attachment; filename="${ev.original_filename}"`);
    fs.createReadStream(resolved).pipe(res);
  });

  return router;
}
