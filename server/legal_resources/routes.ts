import express, { type Request, type Response } from 'express';
import { authenticateBearer, requireRole, type AuthenticatedRequest } from '../accounts/auth.ts';
import { db, writeAuditLog } from '../common/db.ts';

export function createLegalResourcesRouter(): express.Router {
  const router = express.Router();

  router.get('/legal-articles', (req: Request, res: Response) => {
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const articleType = typeof req.query.article_type === 'string' ? req.query.article_type.trim() : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const includeUnpublished = req.query.include_unpublished === '1';

    let sql = 'SELECT * FROM legal_articles WHERE 1=1';
    const params: (string | number)[] = [];

    if (!includeUnpublished) {
      sql += ' AND is_published = 1';
    }
    if (category && category !== 'all') {
      sql += ' AND category = ?';
      params.push(category);
    }
    if (articleType && articleType !== 'all') {
      sql += ' AND article_type = ?';
      params.push(articleType);
    }
    if (q) {
      sql +=
        ' AND (LOWER(title_en) LIKE ? OR LOWER(title_bn) LIKE ? OR LOWER(summary_en) LIKE ? OR LOWER(summary_bn) LIKE ? OR LOWER(content_en) LIKE ?)';
      const like = `%${q}%`;
      params.push(like, like, like, like, like);
    }
    sql += ' ORDER BY id ASC';

    const articles = db.prepare(sql).all(...params);
    res.json({ articles });
  });

  router.post('/legal-articles', authenticateBearer, requireRole('admin'), (req: AuthenticatedRequest, res: Response) => {
    const {
      article_type,
      category,
      title_en,
      title_bn,
      summary_en,
      summary_bn,
      content_en,
      content_bn,
      checklist_en,
      checklist_bn,
      legal_reference,
      source_name,
      effective_date,
    } = req.body ?? {};

    if (!category || !title_en || !title_bn || !summary_en || !content_en) {
      res.status(400).json({ error: 'Category, English & Bangla titles, summary, and content are required.' });
      return;
    }
    const typeVal = ['guide', 'faq', 'template'].includes(article_type) ? article_type : 'guide';
    const slug = `${String(title_en).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${Date.now().toString(36)}`;
    const now = new Date().toISOString();

    const id = Number(
      db
        .prepare(
          `INSERT INTO legal_articles (
            slug, article_type, category, title_en, title_bn, summary_en, summary_bn,
            content_en, content_bn, checklist_en, checklist_bn, legal_reference, source_name, effective_date, is_published, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
        )
        .run(
          slug,
          typeVal,
          String(category),
          String(title_en).trim(),
          String(title_bn).trim(),
          String(summary_en).trim(),
          String(summary_bn || summary_en).trim(),
          String(content_en).trim(),
          String(content_bn || content_en).trim(),
          String(checklist_en || '').trim(),
          String(checklist_bn || '').trim(),
          String(legal_reference || 'Bangladesh Tenancy Principles').trim(),
          String(source_name || 'NitiSheba Legal Education Desk').trim(),
          String(effective_date || '2026-01-01').trim(),
          now
        ).lastInsertRowid
    );

    writeAuditLog({
      actorId: req.user!.id,
      action: 'LEGAL_ARTICLE_CREATED',
      entityType: 'legal_articles',
      entityId: id,
      details: `Published ${typeVal}: ${String(title_en).trim()}`,
    });

    res.status(201).json({ article: db.prepare('SELECT * FROM legal_articles WHERE id = ?').get(id) });
  });

  router.patch('/legal-articles/:id', authenticateBearer, requireRole('admin'), (req: AuthenticatedRequest, res: Response) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM legal_articles WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Article not found.' });
      return;
    }
    const isPublished = req.body?.is_published !== undefined ? (req.body.is_published ? 1 : 0) : existing.is_published;
    const titleEn = typeof req.body?.title_en === 'string' ? req.body.title_en.trim() : existing.title_en;
    const titleBn = typeof req.body?.title_bn === 'string' ? req.body.title_bn.trim() : existing.title_bn;
    const summaryEn = typeof req.body?.summary_en === 'string' ? req.body.summary_en.trim() : existing.summary_en;
    const summaryBn = typeof req.body?.summary_bn === 'string' ? req.body.summary_bn.trim() : existing.summary_bn;
    const contentEn = typeof req.body?.content_en === 'string' ? req.body.content_en.trim() : existing.content_en;
    const contentBn = typeof req.body?.content_bn === 'string' ? req.body.content_bn.trim() : existing.content_bn;

    db.prepare(`
      UPDATE legal_articles
      SET title_en = ?, title_bn = ?, summary_en = ?, summary_bn = ?, content_en = ?, content_bn = ?, is_published = ?, updated_at = ?
      WHERE id = ?
    `).run(
      String(titleEn),
      String(titleBn),
      String(summaryEn),
      String(summaryBn),
      String(contentEn),
      String(contentBn),
      Number(isPublished),
      new Date().toISOString(),
      id
    );

    res.json({ article: db.prepare('SELECT * FROM legal_articles WHERE id = ?').get(id) });
  });

  router.delete('/legal-articles/:id', authenticateBearer, requireRole('admin'), (req: AuthenticatedRequest, res: Response) => {
    const id = Number(req.params.id);
    db.prepare('DELETE FROM legal_articles WHERE id = ?').run(id);
    writeAuditLog({
      actorId: req.user!.id,
      action: 'LEGAL_ARTICLE_DELETED',
      entityType: 'legal_articles',
      entityId: id,
      details: `Removed legal article #${id}.`,
    });
    res.json({ ok: true });
  });

  return router;
}
