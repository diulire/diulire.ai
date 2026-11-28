import React, { useEffect, useState } from 'react';
import { HashRouter, NavLink, Route, Routes } from 'react-router-dom';
import {
  BookOpen,
  CalendarDays,
  ExternalLink,
  Headphones,
  LayoutDashboard,
  LogOut,
  Menu,
  Newspaper,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import type { UserProfile } from '@diulire/shared';
import { adminFetch, getAdminToken, setAdminToken } from './lib/api';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { ArticlesPage } from './pages/ArticlesPage';
import { DailyPage } from './pages/DailyPage';
import { WeeklyTopicsPage } from './pages/WeeklyTopicsPage';
import { MediaStudioPage } from './pages/MediaStudioPage';
import { OperationsPage } from './pages/OperationsPage';
import { PipelinePage } from './pages/PipelinePage';

export function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [checking, setChecking] = useState(true);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 3000);
  };

  useEffect(() => {
    if (!getAdminToken()) {
      setChecking(false);
      return;
    }
    adminFetch<{ user: UserProfile }>('/auth/me')
      .then((res) => {
        if (res.user.role === 'admin' || res.user.role === 'editor') {
          setUser(res.user);
        } else {
          setAdminToken(null);
        }
      })
      .catch(() => setAdminToken(null))
      .finally(() => setChecking(false));
  }, []);

  if (checking) {
    return <div style={{ padding: 48, color: 'var(--ink-3)' }}>正在验证管理后台会话...</div>;
  }

  if (!user) {
    return <LoginPage onSuccess={(u) => setUser(u)} />;
  }

  return (
    <HashRouter>
      <div className="adm-shell">
        {mobileNavOpen && <div className="adm-overlay" onClick={() => setMobileNavOpen(false)} />}
        <aside className={`adm-side ${mobileNavOpen ? 'open' : ''}`}>
          <div className="adm-brand" style={{ justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="adm-brand-badge">D</span>
              <div>
                <div>Diulire.AI</div>
                <div style={{ fontSize: 11, fontWeight: 500, color: 'var(--ink-3)' }}>Admin CMS</div>
              </div>
            </div>
            <button type="button" className="adm-mobile-only" onClick={() => setMobileNavOpen(false)} aria-label="关闭菜单">
              <X size={18} />
            </button>
          </div>

          <nav className="adm-nav" onClick={(e) => { if ((e.target as HTMLElement).closest('a')) setMobileNavOpen(false); }}>
            <div className="adm-nav-sec">总览</div>
            <NavLink to="/" end className={({ isActive }) => `adm-nav-item ${isActive ? 'active' : ''}`}>
              <LayoutDashboard size={16} /> 数据概览
            </NavLink>

            <div className="adm-nav-sec">内容生产</div>
            <NavLink to="/pipeline" className={({ isActive }) => `adm-nav-item ${isActive ? 'active' : ''}`}>
              <Sparkles size={16} /> 自动采集与审稿
            </NavLink>
            <NavLink to="/articles" className={({ isActive }) => `adm-nav-item ${isActive ? 'active' : ''}`}>
              <BookOpen size={16} /> AI 解读管理
            </NavLink>
            <NavLink to="/daily" className={({ isActive }) => `adm-nav-item ${isActive ? 'active' : ''}`}>
              <Newspaper size={16} /> 每日日报
            </NavLink>
            <NavLink to="/weekly" className={({ isActive }) => `adm-nav-item ${isActive ? 'active' : ''}`}>
              <CalendarDays size={16} /> 周报与专题
            </NavLink>
            <NavLink to="/media" className={({ isActive }) => `adm-nav-item ${isActive ? 'active' : ''}`}>
              <Headphones size={16} /> 播客·灵感·出品
            </NavLink>

            <div className="adm-nav-sec">运营管理</div>
            <NavLink to="/operations" className={({ isActive }) => `adm-nav-item ${isActive ? 'active' : ''}`}>
              <Settings size={16} /> 工单·用户·配置
            </NavLink>
          </nav>

          <div className="adm-side-foot">
            <a href="http://localhost:5173" target="_blank" rel="noreferrer" className="adm-btn sec sm">
              查看 Web 主站 <ExternalLink size={12} />
            </a>
            <button
              type="button"
              className="adm-btn sec sm"
              onClick={() => {
                setAdminToken(null);
                setUser(null);
              }}
            >
              <LogOut size={13} /> 退出 ({user.name})
            </button>
          </div>
        </aside>

        <div className="adm-main">
          <header className="adm-topbar">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <button type="button" className="adm-mobile-only" onClick={() => setMobileNavOpen(true)} aria-label="打开菜单">
                <Menu size={18} />
              </button>
              <div style={{ fontSize: 13, color: 'var(--ink-3)' }}>
                Diulire.AI 管理后台 · 实时直连 SQLite 数据库
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="adm-badge ok">{user.role.toUpperCase()}</span>
              <span style={{ fontSize: 13, fontWeight: 600 }}>{user.email}</span>
            </div>
          </header>

          <main className="adm-content">
            <Routes>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/pipeline" element={<PipelinePage onToast={showToast} />} />
              <Route path="/articles" element={<ArticlesPage onToast={showToast} />} />
              <Route path="/daily" element={<DailyPage onToast={showToast} />} />
              <Route path="/weekly" element={<WeeklyTopicsPage onToast={showToast} />} />
              <Route path="/media" element={<MediaStudioPage onToast={showToast} />} />
              <Route path="/operations" element={<OperationsPage onToast={showToast} />} />
              <Route path="*" element={<DashboardPage />} />
            </Routes>
          </main>
        </div>
      </div>
      {toastMsg && <div className="adm-toast">{toastMsg}</div>}
    </HashRouter>
  );
}
