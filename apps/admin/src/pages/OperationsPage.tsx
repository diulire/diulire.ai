import React, { useEffect, useState } from 'react';
import { Download, Save, Trash2 } from 'lucide-react';
import type { InquiryRecord, SiteSettings, SubscriptionRecord, UserProfile } from '@diulire/shared';
import { adminFetch } from '../lib/api';

export function OperationsPage({ onToast }: { onToast: (m: string) => void }) {
  const [tab, setTab] = useState<'inquiries' | 'users' | 'subscriptions' | 'settings'>('inquiries');
  const [inquiries, setInquiries] = useState<InquiryRecord[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [subs, setSubs] = useState<SubscriptionRecord[]>([]);
  const [settings, setSettings] = useState<Record<string, string>>({});

  const load = () => {
    adminFetch<{ items: InquiryRecord[] }>('/admin/inquiries').then((r) => setInquiries(r.items));
    adminFetch<{ items: UserProfile[] }>('/admin/users').then((r) => setUsers(r.items));
    adminFetch<{ items: SubscriptionRecord[] }>('/admin/subscriptions').then((r) => setSubs(r.items));
    adminFetch<{ settings: SiteSettings }>('/admin/settings').then((r) => setSettings(r.settings as unknown as Record<string, string>));
  };

  useEffect(() => {
    load();
  }, []);

  const exportCsv = () => {
    const csv = ['email,plan,status,created_at', ...subs.map((s) => `${s.email},${s.plan},${s.status},${s.created_at}`)].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'diulire-subscriptions.csv';
    a.click();
    URL.revokeObjectURL(url);
    onToast('已导出订阅者 CSV');
  };

  return (
    <div>
      <div className="adm-page-header">
        <div>
          <h1>运营 · 用户 · 站点配置</h1>
          <div style={{ fontSize: 13, color: 'var(--ink-3)', marginTop: 2 }}>处理企业 AI 化与合作工单、管理会员权限及全站配置</div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className={`adm-btn sm ${tab === 'inquiries' ? 'rose' : 'sec'}`} onClick={() => setTab('inquiries')}>
            合作工单 ({inquiries.length})
          </button>
          <button type="button" className={`adm-btn sm ${tab === 'users' ? 'rose' : 'sec'}`} onClick={() => setTab('users')}>
            用户与会员 ({users.length})
          </button>
          <button type="button" className={`adm-btn sm ${tab === 'subscriptions' ? 'rose' : 'sec'}`} onClick={() => setTab('subscriptions')}>
            邮件订阅 ({subs.length})
          </button>
          <button type="button" className={`adm-btn sm ${tab === 'settings' ? 'rose' : 'sec'}`} onClick={() => setTab('settings')}>
            站点配置
          </button>
        </div>
      </div>

      {tab === 'inquiries' && (
        <div className="adm-card adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>类型</th>
                <th>联系人 / 公司或产品</th>
                <th>需求说明</th>
                <th>状态流转</th>
              </tr>
            </thead>
            <tbody>
              {inquiries.map((inq) => (
                <tr key={inq.id}>
                  <td>
                    <span className="adm-badge rose">
                      {inq.type === 'enterprise'
                        ? '企业诊断'
                        : inq.type === 'submit_app'
                          ? '应用分发'
                          : inq.type === 'cocreate'
                            ? '加入共创'
                            : '内测申请'}
                    </span>
                  </td>
                  <td>
                    <div style={{ fontWeight: 700 }}>{inq.name}</div>
                    <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>{inq.contact}</div>
                    <div style={{ fontSize: 12, color: 'var(--ink-2)' }}>{inq.company_or_product}</div>
                  </td>
                  <td style={{ maxWidth: 420 }}>{inq.message}</td>
                  <td>
                    <select
                      className="adm-select"
                      style={{ width: 120 }}
                      value={inq.status}
                      onChange={async (e) => {
                        await adminFetch(`/admin/inquiries/${inq.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ status: e.target.value }),
                        });
                        onToast('工单状态已更新');
                        load();
                      }}
                    >
                      <option value="new">新提交</option>
                      <option value="contacted">已跟进</option>
                      <option value="done">已完成</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'users' && (
        <div className="adm-card adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>用户 / 邮箱</th>
                <th>角色</th>
                <th>会员等级</th>
                <th>已用提问</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--ink-3)' }}>#{u.id}</td>
                  <td>
                    <div style={{ fontWeight: 700 }}>{u.name}</div>
                    <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>{u.email}</div>
                  </td>
                  <td>
                    <select
                      className="adm-select"
                      style={{ width: 110 }}
                      value={u.role}
                      onChange={async (e) => {
                        await adminFetch(`/admin/users/${u.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ role: e.target.value }),
                        });
                        onToast('用户角色已更新');
                        load();
                      }}
                    >
                      <option value="user">普通用户</option>
                      <option value="editor">编辑</option>
                      <option value="admin">管理员</option>
                    </select>
                  </td>
                  <td>
                    <select
                      className="adm-select"
                      style={{ width: 120 }}
                      value={u.membership_tier}
                      onChange={async (e) => {
                        await adminFetch(`/admin/users/${u.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ membership_tier: e.target.value }),
                        });
                        onToast('会员等级已调整');
                        load();
                      }}
                    >
                      <option value="free">免费用户</option>
                      <option value="monthly">月度会员</option>
                      <option value="yearly">年度会员</option>
                    </select>
                  </td>
                  <td style={{ fontFamily: 'var(--font-mono)' }}>{u.ask_quota_used} 次</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'subscriptions' && (
        <div style={{ display: 'grid', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="button" className="adm-btn sec sm" onClick={exportCsv}>
              <Download size={14} /> 导出订阅者 CSV
            </button>
          </div>
          <div className="adm-card adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>邮箱</th>
                  <th>订阅计划</th>
                  <th>状态</th>
                  <th>订阅时间</th>
                  <th style={{ textAlign: 'right' }}>操作</th>
                </tr>
              </thead>
              <tbody>
                {subs.map((s) => (
                  <tr key={s.id}>
                    <td style={{ fontWeight: 600 }}>{s.email}</td>
                    <td><span className="adm-badge">{s.plan === 'weekly' ? '周报' : '每日日报'}</span></td>
                    <td><span className="adm-badge ok">{s.status}</span></td>
                    <td style={{ fontSize: 12.5, color: 'var(--ink-3)' }}>{s.created_at}</td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        type="button"
                        className="adm-btn danger sm"
                        onClick={async () => {
                          await adminFetch(`/admin/subscriptions/${s.id}`, { method: 'DELETE' });
                          onToast('已移除订阅记录');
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

      {tab === 'settings' && (
        <form
          className="adm-card"
          style={{ padding: 22, maxWidth: 680, display: 'grid', gap: 14 }}
          onSubmit={async (e) => {
            e.preventDefault();
            await adminFetch('/admin/settings', { method: 'PUT', body: JSON.stringify({ settings }) });
            onToast('全站配置已保存，刷新 Web 端即可生效');
          }}
        >
          <h3 style={{ margin: 0, fontSize: 16 }}>站点基础配置</h3>
          {(
            [
              ['site_name', '站点名称'],
              ['site_subtitle', '副标题'],
              ['tagline', '首页 Slogan'],
              ['motto', '页脚理念'],
              ['monthly_price_usd', '月度会员价格 (USD)'],
              ['yearly_price_usd', '年度会员价格 (USD)'],
              ['yearly_price_cny', '年度会员参考价 (CNY)'],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="adm-field">
              {label}
              <input
                className="adm-input"
                value={settings[key] || ''}
                onChange={(e) => setSettings({ ...settings, [key]: e.target.value })}
              />
            </label>
          ))}
          <div>
            <button type="submit" className="adm-btn rose">
              <Save size={14} /> 保存站点配置
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
