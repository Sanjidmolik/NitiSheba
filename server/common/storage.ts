import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';

export const PRIVATE_STORAGE_DIR = path.resolve(process.cwd(), 'storage', 'private');
export const AVATAR_STORAGE_DIR = path.resolve(process.cwd(), 'storage', 'avatars');
export const ATTACHMENT_STORAGE_DIR = path.resolve(process.cwd(), 'storage', 'attachments');
export const VERIFICATION_STORAGE_DIR = path.resolve(process.cwd(), 'storage', 'private', 'verification');

fs.mkdirSync(PRIVATE_STORAGE_DIR, { recursive: true });
fs.mkdirSync(AVATAR_STORAGE_DIR, { recursive: true });
fs.mkdirSync(ATTACHMENT_STORAGE_DIR, { recursive: true });
fs.mkdirSync(VERIFICATION_STORAGE_DIR, { recursive: true });

export const ALLOWED_EVIDENCE_MIMES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
]);

export const ALLOWED_IMAGE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
]);

const MIME_TO_EXT: Record<string, string> = {
  'application/pdf': '.pdf',
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
};

function makeUpload(destDir: string, allowedMimes: Set<string>, maxBytes: number) {
  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, destDir),
    filename: (_req, file, cb) => {
      const ext = MIME_TO_EXT[file.mimetype] ?? '.bin';
      cb(null, `${Date.now()}-${crypto.randomUUID()}${ext}`);
    },
  });
  return multer({
    storage,
    limits: { fileSize: maxBytes },
    fileFilter: (_req, file, cb) => {
      if (!allowedMimes.has(file.mimetype)) {
        cb(new Error('Unsupported file type.'));
        return;
      }
      cb(null, true);
    },
  });
}

export const evidenceUpload = makeUpload(PRIVATE_STORAGE_DIR, ALLOWED_EVIDENCE_MIMES, 5 * 1024 * 1024);
export const avatarUpload = makeUpload(AVATAR_STORAGE_DIR, ALLOWED_IMAGE_MIMES, 2 * 1024 * 1024);
export const messageAttachmentUpload = makeUpload(ATTACHMENT_STORAGE_DIR, ALLOWED_EVIDENCE_MIMES, 5 * 1024 * 1024);
export const propertyImageUpload = makeUpload(PRIVATE_STORAGE_DIR, ALLOWED_IMAGE_MIMES, 5 * 1024 * 1024);
export const verificationDocumentUpload = makeUpload(VERIFICATION_STORAGE_DIR, ALLOWED_EVIDENCE_MIMES, 5 * 1024 * 1024);

export function resolveConfinedFile(baseDir: string, storedFilename: string): string | null {
  if (!storedFilename || storedFilename.includes('/') || storedFilename.includes('\\') || storedFilename.includes('..')) {
    return null;
  }
  const resolved = path.resolve(baseDir, storedFilename);
  if (!resolved.startsWith(baseDir + path.sep)) {
    return null;
  }
  if (!fs.existsSync(resolved)) {
    return null;
  }
  return resolved;
}
