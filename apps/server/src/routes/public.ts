import { Router } from 'express';
import { z } from 'zod';
import { db, mapArticleRow, normalizeRow, safeJsonParse } from '../db/schema.js';
import { optionalAuth, type AuthRequest } from '../middleware/auth.js';

export const publicRouter = Router();

function getSettingsMap(): Record<string, string> {
  const rows = db.prepare('SELECT key, value FROM site_settings').all() as Record<string, unknown>[];
  const map: Record<string, string> = {};
  for (const row of rows) {
    const r = normalizeRow<{ key: string; value: string }>(row);
    map[r.key] = r.value;
  }
  return map;
}

function hydrateArticlesByIds(ids: number[]) {
  if (!ids.length) return [];
  const placeholders = ids.map(() => '?').join(',');
  const rows = db
    .prepare(`SELECT * FROM articles WHERE id IN (${placeholders}) AND status = 'published'`)
    .all(...ids) as Record<string, unknown>[];
  const map = new Map(rows.map((r) => [Number(normalizeRow<Record<string, unknown>>(r).id), mapArticleRow(r)]));
  return ids.map((id) => map.get(id)).filter(Boolean);
}

// Public settings
publicRouter.get('/settings', (_req, res) => {
  res.json({ settings: getSettingsMap() });
});

// Home aggregation endpoint (今天)
publicRouter.get('/home', (_req, res) => {
  const featuredRow =
    db
      .prepare("SELECT * FROM articles WHERE status = 'published' AND is_featured = 1 ORDER BY published_at DESC LIMIT 1")
      .get() ||
    db.prepare("SELECT * FROM articles WHERE status = 'published' ORDER BY published_at DESC LIMIT 1").get();

  const latestRows = db
    .prepare("SELECT * FROM articles WHERE status = 'published' ORDER BY published_at DESC LIMIT 12")
    .all() as Record<string, unknown>[];

  const totalArticles = (
    db.prepare("SELECT COUNT(*) as c FROM articles WHERE status = 'published'").get() as { c: number }
  ).c;

  const totalPodcasts = (db.prepare('SELECT COUNT(*) as c FROM podcasts').get() as { c: number }).c;

  const latestDailyRow = db
    .prepare("SELECT * FROM daily_briefs WHERE status = 'published' ORDER BY brief_date DESC LIMIT 1")
    .get();
  const latestDaily = latestDailyRow
    ? (() => {
        const r = normalizeRow<Record<string, unknown>>(latestDailyRow);
        return {
          ...r,
          items: safeJsonParse(r.items, []),
        };
      })()
    : null;

  const latestWeeklyRow = db
    .prepare("SELECT * FROM weekly_issues WHERE status = 'published' ORDER BY issue_number DESC LIMIT 1")
    .get();
  const latestWeekly = latestWeeklyRow
    ? (() => {
        const r = normalizeRow<Record<string, unknown>>(latestWeeklyRow);
        const coverId = r.cover_article_id ? Number(r.cover_article_id) : null;
        const coverRow = coverId ? db.prepare('SELECT * FROM articles WHERE id = ?').get(coverId) : null;
        return {
          ...r,
          must_read_ids: safeJsonParse<number[]>(r.must_read_ids, []),
          article_ids: safeJsonParse<number[]>(r.article_ids, []),
          cover_article: coverRow ? mapArticleRow(coverRow as Record<string, unknown>) : null,
        };
      })()
    : null;

  const latestPodcastRow = db.prepare('SELECT * FROM podcasts ORDER BY episode_no DESC LIMIT 1').get();
  const latestPodcast = latestPodcastRow
    ? (() => {
        const r = normalizeRow<Record<string, unknown>>(latestPodcastRow);
        return { ...r, is_member_only: Boolean(r.is_member_only) };
      })()
    : null;

  const topicRows = db
    .prepare("SELECT * FROM topics WHERE status = 'published' ORDER BY sort_order ASC LIMIT 3")
    .all() as Record<string, unknown>[];
  const topics = topicRows.map((row) => {
    const r = normalizeRow<Record<string, unknown>>(row);
    const articleIds = safeJsonParse<number[]>(r.article_ids, []);
    return {
      ...r,
      steps: safeJsonParse<string[]>(r.steps, []),
      article_ids: articleIds,
      article_count: articleIds.length,
    };
  });

  const studioRows = db.prepare('SELECT * FROM studio_products ORDER BY sort_order ASC LIMIT 6').all() as Record<
    string,
    unknown
  >[];
  const studioProducts = studioRows.map((row) => normalizeRow(row));

  const inspirationRows = db.prepare('SELECT * FROM inspirations ORDER BY published_at DESC LIMIT 3').all() as Record<
    string,
    unknown
  >[];
  const inspirations = inspirationRows.map((row) => {
    const r = normalizeRow<Record<string, unknown>>(row);
    return {
      ...r,
      tags: safeJsonParse<string[]>(r.tags, []),
      is_member_only: Boolean(r.is_member_only),
    };
  });

  res.json({
    settings: getSettingsMap(),
    stats: {
      total_articles: totalArticles,
      recent_new_count: Math.min(totalArticles, 7),
      total_podcasts: totalPodcasts,
      total_topics: (db.prepare("SELECT COUNT(*) as c FROM topics WHERE status = 'published'").get() as { c: number }).c,
    },
    featured_article: featuredRow ? mapArticleRow(featuredRow as Record<string, unknown>) : null,
    latest_articles: latestRows.map(mapArticleRow),
    latest_daily: latestDaily,
    latest_weekly: latestWeekly,
    latest_podcast: latestPodcast,
    topics,
    studio_products: studioProducts,
    inspirations,
  });
});

