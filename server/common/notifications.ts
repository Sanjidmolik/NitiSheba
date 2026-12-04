import { db } from './db.ts';

export function createNotification(params: {
  userId: number;
  titleEn: string;
  titleBn: string;
  bodyEn: string;
  bodyBn: string;
  linkTab: string;
  referenceId?: number | null;
}): void {
  db.prepare(`
    INSERT INTO notifications (user_id, title_en, title_bn, body_en, body_bn, link_tab, reference_id, is_read, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)
  `).run(
    params.userId,
    params.titleEn,
    params.titleBn,
    params.bodyEn,
    params.bodyBn,
    params.linkTab,
    params.referenceId ?? null,
    new Date().toISOString()
  );
}

export function nextSerial(prefix: string, table: 'agreements' | 'payments' | 'disputes'): string {
  const year = new Date().getFullYear();
  const row = db.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get() as { count: number };
  const seq = String(row.count + 1).padStart(4, '0');
  const suffix = Math.random().toString(36).slice(2, 5).toUpperCase();
  return `${prefix}-${year}-${seq}-${suffix}`;
}

export function isNonNegativeInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}
