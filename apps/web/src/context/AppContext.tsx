import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import type { AuthProviderConfig, PodcastEpisode, SiteSettings, UserProfile } from '@diulire/shared';
import { apiFetch, getStoredToken, setStoredToken } from '../lib/api';

export type ThemeMode = 'system' | 'light' | 'dark';

interface AppContextValue {
  user: UserProfile | null;
  authLoading: boolean;
  authConfig: AuthProviderConfig;
  setUser: (u: UserProfile | null) => void;
  login: (email: string, password: string) => Promise<void>;
  loginWithGoogle: (credential: string) => Promise<void>;
  register: (email: string, password: string, name: string) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;

  settings: Partial<SiteSettings>;
  todayBadgeCount: number;
  setTodayBadgeCount: (count: number) => void;
  theme: ThemeMode;
  setTheme: (mode: ThemeMode) => void;

  authModalOpen: boolean;
  openAuthModal: (tab?: 'login' | 'register') => void;
  closeAuthModal: () => void;
  authModalTab: 'login' | 'register';

  cmdkOpen: boolean;
  setCmdkOpen: (open: boolean) => void;

  subscribeModalOpen: boolean;
  setSubscribeModalOpen: (open: boolean) => void;

  activePodcast: PodcastEpisode | null;
  isPlaying: boolean;
  playProgress: number;
  playRate: number;
  playPodcast: (ep: PodcastEpisode) => void;
  togglePlay: () => void;
  setPlayRate: (rate: number) => void;
  seekPodcast: (pct: number) => void;
  closePlayer: () => void;

  toast: (msg: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authConfig, setAuthConfig] = useState<AuthProviderConfig>(() => {
    const envId = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();
    return { google_client_id: envId || null, google_enabled: Boolean(envId) };
  });
  const [settings, setSettings] = useState<Partial<SiteSettings>>({});
  const [todayBadgeCount, setTodayBadgeCount] = useState<number>(0);
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('diulire-theme');
    return saved === 'light' || saved === 'dark' ? saved : 'system';
  });

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'login' | 'register'>('login');
  const [cmdkOpen, setCmdkOpen] = useState(false);
  const [subscribeModalOpen, setSubscribeModalOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);

  // Podcast player state (simulated interactive timeline + soft chime)
  const [activePodcast, setActivePodcast] = useState<PodcastEpisode | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playProgress, setPlayProgress] = useState(0);
  const [playRate, setPlayRate] = useState(1);

  const toast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMsg(null), 3200);
  }, []);

  const applyTheme = useCallback((mode: ThemeMode) => {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const isDark = mode === 'dark' || (mode === 'system' && prefersDark);
    document.documentElement.classList.toggle('dark', isDark);
  }, []);

  const setTheme = useCallback(
    (mode: ThemeMode) => {
      setThemeState(mode);
      localStorage.setItem('diulire-theme', mode);
      applyTheme(mode);
    },
    [applyTheme]
  );

  useEffect(() => {
    applyTheme(theme);
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => {
      if (theme === 'system') applyTheme('system');
    };
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [theme, applyTheme]);

  // Global keyboard shortcut ⌘K / Ctrl+K
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdkOpen((v) => !v);
      }
      if (e.key === 'Escape') {
        setCmdkOpen(false);
        setAuthModalOpen(false);
        setSubscribeModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const refreshUser = useCallback(async () => {
    if (!getStoredToken()) {
      setUser(null);
      setAuthLoading(false);
      return;
    }
    try {
      const data = await apiFetch<{ user: UserProfile }>('/auth/me');
      setUser(data.user);
    } catch {
      setStoredToken(null);
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
    apiFetch<{ settings: SiteSettings }>('/settings')
      .then((d) => setSettings(d.settings))
      .catch(() => {});
    apiFetch<AuthProviderConfig>('/auth/config')
      .then((cfg) => {
        const envId = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();
        const clientId = cfg.google_client_id || envId || null;
        setAuthConfig({ google_client_id: clientId, google_enabled: Boolean(clientId) });
      })
      .catch(() => {});
  }, [refreshUser]);

  // Podcast progress timer
  useEffect(() => {
    if (!activePodcast || !isPlaying) return;
    const id = window.setInterval(() => {
      setPlayProgress((prev) => {
        if (prev >= 100) {
          setIsPlaying(false);
          return 100;
        }
        return Math.min(100, prev + 0.35 * playRate);
      });
    }, 500);
    return () => window.clearInterval(id);
  }, [activePodcast, isPlaying, playRate]);

  const playPodcast = useCallback(
    (ep: PodcastEpisode) => {
      if (activePodcast?.id === ep.id) {
        setIsPlaying((v) => !v);
      } else {
        setActivePodcast(ep);
        setPlayProgress(0);
        setIsPlaying(true);
        toast(`开始播放：EP.${ep.episode_no} ${ep.title.slice(0, 22)}...`);
      }
    },
    [activePodcast, toast]
  );

  const login = async (email: string, password: string) => {
    const data = await apiFetch<{ token: string; user: UserProfile }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setStoredToken(data.token);
    setUser(data.user);
    setAuthModalOpen(false);
    toast(`欢迎回来，${data.user.name}`);
  };

  const loginWithGoogle = async (credential: string) => {
    const data = await apiFetch<{ token: string; user: UserProfile; is_new_user?: boolean }>('/auth/google', {
      method: 'POST',
      body: JSON.stringify({ credential }),
    });
    setStoredToken(data.token);
    setUser(data.user);
    setAuthModalOpen(false);
    toast(data.is_new_user ? `欢迎加入 Diulire.AI，${data.user.name}` : `已通过 Google 登录，欢迎回来 ${data.user.name}`);
  };

  const register = async (email: string, password: string, name: string) => {
    const data = await apiFetch<{ token: string; user: UserProfile }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, name }),
    });
    setStoredToken(data.token);
    setUser(data.user);
    setAuthModalOpen(false);
    toast(`注册成功！欢迎加入 Diulire.AI`);
  };

  const logout = () => {
    window.google?.accounts?.id?.disableAutoSelect?.();
    setStoredToken(null);
    setUser(null);
    toast('已退出登录');
  };

  return (
    <AppContext.Provider
      value={{
        user,
        authLoading,
        authConfig,
        setUser,
        login,
        loginWithGoogle,
        register,
        logout,
        refreshUser,
        settings,
        todayBadgeCount,
        setTodayBadgeCount,
        theme,
        setTheme,
        authModalOpen,
        authModalTab,
        openAuthModal: (tab = 'login') => {
          setAuthModalTab(tab);
          setAuthModalOpen(true);
        },
        closeAuthModal: () => setAuthModalOpen(false),
        cmdkOpen,
        setCmdkOpen,
        subscribeModalOpen,
        setSubscribeModalOpen,
        activePodcast,
        isPlaying,
        playProgress,
        playRate,
        playPodcast,
        togglePlay: () => setIsPlaying((v) => !v),
        setPlayRate,
        seekPodcast: (pct: number) => setPlayProgress(Math.max(0, Math.min(100, pct))),
        closePlayer: () => {
          setIsPlaying(false);
          setActivePodcast(null);
        },
        toast,
      }}
    >
      {children}
      {toastMsg && <div className="dl-toast">{toastMsg}</div>}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
