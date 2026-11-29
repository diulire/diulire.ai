import { ARTICLE_CATEGORIES, type ArticleCategory, type BilingualBlock, type DailyBriefItem } from '@diulire/shared';

export interface CurateCandidateInput {
  index: number;
  source_name: string;
  title: string;
  url: string;
  summary: string;
  published_at: string;
}

export interface CuratedBriefDraft {
  headline: string;
  intro: string;
  kept_indices: number[];
  top_article_indices: number[];
  daily_items: Array<{
    source_index: number;
    title: string;
    one_liner: string;
    key_metrics: string;
    useful_for: string;
    category: ArticleCategory;
  }>;
  threads: Array<{
    title: string;
    category: ArticleCategory;
    summary: string;
    item_indices: number[];
  }>;
  quick_items: Array<{
    source_index: number;
    title: string;
    one_liner: string;
    key_metrics: string;
    useful_for: string;
    category: ArticleCategory;
  }>;
  inspirations: Array<{
    source_index: number;
    title: string;
    before_text: string;
    after_text: string;
    full_guide_md: string;
    tags: string[];
  }>;
}

export interface GeneratedArticleDraft {
  title: string;
  subtitle: string;
  summary: string;
  key_takeaways: string[];
  category: ArticleCategory;
  tags: string[];
  read_minutes: number;
  content_md: string;
  bilingual_blocks: BilingualBlock[];
}

export function getGeminiApiKey(): string {
  return (process.env.GEMINI_API_KEY || '').trim();
}

