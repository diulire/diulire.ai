import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Play,
  RefreshCw,
  Sparkles,
  Star,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import type { PipelineDraftsResponse, PipelineRun, PipelineStatusResponse } from '@diulire/shared';
import { adminFetch } from '../lib/api';

type PanelTab = 'articles' | 'daily' | 'inspirations' | 'raw' | 'runs';

export function PipelinePage({ onToast }: { onToast: (m: string) => void }) {
  const [status, setStatus] = useState<PipelineStatusResponse | null>(null);
  const [drafts, setDrafts] = useState<PipelineDraftsResponse | null>(null);
  const [tab, setTab] = useState<PanelTab>('articles');
  const [running, setRunning] = useState(false);
  const [lastRunFeedback, setLastRunFeedback] = useState<PipelineRun | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [s, d] = await Promise.all([
        adminFetch<PipelineStatusResponse>('/admin/pipeline/status'),
        adminFetch<PipelineDraftsResponse>('/admin/pipeline/drafts'),
      ]);
      setStatus(s);
      setDrafts(d);
      setRunning(s.is_running);
    } catch (err) {
      onToast((err as Error).message || '加载采集状态失败');
    }
  }, [onToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleRun = async () => {
    setRunning(true);
    setLastRunFeedback(null);
    onToast('开始抓取一手 AI 信息源并调用 Gemini 生成草稿，预计需要 15-40 秒...');
    try {
      const res = await adminFetch<{ run: PipelineRun }>('/admin/pipeline/run', {
        method: 'POST',
        body: JSON.stringify({ publish_mode: 'draft', max_articles: 1 }),
      });
      setLastRunFeedback(res.run);
      if (res.run.status === 'succeeded') {
        onToast(
          `完成！读完 ${res.run.raw_scanned} 条 → 留下 ${res.run.raw_kept} 条，新增 ${res.run.articles_created} 篇解读草稿、${res.run.inspirations_created} 件灵感草稿`
        );
      } else {
        onToast(res.run.error_message || '本次采集未能完全成功，请查看下方详情');
      }
      await loadAll();
    } catch (err) {
      onToast((err as Error).message || '触发采集失败');
      await loadAll();
    } finally {
      setRunning(false);
    }
  };

  const publishDraft = async (type: 'article' | 'daily' | 'inspiration', id: number, setFeatured = false) => {
    try {
      const res = await adminFetch<{ ok: boolean; message: string }>('/admin/pipeline/publish', {
        method: 'POST',
        body: JSON.stringify({ type, id, set_featured: setFeatured }),
      });
      onToast(res.message || '已发布');
      await loadAll();
    } catch (err) {
      onToast((err as Error).message || '发布失败');
    }
  };

  const deleteDraft = async (type: 'article' | 'daily' | 'inspiration', id: number) => {
    if (!window.confirm('确认删除这条草稿？')) return;
    const endpoint =
      type === 'article' ? `/admin/articles/${id}` : type === 'daily' ? `/admin/daily/${id}` : `/admin/inspirations/${id}`;
    try {
      await adminFetch(endpoint, { method: 'DELETE' });
      onToast('草稿已删除');
      await loadAll();
    } catch (err) {
      onToast((err as Error).message || '删除失败');
    }
  };

  if (!status || !drafts) {
    return <div style={{ color: 'var(--ink-3)' }}>正在加载自动采集与审稿状态...</div>;
  }

  return (
    <div>
      <div className="adm-page-header">
        <div>
          <h1>AI 自动采集与草稿审稿</h1>
          <div style={{ fontSize: 13, color: 'var(--ink-3)', marginTop: 2 }}>
            并发拉取全球 AI 一手源 → Gemini 自动筛查、写解读、提炼灵感 → 先入草稿箱，确认后一键发布到「今天」首页
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="adm-btn sec" onClick={loadAll} disabled={running}>
            <RefreshCw size={14} /> 刷新状态
          </button>
          <button type="button" className="adm-btn rose" onClick={handleRun} disabled={running}>
            <Play size={14} /> {running ? '正在采集与生成...' : '立即抓取并生成今日草稿'}
          </button>
        </div>
      </div>

      {!status.gemini_configured && (
        <div
          className="adm-card"
          style={{
            padding: 16,
            marginBottom: 16,
            borderColor: 'var(--rose)',
            display: 'flex',
            alignItems: 'flex-start',
            gap: 12,
          }}
        >
          <AlertTriangle size={18} color="var(--rose)" style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ fontSize: 13.5, lineHeight: 1.6 }}>
            <strong>尚未配置 GEMINI_API_KEY</strong>：当前仍可点击「立即抓取」采集一手原始素材入库，但无法调用 Gemini
            生成中文日报、解读与灵感草稿。请在仓库根目录 <code>.env</code> 添加 <code>GEMINI_API_KEY=...</code> 后重启后端服务。
          </div>
        </div>
      )}

      {lastRunFeedback && lastRunFeedback.status === 'failed' && (
        <div
          className="adm-card"
          style={{ padding: 14, marginBottom: 16, borderColor: 'var(--danger)', color: 'var(--danger)', fontSize: 13 }}
        >
          最近一次运行提示：{lastRunFeedback.error_message}
        </div>
      )}

      {/* KPI SUMMARY */}
      <div className="adm-kpi-grid">
        <div className="adm-card adm-kpi">
          <div className="adm-kpi-label">待审核草稿总数</div>
          <div className="adm-kpi-val" style={{ color: status.pending_drafts.total > 0 ? 'var(--rose)' : undefined }}>
            {status.pending_drafts.total}
          </div>
          <div className="adm-kpi-sub">
            解读 {status.pending_drafts.articles} · 日报 {status.pending_drafts.daily_briefs} · 灵感{' '}
            {status.pending_drafts.inspirations}
          </div>
        </div>

        <div className="adm-card adm-kpi">
          <div className="adm-kpi-label">Gemini 模型状态</div>
          <div className="adm-kpi-val" style={{ fontSize: 18 }}>
            {status.gemini_configured ? '已就绪' : '待配置'}
          </div>
          <div className="adm-kpi-sub" style={{ fontFamily: 'var(--font-mono)' }}>
            {status.gemini_model}
          </div>
        </div>

        <div className="adm-card adm-kpi">
          <div className="adm-kpi-label">最近一次采集漏斗</div>
          <div className="adm-kpi-val" style={{ fontSize: 18 }}>
            {status.latest_run ? `${status.latest_run.raw_scanned} → ${status.latest_run.raw_kept}` : '暂无记录'}
          </div>
          <div className="adm-kpi-sub">
            {status.latest_run
              ? `状态：${status.latest_run.status === 'succeeded' ? '成功' : status.latest_run.status === 'running' ? '运行中' : '失败'}`
              : '点击右上角按钮即可首次拉取'}
          </div>
        </div>

        <div className="adm-card adm-kpi">
          <div className="adm-kpi-label">一手源与定时调度</div>
          <div className="adm-kpi-val">{status.sources.length} 个源</div>
          <div className="adm-kpi-sub">
            自动调度：{status.auto_enabled ? '已开启（每日 08:00 / 20:00）' : '已关闭'}
          </div>
        </div>
      </div>

      {/* TABS */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
        <button type="button" className={`adm-btn sm ${tab === 'articles' ? 'rose' : 'sec'}`} onClick={() => setTab('articles')}>
          解读草稿 ({drafts.articles.length})
        </button>
        <button type="button" className={`adm-btn sm ${tab === 'daily' ? 'rose' : 'sec'}`} onClick={() => setTab('daily')}>
          日报草稿 ({drafts.daily_briefs.length})
        </button>
        <button
          type="button"
          className={`adm-btn sm ${tab === 'inspirations' ? 'rose' : 'sec'}`}
          onClick={() => setTab('inspirations')}
        >
          灵感草稿 ({drafts.inspirations.length})
        </button>
        <button type="button" className={`adm-btn sm ${tab === 'raw' ? 'rose' : 'sec'}`} onClick={() => setTab('raw')}>
          一手原始素材 ({drafts.recent_raw_items.length})
        </button>
        <button type="button" className={`adm-btn sm ${tab === 'runs' ? 'rose' : 'sec'}`} onClick={() => setTab('runs')}>
          采集运行记录 ({status.recent_runs.length})
        </button>
      </div>

      {/* TAB 1: DRAFT ARTICLES */}
      {tab === 'articles' && (
        <div style={{ display: 'grid', gap: 12 }}>
          {drafts.articles.length === 0 ? (
            <div className="adm-card" style={{ padding: 28, textAlign: 'center', color: 'var(--ink-3)', fontSize: 13.5 }}>
              当前没有待审核的 AI 解读草稿。点击右上角「立即抓取并生成今日草稿」即可由 Gemini 自动起草。
            </div>
          ) : (
            drafts.articles.map((a) => (
              <div key={a.id} className="adm-card" style={{ padding: 20, display: 'grid', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                  <div style={{ flex: 1, minWidth: 260 }}>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 6 }}>
                      <span className="adm-badge gold">待审核草稿</span>
                      <span className="adm-badge">{a.category}</span>
                      <span style={{ fontSize: 12, color: 'var(--ink-3)' }}>
                        约 {a.read_minutes} 分钟 · 来源：{a.source_name || 'AI 采集'}
                      </span>
                      {a.source_url && (
                        <a
                          href={a.source_url}
                          target="_blank"
                          rel="noreferrer"
                          style={{ fontSize: 12, color: 'var(--rose)', display: 'inline-flex', alignItems: 'center', gap: 3 }}
                        >
                          查看原文 <ExternalLink size={11} />
                        </a>
                      )}
                    </div>
                    <h3 style={{ margin: '0 0 6px', fontSize: 17 }}>{a.title}</h3>
                    {a.subtitle && <div style={{ fontSize: 13.5, color: 'var(--ink-2)', marginBottom: 6 }}>{a.subtitle}</div>}
                    <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-3)', lineHeight: 1.65 }}>{a.summary}</p>
                  </div>

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', flexShrink: 0 }}>
                    <button
                      type="button"
                      className="adm-btn rose sm"
                      onClick={() => publishDraft('article', a.id, true)}
                    >
                      <Star size={13} /> 发布并设为今日封面
                    </button>
                    <button
                      type="button"
                      className="adm-btn sec sm"
                      onClick={() => publishDraft('article', a.id, false)}
                    >
                      <CheckCircle2 size={13} /> 仅发布
                    </button>
                    <button type="button" className="adm-btn danger sm" onClick={() => deleteDraft('article', a.id)}>
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 2: DRAFT DAILY BRIEFS */}
      {tab === 'daily' && (
        <div style={{ display: 'grid', gap: 12 }}>
          {drafts.daily_briefs.length === 0 ? (
            <div className="adm-card" style={{ padding: 28, textAlign: 'center', color: 'var(--ink-3)', fontSize: 13.5 }}>
              当前没有待审核的每日日报草稿。
            </div>
          ) : (
            drafts.daily_briefs.map((b) => (
              <div key={b.id} className="adm-card" style={{ padding: 20, display: 'grid', gap: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                  <div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6 }}>
                      <span className="adm-badge gold">待审核草稿</span>
                      <span className="adm-badge rose">{b.brief_date}</span>
                      <span className="adm-badge">{b.items.length} 条快讯</span>
                    </div>
                    <h3 style={{ margin: '0 0 4px', fontSize: 16.5 }}>{b.headline}</h3>
                    <div style={{ fontSize: 13, color: 'var(--ink-2)' }}>{b.intro}</div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="button" className="adm-btn rose sm" onClick={() => publishDraft('daily', b.id)}>
                      <CheckCircle2 size={13} /> 一键发布日报
                    </button>
                    <button type="button" className="adm-btn danger sm" onClick={() => deleteDraft('daily', b.id)}>
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                <div style={{ display: 'grid', gap: 8 }}>
                  {b.items.map((item, idx) => (
                    <div
                      key={item.id || idx}
                      style={{
                        padding: '10px 12px',
                        borderRadius: 10,
                        background: 'var(--surface-2)',
                        border: '1px solid var(--line)',
                        fontSize: 13,
                      }}
                    >
                      <div style={{ fontWeight: 600 }}>
                        0{idx + 1}. {item.title}{' '}
                        <span className="adm-badge" style={{ marginLeft: 6 }}>
                          {item.category}
                        </span>
                      </div>
                      <div style={{ color: 'var(--ink-2)', marginTop: 4 }}>{item.one_liner}</div>
                      <div style={{ color: 'var(--ink-3)', fontSize: 12, marginTop: 4 }}>
                        关键数字：{item.key_metrics} · 对谁有用：{item.useful_for} · 来源：{item.source_name}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 3: DRAFT INSPIRATIONS */}
      {tab === 'inspirations' && (
        <div style={{ display: 'grid', gap: 12 }}>
          {drafts.inspirations.length === 0 ? (
            <div className="adm-card" style={{ padding: 28, textAlign: 'center', color: 'var(--ink-3)', fontSize: 13.5 }}>
              当前没有待审核的灵感库草稿。
            </div>
          ) : (
            drafts.inspirations.map((insp) => (
              <div key={insp.id} className="adm-card" style={{ padding: 18, display: 'grid', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                  <div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6 }}>
                      <span className="adm-badge gold">待审核草稿</span>
                      <span style={{ fontSize: 12, color: 'var(--ink-3)' }}>
                        <Sparkles size={12} style={{ verticalAlign: -2 }} /> 来源：{insp.source_name}
                      </span>
                    </div>
                    <h3 style={{ margin: 0, fontSize: 16 }}>{insp.title}</h3>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="button" className="adm-btn rose sm" onClick={() => publishDraft('inspiration', insp.id)}>
                      <CheckCircle2 size={13} /> 一键发布灵感
                    </button>
                    <button type="button" className="adm-btn danger sm" onClick={() => deleteDraft('inspiration', insp.id)}>
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
                <div className="adm-grid-2" style={{ fontSize: 13 }}>
                  <div style={{ padding: 10, borderRadius: 10, background: 'var(--surface-2)', border: '1px solid var(--line)' }}>
                    <div style={{ fontSize: 11.5, color: 'var(--ink-3)', marginBottom: 4 }}>以前的做法</div>
                    <div>{insp.before_text}</div>
                  </div>
                  <div style={{ padding: 10, borderRadius: 10, background: 'var(--surface-2)', border: '1px solid var(--line)' }}>
                    <div style={{ fontSize: 11.5, color: 'var(--rose)', marginBottom: 4 }}>现在这样</div>
                    <div>{insp.after_text}</div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 4: RAW FEED ITEMS */}
      {tab === 'raw' && (
        <div className="adm-card adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>来源</th>
                <th>原始标题</th>
                <th>筛选结果</th>
                <th>发布时间</th>
              </tr>
            </thead>
            <tbody>
              {drafts.recent_raw_items.length === 0 ? (
                <tr>
                  <td colSpan={4} style={{ textAlign: 'center', color: 'var(--ink-3)', padding: 24 }}>
                    尚未抓取一手素材，点击右上角按钮即可立即拉取。
                  </td>
                </tr>
              ) : (
                drafts.recent_raw_items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <span className="adm-badge">{item.source_name}</span>
                    </td>
                    <td>
                      <a href={item.url} target="_blank" rel="noreferrer" style={{ fontWeight: 600 }}>
                        {item.title} <ExternalLink size={11} style={{ verticalAlign: -1 }} />
                      </a>
                    </td>
                    <td>
                      <span
                        className={`adm-badge ${item.decision === 'kept' ? 'ok' : item.decision === 'dropped' ? '' : 'gold'}`}
                      >
                        {item.decision === 'kept' ? '已入选' : item.decision === 'dropped' ? '已过滤' : '已扫描'}
                      </span>
                    </td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--ink-3)' }}>
                      {item.published_at.slice(0, 16)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 5: PIPELINE RUNS */}
      {tab === 'runs' && (
        <div className="adm-card adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>#</th>
                <th>触发方式</th>
                <th>状态</th>
                <th>漏斗（读完 → 留下）</th>
                <th>产出（解读 / 日报 / 灵感）</th>
                <th>开始时间</th>
                <th>备注</th>
              </tr>
            </thead>
            <tbody>
              {status.recent_runs.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', color: 'var(--ink-3)', padding: 24 }}>
                    暂无采集运行记录。
                  </td>
                </tr>
              ) : (
                status.recent_runs.map((r) => (
                  <tr key={r.id}>
                    <td style={{ fontFamily: 'var(--font-mono)' }}>#{r.id}</td>
                    <td>{r.trigger_type === 'scheduled' ? '定时自动' : '手动触发'}</td>
                    <td>
                      <span className={`adm-badge ${r.status === 'succeeded' ? 'ok' : r.status === 'running' ? 'gold' : 'rose'}`}>
                        {r.status === 'succeeded' ? '成功' : r.status === 'running' ? '运行中' : '失败'}
                      </span>
                    </td>
                    <td style={{ fontFamily: 'var(--font-mono)' }}>
                      {r.raw_scanned} → {r.raw_kept}
                    </td>
                    <td style={{ fontFamily: 'var(--font-mono)' }}>
                      {r.articles_created} / {r.daily_items_count} / {r.inspirations_created}
                    </td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--ink-3)' }}>
                      {r.started_at.slice(0, 16)}
                    </td>
                    <td style={{ fontSize: 12, color: r.error_message ? 'var(--danger)' : 'var(--ink-3)', maxWidth: 260 }}>
                      {r.error_message || r.model_name}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
