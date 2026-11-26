import React, { useEffect, useState } from 'react';
import { Edit3, Plus, Search, Star, Trash2, X } from 'lucide-react';
import { ARTICLE_CATEGORIES, type Article, type ArticleCategory, type PublishStatus } from '@diulire/shared';
import { adminFetch } from '../lib/api';

interface ArticleForm {
  id?: number;
  slug: string;
  title: string;
  subtitle: string;
  summary: string;
  content_md: string;
  category: ArticleCategory;
  tagsText: string;
  source_name: string;
  source_url: string;
  cover_image: string;
  read_minutes: number;
  is_featured: boolean;
  is_verified: boolean;
  has_podcast: boolean;
  podcast_duration: string;
  status: PublishStatus;
}

const EMPTY_FORM: ArticleForm = {
  slug: '',
  title: '',
  subtitle: '',
  summary: '',
  content_md: '## 核心观点\n\n在这里撰写深度解读正文...',
  category: '产品发布',
  tagsText: 'AI, 新发布',
  source_name: 'Diulire 编辑部',
  source_url: 'https://diulire.ai',
  cover_image: '/images/hero-editorial.jpg',
  read_minutes: 8,
  is_featured: false,
  is_verified: true,
  has_podcast: false,
  podcast_duration: '',
  status: 'published',
};

