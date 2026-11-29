import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Flame, Headphones, Search } from 'lucide-react';
import { ARTICLE_CATEGORIES, type Article } from '@diulire/shared';
import { apiFetch, formatCnDate, formatShortDate, resolveAssetUrl } from '../lib/api';

const PAGE_SIZE = 20;

export function JieduPage() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [catCounts, setCatCounts] = useState<Record<string, number>>({});
  const [selectedCat, setSelectedCat] = useState<string>('全部');
  const [viewMode, setViewMode] = useState<'time' | 'category'>('time');
  const [sortMode, setSortMode] = useState<'latest' | 'popular'>('latest');
  const [keyword, setKeyword] = useState('');
  const [debouncedKeyword, setDebouncedKeyword] = useState('');
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    document.title = 'AI 解读 · Diulire.AI';
  }, []);

  // 搜索输入 300ms 防抖
  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedKeyword(keyword.trim()), 300);
    return () => window.clearTimeout(t);
  }, [keyword]);

  // 筛选条件变化时重置回第 1 页
  useEffect(() => {
    setPage(1);
    setLoading(true);
    const params = new URLSearchParams();
    if (selectedCat !== '全部') params.set('category', selectedCat);
    if (debouncedKeyword) params.set('q', debouncedKeyword);
    params.set('sort', sortMode);
    params.set('page', '1');
    params.set('limit', String(PAGE_SIZE));

    apiFetch<{
      items: Article[];
      has_more: boolean;
      category_counts: Array<{ category: string; count: number }>;
    }>(`/articles?${params.toString()}`)
      .then((res) => {
        setArticles(res.items);
        setHasMore(Boolean(res.has_more));
        const map: Record<string, number> = {};
        for (const c of res.category_counts) map[c.category] = c.count;
        setCatCounts(map);
      })
      .finally(() => setLoading(false));
  }, [selectedCat, debouncedKeyword, sortMode]);

  const loadMore = () => {
    if (loadingMore || !hasMore) return;
    const nextPage = page + 1;
    setLoadingMore(true);
    const params = new URLSearchParams();
    if (selectedCat !== '全部') params.set('category', selectedCat);
    if (debouncedKeyword) params.set('q', debouncedKeyword);
    params.set('sort', sortMode);
    params.set('page', String(nextPage));
    params.set('limit', String(PAGE_SIZE));

    apiFetch<{ items: Article[]; has_more: boolean }>(`/articles?${params.toString()}`)
      .then((res) => {
        setArticles((prev) => {
          const seen = new Set(prev.map((a) => a.id));
          return [...prev, ...res.items.filter((a) => !seen.has(a.id))];
        });
        setPage(nextPage);
        setHasMore(Boolean(res.has_more));
      })
      .finally(() => setLoadingMore(false));
  };

  const totalCount = Object.values(catCounts).reduce((sum, n) => sum + n, 0) || articles.length;
  const showSpotlight = selectedCat === '全部' && !debouncedKeyword && sortMode === 'latest';
  const featured = showSpotlight ? articles.find((a) => a.is_featured) || articles[0] : null;
  const listArticles = useMemo(
    () => (featured ? articles.filter((a) => a.id !== featured.id) : articles),
    [articles, featured]
  );

  const groupedByDate = useMemo(() => {
    const groups = new Map<string, Article[]>();
    for (const a of listArticles) {
      const day = a.published_at.slice(0, 10);
      if (!groups.has(day)) groups.set(day, []);
      groups.get(day)!.push(a);
    }
    return Array.from(groups.entries());
  }, [listArticles]);

  const groupedByCategory = useMemo(() => {
    const groups = new Map<string, Article[]>();
    for (const a of listArticles) {
      if (!groups.has(a.category)) groups.set(a.category, []);
      groups.get(a.category)!.push(a);
    }
    return Array.from(groups.entries());
  }, [listArticles]);

  return (
    <div className="dl-wrap" style={{ paddingBottom: 48 }}>
      <header className="dl-page-head">
        <div className="dl-kick">AI 信息侦查员 · 每日更新</div>
        <h1 className="dl-h1">AI 精华，讲到你懂。</h1>
        <p className="dl-lede">
          已核对来源 · 讲透不注水 · 全站共 {totalCount} 篇深度解读与实操指南，支持中英对照与 Markdown 导出。
        </p>

        {/* FILTER ROW */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', marginTop: 24 }}>
          <button
            type="button"
            className={`dl-btn sm ${selectedCat === '全部' ? 'rose' : 'sec'}`}
            onClick={() => setSelectedCat('全部')}
          >
            全部 {totalCount}
          </button>
          {ARTICLE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`dl-btn sm ${selectedCat === cat ? 'rose' : 'sec'}`}
              onClick={() => setSelectedCat(cat)}
            >
              {cat} {catCounts[cat] ? catCounts[cat] : ''}
            </button>
          ))}
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
            marginTop: 18,
          }}
        >
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <div className="dl-seg">
              <button type="button" className={viewMode === 'time' ? 'active' : ''} onClick={() => setViewMode('time')}>
                按时间
              </button>
              <button
                type="button"
                className={viewMode === 'category' ? 'active' : ''}
                onClick={() => setViewMode('category')}
              >
                按栏目
              </button>
            </div>

            <div className="dl-seg">
              <button
                type="button"
                className={sortMode === 'latest' ? 'active' : ''}
                onClick={() => setSortMode('latest')}
              >
                最新发布
              </button>
              <button
                type="button"
                className={sortMode === 'popular' ? 'active' : ''}
                onClick={() => setSortMode('popular')}
              >
                <Flame size={12} style={{ marginRight: 4, verticalAlign: '-1px' }} />
                最多阅读
              </button>
            </div>
          </div>

          <div style={{ position: 'relative', minWidth: 240, flex: '0 1 320px' }}>
            <Search
              size={15}
              style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-3)' }}
            />
            <input
              className="dl-input"
              style={{ paddingLeft: 34, height: 36 }}
              placeholder="搜标题、摘要或标签，如「Claude」..."
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
            />
          </div>
        </div>
      </header>

      {/* FEATURED SPOTLIGHT */}
      {featured && (
        <section style={{ marginTop: 16 }}>
          <Link to={`/article/${featured.slug}`} className="dl-featured-card" style={{ display: 'grid' }}>
            <div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 10 }}>
                <span className="dl-tag rose">今日精选</span>
                <span className="dl-tag">{featured.category}</span>
                {featured.is_verified && (
                  <span className="dl-tag ok">
                    <CheckCircle2 size={12} /> 已核对 № {featured.issue_no}
                  </span>
                )}
              </div>
              <h2 style={{ margin: '0 0 10px', fontSize: 24, lineHeight: 1.3 }}>{featured.title}</h2>
              <p style={{ margin: '0 0 14px', color: 'var(--ink-2)', fontSize: 14.5 }}>{featured.summary}</p>
              <span style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--rose)' }}>
                读全文 · {formatShortDate(featured.published_at)} · {featured.read_minutes} 分钟 →
              </span>
            </div>
            <div className="dl-featured-cover">
              <img src={resolveAssetUrl(featured.cover_image || '/images/hero-editorial.jpg')} alt={featured.title} />
            </div>
          </Link>
        </section>
      )}

      {/* TIMELINE OR CATEGORY VIEW */}
      <section className="dl-section" style={{ paddingTop: 36 }}>
        {loading ? (
          <div style={{ color: 'var(--ink-3)' }}>加载解读中...</div>
        ) : listArticles.length === 0 && !featured ? (
          <div className="dl-card" style={{ padding: 36, textAlign: 'center', color: 'var(--ink-3)' }}>
            没有找到匹配的解读文章。
          </div>
        ) : viewMode === 'time' ? (
          sortMode === 'popular' ? (
            <div style={{ display: 'grid', gap: 10 }}>
              {listArticles.map((a) => (
                <Link key={a.id} to={`/article/${a.slug}`} className="dl-article-row dl-article-row-thumb">
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5, flexWrap: 'wrap' }}>
                      <span className="dl-tag">{a.category}</span>
                      <span style={{ fontSize: 12, color: 'var(--ink-3)' }}>{a.read_minutes} 分钟</span>
                      <span style={{ fontSize: 12, color: 'var(--ink-3)' }}>· {a.views_count.toLocaleString()} 次阅读</span>
                      {a.has_podcast && (
                        <span className="dl-tag rose">
                          <Headphones size={11} /> 播客 · {a.podcast_duration}
                        </span>
                      )}
                    </div>
                    <div style={{ fontWeight: 700, fontSize: 16, lineHeight: 1.4 }}>{a.title}</div>
                    <div style={{ fontSize: 13.5, color: 'var(--ink-2)', marginTop: 4 }}>{a.summary}</div>
                  </div>
                  {a.cover_image && (
                    <img
                      src={resolveAssetUrl(a.cover_image)}
                      alt=""
                      className="dl-row-thumb"
                    />
                  )}
                </Link>
              ))}
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 32 }}>
              {groupedByDate.map(([dateStr, list]) => (
                <div key={dateStr}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'baseline',
                      gap: 10,
                      marginBottom: 12,
                      paddingBottom: 8,
                      borderBottom: '1px solid var(--line)',
                    }}
                  >
                    <strong style={{ fontSize: 17 }}>{formatCnDate(dateStr)}</strong>
                    <span style={{ fontSize: 12.5, color: 'var(--ink-3)', fontFamily: 'var(--font-mono)' }}>{dateStr}</span>
                    <span style={{ fontSize: 12.5, color: 'var(--ink-3)', marginLeft: 'auto' }}>{list.length} 篇</span>
                  </div>
                  <div style={{ display: 'grid', gap: 10 }}>
                    {list.map((a) => (
                      <Link key={a.id} to={`/article/${a.slug}`} className="dl-article-row dl-article-row-thumb">
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5, flexWrap: 'wrap' }}>
                            <span className="dl-tag">{a.category}</span>
                            {a.is_verified && (
                              <span className="dl-tag ok">
                                <CheckCircle2 size={11} /> 已核对
                              </span>
                            )}
                            <span style={{ fontSize: 12, color: 'var(--ink-3)' }}>{a.read_minutes} 分钟</span>
                            {a.has_podcast && (
                              <span className="dl-tag rose">
                                <Headphones size={11} /> 播客 · {a.podcast_duration}
                              </span>
                            )}
                          </div>
                          <div style={{ fontWeight: 700, fontSize: 16, lineHeight: 1.4 }}>{a.title}</div>
                          <div style={{ fontSize: 13.5, color: 'var(--ink-2)', marginTop: 4 }}>{a.summary}</div>
                        </div>
                        {a.cover_image && (
                          <img
                            src={resolveAssetUrl(a.cover_image)}
                            alt=""
                            className="dl-row-thumb"
                          />
                        )}
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )
        ) : (
          <div style={{ display: 'grid', gap: 32 }}>
            {groupedByCategory.map(([cat, list]) => (
              <div key={cat}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <h2 style={{ margin: 0, fontSize: 20 }}>{cat}</h2>
                    <span className="dl-tag">{catCounts[cat] || list.length} 篇</span>
                  </div>
                  <button
                    type="button"
                    className="dl-more"
                    onClick={() => {
                      setSelectedCat(cat);
                      setViewMode('time');
                    }}
                  >
                    看全部 <ArrowRight size={14} />
                  </button>
                </div>
                <div className="dl-grid-2">
                  {list.map((a) => (
                    <Link key={a.id} to={`/article/${a.slug}`} className="dl-card interactive" style={{ padding: 18 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--ink-3)', marginBottom: 6, flexWrap: 'wrap' }}>
                        <span>{formatShortDate(a.published_at)}</span>
                        <span>· 约 {a.read_minutes} 分钟</span>
                        <span>· {a.source_name}</span>
                        {a.has_podcast && (
                          <span className="dl-tag rose" style={{ marginLeft: 'auto' }}>
                            <Headphones size={11} /> {a.podcast_duration}
                          </span>
                        )}
                      </div>
                      <div style={{ fontWeight: 700, fontSize: 15.5, lineHeight: 1.4, marginBottom: 6 }}>{a.title}</div>
                      <div style={{ fontSize: 13.5, color: 'var(--ink-2)' }}>{a.summary}</div>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {hasMore && (
          <div style={{ textAlign: 'center', marginTop: 28 }}>
            <button type="button" className="dl-btn sec" onClick={loadMore} disabled={loadingMore}>
              {loadingMore ? '加载中...' : '加载更多解读'}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
