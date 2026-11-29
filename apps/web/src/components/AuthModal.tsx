import React, { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { GoogleSignInButton } from './GoogleSignInButton';

export function AuthModal() {
  const { authModalOpen, authModalTab, authConfig, closeAuthModal, login, loginWithGoogle, register } = useApp();
  const [tab, setTab] = useState<'login' | 'register'>(authModalTab);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googlePending, setGooglePending] = useState(false);

  useEffect(() => {
    setTab(authModalTab);
    setError('');
    setSubmitting(false);
    setGooglePending(false);
  }, [authModalTab, authModalOpen]);

  if (!authModalOpen) return null;

  const busy = submitting || googlePending;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError('');
    setSubmitting(true);
    try {
      if (tab === 'login') {
        await login(email, password);
      } else {
        await register(email, password, name);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleCredential = async (credential: string) => {
    if (busy) return;
    setError('');
    setGooglePending(true);
    try {
      await loginWithGoogle(credential);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setGooglePending(false);
    }
  };

  const quickFill = (demoEmail: string, demoPwd: string) => {
    setTab('login');
    setEmail(demoEmail);
    setPassword(demoPwd);
    setError('');
  };

  return (
    <div className="dl-backdrop" onClick={closeAuthModal}>
      <div className="dl-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="账号登录">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', color: 'var(--ink-3)' }}>ACCOUNT</div>
            <h2 style={{ margin: '2px 0 0', fontSize: 21 }}>{tab === 'login' ? '登录 Diulire.AI' : '免费注册账号'}</h2>
          </div>
          <button type="button" className="dl-icon-btn" onClick={closeAuthModal} aria-label="关闭">
            <X size={18} />
          </button>
        </div>

        <div className="dl-seg" style={{ width: '100%', marginBottom: 14 }}>
          <button type="button" className={tab === 'login' ? 'active' : ''} style={{ flex: 1 }} onClick={() => setTab('login')}>
            登录
          </button>
          <button type="button" className={tab === 'register' ? 'active' : ''} style={{ flex: 1 }} onClick={() => setTab('register')}>
            注册（免费）
          </button>
        </div>

        <div
          style={{
            padding: '10px 12px',
            borderRadius: 12,
            background: 'var(--bg-2)',
            fontSize: 12.5,
            color: 'var(--ink-2)',
            marginBottom: 16,
            display: 'grid',
            gap: 4,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Check size={13} color="var(--ok)" />
            <span>免费账号就能用：收藏文章 · 划线笔记 · 阅读进度同步</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Check size={13} color="var(--ok)" />
            <span>以后升级会员，权益自动挂到这个账号上</span>
          </div>
        </div>

        <GoogleSignInButton
          clientId={authConfig.google_client_id}
          mode={tab}
          disabled={busy}
          onCredential={handleGoogleCredential}
          onError={(msg) => setError(msg)}
        />
        {googlePending && (
          <div style={{ marginTop: 8, textAlign: 'center', fontSize: 12.5, color: 'var(--ink-2)' }}>
            正在验证 Google 账号...
          </div>
        )}

        <div className="dl-auth-divider" aria-hidden="true">
          <span>{tab === 'login' ? '或使用邮箱登录' : '或使用邮箱注册'}</span>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 12 }}>
          {tab === 'register' && (
            <label className="dl-field" htmlFor="auth-name">
              昵称
              <input
                id="auth-name"
                name="name"
                className="dl-input"
                type="text"
                autoComplete="name"
                enterKeyHint="next"
                placeholder="怎么称呼你"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </label>
          )}
          <label className="dl-field" htmlFor="auth-email">
            邮箱
            <input
              id="auth-email"
              name="email"
              className="dl-input"
              type="email"
              autoComplete="username"
              spellCheck={false}
              enterKeyHint="next"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          <label className="dl-field" htmlFor="auth-password">
            密码
            <input
              id="auth-password"
              name="password"
              className="dl-input"
              type="password"
              autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
              enterKeyHint="done"
              placeholder="至少 6 位密码"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </label>

          {error && (
            <div role="alert" style={{ color: 'var(--rose)', fontSize: 13 }}>
              {error}
            </div>
          )}

          <button type="submit" className="dl-btn rose" disabled={busy} style={{ width: '100%', marginTop: 4 }}>
            {submitting ? '提交中...' : tab === 'login' ? '登录' : '创建免费账号'}
          </button>
        </form>

        <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--line)', fontSize: 12, color: 'var(--ink-3)' }}>
          <div style={{ marginBottom: 8 }}>演示账号（点击快速填充）：</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="dl-btn sec sm" onClick={() => quickFill('member@diulire.ai', 'member123456')}>
              年卡会员体验
            </button>
            <button type="button" className="dl-btn sec sm" onClick={() => quickFill('admin@diulire.ai', 'admin123456')}>
              管理员账号
            </button>
            <button type="button" className="dl-btn sec sm" onClick={() => quickFill('reader@diulire.ai', 'reader123456')}>
              免费读者账号
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