// Articles list + filters
publicRouter.get('/articles', (req, res) => {
  const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(100, Math.max(1, Number(req.query.limit || 50)));
  const offset = (page - 1) * limit;

  const where: string[] = ["status = 'published'"];
  const params: (string | number)[] = [];

  if (category && category !== '全部') {
    where.push('category = ?');
    params.push(category);
  }
  if (q) {
    where.push('(title LIKE ? OR summary LIKE ? OR tags LIKE ? OR content_md LIKE ?)');
    const like = `%${q}%`;
    params.push(like, like, like, like);
  }

  const whereSql = `WHERE ${where.join(' AND ')}`;
  const total = (db.prepare(`SELECT COUNT(*) as c FROM articles ${whereSql}`).get(...params) as { c: number }).c;
  const rows = db
    .prepare(`SELECT * FROM articles ${whereSql} ORDER BY published_at DESC LIMIT ? OFFSET ?`)
    .all(...params, limit, offset) as Record<string, unknown>[];

  const catCounts = db
    .prepare("SELECT category, COUNT(*) as count FROM articles WHERE status = 'published' GROUP BY category")
    .all()
    .map((r) => normalizeRow<{ category: string; count: number }>(r));

  res.json({
    items: rows.map(mapArticleRow),
    total,
    page,
    limit,
    category_counts: catCounts,
  });
});

// Article detail
publicRouter.get('/articles/:slug', optionalAuth, (req: AuthRequest, res) => {
  const row = db
    .prepare("SELECT * FROM articles WHERE slug = ? AND status = 'published'")
    .get(String(req.params.slug));
  if (!row) {
    res.status(404).json({ error: '未找到这篇解读文章' });
    return;
  }

  const article = mapArticleRow(row as Record<string, unknown>);
  db.prepare('UPDATE articles SET views_count = views_count + 1 WHERE id = ?').run(article.id);
  article.views_count += 1;

  const relatedRows = db
    .prepare("SELECT * FROM articles WHERE status = 'published' AND id != ? AND category = ? ORDER BY published_at DESC LIMIT 3")
    .all(article.id, article.category) as Record<string, unknown>[];

  let bookmarked = false;
  if (req.user) {
    const bm = db
      .prepare('SELECT id FROM bookmarks WHERE user_id = ? AND article_id = ?')
      .get(req.user.id, article.id);
    bookmarked = Boolean(bm);
  }

  res.json({
    article,
    related: relatedRows.map(mapArticleRow),
    bookmarked,
  });
});

// Daily briefs
publicRouter.get('/daily', (_req, res) => {
  const rows = db
    .prepare("SELECT * FROM daily_briefs WHERE status = 'published' ORDER BY brief_date DESC LIMIT 30")
    .all() as Record<string, unknown>[];
  const items = rows.map((row) => {
    const r = normalizeRow<Record<string, unknown>>(row);
    return {
      ...r,
      items: safeJsonParse(r.items, []),
    };
  });
  res.json({ items });
});

