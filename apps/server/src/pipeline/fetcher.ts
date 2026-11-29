export interface FeedSource {
  name: string;
  type: 'rss' | 'atom' | 'hn_api' | 'github_api';
  url: string;
  limit?: number;
}

export interface FetchedFeedItem {
  source_name: string;
  source_type: string;
  title: string;
  url: string;
  summary: string;
  published_at: string;
}

function getRecentGithubUrl(): string {
  const since = new Date(Date.now() - 7 * 86400_000).toISOString().slice(0, 10);
  return `https://api.github.com/search/repositories?q=(ai+OR+llm+OR+agent+OR+mcp)+pushed:>=${since}&sort=stars&order=desc&per_page=20`;
}

export const FEED_SOURCES: FeedSource[] = [
  {
    name: 'Hacker News AI',
    type: 'hn_api',
    url: 'https://hn.algolia.com/api/v1/search_by_date?query=AI%20OR%20LLM%20OR%20Claude%20OR%20OpenAI%20OR%20Gemini%20OR%20Agent&tags=story&numericFilters=points>25&hitsPerPage=40',
    limit: 40,
  },
  {
    name: 'OpenAI Blog',
    type: 'rss',
    url: 'https://openai.com/news/rss.xml',
    limit: 15,
  },
  {
    name: 'Anthropic News',
    type: 'rss',
    url: 'https://www.anthropic.com/news/rss.xml',
    limit: 15,
  },
  {
    name: 'Hugging Face Blog',
    type: 'rss',
    url: 'https://huggingface.co/blog/feed.xml',
    limit: 15,
  },
  {
    name: 'Google AI Blog',
    type: 'rss',
    url: 'https://blog.google/technology/ai/rss/',
    limit: 15,
  },
  {
    name: 'Simon Willison',
    type: 'atom',
    url: 'https://simonwillison.net/atom/everything/',
    limit: 20,
  },
  {
    name: 'TechCrunch AI',
    type: 'rss',
    url: 'https://techcrunch.com/category/artificial-intelligence/feed/',
    limit: 20,
  },
  {
    name: 'The Verge AI',
    type: 'atom',
    url: 'https://www.theverge.com/rss/ai-artificial-intelligence/index.xml',
    limit: 15,
  },
  {
    name: 'MIT Tech Review AI',
    type: 'rss',
    url: 'https://www.technologyreview.com/topic/artificial-intelligence/feed',
    limit: 15,
  },
  {
    name: 'GitHub Trending AI',
    type: 'github_api',
    url: getRecentGithubUrl(),
    limit: 20,
  },
  {
    name: 'arXiv cs.AI',
    type: 'atom',
    url: 'https://export.arxiv.org/api/query?search_query=cat:cs.AI+OR+cat:cs.CL&sortBy=submittedDate&sortOrder=descending&max_results=20',
    limit: 20,
  },
  {
    name: '机器之心',
    type: 'rss',
    url: 'https://www.jiqizhixin.com/rss',
    limit: 20,
  },
  {
    name: '量子位',
    type: 'rss',
    url: 'https://www.qbitai.com/feed',
    limit: 20,
  },
  {
    name: '36氪 AI',
    type: 'rss',
    url: 'https://36kr.com/feed',
    limit: 15,
  },
];

function decodeXmlEntities(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&#(\d+);/g, (_m, code) => String.fromCharCode(Number(code)))
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTag(block: string, tagNames: string[]): string {
  for (const tag of tagNames) {
    const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i');
    const m = block.match(re);
    if (m?.[1]) return decodeXmlEntities(m[1]);
  }
  return '';
}

function extractAtomLink(block: string): string {
  const alt = block.match(/<link[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)["'][^>]*>/i);
  if (alt?.[1]) return alt[1].trim();
  const anyHref = block.match(/<link[^>]*href=["']([^"']+)["'][^>]*>/i);
  if (anyHref?.[1]) return anyHref[1].trim();
  return extractTag(block, ['link', 'id']);
}

function toSqlDateTime(raw: string): string {
  const d = raw ? new Date(raw) : new Date();
  if (Number.isNaN(d.getTime())) {
    return new Date().toISOString().replace('T', ' ').slice(0, 19);
  }
  return d.toISOString().replace('T', ' ').slice(0, 19);
}

function normalizeUrl(raw: string): string {
  try {
    const u = new URL(raw.trim());
    u.hash = '';
    for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'ref']) {
      u.searchParams.delete(k);
    }
    return u.toString();
  } catch {
    return raw.trim();
  }
}

function parseRssOrAtom(xml: string, source: FeedSource): FetchedFeedItem[] {
  const items: FetchedFeedItem[] = [];
  const limit = source.limit || 20;

  const rssMatches = Array.from(xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi));
  if (rssMatches.length > 0) {
    for (const match of rssMatches.slice(0, limit)) {
      const block = match[1];
      const title = extractTag(block, ['title']);
      const url = normalizeUrl(extractTag(block, ['link', 'guid']));
      const summary = extractTag(block, ['description', 'content:encoded', 'summary']).slice(0, 420);
      const pub = extractTag(block, ['pubDate', 'dc:date', 'published', 'updated']);
      if (title && url.startsWith('http')) {
        items.push({
          source_name: source.name,
          source_type: source.type,
          title,
          url,
          summary,
          published_at: toSqlDateTime(pub),
        });
      }
    }
    return items;
  }

  const atomMatches = Array.from(xml.matchAll(/<entry\b[^>]*>([\s\S]*?)<\/entry>/gi));
  for (const match of atomMatches.slice(0, limit)) {
    const block = match[1];
    const title = extractTag(block, ['title']);
    const url = normalizeUrl(extractAtomLink(block));
    const summary = extractTag(block, ['summary', 'content']).slice(0, 420);
    const pub = extractTag(block, ['published', 'updated']);
    if (title && url.startsWith('http')) {
      items.push({
        source_name: source.name,
        source_type: source.type,
        title,
        url,
        summary,
        published_at: toSqlDateTime(pub),
      });
    }
  }
  return items;
}

