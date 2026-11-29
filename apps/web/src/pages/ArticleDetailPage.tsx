import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  ChevronDown,
  Copy,
  Download,
  ExternalLink,
  Headphones,
  Highlighter,
  Languages,
  Link2,
  List,
  Maximize2,
  Minimize2,
  Share2,
  Sparkles,
  ThumbsUp,
  Type,
} from 'lucide-react';
import type { Article } from '@diulire/shared';
import { apiFetch, formatCnDate, resolveAssetUrl } from '../lib/api';
import { useApp } from '../context/AppContext';
import { extractToc, MarkdownRenderer } from '../components/MarkdownRenderer';

type PaperTheme = 'default' | 'warm' | 'sage' | 'night';

interface ReaderPrefs {
  paper: PaperTheme;
  fontSize: number;
  lineHeight: number;
  maxWidth: number;
  autoNight: boolean;
}

const READER_PREFS_KEY = 'diulire-reader-prefs';
const DEFAULT_PREFS: ReaderPrefs = {
  paper: 'default',
  fontSize: 16,
  lineHeight: 1.85,
  maxWidth: 740,
  autoNight: false,
};

function loadReaderPrefs(): ReaderPrefs {
  try {
    const raw = localStorage.getItem(READER_PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function ArticleDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { user, openAuthModal, playPodcast, toast } = useApp();

  const [article, setArticle] = useState<Article | null>(null);
  const [related, setRelated] = useState<Article[]>([]);
  const [bookmarked, setBookmarked] = useState(false);
  const [notes, setNotes] = useState<Array<{ id: number; quote_text: string; note_text: string }>>([]);
  const [likesCount, setLikesCount] = useState(0);
  const [liked, setLiked] = useState(false);
  const [loading, setLoading] = useState(true);

  // 模式切换：解读 vs 原文对照
  const [readTab, setReadTab] = useState<'article' | 'source'>('article');
  const [bilingualMode, setBilingualMode] = useState<'both' | 'en' | 'zh'>('both');

  // 阅读器排版设置（持久化 localStorage）
  const [prefs, setPrefs] = useState<ReaderPrefs>(() => loadReaderPrefs());
  const [aaOpen, setAaOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [tocOpen, setTocOpen] = useState(false);
  const [focusMode, setFocusMode] = useState(false);

  // 吸顶进度条与章节定位
  const [readProgress, setReadProgress] = useState(0);
  const [activeHeadingIdx, setActiveHeadingIdx] = useState(0);
  const [showStickyBar, setShowStickyBar] = useState(false);
  const maxReportedProgressRef = useRef(0);
  const articleBodyRef = useRef<HTMLDivElement | null>(null);

  // 选中文本快捷划线浮条 & 笔记弹窗
  const [selectionBubble, setSelectionBubble] = useState<{ text: string; x: number; y: number } | null>(null);
  const [noteOpen, setNoteOpen] = useState(false);
  const [quoteText, setQuoteText] = useState('');
  const [noteText, setNoteText] = useState('');

  // 保存阅读器偏好
  useEffect(() => {
    try {
      localStorage.setItem(READER_PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // ignore
    }
  }, [prefs]);

  // 专注模式 Esc 退出
  useEffect(() => {
    if (!focusMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFocusMode(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [focusMode]);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    setReadTab('article');
    setLiked(false);
    maxReportedProgressRef.current = 0;

    apiFetch<{
      article: Article;
      related: Article[];
      bookmarked: boolean;
      notes?: Array<{ id: number; quote_text: string; note_text: string }>;
    }>(`/articles/${slug}`)
      .then((res) => {
        setArticle(res.article);
        setRelated(res.related);
        setBookmarked(res.bookmarked);
        setNotes(res.notes || []);
        setLikesCount(res.article.likes_count || 0);
        document.title = `${res.article.title} · Diulire.AI`;
        const metaDesc = document.querySelector('meta[name="description"]');
        if (metaDesc) metaDesc.setAttribute('content', res.article.summary || res.article.title);
      })
      .catch(() => setArticle(null))
      .finally(() => setLoading(false));
  }, [slug, user?.id]);

  const toc = useMemo(() => (article ? extractToc(article.content_md) : []), [article]);
  const highlightQuotes = useMemo(() => notes.map((n) => n.quote_text).filter(Boolean), [notes]);

  // 滚动进度监听 + 真实阅读进度节流上报
  useEffect(() => {
    if (!article) return;
    let reportTimer: number | null = null;

    const onScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const pct = docHeight > 0 ? Math.min(100, Math.max(0, Math.round((scrollTop / docHeight) * 100))) : 0;
      setReadProgress(pct);
      setShowStickyBar(scrollTop > 260);

      if (toc.length > 0) {
        let currentIdx = 0;
        for (let i = 0; i < toc.length; i++) {
          const el = document.getElementById(toc[i].id);
          if (el && el.getBoundingClientRect().top <= 140) {
            currentIdx = i;
          }
        }
        setActiveHeadingIdx(currentIdx);
      }

      if (user && pct > maxReportedProgressRef.current && (pct - maxReportedProgressRef.current >= 15 || pct >= 95)) {
        maxReportedProgressRef.current = pct >= 95 ? 100 : pct;
        if (reportTimer) window.clearTimeout(reportTimer);
        reportTimer = window.setTimeout(() => {
          apiFetch(`/shelf/history/${article.id}`, {
            method: 'PUT',
            body: JSON.stringify({ progress: maxReportedProgressRef.current }),
          }).catch(() => {});
        }, 500);
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (reportTimer) window.clearTimeout(reportTimer);
    };
  }, [article, toc, user]);

  // 选中文本弹出快捷划线浮条
  useEffect(() => {
    const onMouseUp = () => {
      const sel = window.getSelection();
      const text = sel?.toString().trim() || '';
      if (text.length < 4 || text.length > 260 || !articleBodyRef.current || !sel?.anchorNode) {
        setSelectionBubble(null);
        return;
      }
      if (!articleBodyRef.current.contains(sel.anchorNode)) {
        setSelectionBubble(null);
        return;
      }
      const rect = sel.getRangeAt(0).getBoundingClientRect();
      setSelectionBubble({
        text,
        x: Math.min(window.innerWidth - 110, Math.max(80, rect.left + rect.width / 2)),
        y: Math.max(60, rect.top - 44),
      });
    };
    document.addEventListener('mouseup', onMouseUp);
    return () => document.removeEventListener('mouseup', onMouseUp);
  }, []);

  if (loading) {
    return (
      <div className="dl-wrap" style={{ paddingTop: 64, color: 'var(--ink-3)' }}>
        正在加载解读正文...
      </div>
    );
  }

  if (!article) {
    return (
      <div className="dl-wrap" style={{ paddingTop: 64 }}>
        <h2>未找到这篇解读</h2>
        <Link to="/jiedu" className="dl-btn sec">
          返回全部解读
        </Link>
      </div>
    );
  }

  const toggleBookmark = async () => {
    if (!user) {
      openAuthModal('login');
      return;
    }
    try {
      if (bookmarked) {
        await apiFetch(`/shelf/bookmarks/${article.id}`, { method: 'DELETE' });
        setBookmarked(false);
        toast('已从书架取消收藏');
      } else {
        await apiFetch('/shelf/bookmarks', { method: 'POST', body: JSON.stringify({ article_id: article.id }) });
        setBookmarked(true);
        toast('已收藏到个人书架');
      }
    } catch (e) {
      toast((e as Error).message);
    }
  };

  const handleLike = async () => {
    if (liked) return;
    try {
      const res = await apiFetch<{ likes_count: number }>(`/articles/${article.slug}/like`, { method: 'POST' });
      setLikesCount(res.likes_count);
      setLiked(true);
      toast('感谢反馈！已记下「这篇讲明白了」');
    } catch (e) {
      toast((e as Error).message);
    }
  };

  const fullMarkdown = `# ${article.title}\n\n> 来源：${article.source_name} · Diulire.AI\n> 摘要：${article.summary}\n\n${article.content_md}`;

  const copyLink = async () => {
    const url = `${window.location.origin}${window.location.pathname}#/article/${article.slug}`;
    await navigator.clipboard.writeText(url);
    setShareOpen(false);
    toast('已复制文章链接');
  };

  const copyMarkdown = async () => {
    await navigator.clipboard.writeText(fullMarkdown);
    setShareOpen(false);
    toast('已复制全文 Markdown，可直接粘贴进笔记或 AI');
  };

  const downloadMarkdown = () => {
    const blob = new Blob([fullMarkdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${article.slug}.md`;
    a.click();
    URL.revokeObjectURL(url);
    setShareOpen(false);
    toast(`已下载 ${article.slug}.md`);
  };

  const openHighlightNote = (presetQuote?: string) => {
    if (!user) {
      openAuthModal('login');
      return;
    }
    const sel = presetQuote || window.getSelection()?.toString().trim() || '';
    setQuoteText(sel || article.summary);
    setNoteText('');
    setSelectionBubble(null);
    setNoteOpen(true);
  };

  const saveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await apiFetch<{ id: number; quote_text: string; note_text: string }>('/shelf/notes', {
        method: 'POST',
        body: JSON.stringify({ article_id: article.id, quote_text: quoteText, note_text: noteText }),
      });
      setNotes((prev) => [created, ...prev]);
      setNoteOpen(false);
      toast('已高亮并保存划线笔记到书架');
    } catch (err) {
      toast((err as Error).message);
    }
  };

  const askAboutArticle = () => {
    const q = `关于《${article.title}》，有哪些最值得我先上手的实操要点和潜在风险？`;
    navigate(`/ask?q=${encodeURIComponent(q)}`);
  };

  const scrollToHeading = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // 19:00–07:00 自动夜读
  const currentHour = new Date().getHours();
  const effectivePaper: PaperTheme =
    prefs.autoNight && (currentHour >= 19 || currentHour < 7) ? 'night' : prefs.paper;

  const paperClass =
    effectivePaper === 'warm'
      ? 'paper-warm'
      : effectivePaper === 'sage'
        ? 'paper-sage'
        : effectivePaper === 'night'
          ? 'paper-night'
          : '';

  const takeaways = article.key_takeaways && article.key_takeaways.length > 0 ? article.key_takeaways : [];
  const references = article.references && article.references.length > 0 ? article.references : [];

  return (
    <div className={`dl-article-shell ${paperClass} ${focusMode ? 'focus-mode' : ''}`}>
      {/* STICKY READING PROGRESS BAR + CHAPTER INDICATOR */}
      <div className={`dl-sticky-progress ${showStickyBar ? 'visible' : ''}`}>
        <div className="dl-progress-track">
          <div className="dl-progress-fill" style={{ width: `${readProgress}%` }} />
        </div>
        <div className="dl-sticky-inner">
          <span className="dl-sticky-title">{article.title}</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
            {toc.length > 0 && (
              <select
                className="dl-sticky-toc-select"
                aria-label="跳转章节"
                value={toc[activeHeadingIdx]?.id || toc[0].id}
                onChange={(e) => scrollToHeading(e.target.value)}
              >
                {toc.map((h, i) => (
                  <option key={h.id} value={h.id}>
                    {String(i + 1).padStart(2, '0')} / {String(toc.length).padStart(2, '0')} · {h.text}
                  </option>
                ))}
              </select>
            )}
            <span style={{ fontSize: 12, fontFamily: 'var(--font-mono)', color: 'var(--ink-3)' }}>
              {readProgress}%
            </span>
          </div>
        </div>
      </div>

      <div className="dl-wrap" style={{ paddingTop: 28 }}>
        <div style={{ maxWidth: prefs.maxWidth, margin: '0 auto', transition: 'max-width 0.2s ease' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
            <Link to="/jiedu" className="dl-more">
              <ArrowLeft size={15} /> 返回 AI 解读
            </Link>
            {focusMode && (
              <button type="button" className="dl-btn sec sm" onClick={() => setFocusMode(false)}>
                <Minimize2 size={13} /> 退出专注阅读 (Esc)
              </button>
            )}
          </div>

          {/* META */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginBottom: 14 }}>
            <span className="dl-tag rose">{article.category}</span>
            {article.is_verified && (
              <span className="dl-tag ok">
                <CheckCircle2 size={12} /> 已核对 № {article.issue_no}
              </span>
            )}
            <span style={{ fontSize: 13, color: 'var(--article-ink-2, var(--ink-3))' }}>
              {formatCnDate(article.published_at)} · 约 {article.read_minutes} 分钟 · {article.views_count} 次阅读
            </span>
          </div>

          <h1 style={{ fontSize: 'clamp(26px, 3.6vw, 38px)', lineHeight: 1.22, letterSpacing: '-0.025em', margin: '0 0 12px' }}>
            {article.title}
          </h1>
          {article.subtitle && (
            <p style={{ fontSize: 17, color: 'var(--article-ink-2, var(--ink-2))', margin: '0 0 22px', lineHeight: 1.6 }}>
              {article.subtitle}
            </p>
          )}

          {/* MODE TABS (解读 | 原文) + ACTION TOOLBAR */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: 8,
              padding: '12px 0',
              borderTop: '1px solid var(--line)',
              borderBottom: '1px solid var(--line)',
              marginBottom: 26,
            }}
          >
            {article.bilingual_blocks.length > 0 && (
              <div className="dl-seg">
                <button
                  type="button"
                  className={readTab === 'article' ? 'active' : ''}
                  onClick={() => setReadTab('article')}
                >
                  解读 · {article.read_minutes} 分钟
                </button>
                <button
                  type="button"
                  className={readTab === 'source' ? 'active' : ''}
                  onClick={() => setReadTab('source')}
                >
                  <Languages size={13} style={{ marginRight: 4, verticalAlign: '-2px' }} />
                  原文对照 ({article.bilingual_blocks.length})
                </button>
              </div>
            )}

            <button type="button" className={`dl-btn sm ${bookmarked ? 'rose' : 'sec'}`} onClick={toggleBookmark}>
              {bookmarked ? <BookmarkCheck size={14} /> : <Bookmark size={14} />}
              {bookmarked ? '已收藏' : '收藏'}
            </button>

            <button type="button" className="dl-btn sec sm" onClick={() => openHighlightNote()}>
              <Highlighter size={14} /> 划线 ({notes.length})
            </button>

            {article.has_podcast && (
              <button
                type="button"
                className="dl-btn sm"
                onClick={() =>
                  playPodcast({
                    id: article.id + 1000,
                    episode_no: article.issue_no,
                    title: article.title,
                    description: article.summary,
                    duration: article.podcast_duration || '18:00',
                    article_slug: article.slug,
                    audio_url: article.podcast_audio_url,
                    is_member_only: false,
                    published_at: article.published_at,
                  })
                }
              >
                <Headphones size={14} /> 听播客 {article.podcast_duration}
              </button>
            )}

            <div style={{ position: 'relative', marginLeft: 'auto' }}>
              <button type="button" className="dl-btn sec sm" onClick={() => setShareOpen((v) => !v)}>
                <Share2 size={14} /> 分享 / 导出
              </button>
              {shareOpen && (
                <div className="dl-share-menu">
                  <button type="button" onClick={copyLink}>
                    <Link2 size={14} /> 复制文章链接
                  </button>
                  <button type="button" onClick={copyMarkdown}>
                    <Copy size={14} /> 复制全文 Markdown
                  </button>
                  <button type="button" onClick={downloadMarkdown}>
                    <Download size={14} /> 下载 .md 文件
                  </button>
                </div>
              )}
            </div>
          </div>

          {readTab === 'source' ? (
            /* 原文对照视图 */
            <div style={{ marginBottom: 32 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
                <div style={{ fontSize: 13.5, color: 'var(--ink-2)' }}>
                  原文版权归 <strong>{article.source_name}</strong> 所有，此处摘录关键原话供核对对照。
                  {article.source_url && (
                    <>
                      {' '}
                      <a href={article.source_url} target="_blank" rel="noreferrer" className="dl-link-inline">
                        看原网页 ↗
                      </a>
                    </>
                  )}
                </div>
                <div className="dl-seg">
                  <button type="button" className={bilingualMode === 'both' ? 'active' : ''} onClick={() => setBilingualMode('both')}>
                    中英对照
                  </button>
                  <button type="button" className={bilingualMode === 'en' ? 'active' : ''} onClick={() => setBilingualMode('en')}>
                    只看英文
                  </button>
                  <button type="button" className={bilingualMode === 'zh' ? 'active' : ''} onClick={() => setBilingualMode('zh')}>
                    只看中文
                  </button>
                </div>
              </div>

              <div style={{ display: 'grid', gap: 14 }}>
                {article.bilingual_blocks.map((b, idx) => (
                  <div key={idx} className="dl-card" style={{ padding: 18 }}>
                    {bilingualMode !== 'zh' && (
                      <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.75, color: 'var(--ink-2)', fontStyle: 'italic' }}>
                        {b.en}
                      </p>
                    )}
                    {bilingualMode !== 'en' && (
                      <p
                        style={{
                          margin: bilingualMode === 'both' ? '12px 0 0' : 0,
                          paddingTop: bilingualMode === 'both' ? 12 : 0,
                          borderTop: bilingualMode === 'both' ? '1px dashed var(--line-2)' : 'none',
                          fontSize: 15,
                          lineHeight: 1.75,
                        }}
                      >
                        {b.zh}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <>
              {/* COVER IMAGE */}
              {article.cover_image && (
                <div style={{ borderRadius: 18, overflow: 'hidden', border: '1px solid var(--line)', marginBottom: 24 }}>
                  <img
                    src={resolveAssetUrl(article.cover_image)}
                    alt={article.title}
                    style={{ width: '100%', maxHeight: 380, objectFit: 'cover' }}
                  />
                </div>
              )}

              {/* 一分钟速览（结构化 3 条，无则回退摘要） */}
              <div className="dl-takeaways-box">
                <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--rose)', marginBottom: 8 }}>
                  一分钟速览
                </div>
                {takeaways.length > 0 ? (
                  <ul className="dl-takeaways-list">
                    {takeaways.map((point, idx) => (
                      <li key={idx}>{point}</li>
                    ))}
                  </ul>
                ) : (
                  <div style={{ fontSize: 15, lineHeight: 1.7 }}>{article.summary}</div>
                )}
              </div>

              {/* 可折叠目录 (TOC) */}
              {toc.length > 0 && (
                <div className="dl-toc-box">
                  <button
                    type="button"
                    className="dl-toc-trigger"
                    onClick={() => setTocOpen((v) => !v)}
                    aria-expanded={tocOpen}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 13.5 }}>
                      <List size={15} color="var(--rose)" /> 目录 · {toc.length} 节
                    </span>
                    <ChevronDown
                      size={15}
                      style={{ transform: tocOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }}
                    />
                  </button>
                  {tocOpen && (
                    <ol className="dl-toc-list">
                      {toc.map((h, i) => (
                        <li key={h.id} className={h.level === 3 ? 'sub' : ''}>
                          <button type="button" onClick={() => scrollToHeading(h.id)}>
                            <span className="dl-toc-no">{String(i + 1).padStart(2, '0')}</span>
                            <span>{h.text}</span>
                          </button>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              )}

              {/* MAIN MARKDOWN BODY WITH PERSISTENT HIGHLIGHTS */}
              <article
                ref={articleBodyRef}
                className="dl-prose"
                style={
                  {
                    '--prose-size': `${prefs.fontSize}px`,
                    lineHeight: prefs.lineHeight,
                  } as React.CSSProperties
                }
              >
                <MarkdownRenderer content={article.content_md} highlights={highlightQuotes} />
              </article>
            </>
          )}

          {/* TAGS */}
          {article.tags.length > 0 && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 32, paddingTop: 20, borderTop: '1px solid var(--line)' }}>
              {article.tags.map((t) => (
                <span key={t} className="dl-tag">
                  #{t}
                </span>
              ))}
            </div>
          )}

          {/* 透明化三块：来源 / 延伸 / 本站说明 */}
          <section className="dl-source-transparency">
            <div>
              <strong>来源</strong>
              <p>
                主材料：{article.source_name || '编辑部一手整理'}
                {article.source_url && (
                  <>
                    {' · '}
                    <a href={article.source_url} target="_blank" rel="noreferrer" className="dl-link-inline">
                      查看主材料 <ExternalLink size={12} style={{ verticalAlign: '-1px' }} />
                    </a>
                  </>
                )}
              </p>
            </div>
            {references.length > 0 && (
              <div>
                <strong>延伸参考 ({references.length})</strong>
                <ul>
                  {references.map((ref, idx) => (
                    <li key={idx}>
                      <a href={ref.url} target="_blank" rel="noreferrer" className="dl-link-inline">
                        {ref.title}
                        {ref.source_name ? ` · ${ref.source_name}` : ''} ↗
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div>
              <strong>本站说明</strong>
              <p>
                {article.is_verified
                  ? '本文已由 Diulire 编辑部人工核对核心数据与一手出处。'
                  : '本文由 AI 辅助初稿生成，尚未完成人工二次核对，关键数据建议点开上方主材料确认。'}
              </p>
            </div>
          </section>

          {/* 文末互动栏：讲明白了 + 针对本篇提问 + 分享 */}
          <div className="dl-article-feedback">
            <button
              type="button"
              className={`dl-btn sm ${liked ? 'rose' : 'sec'}`}
              onClick={handleLike}
              disabled={liked}
            >
              <ThumbsUp size={14} /> {liked ? '已反馈：讲明白了' : '这篇讲明白了'}
              {likesCount > 0 && <span style={{ fontFamily: 'var(--font-mono)' }}>({likesCount})</span>}
            </button>
            <button type="button" className="dl-btn sec sm" onClick={askAboutArticle}>
              <Sparkles size={14} /> 针对这篇问 Diulire
            </button>
            <button type="button" className="dl-btn sec sm" onClick={copyLink}>
              <Link2 size={14} /> 复制链接
            </button>
          </div>

          {/* RELATED */}
          {related.length > 0 && (
            <section style={{ marginTop: 40 }}>
              <h3 style={{ margin: '0 0 14px', fontSize: 18 }}>接着读 · 同栏目</h3>
              <div style={{ display: 'grid', gap: 10 }}>
                {related.map((r) => (
                  <Link key={r.id} to={`/article/${r.slug}`} className="dl-article-row">
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 15 }}>{r.title}</div>
                      <div style={{ fontSize: 13, color: 'var(--ink-2)', marginTop: 4 }}>{r.summary}</div>
                    </div>
                    <span style={{ fontSize: 12, color: 'var(--ink-3)', flexShrink: 0 }}>{r.read_minutes} 分钟</span>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

      {/* 选中文本快捷划线浮条 */}
      {selectionBubble && (
        <div
          className="dl-selection-bubble"
          style={{ left: selectionBubble.x, top: selectionBubble.y }}
        >
          <button type="button" onClick={() => openHighlightNote(selectionBubble.text)}>
            <Highlighter size={13} /> 划线记笔记
          </button>
        </div>
      )}

      {/* FLOATING READING TOOLS (Aa + 问本篇) */}
      <div style={{ position: 'fixed', right: 22, bottom: 82, zIndex: 70, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 10 }}>
        {aaOpen && (
          <div
            className="dl-card"
            style={{
              padding: 16,
              width: 268,
              boxShadow: 'var(--sh-3)',
              display: 'grid',
              gap: 12,
            }}
          >
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink-3)' }}>阅读底色</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
              {(
                [
                  ['default', '默认', '#ffffff', '#111'],
                  ['warm', '暖纸', '#f4f1ea', '#1c1917'],
                  ['sage', '护眼', '#ebf2ea', '#16241a'],
                  ['night', '夜间', '#151518', '#eee'],
                ] as const
              ).map(([id, label, bg, fg]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPrefs((p) => ({ ...p, paper: id }))}
                  style={{
                    padding: '8px 4px',
                    borderRadius: 9,
                    background: bg,
                    color: fg,
                    fontSize: 12,
                    fontWeight: 600,
                    border: prefs.paper === id ? '2px solid var(--rose)' : '1px solid var(--line-2)',
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink-3)' }}>字号大小</div>
            <div className="dl-seg" style={{ width: '100%' }}>
              {[15, 16, 18].map((sz) => (
                <button
                  key={sz}
                  type="button"
                  style={{ flex: 1 }}
                  className={prefs.fontSize === sz ? 'active' : ''}
                  onClick={() => setPrefs((p) => ({ ...p, fontSize: sz }))}
                >
                  {sz === 15 ? '紧凑' : sz === 16 ? '标准' : '大字'}
                </button>
              ))}
            </div>

            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink-3)' }}>正文栏宽</div>
            <div className="dl-seg" style={{ width: '100%' }}>
              {[
                [640, '窄'],
                [740, '标准'],
                [860, '宽'],
              ].map(([w, label]) => (
                <button
                  key={w}
                  type="button"
                  style={{ flex: 1 }}
                  className={prefs.maxWidth === w ? 'active' : ''}
                  onClick={() => setPrefs((p) => ({ ...p, maxWidth: Number(w) }))}
                >
                  {label}
                </button>
              ))}
            </div>

            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink-3)' }}>行距</div>
            <div className="dl-seg" style={{ width: '100%' }}>
              {[
                [1.65, '紧凑'],
                [1.85, '标准'],
                [2.05, '宽松'],
              ].map(([lh, label]) => (
                <button
                  key={lh}
                  type="button"
                  style={{ flex: 1 }}
                  className={prefs.lineHeight === lh ? 'active' : ''}
                  onClick={() => setPrefs((p) => ({ ...p, lineHeight: Number(lh) }))}
                >
                  {label}
                </button>
              ))}
            </div>

            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12.5, cursor: 'pointer' }}>
              <span>19:00–07:00 自动夜读</span>
              <input
                type="checkbox"
                checked={prefs.autoNight}
                onChange={(e) => setPrefs((p) => ({ ...p, autoNight: e.target.checked }))}
              />
            </label>

            <button
              type="button"
              className="dl-btn sec sm"
              style={{ width: '100%' }}
              onClick={() => {
                setFocusMode((v) => !v);
                setAaOpen(false);
              }}
            >
              {focusMode ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
              {focusMode ? '退出专注阅读' : '进入专注阅读'}
            </button>
          </div>
        )}

        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            onClick={askAboutArticle}
            className="dl-fab-pill"
            title="针对这篇解读向 Diulire 提问"
          >
            <Sparkles size={14} /> 问这篇
          </button>
          <button
            type="button"
            onClick={() => setAaOpen((v) => !v)}
            className="dl-fab-circle"
            title="文章阅读底色、字号与栏宽设置"
            aria-label="阅读设置"
          >
            <Type size={18} />
          </button>
        </div>
      </div>

      {/* HIGHLIGHT NOTE MODAL */}
      {noteOpen && (
        <div className="dl-backdrop" onClick={() => setNoteOpen(false)}>
          <div className="dl-modal" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 12px', fontSize: 18 }}>添加划线笔记到书架</h3>
            <form onSubmit={saveNote} style={{ display: 'grid', gap: 12 }}>
              <label className="dl-field">
                摘录原句（保存后将在正文中持久高亮）
                <textarea
                  className="dl-textarea"
                  rows={3}
                  value={quoteText}
                  onChange={(e) => setQuoteText(e.target.value)}
                  required
                />
              </label>
              <label className="dl-field">
                你的想法 / 批注
                <textarea
                  className="dl-textarea"
                  rows={3}
                  placeholder="记下灵感、待办或准备分享给团队的观点..."
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                />
              </label>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                <button type="button" className="dl-btn sec sm" onClick={() => setNoteOpen(false)}>
                  取消
                </button>
                <button type="submit" className="dl-btn rose sm">
                  高亮并保存
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
