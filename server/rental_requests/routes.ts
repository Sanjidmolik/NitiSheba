import express, { type Response } from 'express';
import { authenticateBearer, requireRole, type AuthenticatedRequest } from '../accounts/auth.ts';
import { db, writeAuditLog } from '../common/db.ts';
import { createNotification } from '../common/notifications.ts';

export function createRentalRequestsRouter(): express.Router {
  const router = express.Router();

  router.get('/rental-requests', authenticateBearer, requireRole('tenant', 'landlord', 'admin'), (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const where = user.role === 'tenant' ? 'rr.tenant_id = ?' : user.role === 'landlord' ? 'rr.landlord_id = ?' : '1 = 1';
    const args = user.role === 'admin' ? [] : [user.id];
    const requests = db.prepare(`
      SELECT rr.*, p.title AS property_title, p.address AS property_address, p.area AS property_area,
        p.district AS property_district, p.base_rent_bdt, p.security_deposit_bdt, p.image_url,
        t.full_name AS tenant_name, t.email AS tenant_email, t.phone AS tenant_phone,
        l.full_name AS landlord_name, l.email AS landlord_email, l.phone AS landlord_phone
      FROM rental_requests rr
      JOIN properties p ON p.id = rr.property_id
      JOIN users t ON t.id = rr.tenant_id
      JOIN users l ON l.id = rr.landlord_id
      WHERE ${where}
      ORDER BY CASE rr.status WHEN 'pending' THEN 0 WHEN 'accepted' THEN 1 ELSE 2 END, rr.created_at DESC
    `).all(...args);
    res.json({ requests });
  });

  router.post('/rental-requests', authenticateBearer, requireRole('tenant'), (req: AuthenticatedRequest, res: Response) => {
    const propertyId = Number(req.body?.property_id);
    const preferredDate = typeof req.body?.preferred_move_in_date === 'string' ? req.body.preferred_move_in_date.trim() : '';
    const message = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 1000) : '';
    if (!Number.isSafeInteger(propertyId) || propertyId <= 0) { res.status(400).json({ error: 'Select a valid property.' }); return; }
    if (preferredDate) {
      const parsedDate = new Date(`${preferredDate}T00:00:00.000Z`);
      const today = new Date(new Date().toISOString().slice(0, 10));
      if (!/^\d{4}-\d{2}-\d{2}$/.test(preferredDate) || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== preferredDate || parsedDate < today) {
        res.status(400).json({ error: 'Preferred move-in date must be a valid date today or later.' }); return;
      }
    }
    const property = db.prepare('SELECT id, landlord_id, title, status FROM properties WHERE id = ?').get(propertyId) as { id: number; landlord_id: number; title: string; status: string } | undefined;
    if (!property) { res.status(404).json({ error: 'Property not found.' }); return; }
    if (property.landlord_id === req.user!.id) { res.status(400).json({ error: 'You cannot request your own property.' }); return; }
    if (property.status !== 'available') { res.status(409).json({ error: 'This property is no longer available.' }); return; }
    const existingAgreement = db.prepare("SELECT id FROM agreements WHERE property_id = ? AND status IN ('draft', 'pending_tenant', 'active') LIMIT 1").get(propertyId);
    if (existingAgreement) { res.status(409).json({ error: 'A rental agreement is already being processed for this property.' }); return; }
    const existing = db.prepare("SELECT id, status FROM rental_requests WHERE property_id = ? AND tenant_id = ? AND status IN ('pending', 'accepted')").get(propertyId, req.user!.id) as { id: number; status: string } | undefined;
    if (existing) { res.status(409).json({ error: existing.status === 'pending' ? 'You already have a pending request for this property.' : 'Your request for this property has already been accepted.' }); return; }
    const now = new Date().toISOString();
    const result = db.prepare("INSERT INTO rental_requests (property_id, tenant_id, landlord_id, preferred_move_in_date, message, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 'pending', ?, ?)").run(propertyId, req.user!.id, property.landlord_id, preferredDate || null, message, now, now);
    const id = Number(result.lastInsertRowid);
    createNotification({ userId: property.landlord_id, titleEn: 'New rental request', titleBn: 'নতুন ভাড়ার আবেদন', bodyEn: `${req.user!.full_name} is interested in ${property.title}.`, bodyBn: `${req.user!.full_name} ${property.title} ভাড়া নিতে আগ্রহী।`, linkTab: 'rental-requests', referenceId: id });
    writeAuditLog({ actorId: req.user!.id, action: 'RENTAL_REQUEST_CREATED', entityType: 'rental_requests', entityId: id, details: `Tenant requested property ${propertyId}.` });
    res.status(201).json({ request: db.prepare('SELECT * FROM rental_requests WHERE id = ?').get(id) });
  });

  router.patch('/rental-requests/:id/respond', authenticateBearer, requireRole('landlord'), (req: AuthenticatedRequest, res: Response) => {
    const id = Number(req.params.id);
    const decision = req.body?.decision;
    const response = typeof req.body?.response === 'string' ? req.body.response.trim().slice(0, 1000) : '';
    if (!Number.isSafeInteger(id) || !['accepted', 'rejected'].includes(decision)) { res.status(400).json({ error: 'Choose accept or reject for a valid request.' }); return; }
    const item = db.prepare('SELECT * FROM rental_requests WHERE id = ?').get(id) as { id: number; property_id: number; tenant_id: number; landlord_id: number; status: string } | undefined;
    if (!item) { res.status(404).json({ error: 'Rental request not found.' }); return; }
    if (item.landlord_id !== req.user!.id) { res.status(403).json({ error: 'You can only respond to requests for your own properties.' }); return; }
    if (item.status !== 'pending') { res.status(409).json({ error: 'This request has already been processed.' }); return; }
    if (decision === 'accepted') {
      const property = db.prepare('SELECT status FROM properties WHERE id = ?').get(item.property_id) as { status: string } | undefined;
      if (!property || property.status !== 'available') { res.status(409).json({ error: 'This property is no longer available.' }); return; }
      const anotherAccepted = db.prepare("SELECT id FROM rental_requests WHERE property_id = ? AND status = 'accepted' AND id <> ?").get(item.property_id, id);
      if (anotherAccepted) { res.status(409).json({ error: 'Another tenant has already been approved for this property.' }); return; }
    }
    const now = new Date().toISOString();
    db.prepare("UPDATE rental_requests SET status = ?, landlord_response = ?, responded_at = ?, updated_at = ? WHERE id = ? AND status = 'pending'").run(decision, response, now, now, id);
    const prop = db.prepare('SELECT title FROM properties WHERE id = ?').get(item.property_id) as { title: string };
    createNotification({ userId: item.tenant_id, titleEn: decision === 'accepted' ? 'Rental request accepted' : 'Rental request declined', titleBn: decision === 'accepted' ? 'ভাড়ার আবেদন গ্রহণ করা হয়েছে' : 'ভাড়ার আবেদন প্রত্যাখ্যান করা হয়েছে', bodyEn: `Your request for ${prop.title} was ${decision}.`, bodyBn: `${prop.title} এর জন্য আপনার আবেদন ${decision === 'accepted' ? 'গ্রহণ' : 'প্রত্যাখ্যান'} করা হয়েছে।`, linkTab: 'rental-requests', referenceId: id });
    writeAuditLog({ actorId: req.user!.id, action: `RENTAL_REQUEST_${decision.toUpperCase()}`, entityType: 'rental_requests', entityId: id, details: `Landlord ${decision} rental request ${id}.` });
    res.json({ request: db.prepare('SELECT * FROM rental_requests WHERE id = ?').get(id) });
  });

  router.patch('/rental-requests/:id/cancel', authenticateBearer, requireRole('tenant'), (req: AuthenticatedRequest, res: Response) => {
    const id = Number(req.params.id);
    const item = db.prepare('SELECT id, tenant_id, status FROM rental_requests WHERE id = ?').get(id) as { id: number; tenant_id: number; status: string } | undefined;
    if (!item) { res.status(404).json({ error: 'Rental request not found.' }); return; }
    if (item.tenant_id !== req.user!.id) { res.status(403).json({ error: 'You can only cancel your own requests.' }); return; }
    if (item.status !== 'pending') { res.status(409).json({ error: 'Only pending requests can be cancelled.' }); return; }
    db.prepare("UPDATE rental_requests SET status = 'cancelled', updated_at = ? WHERE id = ?").run(new Date().toISOString(), id);
    res.json({ success: true });
  });
  return router;
}