publicRouter.get('/daily/:date', (req, res) => {
  const row = db
    .prepare("SELECT * FROM daily_briefs WHERE brief_date = ? AND status = 'published'")
    .get(String(req.params.date));
  if (!row) {
    res.status(404).json({ error: '未找到该日期的日报' });
    return;
  }
  const r = normalizeRow<Record<string, unknown>>(row);
  res.json({ brief: { ...r, items: safeJsonParse(r.items, []) } });
});

// Weekly issues
publicRouter.get('/weekly', (_req, res) => {
  const rows = db
    .prepare("SELECT * FROM weekly_issues WHERE status = 'published' ORDER BY issue_number DESC")
    .all() as Record<string, unknown>[];

  const issues = rows.map((row) => {
    const r = normalizeRow<Record<string, unknown>>(row);
    const articleIds = safeJsonParse<number[]>(r.article_ids, []);
    const mustReadIds = safeJsonParse<number[]>(r.must_read_ids, []);
    const coverId = r.cover_article_id ? Number(r.cover_article_id) : null;
    const coverRow = coverId ? db.prepare('SELECT * FROM articles WHERE id = ?').get(coverId) : null;
    return {
      ...r,
      must_read_ids: mustReadIds,
      article_ids: articleIds,
      cover_article: coverRow ? mapArticleRow(coverRow as Record<string, unknown>) : null,
      must_reads: hydrateArticlesByIds(mustReadIds),
      articles: hydrateArticlesByIds(articleIds),
    };
  });
  res.json({ items: issues });
});

publicRouter.get('/weekly/:code', (req, res) => {
  const code = String(req.params.code).toUpperCase();
  const row = db
    .prepare("SELECT * FROM weekly_issues WHERE code = ? AND status = 'published'")
    .get(code);
  if (!row) {
    res.status(404).json({ error: '未找到该期周报' });
    return;
  }
  const r = normalizeRow<Record<string, unknown>>(row);
  const articleIds = safeJsonParse<number[]>(r.article_ids, []);
  const mustReadIds = safeJsonParse<number[]>(r.must_read_ids, []);
  const coverId = r.cover_article_id ? Number(r.cover_article_id) : null;
  const coverRow = coverId ? db.prepare('SELECT * FROM articles WHERE id = ?').get(coverId) : null;
  res.json({
    issue: {
      ...r,
      must_read_ids: mustReadIds,
      article_ids: articleIds,
      cover_article: coverRow ? mapArticleRow(coverRow as Record<string, unknown>) : null,
      must_reads: hydrateArticlesByIds(mustReadIds),
      articles: hydrateArticlesByIds(articleIds),
    },
  });
});

// Topics
publicRouter.get('/topics', (_req, res) => {
  const rows = db
    .prepare("SELECT * FROM topics WHERE status = 'published' ORDER BY sort_order ASC, id ASC")
    .all() as Record<string, unknown>[];
  const items = rows.map((row) => {
    const r = normalizeRow<Record<string, unknown>>(row);
    const articleIds = safeJsonParse<number[]>(r.article_ids, []);
    return {
      ...r,
      steps: safeJsonParse<string[]>(r.steps, []),
      article_ids: articleIds,
      article_count: articleIds.length,
    };
  });
  res.json({ items });
});

publicRouter.get('/topics/:slug', (req, res) => {
  const row = db
    .prepare("SELECT * FROM topics WHERE slug = ? AND status = 'published'")
    .get(String(req.params.slug));
  if (!row) {
    res.status(404).json({ error: '未找到该专题' });
    return;
  }
  const r = normalizeRow<Record<string, unknown>>(row);
  const articleIds = safeJsonParse<number[]>(r.article_ids, []);
  res.json({
    topic: {
      ...r,
      steps: safeJsonParse<string[]>(r.steps, []),
      article_ids: articleIds,
      article_count: articleIds.length,
      articles: hydrateArticlesByIds(articleIds),
    },
  });
});

// Podcasts
publicRouter.get('/podcasts', (_req, res) => {
  const rows = db.prepare('SELECT * FROM podcasts ORDER BY episode_no DESC').all() as Record<string, unknown>[];
  const items = rows.map((row) => {
    const r = normalizeRow<Record<string, unknown>>(row);
    return { ...r, is_member_only: Boolean(r.is_member_only) };
  });
  res.json({ items });
});

