import { Router } from 'express';
import { db, mapArticleRow, mapDailyBriefRow, normalizeRow, safeJsonParse } from '../db/schema.js';
import { requireAdmin } from '../middleware/auth.js';
import { FEED_SOURCES } from '../pipeline/fetcher.js';
import { getGeminiApiKey, getGeminiModel } from '../pipeline/gemini.js';
import { isPipelineRunning, runIngestionPipeline } from '../pipeline/runner.js';
import { isAutoPipelineEnabled } from '../pipeline/scheduler.js';

export const adminRouter = Router();

adminRouter.use(requireAdmin);

// Dashboard overview stats
adminRouter.get('/dashboard', (_req, res) => {
  const totalArticles = (db.prepare('SELECT COUNT(*) as c FROM articles').get() as { c: number }).c;
  const publishedArticles = (
    db.prepare("SELECT COUNT(*) as c FROM articles WHERE status = 'published'").get() as { c: number }
  ).c;
  const draftArticles = (db.prepare("SELECT COUNT(*) as c FROM articles WHERE status = 'draft'").get() as { c: number })
    .c;
  const totalDailyBriefs = (db.prepare('SELECT COUNT(*) as c FROM daily_briefs').get() as { c: number }).c;
  const totalWeeklyIssues = (db.prepare('SELECT COUNT(*) as c FROM weekly_issues').get() as { c: number }).c;
  const totalTopics = (db.prepare('SELECT COUNT(*) as c FROM topics').get() as { c: number }).c;
  const totalPodcasts = (db.prepare('SELECT COUNT(*) as c FROM podcasts').get() as { c: number }).c;
  const totalInspirations = (db.prepare('SELECT COUNT(*) as c FROM inspirations').get() as { c: number }).c;
  const totalUsers = (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c;
  const paidMembers = (
    db.prepare("SELECT COUNT(*) as c FROM users WHERE membership_tier != 'free'").get() as { c: number }
  ).c;
  const totalSubscriptions = (
    db.prepare("SELECT COUNT(*) as c FROM subscriptions WHERE status = 'active'").get() as { c: number }
  ).c;
  const pendingInquiries = (
    db.prepare("SELECT COUNT(*) as c FROM inquiries WHERE status = 'new'").get() as { c: number }
  ).c;
  const totalViews =
    (db.prepare('SELECT COALESCE(SUM(views_count), 0) as v FROM articles').get() as { v: number }).v || 0;

  const categoryBreakdown = db
    .prepare('SELECT category, COUNT(*) as count FROM articles GROUP BY category ORDER BY count DESC')
    .all()
    .map((r) => normalizeRow<{ category: string; count: number }>(r));

  const recentArticles = (
    db.prepare('SELECT * FROM articles ORDER BY updated_at DESC, id DESC LIMIT 6').all() as Record<string, unknown>[]
  ).map(mapArticleRow);

  const recentInquiries = (
    db.prepare('SELECT * FROM inquiries ORDER BY created_at DESC LIMIT 6').all() as Record<string, unknown>[]
  ).map((r) => normalizeRow(r));

  res.json({
    total_articles: totalArticles,
    published_articles: publishedArticles,
    draft_articles: draftArticles,
    total_daily_briefs: totalDailyBriefs,
    total_weekly_issues: totalWeeklyIssues,
    total_topics: totalTopics,
    total_podcasts: totalPodcasts,
    total_inspirations: totalInspirations,
    total_users: totalUsers,
    paid_members: paidMembers,
    total_subscriptions: totalSubscriptions,
    pending_inquiries: pendingInquiries,
    total_views: totalViews,
    category_breakdown: categoryBreakdown,
    recent_articles: recentArticles,
    recent_inquiries: recentInquiries,
  });
});

// ================= ARTICLES CRUD =================
adminRouter.get('/articles', (req, res) => {
  const status = typeof req.query.status === 'string' ? req.query.status : '';
  const category = typeof req.query.category === 'string' ? req.query.category : '';
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

  const where: string[] = [];
  const params: string[] = [];
  if (status && status !== 'all') {
    where.push('status = ?');
    params.push(status);
  }
  if (category && category !== '全部') {
    where.push('category = ?');
    params.push(category);
  }
  if (q) {
    where.push('(title LIKE ? OR slug LIKE ? OR summary LIKE ?)');
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const rows = db
    .prepare(`SELECT * FROM articles ${whereSql} ORDER BY published_at DESC, id DESC`)
    .all(...params) as Record<string, unknown>[];
  res.json({ items: rows.map(mapArticleRow) });
});

adminRouter.post('/articles', (req, res) => {
  const b = req.body || {};
  const title = String(b.title || '').trim();
  if (!title) {
    res.status(400).json({ error: '文章标题不能为空' });
    return;
  }
  const rawSlug =
    String(b.slug || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-|-$/g, '') || `article-${Date.now()}`;

  const maxIssue = (db.prepare('SELECT COALESCE(MAX(issue_no), 1900) as m FROM articles').get() as { m: number }).m;
  const issueNo = Number(b.issue_no || maxIssue + 1);

  if (b.is_featured) {
    db.prepare('UPDATE articles SET is_featured = 0').run();
  }

  try {
    const result = db
      .prepare(
        `INSERT INTO articles (
          slug, issue_no, title, subtitle, summary, content_md, bilingual_blocks,
          category, tags, source_name, source_url, cover_image, read_minutes,
          is_featured, is_verified, has_podcast, podcast_duration, podcast_audio_url,
          status, published_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        rawSlug,
        issueNo,
        title,
        String(b.subtitle || ''),
        String(b.summary || ''),
        String(b.content_md || ''),
        JSON.stringify(Array.isArray(b.bilingual_blocks) ? b.bilingual_blocks : []),
        String(b.category || '产品发布'),
        JSON.stringify(Array.isArray(b.tags) ? b.tags : []),
        String(b.source_name || 'Diulire 编辑部'),
        String(b.source_url || ''),
        String(b.cover_image || '/images/hero-editorial.jpg'),
        Number(b.read_minutes || 8),
        b.is_featured ? 1 : 0,
        b.is_verified === false ? 0 : 1,
        b.has_podcast ? 1 : 0,
        String(b.podcast_duration || ''),
        String(b.podcast_audio_url || ''),
        String(b.status || 'published'),
        String(b.published_at || new Date().toISOString().replace('T', ' ').slice(0, 19))
      );

    const row = db.prepare('SELECT * FROM articles WHERE id = ?').get(Number(result.lastInsertRowid));
    res.status(201).json({ article: mapArticleRow(row as Record<string, unknown>) });
  } catch (err) {
    res.status(400).json({ error: `创建失败（可能是 slug 重复）：${(err as Error).message}` });
  }
});

adminRouter.put('/articles/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM articles WHERE id = ?').get(id);
  if (!existing) {
    res.status(404).json({ error: '文章不存在' });
    return;
  }
  const cur = mapArticleRow(existing as Record<string, unknown>);
  const b = req.body || {};

  if (b.is_featured) {
    db.prepare('UPDATE articles SET is_featured = 0 WHERE id != ?').run(id);
  }

  db.prepare(
    `UPDATE articles SET
      slug = ?, issue_no = ?, title = ?, subtitle = ?, summary = ?, content_md = ?,
      bilingual_blocks = ?, category = ?, tags = ?, source_name = ?, source_url = ?,
      cover_image = ?, read_minutes = ?, is_featured = ?, is_verified = ?,
      has_podcast = ?, podcast_duration = ?, podcast_audio_url = ?, status = ?,
      published_at = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    String(b.slug ?? cur.slug),
    Number(b.issue_no ?? cur.issue_no),
    String(b.title ?? cur.title),
    String(b.subtitle ?? cur.subtitle),
    String(b.summary ?? cur.summary),
    String(b.content_md ?? cur.content_md),
    JSON.stringify(Array.isArray(b.bilingual_blocks) ? b.bilingual_blocks : cur.bilingual_blocks),
    String(b.category ?? cur.category),
    JSON.stringify(Array.isArray(b.tags) ? b.tags : cur.tags),
    String(b.source_name ?? cur.source_name),
    String(b.source_url ?? cur.source_url),
    String(b.cover_image ?? cur.cover_image),
    Number(b.read_minutes ?? cur.read_minutes),
    (b.is_featured ?? cur.is_featured) ? 1 : 0,
    (b.is_verified ?? cur.is_verified) ? 1 : 0,
    (b.has_podcast ?? cur.has_podcast) ? 1 : 0,
    String(b.podcast_duration ?? cur.podcast_duration),
    String(b.podcast_audio_url ?? cur.podcast_audio_url),
    String(b.status ?? cur.status),
    String(b.published_at ?? cur.published_at),
    id
  );

  const updated = db.prepare('SELECT * FROM articles WHERE id = ?').get(id);
  res.json({ article: mapArticleRow(updated as Record<string, unknown>) });
});

adminRouter.delete('/articles/:id', (req, res) => {
  db.prepare('DELETE FROM articles WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// ================= DAILY BRIEFS CRUD =================
adminRouter.get('/daily', (_req, res) => {
  const rows = db.prepare('SELECT * FROM daily_briefs ORDER BY brief_date DESC').all() as Record<string, unknown>[];
  res.json({
    items: rows.map((row) => mapDailyBriefRow(row)),
  });
});

adminRouter.post('/daily', (req, res) => {
  const b = req.body || {};
  const briefDate = String(b.brief_date || '').trim();
  const headline = String(b.headline || '').trim();
  if (!briefDate || !headline) {
    res.status(400).json({ error: '日期和标题不能为空' });
    return;
  }
  try {
    const result = db
      .prepare(
        `INSERT INTO daily_briefs (brief_date, headline, intro, items, threads, quick_items, rounds, scanned_count, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        briefDate,
        headline,
        String(b.intro || ''),
        JSON.stringify(Array.isArray(b.items) ? b.items : []),
        JSON.stringify(Array.isArray(b.threads) ? b.threads : []),
        JSON.stringify(Array.isArray(b.quick_items) ? b.quick_items : []),
        JSON.stringify(Array.isArray(b.rounds) ? b.rounds : []),
        Number(b.scanned_count || 0),
        String(b.status || 'published')
      );
    const row = db.prepare('SELECT * FROM daily_briefs WHERE id = ?').get(Number(result.lastInsertRowid));
    res.status(201).json({ brief: mapDailyBriefRow(row as Record<string, unknown>) });
  } catch (err) {
    res.status(400).json({ error: `创建日报失败（可能该日期已存在）：${(err as Error).message}` });
  }
});

adminRouter.put('/daily/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM daily_briefs WHERE id = ?').get(id);
  if (!existing) {
    res.status(404).json({ error: '日报不存在' });
    return;
  }
  const cur = mapDailyBriefRow(existing as Record<string, unknown>);
  const b = req.body || {};
  db.prepare(
    `UPDATE daily_briefs
     SET brief_date = ?, headline = ?, intro = ?, items = ?, threads = ?, quick_items = ?, rounds = ?, scanned_count = ?, status = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    String(b.brief_date ?? cur.brief_date),
    String(b.headline ?? cur.headline),
    String(b.intro ?? cur.intro),
    JSON.stringify(Array.isArray(b.items) ? b.items : cur.items),
    JSON.stringify(Array.isArray(b.threads) ? b.threads : cur.threads),
    JSON.stringify(Array.isArray(b.quick_items) ? b.quick_items : cur.quick_items),
    JSON.stringify(Array.isArray(b.rounds) ? b.rounds : cur.rounds),
    Number(b.scanned_count ?? cur.scanned_count ?? 0),
    String(b.status ?? cur.status),
    id
  );
  const row = db.prepare('SELECT * FROM daily_briefs WHERE id = ?').get(id);
  res.json({ brief: mapDailyBriefRow(row as Record<string, unknown>) });
});

adminRouter.delete('/daily/:id', (req, res) => {
  db.prepare('DELETE FROM daily_briefs WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// ================= WEEKLY ISSUES CRUD =================
adminRouter.get('/weekly', (_req, res) => {
  const rows = db.prepare('SELECT * FROM weekly_issues ORDER BY issue_number DESC').all() as Record<string, unknown>[];
  res.json({
    items: rows.map((row) => {
      const r = normalizeRow<Record<string, unknown>>(row);
      return {
        ...r,
        must_read_ids: safeJsonParse<number[]>(r.must_read_ids, []),
        article_ids: safeJsonParse<number[]>(r.article_ids, []),
      };
    }),
  });
});

adminRouter.post('/weekly', (req, res) => {
  const b = req.body || {};
  const issueNumber = Number(b.issue_number);
  const code = String(b.code || `W${issueNumber}`).toUpperCase();
  if (!issueNumber || !b.headline) {
    res.status(400).json({ error: '期号与周报主标题不能为空' });
    return;
  }
  const result = db
    .prepare(
      `INSERT INTO weekly_issues (issue_number, code, date_range, headline, summary, cover_article_id, must_read_ids, article_ids, active_days, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      issueNumber,
      code,
      String(b.date_range || ''),
      String(b.headline),
      String(b.summary || ''),
      b.cover_article_id ? Number(b.cover_article_id) : null,
      JSON.stringify(Array.isArray(b.must_read_ids) ? b.must_read_ids : []),
      JSON.stringify(Array.isArray(b.article_ids) ? b.article_ids : []),
      Number(b.active_days || 6),
      String(b.status || 'published')
    );
  res.status(201).json({ id: Number(result.lastInsertRowid) });
});

adminRouter.put('/weekly/:id', (req, res) => {
  const id = Number(req.params.id);
  const b = req.body || {};
  db.prepare(
    `UPDATE weekly_issues SET issue_number = ?, code = ?, date_range = ?, headline = ?, summary = ?, cover_article_id = ?, must_read_ids = ?, article_ids = ?, active_days = ?, status = ? WHERE id = ?`
  ).run(
    Number(b.issue_number),
    String(b.code).toUpperCase(),
    String(b.date_range || ''),
    String(b.headline),
    String(b.summary || ''),
    b.cover_article_id ? Number(b.cover_article_id) : null,
    JSON.stringify(Array.isArray(b.must_read_ids) ? b.must_read_ids : []),
    JSON.stringify(Array.isArray(b.article_ids) ? b.article_ids : []),
    Number(b.active_days || 6),
    String(b.status || 'published'),
    id
  );
  res.json({ ok: true });
});

adminRouter.delete('/weekly/:id', (req, res) => {
  db.prepare('DELETE FROM weekly_issues WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// ================= TOPICS CRUD =================
adminRouter.get('/topics', (_req, res) => {
  const rows = db.prepare('SELECT * FROM topics ORDER BY sort_order ASC, id ASC').all() as Record<string, unknown>[];
  res.json({
    items: rows.map((row) => {
      const r = normalizeRow<Record<string, unknown>>(row);
      return {
        ...r,
        steps: safeJsonParse<string[]>(r.steps, []),
        article_ids: safeJsonParse<number[]>(r.article_ids, []),
      };
    }),
  });
});

adminRouter.post('/topics', (req, res) => {
  const b = req.body || {};
  if (!b.title) {
    res.status(400).json({ error: '专题标题不能为空' });
    return;
  }
  const slug =
    String(b.slug || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-') || `topic-${Date.now()}`;
  const result = db
    .prepare(
      `INSERT INTO topics (slug, title, subtitle, category, steps, cover_image, article_ids, sort_order, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      slug,
      String(b.title),
      String(b.subtitle || ''),
      String(b.category || '工作与开发'),
      JSON.stringify(Array.isArray(b.steps) ? b.steps : []),
      String(b.cover_image || '/images/topic-agents.jpg'),
      JSON.stringify(Array.isArray(b.article_ids) ? b.article_ids : []),
      Number(b.sort_order || 10),
      String(b.status || 'published')
    );
  res.status(201).json({ id: Number(result.lastInsertRowid) });
});

adminRouter.put('/topics/:id', (req, res) => {
  const id = Number(req.params.id);
  const b = req.body || {};
  db.prepare(
    `UPDATE topics SET slug = ?, title = ?, subtitle = ?, category = ?, steps = ?, cover_image = ?, article_ids = ?, sort_order = ?, status = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(
    String(b.slug),
    String(b.title),
    String(b.subtitle || ''),
    String(b.category || '工作与开发'),
    JSON.stringify(Array.isArray(b.steps) ? b.steps : []),
    String(b.cover_image || '/images/topic-agents.jpg'),
    JSON.stringify(Array.isArray(b.article_ids) ? b.article_ids : []),
    Number(b.sort_order || 10),
    String(b.status || 'published'),
    id
  );
  res.json({ ok: true });
});

adminRouter.delete('/topics/:id', (req, res) => {
  db.prepare('DELETE FROM topics WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// ================= PODCASTS CRUD =================
adminRouter.get('/podcasts', (_req, res) => {
  const rows = db.prepare('SELECT * FROM podcasts ORDER BY episode_no DESC').all() as Record<string, unknown>[];
  res.json({
    items: rows.map((row) => {
      const r = normalizeRow<Record<string, unknown>>(row);
      return { ...r, is_member_only: Boolean(r.is_member_only) };
    }),
  });
});

adminRouter.post('/podcasts', (req, res) => {
  const b = req.body || {};
  const maxEp = (db.prepare('SELECT COALESCE(MAX(episode_no), 290) as m FROM podcasts').get() as { m: number }).m;
  const result = db
    .prepare(
      `INSERT INTO podcasts (episode_no, title, description, duration, article_slug, audio_url, is_member_only)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      Number(b.episode_no || maxEp + 1),
      String(b.title || ''),
      String(b.description || ''),
      String(b.duration || '20:00'),
      String(b.article_slug || ''),
      String(b.audio_url || ''),
      b.is_member_only ? 1 : 0
    );
  res.status(201).json({ id: Number(result.lastInsertRowid) });
});

adminRouter.put('/podcasts/:id', (req, res) => {
  const b = req.body || {};
  db.prepare(
    `UPDATE podcasts SET episode_no = ?, title = ?, description = ?, duration = ?, article_slug = ?, audio_url = ?, is_member_only = ? WHERE id = ?`
  ).run(
    Number(b.episode_no),
    String(b.title),
    String(b.description || ''),
    String(b.duration || '20:00'),
    String(b.article_slug || ''),
    String(b.audio_url || ''),
    b.is_member_only ? 1 : 0,
    Number(req.params.id)
  );
  res.json({ ok: true });
});

adminRouter.delete('/podcasts/:id', (req, res) => {
  db.prepare('DELETE FROM podcasts WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// ================= INSPIRATIONS CRUD =================
adminRouter.get('/inspirations', (_req, res) => {
  const rows = db.prepare('SELECT * FROM inspirations ORDER BY published_at DESC').all() as Record<string, unknown>[];
  res.json({
    items: rows.map((row) => {
      const r = normalizeRow<Record<string, unknown>>(row);
      return {
        ...r,
        tags: safeJsonParse<string[]>(r.tags, []),
        is_member_only: Boolean(r.is_member_only),
      };
    }),
  });
});

adminRouter.post('/inspirations', (req, res) => {
  const b = req.body || {};
  const result = db
    .prepare(
      `INSERT INTO inspirations (title, before_text, after_text, full_guide_md, source_name, source_url, tags, is_member_only, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      String(b.title || ''),
      String(b.before_text || ''),
      String(b.after_text || ''),
      String(b.full_guide_md || ''),
      String(b.source_name || ''),
      String(b.source_url || ''),
      JSON.stringify(Array.isArray(b.tags) ? b.tags : []),
      b.is_member_only ? 1 : 0,
      String(b.status || 'published')
    );
  res.status(201).json({ id: Number(result.lastInsertRowid) });
});

adminRouter.put('/inspirations/:id', (req, res) => {
  const b = req.body || {};
  db.prepare(
    `UPDATE inspirations SET title = ?, before_text = ?, after_text = ?, full_guide_md = ?, source_name = ?, source_url = ?, tags = ?, is_member_only = ?, status = ? WHERE id = ?`
  ).run(
    String(b.title),
    String(b.before_text),
    String(b.after_text),
    String(b.full_guide_md || ''),
    String(b.source_name || ''),
    String(b.source_url || ''),
    JSON.stringify(Array.isArray(b.tags) ? b.tags : []),
    b.is_member_only ? 1 : 0,
    String(b.status || 'published'),
    Number(req.params.id)
  );
  res.json({ ok: true });
});

adminRouter.delete('/inspirations/:id', (req, res) => {
  db.prepare('DELETE FROM inspirations WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// ================= STUDIO PRODUCTS CRUD =================
adminRouter.get('/studio', (_req, res) => {
  const rows = db.prepare('SELECT * FROM studio_products ORDER BY sort_order ASC, id ASC').all() as Record<
    string,
    unknown
  >[];
  res.json({ items: rows.map((r) => normalizeRow(r)) });
});

adminRouter.post('/studio', (req, res) => {
  const b = req.body || {};
  const result = db
    .prepare(
      `INSERT INTO studio_products (name, tagline, description, platform, badge, url, status, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      String(b.name || ''),
      String(b.tagline || ''),
      String(b.description || ''),
      String(b.platform || 'Web'),
      String(b.badge || '自研'),
      String(b.url || ''),
      String(b.status || 'beta'),
      Number(b.sort_order || 10)
    );
  res.status(201).json({ id: Number(result.lastInsertRowid) });
});

adminRouter.put('/studio/:id', (req, res) => {
  const b = req.body || {};
  db.prepare(
    `UPDATE studio_products SET name = ?, tagline = ?, description = ?, platform = ?, badge = ?, url = ?, status = ?, sort_order = ? WHERE id = ?`
  ).run(
    String(b.name),
    String(b.tagline || ''),
    String(b.description || ''),
    String(b.platform || 'Web'),
    String(b.badge || ''),
    String(b.url || ''),
    String(b.status || 'beta'),
    Number(b.sort_order || 10),
    Number(req.params.id)
  );
  res.json({ ok: true });
});

adminRouter.delete('/studio/:id', (req, res) => {
  db.prepare('DELETE FROM studio_products WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// ================= USERS, SUBSCRIPTIONS, INQUIRIES, SETTINGS =================
adminRouter.get('/users', (_req, res) => {
  const rows = db
    .prepare(
      'SELECT id, email, name, avatar_url, CASE WHEN google_sub IS NOT NULL THEN \'google\' ELSE \'password\' END AS auth_provider, role, membership_tier, membership_expires_at, ask_quota_used, created_at FROM users ORDER BY id DESC'
    )
    .all() as Record<string, unknown>[];
  res.json({ items: rows.map((r) => normalizeRow(r)) });
});

adminRouter.patch('/users/:id', (req, res) => {
  const id = Number(req.params.id);
  const b = req.body || {};
  if (b.role) {
    db.prepare('UPDATE users SET role = ? WHERE id = ?').run(String(b.role), id);
  }
  if (b.membership_tier) {
    const expires =
      b.membership_tier === 'free'
        ? null
        : new Date(Date.now() + (b.membership_tier === 'monthly' ? 30 : 365) * 86400_000).toISOString().slice(0, 10);
    db.prepare('UPDATE users SET membership_tier = ?, membership_expires_at = ? WHERE id = ?').run(
      String(b.membership_tier),
      expires,
      id
    );
  }
  res.json({ ok: true });
});

adminRouter.get('/subscriptions', (_req, res) => {
  const rows = db.prepare('SELECT * FROM subscriptions ORDER BY created_at DESC').all() as Record<string, unknown>[];
  res.json({ items: rows.map((r) => normalizeRow(r)) });
});

adminRouter.delete('/subscriptions/:id', (req, res) => {
  db.prepare('DELETE FROM subscriptions WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

adminRouter.get('/inquiries', (_req, res) => {
  const rows = db.prepare('SELECT * FROM inquiries ORDER BY created_at DESC').all() as Record<string, unknown>[];
  res.json({ items: rows.map((r) => normalizeRow(r)) });
});

adminRouter.patch('/inquiries/:id', (req, res) => {
  db.prepare('UPDATE inquiries SET status = ? WHERE id = ?').run(String(req.body?.status || 'contacted'), Number(req.params.id));
  res.json({ ok: true });
});

adminRouter.get('/settings', (_req, res) => {
  const rows = db.prepare('SELECT key, value FROM site_settings').all() as Record<string, unknown>[];
  const settings: Record<string, string> = {};
  for (const row of rows) {
    const r = normalizeRow<{ key: string; value: string }>(row);
    settings[r.key] = r.value;
  }
  res.json({ settings });
});

adminRouter.put('/settings', (req, res) => {
  const body = (req.body?.settings || req.body || {}) as Record<string, unknown>;
  const upsert = db.prepare(
    `INSERT OR REPLACE INTO site_settings (key, value, updated_at) VALUES (?, ?, datetime('now'))`
  );
  for (const [k, v] of Object.entries(body)) {
    if (typeof v === 'string' || typeof v === 'number') {
      upsert.run(k, String(v));
    }
  }
  res.json({ ok: true });
});

// ================= AI CONTENT PIPELINE & DRAFT REVIEW =================
adminRouter.get('/pipeline/status', (_req, res) => {
  const draftArticles = (
    db.prepare("SELECT COUNT(*) as c FROM articles WHERE status = 'draft'").get() as { c: number }
  ).c;
  const draftDaily = (
    db.prepare("SELECT COUNT(*) as c FROM daily_briefs WHERE status = 'draft'").get() as { c: number }
  ).c;
  const draftInspirations = (
    db.prepare("SELECT COUNT(*) as c FROM inspirations WHERE status = 'draft'").get() as { c: number }
  ).c;

  const recentRuns = (
    db.prepare('SELECT * FROM pipeline_runs ORDER BY id DESC LIMIT 12').all() as Record<string, unknown>[]
  ).map((r) => normalizeRow(r));

  res.json({
    gemini_configured: Boolean(getGeminiApiKey()),
    gemini_model: getGeminiModel(),
    auto_enabled: isAutoPipelineEnabled(),
    is_running: isPipelineRunning(),
    sources: FEED_SOURCES.map((s) => ({ name: s.name, type: s.type, url: s.url })),
    pending_drafts: {
      articles: draftArticles,
      daily_briefs: draftDaily,
      inspirations: draftInspirations,
      total: draftArticles + draftDaily + draftInspirations,
    },
    latest_run: recentRuns[0] || null,
    recent_runs: recentRuns,
  });
});

adminRouter.post('/pipeline/run', async (req, res) => {
  if (isPipelineRunning()) {
    res.status(409).json({ error: '当前已有采集与生成任务正在运行，请稍候刷新状态' });
    return;
  }
  const publishMode = req.body?.publish_mode === 'published' ? 'published' : 'draft';
  const maxArticles = Math.max(1, Math.min(2, Number(req.body?.max_articles || 1)));
  try {
    const run = await runIngestionPipeline({
      triggerType: 'manual',
      publishMode,
      maxArticles,
    });
    res.json({ run });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || '流水线运行失败' });
  }
});

adminRouter.get('/pipeline/drafts', (_req, res) => {
  const articles = (
    db.prepare("SELECT * FROM articles WHERE status = 'draft' ORDER BY updated_at DESC, id DESC").all() as Record<
      string,
      unknown
    >[]
  ).map(mapArticleRow);

  const dailyBriefs = (
    db.prepare("SELECT * FROM daily_briefs WHERE status = 'draft' ORDER BY brief_date DESC, id DESC").all() as Record<
      string,
      unknown
    >[]
  ).map((row) => {
    const r = normalizeRow<Record<string, unknown>>(row);
    return { ...r, items: safeJsonParse(r.items, []) };
  });

  const inspirations = (
    db.prepare("SELECT * FROM inspirations WHERE status = 'draft' ORDER BY published_at DESC, id DESC").all() as Record<
      string,
      unknown
    >[]
  ).map((row) => {
    const r = normalizeRow<Record<string, unknown>>(row);
    return {
      ...r,
      tags: safeJsonParse<string[]>(r.tags, []),
      is_member_only: Boolean(r.is_member_only),
    };
  });

  const recentRawItems = (
    db.prepare('SELECT * FROM raw_items ORDER BY id DESC LIMIT 40').all() as Record<string, unknown>[]
  ).map((r) => normalizeRow(r));

  res.json({
    articles,
    daily_briefs: dailyBriefs,
    inspirations,
    recent_raw_items: recentRawItems,
  });
});

adminRouter.post('/pipeline/publish', (req, res) => {
  const type = String(req.body?.type || '');
  const id = Number(req.body?.id || 0);
  const setFeatured = Boolean(req.body?.set_featured);

  if (!id || !['article', 'daily', 'inspiration'].includes(type)) {
    res.status(400).json({ error: '无效的发布目标参数' });
    return;
  }

  const d = new Date();
  const nowSql = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;

  if (type === 'article') {
    if (setFeatured) {
      db.prepare('UPDATE articles SET is_featured = 0').run();
      db.prepare("UPDATE articles SET status = 'published', is_featured = 1, published_at = ?, updated_at = ? WHERE id = ?").run(
        nowSql,
        nowSql,
        id
      );
    } else {
      db.prepare("UPDATE articles SET status = 'published', published_at = ?, updated_at = ? WHERE id = ?").run(
        nowSql,
        nowSql,
        id
      );
    }
    res.json({ ok: true, message: setFeatured ? '已发布解读并设为今日封面故事' : '已发布解读' });
    return;
  }

  if (type === 'daily') {
    db.prepare("UPDATE daily_briefs SET status = 'published', updated_at = ? WHERE id = ?").run(nowSql, id);
    res.json({ ok: true, message: '已发布该期每日日报' });
    return;
  }

  db.prepare("UPDATE inspirations SET status = 'published', published_at = ? WHERE id = ?").run(nowSql, id);
  res.json({ ok: true, message: '已发布灵感库卡片' });
});
