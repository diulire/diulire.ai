import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { AdminDashboardStats } from '@diulire/shared';
import { adminFetch } from '../lib/api';

export function DashboardPage() {
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);

  useEffect(() => {
    adminFetch<AdminDashboardStats>('/admin/dashboard')
      .then(setStats)
      .catch(() => {});
  }, []);

  if (!stats) {
    return <div style={{ color: 'var(--ink-3)' }}>加载运营数据概览...</div>;
  }

  const maxCat = Math.max(1, ...stats.category_breakdown.map((c) => c.count));

  return (
    <div>
      <div className="adm-page-header">
        <div>
          <h1>运营数据概览</h1>
          <div style={{ fontSize: 13, color: 'var(--ink-3)', marginTop: 2 }}>
            Diulire.AI 全站内容产出、读者订阅与企业合作工单实时汇总
          </div>
        </div>
        <Link to="/articles" className="adm-btn rose">
          + 发布新解读
        </Link>
      </div>

      {/* KPI ROW */}
      <div className="adm-kpi-grid">
        <div className="adm-card adm-kpi">
          <div className="adm-kpi-label">AI 解读总数</div>
          <div className="adm-kpi-val">{stats.total_articles}</div>
          <div className="adm-kpi-sub">
            已发布 {stats.published_articles} · 草稿 {stats.draft_articles}
          </div>
        </div>
        <div className="adm-card adm-kpi">
          <div className="adm-kpi-label">全站累计阅读</div>
          <div className="adm-kpi-val">{stats.total_views.toLocaleString()}</div>
          <div className="adm-kpi-sub">
            日报 {stats.total_daily_briefs} 期 · 周报 {stats.total_weekly_issues} 期
          </div>
        </div>
        <div className="adm-card adm-kpi">
          <div className="adm-kpi-label">用户与会员</div>
          <div className="adm-kpi-val">{stats.total_users}</div>
          <div className="adm-kpi-sub">
            付费会员 {stats.paid_members} · 邮件订阅 {stats.total_subscriptions}
          </div>
        </div>
        <div className="adm-card adm-kpi">
          <div className="adm-kpi-label">待处理合作工单</div>
          <div className="adm-kpi-val" style={{ color: stats.pending_inquiries > 0 ? 'var(--rose)' : undefined }}>
            {stats.pending_inquiries}
          </div>
          <div className="adm-kpi-sub">
            播客 {stats.total_podcasts} 期 · 专题 {stats.total_topics} 个
          </div>
        </div>
      </div>

      {/* CATEGORY BREAKDOWN & RECENT INQUIRIES */}
      <div className="adm-grid-2" style={{ marginBottom: 20 }}>
        <div className="adm-card" style={{ padding: 20 }}>
          <h3 style={{ margin: '0 0 16px', fontSize: 15.5 }}>解读分类内容分布</h3>
          <div style={{ display: 'grid', gap: 12 }}>
            {stats.category_breakdown.map((c) => (
              <div key={c.category}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 4 }}>
                  <span style={{ fontWeight: 600 }}>{c.category}</span>
                  <span style={{ color: 'var(--ink-3)', fontFamily: 'var(--font-mono)' }}>{c.count} 篇</span>
                </div>
                <div style={{ height: 8, borderRadius: 99, background: 'var(--bg)', overflow: 'hidden' }}>
                  <div
                    style={{
                      height: '100%',
                      width: `${Math.round((c.count / maxCat) * 100)}%`,
                      background: 'var(--rose)',
                      borderRadius: 99,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="adm-card" style={{ padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h3 style={{ margin: 0, fontSize: 15.5 }}>最新合作 / 提交工单</h3>
            <Link to="/operations" style={{ fontSize: 12.5, color: 'var(--rose)', fontWeight: 600 }}>
              全部工单 →
            </Link>
          </div>
          <div style={{ display: 'grid', gap: 10 }}>
            {stats.recent_inquiries.map((inq) => (
              <div
                key={inq.id}
                style={{
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: 'var(--surface-2)',
                  border: '1px solid var(--line)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <strong style={{ fontSize: 13.5 }}>
                    {inq.name} · {inq.company_or_product || inq.type}
                  </strong>
                  <span className={`adm-badge ${inq.status === 'new' ? 'rose' : inq.status === 'done' ? 'ok' : 'gold'}`}>
                    {inq.status === 'new' ? '新提交' : inq.status === 'done' ? '已完成' : '跟进中'}
                  </span>
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--ink-2)', marginTop: 4 }}>{inq.message}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* RECENT ARTICLES */}
      <div className="adm-card">
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--line)', display: 'flex', justifyContent: 'space-between' }}>
          <h3 style={{ margin: 0, fontSize: 15.5 }}>近期更新的 AI 解读</h3>
          <Link to="/articles" style={{ fontSize: 12.5, color: 'var(--rose)', fontWeight: 600 }}>
            进入文章管理 →
          </Link>
        </div>
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>期号</th>
                <th>标题</th>
                <th>分类</th>
                <th>阅读量</th>
                <th>状态</th>
              </tr>
            </thead>
            <tbody>
              {stats.recent_articles.map((a) => (
                <tr key={a.id}>
                  <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--ink-3)' }}>#{a.issue_no}</td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{a.title}</div>
                    {a.is_featured && <span className="adm-badge rose" style={{ marginTop: 3 }}>今日头条</span>}
                  </td>
                  <td><span className="adm-badge">{a.category}</span></td>
                  <td style={{ fontFamily: 'var(--font-mono)' }}>{a.views_count}</td>
                  <td>
                    <span className={`adm-badge ${a.status === 'published' ? 'ok' : 'gold'}`}>
                      {a.status === 'published' ? '已发布' : '草稿'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
