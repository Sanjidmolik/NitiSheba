import express, { type Response } from 'express';
import { authenticateBearer, requireRole, type AuthenticatedRequest } from '../accounts/auth.ts';
import { db, writeAuditLog } from '../common/db.ts';
import { createNotification, isNonNegativeInt } from '../common/notifications.ts';
import { getAuthorizedDispute } from '../disputes/routes.ts';

export function createMediationRouter(): express.Router {
  const router = express.Router();

  router.get('/mediation/sessions', authenticateBearer, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    let sessions;
    if (user.role === 'admin') {
      sessions = db.prepare(`
        SELECT ms.*, d.case_number, d.title AS dispute_title, u.full_name AS mediator_name
        FROM mediation_sessions ms
        JOIN disputes d ON d.id = ms.dispute_id
        JOIN users u ON u.id = ms.mediator_id
        ORDER BY ms.scheduled_at DESC
      `).all();
    } else if (user.role === 'mediator') {
      sessions = db.prepare(`
        SELECT ms.*, d.case_number, d.title AS dispute_title, u.full_name AS mediator_name
        FROM mediation_sessions ms
        JOIN disputes d ON d.id = ms.dispute_id
        JOIN users u ON u.id = ms.mediator_id
        WHERE ms.mediator_id = ?
        ORDER BY ms.scheduled_at DESC
      `).all(user.id);
    } else {
      sessions = db.prepare(`
        SELECT ms.*, d.case_number, d.title AS dispute_title, u.full_name AS mediator_name
        FROM mediation_sessions ms
        JOIN disputes d ON d.id = ms.dispute_id
        JOIN users u ON u.id = ms.mediator_id
        WHERE d.filed_by = ? OR d.respondent_id = ?
        ORDER BY ms.scheduled_at DESC
      `).all(user.id, user.id);
    }
    res.json({ sessions });
  });

  router.post('/disputes/:id/sessions', authenticateBearer, requireRole('mediator', 'admin'), (req: AuthenticatedRequest, res: Response) => {
    const disputeId = Number(req.params.id);
    const { error, dispute } = getAuthorizedDispute(disputeId, req.user!);
    if (error === 404) {
      res.status(404).json({ error: 'Dispute not found.' });
      return;
    }
    if (error === 403 || !dispute) {
      res.status(403).json({ error: 'You are not assigned to this dispute.' });
      return;
    }
    if (req.user!.role === 'mediator' && req.user!.mediator_status !== 'verified') {
      res.status(403).json({ error: 'Only verified mediators may schedule mediation sessions.' });
      return;
    }

    const { scheduled_at, session_mode, meeting_reference, agenda, mediator_notes } = req.body ?? {};
    if (!scheduled_at || !['online_video', 'audio_conference', 'written_review'].includes(session_mode) || !meeting_reference || !agenda) {
      res.status(400).json({ error: 'Schedule date/time, session mode, room/link reference, and agenda are required.' });
      return;
    }

    const now = new Date().toISOString();
    const id = Number(
      db
        .prepare(
          `INSERT INTO mediation_sessions (dispute_id, mediator_id, scheduled_at, session_mode, meeting_reference, agenda, mediator_notes, status, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'scheduled', ?)`
        )
        .run(
          disputeId,
          req.user!.id,
          String(scheduled_at),
          session_mode,
          String(meeting_reference).trim(),
          String(agenda).trim(),
          typeof mediator_notes === 'string' ? mediator_notes.trim() : '',
          now
        ).lastInsertRowid
    );

    db.prepare("UPDATE disputes SET status = 'in_mediation', updated_at = ? WHERE id = ?").run(now, disputeId);

    for (const uid of [dispute.filed_by, dispute.respondent_id]) {
      createNotification({
        userId: uid,
        titleEn: `Mediation session scheduled (${dispute.case_number})`,
        titleBn: `মধ্যস্থতা সেশন নির্ধারিত (${dispute.case_number})`,
        bodyEn: `Scheduled for ${scheduled_at} via ${session_mode.replace('_', ' ')}: ${meeting_reference}`,
        bodyBn: `${scheduled_at} তারিখে অনলাইন মধ্যস্থতা সেশন নির্ধারিত হয়েছে।`,
        linkTab: 'mediation',
        referenceId: disputeId,
      });
    }

    res.status(201).json({ session: db.prepare('SELECT * FROM mediation_sessions WHERE id = ?').get(id) });
  });

  router.patch('/mediation/sessions/:id', authenticateBearer, requireRole('mediator', 'admin'), (req: AuthenticatedRequest, res: Response) => {
    const id = Number(req.params.id);
    const session = db.prepare('SELECT * FROM mediation_sessions WHERE id = ?').get(id) as
      | { id: number; mediator_id: number; status: string; mediator_notes: string }
      | undefined;
    if (!session) {
      res.status(404).json({ error: 'Mediation session not found.' });
      return;
    }
    if (req.user!.role !== 'admin' && session.mediator_id !== req.user!.id) {
      res.status(403).json({ error: 'Only the assigned mediator may update this session.' });
      return;
    }
    const status = ['scheduled', 'completed', 'cancelled'].includes(req.body?.status) ? req.body.status : session.status;
    const notes = typeof req.body?.mediator_notes === 'string' ? req.body.mediator_notes.trim() : session.mediator_notes;
    db.prepare('UPDATE mediation_sessions SET status = ?, mediator_notes = ? WHERE id = ?').run(status, notes, id);
    res.json({ session: db.prepare('SELECT * FROM mediation_sessions WHERE id = ?').get(id) });
  });

  router.post('/disputes/:id/settlement', authenticateBearer, requireRole('mediator'), (req: AuthenticatedRequest, res: Response) => {
    const disputeId = Number(req.params.id);
    const { error, dispute } = getAuthorizedDispute(disputeId, req.user!);
    if (error === 404) {
      res.status(404).json({ error: 'Dispute not found.' });
      return;
    }
    if (error === 403 || !dispute) {
      res.status(403).json({ error: 'Only the assigned mediator may record a settlement proposal.' });
      return;
    }
    if (req.user!.mediator_status !== 'verified') {
      res.status(403).json({ error: 'Your mediator account must be verified by an Administrator before issuing settlements.' });
      return;
    }

    const { summary, agreed_terms, compensation_bdt, compliance_deadline } = req.body ?? {};
    const comp = Number(compensation_bdt ?? 0);
    if (!summary || String(summary).trim().length < 10 || !agreed_terms || String(agreed_terms).trim().length < 10 || !compliance_deadline) {
      res.status(400).json({ error: 'Settlement summary, agreed terms, and compliance deadline are required.' });
      return;
    }
    if (!isNonNegativeInt(comp)) {
      res.status(400).json({ error: 'Compensation amount must be a non-negative integer.' });
      return;
    }

    const now = new Date().toISOString();
    const existing = db.prepare('SELECT id FROM settlements WHERE dispute_id = ?').get(disputeId) as { id: number } | undefined;

    if (existing) {
      db.prepare(`
        UPDATE settlements
        SET summary = ?, agreed_terms = ?, compensation_bdt = ?, compliance_deadline = ?,
            tenant_accepted = 0, landlord_accepted = 0, finalized_at = NULL
        WHERE id = ?
      `).run(String(summary).trim(), String(agreed_terms).trim(), comp, String(compliance_deadline), existing.id);
    } else {
      db.prepare(`
        INSERT INTO settlements (
          dispute_id, mediator_id, summary, agreed_terms, compensation_bdt, compliance_deadline,
          tenant_accepted, landlord_accepted, finalized_at, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, 0, 0, NULL, ?)
      `).run(disputeId, req.user!.id, String(summary).trim(), String(agreed_terms).trim(), comp, String(compliance_deadline), now);
    }

    db.prepare("UPDATE disputes SET status = 'in_mediation', updated_at = ? WHERE id = ?").run(now, disputeId);
    const conv = db.prepare('SELECT id FROM conversations WHERE dispute_id = ?').get(disputeId) as { id: number } | undefined;
    if (conv) {
      db.prepare(`
        INSERT INTO messages (conversation_id, dispute_id, sender_id, body, message_type, is_read, created_at)
        VALUES (?, ?, ?, ?, 'mediator_note', 1, ?)
      `).run(conv.id, disputeId, req.user!.id, `Formal Settlement Proposal issued by Mediator ${req.user!.full_name}.`, now);
    }

    for (const uid of [dispute.filed_by, dispute.respondent_id]) {
      createNotification({
        userId: uid,
        titleEn: `Settlement proposal ready for ${String(dispute.case_number)}`,
        titleBn: `মামলা ${String(dispute.case_number)}-এর নিষ্পত্তি প্রস্তাব প্রস্তুত`,
        bodyEn: `Mediator ${req.user!.full_name} drafted settlement terms. Please review and confirm acceptance.`,
        bodyBn: `মধ্যস্থতাকারী ${req.user!.full_name} একটি নিষ্পত্তি প্রস্তাব জমা দিয়েছেন।`,
        linkTab: 'disputes',
        referenceId: disputeId,
      });
    }

    writeAuditLog({
      actorId: req.user!.id,
      action: 'SETTLEMENT_PROPOSED',
      entityType: 'settlements',
      entityId: disputeId,
      details: `Proposed settlement for ${dispute.case_number}.`,
    });

    const settlement = db.prepare(`
      SELECT s.*, u.full_name AS mediator_name
      FROM settlements s JOIN users u ON u.id = s.mediator_id
      WHERE s.dispute_id = ?
    `).get(disputeId);

    res.status(201).json({ settlement });
  });

  router.post('/settlements/:id/accept', authenticateBearer, requireRole('tenant', 'landlord'), (req: AuthenticatedRequest, res: Response) => {
    const settlementId = Number(req.params.id);
    const settlement = db.prepare(`
      SELECT s.*, d.filed_by, d.respondent_id, d.case_number, d.mediator_id AS assigned_mediator_id
      FROM settlements s
      JOIN disputes d ON d.id = s.dispute_id
      WHERE s.id = ?
    `).get(settlementId) as
      | {
          id: number;
          dispute_id: number;
          filed_by: number;
          respondent_id: number;
          case_number: string;
          assigned_mediator_id: number | null;
          tenant_accepted: number;
          landlord_accepted: number;
        }
      | undefined;

    if (!settlement) {
      res.status(404).json({ error: 'Settlement proposal not found.' });
      return;
    }
    if (req.user!.id !== settlement.filed_by && req.user!.id !== settlement.respondent_id) {
      res.status(403).json({ error: 'Only parties to this dispute can accept the settlement.' });
      return;
    }

    const now = new Date().toISOString();
    if (req.user!.role === 'tenant') {
      db.prepare('UPDATE settlements SET tenant_accepted = 1 WHERE id = ?').run(settlementId);
    } else {
      db.prepare('UPDATE settlements SET landlord_accepted = 1 WHERE id = ?').run(settlementId);
    }

    const updated = db.prepare('SELECT * FROM settlements WHERE id = ?').get(settlementId) as {
      id: number;
      dispute_id: number;
      tenant_accepted: number;
      landlord_accepted: number;
    };

    if (updated.tenant_accepted === 1 && updated.landlord_accepted === 1) {
      db.prepare('UPDATE settlements SET finalized_at = ? WHERE id = ?').run(now, settlementId);
      db.prepare("UPDATE disputes SET status = 'resolved', updated_at = ? WHERE id = ?").run(now, settlement.dispute_id);
      if (settlement.assigned_mediator_id) {
        db.prepare('UPDATE mediators SET cases_resolved = cases_resolved + 1 WHERE user_id = ?').run(settlement.assigned_mediator_id);
      }
      const conv = db.prepare('SELECT id FROM conversations WHERE dispute_id = ?').get(settlement.dispute_id) as { id: number } | undefined;
      if (conv) {
        db.prepare(`
          INSERT INTO messages (conversation_id, dispute_id, sender_id, body, message_type, is_read, created_at)
          VALUES (?, ?, ?, ?, 'system_event', 1, ?)
        `).run(
          conv.id,
          settlement.dispute_id,
          req.user!.id,
          `Both parties accepted the settlement terms. Case ${settlement.case_number} is officially RESOLVED.`,
          now
        );
      }
      writeAuditLog({
        actorId: req.user!.id,
        action: 'SETTLEMENT_FINALIZED',
        entityType: 'settlements',
        entityId: settlementId,
        details: `Case ${settlement.case_number} resolved via dual-accepted settlement.`,
      });
    }

    res.json({ settlement: db.prepare('SELECT * FROM settlements WHERE id = ?').get(settlementId) });
  });

  return router;
}