export function getGeminiModel(): string {
  return (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim();
}

function normalizeCategory(raw: unknown): ArticleCategory {
  const s = String(raw || '').trim();
  if ((ARTICLE_CATEGORIES as readonly string[]).includes(s)) {
    return s as ArticleCategory;
  }
  if (s.includes('论文') || s.includes('研究')) return '研究解读';
  if (s.includes('实操') || s.includes('教程') || s.includes('工具')) return 'AI 实操';
  if (s.includes('视觉') || s.includes('图像') || s.includes('视频')) return '商业视觉实战';
  if (s.includes('商业') || s.includes('融资') || s.includes('公司')) return '商业动态';
  if (s.includes('深度')) return '深度';
  if (s.includes('洞察') || s.includes('观点')) return '洞察';
  return '产品发布';
}

function extractJsonText(rawText: string): string {
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) return fenced[1].trim();
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

async function callGeminiJson<T>(systemPrompt: string, userPrompt: string): Promise<T> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new Error('服务端尚未配置 GEMINI_API_KEY，请先在根目录 .env 中添加后重试');
  }

  const model = getGeminiModel();
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 120_000);

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemPrompt }],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: userPrompt }],
          },
        ],
        generationConfig: {
          temperature: 0.35,
          responseMimeType: 'application/json',
          thinkingConfig: {
            thinkingBudget: 0,
          },
        },
      }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      error?: { message?: string };
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    if (!res.ok) {
      throw new Error(`Gemini API 请求失败 (${res.status}): ${data.error?.message || '未知错误'}`);
    }

    const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
    if (!text.trim()) {
      throw new Error('Gemini API 返回空内容');
    }

    return JSON.parse(extractJsonText(text)) as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function curateDailyAndInspirations(
  candidates: CurateCandidateInput[],
  briefDate: string
): Promise<CuratedBriefDraft> {
  const categoriesList = ARTICLE_CATEGORIES.join('、');

  const systemPrompt = `你是 Diulire.AI（AI 解读站）的主编。编辑部原则：真实为底、讲透为骨、人话为形、朋友感为声。
你只基于用户提供的真实一手 AI 资讯列表进行筛选与结构化改写，严禁编造列表之外的新闻或数字。
所有输出必须是严格合法的 JSON，全部面向中文读者使用清晰自然、克制专业的中文表达。`;

  const listText = candidates
    .map(
      (c) =>
        `[${c.index}] (${c.source_name} | ${c.published_at}) ${c.title}\nURL: ${c.url}\n摘要: ${c.summary || '无'}`
    )
    .join('\n\n');

  const userPrompt = `今天是 ${briefDate}。请从以下 ${candidates.length} 条一手 AI 原始素材中完成当日编采筛选，并输出如下 JSON 结构：
{
  "headline": "今日日报主标题（18-32字，点出今天最核心的1-2件大事）",
  "intro": "今日导语（40-80字，朋友聊天口吻概括今天值得看的重点）",
  "kept_indices": [值得留下的所有素材索引数组，去重并剔除水文/无关内容，数量一般为 15-45 条],
  "top_article_indices": [从 kept_indices 中挑出最值得写深度解读的 1-2 条索引，按重要性排序],
  "daily_items": [
    {
      "source_index": 对应素材索引数字,
      "title": "精炼中文标题（18-34字）",
      "one_liner": "一句话讲清发生了什么及为什么重要（40-80字）",
      "key_metrics": "关键数字/时间/开源协议/价格等硬信息（如无明确数字则写核心亮点，15-35字）",
      "useful_for": "对哪类人最有用（如：独立开发者 / AI 应用产品经理 / 算法工程师）",
      "category": "只能从以下分类中选一个：${categoriesList}"
    }
  ],
  "threads": [
    {
      "title": "今天的一条事件主线标题（把 2-4 条相关线索聚合成一条叙事主线，15-28字）",
      "category": "只能从以下分类中选一个：${categoriesList}",
      "summary": "用 2 句话串联这几条线索背后的共同趋势或因果（50-100字）",
      "item_indices": [属于该主线的素材索引数组，2-4 个]
    }
  ],
  "quick_items": [
    {
      "source_index": 对应素材索引数字（未进入 daily_items 的其余值得速查的线索）,
      "title": "精炼中文标题（16-30字）",
      "one_liner": "一句话摘要（30-60字）",
      "key_metrics": "关键数字或核心亮点（10-25字）",
      "useful_for": "对哪类人有用（10-20字）",
      "category": "只能从以下分类中选一个：${categoriesList}"
    }
  ],
  "inspirations": [
    {
      "source_index": 对应素材索引数字,
      "title": "实操玩法标题（15-28字，例如：用 XX 把周报整理缩到 3 分钟）",
      "before_text": "以前的做法和痛点（25-50字）",
      "after_text": "现在借助该工具/新能力可以这样做（25-55字）",
      "full_guide_md": "可直接上手的 3 步实操指南（Markdown，150-300字）",
      "tags": ["标签1", "标签2"]
    }
  ]
}

要求：
- daily_items 选出最具信息密度的 4 条头条，按重要性降序排列；
- threads 聚合 2-4 条当日核心主线，每条主线包含 2-4 个关联线索索引；
- quick_items 整理 12-30 条高密度速查条目，覆盖剩余值得关注的动态；
- inspirations 提炼 2-3 条真正可动手尝试的实用玩法；
- top_article_indices 至少 1 条、最多 2 条。

原始素材列表：
${listText}`;

  const raw = await callGeminiJson<Partial<CuratedBriefDraft>>(systemPrompt, userPrompt);

  const validIndexSet = new Set(candidates.map((c) => c.index));
  const keptIndices = Array.isArray(raw.kept_indices)
    ? raw.kept_indices.map(Number).filter((i) => validIndexSet.has(i))
    : [];
  const topArticleIndices = Array.isArray(raw.top_article_indices)
    ? raw.top_article_indices.map(Number).filter((i) => validIndexSet.has(i)).slice(0, 2)
    : keptIndices.slice(0, 1);

  const mapRawItem = (item: CuratedBriefDraft['daily_items'][number]) => ({
    source_index: Number(item.source_index),
    title: String(item.title || '').trim(),
    one_liner: String(item.one_liner || '').trim(),
    key_metrics: String(item.key_metrics || '').trim(),
    useful_for: String(item.useful_for || 'AI 开发者与产品团队').trim(),
    category: normalizeCategory(item.category),
  });

  const dailyItems = Array.isArray(raw.daily_items)
    ? raw.daily_items
        .filter((item) => item && validIndexSet.has(Number(item.source_index)))
        .slice(0, 6)
        .map(mapRawItem)
        .filter((item) => item.title && item.one_liner)
    : [];

  const threads = Array.isArray(raw.threads)
    ? raw.threads
        .slice(0, 4)
        .map((t) => ({
          title: String(t?.title || '').trim(),
          category: normalizeCategory(t?.category),
          summary: String(t?.summary || '').trim(),
          item_indices: Array.isArray(t?.item_indices)
            ? t.item_indices.map(Number).filter((i) => validIndexSet.has(i)).slice(0, 5)
            : [],
        }))
        .filter((t) => t.title && t.item_indices.length > 0)
    : [];

  const quickItems = Array.isArray(raw.quick_items)
    ? raw.quick_items
        .filter((item) => item && validIndexSet.has(Number(item.source_index)))
        .slice(0, 40)
        .map(mapRawItem)
        .filter((item) => item.title)
    : [];

  const inspirations = Array.isArray(raw.inspirations)
    ? raw.inspirations
        .filter((item) => item && validIndexSet.has(Number(item.source_index)))
        .slice(0, 4)
        .map((item) => ({
          source_index: Number(item.source_index),
          title: String(item.title || '').trim(),
          before_text: String(item.before_text || '').trim(),
          after_text: String(item.after_text || '').trim(),
          full_guide_md: String(item.full_guide_md || '').trim(),
          tags: Array.isArray(item.tags) ? item.tags.map(String).slice(0, 4) : ['AI 实操'],
        }))
        .filter((item) => item.title && item.before_text && item.after_text)
    : [];

  const allKept = Array.from(
    new Set([
      ...keptIndices,
      ...dailyItems.map((d) => d.source_index),
      ...quickItems.map((q) => q.source_index),
      ...threads.flatMap((t) => t.item_indices),
    ])
  );

  return {
    headline: String(raw.headline || `${briefDate} AI 每日精选动态`).trim(),
    intro: String(raw.intro || '每天替你读完全球 AI 一手动态，筛出真正值得知道的几件事。').trim(),
    kept_indices: allKept,
    top_article_indices: topArticleIndices.length > 0 ? topArticleIndices : dailyItems.slice(0, 1).map((d) => d.source_index),
    daily_items: dailyItems,
    threads,
    quick_items: quickItems,
    inspirations,
  };
}

