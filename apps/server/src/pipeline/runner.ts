import type { DailyBriefItem, DailyRoundInfo, DailyThread, PipelineRun } from '@diulire/shared';
import { db, normalizeRow, safeJsonParse } from '../db/schema.js';
import { fetchAllSources, fetchArticleSourceExcerpt } from './fetcher.js';
import {
  curateDailyAndInspirations,
  getGeminiApiKey,
  getGeminiModel,
  mapCuratedDailyItem,
  writeDeepArticle,
  type CurateCandidateInput,
} from './gemini.js';

let runningPromise: Promise<PipelineRun> | null = null;

export function isPipelineRunning(): boolean {
  return Boolean(runningPromise);
}

export function getLocalDateIso(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getLocalSqlDateTime(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${y}-${m}-${d} ${hh}:${mm}:${ss}`;
}

function slugifyTitle(title: string, fallbackPrefix: string): string {
  const ascii = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const stamp = Date.now().toString(36).slice(-5);
  return ascii ? `${ascii}-${stamp}` : `${fallbackPrefix}-${stamp}`;
}

const COVER_POOL = [
  '/images/hero-editorial.jpg',
  '/images/weekly-cover.jpg',
  '/images/topic-agents.jpg',
];

function getRoundLabel(date = new Date()): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const hour = date.getHours();
  const period = hour < 12 ? '早间' : hour < 18 ? '下午' : '晚间';
  return `${period} ${hh}:${mm}`;
}

function getRunById(id: number): PipelineRun {
  const row = db.prepare('SELECT * FROM pipeline_runs WHERE id = ?').get(id);
  const r = normalizeRow<Record<string, unknown>>(row || {});
  return {
    id: Number(r.id || id),
    trigger_type: (r.trigger_type as PipelineRun['trigger_type']) || 'manual',
    status: (r.status as PipelineRun['status']) || 'failed',
    model_name: String(r.model_name || ''),
    publish_mode: (r.publish_mode as PipelineRun['publish_mode']) || 'draft',
    raw_scanned: Number(r.raw_scanned || 0),
    raw_kept: Number(r.raw_kept || 0),
    articles_created: Number(r.articles_created || 0),
    inspirations_created: Number(r.inspirations_created || 0),
    daily_items_count: Number(r.daily_items_count || 0),
    error_message: String(r.error_message || ''),
    started_at: String(r.started_at || ''),
    finished_at: r.finished_at ? String(r.finished_at) : null,
  };
}

export async function runIngestionPipeline(options?: {
  triggerType?: 'manual' | 'scheduled';
  publishMode?: 'draft' | 'published';
  maxArticles?: number;
}): Promise<PipelineRun> {
  if (runningPromise) {
    throw new Error('当前已有采集与生成任务正在运行，请等待完成后再试');
  }

  const triggerType = options?.triggerType || 'manual';
  const publishMode = options?.publishMode || 'draft';
  const maxArticles = Math.max(1, Math.min(2, options?.maxArticles ?? 1));
  const modelName = getGeminiModel();
  const briefDate = getLocalDateIso();
  const nowSql = getLocalSqlDateTime();

  const insertRun = db
    .prepare(
      `INSERT INTO pipeline_runs (trigger_type, status, model_name, publish_mode, started_at)
       VALUES (?, 'running', ?, ?, ?)`
    )
    .run(triggerType, modelName, publishMode, nowSql);
  const runId = Number(insertRun.lastInsertRowid);

  const task = (async (): Promise<PipelineRun> => {
    try {
      // 1. 并发拉取一手信息源并去重入库 raw_items
      const { items: fetchedItems } = await fetchAllSources();
      if (fetchedItems.length === 0) {
        throw new Error('未能从任何一手信息源拉取到内容，请检查当前网络环境是否可访问外部 RSS/API');
      }

      const upsertRaw = db.prepare(
        `INSERT INTO raw_items (run_id, source_name, source_type, title, url, summary, published_at, fetched_at, decision, brief_date)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'scanned', ?)
         ON CONFLICT(url) DO UPDATE SET
           run_id = excluded.run_id,
           fetched_at = excluded.fetched_at,
           brief_date = CASE WHEN raw_items.brief_date = '' THEN excluded.brief_date ELSE raw_items.brief_date END`
      );

      for (const item of fetchedItems) {
        upsertRaw.run(
          runId,
          item.source_name,
          item.source_type,
          item.title,
          item.url,
          item.summary,
          item.published_at,
          nowSql,
          briefDate
        );
      }

      const rawScanned = fetchedItems.length;
      db.prepare('UPDATE pipeline_runs SET raw_scanned = ? WHERE id = ?').run(rawScanned, runId);

      // 如果未配置 Gemini Key，保留已采集的原始素材并明确返回错误
      if (!getGeminiApiKey()) {
        throw new Error(
          `已成功抓取 ${rawScanned} 条一手 AI 原始素材入库，但尚未配置 GEMINI_API_KEY。请在根目录 .env 配置后重试。`
        );
      }

      // 2. 选取本次抓取中最具代表性的前 80 条交给 Gemini 筛选
      const candidateRows = db
        .prepare(
          `SELECT id, source_name, title, url, summary, published_at
           FROM raw_items
           WHERE run_id = ?
           ORDER BY published_at DESC, id DESC
           LIMIT 80`
        )
        .all(runId) as Array<Record<string, unknown>>;

      const candidates: Array<CurateCandidateInput & { db_id: number }> = candidateRows.map((row, idx) => {
        const r = normalizeRow<Record<string, unknown>>(row);
        return {
          db_id: Number(r.id),
          index: idx + 1,
          source_name: String(r.source_name),
          title: String(r.title),
          url: String(r.url),
          summary: String(r.summary || '').slice(0, 180),
          published_at: String(r.published_at),
        };
      });

      const curated = await curateDailyAndInspirations(candidates, briefDate);
      const candidateByIndex = new Map(candidates.map((c) => [c.index, c]));

      // 更新 raw_items 筛选状态（kept / dropped）
      const keptSet = new Set(curated.kept_indices);
      const updateRawDecision = db.prepare('UPDATE raw_items SET decision = ?, score = ? WHERE id = ?');
      for (const c of candidates) {
        if (keptSet.has(c.index)) {
          const isTop = curated.top_article_indices.includes(c.index);
          updateRawDecision.run('kept', isTop ? 95 : 80, c.db_id);
        } else {
          updateRawDecision.run('dropped', 20, c.db_id);
        }
      }

      // 3. 为选出的 Top 候选撰写深度解读文章（默认写入 draft 草稿箱）
      let articlesCreated = 0;
      const slugByCandidateIndex = new Map<number, string>();
      const maxIssueRow = db.prepare('SELECT COALESCE(MAX(issue_no), 1910) as m FROM articles').get() as { m: number };
      let nextIssueNo = Number(maxIssueRow.m || 1910) + 1;

      const topIndices = curated.top_article_indices.slice(0, maxArticles);
      for (let i = 0; i < topIndices.length; i++) {
        const idx = topIndices[i];
        const candidate = candidateByIndex.get(idx);
        if (!candidate) continue;

        // 避免同来源 URL 重复生成深度解读
        const existingArticle = db
          .prepare('SELECT id, slug FROM articles WHERE source_url = ? LIMIT 1')
          .get(candidate.url) as { id?: number; slug?: string } | undefined;
        if (existingArticle?.slug) {
          slugByCandidateIndex.set(idx, String(existingArticle.slug));
          continue;
        }

        const excerpt = await fetchArticleSourceExcerpt(candidate.url);
        const draft = await writeDeepArticle(candidate, excerpt);
        const slug = slugifyTitle(candidate.title, 'ai-jiedu');
        const cover = COVER_POOL[(nextIssueNo + i) % COVER_POOL.length];

        if (publishMode === 'published' && i === 0) {
          db.prepare('UPDATE articles SET is_featured = 0').run();
        }

        db.prepare(
          `INSERT INTO articles (
            slug, issue_no, title, subtitle, summary, content_md, bilingual_blocks,
            key_takeaways, category, tags, source_name, source_url, cover_image, read_minutes,
            is_featured, is_verified, has_podcast, podcast_duration, podcast_audio_url,
            status, published_at, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, '', '', ?, ?, ?, ?)`
        ).run(
          slug,
          nextIssueNo++,
          draft.title,
          draft.subtitle,
          draft.summary,
          draft.content_md,
          JSON.stringify(draft.bilingual_blocks),
          JSON.stringify(draft.key_takeaways || []),
          draft.category,
          JSON.stringify(draft.tags),
          candidate.source_name,
          candidate.url,
          cover,
          draft.read_minutes,
          publishMode === 'published' && i === 0 ? 1 : 0,
          publishMode,
          nowSql,
          nowSql,
          nowSql
        );

        slugByCandidateIndex.set(idx, slug);
        articlesCreated += 1;
      }

      // 4. 写入/合并当日三层日报（头条 + 今天的主线 + 其余速查，默认不破坏已发布状态与原有主标题）
      const roundLabel = getRoundLabel();
      const itemMeta = { isNew: true, roundLabel, addedAt: nowSql };

      const newDailyItems: DailyBriefItem[] = curated.daily_items
        .map((item) => {
          const candidate = candidateByIndex.get(item.source_index);
          if (!candidate) return null;
          return mapCuratedDailyItem(item, candidate, slugByCandidateIndex.get(item.source_index), itemMeta);
        })
        .filter((x): x is DailyBriefItem => Boolean(x));

      const quickByIndex = new Map<number, DailyBriefItem>();
      for (const q of curated.quick_items) {
        const candidate = candidateByIndex.get(q.source_index);
        if (!candidate) continue;
        quickByIndex.set(q.source_index, mapCuratedDailyItem(q, candidate, slugByCandidateIndex.get(q.source_index), itemMeta));
      }

      const headlineIndexSet = new Set(curated.daily_items.map((d) => d.source_index));
      const newThreads: DailyThread[] = curated.threads
        .map((t, idx) => {
          const tItems: DailyBriefItem[] = [];
          for (const ci of t.item_indices) {
            const existingQuick = quickByIndex.get(ci);
            if (existingQuick) {
              tItems.push(existingQuick);
              continue;
            }
            const candidate = candidateByIndex.get(ci);
            if (!candidate) continue;
            tItems.push({
              id: `ai-th-${Date.now()}-${ci}`,
              title: candidate.title,
              one_liner: candidate.summary || candidate.title,
              key_metrics: candidate.source_name,
              useful_for: 'AI 开发者与行业观察者',
              category: t.category,
              source_name: candidate.source_name,
              source_url: candidate.url,
              article_slug: slugByCandidateIndex.get(ci),
              is_new: true,
              round_label: roundLabel,
              added_at: nowSql,
            });
          }
          return {
            id: `thread-${Date.now()}-${idx}`,
            title: t.title,
            category: t.category,
            summary: t.summary,
            items: tItems,
          };
        })
        .filter((t) => t.items.length > 0);

      const threadUrlSet = new Set(newThreads.flatMap((t) => t.items.map((i) => i.source_url)));
      const headlineUrlSet = new Set(newDailyItems.map((i) => i.source_url));
      const newQuickItems: DailyBriefItem[] = [];
      for (const [ci, qItem] of quickByIndex.entries()) {
        if (!headlineIndexSet.has(ci) && !headlineUrlSet.has(qItem.source_url) && !threadUrlSet.has(qItem.source_url)) {
          newQuickItems.push(qItem);
        }
      }
      // 将其余被保留但未进入速查的 kept 线索自动补入速查，放大降噪后的可读量
      for (const ci of keptSet) {
        if (headlineIndexSet.has(ci) || quickByIndex.has(ci)) continue;
        const candidate = candidateByIndex.get(ci);
        if (!candidate || headlineUrlSet.has(candidate.url) || threadUrlSet.has(candidate.url)) continue;
        newQuickItems.push({
          id: `ai-q-${Date.now()}-${ci}`,
          title: candidate.title,
          one_liner: candidate.summary || candidate.title,
          key_metrics: candidate.source_name,
          useful_for: 'AI 开发者与行业观察者',
          category: '产品发布',
          source_name: candidate.source_name,
          source_url: candidate.url,
          article_slug: slugByCandidateIndex.get(ci),
          is_new: true,
          round_label: roundLabel,
          added_at: nowSql,
        });
      }

      const roundAddedCount =
        newDailyItems.length +
        newThreads.reduce((s, t) => s + t.items.length, 0) +
        newQuickItems.length;

      let dailyItemsCount = roundAddedCount;
      if (roundAddedCount > 0) {
        const existingBrief = db
          .prepare('SELECT id, headline, intro, items, threads, quick_items, rounds, scanned_count, status FROM daily_briefs WHERE brief_date = ?')
          .get(briefDate);
        if (existingBrief) {
          const r = normalizeRow<Record<string, unknown>>(existingBrief);
          const prevItems = safeJsonParse<DailyBriefItem[]>(r.items, []).map((it) => ({ ...it, is_new: false }));
          const prevThreads = safeJsonParse<DailyThread[]>(r.threads, []).map((th) => ({
            ...th,
            items: (th.items || []).map((it) => ({ ...it, is_new: false })),
          }));
          const prevQuick = safeJsonParse<DailyBriefItem[]>(r.quick_items, []).map((it) => ({ ...it, is_new: false }));
          const prevRounds = safeJsonParse<DailyRoundInfo[]>(r.rounds, []);

          const existingUrls = new Set(
            [...prevItems, ...prevQuick, ...prevThreads.flatMap((t) => t.items)]
              .map((it) => it.source_url)
              .filter(Boolean)
          );
          const freshHeadlines = newDailyItems.filter((it) => !existingUrls.has(it.source_url));
          const freshQuick = newQuickItems.filter((it) => !existingUrls.has(it.source_url));
          const freshThreads = newThreads
            .map((t) => ({ ...t, items: t.items.filter((it) => !existingUrls.has(it.source_url)) }))
            .filter((t) => t.items.length > 0);

          const mergedItems = [...freshHeadlines, ...prevItems].slice(0, 8);
          const mergedThreads = [...freshThreads, ...prevThreads].slice(0, 6);
          const mergedQuick = [...freshQuick, ...prevQuick].slice(0, 120);
          const actualAdded =
            freshHeadlines.length +
            freshQuick.length +
            freshThreads.reduce((s, t) => s + t.items.length, 0);
          const mergedRounds: DailyRoundInfo[] = [
            { label: roundLabel, updated_at: nowSql, added_count: actualAdded },
            ...prevRounds,
          ].slice(0, 8);
          const totalScanned = Number(r.scanned_count || 0) + rawScanned;
          dailyItemsCount =
            mergedItems.length +
            mergedThreads.reduce((s, t) => s + t.items.length, 0) +
            mergedQuick.length;

          // 已有当日主标题/导语时不盲目覆盖
          const nextHeadline = String(r.headline || '').trim() || curated.headline;
          const nextIntro = String(r.intro || '').trim() || curated.intro;

          db.prepare(
            `UPDATE daily_briefs
             SET headline = ?, intro = ?, items = ?, threads = ?, quick_items = ?, rounds = ?, scanned_count = ?, updated_at = ?
             WHERE id = ?`
          ).run(
            nextHeadline,
            nextIntro,
            JSON.stringify(mergedItems),
            JSON.stringify(mergedThreads),
            JSON.stringify(mergedQuick),
            JSON.stringify(mergedRounds),
            totalScanned,
            nowSql,
            Number(r.id)
          );
        } else {
          const initialRounds: DailyRoundInfo[] = [{ label: roundLabel, updated_at: nowSql, added_count: roundAddedCount }];
          db.prepare(
            `INSERT INTO daily_briefs (brief_date, headline, intro, items, threads, quick_items, rounds, scanned_count, status, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          ).run(
            briefDate,
            curated.headline,
            curated.intro,
            JSON.stringify(newDailyItems),
            JSON.stringify(newThreads),
            JSON.stringify(newQuickItems),
            JSON.stringify(initialRounds),
            rawScanned,
            publishMode,
            nowSql,
            nowSql
          );
        }
      }

      // 5. 写入灵感库草稿（按 source_url 去重）
      let inspirationsCreated = 0;
      for (const insp of curated.inspirations) {
        const candidate = candidateByIndex.get(insp.source_index);
        if (!candidate) continue;
        const dup = db.prepare('SELECT id FROM inspirations WHERE source_url = ? LIMIT 1').get(candidate.url);
        if (dup) continue;

        db.prepare(
          `INSERT INTO inspirations (title, before_text, after_text, full_guide_md, source_name, source_url, tags, is_member_only, status, published_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
        ).run(
          insp.title,
          insp.before_text,
          insp.after_text,
          insp.full_guide_md,
          candidate.source_name,
          candidate.url,
          JSON.stringify(insp.tags),
          publishMode,
          nowSql
        );
        inspirationsCreated += 1;
      }

      const rawKept = Math.max(keptSet.size, dailyItemsCount);
      const finishedAt = getLocalSqlDateTime();

      db.prepare(
        `UPDATE pipeline_runs
         SET status = 'succeeded',
             raw_scanned = ?,
             raw_kept = ?,
             articles_created = ?,
             inspirations_created = ?,
             daily_items_count = ?,
             finished_at = ?
         WHERE id = ?`
      ).run(rawScanned, rawKept, articlesCreated, inspirationsCreated, dailyItemsCount, finishedAt, runId);

      return getRunById(runId);
    } catch (err) {
      const finishedAt = getLocalSqlDateTime();
      const message = (err as Error).message || '采集流水线执行失败';
      db.prepare(
        `UPDATE pipeline_runs
         SET status = 'failed', error_message = ?, finished_at = ?
         WHERE id = ?`
      ).run(message, finishedAt, runId);
      console.error('[Diulire.AI Pipeline] Run failed:', message);
      return getRunById(runId);
    } finally {
      runningPromise = null;
    }
  })();

  runningPromise = task;
  return task;
}
