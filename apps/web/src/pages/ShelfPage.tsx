import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookMarked, Download, Highlighter, History, Trash2 } from 'lucide-react';
import type { BookmarkEntry, NoteEntry, ReadingHistoryEntry } from '@diulire/shared';
import { apiFetch, formatShortDate } from '../lib/api';
import { useApp } from '../context/AppContext';

export function ShelfPage() {
  const { user, openAuthModal, toast } = useApp();
  const [tab, setTab] = useState<'bookmarks' | 'history' | 'notes'>('bookmarks');
  const [bookmarks, setBookmarks] = useState<BookmarkEntry[]>([]);
  const [history, setHistory] = useState<ReadingHistoryEntry[]>([]);
  const [notes, setNotes] = useState<NoteEntry[]>([]);
  const [loading, setLoading] = useState(false);

  const load = () => {
    if (!user) return;
    setLoading(true);
    apiFetch<{ bookmarks: BookmarkEntry[]; history: ReadingHistoryEntry[]; notes: NoteEntry[] }>('/shelf')
      .then((res) => {
        setBookmarks(res.bookmarks);
        setHistory(res.history);
        setNotes(res.notes);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const removeBookmark = async (articleId: number) => {
    await apiFetch(`/shelf/bookmarks/${articleId}`, { method: 'DELETE' });
    setBookmarks((prev) => prev.filter((b) => b.article_id !== articleId));
    toast('已移除收藏');
  };

  const removeNote = async (id: number) => {
    await apiFetch(`/shelf/notes/${id}`, { method: 'DELETE' });
    setNotes((prev) => prev.filter((n) => n.id !== id));
    toast('已删除笔记');
  };

  const exportNotesMarkdown = () => {
    if (notes.length === 0) {
      toast('还没有划线笔记可导出');
      return;
    }
    const md = [
      '# Diulire.AI 我的划线笔记',
      '',
      ...notes.map(
        (n) =>
          `## ${n.article_title || '文章摘录'}\n\n> ${n.quote_text}\n\n${n.note_text ? `**笔记**：${n.note_text}\n` : ''}\n---`
      ),
    ].join('\n');
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'diulire-notes.md';
    a.click();
    URL.revokeObjectURL(url);
    toast('已导出 diulire-notes.md');
  };

  return (
    <div className="dl-wrap" style={{ paddingBottom: 48 }}>
      <header className="dl-page-head">
        <div className="dl-kick">
          <BookMarked size={14} /> 我的书架
        </div>
        <h1 className="dl-h1">收藏、已读与划线笔记</h1>
        <p className="dl-lede">手机和电脑跨设备同步，随时一键导出 Markdown 放进你的个人知识库。</p>
      </header>

      {!user ? (
        <div className="dl-card" style={{ padding: 36, marginTop: 20, textAlign: 'center' }}>
          <h2 style={{ margin: '0 0 8px' }}>登录后即可同步你的个人书架</h2>
          <p style={{ color: 'var(--ink-2)', margin: '0 0 20px' }}>
            免费账号即可永久保存文章收藏、阅读进度与划线摘录。
          </p>
          <button type="button" className="dl-btn rose" onClick={() => openAuthModal('login')}>
            登录 / 免费注册
          </button>
        </div>
      ) : (
        <div style={{ marginTop: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
            <div className="dl-seg">
              <button type="button" className={tab === 'bookmarks' ? 'active' : ''} onClick={() => setTab('bookmarks')}>
                <BookMarked size={13} style={{ marginRight: 5, verticalAlign: -2 }} />
                收藏 ({bookmarks.length})
              </button>
              <button type="button" className={tab === 'history' ? 'active' : ''} onClick={() => setTab('history')}>
                <History size={13} style={{ marginRight: 5, verticalAlign: -2 }} />
                已读 ({history.length})
              </button>
              <button type="button" className={tab === 'notes' ? 'active' : ''} onClick={() => setTab('notes')}>
                <Highlighter size={13} style={{ marginRight: 5, verticalAlign: -2 }} />
                划线笔记 ({notes.length})
              </button>
            </div>

            {tab === 'notes' && (
              <button type="button" className="dl-btn sec sm" onClick={exportNotesMarkdown}>
                <Download size={14} /> 导出全部笔记 (.md)
              </button>
            )}
          </div>

          {loading ? (
            <div style={{ color: 'var(--ink-3)' }}>同步书架中...</div>
          ) : tab === 'bookmarks' ? (
            bookmarks.length === 0 ? (
              <div className="dl-card" style={{ padding: 32, color: 'var(--ink-3)' }}>
                还没有收藏文章，去 <Link to="/jiedu" style={{ color: 'var(--rose)' }}>AI 解读</Link> 挑几篇吧。
              </div>
            ) : (
              <div style={{ display: 'grid', gap: 10 }}>
                {bookmarks.map((b) => (
                  <div key={b.id} className="dl-article-row">
                    <Link to={`/article/${b.article.slug}`} style={{ flex: 1 }}>
                      <div style={{ display: 'flex', gap: 8, marginBottom: 4 }}>
                        <span className="dl-tag">{b.article.category}</span>
                        <span style={{ fontSize: 12, color: 'var(--ink-3)' }}>{formatShortDate(b.created_at)} 收藏</span>
                      </div>
                      <div style={{ fontWeight: 700, fontSize: 15.5 }}>{b.article.title}</div>
                      <div style={{ fontSize: 13, color: 'var(--ink-2)', marginTop: 4 }}>{b.article.summary}</div>
                    </Link>
                    <button type="button" className="dl-icon-btn" onClick={() => removeBookmark(b.article_id)} title="取消收藏">
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )
          ) : tab === 'history' ? (
            history.length === 0 ? (
              <div className="dl-card" style={{ padding: 32, color: 'var(--ink-3)' }}>暂无阅读记录。</div>
            ) : (
              <div style={{ display: 'grid', gap: 10 }}>
                {history.map((h) => (
                  <Link key={h.id} to={`/article/${h.article.slug}`} className="dl-article-row">
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 700, fontSize: 15.5 }}>{h.article.title}</div>
                      <div style={{ fontSize: 12.5, color: 'var(--ink-3)', marginTop: 4 }}>
                        {h.article.category} · 已读 {h.progress}% · {formatShortDate(h.updated_at)}
                      </div>
                    </div>
                    <span className="dl-tag ok">已读</span>
                  </Link>
                ))}
              </div>
            )
          ) : notes.length === 0 ? (
            <div className="dl-card" style={{ padding: 32, color: 'var(--ink-3)' }}>
              还没有划线笔记。在任意文章页点击「划线记笔记」即可保存到这里。
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 14 }}>
              {notes.map((n) => (
                <div key={n.id} className="dl-card" style={{ padding: 20 }}>
                  <blockquote
                    style={{
                      margin: '0 0 10px',
                      padding: '10px 14px',
                      borderLeft: '3px solid var(--rose)',
                      background: 'var(--bg-2)',
                      borderRadius: '0 10px 10px 0',
                      fontSize: 14.5,
                    }}
                  >
                    “{n.quote_text}”
                  </blockquote>
                  {n.note_text && <p style={{ margin: '0 0 10px', fontSize: 14, color: 'var(--ink)' }}>{n.note_text}</p>}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5, color: 'var(--ink-3)' }}>
                    <Link to={`/article/${n.article_slug}`} style={{ color: 'var(--rose)', fontWeight: 600 }}>
                      划自《{n.article_title}》
                    </Link>
                    <button type="button" className="dl-icon-btn" onClick={() => removeNote(n.id)} title="删除笔记">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
