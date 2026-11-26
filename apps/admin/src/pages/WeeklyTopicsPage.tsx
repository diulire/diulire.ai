import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { Article, Topic, WeeklyIssue } from '@diulire/shared';
import { adminFetch } from '../lib/api';

export function WeeklyTopicsPage({ onToast }: { onToast: (m: string) => void }) {
  const [tab, setTab] = useState<'weekly' | 'topics'>('weekly');
  const [issues, setIssues] = useState<WeeklyIssue[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [articles, setArticles] = useState<Article[]>([]);

  // Quick create weekly state
  const [wNum, setWNum] = useState(48);
  const [wRange, setWRange] = useState('2026 年 11 月 23 日 – 29 日');
  const [wHead, setWHead] = useState('');
  const [wSum, setWSum] = useState('');

  // Quick create topic state
  const [tTitle, setTTitle] = useState('');
  const [tSub, setTSub] = useState('');
  const [tCat, setTCat] = useState('工作与开发');
  const [tSteps, setTSteps] = useState('入门认知, 实战上手, 团队沉淀');

  const load = () => {
    adminFetch<{ items: WeeklyIssue[] }>('/admin/weekly').then((r) => {
      setIssues(r.items);
      if (r.items[0]) setWNum(r.items[0].issue_number + 1);
    });
    adminFetch<{ items: Topic[] }>('/admin/topics').then((r) => setTopics(r.items));
    adminFetch<{ items: Article[] }>('/admin/articles').then((r) => setArticles(r.items));
  };

  useEffect(() => {
    load();
  }, []);

  const createWeekly = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adminFetch('/admin/weekly', {
        method: 'POST',
        body: JSON.stringify({
          issue_number: wNum,
          code: `W${wNum}`,
          date_range: wRange,
          headline: wHead,
          summary: wSum,
          cover_article_id: articles[0]?.id || null,
          must_read_ids: articles.slice(0, 3).map((a) => a.id),
          article_ids: articles.slice(0, 8).map((a) => a.id),
          active_days: 6,
          status: 'published',
        }),
      });
      setWHead('');
      setWSum('');
      onToast(`已创建周报 W${wNum}`);
      load();
    } catch (err) {
      onToast((err as Error).message);
    }
  };

  const createTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adminFetch('/admin/topics', {
        method: 'POST',
        body: JSON.stringify({
          title: tTitle,
          subtitle: tSub,
          category: tCat,
          steps: tSteps.split(/[,，]/).map((s) => s.trim()).filter(Boolean),
          article_ids: articles.slice(0, 4).map((a) => a.id),
          status: 'published',
        }),
      });
      setTTitle('');
      setTSub('');
      onToast('新专题已创建');
      load();
    } catch (err) {
      onToast((err as Error).message);
    }
  };

  return (
    <div>
      <div className="adm-page-header">
        <div>
          <h1>周报与专题管理</h1>
          <div style={{ fontSize: 13, color: 'var(--ink-3)', marginTop: 2 }}>编排每周主线周报与分阶段系统学习专题</div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className={`adm-btn sm ${tab === 'weekly' ? 'rose' : 'sec'}`} onClick={() => setTab('weekly')}>
            周报管理 ({issues.length})
          </button>
          <button type="button" className={`adm-btn sm ${tab === 'topics' ? 'rose' : 'sec'}`} onClick={() => setTab('topics')}>
            专题路线 ({topics.length})
          </button>
        </div>
      </div>

      {tab === 'weekly' ? (
        <div style={{ display: 'grid', gap: 16 }}>
          <form onSubmit={createWeekly} className="adm-card" style={{ padding: 20, display: 'grid', gap: 12 }}>
            <h3 style={{ margin: 0, fontSize: 15.5 }}>快速发布新一期周报</h3>
            <div className="adm-grid-2">
              <label className="adm-field">
                期号（自动生成 W{wNum}）
                <input className="adm-input" type="number" value={wNum} onChange={(e) => setWNum(Number(e.target.value))} required />
              </label>
              <label className="adm-field">
                覆盖日期范围
                <input className="adm-input" value={wRange} onChange={(e) => setWRange(e.target.value)} required />
              </label>
            </div>
            <label className="adm-field">
              本周一句主标题
              <input className="adm-input" value={wHead} onChange={(e) => setWHead(e.target.value)} placeholder="例如：这一周，开源多模态把推理成本再砍一半。" required />
            </label>
            <label className="adm-field">
              导读摘要
              <textarea className="adm-textarea" rows={2} value={wSum} onChange={(e) => setWSum(e.target.value)} required />
            </label>
            <div>
              <button type="submit" className="adm-btn rose sm">
                <Plus size={14} /> 发布周报 W{wNum}
              </button>
            </div>
          </form>

          <div className="adm-card adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>期号</th>
                  <th>主标题</th>
                  <th>日期范围</th>
                  <th>收录文章数</th>
                  <th style={{ textAlign: 'right' }}>操作</th>
                </tr>
              </thead>
              <tbody>
                {issues.map((w) => (
                  <tr key={w.id}>
                    <td><span className="adm-badge rose">{w.code}</span></td>
                    <td style={{ fontWeight: 600 }}>{w.headline}</td>
                    <td style={{ color: 'var(--ink-2)' }}>{w.date_range}</td>
                    <td>{w.article_ids.length} 篇</td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        type="button"
                        className="adm-btn danger sm"
                        onClick={async () => {
                          if (!window.confirm(`删除周报 ${w.code}？`)) return;
                          await adminFetch(`/admin/weekly/${w.id}`, { method: 'DELETE' });
                          onToast('已删除周报');
                          load();
                        }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 16 }}>
          <form onSubmit={createTopic} className="adm-card" style={{ padding: 20, display: 'grid', gap: 12 }}>
            <h3 style={{ margin: 0, fontSize: 15.5 }}>新建系统专题路线</h3>
            <div className="adm-grid-2">
              <label className="adm-field">
                专题名称
                <input className="adm-input" value={tTitle} onChange={(e) => setTTitle(e.target.value)} placeholder="例如：把 MCP 接进日常工具" required />
              </label>
              <label className="adm-field">
                分类归属
                <input className="adm-input" value={tCat} onChange={(e) => setTCat(e.target.value)} required />
              </label>
            </div>
            <label className="adm-field">
              简介
              <input className="adm-input" value={tSub} onChange={(e) => setTSub(e.target.value)} required />
            </label>
            <label className="adm-field">
              阅读路线步骤（逗号分隔）
              <input className="adm-input" value={tSteps} onChange={(e) => setTSteps(e.target.value)} />
            </label>
            <div>
              <button type="submit" className="adm-btn rose sm">
                <Plus size={14} /> 创建专题
              </button>
            </div>
          </form>

          <div className="adm-card adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>专题名称</th>
                  <th>分类</th>
                  <th>学习路线</th>
                  <th>文章数</th>
                  <th style={{ textAlign: 'right' }}>操作</th>
                </tr>
              </thead>
              <tbody>
                {topics.map((t) => (
                  <tr key={t.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{t.title}</div>
                      <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>{t.subtitle}</div>
                    </td>
                    <td><span className="adm-badge">{t.category}</span></td>
                    <td style={{ fontSize: 12.5, color: 'var(--rose)' }}>{t.steps.join(' → ')}</td>
                    <td>{t.article_ids.length} 篇</td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        type="button"
                        className="adm-btn danger sm"
                        onClick={async () => {
                          if (!window.confirm(`删除专题《${t.title}》？`)) return;
                          await adminFetch(`/admin/topics/${t.id}`, { method: 'DELETE' });
                          onToast('专题已删除');
                          load();
                        }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
