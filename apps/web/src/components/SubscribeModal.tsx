import React, { useState } from 'react';
import { Mail, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../lib/api';

export function SubscribeModal() {
  const { subscribeModalOpen, setSubscribeModalOpen, toast } = useApp();
  const [email, setEmail] = useState('');
  const [plan, setPlan] = useState<'daily_free' | 'weekly'>('daily_free');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  if (!subscribeModalOpen) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string }>('/subscribe', {
        method: 'POST',
        body: JSON.stringify({ email, plan }),
      });
      toast(res.message);
      setEmail('');
      setSubscribeModalOpen(false);
    } catch (e2) {
      setErr((e2 as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="dl-backdrop" onClick={() => setSubscribeModalOpen(false)}>
      <div className="dl-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="免费订阅日报">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <span className="dl-tag rose">
            <Mail size={12} /> 免费邮件订阅
          </span>
          <button type="button" className="dl-icon-btn" onClick={() => setSubscribeModalOpen(false)}>
            <X size={18} />
          </button>
        </div>

        <h2 style={{ margin: '4px 0 8px', fontSize: 22 }}>别靠刷到，每晚 20:00 收齐今天。</h2>
        <p style={{ margin: '0 0 18px', fontSize: 13.5, color: 'var(--ink-2)' }}>
          当天所有新发布的 AI 解读与日报要点，一封信发到邮箱。没新文不发，随时一键退订。
        </p>

        <form onSubmit={submit} style={{ display: 'grid', gap: 12 }}>
          <div className="dl-seg" style={{ width: '100%' }}>
            <button
              type="button"
              className={plan === 'daily_free' ? 'active' : ''}
              style={{ flex: 1 }}
              onClick={() => setPlan('daily_free')}
            >
              每日解读日报（晚 8 点）
            </button>
            <button
              type="button"
              className={plan === 'weekly' ? 'active' : ''}
              style={{ flex: 1 }}
              onClick={() => setPlan('weekly')}
            >
              仅收周六周报
            </button>
          </div>

          <input
            type="email"
            className="dl-input"
            placeholder="输入你的常用邮箱"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          {err && <div style={{ color: 'var(--rose)', fontSize: 13 }}>{err}</div>}

          <button type="submit" className="dl-btn rose" disabled={loading}>
            {loading ? '提交中...' : '立即免费订阅'}
          </button>
        </form>
      </div>
    </div>
  );
}
