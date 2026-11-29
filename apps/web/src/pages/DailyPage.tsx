import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  MessageSquareText,
  Newspaper,
  Search,
  Share2,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ARTICLE_CATEGORIES,
  type Article,
  type DailyBrief,
  type DailyBriefItem,
  type UserBriefPrefs,
} from '@diulire/shared';
import { apiFetch, formatShortDate } from '../lib/api';
import { useApp } from '../context/AppContext';

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 11) return '早上好';
  if (h < 14) return '中午好';
  if (h < 18) return '下午好';
  return '晚上好';
}

function getDomain(url?: string, fallback = ''): string {
  if (!url) return fallback;
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return fallback;
  }
}

export function DailyPage() {
  const { date: paramDate } = useParams<{ date?: string }>();
  const navigate = useNavigate();
  const { user, openAuthModal, setSubscribeModalOpen, settings, toast } = useApp();

  const [briefs, setBriefs] = useState<DailyBrief[]>([]);
  const [recentArticles, setRecentArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);

  // 速查区筛选与展开状态
  const [quickCat, setQuickCat] = useState<string>('全部');
  const [quickQuery, setQuickQuery] = useState('');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  // 个性化「我的日报」口味偏好
  const [prefs, setPrefs] = useState<UserBriefPrefs>({ categories: [], max_items: 30, delivery_hour: 8 });
  const [onlyMyPrefs, setOnlyMyPrefs] = useState(false);
  const [prefsModalOpen, setPrefsModalOpen] = useState(false);
  const [draftPrefs, setDraftPrefs] = useState<UserBriefPrefs>({ categories: [], max_items: 30, delivery_hour: 8 });
  const [savingPrefs, setSavingPrefs] = useState(false);

  useEffect(() => {
    apiFetch<{ items: DailyBrief[]; recent_articles?: Article[] }>('/daily')
      .then((res) => {
        setBriefs(res.items || []);
        setRecentArticles(res.recent_articles || []);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!user) return;
    apiFetch<{ prefs: UserBriefPrefs }>('/shelf/brief-prefs')
      .then((res) => {
        if (res.prefs) {
          setPrefs(res.prefs);
          setDraftPrefs(res.prefs);
        }
      })
      .catch(() => {});
  }, [user]);

  const currentIndex = useMemo(() => {
    if (!briefs.length) return -1;
    if (paramDate) {
      const idx = briefs.findIndex((b) => b.brief_date === paramDate);
      if (idx >= 0) return idx;
    }
    return 0;
  }, [briefs, paramDate]);

  const current = currentIndex >= 0 ? briefs[currentIndex] : null;

  useEffect(() => {
    document.title = current ? `我的日报 ${current.brief_date} · Diulire.AI` : '我的日报 · Diulire.AI';
    setQuickCat('全部');
    setQuickQuery('');
    setExpandedIds({});
  }, [current?.brief_date]);

  const recent7 = briefs.slice(0, 7);
  const archiveBriefs = briefs.slice(7);

  const threads = current?.threads || [];
  const rawQuickItems = current?.quick_items || [];
  const rounds = current?.rounds || [];
  const headlineItems = current?.items || [];

  const threadItemsCount = useMemo(
    () => threads.reduce((sum, t) => sum + (t.items?.length || 0), 0),
    [threads]
  );
  const totalKept = headlineItems.length + threadItemsCount + rawQuickItems.length;
  const scannedCount = Math.max(current?.scanned_count || 0, totalKept);
  const readMinutes = current?.read_minutes || Math.max(2, Math.ceil(totalKept / 8) + 1);
  const hasCustomPrefs = prefs.categories.length > 0;
  const prefSet = useMemo(() => new Set(prefs.categories), [prefs.categories]);

  // 速查区分类计数
  const quickCatCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of rawQuickItems) {
      map[item.category] = (map[item.category] || 0) + 1;
    }
    return map;
  }, [rawQuickItems]);

  // 过滤后的速查列表
  const filteredQuickItems = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    return rawQuickItems
      .filter((item) => {
        if (onlyMyPrefs && hasCustomPrefs && !prefSet.has(item.category)) return false;
        if (quickCat !== '全部' && item.category !== quickCat) return false;
        if (q) {
          const hay = `${item.title} ${item.one_liner} ${item.key_metrics} ${item.useful_for} ${item.source_name}`.toLowerCase();
          return hay.includes(q);
        }
        return true;
      })
      .slice(0, onlyMyPrefs ? prefs.max_items : 120);
  }, [rawQuickItems, quickCat, quickQuery, onlyMyPrefs, hasCustomPrefs, prefSet, prefs.max_items]);

  // 过滤后的头条与主线（若开启“只看我关心的”）
  const visibleHeadlines = useMemo(() => {
    if (!onlyMyPrefs || !hasCustomPrefs) return headlineItems;
    const matched = headlineItems.filter((it) => prefSet.has(it.category));
    return matched.length > 0 ? matched : headlineItems;
  }, [headlineItems, onlyMyPrefs, hasCustomPrefs, prefSet]);

  const visibleThreads = useMemo(() => {
    if (!onlyMyPrefs || !hasCustomPrefs) return threads;
    const matched = threads.filter((t) => prefSet.has(t.category) || t.items.some((i) => prefSet.has(i.category)));
    return matched.length > 0 ? matched : threads;
  }, [threads, onlyMyPrefs, hasCustomPrefs, prefSet]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const askAboutItem = (item: DailyBriefItem) => {
    const q = `请结合站内资料解读一下：${item.title}`;
    navigate(`/ask?q=${encodeURIComponent(q)}`);
  };

  const copyBriefLink = async () => {
    if (!current) return;
    const url = `${window.location.origin}${window.location.pathname}#/daily/${current.brief_date}`;
    try {
      await navigator.clipboard.writeText(url);
      toast(`已复制 ${current.brief_date} 日报分享链接`);
    } catch {
      toast('复制失败，请手动复制地址栏链接');
    }
  };

  const openPrefsModal = () => {
    if (!user) {
      openAuthModal('login');
      return;
    }
    setDraftPrefs({ ...prefs, categories: [...prefs.categories] });
    setPrefsModalOpen(true);
  };

  const toggleDraftCat = (cat: string) => {
    setDraftPrefs((prev) => {
      const exists = prev.categories.includes(cat);
      return {
        ...prev,
        categories: exists ? prev.categories.filter((c) => c !== cat) : [...prev.categories, cat],
      };
    });
  };

  const saveBriefPrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPrefs(true);
    try {
      const res = await apiFetch<{ prefs: UserBriefPrefs }>('/shelf/brief-prefs', {
        method: 'PUT',
        body: JSON.stringify(draftPrefs),
      });
      setPrefs(res.prefs);
      if (res.prefs.categories.length > 0) {
        setOnlyMyPrefs(true);
      } else {
        setOnlyMyPrefs(false);
      }
      setPrefsModalOpen(false);
      toast('已保存你的日报口味偏好');
    } catch (err) {
      toast((err as Error).message || '保存失败');
    } finally {
      setSavingPrefs(false);
    }
  };

  const sendTimeLabel = settings.daily_send_time || '每晚 20:00';

  return (
    <div className="dl-wrap" style={{ paddingBottom: 56 }}>
      <header className="dl-page-head">
        <div className="dl-kick">
          <Newspaper size={14} /> 每日 AI 日报 · 整份免费看
          {current && (
            <span style={{ color: 'var(--ink-3)', fontWeight: 500 }}>
              · {current.brief_date}
            </span>
          )}
        </div>
        <h1 className="dl-h1">
          我的日报{current ? ` · ${getGreeting()}，约 ${readMinutes} 分钟读完` : ''}
        </h1>
        <p className="dl-lede">
          {current && scannedCount > 0 ? (
            <>
              本期读完 <strong>{scannedCount}</strong> 条一手线索，筛出 <strong>{totalKept}</strong> 条值得留下的动态
              （头条 {headlineItems.length}
              {threadItemsCount > 0 ? ` · 主线 ${threadItemsCount}` : ''}
              {rawQuickItems.length > 0 ? ` · 速查 ${rawQuickItems.length}` : ''}）。
            </>
          ) : (
            '每日汇总全球 AI 一手动态，按「头条 → 今天的主线 → 高密度速查」分层呈现，附关键数字与原文出处。'
          )}
        </p>

        {/* DATE CAPSULES + ACTIONS */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
            marginTop: 22,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div className="dl-seg">
              {recent7.map((b, idx) => (
                <button
                  key={b.id}
                  type="button"
                  className={current?.brief_date === b.brief_date ? 'active' : ''}
                  onClick={() => navigate(`/daily/${b.brief_date}`)}
                >
                  {idx === 0 ? `最新 · ${b.brief_date.slice(5)}` : b.brief_date.slice(5)}
                </button>
              ))}
            </div>

            {archiveBriefs.length > 0 && (
              <select
                className="dl-input"
                style={{ width: 'auto', height: 34, padding: '0 10px', fontSize: 12.5 }}
                aria-label="选择更早日期的日报"
                value={archiveBriefs.some((b) => b.brief_date === current?.brief_date) ? current?.brief_date : ''}
                onChange={(e) => {
                  if (e.target.value) navigate(`/daily/${e.target.value}`);
                }}
              >
                <option value="">往期归档 ({archiveBriefs.length})</option>
                {archiveBriefs.map((b) => (
                  <option key={b.id} value={b.brief_date}>
                    {b.brief_date} · {b.headline.slice(0, 14)}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {hasCustomPrefs && (
              <button
                type="button"
                className={`dl-btn sm ${onlyMyPrefs ? 'rose' : 'sec'}`}
                onClick={() => setOnlyMyPrefs((v) => !v)}
              >
                <Sparkles size={13} /> {onlyMyPrefs ? '已按我的口味过滤' : '只看我关心的'}
              </button>
            )}
            <button type="button" className="dl-btn sec sm" onClick={openPrefsModal}>
              <SlidersHorizontal size={13} /> 定制我的日报
            </button>
            {current && (
              <button type="button" className="dl-btn sec sm" onClick={copyBriefLink}>
                <Share2 size={13} /> 分享本期
              </button>
            )}
            <button type="button" className="dl-btn rose sm" onClick={() => setSubscribeModalOpen(true)}>
              {sendTimeLabel}邮件推送
            </button>
          </div>
        </div>
      </header>

      {loading ? (
        <div style={{ color: 'var(--ink-3)', marginTop: 24 }}>正在加载日报...</div>
      ) : !current ? (
        <div className="dl-card" style={{ padding: 32, marginTop: 20 }}>
          暂无日报内容。
        </div>
      ) : (
        <div className="dl-daily-layout" style={{ marginTop: 22 }}>
          {/* MAIN COLUMN */}
          <div style={{ display: 'grid', gap: 24, minWidth: 0 }}>
            {/* BRIEF SUMMARY + ROUNDS DELTA CARD */}
            <div className="dl-card" style={{ padding: 24, background: 'var(--bg-2)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <span style={{ fontSize: 12.5, fontFamily: 'var(--font-mono)', color: 'var(--rose)', fontWeight: 700 }}>
                  {current.brief_date} · 共 {totalKept} 条重点
                </span>
                <span style={{ fontSize: 12, color: 'var(--ink-3)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <Clock size={12} /> 约 {readMinutes} 分钟读完
                </span>
              </div>
              <h2 style={{ margin: '8px 0 8px', fontSize: 22, lineHeight: 1.35 }}>{current.headline}</h2>
              <p style={{ margin: 0, fontSize: 14.5, color: 'var(--ink-2)', lineHeight: 1.65 }}>{current.intro}</p>

              {rounds.length > 0 && (
                <div className="dl-round-delta">
                  <span className="dl-live-dot" aria-hidden="true" />
                  <span>
                    <strong>{rounds[0].label} 更新</strong> · 新增 {rounds[0].added_count} 条
                    {rounds[1] ? ` · 上一轮 ${rounds[1].label}` : ''} · 本轮新增已标{' '}
                    <span className="dl-new-dot">新</span>
                  </span>
                  <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
                    {threads.length > 0 && (
                      <button
                        type="button"
                        className="dl-link-inline"
                        onClick={() => document.getElementById('daily-threads')?.scrollIntoView({ behavior: 'smooth' })}
                      >
                        看主线 ↓
                      </button>
                    )}
                    {rawQuickItems.length > 0 && (
                      <button
                        type="button"
                        className="dl-link-inline"
                        onClick={() => document.getElementById('daily-quick')?.scrollIntoView({ behavior: 'smooth' })}
                      >
                        看速查 ↓
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* LAYER 1: 头条 (2×2 卡片) */}
            <section>
              <div className="dl-daily-sec-head">
                <div>
                  <div className="dl-kick">01 · 头条 · 先看这几件</div>
                  <h2 style={{ margin: '4px 0 0', fontSize: 19 }}>所有人都不该错过的重点</h2>
                </div>
                <span className="dl-tag">{visibleHeadlines.length} 条</span>
              </div>

              <div className="dl-grid-2" style={{ gap: 14 }}>
                {visibleHeadlines.map((item, idx) => (
                  <article key={item.id} className="dl-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, fontSize: 14, color: 'var(--rose)' }}>
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="dl-tag">{item.category}</span>
                      {item.is_new && <span className="dl-new-dot">新</span>}
                      {hasCustomPrefs && prefSet.has(item.category) && (
                        <span className="dl-tag ok">符合口味</span>
                      )}
                      <span style={{ fontSize: 12, color: 'var(--ink-3)', marginLeft: 'auto' }}>
                        {getDomain(item.source_url, item.source_name)}
                      </span>
                    </div>

                    <h3 style={{ margin: 0, fontSize: 17, lineHeight: 1.4 }}>{item.title}</h3>
                    <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-2)', lineHeight: 1.6 }}>{item.one_liner}</p>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {item.key_metrics && <span className="dl-tag rose">{item.key_metrics}</span>}
                      {item.useful_for && <span className="dl-tag ok">对谁有用：{item.useful_for}</span>}
                    </div>

                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 'auto', paddingTop: 6 }}>
                      {item.article_slug && (
                        <Link to={`/article/${item.article_slug}`} className="dl-btn sm">
                          站内深读 <ArrowRight size={12} />
                        </Link>
                      )}
                      <button type="button" className="dl-btn sec sm" onClick={() => askAboutItem(item)}>
                        <MessageSquareText size={12} /> 问一问
                      </button>
                      {item.source_url && (
                        <a href={item.source_url} target="_blank" rel="noreferrer" className="dl-btn sec sm">
                          原文 <ExternalLink size={12} />
                        </a>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </section>

            {/* LAYER 2: 今天的主线 (多条线索聚合成叙事线) */}
            {visibleThreads.length > 0 && (
              <section id="daily-threads">
                <div className="dl-daily-sec-head">
                  <div>
                    <div className="dl-kick">02 · 今天的主线 · 串联背后的趋势</div>
                    <h2 style={{ margin: '4px 0 0', fontSize: 19 }}>
                      把分散动态聚合成 {visibleThreads.length} 条脉络
                    </h2>
                  </div>
                </div>

                <div style={{ display: 'grid', gap: 14 }}>
                  {visibleThreads.map((th, idx) => (
                    <div key={th.id} className="dl-card" style={{ padding: 22 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
                        <span className="dl-tag rose">主线 0{idx + 1}</span>
                        <span className="dl-tag">{th.category}</span>
                        <span style={{ fontSize: 12, color: 'var(--ink-3)' }}>{th.items.length} 条关联线索</span>
                      </div>
                      <h3 style={{ margin: '0 0 8px', fontSize: 18, lineHeight: 1.38 }}>{th.title}</h3>
                      <p style={{ margin: '0 0 14px', fontSize: 14, color: 'var(--ink-2)', lineHeight: 1.65 }}>
                        {th.summary}
                      </p>

                      <div style={{ display: 'grid', gap: 8 }}>
                        {th.items.map((sub) => (
                          <div key={sub.id} className="dl-thread-subitem">
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                              {sub.is_new && <span className="dl-new-dot">新</span>}
                              <strong style={{ fontSize: 14.5 }}>{sub.title}</strong>
                              {sub.key_metrics && <span className="dl-tag rose">{sub.key_metrics}</span>}
                            </div>
                            <p style={{ margin: '6px 0 8px', fontSize: 13.5, color: 'var(--ink-2)', lineHeight: 1.55 }}>
                              {sub.one_liner}
                            </p>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', fontSize: 12, color: 'var(--ink-3)' }}>
                              <span>来源：{sub.source_name}</span>
                              {sub.article_slug && (
                                <Link to={`/article/${sub.article_slug}`} className="dl-link-inline">
                                  读站内解读 →
                                </Link>
                              )}
                              <button type="button" className="dl-link-inline" onClick={() => askAboutItem(sub)}>
                                问一问
                              </button>
                              {sub.source_url && (
                                <a href={sub.source_url} target="_blank" rel="noreferrer" className="dl-link-inline">
                                  原文 ↗
                                </a>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* LAYER 3: 其余速查 (默认单行折叠 + 分类计数 + 期内搜索) */}
            {rawQuickItems.length > 0 && (
              <section id="daily-quick">
                <div className="dl-daily-sec-head">
                  <div>
                    <div className="dl-kick">03 · 其余速查 · 一行一条，点开看一句话</div>
                    <h2 style={{ margin: '4px 0 0', fontSize: 19 }}>
                      高密度速扫（共 {rawQuickItems.length} 条）
                    </h2>
                  </div>
                </div>

                {/* 期内分类筛选 + 瞬时搜索 */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className={`dl-btn sm ${quickCat === '全部' ? 'rose' : 'sec'}`}
                      onClick={() => setQuickCat('全部')}
                    >
                      全部 {rawQuickItems.length}
                    </button>
                    {Object.entries(quickCatCounts).map(([cat, cnt]) => (
                      <button
                        key={cat}
                        type="button"
                        className={`dl-btn sm ${quickCat === cat ? 'rose' : 'sec'}`}
                        onClick={() => setQuickCat(cat)}
                      >
                        {cat} {cnt}
                      </button>
                    ))}
                  </div>

                  <div style={{ position: 'relative', minWidth: 210, flex: '0 1 260px' }}>
                    <Search
                      size={14}
                      style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-3)' }}
                    />
                    <input
                      className="dl-input"
                      style={{ paddingLeft: 32, height: 34, fontSize: 13 }}
                      placeholder={`搜本期速查（${rawQuickItems.length} 条）...`}
                      value={quickQuery}
                      onChange={(e) => setQuickQuery(e.target.value)}
                    />
                  </div>
                </div>

                {filteredQuickItems.length === 0 ? (
                  <div className="dl-card" style={{ padding: 24, textAlign: 'center', color: 'var(--ink-3)', fontSize: 14 }}>
                    没有匹配的速查条目，可以切换分类或清空搜索词。
                  </div>
                ) : (
                  <div className="dl-quick-list">
                    {filteredQuickItems.map((item) => {
                      const open = Boolean(expandedIds[item.id]);
                      return (
                        <div key={item.id} className={`dl-quick-row ${open ? 'open' : ''}`}>
                          <button
                            type="button"
                            className="dl-quick-trigger"
                            onClick={() => toggleExpand(item.id)}
                            aria-expanded={open}
                          >
                            <span className="dl-quick-dot" aria-hidden="true" />
                            {item.is_new && <span className="dl-new-dot">新</span>}
                            <span className="dl-quick-title">{item.title}</span>
                            {item.key_metrics && <span className="dl-quick-metric">{item.key_metrics}</span>}
                            <span className="dl-quick-domain">{getDomain(item.source_url, item.source_name)}</span>
                            <span style={{ color: 'var(--ink-3)', flexShrink: 0 }}>
                              {open ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                            </span>
                          </button>

                          {open && (
                            <div className="dl-quick-detail">
                              <p style={{ margin: '0 0 8px', fontSize: 14, lineHeight: 1.6 }}>{item.one_liner}</p>
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                                  <span className="dl-tag">{item.category}</span>
                                  {item.useful_for && <span className="dl-tag ok">对谁有用：{item.useful_for}</span>}
                                </div>
                                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                                  {item.article_slug && (
                                    <Link to={`/article/${item.article_slug}`} className="dl-btn sm">
                                      站内深读 <ArrowRight size={12} />
                                    </Link>
                                  )}
                                  <button type="button" className="dl-btn sec sm" onClick={() => askAboutItem(item)}>
                                    <MessageSquareText size={12} /> 问一问
                                  </button>
                                  {item.source_url && (
                                    <a href={item.source_url} target="_blank" rel="noreferrer" className="dl-btn sec sm">
                                      原文 <ExternalLink size={12} />
                                    </a>
                                  )}
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}
          </div>

          {/* RIGHT SIDEBAR: 站上解读联动 + 口味提示 */}
          <aside className="dl-daily-side">
            <div className="dl-card" style={{ padding: 20 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--rose)', marginBottom: 6 }}>
                站上深度解读 · 写透的
              </div>
              <div style={{ fontSize: 13, color: 'var(--ink-3)', marginBottom: 14 }}>
                看完日报想进一步搞懂原理和实操，直接进站内深读：
              </div>
              <div style={{ display: 'grid', gap: 10 }}>
                {recentArticles.slice(0, 5).map((art) => (
                  <Link key={art.id} to={`/article/${art.slug}`} className="dl-side-article">
                    <div style={{ fontSize: 13.5, fontWeight: 600, lineHeight: 1.42 }}>{art.title}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--ink-3)', marginTop: 4 }}>
                      {art.category} · {art.read_minutes} 分钟 · {formatShortDate(art.published_at)}
                    </div>
                  </Link>
                ))}
              </div>
              <Link to="/jiedu" className="dl-more" style={{ marginTop: 14 }}>
                查看全部 AI 解读 <ArrowRight size={14} />
              </Link>
            </div>

            <div className="dl-card" style={{ padding: 20, background: 'var(--bg-2)' }}>
              <div style={{ fontWeight: 700, fontSize: 14.5, marginBottom: 6 }}>按你的口味读日报</div>
              <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.6 }}>
                {hasCustomPrefs
                  ? `已关注：${prefs.categories.join('、')}（每日最多 ${prefs.max_items} 条，期望 ${String(prefs.delivery_hour).padStart(2, '0')}:00 送达）。`
                  : '选出你关心的 AI 方向、每天想看多少条和几点推送，下次打开自动高亮匹配动态。'}
              </p>
              <button type="button" className="dl-btn sec sm" style={{ width: '100%' }} onClick={openPrefsModal}>
                <SlidersHorizontal size={13} /> {hasCustomPrefs ? '修改我的口味配置' : '立即定制我的日报'}
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* PERSONALIZATION MODAL */}
      {prefsModalOpen && (
        <div className="dl-backdrop" onClick={() => setPrefsModalOpen(false)}>
          <div className="dl-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0, fontSize: 18 }}>定制我的日报</h3>
              <button type="button" onClick={() => setPrefsModalOpen(false)} aria-label="关闭">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={saveBriefPrefs} style={{ display: 'grid', gap: 16 }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>
                  1. 你最关心哪几类？（不选则看全部）
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {ARTICLE_CATEGORIES.map((cat) => {
                    const active = draftPrefs.categories.includes(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        className={`dl-btn sm ${active ? 'rose' : 'sec'}`}
                        onClick={() => toggleDraftCat(cat)}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="dl-grid-2" style={{ gap: 12 }}>
                <label className="dl-field">
                  2. 每天速查最多看多少条
                  <select
                    className="dl-input"
                    value={draftPrefs.max_items}
                    onChange={(e) => setDraftPrefs((p) => ({ ...p, max_items: Number(e.target.value) }))}
                  >
                    {[10, 20, 30, 50, 100].map((n) => (
                      <option key={n} value={n}>
                        最多 {n} 条
                      </option>
                    ))}
                  </select>
                </label>

                <label className="dl-field">
                  3. 期望推送时段
                  <select
                    className="dl-input"
                    value={draftPrefs.delivery_hour}
                    onChange={(e) => setDraftPrefs((p) => ({ ...p, delivery_hour: Number(e.target.value) }))}
                  >
                    <option value={7}>早间 07:00</option>
                    <option value={8}>早间 08:00</option>
                    <option value={12}>午间 12:00</option>
                    <option value={20}>晚间 20:00</option>
                  </select>
                </label>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="dl-btn sec sm" onClick={() => setPrefsModalOpen(false)}>
                  取消
                </button>
                <button type="submit" className="dl-btn rose sm" disabled={savingPrefs}>
                  {savingPrefs ? '保存中...' : '保存口味设置'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
