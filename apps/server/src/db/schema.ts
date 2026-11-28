import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dataDir = path.resolve(__dirname, '../../data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

export const DB_PATH = process.env.DIULIRE_DB_PATH || path.join(dataDir, 'diulire.db');

export const db = new DatabaseSync(DB_PATH);

export function initSchema(): void {
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      google_sub TEXT,
      avatar_url TEXT,
      role TEXT NOT NULL DEFAULT 'user',
      membership_tier TEXT NOT NULL DEFAULT 'free',
      membership_expires_at TEXT,
      ask_quota_used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS articles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      issue_no INTEGER NOT NULL DEFAULT 1000,
      title TEXT NOT NULL,
      subtitle TEXT NOT NULL DEFAULT '',
      summary TEXT NOT NULL DEFAULT '',
      content_md TEXT NOT NULL DEFAULT '',
      bilingual_blocks TEXT NOT NULL DEFAULT '[]',
      category TEXT NOT NULL DEFAULT '产品发布',
      tags TEXT NOT NULL DEFAULT '[]',
      source_name TEXT NOT NULL DEFAULT '',
      source_url TEXT NOT NULL DEFAULT '',
      cover_image TEXT NOT NULL DEFAULT '',
      read_minutes INTEGER NOT NULL DEFAULT 8,
      is_featured INTEGER NOT NULL DEFAULT 0,
      is_verified INTEGER NOT NULL DEFAULT 1,
      has_podcast INTEGER NOT NULL DEFAULT 0,
      podcast_duration TEXT NOT NULL DEFAULT '',
      podcast_audio_url TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'published',
      views_count INTEGER NOT NULL DEFAULT 0,
      published_at TEXT NOT NULL DEFAULT (datetime('now')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS daily_briefs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      brief_date TEXT NOT NULL UNIQUE,
      headline TEXT NOT NULL,
      intro TEXT NOT NULL DEFAULT '',
      items TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'published',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS weekly_issues (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      issue_number INTEGER NOT NULL UNIQUE,
      code TEXT NOT NULL UNIQUE,
      date_range TEXT NOT NULL,
      headline TEXT NOT NULL,
      summary TEXT NOT NULL DEFAULT '',
      cover_article_id INTEGER,
      must_read_ids TEXT NOT NULL DEFAULT '[]',
      article_ids TEXT NOT NULL DEFAULT '[]',
      active_days INTEGER NOT NULL DEFAULT 6,
      status TEXT NOT NULL DEFAULT 'published',
      published_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS topics (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      subtitle TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT '工作与开发',
      steps TEXT NOT NULL DEFAULT '[]',
      cover_image TEXT NOT NULL DEFAULT '',
      article_ids TEXT NOT NULL DEFAULT '[]',
      sort_order INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'published',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS podcasts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      episode_no INTEGER NOT NULL UNIQUE,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      duration TEXT NOT NULL DEFAULT '18:00',
      article_slug TEXT NOT NULL DEFAULT '',
      audio_url TEXT NOT NULL DEFAULT '',
      is_member_only INTEGER NOT NULL DEFAULT 0,
      published_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS inspirations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      before_text TEXT NOT NULL,
      after_text TEXT NOT NULL,
      full_guide_md TEXT NOT NULL DEFAULT '',
      source_name TEXT NOT NULL DEFAULT '',
      source_url TEXT NOT NULL DEFAULT '',
      tags TEXT NOT NULL DEFAULT '[]',
      is_member_only INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'published',
      published_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS studio_products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      tagline TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      platform TEXT NOT NULL DEFAULT 'Web',
      badge TEXT NOT NULL DEFAULT '自研',
      url TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'beta',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS bookmarks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      article_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, article_id),
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(article_id) REFERENCES articles(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS reading_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      article_id INTEGER NOT NULL,
      progress INTEGER NOT NULL DEFAULT 100,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, article_id),
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(article_id) REFERENCES articles(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      article_id INTEGER NOT NULL,
      quote_text TEXT NOT NULL,
      note_text TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(article_id) REFERENCES articles(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS subscriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      plan TEXT NOT NULL DEFAULT 'daily_free',
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS inquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL DEFAULT 'enterprise',
      name TEXT NOT NULL,
      contact TEXT NOT NULL,
      company_or_product TEXT NOT NULL DEFAULT '',
      message TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'new',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ask_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      question TEXT NOT NULL,
      answer_md TEXT NOT NULL,
      citations TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS pipeline_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      trigger_type TEXT NOT NULL DEFAULT 'manual',
      status TEXT NOT NULL DEFAULT 'running',
      model_name TEXT NOT NULL DEFAULT '',
      publish_mode TEXT NOT NULL DEFAULT 'draft',
      raw_scanned INTEGER NOT NULL DEFAULT 0,
      raw_kept INTEGER NOT NULL DEFAULT 0,
      articles_created INTEGER NOT NULL DEFAULT 0,
      inspirations_created INTEGER NOT NULL DEFAULT 0,
      daily_items_count INTEGER NOT NULL DEFAULT 0,
      error_message TEXT NOT NULL DEFAULT '',
      started_at TEXT NOT NULL DEFAULT (datetime('now')),
      finished_at TEXT
    );

    CREATE TABLE IF NOT EXISTS raw_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      run_id INTEGER,
      source_name TEXT NOT NULL,
      source_type TEXT NOT NULL DEFAULT 'rss',
      title TEXT NOT NULL,
      url TEXT NOT NULL UNIQUE,
      summary TEXT NOT NULL DEFAULT '',
      published_at TEXT NOT NULL DEFAULT (datetime('now')),
      fetched_at TEXT NOT NULL DEFAULT (datetime('now')),
      score INTEGER NOT NULL DEFAULT 0,
      decision TEXT NOT NULL DEFAULT 'scanned',
      brief_date TEXT NOT NULL DEFAULT ''
    );
  `);

  // 兼容已有 SQLite 数据库的增量字段迁移
  const userCols = new Set(
    (db.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>).map((c) => c.name)
  );
  if (!userCols.has('google_sub')) {
    db.exec('ALTER TABLE users ADD COLUMN google_sub TEXT');
  }
  if (!userCols.has('avatar_url')) {
    db.exec('ALTER TABLE users ADD COLUMN avatar_url TEXT');
  }
  if (!userCols.has('last_seen_at')) {
    db.exec('ALTER TABLE users ADD COLUMN last_seen_at TEXT');
  }
  db.exec(
    'CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_sub ON users(google_sub) WHERE google_sub IS NOT NULL'
  );

  const inspCols = new Set(
    (db.prepare('PRAGMA table_info(inspirations)').all() as Array<{ name: string }>).map((c) => c.name)
  );
  if (!inspCols.has('status')) {
    db.exec("ALTER TABLE inspirations ADD COLUMN status TEXT NOT NULL DEFAULT 'published'");
  }
  db.exec('CREATE INDEX IF NOT EXISTS idx_raw_items_brief_date ON raw_items(brief_date)');
  db.exec('CREATE INDEX IF NOT EXISTS idx_raw_items_run_id ON raw_items(run_id)');
}

export function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string') return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function normalizeRow<T extends Record<string, unknown>>(row: unknown): T {
  return Object.assign({}, row) as T;
}

export function mapArticleRow(row: Record<string, unknown>) {
  const r = normalizeRow<Record<string, unknown>>(row);
  return {
    id: Number(r.id),
    slug: String(r.slug),
    issue_no: Number(r.issue_no),
    title: String(r.title),
    subtitle: String(r.subtitle ?? ''),
    summary: String(r.summary ?? ''),
    content_md: String(r.content_md ?? ''),
    bilingual_blocks: safeJsonParse(r.bilingual_blocks, []),
    category: String(r.category),
    tags: safeJsonParse<string[]>(r.tags, []),
    source_name: String(r.source_name ?? ''),
    source_url: String(r.source_url ?? ''),
    cover_image: String(r.cover_image ?? ''),
    read_minutes: Number(r.read_minutes ?? 8),
    is_featured: Boolean(r.is_featured),
    is_verified: Boolean(r.is_verified),
    has_podcast: Boolean(r.has_podcast),
    podcast_duration: String(r.podcast_duration ?? ''),
    podcast_audio_url: String(r.podcast_audio_url ?? ''),
    status: String(r.status ?? 'published'),
    views_count: Number(r.views_count ?? 0),
    published_at: String(r.published_at),
    created_at: String(r.created_at),
    updated_at: String(r.updated_at),
  };
}
