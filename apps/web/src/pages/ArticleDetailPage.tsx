import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Headphones,
  Highlighter,
  Languages,
  Type,
} from 'lucide-react';
import type { Article } from '@diulire/shared';
import { apiFetch, formatCnDate, resolveAssetUrl } from '../lib/api';
import { useApp } from '../context/AppContext';
import { MarkdownRenderer } from '../components/MarkdownRenderer';

type PaperTheme = 'default' | 'warm' | 'sage' | 'night';

export function ArticleDetailPage() {
  const { slug } = useParams();
  const { user, openAuthModal, playPodcast, toast } = useApp();

  const [article, setArticle] = useState<Article | null>(null);
  const [related, setRelated] = useState<Article[]>([]);
  const [bookmarked, setBookmarked] = useState(false);
  const [loading, setLoading] = useState(true);

  const [bilingualMode, setBilingualMode] = useState<'none' | 'both' | 'en'>('none');
  const [paper, setPaper] = useState<PaperTheme>('default');
  const [fontSize, setFontSize] = useState(16);
  const [aaOpen, setAaOpen] = useState(false);

  // Highlight note drawer
  const [noteOpen, setNoteOpen] = useState(false);
  const [quoteText, setQuoteText] = useState('');
  const [noteText, setNoteText] = useState('');

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    apiFetch<{ article: Article; related: Article[]; bookmarked: boolean }>(`/articles/${slug}`)
      .then((res) => {
        setArticle(res.article);
        setRelated(res.related);
        setBookmarked(res.bookmarked);
        if (user) {
          apiFetch(`/shelf/history/${res.article.id}`, {
            method: 'PUT',
            body: JSON.stringify({ progress: 100 }),
          }).catch(() => {});
        }
      })
      .catch(() => setArticle(null))
      .finally(() => setLoading(false));
  }, [slug, user]);

  if (loading) {
    return <div className="dl-wrap" style={{ paddingTop: 64, color: 'var(--ink-3)' }}>正在加载解读正文...</div>;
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

  const fullMarkdown = `# ${article.title}\n\n> 来源：${article.source_name} · Diulire.AI\n> 摘要：${article.summary}\n\n${article.content_md}`;

  const copyMarkdown = async () => {
    await navigator.clipboard.writeText(fullMarkdown);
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
    toast(`已下载 ${article.slug}.md`);
  };

  const openHighlightNote = () => {
    if (!user) {
      openAuthModal('login');
      return;
    }
    const sel = window.getSelection()?.toString().trim() || '';
    setQuoteText(sel || article.summary);
    setNoteText('');
    setNoteOpen(true);
  };

  const saveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/shelf/notes', {
        method: 'POST',
        body: JSON.stringify({ article_id: article.id, quote_text: quoteText, note_text: noteText }),
      });
      setNoteOpen(false);
      toast('已保存划线笔记到书架');
    } catch (err) {
      toast((err as Error).message);
    }
  };

  const paperClass =
    paper === 'warm' ? 'paper-warm' : paper === 'sage' ? 'paper-sage' : paper === 'night' ? 'paper-night' : '';

  return (
    <div className={`dl-article-shell ${paperClass}`}>
      <div className="dl-wrap" style={{ paddingTop: 28 }}>
        <div style={{ maxWidth: 740, margin: '0 auto' }}>
          <Link to="/jiedu" className="dl-more" style={{ marginBottom: 20 }}>
            <ArrowLeft size={15} /> 返回 AI 解读
          </Link>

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

          {/* ACTION TOOLBAR */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 8,
              padding: '12px 0',
              borderTop: '1px solid var(--line)',
              borderBottom: '1px solid var(--line)',
              marginBottom: 26,
            }}
          >
            <button type="button" className={`dl-btn sm ${bookmarked ? 'rose' : 'sec'}`} onClick={toggleBookmark}>
              {bookmarked ? <BookmarkCheck size={14} /> : <Bookmark size={14} />}
              {bookmarked ? '已收藏' : '收藏到书架'}
            </button>
            <button type="button" className="dl-btn sec sm" onClick={openHighlightNote}>
              <Highlighter size={14} /> 划线记笔记
            </button>
            <button type="button" className="dl-btn sec sm" onClick={copyMarkdown}>
              <Copy size={14} /> 复制 Markdown
            </button>
            <button type="button" className="dl-btn sec sm" onClick={downloadMarkdown}>
              <Download size={14} /> 下载 .md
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
            {article.source_url && (
              <a
                href={article.source_url}
                target="_blank"
                rel="noreferrer"
                className="dl-btn sec sm"
                style={{ marginLeft: 'auto' }}
              >
                来源：{article.source_name} <ExternalLink size={12} />
              </a>
            )}
          </div>

          {/* COVER IMAGE */}
          {article.cover_image && (
            <div style={{ borderRadius: 18, overflow: 'hidden', border: '1px solid var(--line)', marginBottom: 28 }}>
              <img src={resolveAssetUrl(article.cover_image)} alt={article.title} style={{ width: '100%', maxHeight: 380, objectFit: 'cover' }} />
            </div>
          )}

          {/* SUMMARY CALLOUT */}
          <div
            style={{
              padding: '16px 20px',
              borderRadius: 14,
              background: 'var(--bg-2)',
              border: '1px solid var(--line)',
              marginBottom: 28,
            }}
          >
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--rose)', marginBottom: 6 }}>核心要点</div>
            <div style={{ fontSize: 15, lineHeight: 1.7 }}>{article.summary}</div>
          </div>

          {/* BILINGUAL COMPARISON SECTION (if available) */}
          {article.bilingual_blocks.length > 0 && (
            <div style={{ marginBottom: 28, padding: 18, borderRadius: 16, border: '1px solid var(--line)', background: 'var(--bg-2)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 14 }}>
                  <Languages size={16} color="var(--rose)" /> 原文中英对照（核对关键原话）
                </span>
                <div className="dl-seg">
                  <button type="button" className={bilingualMode === 'none' ? 'active' : ''} onClick={() => setBilingualMode('none')}>
                    收起对照
                  </button>
                  <button type="button" className={bilingualMode === 'both' ? 'active' : ''} onClick={() => setBilingualMode('both')}>
                    中英对照
                  </button>
                  <button type="button" className={bilingualMode === 'en' ? 'active' : ''} onClick={() => setBilingualMode('en')}>
                    只看英文原话
                  </button>
                </div>
              </div>

              {bilingualMode !== 'none' && (
                <div style={{ display: 'grid', gap: 14, marginTop: 16 }}>
                  {article.bilingual_blocks.map((b, idx) => (
                    <div key={idx} style={{ padding: 14, borderRadius: 12, background: 'var(--raise)', border: '1px solid var(--line)' }}>
                      <p style={{ margin: 0, fontSize: 14, lineHeight: 1.7, color: 'var(--ink-2)', fontStyle: 'italic' }}>{b.en}</p>
                      {bilingualMode === 'both' && (
                        <p style={{ margin: '10px 0 0', paddingTop: 10, borderTop: '1px dashed var(--line-2)', fontSize: 14.5, lineHeight: 1.7 }}>
                          {b.zh}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* MAIN MARKDOWN BODY */}
          <article className="dl-prose" style={{ '--prose-size': `${fontSize}px` } as React.CSSProperties}>
            <MarkdownRenderer content={article.content_md} />
          </article>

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

          {/* RELATED */}
          {related.length > 0 && (
            <section style={{ marginTop: 48 }}>
              <h3 style={{ margin: '0 0 14px', fontSize: 18 }}>同栏目继续读</h3>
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

      {/* FLOATING Aa READING SETTINGS */}
      <div style={{ position: 'fixed', right: 22, bottom: 82, zIndex: 70 }}>
        {aaOpen && (
          <div
            className="dl-card"
            style={{
              padding: 16,
              marginBottom: 10,
              width: 240,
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
                  onClick={() => setPaper(id)}
                  style={{
                    padding: '8px 4px',
                    borderRadius: 9,
                    background: bg,
                    color: fg,
                    fontSize: 12,
                    fontWeight: 600,
                    border: paper === id ? '2px solid var(--rose)' : '1px solid var(--line-2)',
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
                  className={fontSize === sz ? 'active' : ''}
                  onClick={() => setFontSize(sz)}
                >
                  {sz === 15 ? '紧凑' : sz === 16 ? '标准' : '大字'}
                </button>
              ))}
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={() => setAaOpen((v) => !v)}
          style={{
            width: 46,
            height: 46,
            borderRadius: 999,
            background: 'var(--raise)',
            color: 'var(--ink)',
            border: '1px solid var(--line-2)',
            boxShadow: 'var(--sh-2)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: 700,
          }}
          title="文章阅读底色与字号设置"
          aria-label="阅读设置"
        >
          <Type size={18} />
        </button>
      </div>

      {/* HIGHLIGHT NOTE MODAL */}
      {noteOpen && (
        <div className="dl-backdrop" onClick={() => setNoteOpen(false)}>
          <div className="dl-modal" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 12px', fontSize: 18 }}>添加划线笔记到书架</h3>
            <form onSubmit={saveNote} style={{ display: 'grid', gap: 12 }}>
              <label className="dl-field">
                摘录原句（可先在文中选中文字再点击划线）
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
                  保存到书架
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
