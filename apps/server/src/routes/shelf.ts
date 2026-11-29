import { Router } from 'express';
import { db, mapArticleRow, normalizeRow, safeJsonParse } from '../db/schema.js';
import { requireAuth, type AuthRequest } from '../middleware/auth.js';

export const shelfRouter = Router();

shelfRouter.use(requireAuth);

shelfRouter.get('/', (req: AuthRequest, res) => {
  const uid = req.user!.id;

  const bookmarkRows = db
    .prepare(
      `SELECT b.id as bid, b.created_at as b_created_at, a.*
       FROM bookmarks b
       JOIN articles a ON a.id = b.article_id
       WHERE b.user_id = ?
       ORDER BY b.created_at DESC`
    )
    .all(uid) as Record<string, unknown>[];

  const bookmarks = bookmarkRows.map((row) => {
    const r = normalizeRow<Record<string, unknown>>(row);
    return {
      id: Number(r.bid),
      article_id: Number(r.id),
      created_at: String(r.b_created_at),
      article: mapArticleRow(r),
    };
  });

  const historyRows = db
    .prepare(
      `SELECT h.id as hid, h.progress, h.updated_at as h_updated_at, a.*
       FROM reading_history h
       JOIN articles a ON a.id = h.article_id
       WHERE h.user_id = ?
       ORDER BY h.updated_at DESC
       LIMIT 50`
    )
    .all(uid) as Record<string, unknown>[];

  const history = historyRows.map((row) => {
    const r = normalizeRow<Record<string, unknown>>(row);
    return {
      id: Number(r.hid),
      article_id: Number(r.id),
      progress: Number(r.progress),
      updated_at: String(r.h_updated_at),
      article: mapArticleRow(r),
    };
  });

  const noteRows = db
    .prepare(
      `SELECT n.*, a.title as article_title, a.slug as article_slug
       FROM notes n
       JOIN articles a ON a.id = n.article_id
       WHERE n.user_id = ?
       ORDER BY n.created_at DESC`
    )
    .all(uid) as Record<string, unknown>[];

  const notes = noteRows.map((row) => {
    const r = normalizeRow<Record<string, unknown>>(row);
    return {
      id: Number(r.id),
      article_id: Number(r.article_id),
      quote_text: String(r.quote_text),
      note_text: String(r.note_text ?? ''),
      created_at: String(r.created_at),
      article_title: String(r.article_title ?? ''),
      article_slug: String(r.article_slug ?? ''),
    };
  });

  res.json({ bookmarks, history, notes });
});

shelfRouter.post('/bookmarks', (req: AuthRequest, res) => {
  const articleId = Number(req.body?.article_id);
  if (!articleId) {
    res.status(400).json({ error: '缺少 article_id' });
    return;
  }
  db.prepare('INSERT OR IGNORE INTO bookmarks (user_id, article_id) VALUES (?, ?)').run(req.user!.id, articleId);
  res.status(201).json({ ok: true, article_id: articleId });
});

shelfRouter.delete('/bookmarks/:articleId', (req: AuthRequest, res) => {
  const articleId = Number(req.params.articleId);
  db.prepare('DELETE FROM bookmarks WHERE user_id = ? AND article_id = ?').run(req.user!.id, articleId);
  res.json({ ok: true });
});

shelfRouter.put('/history/:articleId', (req: AuthRequest, res) => {
  const articleId = Number(req.params.articleId);
  const progress = Math.max(0, Math.min(100, Math.round(Number(req.body?.progress ?? 0))));
  db.prepare(
    `INSERT INTO reading_history (user_id, article_id, progress, updated_at)
     VALUES (?, ?, ?, datetime('now'))
     ON CONFLICT(user_id, article_id) DO UPDATE SET
       progress = MAX(reading_history.progress, excluded.progress),
       updated_at = datetime('now')`
  ).run(req.user!.id, articleId, progress);
  res.json({ ok: true, article_id: articleId, progress });
});

// User personalized daily brief preferences ("我的日报"口味定制)
shelfRouter.get('/brief-prefs', (req: AuthRequest, res) => {
  const row = db.prepare('SELECT * FROM user_brief_prefs WHERE user_id = ?').get(req.user!.id);
  if (!row) {
    res.json({ prefs: { categories: [], max_items: 30, delivery_hour: 8 } });
    return;
  }
  const r = normalizeRow<Record<string, unknown>>(row);
  res.json({
    prefs: {
      categories: safeJsonParse<string[]>(r.categories, []),
      max_items: Number(r.max_items || 30),
      delivery_hour: Number(r.delivery_hour ?? 8),
      updated_at: String(r.updated_at || ''),
    },
  });
});

shelfRouter.put('/brief-prefs', (req: AuthRequest, res) => {
  const categories = Array.isArray(req.body?.categories)
    ? req.body.categories.map((c: unknown) => String(c).trim()).filter(Boolean).slice(0, 10)
    : [];
  const maxItems = Math.max(5, Math.min(100, Number(req.body?.max_items ?? 30)));
  const deliveryHour = Math.max(0, Math.min(23, Number(req.body?.delivery_hour ?? 8)));
  db.prepare(
    `INSERT INTO user_brief_prefs (user_id, categories, max_items, delivery_hour, updated_at)
     VALUES (?, ?, ?, ?, datetime('now'))
     ON CONFLICT(user_id) DO UPDATE SET
       categories = excluded.categories,
       max_items = excluded.max_items,
       delivery_hour = excluded.delivery_hour,
       updated_at = datetime('now')`
  ).run(req.user!.id, JSON.stringify(categories), maxItems, deliveryHour);
  res.json({
    ok: true,
    prefs: { categories, max_items: maxItems, delivery_hour: deliveryHour },
  });
});

shelfRouter.post('/notes', (req: AuthRequest, res) => {
  const articleId = Number(req.body?.article_id);
  const quoteText = String(req.body?.quote_text || '').trim();
  const noteText = String(req.body?.note_text || '').trim();
  if (!articleId || !quoteText) {
    res.status(400).json({ error: '请选择或输入划线原文' });
    return;
  }
  const result = db
    .prepare('INSERT INTO notes (user_id, article_id, quote_text, note_text) VALUES (?, ?, ?, ?)')
    .run(req.user!.id, articleId, quoteText, noteText);
  res.status(201).json({ id: Number(result.lastInsertRowid), article_id: articleId, quote_text: quoteText, note_text: noteText });
});

shelfRouter.delete('/notes/:id', (req: AuthRequest, res) => {
  db.prepare('DELETE FROM notes WHERE id = ? AND user_id = ?').run(Number(req.params.id), req.user!.id);
  res.json({ ok: true });
});