// Inspirations (灵感库)
publicRouter.get('/inspirations', optionalAuth, (req: AuthRequest, res) => {
  const isMember = Boolean(req.user && req.user.membership_tier !== 'free');
  const rows = db.prepare('SELECT * FROM inspirations ORDER BY published_at DESC').all() as Record<string, unknown>[];
  const items = rows.map((row) => {
    const r = normalizeRow<Record<string, unknown>>(row);
    const memberOnly = Boolean(r.is_member_only);
    const locked = memberOnly && !isMember;
    return {
      ...r,
      tags: safeJsonParse<string[]>(r.tags, []),
      is_member_only: memberOnly,
      locked,
      full_guide_md: locked ? '' : String(r.full_guide_md ?? ''),
    };
  });
  res.json({ items, is_member: isMember });
});

// Tutorials aggregation
publicRouter.get('/tutorials', (_req, res) => {
  const rows = db
    .prepare(
      "SELECT * FROM articles WHERE status = 'published' AND category IN ('AI 实操', '商业视觉实战', '深度') ORDER BY published_at DESC"
    )
    .all() as Record<string, unknown>[];
  const articles = rows.map(mapArticleRow);

  const visualSeries = articles.filter((a) => a.category === '商业视觉实战');
  const practicalSeries = articles.filter((a) => a.category === 'AI 实操');

  res.json({
    total_practical: articles.length,
    series: [
      {
        id: 'commercial-visual',
        badge: 'Diulire 出品 · 商业视觉实战',
        title: 'AI 商业图像教学',
        description: '把爆款商业海报一张张拆开：版面留白、三色克制与可复用提示词模板，照着就能出图。',
        avg_minutes: 8,
        articles: visualSeries,
      },
      {
        id: 'ai-mini-tutorials',
        badge: 'Diulire 出品 · AI 实操',
        title: 'AI 工具与 Agent 实操小课',
        description: 'Claude Ship、MCP、验证闭环与多 Agent 协作的上手技巧，一篇讲透一件真实工作流。',
        avg_minutes: 10,
        articles: practicalSeries,
      },
    ],
    all_articles: articles,
  });
});

// Studio products
publicRouter.get('/studio', (_req, res) => {
  const rows = db.prepare('SELECT * FROM studio_products ORDER BY sort_order ASC, id ASC').all() as Record<
    string,
    unknown
  >[];
  res.json({ items: rows.map((r) => normalizeRow(r)) });
});

// Global Search (⌘K)
publicRouter.get('/search', (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) {
    res.json({ articles: [], topics: [], podcasts: [], inspirations: [] });
    return;
  }
  const like = `%${q}%`;
  const articles = (
    db
      .prepare(
        "SELECT * FROM articles WHERE status = 'published' AND (title LIKE ? OR summary LIKE ? OR tags LIKE ? OR content_md LIKE ?) ORDER BY published_at DESC LIMIT 12"
      )
      .all(like, like, like, like) as Record<string, unknown>[]
  ).map(mapArticleRow);

  const topics = (
    db
      .prepare("SELECT * FROM topics WHERE status = 'published' AND (title LIKE ? OR subtitle LIKE ?) LIMIT 6")
      .all(like, like) as Record<string, unknown>[]
  ).map((row) => {
    const r = normalizeRow<Record<string, unknown>>(row);
    return { ...r, steps: safeJsonParse<string[]>(r.steps, []), article_ids: safeJsonParse<number[]>(r.article_ids, []) };
  });

  const podcasts = (
    db
      .prepare('SELECT * FROM podcasts WHERE title LIKE ? OR description LIKE ? ORDER BY episode_no DESC LIMIT 6')
      .all(like, like) as Record<string, unknown>[]
  ).map((row) => {
    const r = normalizeRow<Record<string, unknown>>(row);
    return { ...r, is_member_only: Boolean(r.is_member_only) };
  });

  const inspirations = (
    db
      .prepare('SELECT * FROM inspirations WHERE title LIKE ? OR before_text LIKE ? OR after_text LIKE ? LIMIT 6')
      .all(like, like, like) as Record<string, unknown>[]
  ).map((row) => {
    const r = normalizeRow<Record<string, unknown>>(row);
    return { ...r, tags: safeJsonParse<string[]>(r.tags, []), is_member_only: Boolean(r.is_member_only) };
  });

  res.json({ articles, topics, podcasts, inspirations });
});

