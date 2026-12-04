import express, { type NextFunction, type Response } from 'express';
import fs from 'node:fs';
import { authenticateBearer, getUserById, type AuthenticatedRequest } from '../accounts/auth.ts';
import { db, writeAuditLog } from '../common/db.ts';
import { AVATAR_STORAGE_DIR, avatarUpload, resolveConfinedFile } from '../common/storage.ts';

export function createUserProfilesRouter(): express.Router {
  const router = express.Router();

  router.get('/profile', authenticateBearer, (req: AuthenticatedRequest, res: Response) => {
    const profile = db.prepare('SELECT * FROM user_profiles WHERE user_id = ?').get(req.user!.id);
    res.json({ user: req.user, profile });
  });

  router.patch('/profile', authenticateBearer, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const fullName =
      typeof req.body?.full_name === 'string' && req.body.full_name.trim()
        ? req.body.full_name.trim()
        : user.full_name;
    const phone =
      typeof req.body?.phone === 'string' && req.body.phone.trim()
        ? req.body.phone.trim()
        : user.phone;
    const nidNumber = user.nid_number; // NID changes are accepted only through admin-reviewed identity verification.
    const lang =
      req.body?.preferred_language === 'bn'
        ? 'bn'
        : req.body?.preferred_language === 'en'
        ? 'en'
        : user.preferred_language;

    const now = new Date().toISOString();
    db.prepare(`
      UPDATE users SET full_name = ?, phone = ?, nid_number = ?, preferred_language = ?, updated_at = ?
      WHERE id = ?
    `).run(fullName, phone, nidNumber, lang, now, user.id);

    if (phone !== user.phone) {
      db.prepare('DELETE FROM phone_verification_status WHERE user_id = ?').run(user.id);
      db.prepare('DELETE FROM phone_verification_codes WHERE user_id = ?').run(user.id);
    }

    const address = typeof req.body?.address === 'string' ? req.body.address.trim() : '';
    const city = typeof req.body?.city === 'string' ? req.body.city.trim() : 'Dhaka';
    const occupation = typeof req.body?.occupation === 'string' ? req.body.occupation.trim() : '';
    const emergencyContact = typeof req.body?.emergency_contact === 'string' ? req.body.emergency_contact.trim() : '';
    const bio = typeof req.body?.bio === 'string' ? req.body.bio.trim() : '';

    const exists = db.prepare('SELECT id FROM user_profiles WHERE user_id = ?').get(user.id);
    if (exists) {
      db.prepare(`
        UPDATE user_profiles SET address = ?, city = ?, occupation = ?, emergency_contact = ?, bio = ?, updated_at = ?
        WHERE user_id = ?
      `).run(address, city, occupation, emergencyContact, bio, now, user.id);
    } else {
      db.prepare(`
        INSERT INTO user_profiles (user_id, address, city, occupation, emergency_contact, bio, email_verified, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, 0, ?)
      `).run(user.id, address, city, occupation, emergencyContact, bio, now);
    }

    writeAuditLog({
      actorId: user.id,
      action: 'PROFILE_UPDATED',
      entityType: 'user_profiles',
      entityId: user.id,
      details: 'User updated personal profile and contact metadata.',
    });

    const profile = db.prepare('SELECT * FROM user_profiles WHERE user_id = ?').get(user.id);
    res.json({ user: getUserById(user.id), profile });
  });

  // Backwards-compatible alias
  router.patch('/auth/profile', authenticateBearer, (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    req.url = '/profile';
    next();
  });

  router.post('/profile/avatar', authenticateBearer, (req: AuthenticatedRequest, res: Response) => {
    avatarUpload.single('avatar')(req, res, (err: unknown) => {
      if (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Avatar upload failed.' });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'Please select a PNG, JPG, or WEBP image (max 2 MB).' });
        return;
      }
      const now = new Date().toISOString();
      db.prepare('UPDATE user_profiles SET avatar_filename = ?, updated_at = ? WHERE user_id = ?')
        .run(req.file.filename, now, req.user!.id);

      res.json({ user: getUserById(req.user!.id), avatar_filename: req.file.filename });
    });
  });

  router.get('/profile/avatar/:filename', authenticateBearer, (req: AuthenticatedRequest, res: Response) => {
    const file = String(req.params.filename || '');
    const resolved = resolveConfinedFile(AVATAR_STORAGE_DIR, file);
    if (!resolved) {
      res.status(404).json({ error: 'Avatar not found.' });
      return;
    }
    fs.createReadStream(resolved).pipe(res);
  });

  return router;
}
