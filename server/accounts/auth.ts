import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { db, hashPassword, verifyPassword } from '../common/db.ts';

export type UserRole = 'tenant' | 'landlord' | 'mediator' | 'admin';

export interface AuthUser {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  nid_number: string;
  role: UserRole;
  preferred_language: 'en' | 'bn';
  is_active: number;
  created_at: string;
  mediator_status?: 'pending' | 'verified' | 'suspended' | null;
  email_verified?: number;
  phone_verified?: number;
  identity_verified?: number;
  landlord_verified?: number;
  avatar_filename?: string | null;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
  tokenHash?: string;
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function createSession(userId: number): string {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const now = new Date();
  const expires = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  db.prepare(`
    INSERT INTO sessions (token_hash, user_id, expires_at, created_at)
    VALUES (?, ?, ?, ?)
  `).run(tokenHash, userId, expires.toISOString(), now.toISOString());
  return rawToken;
}

export function deleteSessionByHash(tokenHash: string): void {
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
}

export function getUserById(userId: number): AuthUser | null {
  const user = db.prepare(`
    SELECT u.id, u.full_name, u.email, u.phone, u.nid_number, u.role, u.preferred_language, u.is_active, u.created_at,
           m.verification_status AS mediator_status,
           up.email_verified, up.avatar_filename,
           EXISTS(SELECT 1 FROM phone_verification_status pvs WHERE pvs.user_id = u.id AND pvs.verified_at IS NOT NULL) AS phone_verified,
           EXISTS(SELECT 1 FROM verification_applications va WHERE va.user_id = u.id AND va.verification_type = 'identity' AND va.status = 'approved') AS identity_verified,
           EXISTS(SELECT 1 FROM verification_applications va WHERE va.user_id = u.id AND va.verification_type = 'landlord' AND va.status = 'approved') AS landlord_verified
    FROM users u
    LEFT JOIN mediators m ON m.user_id = u.id
    LEFT JOIN user_profiles up ON up.user_id = u.id
    WHERE u.id = ?
  `).get(userId) as unknown as AuthUser | undefined;
  return user ?? null;
}

export function authenticateBearer(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const rawToken = authHeader.slice(7).trim();
  if (!rawToken) {
    res.status(401).json({ error: 'Invalid authorization token.' });
    return;
  }
  const tokenHash = hashToken(rawToken);
  const session = db.prepare(`
    SELECT user_id, expires_at FROM sessions WHERE token_hash = ?
  `).get(tokenHash) as { user_id: number; expires_at: string } | undefined;

  if (!session || new Date(session.expires_at).getTime() < Date.now()) {
    if (session) deleteSessionByHash(tokenHash);
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
    return;
  }

  const user = getUserById(session.user_id);
  if (!user || !user.is_active) {
    res.status(403).json({ error: 'Account is inactive or suspended.' });
    return;
  }

  req.user = user;
  req.tokenHash = tokenHash;
  next();
}

export function requireRole(...roles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: 'You do not have permission to perform this action.' });
      return;
    }
    next();
  };
}

export function getAdminBootstrapStatus(): {
  hasEnvPasscode: boolean;
  hasClaimedAdmin: boolean;
  needsClaim: boolean;
} {
  const envPass = (process.env.ADMIN_PASSCODE ?? '').trim();
  const adminRow = db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get() as { id: number } | undefined;
  const hasEnvPasscode = envPass.length > 0;
  const hasClaimedAdmin = Boolean(adminRow);
  return {
    hasEnvPasscode,
    hasClaimedAdmin,
    needsClaim: !hasEnvPasscode && !hasClaimedAdmin,
  };
}

export function verifyAdminCredential(passcode: string): AuthUser | null {
  const envPass = (process.env.ADMIN_PASSCODE ?? '').trim();
  const adminRow = db.prepare("SELECT * FROM users WHERE role = 'admin' LIMIT 1").get() as unknown as
    | (AuthUser & { password_hash: string })
    | undefined;

  if (envPass.length > 0) {
    const a = Buffer.from(passcode);
    const b = Buffer.from(envPass);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }
    if (adminRow) {
      return getUserById(adminRow.id);
    }
    const now = new Date().toISOString();
    const insertedId = Number(
      db.prepare(`
        INSERT INTO users (full_name, email, phone, nid_number, password_hash, role, preferred_language, is_active, created_at, updated_at)
        VALUES (?, ?, ?, '', ?, 'admin', 'en', 1, ?, ?)
      `).run('NitiSheba System Administrator', 'admin@nitisheba.bd', '+8801700000000', hashPassword(envPass), now, now).lastInsertRowid
    );
    db.prepare(`
      INSERT INTO user_profiles (user_id, email_verified, updated_at) VALUES (?, 1, ?)
    `).run(insertedId, now);
    return getUserById(insertedId);
  }

  if (!adminRow) return null;
  if (!verifyPassword(passcode, adminRow.password_hash)) return null;
  return getUserById(adminRow.id);
}