// Ask Diulire (问 Diulire - citation-backed RAG over site articles)
publicRouter.post('/ask', optionalAuth, (req: AuthRequest, res) => {
  const question = String(req.body?.question || '').trim();
  if (!question) {
    res.status(400).json({ error: '请输入你想问的问题' });
    return;
  }

  let quotaLimit = 5;
  let quotaUsed = 0;

  if (req.user) {
    quotaLimit = req.user.ask_quota_limit;
    quotaUsed = req.user.ask_quota_used;
    if (quotaUsed >= quotaLimit) {
      res.status(429).json({
        error:
          req.user.membership_tier === 'free'
            ? '免费账号的 5 次试问已用完，升级会员即可享每天 30 次提问。'
            : '今日 30 次提问额度已用完，明天零点自动重置。',
      });
      return;
    }
  }

  // Extract keywords for local semantic-ish matching over SQLite articles
  const cleaned = question
    .replace(/[？?！!，,。.\s]+/g, ' ')
    .trim()
    .toLowerCase();
  const tokens = Array.from(
    new Set(
      cleaned
        .split(' ')
        .flatMap((part) => {
          if (/^[a-z0-9\-_.]+$/i.test(part)) return [part];
          // Produce Chinese bigrams/trigrams + full chunk for robust matching
          const chunks: string[] = [part];
          for (let i = 0; i < part.length - 1; i++) {
            chunks.push(part.slice(i, i + 2));
          }
          return chunks;
        })
        .filter((t) => t.length >= 2)
    )
  ).slice(0, 14);

  const allArticles = (
    db.prepare("SELECT * FROM articles WHERE status = 'published' ORDER BY published_at DESC").all() as Record<
      string,
      unknown
    >[]
  ).map(mapArticleRow);

  const scored = allArticles
    .map((a) => {
      const hay = `${a.title} ${a.subtitle} ${a.summary} ${a.tags.join(' ')} ${a.content_md}`.toLowerCase();
      let score = 0;
      for (const tok of tokens) {
        if (a.title.toLowerCase().includes(tok)) score += 6;
        else if (a.tags.some((tg) => tg.toLowerCase().includes(tok))) score += 4;
        else if (a.summary.toLowerCase().includes(tok)) score += 3;
        else if (hay.includes(tok)) score += 1;
      }
      return { article: a, score };
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  let answer = '';
  const citations = scored.map((entry, idx) => {
    const a = entry.article;
    const firstPara =
      a.content_md
        .split('\n')
        .map((l) => l.trim())
        .find((l) => l && !l.startsWith('#') && !l.startsWith('```')) || a.summary;
    return {
      index: idx + 1,
      article_id: a.id,
      slug: a.slug,
      title: a.title,
      category: a.category,
      excerpt: firstPara.slice(0, 140),
    };
  });

  if (scored.length === 0) {
    answer = `关于「${question}」，Diulire.AI 站内目前的解读库还没有专门写过这一题——我们只根据站内已核对的解读回答，不凭空编造。\n\n你可以试试换个关键词（例如 **Claude Ship**、**语音模型**、**企业 AI 化**、**知识工厂**、**MCP**、**商业海报**），或者去「AI 解读」栏目按分类浏览。`;
  } else {
    const bullets = scored
      .map((entry, idx) => {
        const a = entry.article;
        return `- **${a.title}** [${idx + 1}]：${a.summary}`;
      })
      .join('\n');

    const top = scored[0].article;
    answer = `根据 Diulire.AI 站内已发布的解读，关于「${question}」的核心结论如下：\n\n**核心结论**：${top.summary} [1]\n\n**站内关键依据与实操要点**：\n${bullets}\n\n点击下方带编号的出处卡片，可以直接跳到对应解读的原文段落核对细节。`;
  }

  if (req.user) {
    db.prepare('UPDATE users SET ask_quota_used = ask_quota_used + 1 WHERE id = ?').run(req.user.id);
    quotaUsed += 1;
  }

  db.prepare('INSERT INTO ask_logs (user_id, question, answer_md, citations) VALUES (?, ?, ?, ?)').run(
    req.user?.id ?? null,
    question,
    answer,
    JSON.stringify(citations)
  );

  res.json({
    question,
    answer,
    citations,
    remaining_quota: Math.max(0, quotaLimit - quotaUsed),
    quota_limit: quotaLimit,
  });
});

// Newsletter subscribe
const subscribeSchema = z.object({
  email: z.string().email('请输入正确的邮箱地址'),
  plan: z.enum(['daily_free', 'weekly']).optional(),
});

publicRouter.post('/subscribe', (req, res) => {
  const parsed = subscribeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || '邮箱格式不正确' });
    return;
  }
  const email = parsed.data.email.trim().toLowerCase();
  const plan = parsed.data.plan || 'daily_free';
  db.prepare(
    `INSERT INTO subscriptions (email, plan, status) VALUES (?, ?, 'active')
     ON CONFLICT(email) DO UPDATE SET plan = excluded.plan, status = 'active'`
  ).run(email, plan);
  res.status(201).json({ ok: true, message: '订阅成功！每晚 20:00 我们将把当天精选 AI 解读发送到你的邮箱。' });
});