export async function writeDeepArticle(
  candidate: CurateCandidateInput,
  sourceExcerpt: string
): Promise<GeneratedArticleDraft> {
  const categoriesList = ARTICLE_CATEGORIES.join('、');

  const systemPrompt = `你是 Diulire.AI 的资深科技主编。请把一手英文或技术 AI 动态改写成一篇结构清晰、有洞察、说人话的中文深度解读。
禁止空话套话、禁止捏造原文没有的跑分或价格。输出必须是严格合法的 JSON。`;

  const userPrompt = `请根据以下一手来源信息撰写一篇 Diulire.AI 深度解读文章，输出严格 JSON：
{
  "title": "有吸引力的中文标题（20-38字）",
  "subtitle": "副标题补充核心价值或反常识点（20-45字）",
  "summary": "首页摘要（55-110字，直接给出核心结论和看点）",
  "category": "只能从以下分类选一个：${categoriesList}",
  "tags": ["3到4个中文或专有名词标签"],
  "read_minutes": 预计阅读分钟数（整数 5-12）,
  "content_md": "完整 Markdown 正文（800-1400字），包含 3-4 个二级标题（##），拆解发生了什么、底层原理/关键变化、对普通人/开发者的实际影响与上手建议，适当使用要点列表与引用块",
  "bilingual_blocks": [
    { "en": "提炼或引用的一手英文关键论点 1", "zh": "对应的准确中文解读 1" },
    { "en": "提炼或引用的一手英文关键论点 2", "zh": "对应的准确中文解读 2" }
  ]
}

来源名称：${candidate.source_name}
原文标题：${candidate.title}
原文链接：${candidate.url}
发布时间：${candidate.published_at}
RSS/API 摘要：${candidate.summary || '无'}
原文页面正文节选：
${sourceExcerpt || '（未能抓取完整正文，请严格基于标题与摘要客观解读，不要编造未提及的细节）'}`;

  const raw = await callGeminiJson<Partial<GeneratedArticleDraft>>(systemPrompt, userPrompt);

  return {
    title: String(raw.title || candidate.title).trim(),
    subtitle: String(raw.subtitle || '').trim(),
    summary: String(raw.summary || candidate.summary || candidate.title).trim(),
    key_takeaways: Array.isArray(raw.key_takeaways)
      ? raw.key_takeaways.map((s) => String(s || '').trim()).filter(Boolean).slice(0, 4)
      : [],
    category: normalizeCategory(raw.category),
    tags: Array.isArray(raw.tags) && raw.tags.length > 0 ? raw.tags.map(String).slice(0, 5) : ['AI 动态'],
    read_minutes: Math.max(4, Math.min(20, Number(raw.read_minutes) || 8)),
    content_md: String(raw.content_md || `## 核心速览\n\n${candidate.summary || candidate.title}`).trim(),
    bilingual_blocks: Array.isArray(raw.bilingual_blocks)
      ? raw.bilingual_blocks
          .filter((b) => b && b.en && b.zh)
          .slice(0, 4)
          .map((b) => ({ en: String(b.en), zh: String(b.zh) }))
      : [],
  };
}

export function mapCuratedDailyItem(
  item: CuratedBriefDraft['daily_items'][number],
  candidate: CurateCandidateInput,
  articleSlug?: string,
  meta?: { isNew?: boolean; roundLabel?: string; addedAt?: string }
): DailyBriefItem {
  return {
    id: `ai-${Date.now()}-${item.source_index}`,
    title: item.title,
    one_liner: item.one_liner,
    key_metrics: item.key_metrics,
    useful_for: item.useful_for,
    category: item.category,
    source_name: candidate.source_name,
    source_url: candidate.url,
    article_slug: articleSlug,
    is_new: meta?.isNew ?? true,
    round_label: meta?.roundLabel,
    added_at: meta?.addedAt,
  };
}
