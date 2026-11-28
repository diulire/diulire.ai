import React, { useEffect, useRef, useState } from 'react';
import type { AuthProviderConfig, UserProfile } from '@diulire/shared';
import { adminFetch, setAdminToken } from '../lib/api';

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
          }) => void;
          renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
        };
      };
    };
  }
}

export function LoginPage({ onSuccess }: { onSuccess: (user: UserProfile) => void }) {
  const [email, setEmail] = useState('admin@diulire.ai');
  const [password, setPassword] = useState('admin123456');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleClientId, setGoogleClientId] = useState<string | null>(null);
  const googleBtnRef = useRef<HTMLDivElement | null>(null);

  const handleAuthSuccess = (res: { token: string; user: UserProfile }) => {
    if (res.user.role !== 'admin' && res.user.role !== 'editor') {
      setError('当前账号没有管理后台权限，请使用管理员账号登录。');
      return;
    }
    setAdminToken(res.token);
    onSuccess(res.user);
  };

  useEffect(() => {
    adminFetch<AuthProviderConfig>('/auth/config')
      .then((cfg) => setGoogleClientId(cfg.google_client_id || null))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!googleClientId || !googleBtnRef.current) return;
    let cancelled = false;

    const mountBtn = () => {
      if (cancelled || !googleBtnRef.current || !window.google?.accounts?.id) return;
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (response) => {
          if (!response.credential) return;
          setError('');
          setLoading(true);
          try {
            const res = await adminFetch<{ token: string; user: UserProfile }>('/auth/google', {
              method: 'POST',
              body: JSON.stringify({ credential: response.credential }),
            });
            handleAuthSuccess(res);
          } catch (err) {
            setError((err as Error).message);
          } finally {
            setLoading(false);
          }
        },
      });
      googleBtnRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        type: 'standard',
        theme: 'outline',
        size: 'large',
        text: 'signin_with',
        width: 342,
        locale: 'zh_CN',
      });
    };

    if (window.google?.accounts?.id) {
      mountBtn();
    } else {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = mountBtn;
      document.head.appendChild(script);
    }

    return () => {
      cancelled = true;
    };
  }, [googleClientId]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await adminFetch<{ token: string; user: UserProfile }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      handleAuthSuccess(res);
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

        {googleClientId && (
          <div style={{ marginBottom: 14 }}>
            <div ref={googleBtnRef} style={{ display: 'flex', justifyContent: 'center', minHeight: 40 }} />
            <div style={{ textAlign: 'center', fontSize: 12, color: 'var(--ink-3)', margin: '12px 0 4px' }}>
              或使用管理员邮箱登录
            </div>
          </div>
        )}

        <form onSubmit={submit} style={{ display: 'grid', gap: 13 }}>
          <label className="adm-field" htmlFor="admin-email">
            管理员邮箱
            <input
              id="admin-email"
              name="email"
              className="adm-input"
              type="email"
              autoComplete="username"
              spellCheck={false}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          <label className="adm-field" htmlFor="admin-password">
            密码
            <input
              id="admin-password"
              name="password"
              className="adm-input"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </label>
          {error && (
            <div role="alert" style={{ color: 'var(--danger)', fontSize: 13 }}>
              {error}
            </div>
          )}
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
