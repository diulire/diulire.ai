import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUp,
  BookMarked,
  Building2,
  CalendarDays,
  ChevronRight,
  Clock,
  Headphones,
  Lightbulb,
  MessageSquareText,
  Newspaper,
  Play,
  Sparkles,
  Wrench,
} from 'lucide-react';
import type {
  Article,
  DailyBrief,
  HomeTodaySummary,
  InspirationItem,
  PodcastEpisode,
  SiteSettings,
  StudioProduct,
  Topic,
  WeeklyIssue,
} from '@diulire/shared';
import { apiFetch, formatShortDate, resolveAssetUrl } from '../lib/api';
import { useApp } from '../context/AppContext';

const LAST_VISIT_KEY = 'diulire-last-home-visit';

interface HomeData {
  settings: Partial<SiteSettings>;
  stats: {
    total_articles: number;
    recent_new_count: number;
    total_podcasts: number;
    total_topics: number;
  };
  today: HomeTodaySummary;
  featured_article: Article | null;
  latest_articles: Article[];
  latest_daily: DailyBrief | null;
  latest_weekly: WeeklyIssue | null;
  latest_podcast: PodcastEpisode | null;
  topics: Topic[];
  studio_products: StudioProduct[];
  inspirations: InspirationItem[];
}

function formatSinceDeltaText(delta: HomeTodaySummary['since_delta'], totalArticles: number): string {
  if (!delta) {
    return `全站 ${totalArticles} 篇深度解读在线`;
  }
  const parts: string[] = [];
  if (delta.articles > 0) parts.push(`${delta.articles} 篇解读`);
  if (delta.inspirations > 0) parts.push(`${delta.inspirations} 件灵感`);
  if (delta.daily_items > 0) parts.push(`${delta.daily_items} 条日报`);
  if (parts.length === 0) {
    return '已是最新，暂无漏看';
  }
  return `比你上次来，多了 ${parts.join('、')}`;
}

function isNewSince(ts: string | undefined | null, sinceTs: string | null | undefined): boolean {
  if (!ts || !sinceTs) return false;
  return ts > sinceTs;
}

const HOME_ANCHORS = [
  { id: 'hx-cover', label: '今日看板' },
  { id: 'hx-read', label: '最新解读' },
  { id: 'hx-know', label: '日报与周报' },
  { id: 'hx-learn', label: '专题路线' },
  { id: 'hx-studio', label: '企业与出品' },
  { id: 'hx-ask', label: '问 Diulire' },
] as const;

