import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Headphones, Search } from 'lucide-react';
import { ARTICLE_CATEGORIES, type Article } from '@diulire/shared';
import { apiFetch, formatCnDate, formatShortDate, resolveAssetUrl } from '../lib/api';

export function JieduPage() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [catCounts, setCatCounts] = useState<Record<string, number>>({});
  const [selectedCat, setSelectedCat] = useState<string>('全部');
  const [viewMode, setViewMode] = useState<'time' | 'category'>('time');
  const [keyword, setKeyword] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (selectedCat !== '全部') params.set('category', selectedCat);
    if (keyword.trim()) params.set('q', keyword.trim());
    params.set('limit', '100');

    apiFetch<{ items: Article[]; category_counts: Array<{ category: string; count: number }> }>(
      `/articles?${params.toString()}`
    )
      .then((res) => {
        setArticles(res.items);
        const map: Record<string, number> = {};
        for (const c of res.category_counts) map[c.category] = c.count;
        setCatCounts(map);
      })
      .finally(() => setLoading(false));
  }, [selectedCat, keyword]);

  const totalCount = Object.values(catCounts).reduce((sum, n) => sum + n, 0) || articles.length;
  const featured = articles.find((a) => a.is_featured) || articles[0];

  const groupedByDate = useMemo(() => {
    const groups = new Map<string, Article[]>();
    for (const a of articles) {
      const day = a.published_at.slice(0, 10);
      if (!groups.has(day)) groups.set(day, []);
      groups.get(day)!.push(a);
    }
    return Array.from(groups.entries());
  }, [articles]);

  const groupedByCategory = useMemo(() => {
    const groups = new Map<string, Article[]>();
    for (const a of articles) {
      if (!groups.has(a.category)) groups.set(a.category, []);
      groups.get(a.category)!.push(a);
    }
    return Array.from(groups.entries());
  }, [articles]);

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

          <div style={{ position: 'relative', minWidth: 240, flex: '0 1 320px' }}>
            <Search
              size={15}
              style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-3)' }}
            />
            <input
              className="dl-input"
              style={{ paddingLeft: 34, height: 36 }}
              placeholder="在当前解读中筛选..."
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
            />
          </div>
        </div>
      </header>

      {/* FEATURED SPOTLIGHT */}
      {featured && selectedCat === '全部' && !keyword && (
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
        ) : articles.length === 0 ? (
          <div className="dl-card" style={{ padding: 36, textAlign: 'center', color: 'var(--ink-3)' }}>
            没有找到匹配的解读文章。
          </div>
        ) : viewMode === 'time' ? (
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
                    <Link key={a.id} to={`/article/${a.slug}`} className="dl-article-row">
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5, flexWrap: 'wrap' }}>
                          <span className="dl-tag">{a.category}</span>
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
                      <span style={{ fontSize: 12, color: 'var(--ink-3)', fontFamily: 'var(--font-mono)', flexShrink: 0 }}>
                        {formatShortDate(a.published_at)}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 32 }}>
            {groupedByCategory.map(([cat, list]) => (
              <div key={cat}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                  <h2 style={{ margin: 0, fontSize: 20 }}>{cat}</h2>
                  <span className="dl-tag">{list.length} 篇</span>
                </div>
                <div className="dl-grid-2">
                  {list.map((a) => (
                    <Link key={a.id} to={`/article/${a.slug}`} className="dl-card interactive" style={{ padding: 18 }}>
                      <div style={{ fontSize: 12, color: 'var(--ink-3)', marginBottom: 6 }}>
                        {formatShortDate(a.published_at)} · 约 {a.read_minutes} 分钟 · {a.source_name}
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
      </section>
    </div>
  );
}
