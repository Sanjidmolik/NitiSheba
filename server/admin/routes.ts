import express, { type Response } from 'express';
import { authenticateBearer, requireRole, type AuthenticatedRequest } from '../accounts/auth.ts';
import { db, writeAuditLog } from '../common/db.ts';
import { createNotification } from '../common/notifications.ts';

export function createAdminRouter(): express.Router {
  const router = express.Router();

  router.get('/admin/overview', authenticateBearer, requireRole('admin'), (_req: AuthenticatedRequest, res: Response) => {
    const stats = {
      totalUsers: (db.prepare('SELECT COUNT(*) AS c FROM users').get() as { c: number }).c,
      tenantCount: (db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'tenant'").get() as { c: number }).c,
      landlordCount: (db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'landlord'").get() as { c: number }).c,
      mediatorCount: (db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'mediator'").get() as { c: number }).c,
      totalProperties: (db.prepare('SELECT COUNT(*) AS c FROM properties').get() as { c: number }).c,
      activeAgreements: (db.prepare("SELECT COUNT(*) AS c FROM agreements WHERE status = 'active'").get() as { c: number }).c,
      totalPaymentsBdt: (db.prepare('SELECT COALESCE(SUM(amount_bdt), 0) AS s FROM payments').get() as { s: number }).s,
      openDisputes: (db.prepare("SELECT COUNT(*) AS c FROM disputes WHERE status NOT IN ('resolved', 'closed')").get() as { c: number }).c,
      resolvedDisputes: (db.prepare("SELECT COUNT(*) AS c FROM disputes WHERE status = 'resolved'").get() as { c: number }).c,
      scheduledSessions: (db.prepare("SELECT COUNT(*) AS c FROM mediation_sessions WHERE status = 'scheduled'").get() as { c: number }).c,
    };

    const users = db.prepare(`
      SELECT id, full_name, email, phone, role, preferred_language, is_active, created_at
      FROM users ORDER BY created_at DESC
    `).all();

    const mediators = db.prepare(`
      SELECT m.*, u.full_name, u.email, u.phone, u.is_active
      FROM mediators m
      JOIN users u ON u.id = m.user_id
      ORDER BY CASE m.verification_status WHEN 'pending' THEN 0 WHEN 'verified' THEN 1 ELSE 2 END, m.id DESC
    `).all();

    const disputes = db.prepare(`
      SELECT d.*,
             f.full_name AS filed_by_name,
             r.full_name AS respondent_name,
             m.full_name AS mediator_name
      FROM disputes d
      JOIN users f ON f.id = d.filed_by
      JOIN users r ON r.id = d.respondent_id
      LEFT JOIN users m ON m.id = d.mediator_id
      ORDER BY d.updated_at DESC
    `).all();

    const auditLogs = db.prepare(`
      SELECT al.*, u.full_name AS actor_name, u.role AS actor_role
      FROM audit_logs al
      LEFT JOIN users u ON u.id = al.actor_id
      ORDER BY al.id DESC LIMIT 40
    `).all();

    const settings = db.prepare('SELECT * FROM platform_settings ORDER BY setting_key ASC').all();

    res.json({ stats, users, mediators, disputes, auditLogs, settings });
  });

  router.patch('/admin/mediators/:id/verify', authenticateBearer, requireRole('admin'), (req: AuthenticatedRequest, res: Response) => {
    const mediatorId = Number(req.params.id);
    const status = req.body?.verification_status;
    if (!['verified', 'suspended', 'pending'].includes(status)) {
      res.status(400).json({ error: 'Invalid verification status.' });
      return;
    }
    const med = db.prepare('SELECT * FROM mediators WHERE id = ?').get(mediatorId) as { id: number; user_id: number } | undefined;
    if (status === 'verified') {
      const proof = db.prepare(`SELECT id FROM verification_applications
        WHERE user_id = (SELECT user_id FROM mediators WHERE id = ?)
          AND verification_type = 'mediator' AND status = 'approved'`).get(mediatorId);
      if (!proof) {
        res.status(400).json({ error: 'Approve a mediator credential document in the Verification Queue before granting verified status.' });
        return;
      }
    }
    if (!med) {
      res.status(404).json({ error: 'Mediator profile not found.' });
      return;
    }
    const now = new Date().toISOString();
    db.prepare(`
      UPDATE mediators SET verification_status = ?, verified_by = ?, verified_at = ? WHERE id = ?
    `).run(status, req.user!.id, status === 'verified' ? now : null, mediatorId);

    createNotification({
      userId: med.user_id,
      titleEn: `Mediator verification status: ${status}`,
      titleBn: `মধ্যস্থতাকারী যাচাইকরণ অবস্থা: ${status}`,
      bodyEn: `An Administrator updated your mediator status to ${status}.`,
      bodyBn: `প্রশাসক আপনার মধ্যস্থতাকারী প্রোফাইল অবস্থা ${status} হিসেবে হালনাগাদ করেছেন।`,
      linkTab: 'overview',
    });

    writeAuditLog({
      actorId: req.user!.id,
      action: 'MEDIATOR_VERIFICATION_UPDATED',
      entityType: 'mediators',
      entityId: mediatorId,
      details: `Updated mediator #${mediatorId} status to ${status}.`,
    });

    res.json({ mediator: db.prepare('SELECT * FROM mediators WHERE id = ?').get(mediatorId) });
  });

  router.post('/admin/disputes/:id/assign-mediator', authenticateBearer, requireRole('admin'), (req: AuthenticatedRequest, res: Response) => {
    const disputeId = Number(req.params.id);
    const mediatorUserId = Number(req.body?.mediator_user_id);

    const dispute = db.prepare('SELECT * FROM disputes WHERE id = ?').get(disputeId) as
      | { id: number; case_number: string; filed_by: number; respondent_id: number }
      | undefined;
    if (!dispute) {
      res.status(404).json({ error: 'Dispute not found.' });
      return;
    }

    const med = db.prepare(`
      SELECT u.id, u.full_name, m.verification_status
      FROM users u
      JOIN mediators m ON m.user_id = u.id
      WHERE u.id = ? AND u.role = 'mediator' AND m.verification_status = 'verified'
    `).get(mediatorUserId) as { id: number; full_name: string } | undefined;

    if (!med) {
      res.status(400).json({ error: 'Selected user is not a verified mediator.' });
      return;
    }

    const now = new Date().toISOString();
    db.prepare("UPDATE disputes SET mediator_id = ?, status = 'mediation_assigned', updated_at = ? WHERE id = ?")
      .run(med.id, now, disputeId);
    db.prepare('UPDATE conversations SET mediator_id = ?, updated_at = ? WHERE dispute_id = ?').run(med.id, now, disputeId);

    const conv = db.prepare('SELECT id FROM conversations WHERE dispute_id = ?').get(disputeId) as { id: number } | undefined;
    if (conv) {
      db.prepare(`
        INSERT INTO messages (conversation_id, dispute_id, sender_id, body, message_type, is_read, created_at)
        VALUES (?, ?, ?, ?, 'system_event', 1, ?)
      `).run(conv.id, disputeId, req.user!.id, `Verified Mediator ${med.full_name} has been assigned to this case.`, now);
    }

    for (const uid of [dispute.filed_by, dispute.respondent_id, med.id]) {
      createNotification({
        userId: uid,
        titleEn: `Mediator assigned to ${dispute.case_number}`,
        titleBn: `মামলা ${dispute.case_number}-এ মধ্যস্থতাকারী নিয়োগ`,
        bodyEn: `${med.full_name} is now assigned as the neutral mediator for ${dispute.case_number}.`,
        bodyBn: `${med.full_name} মামলা ${dispute.case_number}-এর নিরপেক্ষ মধ্যস্থতাকারী হিসেবে নিযুক্ত হয়েছেন।`,
        linkTab: 'disputes',
        referenceId: disputeId,
      });
    }

    writeAuditLog({
      actorId: req.user!.id,
      action: 'MEDIATOR_ASSIGNED',
      entityType: 'disputes',
      entityId: disputeId,
      details: `Assigned mediator ${med.full_name} to ${dispute.case_number}.`,
    });

    res.json({ dispute: db.prepare('SELECT * FROM disputes WHERE id = ?').get(disputeId) });
  });

  router.patch('/admin/users/:id/status', authenticateBearer, requireRole('admin'), (req: AuthenticatedRequest, res: Response) => {
    const userId = Number(req.params.id);
    const target = db.prepare('SELECT id, role, email FROM users WHERE id = ?').get(userId) as
      | { id: number; role: string; email: string }
      | undefined;
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (target.role === 'admin' || target.id === req.user!.id) {
      res.status(400).json({ error: 'Cannot deactivate administrator account.' });
      return;
    }
    const isActive = req.body?.is_active ? 1 : 0;
    db.prepare('UPDATE users SET is_active = ?, updated_at = ? WHERE id = ?').run(isActive, new Date().toISOString(), userId);

    writeAuditLog({
      actorId: req.user!.id,
      action: isActive ? 'USER_ACTIVATED' : 'USER_SUSPENDED',
      entityType: 'users',
      entityId: userId,
      details: `${isActive ? 'Activated' : 'Suspended'} account ${target.email}.`,
    });

    res.json({ ok: true });
  });

  router.patch('/admin/settings', authenticateBearer, requireRole('admin'), (req: AuthenticatedRequest, res: Response) => {
    const updates = req.body?.settings;
    if (!updates || typeof updates !== 'object') {
      res.status(400).json({ error: 'Settings object is required.' });
      return;
    }
    const now = new Date().toISOString();
    const stmt = db.prepare(`
      INSERT INTO platform_settings (setting_key, setting_value, updated_at)
      VALUES (?, ?, ?)
      ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value, updated_at = excluded.updated_at
    `);
    for (const [k, v] of Object.entries(updates)) {
      if (typeof k === 'string' && k.length <= 64) {
        stmt.run(k, String(v).slice(0, 200), now);
      }
    }
    writeAuditLog({
      actorId: req.user!.id,
      action: 'PLATFORM_SETTINGS_UPDATED',
      entityType: 'platform_settings',
      details: 'Updated platform configuration settings.',
    });
    res.json({ settings: db.prepare('SELECT * FROM platform_settings ORDER BY setting_key ASC').all() });
  });

  return router;
}