export function HomePage() {
  const { user, playPodcast, setSubscribeModalOpen, setTodayBadgeCount } = useApp();
  const navigate = useNavigate();
  const [data, setData] = useState<HomeData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [askInput, setAskInput] = useState('');
  const [activeAnchor, setActiveAnchor] = useState<string>('hx-cover');
  const [showBackTop, setShowBackTop] = useState(false);
  const lastFetchedAtRef = useRef<number>(0);

  const loadHome = useCallback(
    (silent = false) => {
      if (!silent) setError(null);
      let sinceParam = '';
      try {
        const stored = localStorage.getItem(LAST_VISIT_KEY);
        if (stored) sinceParam = `?since=${encodeURIComponent(stored)}`;
      } catch {
        // ignore storage errors
      }

      apiFetch<HomeData>(`/home${sinceParam}`)
        .then((res) => {
          setData(res);
          lastFetchedAtRef.current = Date.now();
          const delta = res.today?.since_delta;
          const badgeCount = delta
            ? delta.articles + delta.inspirations + (delta.daily_items > 0 ? 1 : 0)
            : res.stats.recent_new_count;
          setTodayBadgeCount(badgeCount);
        })
        .catch((err: Error) => {
          if (!silent) setError(err.message || '加载失败');
        });
    },
    [setTodayBadgeCount]
  );

  useEffect(() => {
    loadHome(false);
    document.title = 'Diulire.AI · 今天 — 每天替你读完全球 AI';
  }, [loadHome]);

  // 页面停留 6 秒后更新上次访问时间，避免刷新瞬间丢失「比你上次来多了...」提示
  useEffect(() => {
    if (!data) return;
    const timer = window.setTimeout(() => {
      const nowIso = new Date().toISOString();
      try {
        localStorage.setItem(LAST_VISIT_KEY, nowIso);
      } catch {
        // ignore
      }
      if (user) {
        apiFetch('/home/ack', { method: 'POST' }).catch(() => {});
      }
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [data, user]);

  // 切回标签页时超过 60 秒自动静默拉取最新内容
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastFetchedAtRef.current > 60_000) {
        loadHome(true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [loadHome]);

  // 监听滚动更新右侧锚点高亮与回到顶部按钮
  useEffect(() => {
    const onScroll = () => {
      setShowBackTop(window.scrollY > 520);
      let current: string = HOME_ANCHORS[0].id;
      for (const a of HOME_ANCHORS) {
        const el = document.getElementById(a.id);
        if (el && el.getBoundingClientRect().top <= 160) {
          current = a.id;
        }
      }
      setActiveAnchor(current);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleQuickAsk = (e: React.FormEvent) => {
    e.preventDefault();
    if (!askInput.trim()) return;
    navigate(`/ask?q=${encodeURIComponent(askInput.trim())}`);
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  if (error) {
    return (
      <div className="dl-wrap" style={{ paddingTop: 64 }}>
        <div className="dl-card" style={{ padding: 28, textAlign: 'center' }}>
          <h3 style={{ margin: '0 0 8px' }}>暂时无法连接 Diulire.AI 后端服务</h3>
          <p style={{ margin: '0 0 16px', color: 'var(--ink-2)', fontSize: 14 }}>{error}</p>
          <button type="button" className="dl-btn rose sm" onClick={() => loadHome(false)}>
            重新加载
          </button>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="dl-wrap" style={{ paddingTop: 64, color: 'var(--ink-3)' }}>
        正在加载 Diulire.AI 今日解读...
      </div>
    );
  }

  const {
    today,
    featured_article,
    latest_articles,
    latest_daily,
    latest_weekly,
    latest_podcast,
    topics,
    studio_products,
    stats,
  } = data;

  const restArticles = latest_articles.filter((a) => a.id !== featured_article?.id).slice(0, 6);
  const rightArticles = today?.highlights?.latest_articles || restArticles.slice(0, 2);
  const topDailyItem = today?.highlights?.top_daily_item || latest_daily?.items?.[0] || null;
  const topInspiration = today?.highlights?.top_inspiration || data.inspirations?.[0] || null;
  const dailyHeadlines = latest_daily?.items || [];
  const dailyTotalCount = today?.highlights?.daily_total ?? dailyHeadlines.length;
  const sinceTs = today?.since_ts ?? null;
  const sendTimeLabel = data.settings.daily_send_time || '每晚 20:00';

  return (
    <div className="dl-wrap" style={{ paddingBottom: 40, position: 'relative' }}>
      {/* TODAY REAL-TIME BENTO HERO */}
      <section id="hx-cover" style={{ paddingTop: 22 }}>
        <article className="dl-today-bento" aria-label="Diulire.AI 今日看板">
          {/* Top Status Row */}
          <header className="dl-bento-top">
            <div className="dl-bento-date">
              <strong>{data.settings.site_name || 'Diulire.AI'} 今日</strong>
              <span aria-hidden="true">·</span>
              <span>{today.date_label}</span>
            </div>

            {today.updated_time_label && (
              <div className="dl-bento-live">
                <span className="dl-live-dot" aria-hidden="true" />
                <span>{today.updated_time_label} 已更新</span>
              </div>
            )}

            <div className="dl-bento-delta">
              {formatSinceDeltaText(today.since_delta ?? null, stats.total_articles)}
            </div>
          </header>

          {/* Main 2-Column Content */}
          <div className="dl-bento-body">
            {/* Left: Cover Story */}
            <div className="dl-bento-left">
              <div className="dl-bento-count-row">
                <span className="dl-bento-big-num">{today.today_articles_count}</span>
                <span className="dl-bento-count-label">
                  篇解读 · {today.is_today_daily ? '今天讲透' : '最近讲透'}
                </span>
              </div>

              {featured_article ? (
                <>
                  <div className="dl-bento-meta">
                    <span className="dl-bento-meta-dot" aria-hidden="true" />
                    <span>封面故事</span>
                    <span>·</span>
                    <span>{featured_article.category}</span>
                    <span>·</span>
                    <span>约 {featured_article.read_minutes} 分钟</span>
                    {isNewSince(featured_article.published_at, sinceTs) && (
                      <span className="dl-new-pill">上次来后新增</span>
                    )}
                  </div>

                  <h1 className="dl-bento-title">
                    <Link to={`/article/${featured_article.slug}`}>{featured_article.title}</Link>
                  </h1>

                  {featured_article.subtitle && <p className="dl-bento-subtitle">{featured_article.subtitle}</p>}

                  <p className="dl-bento-summary">{featured_article.summary}</p>

                  <div className="dl-bento-actions">
                    <Link to={`/article/${featured_article.slug}`} className="dl-bento-primary-btn">
                      开始读 · {featured_article.read_minutes} 分钟
                    </Link>
                    {latest_podcast && (
                      <button
                        type="button"
                        className="dl-bento-ghost-btn"
                        onClick={() => playPodcast(latest_podcast)}
                      >
                        <span>听播客 · {latest_podcast.duration}</span>
                        <ChevronRight size={15} />
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <p className="dl-bento-subtitle">今日解读正在编辑中，稍后回来即可阅读最新封面故事。</p>
              )}
            </div>

            {/* Right: 3 Structured Quick-Preview Sections */}
            <div className="dl-bento-right">
              {/* Block 1: 读懂 · 最新讲透的 */}
              <div className="dl-bento-panel">
                <div className="dl-bento-panel-head">
                  <span>读懂 · 最新讲透的</span>
                  <Link to="/jiedu">解读 {today.today_articles_count} 篇</Link>
                </div>
                <div className="dl-bento-mini-list">
                  {rightArticles.slice(0, 2).map((art) => (
                    <Link key={art.id} to={`/article/${art.slug}`} className="dl-bento-mini-item">
                      <div className="dl-bento-mini-text">
                        <div className="dl-bento-mini-title">
                          {isNewSince(art.published_at, sinceTs) && <span className="dl-new-dot">新</span>}
                          {art.title}
                        </div>
                        <div className="dl-bento-mini-sub">
                          {art.category} · 约 {art.read_minutes} 分钟
                        </div>
                      </div>
                      <img
                        src={resolveAssetUrl(art.cover_image || '/images/weekly-cover.jpg')}
                        alt=""
                        className="dl-bento-thumb"
                      />
                    </Link>
                  ))}
                </div>
              </div>

              {/* Block 2: 知道 · 今天最大的事 */}
              <div className="dl-bento-panel">
                <div className="dl-bento-panel-head">
                  <span>知道 · {today.is_today_daily ? '今天最大的事' : '最新一期日报'}</span>
                  <Link to={latest_daily ? `/daily/${latest_daily.brief_date}` : '/daily'}>
                    日报 {dailyTotalCount} 条 · 约 {today.daily_read_minutes} 分钟
                  </Link>
                </div>
                {topDailyItem ? (
                  <Link
                    to={topDailyItem.article_slug ? `/article/${topDailyItem.article_slug}` : '/daily'}
                    className="dl-bento-daily-link"
                  >
                    <div className="dl-bento-mini-title">
                      {topDailyItem.is_new && <span className="dl-new-dot">新</span>}
                      {topDailyItem.title}
                    </div>
                    <div className="dl-bento-mini-sub">
                      {topDailyItem.category} · {topDailyItem.key_metrics || topDailyItem.source_name}
                    </div>
                  </Link>
                ) : (
                  <div className="dl-bento-mini-sub">今日日报尚未发布</div>
                )}
              </div>

              {/* Block 3: 动手 · 原来还可以这样 */}
              <div className="dl-bento-panel">
                <div className="dl-bento-panel-head">
                  <span>动手 · 原来还可以这样</span>
                  <Link to="/inspirations">灵感库 {today.highlights.inspirations_total} 件</Link>
                </div>
                {topInspiration ? (
                  <Link to="/inspirations" className="dl-bento-mini-item">
                    <div className="dl-bento-mini-text">
                      <div className="dl-bento-mini-title">
                        {isNewSince(topInspiration.published_at, sinceTs) && <span className="dl-new-dot">新</span>}
                        {topInspiration.title}
                      </div>
                      <div className="dl-bento-mini-sub">今天就能试 · {topInspiration.source_name || '灵感库'}</div>
                    </div>
                    <div className="dl-bento-icon-thumb" aria-hidden="true">
                      <Lightbulb size={20} />
                    </div>
                  </Link>
                ) : (
                  <div className="dl-bento-mini-sub">前往灵感库查看更多实操玩法</div>
                )}
              </div>
            </div>
          </div>

          {/* Bottom Funnel + Podcast Pill */}
          <footer className="dl-bento-foot">
            <div className="dl-bento-funnel" aria-label="今日内容筛选漏斗">
              <span>
                <strong>{today.funnel.scanned}</strong> 条读完
              </span>
              <span className="dl-funnel-arrow" aria-hidden="true">→</span>
              <span>
                <strong>{today.funnel.kept}</strong> 条留下
              </span>
              <span className="dl-funnel-arrow" aria-hidden="true">→</span>
              <span>
                <strong>{today.funnel.articles}</strong> 篇解读
              </span>
              <span className="dl-funnel-arrow" aria-hidden="true">→</span>
              <span>
                <strong>{today.funnel.inspirations}</strong> 件今日灵感
              </span>
            </div>

            {latest_podcast && (
              <button type="button" className="dl-bento-podcast-pill" onClick={() => playPodcast(latest_podcast)}>
                <span className="dl-bento-play-icon" aria-hidden="true">
                  <Play size={11} fill="currentColor" />
                </span>
                <span>今天的播客 · {latest_podcast.duration}</span>
              </button>
            )}
          </footer>
        </article>

        {/* QUICK ENTRY PILLS */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 16 }}>
          <Link to="/daily" className="dl-btn sec sm">
            <Newspaper size={14} /> 我的日报 · {today.daily_read_minutes} 分钟读完
          </Link>
          <Link to="/ask" className="dl-btn sec sm">
            <MessageSquareText size={14} /> 问 Diulire · 站内带出处答
          </Link>
          {latest_weekly && (
            <Link to={`/weekly/${latest_weekly.code}`} className="dl-btn sec sm">
              <CalendarDays size={14} /> 本周主线 · {latest_weekly.code}
            </Link>
          )}
          <Link to="/shelf" className="dl-btn sec sm">
            <BookMarked size={14} /> 书架 · 收藏与划线
          </Link>
          <button type="button" className="dl-btn rose sm" onClick={() => setSubscribeModalOpen(true)}>
            免费订阅（{sendTimeLabel}）
          </button>
        </div>
      </section>

      {/* 01 LATEST ARTICLES (最新讲透的) */}
      <section id="hx-read" className="dl-section">
        <div className="dl-section-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <span className="dl-sec-index" aria-hidden="true">01</span>
            <div>
              <div className="dl-kick">读懂 · AI 解读 · 一篇约 10 分钟，都能听</div>
              <h2 className="dl-h2">最新讲透的</h2>
            </div>
          </div>
          <Link to="/jiedu" className="dl-more">
            全部解读 <ArrowRight size={15} />
          </Link>
        </div>

        <div className="dl-grid-2">
          {restArticles.map((article) => (
            <Link
              key={article.id}
              to={`/article/${article.slug}`}
              className="dl-card interactive"
              style={{ padding: 20, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
                  <span className="dl-tag">{article.category}</span>
                  {isNewSince(article.published_at, sinceTs) && (
                    <span className="dl-tag rose">新</span>
                  )}
                  <span style={{ fontSize: 12, color: 'var(--ink-3)' }}>{formatShortDate(article.published_at)}</span>
                  <span style={{ fontSize: 12, color: 'var(--ink-3)' }}>· {article.read_minutes} 分钟</span>
                  {article.has_podcast && (
                    <span className="dl-tag rose" style={{ marginLeft: 'auto' }}>
                      <Headphones size={11} /> {article.podcast_duration}
                    </span>
                  )}
                </div>
                <h3 style={{ margin: '0 0 8px', fontSize: 16.5, lineHeight: 1.42, fontWeight: 700 }}>{article.title}</h3>
                <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-2)', lineHeight: 1.6 }}>{article.summary}</p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12, color: 'var(--ink-3)' }}>
                <span>来源：{article.source_name}</span>
                <span>阅读全文 →</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 02 DAILY BRIEF + PODCAST & WEEKLY */}
      <section id="hx-know" className="dl-section">
        <div className="dl-grid-2" style={{ alignItems: 'stretch' }}>
          {/* Daily Brief Card */}
          <div className="dl-card" style={{ padding: 24, display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="dl-tag ok">每日 AI 日报 · 免费</span>
                {latest_daily?.brief_date && (
                  <span style={{ fontSize: 12.5, color: 'var(--ink-3)', fontFamily: 'var(--font-mono)' }}>
                    {latest_daily.brief_date}
                  </span>
                )}
                <span style={{ fontSize: 12, color: 'var(--ink-3)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <Clock size={12} /> 约 {today.daily_read_minutes} 分钟
                </span>
              </div>
              <Link to={latest_daily ? `/daily/${latest_daily.brief_date}` : '/daily'} className="dl-more">
                打开全部（共 {dailyTotalCount} 条） <ArrowRight size={14} />
              </Link>
            </div>

            <h3 style={{ margin: '0 0 14px', fontSize: 18, lineHeight: 1.4 }}>
              {today.is_today_daily
                ? `今天的 ${dailyHeadlines.length} 件头条`
                : latest_daily
                  ? `${latest_daily.brief_date} 的 ${dailyHeadlines.length} 件头条`
                  : '今日日报待更新'}
            </h3>

            {dailyHeadlines.length === 0 ? (
              <div style={{ color: 'var(--ink-3)', fontSize: 14 }}>日报正在编采中，稍后刷新查看。</div>
            ) : (
              <div style={{ display: 'grid', gap: 10, flex: 1 }}>
                {dailyHeadlines.map((item, idx) => (
                  <Link
                    key={item.id}
                    to={item.article_slug ? `/article/${item.article_slug}` : latest_daily ? `/daily/${latest_daily.brief_date}` : '/daily'}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '22px 1fr',
                      gap: 10,
                      padding: '10px 12px',
                      borderRadius: 12,
                      background: 'var(--bg-2)',
                      border: '1px solid var(--line)',
                    }}
                  >
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 700, color: 'var(--rose)' }}>
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 600, lineHeight: 1.4, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        {item.is_new && <span className="dl-new-dot">新</span>}
                        <span>{item.title}</span>
                      </div>
                      {item.key_metrics && (
                        <div style={{ fontSize: 12, color: 'var(--ink-3)', marginTop: 3 }}>{item.key_metrics}</div>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Podcast & Weekly Column */}
          <div style={{ display: 'grid', gap: 16 }}>
            {latest_podcast && (
              <div
                className="dl-card"
                style={{
                  padding: 22,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 18,
                  background: 'var(--bg-2)',
                }}
              >
                <img
                  src={resolveAssetUrl('/images/podcast-cover.jpg')}
                  alt="Diulire 播客封面"
                  style={{ width: 88, height: 88, borderRadius: 16, objectFit: 'cover', flexShrink: 0 }}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    <span className="dl-tag rose">最新一期播客</span>
                    <span style={{ fontSize: 12, color: 'var(--ink-3)', fontFamily: 'var(--font-mono)' }}>
                      EP.{latest_podcast.episode_no} · {latest_podcast.duration}
                    </span>
                  </div>
                  <div style={{ fontWeight: 700, fontSize: 15, lineHeight: 1.4, marginBottom: 10 }}>
                    {latest_podcast.title}
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="button" className="dl-btn sm" onClick={() => playPodcast(latest_podcast)}>
                      <Play size={13} /> 立即收听
                    </button>
                    <Link to="/podcast" className="dl-btn sec sm">
                      全部播客
                    </Link>
                  </div>
                </div>
              </div>
            )}

            {latest_weekly && (
              <div className="dl-card" style={{ padding: 22, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                    <span className="dl-tag gold">这一周 · Diulire 周报 {latest_weekly.code}</span>
                    <span style={{ fontSize: 12, color: 'var(--ink-3)' }}>{latest_weekly.date_range}</span>
                  </div>
                  <h3 style={{ margin: '0 0 8px', fontSize: 20, letterSpacing: '-0.02em' }}>{latest_weekly.headline}</h3>
                  <p style={{ margin: '0 0 14px', fontSize: 13.5, color: 'var(--ink-2)', lineHeight: 1.65 }}>
                    {latest_weekly.summary}
                  </p>
                </div>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                  <Link to={`/weekly/${latest_weekly.code}`} className="dl-btn sm">
                    读这一期周报
                  </Link>
                  {latest_weekly.cover_article && (
                    <Link to={`/article/${latest_weekly.cover_article.slug}`} className="dl-btn sec sm">
                      读封面故事
                    </Link>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* RHYTHM DIVIDER: 今日内容 vs 长期沉淀 */}
      <div className="dl-rhythm-divider" role="separator">
        <span>今天这一期到这里 · 不赶时间的，往下慢慢看</span>
      </div>

      {/* TOPICS (专题阅读路线) */}
      <section id="hx-learn" className="dl-section">
        <div className="dl-section-head">
          <div>
            <div className="dl-kick">专题 · 系统阅读路线</div>
            <h2 className="dl-h2">想深入哪一个方向？</h2>
          </div>
          <Link to="/topics" className="dl-more">
            全部专题 <ArrowRight size={15} />
          </Link>
        </div>

        <div className="dl-grid-3">
          {topics.map((topic) => (
            <Link
              key={topic.id}
              to={`/topics/${topic.slug}`}
              className="dl-card interactive"
              style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column' }}
            >
              <div style={{ aspectRatio: '16 / 9', overflow: 'hidden', background: 'var(--bg-2)' }}>
                <img
                  src={resolveAssetUrl(topic.cover_image || '/images/topic-agents.jpg')}
                  alt={topic.title}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              </div>
              <div style={{ padding: 18, flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="dl-tag">{topic.category}</span>
                  <span style={{ fontSize: 12, color: 'var(--ink-3)' }}>{topic.article_count || topic.article_ids.length} 篇</span>
                </div>
                <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>{topic.title}</h3>
                <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-2)', lineHeight: 1.55 }}>{topic.subtitle}</p>
                <div style={{ marginTop: 'auto', paddingTop: 8, fontSize: 12, color: 'var(--rose)', fontWeight: 600 }}>
                  {topic.steps.join(' → ')}
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* ENTERPRISE FDE + STUDIO PREVIEW */}
      <section id="hx-studio" className="dl-section">
        <div className="dl-grid-2">
          <div className="dl-card" style={{ padding: 26, background: 'var(--bg-2)' }}>
            <div className="dl-kick">
              <Building2 size={14} /> 企业 AI 化 · FDE
            </div>
            <h2 className="dl-h2" style={{ marginTop: 10 }}>
              先进你的业务，再谈用什么 AI。
            </h2>
            <p style={{ color: 'var(--ink-2)', fontSize: 14.5, lineHeight: 1.7 }}>
              像 FDE（前线部署工程师）那样工作：拆清流程、做一次诊断、挑一条真实链路试点跑通，再用数据决定是否全流程 AI 原生改造。
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10, margin: '18px 0 22px' }}>
              {[
                ['01', 'AI 化诊断', '机会清单与 ROI 估算'],
                ['02', '培训与咨询', '管理层 + 岗位实操'],
                ['03', 'FDE 驻场试点', '单流程跑通验证'],
                ['04', '全流程改造', 'AI 原生接入与运营'],
              ].map(([no, t, d]) => (
                <div key={no} style={{ padding: 12, borderRadius: 12, background: 'var(--raise)', border: '1px solid var(--line)' }}>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--rose)', fontWeight: 700 }}>{no}</div>
                  <div style={{ fontWeight: 700, fontSize: 13.5, marginTop: 2 }}>{t}</div>
                  <div style={{ fontSize: 12, color: 'var(--ink-3)', marginTop: 2 }}>{d}</div>
                </div>
              ))}
            </div>
            <Link to="/enterprise" className="dl-btn">
              预约企业 AI 化诊断
            </Link>
          </div>

          <div className="dl-card" style={{ padding: 26 }}>
            <div className="dl-kick">
              <Wrench size={14} /> Diulire 出品 · AI 应用工厂
            </div>
            <h2 className="dl-h2" style={{ marginTop: 10 }}>
              自己做应用，也帮好应用找到用户。
            </h2>
            <p style={{ color: 'var(--ink-2)', fontSize: 14.5, lineHeight: 1.7 }}>
              从普通人的真实小需求出发，做出小而美的工具；也欢迎开发者提交好用的 AI 产品，实测后全网推荐。
            </p>
            <div style={{ display: 'grid', gap: 10, margin: '18px 0 22px' }}>
              {studio_products.slice(0, 4).map((prod) => (
                <div
                  key={prod.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    padding: '10px 14px',
                    borderRadius: 12,
                    background: 'var(--bg-2)',
                    border: '1px solid var(--line)',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 14 }}>{prod.name}</div>
                    <div style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>{prod.tagline}</div>
                  </div>
                  <span className="dl-tag gold" style={{ flexShrink: 0 }}>
                    {prod.badge}
                  </span>
                </div>
              ))}
            </div>
            <Link to="/studio" className="dl-btn sec">
              进入应用工厂与分发提交 <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </section>

      {/* ASK DIULIRE EMBEDDED BOX */}
      <section id="hx-ask" className="dl-section">
        <div
          className="dl-card"
          style={{
            padding: '28px clamp(20px, 4vw, 36px)',
            background: 'var(--bg-2)',
            display: 'grid',
            gap: 16,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <div className="dl-kick">
                <Sparkles size={14} /> 问 Diulire · 站内知识库检索
              </div>
              <h2 className="dl-h2">今天想弄明白什么？</h2>
              <p style={{ margin: '6px 0 0', fontSize: 14, color: 'var(--ink-2)' }}>
                答案都从 Diulire.AI 写过的站内解读里来，每句带原文出处。站上没写过的，会直说。
              </p>
            </div>
            <Link to="/membership" className="dl-btn sec sm">
              了解会员权益（每天 30 次）
            </Link>
          </div>

          <form onSubmit={handleQuickAsk} style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <input
              className="dl-input"
              style={{ flex: '1 1 280px' }}
              value={askInput}
              onChange={(e) => setAskInput(e.target.value)}
              placeholder="例如：Claude Ship 适合哪些团队？微软 MAI 语音模型成本多低？"
            />
            <button type="submit" className="dl-btn rose">
              问 Diulire <ArrowRight size={15} />
            </button>
          </form>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {['Claude Ship 指南值得关注吗？', '企业 AI 化为什么光买账号没用？', '知识工厂怎么防止文档过期？'].map((q) => (
              <button
                key={q}
                type="button"
                className="dl-btn sec sm"
                onClick={() => navigate(`/ask?q=${encodeURIComponent(q)}`)}
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* RIGHT VERTICAL PAGE ANCHORS + BACK TO TOP */}
      <nav className="dl-page-anchors" aria-label="本页快速定位">
        {HOME_ANCHORS.map((a) => (
          <button
            key={a.id}
            type="button"
            className={`dl-anchor-dot ${activeAnchor === a.id ? 'active' : ''}`}
            onClick={() => scrollToSection(a.id)}
            title={a.label}
            aria-label={a.label}
          >
            <span className="dl-anchor-tip">{a.label}</span>
          </button>
        ))}
        {showBackTop && (
          <button
            type="button"
            className="dl-anchor-top"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            title="回到顶部"
            aria-label="回到顶部"
          >
            <ArrowUp size={13} />
          </button>
        )}
      </nav>
    </div>
  );
}
