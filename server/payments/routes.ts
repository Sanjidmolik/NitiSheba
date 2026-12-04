import express, { type Response } from 'express';
import { authenticateBearer, requireRole, type AuthenticatedRequest } from '../accounts/auth.ts';
import { db, writeAuditLog } from '../common/db.ts';
import { createNotification, isNonNegativeInt, nextSerial } from '../common/notifications.ts';
import { paginateArray } from '../common/pagination.ts';

export function createPaymentsRouter(): express.Router {
  const router = express.Router();

  router.get('/payments', authenticateBearer, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const agreementId = req.query.agreement_id ? Number(req.query.agreement_id) : null;

    let sql = `
      SELECT pay.*,
             a.agreement_code, a.monthly_rent_bdt, a.service_charge_bdt, a.landlord_id, a.tenant_id,
             p.title AS property_title, p.unit_number AS property_unit,
             l.full_name AS landlord_name,
             t.full_name AS tenant_name,
             rec.full_name AS recorded_by_name
      FROM payments pay
      JOIN agreements a ON a.id = pay.agreement_id
      JOIN properties p ON p.id = a.property_id
      JOIN users l ON l.id = a.landlord_id
      JOIN users t ON t.id = a.tenant_id
      JOIN users rec ON rec.id = pay.recorded_by
      WHERE 1=1
    `;
    const params: number[] = [];

    if (user.role === 'tenant') {
      sql += ' AND a.tenant_id = ?';
      params.push(user.id);
    } else if (user.role === 'landlord') {
      sql += ' AND a.landlord_id = ?';
      params.push(user.id);
    } else if (user.role !== 'admin') {
      res.status(403).json({ error: 'Rent ledger is restricted to tenants, landlords, and administrators.' });
      return;
    }

    if (agreementId) {
      sql += ' AND pay.agreement_id = ?';
      params.push(agreementId);
    }
    sql += ' ORDER BY pay.payment_date DESC, pay.id DESC';

    const allPayments = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
    const statusFilter = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const filteredPayments =
      statusFilter && statusFilter !== 'all'
        ? allPayments.filter((p) => p.status === statusFilter)
        : allPayments;
    const { items: payments, pagination } = paginateArray(filteredPayments, req.query as Record<string, unknown>);

    // Calculate current month outstanding check for active agreements
    const currentMonth = new Date().toISOString().slice(0, 7);
    let agrSql = `
      SELECT a.id, a.agreement_code, a.monthly_rent_bdt, a.service_charge_bdt, a.rent_due_day, p.title AS property_title
      FROM agreements a
      JOIN properties p ON p.id = a.property_id
      WHERE a.status = 'active'
    `;
    const agrParams: number[] = [];
    if (user.role === 'tenant') {
      agrSql += ' AND a.tenant_id = ?';
      agrParams.push(user.id);
    } else if (user.role === 'landlord') {
      agrSql += ' AND a.landlord_id = ?';
      agrParams.push(user.id);
    }

    const activeAgreements = db.prepare(agrSql).all(...agrParams) as Array<{
      id: number;
      agreement_code: string;
      monthly_rent_bdt: number;
      service_charge_bdt: number;
      rent_due_day: number;
      property_title: string;
    }>;

    const outstanding = activeAgreements
      .map((agr) => {
        const paidRow = db
          .prepare("SELECT COALESCE(SUM(amount_bdt), 0) AS paid FROM payments WHERE agreement_id = ? AND billing_month = ?")
          .get(agr.id, currentMonth) as { paid: number };
        const due = Math.max(0, agr.monthly_rent_bdt - paidRow.paid);
        return {
          agreement_id: agr.id,
          agreement_code: agr.agreement_code,
          property_title: agr.property_title,
          billing_month: currentMonth,
          expected_rent_bdt: agr.monthly_rent_bdt,
          paid_bdt: paidRow.paid,
          outstanding_bdt: due,
          rent_due_day: agr.rent_due_day,
        };
      })
      .filter((item) => item.outstanding_bdt > 0);

    res.json({ payments, outstanding, pagination });
  });

  router.post('/payments', authenticateBearer, requireRole('tenant', 'landlord'), (req: AuthenticatedRequest, res: Response) => {
    const { agreement_id, billing_month, amount_bdt, utility_amount_bdt, payment_method, payment_date, reference_note } = req.body ?? {};
    const agrId = Number(agreement_id);
    const agr = db.prepare('SELECT * FROM agreements WHERE id = ?').get(agrId) as
      | { id: number; agreement_code: string; landlord_id: number; tenant_id: number; status: string }
      | undefined;

    if (!agr) {
      res.status(404).json({ error: 'Rental agreement not found.' });
      return;
    }
    if (agr.tenant_id !== req.user!.id && agr.landlord_id !== req.user!.id) {
      res.status(403).json({ error: 'You are not a party to this agreement.' });
      return;
    }

    const amount = Number(amount_bdt);
    const utility = Number(utility_amount_bdt ?? 0);
    if (!isNonNegativeInt(amount) || !isNonNegativeInt(utility)) {
      res.status(400).json({ error: 'Payment amounts must be valid non-negative integers.' });
      return;
    }
    if (!/^\d{4}-\d{2}$/.test(String(billing_month ?? ''))) {
      res.status(400).json({ error: 'Billing month must follow YYYY-MM format.' });
      return;
    }
    if (!['bank_transfer', 'bkash', 'nagad', 'cash', 'cheque'].includes(payment_method)) {
      res.status(400).json({ error: 'Invalid payment method.' });
      return;
    }
    if (!payment_date) {
      res.status(400).json({ error: 'Payment date is required.' });
      return;
    }

    const now = new Date().toISOString();
    const receipt = nextSerial('NS-RCP', 'payments');
    const initialStatus = req.user!.id === agr.landlord_id ? 'verified' : 'recorded';
    const verifiedBy = req.user!.id === agr.landlord_id ? req.user!.id : null;

    const id = Number(
      db
        .prepare(
          `INSERT INTO payments (
            receipt_number, agreement_id, recorded_by, billing_month, amount_bdt, utility_amount_bdt,
            payment_method, payment_date, reference_note, status, verified_by, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          receipt,
          agrId,
          req.user!.id,
          String(billing_month),
          amount,
          utility,
          payment_method,
          String(payment_date),
          typeof reference_note === 'string' ? reference_note.trim() : '',
          initialStatus,
          verifiedBy,
          now
        ).lastInsertRowid
    );

    const otherUserId = req.user!.id === agr.tenant_id ? agr.landlord_id : agr.tenant_id;
    createNotification({
      userId: otherUserId,
      titleEn: `Rent record ${receipt} logged (${billing_month})`,
      titleBn: `ভাড়া পরিশোধ ${receipt} নথিভুক্ত হয়েছে (${billing_month})`,
      bodyEn: `${req.user!.full_name} logged BDT ${amount.toLocaleString()} for ${agr.agreement_code}.`,
      bodyBn: `${req.user!.full_name} চুক্তি ${agr.agreement_code}-এর জন্য ${amount.toLocaleString()} টাকা নথিভুক্ত করেছেন।`,
      linkTab: 'payments',
      referenceId: id,
    });

    writeAuditLog({
      actorId: req.user!.id,
      action: 'PAYMENT_RECORDED',
      entityType: 'payments',
      entityId: id,
      details: `Logged rent record ${receipt} (${billing_month}) for ${agr.agreement_code}.`,
    });

    res.status(201).json({ payment: db.prepare('SELECT * FROM payments WHERE id = ?').get(id) });
  });

  router.post('/payments/:id/verify', authenticateBearer, requireRole('landlord', 'admin'), (req: AuthenticatedRequest, res: Response) => {
    const id = Number(req.params.id);
    const pay = db.prepare(`
      SELECT pay.*, a.landlord_id, a.tenant_id, a.agreement_code
      FROM payments pay
      JOIN agreements a ON a.id = pay.agreement_id
      WHERE pay.id = ?
    `).get(id) as
      | { id: number; receipt_number: string; landlord_id: number; tenant_id: number; agreement_code: string }
      | undefined;

    if (!pay) {
      res.status(404).json({ error: 'Payment record not found.' });
      return;
    }
    if (req.user!.role !== 'admin' && pay.landlord_id !== req.user!.id) {
      res.status(403).json({ error: 'Only the property landlord or administrator may verify this payment.' });
      return;
    }

    db.prepare("UPDATE payments SET status = 'verified', verified_by = ? WHERE id = ?").run(req.user!.id, id);

    createNotification({
      userId: pay.tenant_id,
      titleEn: `Rent receipt ${pay.receipt_number} verified`,
      titleBn: `ভাড়ার রসিদ ${pay.receipt_number} যাচাইকৃত`,
      bodyEn: `Your payment record under ${pay.agreement_code} has been verified by ${req.user!.full_name}.`,
      bodyBn: `চুক্তি ${pay.agreement_code}-এর অধীনে আপনার পরিশোধটি ${req.user!.full_name} যাচাই করেছেন।`,
      linkTab: 'payments',
      referenceId: id,
    });

    res.json({ payment: db.prepare('SELECT * FROM payments WHERE id = ?').get(id) });
  });

  return router;
}
