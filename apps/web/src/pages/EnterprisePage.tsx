import React, { useState } from 'react';
import { Building2, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useApp } from '../context/AppContext';

export function EnterprisePage() {
  const { toast } = useApp();
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [company, setCompany] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [doneMsg, setDoneMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setDoneMsg('');
    try {
      const res = await apiFetch<{ message: string }>('/inquiries', {
        method: 'POST',
        body: JSON.stringify({
          type: 'enterprise',
          name,
          contact,
          company_or_product: company,
          message,
        }),
      });
      setDoneMsg(res.message);
      toast(res.message);
      setName('');
      setContact('');
      setCompany('');
      setMessage('');
    } catch (err) {
      toast((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="dl-wrap" style={{ paddingBottom: 48 }}>
      <header className="dl-page-head">
        <div className="dl-kick">
          <Building2 size={14} /> 企业 AI 化 · FDE 前线部署
        </div>
        <h1 className="dl-h1">先进你的业务，再谈用什么 AI。</h1>
        <p className="dl-lede">
          不卖焦虑 PPT，也不搞千篇一律的通用课。我们像前线部署工程师（FDE）一样先拆业务流程，找到 ROI 最高的一条链路跑出真实数据。
        </p>
      </header>

      <section className="dl-section" style={{ paddingTop: 26 }}>
        <div className="dl-grid-4">
          {[
            ['01', 'AI 化诊断', '深入访谈核心岗位，梳理当前业务瓶颈，交付可量化的 AI 改造机会清单与投入产出估算。'],
            ['02', '培训与咨询', '管理层决策工作坊 + 一线岗位实操训练营，全部围绕诊断出的真实业务任务定制。'],
            ['03', 'FDE 驻场试点', '挑出最值得做的一条业务流程，用 Agent / MCP 真正跑起来，用 2–4 周数据验证效果。'],
            ['04', '全流程改造', '把验证通过的方案扩展到整条链路，完成权限安全、验收规范与内部运营交接。'],
          ].map(([no, title, desc]) => (
            <div key={no} className="dl-card" style={{ padding: 22 }}>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: 13, fontWeight: 800, color: 'var(--rose)' }}>{no}</div>
              <h3 style={{ margin: '8px 0 8px', fontSize: 18 }}>{title}</h3>
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-2)', lineHeight: 1.65 }}>{desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="dl-section">
        <form onSubmit={handleSubmit} className="dl-form" style={{ maxWidth: 700 }}>
          <h2 style={{ margin: 0, fontSize: 22 }}>预约企业 AI 化诊断</h2>
          <p style={{ margin: 0, fontSize: 14, color: 'var(--ink-2)' }}>
            留下你的业务现状和最想提效的一条流程，我们将在 1 个工作日内联系你安排 30 分钟初步沟通。
          </p>

          <div className="dl-grid-2">
            <label className="dl-field">
              你的称呼
              <input className="dl-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="姓名 / 职位" required />
            </label>
            <label className="dl-field">
              联系方式（邮箱或微信）
              <input className="dl-input" value={contact} onChange={(e) => setContact(e.target.value)} placeholder="工作邮箱 / 微信号" required />
            </label>
          </div>

          <label className="dl-field">
            公司名称与团队规模
            <input
              className="dl-input"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="例如：星海电商 · 约 180 人"
              required
            />
          </label>

          <label className="dl-field">
            最想先改造的业务流程或遇到的问题
            <textarea
              className="dl-textarea"
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="例如：客服工单分类慢、研发文档更新滞后、市场素材生产周期长..."
              required
            />
          </label>

          {doneMsg && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--ok)', fontSize: 14, fontWeight: 600 }}>
              <CheckCircle2 size={16} /> {doneMsg}
            </div>
          )}

          <div>
            <button type="submit" className="dl-btn rose" disabled={submitting}>
              {submitting ? '提交中...' : '提交诊断预约'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
