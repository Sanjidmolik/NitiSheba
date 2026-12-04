import express, { type Response } from 'express';
import { authenticateBearer, requireRole, type AuthenticatedRequest } from '../accounts/auth.ts';
import { db, writeAuditLog } from '../common/db.ts';
import { createNotification, isNonNegativeInt, nextSerial } from '../common/notifications.ts';
import { paginateArray } from '../common/pagination.ts';

export function createAgreementsRouter(): express.Router {
  const router = express.Router();

  router.get('/agreements', authenticateBearer, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const baseSelect = `
      SELECT a.*,
             p.title AS property_title, p.address AS property_address, p.area AS property_area,
             p.district AS property_district, p.unit_number AS property_unit, p.floor_area_sqft,
             l.full_name AS landlord_name, l.email AS landlord_email, l.phone AS landlord_phone,
             t.full_name AS tenant_name, t.email AS tenant_email, t.phone AS tenant_phone
      FROM agreements a
      JOIN properties p ON p.id = a.property_id
      JOIN users l ON l.id = a.landlord_id
      JOIN users t ON t.id = a.tenant_id
    `;
    let rows: Array<Record<string, unknown>>;
    if (user.role === 'landlord') {
      rows = db.prepare(`${baseSelect} WHERE a.landlord_id = ? ORDER BY a.created_at DESC`).all(user.id) as Array<Record<string, unknown>>;
    } else if (user.role === 'tenant') {
      rows = db.prepare(`${baseSelect} WHERE a.tenant_id = ? ORDER BY a.created_at DESC`).all(user.id) as Array<Record<string, unknown>>;
    } else if (user.role === 'admin') {
      rows = db.prepare(`${baseSelect} ORDER BY a.created_at DESC`).all() as Array<Record<string, unknown>>;
    } else {
      rows = db.prepare(`
        ${baseSelect}
        WHERE a.id IN (SELECT DISTINCT agreement_id FROM disputes WHERE mediator_id = ? AND agreement_id IS NOT NULL)
        ORDER BY a.created_at DESC
      `).all(user.id) as Array<Record<string, unknown>>;
    }

    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const filtered = rows.filter((a) => {
      if (status && status !== 'all' && a.status !== status) return false;
      if (q) {
        const hay = `${a.agreement_code} ${a.property_title} ${a.tenant_name} ${a.landlord_name}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const { items: agreements, pagination } = paginateArray(filtered, req.query as Record<string, unknown>);
    res.json({ agreements, pagination });
  });

  router.post('/agreements', authenticateBearer, requireRole('landlord'), (req: AuthenticatedRequest, res: Response) => {
    const {
      property_id,
      tenant_email,
      agreement_type,
      monthly_rent_bdt,
      security_deposit_bdt,
      service_charge_bdt,
      utility_terms,
      start_date,
      end_date,
      notice_period_days,
      rent_due_day,
      annual_increment_pct,
      special_clauses,
    } = req.body ?? {};

    const propId = Number(property_id);
    const prop = db.prepare('SELECT * FROM properties WHERE id = ? AND landlord_id = ?').get(propId, req.user!.id) as
      | { id: number; title: string }
      | undefined;
    if (!prop) {
      res.status(404).json({ error: 'Selected property not found in your portfolio.' });
      return;
    }

    const email = typeof tenant_email === 'string' ? tenant_email.trim().toLowerCase() : '';
    const tenant = db.prepare("SELECT id, full_name, email FROM users WHERE email = ? AND role = 'tenant' AND is_active = 1").get(email) as
      | { id: number; full_name: string; email: string }
      | undefined;
    if (!tenant) {
      res.status(404).json({ error: 'No active registered Tenant found for that email address.' });
      return;
    }

    const monthlyRent = Number(monthly_rent_bdt);
    const deposit = Number(security_deposit_bdt);
    const serviceCharge = Number(service_charge_bdt ?? 0);
    const noticeDays = Number(notice_period_days ?? 60);
    const dueDay = Number(rent_due_day ?? 5);
    const incPct = Number(annual_increment_pct ?? 5);

    if (!['residential', 'commercial'].includes(agreement_type)) {
      res.status(400).json({ error: 'Agreement type must be residential or commercial.' });
      return;
    }
    if (!isNonNegativeInt(monthlyRent) || !isNonNegativeInt(deposit) || !isNonNegativeInt(serviceCharge)) {
      res.status(400).json({ error: 'Rent, security deposit, and service charge must be valid non-negative integers.' });
      return;
    }
    if (!start_date || !end_date || String(end_date) <= String(start_date)) {
      res.status(400).json({ error: 'End date must be after start date.' });
      return;
    }
    if (!Number.isInteger(noticeDays) || noticeDays < 15 || !Number.isInteger(dueDay) || dueDay < 1 || dueDay > 28) {
      res.status(400).json({ error: 'Notice period must be >= 15 days and rent due day between 1 and 28.' });
      return;
    }
    if (!utility_terms || String(utility_terms).trim().length < 5) {
      res.status(400).json({ error: 'Utility and billing responsibility terms are required.' });
      return;
    }

    const now = new Date().toISOString();
    const code = nextSerial('NS-AGR', 'agreements');

    const id = Number(
      db
        .prepare(
          `INSERT INTO agreements (
            agreement_code, property_id, landlord_id, tenant_id, parent_agreement_id, agreement_type,
            monthly_rent_bdt, security_deposit_bdt, service_charge_bdt, utility_terms,
            start_date, end_date, notice_period_days, rent_due_day, annual_increment_pct,
            special_clauses, landlord_confirmed, tenant_confirmed, landlord_confirmed_at, tenant_confirmed_at,
            status, created_at, updated_at
          ) VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?, NULL, 'pending_tenant', ?, ?)`
        )
        .run(
          code,
          propId,
          req.user!.id,
          tenant.id,
          agreement_type,
          monthlyRent,
          deposit,
          serviceCharge,
          String(utility_terms).trim(),
          String(start_date),
          String(end_date),
          noticeDays,
          dueDay,
          Number.isFinite(incPct) && incPct >= 0 ? incPct : 5,
          typeof special_clauses === 'string' ? special_clauses.trim() : '',
          now,
          now,
          now
        ).lastInsertRowid
    );

    createNotification({
      userId: tenant.id,
      titleEn: 'New rental agreement awaiting your confirmation',
      titleBn: 'নতুন ভাড়া চুক্তিপত্র আপনার সম্মতির জন্য অপেক্ষমাণ',
      bodyEn: `${req.user!.full_name} issued agreement ${code} for ${prop.title}. Please review and confirm.`,
      bodyBn: `${req.user!.full_name} ${prop.title}-এর জন্য চুক্তি ${code} প্রেরণ করেছেন।`,
      linkTab: 'agreements',
      referenceId: id,
    });

    writeAuditLog({
      actorId: req.user!.id,
      action: 'AGREEMENT_CREATED',
      entityType: 'agreements',
      entityId: id,
      details: `Issued rental agreement ${code} to tenant ${tenant.email}.`,
    });

    res.status(201).json({ agreement: db.prepare('SELECT * FROM agreements WHERE id = ?').get(id) });
  });

  router.post('/agreements/:id/confirm', authenticateBearer, (req: AuthenticatedRequest, res: Response) => {
    const id = Number(req.params.id);
    const agr = db.prepare('SELECT * FROM agreements WHERE id = ?').get(id) as
      | { id: number; agreement_code: string; property_id: number; landlord_id: number; tenant_id: number; status: string }
      | undefined;

    if (!agr) {
      res.status(404).json({ error: 'Agreement not found.' });
      return;
    }
    if (agr.tenant_id !== req.user!.id && agr.landlord_id !== req.user!.id) {
      res.status(403).json({ error: 'Only parties to this agreement can confirm it.' });
      return;
    }
    if (agr.status === 'terminated' || agr.status === 'expired') {
      res.status(400).json({ error: 'Closed agreements cannot be confirmed.' });
      return;
    }

    const now = new Date().toISOString();
    if (req.user!.id === agr.tenant_id) {
      db.prepare(`
        UPDATE agreements
        SET tenant_confirmed = 1, tenant_confirmed_at = ?, status = 'active', updated_at = ?
        WHERE id = ?
      `).run(now, now, id);
      db.prepare("UPDATE properties SET status = 'occupied', updated_at = ? WHERE id = ?").run(now, agr.property_id);
      createNotification({
        userId: agr.landlord_id,
        titleEn: `Agreement ${agr.agreement_code} activated`,
        titleBn: `চুক্তি ${agr.agreement_code} সক্রিয় হয়েছে`,
        bodyEn: `${req.user!.full_name} confirmed the agreement terms. Lease is now active.`,
        bodyBn: `${req.user!.full_name} চুক্তির শর্তাবলি নিশ্চিত করেছেন।`,
        linkTab: 'agreements',
        referenceId: id,
      });
      writeAuditLog({
        actorId: req.user!.id,
        action: 'AGREEMENT_ACTIVATED',
        entityType: 'agreements',
        entityId: id,
        details: `Tenant confirmed agreement ${agr.agreement_code}.`,
      });
    } else {
      db.prepare(`UPDATE agreements SET landlord_confirmed = 1, landlord_confirmed_at = ?, updated_at = ? WHERE id = ?`)
        .run(now, now, id);
    }

    res.json({ agreement: db.prepare('SELECT * FROM agreements WHERE id = ?').get(id) });
  });

  router.post('/agreements/:id/renew', authenticateBearer, requireRole('landlord'), (req: AuthenticatedRequest, res: Response) => {
    const id = Number(req.params.id);
    const oldAgr = db.prepare('SELECT * FROM agreements WHERE id = ? AND landlord_id = ?').get(id, req.user!.id) as
      | Record<string, unknown>
      | undefined;
    if (!oldAgr) {
      res.status(404).json({ error: 'Agreement not found.' });
      return;
    }

    const newEndDate = typeof req.body?.end_date === 'string' ? req.body.end_date : '';
    const newStartDate = typeof req.body?.start_date === 'string' ? req.body.start_date : String(oldAgr.end_date);
    const newRent = req.body?.monthly_rent_bdt !== undefined ? Number(req.body.monthly_rent_bdt) : Number(oldAgr.monthly_rent_bdt);

    if (!newEndDate || newEndDate <= newStartDate || !isNonNegativeInt(newRent)) {
      res.status(400).json({ error: 'Valid renewal start/end dates and monthly rent are required.' });
      return;
    }

    const now = new Date().toISOString();
    const code = nextSerial('NS-AGR', 'agreements');

    db.prepare("UPDATE agreements SET status = 'expired', updated_at = ? WHERE id = ?").run(now, id);

    const newId = Number(
      db
        .prepare(
          `INSERT INTO agreements (
            agreement_code, property_id, landlord_id, tenant_id, parent_agreement_id, agreement_type,
            monthly_rent_bdt, security_deposit_bdt, service_charge_bdt, utility_terms,
            start_date, end_date, notice_period_days, rent_due_day, annual_increment_pct,
            special_clauses, landlord_confirmed, tenant_confirmed, landlord_confirmed_at, tenant_confirmed_at,
            status, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?, NULL, 'pending_tenant', ?, ?)`
        )
        .run(
          code,
          Number(oldAgr.property_id),
          Number(oldAgr.landlord_id),
          Number(oldAgr.tenant_id),
          id,
          String(oldAgr.agreement_type),
          newRent,
          Number(oldAgr.security_deposit_bdt),
          Number(oldAgr.service_charge_bdt),
          String(oldAgr.utility_terms),
          newStartDate,
          newEndDate,
          Number(oldAgr.notice_period_days),
          Number(oldAgr.rent_due_day),
          Number(oldAgr.annual_increment_pct),
          String(oldAgr.special_clauses || ''),
          now,
          now,
          now
        ).lastInsertRowid
    );

    createNotification({
      userId: Number(oldAgr.tenant_id),
      titleEn: `Renewal agreement ${code} issued`,
      titleBn: `চুক্তি নবায়ন প্রস্তাব ${code} প্রেরিত হয়েছে`,
      bodyEn: `${req.user!.full_name} issued renewal terms (${newStartDate} to ${newEndDate}). Please confirm.`,
      bodyBn: `${req.user!.full_name} নবায়নকৃত চুক্তি ${code} পাঠিয়েছেন।`,
      linkTab: 'agreements',
      referenceId: newId,
    });

    res.status(201).json({ agreement: db.prepare('SELECT * FROM agreements WHERE id = ?').get(newId) });
  });

  router.post('/agreements/:id/terminate', authenticateBearer, (req: AuthenticatedRequest, res: Response) => {
    const id = Number(req.params.id);
    const agr = db.prepare('SELECT * FROM agreements WHERE id = ?').get(id) as
      | { id: number; agreement_code: string; property_id: number; landlord_id: number; tenant_id: number }
      | undefined;
    if (!agr) {
      res.status(404).json({ error: 'Agreement not found.' });
      return;
    }
    if (req.user!.role !== 'admin' && req.user!.id !== agr.landlord_id && req.user!.id !== agr.tenant_id) {
      res.status(403).json({ error: 'Unauthorized to terminate this agreement.' });
      return;
    }

    const now = new Date().toISOString();
    db.prepare("UPDATE agreements SET status = 'terminated', updated_at = ? WHERE id = ?").run(now, id);
    db.prepare("UPDATE properties SET status = 'available', updated_at = ? WHERE id = ?").run(now, agr.property_id);

    const notifyTarget = req.user!.id === agr.landlord_id ? agr.tenant_id : agr.landlord_id;
    createNotification({
      userId: notifyTarget,
      titleEn: `Agreement ${agr.agreement_code} marked terminated`,
      titleBn: `চুক্তি ${agr.agreement_code} সমাপ্ত ঘোষণা করা হয়েছে`,
      bodyEn: `${req.user!.full_name} marked agreement ${agr.agreement_code} as terminated.`,
      bodyBn: `${req.user!.full_name} চুক্তি ${agr.agreement_code} সমাপ্ত হিসেবে চিহ্নিত করেছেন।`,
      linkTab: 'agreements',
      referenceId: id,
    });

    writeAuditLog({
      actorId: req.user!.id,
      action: 'AGREEMENT_TERMINATED',
      entityType: 'agreements',
      entityId: id,
      details: `Terminated rental agreement ${agr.agreement_code}.`,
    });

    res.json({ agreement: db.prepare('SELECT * FROM agreements WHERE id = ?').get(id) });
  });

  return router;
}