// Enterprise / Studio Inquiry submission
const inquirySchema = z.object({
  type: z.enum(['enterprise', 'beta', 'cocreate', 'submit_app']),
  name: z.string().min(1, '请填写称呼').max(60),
  contact: z.string().min(2, '请填写微信或邮箱').max(120),
  company_or_product: z.string().max(120).optional().default(''),
  message: z.string().min(2, '请简要说明需求或应用介绍').max(2000),
});

publicRouter.post('/inquiries', (req, res) => {
  const parsed = inquirySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || '请完整填写表单' });
    return;
  }
  const d = parsed.data;
  const result = db
    .prepare(
      'INSERT INTO inquiries (type, name, contact, company_or_product, message, status) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(d.type, d.name.trim(), d.contact.trim(), d.company_or_product.trim(), d.message.trim(), 'new');
  res.status(201).json({
    ok: true,
    id: Number(result.lastInsertRowid),
    message: '提交成功！Diulire 团队会在 1 个工作日内通过你留下的方式联系你。',
  });
});

// RSS & Podcast XML Feeds
publicRouter.get('/rss.xml', (_req, res) => {
  const rows = db
    .prepare("SELECT * FROM articles WHERE status = 'published' ORDER BY published_at DESC LIMIT 30")
    .all() as Record<string, unknown>[];
  const articles = rows.map(mapArticleRow);
  const itemsXml = articles
    .map(
      (a) => `<item>
  <title><![CDATA[${a.title}]]></title>
  <link>https://diulire.ai/article/${a.slug}</link>
  <guid>https://diulire.ai/article/${a.slug}</guid>
  <pubDate>${new Date(a.published_at).toUTCString()}</pubDate>
  <category><![CDATA[${a.category}]]></category>
  <description><![CDATA[${a.summary}]]></description>
</item>`
    )
    .join('\n');

  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
<channel>
  <title>Diulire.AI · AI 解读站</title>
  <link>https://diulire.ai</link>
  <description>每天替你读完全球 AI，再陪你把它用起来。</description>
  <language>zh-cn</language>
${itemsXml}
</channel>
</rss>`);
});

publicRouter.get('/podcast.xml', (_req, res) => {
  const rows = db.prepare('SELECT * FROM podcasts ORDER BY episode_no DESC LIMIT 20').all() as Record<
    string,
    unknown
  >[];
  const itemsXml = rows
    .map((row) => {
      const p = normalizeRow<Record<string, unknown>>(row);
      return `<item>
  <title><![CDATA[EP.${p.episode_no} ${p.title}]]></title>
  <link>https://diulire.ai/podcast</link>
  <pubDate>${new Date(String(p.published_at)).toUTCString()}</pubDate>
  <description><![CDATA[${p.description}]]></description>
</item>`;
    })
    .join('\n');

  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
<channel>
  <title>Diulire.AI · 双人 AI 播客</title>
  <link>https://diulire.ai/podcast</link>
  <description>把每天最重要的 AI 解读做成能边走边听的中文双人播客。</description>
  <language>zh-cn</language>
${itemsXml}
</channel>
</rss>`);
});
