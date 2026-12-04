import express, { type Response } from 'express';
import fs from 'node:fs';
import { PRIVATE_STORAGE_DIR, propertyImageUpload, resolveConfinedFile } from '../common/storage.ts';
import { authenticateBearer, requireRole, type AuthenticatedRequest } from '../accounts/auth.ts';
import { db, writeAuditLog } from '../common/db.ts';
import { isNonNegativeInt } from '../common/notifications.ts';
import { paginateArray } from '../common/pagination.ts';

export function createPropertiesRouter(): express.Router {
  const router = express.Router();

  router.get('/properties', authenticateBearer, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    let rows: Array<Record<string, unknown>>;
    if (user.role === 'landlord') {
      rows = db.prepare(`
        SELECT p.*, u.full_name AS landlord_name, u.phone AS landlord_phone, u.email AS landlord_email,
          up.address AS landlord_address, up.city AS landlord_city, up.bio AS landlord_bio,
          EXISTS(SELECT 1 FROM verification_applications va WHERE va.user_id = u.id AND va.verification_type = 'landlord' AND va.status = 'approved') AS landlord_verified
        FROM properties p
        JOIN users u ON u.id = p.landlord_id
        LEFT JOIN user_profiles up ON up.user_id = u.id
        WHERE p.landlord_id = ?
        ORDER BY p.created_at DESC
      `).all(user.id) as Array<Record<string, unknown>>;
    } else if (user.role === 'admin') {
      rows = db.prepare(`
        SELECT p.*, u.full_name AS landlord_name, u.phone AS landlord_phone, u.email AS landlord_email,
          up.address AS landlord_address, up.city AS landlord_city, up.bio AS landlord_bio,
          EXISTS(SELECT 1 FROM verification_applications va WHERE va.user_id = u.id AND va.verification_type = 'landlord' AND va.status = 'approved') AS landlord_verified
        FROM properties p
        JOIN users u ON u.id = p.landlord_id
        LEFT JOIN user_profiles up ON up.user_id = u.id
        ORDER BY p.created_at DESC
      `).all() as Array<Record<string, unknown>>;
    } else {
      rows = db.prepare(`
        SELECT DISTINCT p.*, u.full_name AS landlord_name, u.phone AS landlord_phone, u.email AS landlord_email,
          up.address AS landlord_address, up.city AS landlord_city, up.bio AS landlord_bio,
          EXISTS(SELECT 1 FROM verification_applications va WHERE va.user_id = u.id AND va.verification_type = 'landlord' AND va.status = 'approved') AS landlord_verified
        FROM properties p
        JOIN users u ON u.id = p.landlord_id
        LEFT JOIN user_profiles up ON up.user_id = u.id
        LEFT JOIN agreements a ON a.property_id = p.id
        WHERE p.status = 'available' OR a.tenant_id = ?
        ORDER BY p.created_at DESC
      `).all(user.id) as Array<Record<string, unknown>>;
    }

    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const propType = typeof req.query.property_type === 'string' ? req.query.property_type.trim() : '';
    const sort = typeof req.query.sort === 'string' ? req.query.sort : '';

    let filtered = rows.filter((p) => {
      if (status && status !== 'all' && p.status !== status) return false;
      if (propType && propType !== 'all' && p.property_type !== propType) return false;
      if (q) {
        const hay = `${p.title} ${p.area} ${p.district} ${p.address}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sort === 'rent_asc') {
      filtered = [...filtered].sort((a, b) => Number(a.base_rent_bdt) - Number(b.base_rent_bdt));
    } else if (sort === 'rent_desc') {
      filtered = [...filtered].sort((a, b) => Number(b.base_rent_bdt) - Number(a.base_rent_bdt));
    }

    const { items: properties, pagination } = paginateArray(filtered, req.query as Record<string, unknown>);
    res.json({ properties, pagination });
  });

  router.get('/properties/:id/photos', authenticateBearer, (req: AuthenticatedRequest, res: Response) => {
    const id = Number(req.params.id);
    const property = db.prepare('SELECT id, landlord_id, image_url FROM properties WHERE id = ?').get(id) as { id: number; landlord_id: number; image_url: string } | undefined;
    if (!property) { res.status(404).json({ error: 'Property not found.' }); return; }
    const images = db.prepare('SELECT id, filename FROM property_images WHERE property_id = ? ORDER BY id').all(id) as Array<{ id: number; filename: string }>;
    const photos = images.flatMap((img) => {
      const file = resolveConfinedFile(PRIVATE_STORAGE_DIR, img.filename);
      if (!file) return [];
      const ext = img.filename.toLowerCase().split('.').pop();
      const mime = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
      return [{ id: img.id, url: `data:${mime};base64,${fs.readFileSync(file).toString('base64')}` }];
    });
    if (!photos.length && property.image_url) photos.push({ id: 0, url: property.image_url });
    res.json({ photos });
  });

  router.get('/properties/:id/photos/:filename', authenticateBearer, (req: AuthenticatedRequest, res: Response) => {
    const id = Number(req.params.id);
    const filename = String(req.params.filename || '');
    const exists = db.prepare('SELECT id FROM property_images WHERE property_id = ? AND filename = ?').get(id, filename);
    const resolved = exists ? resolveConfinedFile(PRIVATE_STORAGE_DIR, filename) : null;
    if (!resolved) { res.status(404).json({ error: 'Property photo not found.' }); return; }
    res.setHeader('Cache-Control', 'private, max-age=3600');
    fs.createReadStream(resolved).pipe(res);
  });

  router.post('/properties/:id/photos', authenticateBearer, requireRole('landlord'), (req: AuthenticatedRequest, res: Response) => {
    propertyImageUpload.array('photos', 8)(req, res, (err: unknown) => {
      if (err) { res.status(400).json({ error: err instanceof Error ? err.message : 'Photo upload failed.' }); return; }
      const id = Number(req.params.id);
      const property = db.prepare('SELECT id, landlord_id FROM properties WHERE id = ?').get(id) as { id: number; landlord_id: number } | undefined;
      if (!property || property.landlord_id !== req.user!.id) {
        const files = (req.files || []) as Express.Multer.File[];
        for (const file of files) fs.unlink(file.path, () => undefined);
        res.status(property ? 403 : 404).json({ error: property ? 'You may only add photos to your own property.' : 'Property not found.' });
        return;
      }
      const files = (req.files || []) as Express.Multer.File[];
      if (!files.length) { res.status(400).json({ error: 'Choose at least one JPG, PNG, or WEBP photo (max 5 MB each).' }); return; }
      const current = db.prepare('SELECT COUNT(*) AS count FROM property_images WHERE property_id = ?').get(id) as { count: number };
      if (current.count + files.length > 8) {
        for (const file of files) fs.unlink(file.path, () => undefined);
        res.status(400).json({ error: 'A property can have a maximum of 8 gallery photos.' });
        return;
      }
      const insert = db.prepare('INSERT INTO property_images (property_id, filename, created_at) VALUES (?, ?, ?)');
      const now = new Date().toISOString();
      for (const file of files) insert.run(id, file.filename, now);
      res.status(201).json({ uploaded: files.length });
    });
  });

  router.post('/properties', authenticateBearer, requireRole('landlord'), (req: AuthenticatedRequest, res: Response) => {
    const {
      title,
      property_type,
      division,
      district,
      area,
      address,
      unit_number,
      num_rooms,
      floor_area_sqft,
      base_rent_bdt,
      security_deposit_bdt,
      description,
    } = req.body ?? {};

    if (!title || !['residential', 'commercial'].includes(property_type) || !division || !district || !area || !address || !unit_number) {
      res.status(400).json({ error: 'All property location, unit, and type fields are required.' });
      return;
    }
    const rooms = Number(num_rooms ?? 2);
    const areaSqft = Number(floor_area_sqft);
    const rentBdt = Number(base_rent_bdt);
    const depositBdt = Number(security_deposit_bdt ?? rentBdt * 2);

    if (!Number.isInteger(rooms) || rooms < 1 || !Number.isInteger(areaSqft) || areaSqft <= 0 || !isNonNegativeInt(rentBdt) || !isNonNegativeInt(depositBdt)) {
      res.status(400).json({ error: 'Rooms, floor area, monthly rent, and deposit must be valid positive numbers.' });
      return;
    }

    const now = new Date().toISOString();
    const imgUrl =
      property_type === 'commercial'
        ? '/src/assets/images/property_commercial_dhaka_1796184841358.jpg'
        : '/src/assets/images/property_residential_dhaka_1796184841289.jpg';

    const id = Number(
      db
        .prepare(
          `INSERT INTO properties (
            landlord_id, title, property_type, division, district, area, address, unit_number,
            num_rooms, floor_area_sqft, base_rent_bdt, security_deposit_bdt, image_url, description, status, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'available', ?, ?)`
        )
        .run(
          req.user!.id,
          String(title).trim(),
          property_type,
          String(division).trim(),
          String(district).trim(),
          String(area).trim(),
          String(address).trim(),
          String(unit_number).trim(),
          rooms,
          areaSqft,
          rentBdt,
          depositBdt,
          imgUrl,
          typeof description === 'string' ? description.trim() : '',
          now,
          now
        ).lastInsertRowid
    );

    writeAuditLog({
      actorId: req.user!.id,
      action: 'PROPERTY_CREATED',
      entityType: 'properties',
      entityId: id,
      details: `Registered ${property_type} property "${String(title).trim()}".`,
    });

    res.status(201).json({ property: db.prepare('SELECT * FROM properties WHERE id = ?').get(id) });
  });

  router.patch('/properties/:id', authenticateBearer, requireRole('landlord', 'admin'), (req: AuthenticatedRequest, res: Response) => {
    const id = Number(req.params.id);
    const prop = db.prepare('SELECT * FROM properties WHERE id = ?').get(id) as
      | { id: number; landlord_id: number; title: string; num_rooms: number; status: string; base_rent_bdt: number; security_deposit_bdt: number; description: string }
      | undefined;
    if (!prop) {
      res.status(404).json({ error: 'Property not found.' });
      return;
    }
    if (req.user!.role !== 'admin' && prop.landlord_id !== req.user!.id) {
      res.status(403).json({ error: 'You may only update your own properties.' });
      return;
    }
    const title = typeof req.body?.title === 'string' && req.body.title.trim() ? req.body.title.trim() : prop.title;
    const status = ['available', 'occupied', 'maintenance'].includes(req.body?.status) ? req.body.status : prop.status;
    const baseRent = req.body?.base_rent_bdt !== undefined ? Number(req.body.base_rent_bdt) : prop.base_rent_bdt;
    const deposit = req.body?.security_deposit_bdt !== undefined ? Number(req.body.security_deposit_bdt) : prop.security_deposit_bdt;
    const rooms = req.body?.num_rooms !== undefined ? Number(req.body.num_rooms) : prop.num_rooms;
    if (!isNonNegativeInt(baseRent) || !isNonNegativeInt(deposit) || !Number.isInteger(rooms) || rooms < 1) {
      res.status(400).json({ error: 'Invalid rent, deposit, or room count.' });
      return;
    }
    const description = typeof req.body?.description === 'string' ? req.body.description.trim() : prop.description;

    db.prepare(
      'UPDATE properties SET title = ?, status = ?, base_rent_bdt = ?, security_deposit_bdt = ?, num_rooms = ?, description = ?, updated_at = ? WHERE id = ?'
    ).run(title, status, baseRent, deposit, rooms, description, new Date().toISOString(), id);

    res.json({ property: db.prepare('SELECT * FROM properties WHERE id = ?').get(id) });
  });

  router.delete('/properties/:id', authenticateBearer, requireRole('landlord', 'admin'), (req: AuthenticatedRequest, res: Response) => {
    const id = Number(req.params.id);
    const prop = db.prepare('SELECT id, landlord_id, title FROM properties WHERE id = ?').get(id) as
      | { id: number; landlord_id: number; title: string }
      | undefined;
    if (!prop) {
      res.status(404).json({ error: 'Property not found.' });
      return;
    }
    if (req.user!.role !== 'admin' && prop.landlord_id !== req.user!.id) {
      res.status(403).json({ error: 'You may only delete your own properties.' });
      return;
    }
    const linked = db.prepare('SELECT COUNT(*) AS c FROM agreements WHERE property_id = ?').get(id) as { c: number };
    if (linked.c > 0) {
      res.status(409).json({ error: 'Cannot delete a property with historical or active rental agreements.' });
      return;
    }
    db.prepare('DELETE FROM properties WHERE id = ?').run(id);
    writeAuditLog({
      actorId: req.user!.id,
      action: 'PROPERTY_DELETED',
      entityType: 'properties',
      entityId: id,
      details: `Deleted property "${prop.title}".`,
    });
    res.json({ ok: true });
  });

  return router;
}
