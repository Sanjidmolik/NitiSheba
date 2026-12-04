import express, { type Response } from 'express';
import { authenticateBearer, type AuthenticatedRequest } from '../accounts/auth.ts';
import { db } from '../common/db.ts';
import { createNotification } from '../common/notifications.ts';

export function createNotificationsRouter(): express.Router {
  const router = express.Router();

  router.get('/notifications', authenticateBearer, (req: AuthenticatedRequest, res: Response) => {
    const notifications = db.prepare(`
      SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 50
    `).all(req.user!.id);
    res.json({ notifications });
  });

  router.patch('/notifications/:id/read', authenticateBearer, (req: AuthenticatedRequest, res: Response) => {
    const id = Number(req.params.id);
    db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(id, req.user!.id);
    res.json({ ok: true });
  });

  router.post('/notifications/read-all', authenticateBearer, (req: AuthenticatedRequest, res: Response) => {
    db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user!.id);
    res.json({ ok: true });
  });

  router.post('/notifications/rent-reminders', authenticateBearer, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const currentMonth = new Date().toISOString().slice(0, 7);
    let sent = 0;

    if (user.role === 'landlord' || user.role === 'admin') {
      const sql =
        user.role === 'landlord'
          ? "SELECT id, agreement_code, tenant_id, monthly_rent_bdt, rent_due_day FROM agreements WHERE status = 'active' AND landlord_id = ?"
          : "SELECT id, agreement_code, tenant_id, monthly_rent_bdt, rent_due_day FROM agreements WHERE status = 'active'";
      const agrs = (user.role === 'landlord' ? db.prepare(sql).all(user.id) : db.prepare(sql).all()) as Array<{
        id: number;
        agreement_code: string;
        tenant_id: number;
        monthly_rent_bdt: number;
        rent_due_day: number;
      }>;

      for (const a of agrs) {
        const paid = db
          .prepare('SELECT COALESCE(SUM(amount_bdt), 0) AS total FROM payments WHERE agreement_id = ? AND billing_month = ?')
          .get(a.id, currentMonth) as { total: number };
        if (paid.total < a.monthly_rent_bdt) {
          createNotification({
            userId: a.tenant_id,
            titleEn: `Rent due reminder for ${currentMonth}`,
            titleBn: `${currentMonth} মাসের ভাড়া পরিশোধের স্মারক`,
            bodyEn: `Agreement ${a.agreement_code}: BDT ${(a.monthly_rent_bdt - paid.total).toLocaleString()} due by day ${a.rent_due_day}.`,
            bodyBn: `চুক্তি ${a.agreement_code}: ${a.rent_due_day} তারিখের মধ্যে ${(a.monthly_rent_bdt - paid.total).toLocaleString()} টাকা পরিশোধের জন্য অনুরোধ।`,
            linkTab: 'payments',
            referenceId: a.id,
          });
          sent++;
        }
      }
    }

    res.json({ ok: true, remindersSent: sent });
  });

  return router;
}
