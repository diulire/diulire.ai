import React, { useState } from 'react';
import type { UserProfile } from '@diulire/shared';
import { adminFetch, setAdminToken } from '../lib/api';

export function LoginPage({ onSuccess }: { onSuccess: (user: UserProfile) => void }) {
  const [email, setEmail] = useState('admin@diulire.ai');
  const [password, setPassword] = useState('admin123456');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await adminFetch<{ token: string; user: UserProfile }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      if (res.user.role !== 'admin' && res.user.role !== 'editor') {
        setError('当前账号没有管理后台权限，请使用管理员账号登录。');
        return;
      }
      setAdminToken(res.token);
      onSuccess(res.user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20 }}>
      <div className="adm-card" style={{ width: '100%', maxWidth: 400, padding: 28 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
          <span className="adm-brand-badge">D</span>
          <div>
            <div style={{ fontWeight: 800, fontSize: 16 }}>Diulire.AI Admin</div>
            <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>内容编辑与运营管理后台</div>
          </div>
        </div>

        <form onSubmit={submit} style={{ display: 'grid', gap: 13 }}>
          <label className="adm-field">
            管理员邮箱
            <input className="adm-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          <label className="adm-field">
            密码
            <input className="adm-input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </label>
          {error && <div style={{ color: 'var(--danger)', fontSize: 13 }}>{error}</div>}
          <button type="submit" className="adm-btn rose" style={{ width: '100%', height: 40 }} disabled={loading}>
            {loading ? '登录中...' : '登录管理后台'}
          </button>
        </form>

        <div style={{ marginTop: 16, paddingTop: 12, borderTop: '1px solid var(--line)', fontSize: 12, color: 'var(--ink-3)' }}>
          默认管理员已自动填充：<code>admin@diulire.ai</code> / <code>admin123456</code>
        </div>
      </div>
    </div>
  );
}
