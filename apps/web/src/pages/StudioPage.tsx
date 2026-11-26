import React, { useEffect, useState } from 'react';
import { CheckCircle2, Wrench } from 'lucide-react';
import type { StudioProduct } from '@diulire/shared';
import { apiFetch } from '../lib/api';
import { useApp } from '../context/AppContext';

export function StudioPage() {
  const { toast } = useApp();
  const [products, setProducts] = useState<StudioProduct[]>([]);
  const [formType, setFormType] = useState<'beta' | 'cocreate' | 'submit_app'>('beta');
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [productName, setProductName] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [doneMsg, setDoneMsg] = useState('');

  useEffect(() => {
    apiFetch<{ items: StudioProduct[] }>('/studio')
      .then((res) => setProducts(res.items))
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setDoneMsg('');
    try {
      const res = await apiFetch<{ message: string }>('/inquiries', {
        method: 'POST',
        body: JSON.stringify({
          type: formType,
          name,
          contact,
          company_or_product: productName,
          message,
        }),
      });
      setDoneMsg(res.message);
      toast(res.message);
      setName('');
      setContact('');
      setProductName('');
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
          <Wrench size={14} /> Diulire 出品 · AI 应用工厂
        </div>
        <h1 className="dl-h1">自己做应用，也帮好应用找到用户。</h1>
        <p className="dl-lede">
          从一个普通人的具体小需求出发，用 AI 做出小而美的工具；公开真实的制作过程，也欢迎开发者提交产品进行实测与全平台分发。
        </p>
      </header>

      {/* PRODUCTS MATRIX */}
      <section className="dl-section" style={{ paddingTop: 26 }}>
        <div className="dl-section-head">
          <div>
            <div className="dl-kick">自研与共创应用</div>
            <h2 className="dl-h2">每款都帮一个具体的忙</h2>
          </div>
        </div>

        <div className="dl-grid-3">
          {products.map((p) => (
            <div key={p.id} className="dl-card" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span className={`dl-tag ${p.status === 'live' ? 'ok' : p.status === 'beta' ? 'gold' : ''}`}>
                  {p.badge}
                </span>
                <span style={{ fontSize: 12, color: 'var(--ink-3)' }}>{p.platform}</span>
              </div>
              <h3 style={{ margin: 0, fontSize: 18 }}>{p.name}</h3>
              <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--rose)' }}>{p.tagline}</div>
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-2)', lineHeight: 1.6, flex: 1 }}>{p.description}</p>
              <a
                href="#studio-form"
                className="dl-btn sec sm"
                onClick={() => {
                  setFormType('beta');
                  setProductName(p.name);
                }}
              >
                {p.status === 'live' ? '获取体验入口' : '申请内测资格'}
              </a>
            </div>
          ))}
        </div>
      </section>

      {/* DISTRIBUTION PROCESS */}
      <section className="dl-section">
        <div className="dl-card" style={{ padding: 26, background: 'var(--bg-2)' }}>
          <div className="dl-kick">应用分发</div>
          <h2 className="dl-h2">你做了个好用的 AI 应用？</h2>
          <p style={{ color: 'var(--ink-2)', fontSize: 14.5, maxWidth: '46em' }}>
            编辑部亲自用真实任务实测：合适的写成深度解读并在解读站与社区推荐；不合适的也会坦诚告诉你卡在哪里。合作内容明确标注。
          </p>
          <div className="dl-grid-4" style={{ marginTop: 18 }}>
            {[
              ['01', '提交应用', '产品介绍、试用方式与目标人群'],
              ['02', '真实实测', '拿真实工作任务上手跑一遍'],
              ['03', '写成解读', '讲清适用场景、优缺点与上手步骤'],
              ['04', '全平台分发', '解读站、日报与订阅邮件同步触达'],
            ].map(([no, t, d]) => (
              <div key={no} style={{ padding: 14, borderRadius: 14, background: 'var(--raise)', border: '1px solid var(--line)' }}>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 800, color: 'var(--rose)' }}>{no}</div>
                <div style={{ fontWeight: 700, fontSize: 15, marginTop: 4 }}>{t}</div>
                <div style={{ fontSize: 12.5, color: 'var(--ink-3)', marginTop: 4 }}>{d}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CONTACT FORM */}
      <section id="studio-form" className="dl-section">
        <form onSubmit={handleSubmit} className="dl-form" style={{ maxWidth: 700 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 20 }}>留个联系方式，Diulire 团队来找你</h2>
            <div className="dl-seg">
              <button type="button" className={formType === 'beta' ? 'active' : ''} onClick={() => setFormType('beta')}>
                申请内测
              </button>
              <button type="button" className={formType === 'cocreate' ? 'active' : ''} onClick={() => setFormType('cocreate')}>
                加入共创
              </button>
              <button type="button" className={formType === 'submit_app' ? 'active' : ''} onClick={() => setFormType('submit_app')}>
                提交应用
              </button>
            </div>
          </div>

          <div className="dl-grid-2">
            <label className="dl-field">
              称呼
              <input className="dl-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="怎么称呼你" required />
            </label>
            <label className="dl-field">
              微信或邮箱
              <input className="dl-input" value={contact} onChange={(e) => setContact(e.target.value)} placeholder="微信号 / 邮箱" required />
            </label>
          </div>

          <label className="dl-field">
            {formType === 'submit_app' ? '应用名称与网址' : '想体验哪一款 / 你的方向'}
            <input
              className="dl-input"
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              placeholder={formType === 'submit_app' ? '例如：ClipFlow AI (clipflow.io)' : '例如：Diulire Desk'}
            />
          </label>

          <label className="dl-field">
            说明
            <textarea
              className="dl-textarea"
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="简要介绍你的使用场景、需求想法或产品亮点..."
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
              {submitting ? '提交中...' : '提交给 Diulire 团队'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