export function ArticlesPage({ onToast }: { onToast: (m: string) => void }) {
  const [items, setItems] = useState<Article[]>([]);
  const [q, setQ] = useState('');
  const [catFilter, setCatFilter] = useState('全部');
  const [statusFilter, setStatusFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<ArticleForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const load = () => {
    const p = new URLSearchParams();
    if (q.trim()) p.set('q', q.trim());
    if (catFilter !== '全部') p.set('category', catFilter);
    if (statusFilter !== 'all') p.set('status', statusFilter);
    adminFetch<{ items: Article[] }>(`/admin/articles?${p.toString()}`)
      .then((res) => setItems(res.items))
      .catch(() => {});
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catFilter, statusFilter]);

  const openNew = () => {
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (a: Article) => {
    setForm({
      id: a.id,
      slug: a.slug,
      title: a.title,
      subtitle: a.subtitle,
      summary: a.summary,
      content_md: a.content_md,
      category: a.category,
      tagsText: a.tags.join(', '),
      source_name: a.source_name,
      source_url: a.source_url,
      cover_image: a.cover_image,
      read_minutes: a.read_minutes,
      is_featured: a.is_featured,
      is_verified: a.is_verified,
      has_podcast: a.has_podcast,
      podcast_duration: a.podcast_duration,
      status: a.status,
    });
    setModalOpen(true);
  };

  const saveArticle = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        tags: form.tagsText
          .split(/[,，]/)
          .map((s) => s.trim())
          .filter(Boolean),
      };
      if (form.id) {
        await adminFetch(`/admin/articles/${form.id}`, { method: 'PUT', body: JSON.stringify(payload) });
        onToast('解读文章已更新');
      } else {
        await adminFetch('/admin/articles', { method: 'POST', body: JSON.stringify(payload) });
        onToast('新解读已发布');
      }
      setModalOpen(false);
      load();
    } catch (err) {
      onToast((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const setFeatured = async (a: Article) => {
    await adminFetch(`/admin/articles/${a.id}`, { method: 'PUT', body: JSON.stringify({ is_featured: true }) });
    onToast(`已将《${a.title.slice(0, 16)}...》设为今日头条`);
    load();
  };

  const removeArticle = async (a: Article) => {
    if (!window.confirm(`确认删除《${a.title}》吗？`)) return;
    await adminFetch(`/admin/articles/${a.id}`, { method: 'DELETE' });
    onToast('文章已删除');
    load();
  };

  return (
    <div>
      <div className="adm-page-header">
        <div>
          <h1>AI 解读管理</h1>
          <div style={{ fontSize: 13, color: 'var(--ink-3)', marginTop: 2 }}>
            管理全站长文解读、设置今日头条精选、播客关联与发布状态
          </div>
        </div>
        <button type="button" className="adm-btn rose" onClick={openNew}>
          <Plus size={15} /> 新建 AI 解读
        </button>
      </div>

      {/* FILTERS */}
      <div className="adm-card" style={{ padding: 14, marginBottom: 16, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 240px' }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-3)' }} />
          <input
            className="adm-input"
            style={{ paddingLeft: 32 }}
            placeholder="搜索标题、slug 或摘要..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load()}
          />
        </div>
        <select className="adm-select" style={{ width: 150 }} value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
          <option value="全部">全部分类</option>
          {ARTICLE_CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <select className="adm-select" style={{ width: 130 }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">全部状态</option>
          <option value="published">已发布</option>
          <option value="draft">草稿</option>
        </select>
        <button type="button" className="adm-btn sec" onClick={load}>查询</button>
      </div>

      {/* TABLE */}
      <div className="adm-card adm-table-wrap">
        <table className="adm-table">
          <thead>
            <tr>
              <th>№</th>
              <th>标题 / Slug</th>
              <th>分类</th>
              <th>阅读 / 时长</th>
              <th>状态</th>
              <th style={{ textAlign: 'right' }}>操作</th>
            </tr>
          </thead>
          <tbody>
            {items.map((a) => (
              <tr key={a.id}>
                <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--ink-3)' }}>{a.issue_no}</td>
                <td style={{ maxWidth: 420 }}>
                  <div style={{ fontWeight: 600 }}>{a.title}</div>
                  <div style={{ fontSize: 12, color: 'var(--ink-3)', fontFamily: 'var(--font-mono)' }}>
                    /article/{a.slug}
                    {a.is_featured && <span className="adm-badge rose" style={{ marginLeft: 8 }}>今日头条</span>}
                  </div>
                </td>
                <td><span className="adm-badge">{a.category}</span></td>
                <td style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>
                  {a.views_count} 读 · {a.read_minutes}m
                </td>
                <td>
                  <span className={`adm-badge ${a.status === 'published' ? 'ok' : 'gold'}`}>
                    {a.status === 'published' ? '已发布' : '草稿'}
                  </span>
                </td>
                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                  <div style={{ display: 'inline-flex', gap: 6 }}>
                    {!a.is_featured && (
                      <button type="button" className="adm-btn sec sm" onClick={() => setFeatured(a)} title="设为今日头条">
                        <Star size={13} /> 头条
                      </button>
                    )}
                    <button type="button" className="adm-btn sec sm" onClick={() => openEdit(a)}>
                      <Edit3 size={13} /> 编辑
                    </button>
                    <button type="button" className="adm-btn danger sm" onClick={() => removeArticle(a)}>
                      <Trash2 size={13} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* EDITOR MODAL */}
      {modalOpen && (
        <div className="adm-modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="adm-modal" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h2 style={{ margin: 0, fontSize: 19 }}>{form.id ? '编辑 AI 解读' : '新建 AI 解读'}</h2>
              <button type="button" onClick={() => setModalOpen(false)}><X size={18} /></button>
            </div>

            <form onSubmit={saveArticle} style={{ display: 'grid', gap: 13 }}>
              <label className="adm-field">
                标题
                <input className="adm-input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
              </label>

              <div className="adm-grid-2">
                <label className="adm-field">
                  URL Slug（英文短横线，留空自动生成）
                  <input className="adm-input" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} placeholder="claude-ship-guide" />
                </label>
                <label className="adm-field">
                  副标题
                  <input className="adm-input" value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} />
                </label>
              </div>

              <div className="adm-grid-2">
                <label className="adm-field">
                  分类
                  <select className="adm-select" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as ArticleCategory })}>
                    {ARTICLE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </label>
                <label className="adm-field">
                  发布状态
                  <select className="adm-select" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as PublishStatus })}>
                    <option value="published">已发布</option>
                    <option value="draft">草稿</option>
                  </select>
                </label>
              </div>

              <label className="adm-field">
                核心摘要（显示在列表卡与文首要点框）
                <textarea className="adm-textarea" rows={2} value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} required />
              </label>

              <label className="adm-field">
                正文内容（Markdown 格式）
                <textarea
                  className="adm-textarea"
                  rows={10}
                  style={{ fontFamily: 'var(--font-mono)', fontSize: 13 }}
                  value={form.content_md}
                  onChange={(e) => setForm({ ...form, content_md: e.target.value })}
                  required
                />
              </label>

              <div className="adm-grid-2">
                <label className="adm-field">
                  标签（逗号分隔）
                  <input className="adm-input" value={form.tagsText} onChange={(e) => setForm({ ...form, tagsText: e.target.value })} />
                </label>
                <label className="adm-field">
                  封面图路径
                  <select className="adm-select" value={form.cover_image} onChange={(e) => setForm({ ...form, cover_image: e.target.value })}>
                    <option value="/images/hero-editorial.jpg">编辑部几何主图 (hero-editorial)</option>
                    <option value="/images/weekly-cover.jpg">声波视觉封面 (weekly-cover)</option>
                    <option value="/images/topic-agents.jpg">Agent 矩阵图 (topic-agents)</option>
                  </select>
                </label>
              </div>

              <div className="adm-grid-2">
                <label className="adm-field">
                  原文来源名称
                  <input className="adm-input" value={form.source_name} onChange={(e) => setForm({ ...form, source_name: e.target.value })} />
                </label>
                <label className="adm-field">
                  原文链接
                  <input className="adm-input" value={form.source_url} onChange={(e) => setForm({ ...form, source_url: e.target.value })} />
                </label>
              </div>

              <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', alignItems: 'center', fontSize: 13 }}>
                <label style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                  <input type="checkbox" checked={form.is_featured} onChange={(e) => setForm({ ...form, is_featured: e.target.checked })} />
                  设为今日头条
                </label>
                <label style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                  <input type="checkbox" checked={form.is_verified} onChange={(e) => setForm({ ...form, is_verified: e.target.checked })} />
                  已核对来源
                </label>
                <label style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                  <input type="checkbox" checked={form.has_podcast} onChange={(e) => setForm({ ...form, has_podcast: e.target.checked })} />
                  配套播客
                </label>
                <label style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                  阅读分钟：
                  <input
                    type="number"
                    className="adm-input"
                    style={{ width: 70, padding: '4px 8px' }}
                    value={form.read_minutes}
                    onChange={(e) => setForm({ ...form, read_minutes: Number(e.target.value) })}
                  />
                </label>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
                <button type="button" className="adm-btn sec" onClick={() => setModalOpen(false)}>取消</button>
                <button type="submit" className="adm-btn rose" disabled={saving}>{saving ? '保存中...' : '保存并同步'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
