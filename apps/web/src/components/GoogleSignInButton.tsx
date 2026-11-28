import React, { useEffect, useRef, useState } from 'react';

interface GoogleCredentialResponse {
  credential?: string;
}

interface GoogleAccountsId {
  initialize: (config: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
  }) => void;
  renderButton: (
    parent: HTMLElement,
    options: {
      type?: 'standard' | 'icon';
      theme?: 'outline' | 'filled_blue' | 'filled_black';
      size?: 'large' | 'medium' | 'small';
      text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
      shape?: 'rectangular' | 'pill' | 'circle' | 'square';
      logo_alignment?: 'left' | 'center';
      width?: number;
      locale?: string;
    }
  ) => void;
  disableAutoSelect?: () => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsId;
      };
    };
  }
}

let gsiScriptPromise: Promise<void> | null = null;

function loadGoogleIdentityScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'));
  if (window.google?.accounts?.id) return Promise.resolve();
  if (gsiScriptPromise) return gsiScriptPromise;

  gsiScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-google-gsi="1"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('无法加载 Google 登录脚本')), { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.dataset.googleGsi = '1';
    script.onload = () => resolve();
    script.onerror = () => {
      gsiScriptPromise = null;
      reject(new Error('无法加载 Google 登录服务，请检查网络环境'));
    };
    document.head.appendChild(script);
  });

  return gsiScriptPromise;
}

function GoogleLogoSvg() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.33-1.58-5.04-3.7H.96v2.33A9 9 0 0 0 9 18z"
      />
      <path
        fill="#FBBC05"
        d="M3.96 10.72A5.4 5.4 0 0 1 3.68 9c0-.6.1-1.18.28-1.72V4.95H.96A9 9 0 0 0 0 9c0 1.45.35 2.82.96 4.05l3-2.33z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58C13.46.9 11.43 0 9 0A9 9 0 0 0 .96 4.95l3 2.33C4.67 5.16 6.66 3.58 9 3.58z"
      />
    </svg>
  );
}

interface GoogleSignInButtonProps {
  clientId: string | null;
  mode?: 'login' | 'register';
  disabled?: boolean;
  onCredential: (credential: string) => void;
  onError: (message: string) => void;
}

export function GoogleSignInButton({
  clientId,
  mode = 'login',
  disabled = false,
  onCredential,
  onError,
}: GoogleSignInButtonProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onCredentialRef = useRef(onCredential);
  const onErrorRef = useRef(onError);
  const [sdkReady, setSdkReady] = useState(false);
  const [sdkFailed, setSdkFailed] = useState(false);

  onCredentialRef.current = onCredential;
  onErrorRef.current = onError;

  useEffect(() => {
    if (!clientId) {
      setSdkReady(false);
      setSdkFailed(false);
      return;
    }

    let cancelled = false;
    setSdkFailed(false);

    loadGoogleIdentityScript()
      .then(() => {
        if (cancelled) return;
        const gsi = window.google?.accounts?.id;
        const container = containerRef.current;
        if (!gsi || !container) return;

        gsi.initialize({
          client_id: clientId,
          callback: (response) => {
            if (response.credential) {
              onCredentialRef.current(response.credential);
            } else {
              onErrorRef.current('未获取到 Google 授权凭据，请重试');
            }
          },
          auto_select: false,
          cancel_on_tap_outside: true,
        });

        container.innerHTML = '';
        const isDark = document.documentElement.classList.contains('dark');
        const width = Math.min(392, Math.max(240, Math.floor(container.clientWidth || 360)));

        gsi.renderButton(container, {
          type: 'standard',
          theme: isDark ? 'filled_black' : 'outline',
          size: 'large',
          text: mode === 'register' ? 'signup_with' : 'continue_with',
          shape: 'rectangular',
          logo_alignment: 'left',
          width,
          locale: 'zh_CN',
        });
        setSdkReady(true);
      })
      .catch((err) => {
        if (cancelled) return;
        setSdkFailed(true);
        setSdkReady(false);
        onErrorRef.current((err as Error).message || '无法加载 Google 登录服务');
      });

    return () => {
      cancelled = true;
    };
  }, [clientId, mode]);

  if (!clientId) {
    return (
      <button
        type="button"
        className="dl-google-fallback-btn"
        disabled={disabled}
        onClick={() =>
          onError('尚未配置 GOOGLE_CLIENT_ID：请复制根目录 .env.example 为 .env，填入 Google OAuth Client ID 后重启后端。')
        }
      >
        <GoogleLogoSvg />
        <span>{mode === 'register' ? '使用 Google 账号注册' : '使用 Google 账号继续'}</span>
      </button>
    );
  }

  return (
    <div
      style={{
        width: '100%',
        opacity: disabled ? 0.6 : 1,
        pointerEvents: disabled ? 'none' : 'auto',
      }}
    >
      <div
        ref={containerRef}
        style={{
          width: '100%',
          minHeight: 40,
          display: sdkFailed ? 'none' : 'flex',
          justifyContent: 'center',
        }}
      />
      {!sdkReady && !sdkFailed && (
        <div style={{ fontSize: 12, color: 'var(--ink-3)', textAlign: 'center', marginTop: 4 }}>
          正在加载 Google 登录按钮...
        </div>
      )}
      {sdkFailed && (
        <button
          type="button"
          className="dl-google-fallback-btn"
          onClick={() => onError('无法连接到 Google 登录服务，请确认网络可访问 accounts.google.com 后刷新重试。')}
        >
          <GoogleLogoSvg />
          <span>Google 登录服务暂不可达</span>
        </button>
      )}
    </div>
  );
}