async function fetchSingleSource(source: FeedSource): Promise<FetchedFeedItem[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const res = await fetch(source.url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'DiulireAI-EditorialBot/1.0 (+https://diulire.ai)',
        Accept: 'application/json, application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9',
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    if (source.type === 'hn_api') {
      const json = (await res.json()) as {
        hits?: Array<{
          title?: string;
          url?: string;
          objectID?: string;
          points?: number;
          num_comments?: number;
          created_at?: string;
          story_text?: string;
        }>;
      };
      const hits = json.hits || [];
      return hits
        .slice(0, source.limit || 30)
        .map((h) => {
          const rawUrl = h.url || `https://news.ycombinator.com/item?id=${h.objectID}`;
          const meta = `${h.points ?? 0} points · ${h.num_comments ?? 0} comments`;
          const excerpt = h.story_text ? decodeXmlEntities(h.story_text).slice(0, 260) : '';
          return {
            source_name: source.name,
            source_type: source.type,
            title: (h.title || '').trim(),
            url: normalizeUrl(rawUrl),
            summary: excerpt ? `${meta} — ${excerpt}` : meta,
            published_at: toSqlDateTime(h.created_at || ''),
          };
        })
        .filter((i) => i.title && i.url.startsWith('http'));
    }

    if (source.type === 'github_api') {
      const json = (await res.json()) as {
        items?: Array<{
          full_name?: string;
          html_url?: string;
          description?: string;
          stargazers_count?: number;
          language?: string;
          pushed_at?: string;
        }>;
      };
      const repos = json.items || [];
      return repos
        .slice(0, source.limit || 20)
        .map((r) => {
          const stars = r.stargazers_count ?? 0;
          const lang = r.language ? `${r.language} · ` : '';
          return {
            source_name: source.name,
            source_type: source.type,
            title: `${r.full_name || ''} (${stars.toLocaleString()} ★)`,
            url: normalizeUrl(r.html_url || ''),
            summary: `${lang}${r.description || 'GitHub 热门 AI 开源项目'}`.slice(0, 320),
            published_at: toSqlDateTime(r.pushed_at || ''),
          };
        })
        .filter((i) => i.title && i.url.startsWith('http'));
    }

    const xml = await res.text();
    return parseRssOrAtom(xml, source);
  } catch (err) {
    console.warn(`[Diulire.AI Pipeline] Source "${source.name}" fetch skipped:`, (err as Error).message);
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchAllSources(): Promise<{ items: FetchedFeedItem[]; sourceHits: Record<string, number> }> {
  const results = await Promise.all(
    FEED_SOURCES.map(async (source) => {
      const list = await fetchSingleSource(source);
      return { name: source.name, list };
    })
  );

  const seenUrls = new Set<string>();
  const merged: FetchedFeedItem[] = [];
  const sourceHits: Record<string, number> = {};

  for (const { name, list } of results) {
    sourceHits[name] = list.length;
    for (const item of list) {
      if (!seenUrls.has(item.url)) {
        seenUrls.add(item.url);
        merged.push(item);
      }
    }
  }

  return { items: merged, sourceHits };
}

export async function fetchArticleSourceExcerpt(url: string): Promise<string> {
  if (!url || !url.startsWith('http')) return '';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8_000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; DiulireAI-EditorialBot/1.0)',
        Accept: 'text/html, text/plain;q=0.9',
      },
    });
    if (!res.ok) return '';
    const html = await res.text();
    const cleaned = html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
      .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    return cleaned.slice(0, 6000);
  } catch {
    return '';
  } finally {
    clearTimeout(timer);
  }
}
