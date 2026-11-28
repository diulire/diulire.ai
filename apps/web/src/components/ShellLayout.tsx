import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  BookMarked,
  BookOpen,
  Building2,
  CalendarDays,
  Compass,
  Crown,
  GraduationCap,
  Headphones,
  Home,
  Layers,
  Menu,
  MessageSquareText,
  Moon,
  Newspaper,
  PanelLeftClose,
  PanelLeftOpen,
  Pause,
  Play,
  Search,
  Sparkles,
  Sun,
  Monitor,
  Wrench,
  X,
  LogOut,
  ExternalLink,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

const ROUTE_TITLES: Record<string, string> = {
  '/': '今天',
  '/jiedu': 'AI 解读',
  '/daily': '我的日报',
  '/weekly': 'Diulire 周报',
  '/topics': '专题',
  '/podcast': '播客',
  '/tutorials': '教程与课程',
  '/inspirations': '灵感库',
  '/studio': 'Diulire 出品',
  '/enterprise': '企业 AI 化',
  '/ask': '问 Diulire',
  '/shelf': '书架',
  '/membership': '会员计划',
};

export function ShellLayout({ children }: { children: React.ReactNode }) {
  const {
    user,
    logout,
    settings,
    todayBadgeCount,
    theme,
    setTheme,
    openAuthModal,
    setCmdkOpen,
    setSubscribeModalOpen,
    activePodcast,
    isPlaying,
    playProgress,
    playRate,
    togglePlay,
    setPlayRate,
    seekPodcast,
    closePlayer,
  } = useApp();

  const location = useLocation();
  const [folded, setFolded] = useState(() => localStorage.getItem('diulire-side-fold') === '1');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [avatarLoadError, setAvatarLoadError] = useState(false);

  useEffect(() => {
    setAvatarLoadError(false);
  }, [user?.avatar_url]);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === '\\') {
        e.preventDefault();
        setFolded((prev) => {
          const next = !prev;
          localStorage.setItem('diulire-side-fold', next ? '1' : '0');
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const toggleFold = () => {
    setFolded((prev) => {
      const next = !prev;
      localStorage.setItem('diulire-side-fold', next ? '1' : '0');
      return next;
    });
  };

  const currentLabel =
    ROUTE_TITLES[location.pathname] ||
    (location.pathname.startsWith('/article/')
      ? '解读全文'
      : location.pathname.startsWith('/weekly/')
        ? 'Diulire 周报'
        : location.pathname.startsWith('/topics/')
          ? '专题路线'
          : '探索');

  const cycleTheme = () => {
    if (theme === 'system') setTheme('light');
    else if (theme === 'light') setTheme('dark');
    else setTheme('system');
  };

  return (
    <div className={`dl-shell ${folded ? 'folded' : ''}`}>
      <div className={`dl-side-overlay ${mobileOpen ? 'open' : ''}`} onClick={() => setMobileOpen(false)} />

      {/* LEFT SIDEBAR */}
      <aside className={`dl-side ${mobileOpen ? 'open' : ''}`} aria-label="主导航">
        <div className="dl-side-top">
          <Link to="/" className="dl-brand" aria-label="Diulire.AI 首页" onClick={() => setMobileOpen(false)}>
            <span className="dl-brand-mark">D</span>
            <span className="dl-brand-text">Diulire.AI</span>
          </Link>

          <button
            type="button"
            className="dl-icon-btn dl-desktop-fold-btn"
            onClick={toggleFold}
            title={folded ? '展开侧栏 (⌘\\)' : '收起侧栏 (⌘\\)'}
            aria-label="切换侧栏"
          >
            {folded ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>

          <button
            type="button"
            className="dl-icon-btn dl-mobile-close-btn"
            onClick={() => setMobileOpen(false)}
            title="关闭导航栏"
            aria-label="关闭导航栏"
          >
            <X size={18} />
          </button>
        </div>

        <button
          type="button"
          className="dl-search-trigger"
          onClick={() => {
            setMobileOpen(false);
            setCmdkOpen(true);
          }}
          title="搜索或问 Diulire (⌘K)"
        >
          <Search size={15} />
          <span className="dl-search-text">搜索，或问 Diulire</span>
          <kbd className="dl-search-kbd">⌘K</kbd>
        </button>

        <nav className="dl-side-scroll" onClick={(e) => {
          if ((e.target as HTMLElement).closest('a')) {
            setMobileOpen(false);
          }
        }}>
          <NavLink to="/" end className={({ isActive }) => `dl-nav-item ${isActive ? 'active' : ''}`} title="今天">
            <Home size={16} />
            <span className="dl-nav-label">今天</span>
            {todayBadgeCount > 0 && <span className="dl-pill-rose">+{todayBadgeCount}</span>}
          </NavLink>

          <NavLink to="/membership" className={({ isActive }) => `dl-nav-item ${isActive ? 'active' : ''}`} title="会员计划">
            <Crown size={16} />
            <span className="dl-nav-label">会员计划</span>
            {user?.membership_tier && user.membership_tier !== 'free' && <span className="dl-pill-gold">VIP</span>}
          </NavLink>

          <div className="dl-nav-group">我的</div>
          <NavLink to="/daily" className={({ isActive }) => `dl-nav-item ${isActive ? 'active' : ''}`} title="我的日报">
            <Newspaper size={16} />
            <span className="dl-nav-label">我的日报</span>
            <span className="dl-pill-ok">免费</span>
          </NavLink>
          <NavLink to="/shelf" className={({ isActive }) => `dl-nav-item ${isActive ? 'active' : ''}`} title="书架">
            <BookMarked size={16} />
            <span className="dl-nav-label">书架</span>
            <span className="dl-nav-meta">收藏·笔记</span>
          </NavLink>
          <NavLink to="/ask" className={({ isActive }) => `dl-nav-item ${isActive ? 'active' : ''}`} title="问 Diulire">
            <MessageSquareText size={16} />
            <span className="dl-nav-label">问 Diulire</span>
          </NavLink>

          <div className="dl-nav-group">每天更新</div>
          <NavLink to="/jiedu" className={({ isActive }) => `dl-nav-item ${isActive ? 'active' : ''}`} title="AI 解读">
            <BookOpen size={16} />
            <span className="dl-nav-label">AI 解读</span>
          </NavLink>
          <NavLink to="/weekly" className={({ isActive }) => `dl-nav-item ${isActive ? 'active' : ''}`} title="周报">
            <CalendarDays size={16} />
            <span className="dl-nav-label">周报</span>
            <span className="dl-nav-meta">W47</span>
          </NavLink>
          <NavLink to="/topics" className={({ isActive }) => `dl-nav-item ${isActive ? 'active' : ''}`} title="专题">
            <Layers size={16} />
            <span className="dl-nav-label">专题</span>
          </NavLink>
          <NavLink to="/podcast" className={({ isActive }) => `dl-nav-item ${isActive ? 'active' : ''}`} title="播客">
            <Headphones size={16} />
            <span className="dl-nav-label">播客</span>
          </NavLink>

          <div className="dl-nav-group">学与做</div>
          <NavLink to="/tutorials" className={({ isActive }) => `dl-nav-item ${isActive ? 'active' : ''}`} title="教程与课程">
            <GraduationCap size={16} />
            <span className="dl-nav-label">教程与课程</span>
          </NavLink>
          <NavLink to="/inspirations" className={({ isActive }) => `dl-nav-item ${isActive ? 'active' : ''}`} title="灵感库">
            <Sparkles size={16} />
            <span className="dl-nav-label">灵感库</span>
            <span className="dl-pill-gold">新</span>
          </NavLink>
          <NavLink to="/studio" className={({ isActive }) => `dl-nav-item ${isActive ? 'active' : ''}`} title="Diulire 出品">
            <Wrench size={16} />
            <span className="dl-nav-label">Diulire 出品</span>
          </NavLink>

          <div className="dl-nav-group">找合作</div>
          <NavLink to="/enterprise" className={({ isActive }) => `dl-nav-item ${isActive ? 'active' : ''}`} title="企业 AI 化">
            <Building2 size={16} />
            <span className="dl-nav-label">企业 AI 化</span>
          </NavLink>

          {/* Sidebar Newsletter Promo Card */}
          <div className="dl-side-card">
            <h4>别靠刷到。</h4>
            <p>订阅解读日报，每晚 20:00 一封信，当天的新解读都在里面。</p>
            <button type="button" className="dl-btn rose sm" style={{ width: '100%' }} onClick={() => setSubscribeModalOpen(true)}>
              免费订阅
            </button>
          </div>
        </nav>

        <div className="dl-side-foot">
          {user ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Link to="/shelf" className="dl-user-btn" style={{ flex: 1, minWidth: 0 }}>
                <span className="dl-avatar">
                  {user.avatar_url && !avatarLoadError ? (
                    <img
                      src={user.avatar_url}
                      alt={user.name}
                      referrerPolicy="no-referrer"
                      className="dl-avatar-img"
                      onError={() => setAvatarLoadError(true)}
                    />
                  ) : (
                    user.name.slice(0, 1).toUpperCase()
                  )}
                </span>
                <div className="dl-side-foot-extra" style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {user.name}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--ink-3)' }}>
                    {user.membership_tier === 'free' ? '免费账号' : user.membership_tier === 'yearly' ? '年度会员' : '月度会员'}
                  </div>
                </div>
              </Link>
              {!folded && (
                <button type="button" className="dl-icon-btn" onClick={logout} title="退出登录" aria-label="退出登录">
                  <LogOut size={15} />
                </button>
              )}
            </div>
          ) : (
            <button type="button" className="dl-user-btn" onClick={() => openAuthModal('login')}>
              <span className="dl-avatar">
                <Compass size={14} />
              </span>
              <div className="dl-side-foot-extra">
                <div style={{ fontSize: 13, fontWeight: 600 }}>登录 / 免费注册</div>
                <div style={{ fontSize: 11, color: 'var(--ink-3)' }}>收藏、阅读进度跨设备同步</div>
              </div>
            </button>
          )}
        </div>
      </aside>

      {/* TOP BAR */}
      <header className="dl-topbar">
        <div className="dl-breadcrumb">
          <button
            type="button"
            className="dl-icon-btn dl-mobile-menu-btn"
            onClick={() => setMobileOpen(true)}
            aria-label="打开菜单"
          >
            <Menu size={18} />
          </button>
          <Link to="/" style={{ fontWeight: 600 }}>
            Diulire.AI
          </Link>
          <span>/</span>
          <strong>{currentLabel}</strong>
        </div>

        <div className="dl-topbar-actions">
          <button
            type="button"
            className="dl-btn sec sm"
            onClick={cycleTheme}
            title="切换外观主题（跟随系统 / 浅色 / 深色）"
          >
            {theme === 'dark' ? <Moon size={14} /> : theme === 'light' ? <Sun size={14} /> : <Monitor size={14} />}
            <span>{theme === 'dark' ? '深色' : theme === 'light' ? '浅色' : '跟随系统'}</span>
          </button>

          <button type="button" className="dl-btn sec sm" onClick={() => setSubscribeModalOpen(true)}>
            订阅
          </button>

          {user?.role === 'admin' && (
            <a
              href="http://localhost:5174"
              target="_blank"
              rel="noreferrer"
              className="dl-btn sec sm"
              title="打开 Admin 管理后台"
            >
              <span>后台</span>
              <ExternalLink size={12} />
            </a>
          )}

          {!user ? (
            <button type="button" className="dl-btn sm" onClick={() => openAuthModal('login')}>
              登录
            </button>
          ) : (
            <Link to="/membership" className="dl-btn rose sm">
              {user.membership_tier === 'free' ? '升级会员' : '会员权益'}
            </Link>
          )}
        </div>
      </header>

      {/* MAIN CONTENT */}
      <main>{children}</main>

      {/* FOOTER */}
      <footer className="dl-footer">
        <div className="dl-wrap">
          <div className="dl-footer-grid">
            <div>
              <div className="dl-brand" style={{ marginBottom: 10 }}>
                <span className="dl-brand-mark">D</span>
                <span>{settings.site_name || 'Diulire.AI'}</span>
              </div>
              <p style={{ margin: '0 0 8px', color: 'var(--ink)', fontWeight: 500 }}>
                {settings.tagline || '每天替你读完全球 AI，再陪你把它用起来。'}
              </p>
              <p style={{ margin: 0, fontSize: 12.5, color: 'var(--ink-3)' }}>
                {settings.motto || '真实为底 · 讲透为骨 · 人话为形 · 朋友感为声'}
              </p>
            </div>
            <div>
              <h5>每天更新</h5>
              <ul>
                <li><Link to="/jiedu">AI 解读</Link></li>
                <li><Link to="/daily">我的日报</Link></li>
                <li><Link to="/weekly">Diulire 周报</Link></li>
                <li><Link to="/topics">专题路线</Link></li>
                <li><Link to="/podcast">双人播客</Link></li>
              </ul>
            </div>
            <div>
              <h5>学与做</h5>
              <ul>
                <li><Link to="/tutorials">教程与课程</Link></li>
                <li><Link to="/inspirations">灵感库</Link></li>
                <li><Link to="/studio">Diulire 出品</Link></li>
                <li><Link to="/ask">问 Diulire</Link></li>
                <li><Link to="/shelf">个人书架</Link></li>
              </ul>
            </div>
            <div>
              <h5>合作与订阅</h5>
              <ul>
                <li><Link to="/enterprise">企业 AI 化 · FDE</Link></li>
                <li><Link to="/membership">会员计划</Link></li>
                <li><a href="/rss.xml" target="_blank" rel="noreferrer">RSS 订阅源</a></li>
                <li><a href="/podcast.xml" target="_blank" rel="noreferrer">播客 XML 源</a></li>
              </ul>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 12,
              paddingTop: 20,
              borderTop: '1px solid var(--line)',
              fontSize: 12.5,
              color: 'var(--ink-3)',
            }}
          >
            <span>© 2026 Diulire.AI · 保持好奇，继续创造</span>
            <span>Web 前端 · Admin 管理后台 · Node/SQLite 服务端全栈架构</span>
          </div>
        </div>
      </footer>

      {/* PERSISTENT MINI PODCAST PLAYER */}
      {activePodcast && (
        <div className="dl-mini-player" role="region" aria-label="播客播放器">
          <button
            type="button"
            onClick={togglePlay}
            style={{
              width: 36,
              height: 36,
              borderRadius: 999,
              background: 'var(--rose)',
              color: '#fff',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
            aria-label={isPlaying ? '暂停' : '播放'}
          >
            {isPlaying ? <Pause size={16} /> : <Play size={16} />}
          </button>

          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              EP.{activePodcast.episode_no} · {activePodcast.title}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 4 }}>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(playProgress)}
                onChange={(e) => seekPodcast(Number(e.target.value))}
                style={{ flex: 1, accentColor: '#e54873', height: 4 }}
                aria-label="播放进度"
              />
              <span style={{ fontSize: 11, opacity: 0.75, fontFamily: 'var(--font-mono)' }}>{activePodcast.duration}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setPlayRate(playRate === 1 ? 1.25 : playRate === 1.25 ? 1.5 : playRate === 1.5 ? 2 : 1)}
            style={{
              fontSize: 11.5,
              fontFamily: 'var(--font-mono)',
              padding: '3px 7px',
              borderRadius: 6,
              background: 'rgba(255,255,255,0.14)',
              color: 'inherit',
            }}
          >
            {playRate}x
          </button>

          <button type="button" onClick={closePlayer} aria-label="关闭播放器" style={{ opacity: 0.75 }}>
            <X size={16} />
          </button>
        </div>
      )}

      {/* MOBILE BOTTOM TABS */}
      <nav className="dl-mobile-bottom" aria-label="快捷导航">
        <NavLink to="/" end className={({ isActive }) => `dl-mobile-tab ${isActive ? 'active' : ''}`}>
          <Home size={18} />
          <span>今天</span>
        </NavLink>
        <NavLink to="/jiedu" className={({ isActive }) => `dl-mobile-tab ${isActive ? 'active' : ''}`}>
          <BookOpen size={18} />
          <span>解读</span>
        </NavLink>
        <NavLink to="/ask" className={({ isActive }) => `dl-mobile-tab ${isActive ? 'active' : ''}`}>
          <MessageSquareText size={18} />
          <span>问 AI</span>
        </NavLink>
        <NavLink to="/daily" className={({ isActive }) => `dl-mobile-tab ${isActive ? 'active' : ''}`}>
          <Newspaper size={18} />
          <span>日报</span>
        </NavLink>
        <NavLink to="/shelf" className={({ isActive }) => `dl-mobile-tab ${isActive ? 'active' : ''}`}>
          <BookMarked size={18} />
          <span>书架</span>
        </NavLink>
      </nav>
    </div>
  );
}
