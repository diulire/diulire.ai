import React, { useEffect, useState } from 'react';
import { Edit3, Plus, Trash2, X } from 'lucide-react';
import { ARTICLE_CATEGORIES, type DailyBrief, type DailyBriefItem } from '@diulire/shared';
import { adminFetch } from '../lib/api';

export function DailyPage({ onToast }: { onToast: (m: string) => void }) {
  const [briefs, setBriefs] = useState<DailyBrief[]>([]);
  const [editing, setEditing] = useState<DailyBrief | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const load = () => {
    adminFetch<{ items: DailyBrief[] }>('/admin/daily')
      .then((res) => setBriefs(res.items))
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const openNew = () => {
    setEditing({
      id: 0,
      brief_date: new Date().toISOString().slice(0, 10),
      headline: '',
      intro: '每天早上精选全球 AI 最重要的动态，每条一句话、关键数字与适用人群。',
      items: [
        {
          id: `item-${Date.now()}`,
          title: '',
          one_liner: '',
          key_metrics: '',
          useful_for: '',
          category: '产品发布',
          source_name: '',
          source_url: '',
          article_slug: '',
        },
      ],
      status: 'published',
      created_at: '',
      updated_at: '',
    });
    setModalOpen(true);
  };

  const openEdit = (b: DailyBrief) => {
    setEditing(JSON.parse(JSON.stringify(b)));
    setModalOpen(true);
  };

  const addItem = () => {
    if (!editing) return;
    setEditing({
      ...editing,
      items: [
        ...editing.items,
        {
          id: `item-${Date.now()}`,
          title: '',
          one_liner: '',
          key_metrics: '',
          useful_for: '',
          category: '产品发布',
          source_name: '',
          source_url: '',
        },
      ],
    });
  };

  const updateItem = (idx: number, patch: Partial<DailyBriefItem>) => {
    if (!editing) return;
    const next = [...editing.items];
    next[idx] = { ...next[idx], ...patch };
    setEditing({ ...editing, items: next });
  };

  const removeItem = (idx: number) => {
    if (!editing) return;
    setEditing({ ...editing, items: editing.items.filter((_, i) => i !== idx) });
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    try {
      if (editing.id) {
        await adminFetch(`/admin/daily/${editing.id}`, { method: 'PUT', body: JSON.stringify(editing) });
        onToast('日报已更新');
      } else {
        await adminFetch('/admin/daily', { method: 'POST', body: JSON.stringify(editing) });
        onToast('新日报已创建');
      }
      setModalOpen(false);
      load();
    } catch (err) {
      onToast((err as Error).message);
    }
  };

  const del = async (b: DailyBrief) => {
    if (!window.confirm(`确认删除 ${b.brief_date} 日报？`)) return;
    await adminFetch(`/admin/daily/${b.id}`, { method: 'DELETE' });
    onToast('日报已删除');
    load();
  };

  return (
    <div>
      <div className="adm-page-header">
        <div>
          <h1>每日 AI 日报管理</h1>
          <div style={{ fontSize: 13, color: 'var(--ink-3)', marginTop: 2 }}>按日期编排每日重点条目（一句话 / 关键数字 / 对谁有用）</div>
        </div>
        <button type="button" className="adm-btn rose" onClick={openNew}>
          <Plus size={15} /> 新建当日日报
        </button>
      </div>

      <div style={{ display: 'grid', gap: 12 }}>
        {briefs.map((b) => (
          <div key={b.id} className="adm-card" style={{ padding: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 14 }}>
            <div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 4, flexWrap: 'wrap' }}>
                <span className="adm-badge rose">{b.brief_date}</span>
                <span className="adm-badge ok">头条 {b.items.length}</span>
                {b.threads && b.threads.length > 0 && <span className="adm-badge">主线 {b.threads.length}</span>}
                {b.quick_items && b.quick_items.length > 0 && <span className="adm-badge">速查 {b.quick_items.length}</span>}
                <span className={`adm-badge ${b.status === 'published' ? 'ok' : 'gold'}`}>
                  {b.status === 'published' ? '已发布' : '草稿'}
                </span>
              </div>
              <div style={{ fontWeight: 700, fontSize: 15.5 }}>{b.headline}</div>
              <div style={{ fontSize: 12.5, color: 'var(--ink-3)', marginTop: 3 }}>{b.intro}</div>
            </div>
            <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
              {b.status !== 'published' && (
                <button
                  type="button"
                  className="adm-btn rose sm"
                  onClick={async () => {
                    await adminFetch('/admin/pipeline/publish', {
                      method: 'POST',
                      body: JSON.stringify({ type: 'daily', id: b.id }),
                    });
                    onToast('日报已发布');
                    load();
                  }}
                >
                  发布
                </button>
              )}
              <button type="button" className="adm-btn sec sm" onClick={() => openEdit(b)}>
                <Edit3 size={13} /> 编辑条目
              </button>
              <button type="button" className="adm-btn danger sm" onClick={() => del(b)}>
                <Trash2 size={13} />
              </button>
            </div>
          </div>
        ))}
      </div>

      {modalOpen && editing && (
        <div className="adm-modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="adm-modal" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h2 style={{ margin: 0, fontSize: 18 }}>{editing.id ? `编辑 ${editing.brief_date} 日报` : '新建每日日报'}</h2>
              <button type="button" onClick={() => setModalOpen(false)}><X size={18} /></button>
            </div>

            <form onSubmit={save} style={{ display: 'grid', gap: 12 }}>
              <div className="adm-grid-2">
                <label className="adm-field">
                  日报日期
                  <input className="adm-input" type="date" value={editing.brief_date} onChange={(e) => setEditing({ ...editing, brief_date: e.target.value })} required />
                </label>
                <label className="adm-field">
                  状态
                  <select className="adm-select" value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value as 'published' | 'draft' })}>
                    <option value="published">已发布</option>
                    <option value="draft">草稿</option>
                  </select>
                </label>
              </div>
              <label className="adm-field">
                当日主标题
                <input className="adm-input" value={editing.headline} onChange={(e) => setEditing({ ...editing, headline: e.target.value })} required />
              </label>
              <label className="adm-field">
                导语
                <textarea className="adm-textarea" rows={2} value={editing.intro} onChange={(e) => setEditing({ ...editing, intro: e.target.value })} />
              </label>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 }}>
                <strong>日报条目 ({editing.items.length})</strong>
                <button type="button" className="adm-btn sec sm" onClick={addItem}>+ 添加条目</button>
              </div>

              {editing.items.map((item, idx) => (
                <div key={item.id} style={{ padding: 14, borderRadius: 12, background: 'var(--bg)', display: 'grid', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="adm-badge rose">条目 #{idx + 1}</span>
                    <button type="button" className="adm-btn danger sm" onClick={() => removeItem(idx)}>移除</button>
                  </div>
                  <div className="adm-grid-2">
                    <input className="adm-input" placeholder="条目标题" value={item.title} onChange={(e) => updateItem(idx, { title: e.target.value })} required />
                    <select className="adm-select" value={item.category} onChange={(e) => updateItem(idx, { category: e.target.value as DailyBriefItem['category'] })}>
                      {ARTICLE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <input className="adm-input" placeholder="一句话发生了什么" value={item.one_liner} onChange={(e) => updateItem(idx, { one_liner: e.target.value })} />
                  <div className="adm-grid-2">
                    <input className="adm-input" placeholder="关键数字" value={item.key_metrics} onChange={(e) => updateItem(idx, { key_metrics: e.target.value })} />
                    <input className="adm-input" placeholder="对谁有用" value={item.useful_for} onChange={(e) => updateItem(idx, { useful_for: e.target.value })} />
                  </div>
                  <div className="adm-grid-2">
                    <input className="adm-input" placeholder="来源名称" value={item.source_name} onChange={(e) => updateItem(idx, { source_name: e.target.value })} />
                    <input className="adm-input" placeholder="站内关联文章 slug（可选）" value={item.article_slug || ''} onChange={(e) => updateItem(idx, { article_slug: e.target.value })} />
                  </div>
                </div>
              ))}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
                <button type="button" className="adm-btn sec" onClick={() => setModalOpen(false)}>取消</button>
                <button type="submit" className="adm-btn rose">保存日报</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
