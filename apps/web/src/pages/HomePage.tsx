import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookMarked,
  BookOpen,
  Building2,
  CalendarDays,
  CheckCircle2,
  Headphones,
  Layers,
  MessageSquareText,
  Newspaper,
  Play,
  Sparkles,
  Wrench,
} from 'lucide-react';
import type {
  Article,
  DailyBrief,
  InspirationItem,
  PodcastEpisode,
  SiteSettings,
  StudioProduct,
  Topic,
  WeeklyIssue,
} from '@diulire/shared';
import { apiFetch, formatShortDate, resolveAssetUrl } from '../lib/api';
import { useApp } from '../context/AppContext';

interface HomeData {
  settings: Partial<SiteSettings>;
  stats: {
    total_articles: number;
    recent_new_count: number;
    total_podcasts: number;
    total_topics: number;
  };
  featured_article: Article | null;
  latest_articles: Article[];
  latest_daily: DailyBrief | null;
  latest_weekly: WeeklyIssue | null;
  latest_podcast: PodcastEpisode | null;
  topics: Topic[];
  studio_products: StudioProduct[];
  inspirations: InspirationItem[];
}

export function HomePage() {
  const { playPodcast, setSubscribeModalOpen } = useApp();
  const navigate = useNavigate();
  const [data, setData] = useState<HomeData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [askInput, setAskInput] = useState('');

  const loadHome = () => {
    setError(null);
    apiFetch<HomeData>('/home')
      .then(setData)
      .catch((err: Error) => setError(err.message || '加载失败'));
  };

  useEffect(() => {
    loadHome();
  }, []);

  const handleQuickAsk = (e: React.FormEvent) => {
    e.preventDefault();
    if (!askInput.trim()) return;
    navigate(`/ask?q=${encodeURIComponent(askInput.trim())}`);
  };

  if (error) {
    return (
      <div className="dl-wrap" style={{ paddingTop: 64 }}>
        <div className="dl-card" style={{ padding: 28, textAlign: 'center' }}>
          <h3 style={{ margin: '0 0 8px' }}>暂时无法连接 Diulire.AI 后端服务</h3>
          <p style={{ margin: '0 0 16px', color: 'var(--ink-2)', fontSize: 14 }}>{error}</p>
          <button type="button" className="dl-btn rose sm" onClick={loadHome}>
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

  const { featured_article, latest_articles, latest_daily, latest_weekly, latest_podcast, topics, studio_products, stats } =
    data;

  const restArticles = latest_articles.filter((a) => a.id !== featured_article?.id).slice(0, 6);

  return (
    <div className="dl-wrap" style={{ paddingBottom: 32 }}>
      {/* TODAY HEADER */}
      <section className="dl-page-head">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div className="dl-kick">
              <span>Diulire 的今天 · 每天早上更新</span>
            </div>
            <h1 className="dl-h1" style={{ fontSize: 'clamp(28px, 3.8vw, 42px)' }}>
              {data.settings.tagline || '每天替你读完全球 AI，再陪你把它用起来。'}
            </h1>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 13.5, color: 'var(--ink-2)' }}>
            <span>
              <strong style={{ color: 'var(--rose)', fontSize: 18 }}>{stats.recent_new_count}</strong> 近期新解读
            </span>
            <span style={{ color: 'var(--line-2)' }}>·</span>
            <span>
              <strong style={{ color: 'var(--ink)', fontSize: 18 }}>{stats.total_articles}</strong> 篇解读在线
            </span>
            <span style={{ color: 'var(--line-2)' }}>·</span>
            <span>
              <strong style={{ color: 'var(--ink)', fontSize: 18 }}>{stats.total_podcasts}</strong> 期双人播客
            </span>
          </div>
        </div>

        {/* QUICK PILLS */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 22 }}>
          <Link to="/daily" className="dl-btn sec sm">
            <Newspaper size={14} /> 我的日报 · 今天读什么
          </Link>
          <Link to="/ask" className="dl-btn sec sm">
            <MessageSquareText size={14} /> 问 Diulire · 站内带出处答
          </Link>
          <Link to="/weekly" className="dl-btn sec sm">
            <CalendarDays size={14} /> 本周主线 · {latest_weekly?.code || 'W47'}
          </Link>
          <Link to="/shelf" className="dl-btn sec sm">
            <BookMarked size={14} /> 书架 · 收藏与划线
          </Link>
          <button type="button" className="dl-btn rose sm" onClick={() => setSubscribeModalOpen(true)}>
            免费订阅晚 8 点日报
          </button>
        </div>
      </section>

      {/* FEATURED ARTICLE (今天只读一篇，就读这篇) */}
      {featured_article && (
        <section style={{ marginTop: 18 }}>
          <div className="dl-featured-card">
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
                <span className="dl-tag rose">今天只读一篇，就读这篇</span>
                <span className="dl-tag">{featured_article.category}</span>
                {featured_article.is_verified && (
                  <span className="dl-tag ok">
                    <CheckCircle2 size={12} /> 已核对来源
                  </span>
                )}
                <span style={{ fontSize: 12.5, color: 'var(--ink-3)' }}>约 {featured_article.read_minutes} 分钟</span>
              </div>

              <Link to={`/article/${featured_article.slug}`}>
                <h2 style={{ margin: '0 0 12px', fontSize: 'clamp(22px, 2.5vw, 30px)', lineHeight: 1.24, letterSpacing: '-0.02em' }}>
                  {featured_article.title}
                </h2>
              </Link>
              <p style={{ margin: '0 0 22px', color: 'var(--ink-2)', fontSize: 15, lineHeight: 1.72 }}>
                {featured_article.summary}
              </p>

              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <Link to={`/article/${featured_article.slug}`} className="dl-btn">
                  <BookOpen size={15} /> 开始读全文
                </Link>
                {latest_podcast && (
                  <button type="button" className="dl-btn sec" onClick={() => playPodcast(latest_podcast)}>
                    <Headphones size={15} /> 听播客 · {latest_podcast.duration}
                  </button>
                )}
              </div>
            </div>

            <Link to={`/article/${featured_article.slug}`} className="dl-featured-cover">
              <img src={resolveAssetUrl(featured_article.cover_image || '/images/hero-editorial.jpg')} alt={featured_article.title} />
            </Link>
          </div>
        </section>
      )}

      {/* TODAY'S 5 THINGS (我的日报) + LATEST PODCAST STRIP */}
      <section className="dl-section">
        <div className="dl-grid-2" style={{ alignItems: 'stretch' }}>
          {/* Daily Brief Card */}
          <div className="dl-card" style={{ padding: 24, display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="dl-tag ok">每日 AI 日报 · 免费</span>
                <span style={{ fontSize: 12.5, color: 'var(--ink-3)' }}>{latest_daily?.brief_date}</span>
              </div>
              <Link to="/daily" className="dl-more">
                打开全部 <ArrowRight size={14} />
              </Link>
            </div>

            <h3 style={{ margin: '0 0 14px', fontSize: 18, lineHeight: 1.4 }}>
              今天的 {latest_daily?.items.length || 5} 件事
            </h3>

            <div style={{ display: 'grid', gap: 10, flex: 1 }}>
              {(latest_daily?.items || []).slice(0, 4).map((item, idx) => (
                <Link
                  key={item.id}
                  to={item.article_slug ? `/article/${item.article_slug}` : '/daily'}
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
                    0{idx + 1}
                  </span>
                  <div>
                    <div style={{ fontSize: 13.5, fontWeight: 600, lineHeight: 1.4 }}>{item.title}</div>
                    <div style={{ fontSize: 12, color: 'var(--ink-3)', marginTop: 3 }}>{item.key_metrics}</div>
                  </div>
                </Link>
              ))}
            </div>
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

      {/* LATEST ARTICLES (最新解读) */}
      <section className="dl-section">
        <div className="dl-section-head">
          <div>
            <div className="dl-kick">读懂 · AI 解读 · 一篇约 10 分钟</div>
            <h2 className="dl-h2">最新解读</h2>
          </div>
          <Link to="/jiedu" className="dl-more">
            查看全部解读 <ArrowRight size={15} />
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
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                  <span className="dl-tag">{article.category}</span>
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

      {/* TOPICS (专题阅读路线) */}
      <section className="dl-section">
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
      <section className="dl-section">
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
      <section className="dl-section">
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
    </div>
  );
}
