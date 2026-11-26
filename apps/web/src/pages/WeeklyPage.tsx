import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import type { Article, WeeklyIssue } from '@diulire/shared';
import { apiFetch, formatShortDate, resolveAssetUrl } from '../lib/api';

const LINE_COLORS: Record<string, string> = {
  深度: '#e54873',
  产品发布: '#2b6cb0',
  'AI 实操': '#147a4a',
  研究解读: '#9a6a0c',
  商业动态: '#c26d1f',
  商业视觉实战: '#b83280',
  洞察: '#4a5568',
};

export function WeeklyPage() {
  const { code } = useParams();
  const navigate = useNavigate();
  const [issues, setIssues] = useState<WeeklyIssue[]>([]);
  const [highlightCat, setHighlightCat] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ items: WeeklyIssue[] }>('/weekly')
      .then((res) => setIssues(res.items))
      .finally(() => setLoading(false));
  }, []);

  const currentIdx = useMemo(() => {
    if (!code || issues.length === 0) return 0;
    const idx = issues.findIndex((i) => i.code.toLowerCase() === code.toLowerCase());
    return idx >= 0 ? idx : 0;
  }, [code, issues]);

  const current = issues[currentIdx];

  const lines = useMemo(() => {
    if (!current?.articles) return [];
    const map = new Map<string, Article[]>();
    for (const a of current.articles) {
      if (!map.has(a.category)) map.set(a.category, []);
      map.get(a.category)!.push(a);
    }
    return Array.from(map.entries());
  }, [current]);

  if (loading) {
    return <div className="dl-wrap" style={{ paddingTop: 64, color: 'var(--ink-3)' }}>正在加载 Diulire 周报...</div>;
  }

  if (!current) {
    return <div className="dl-wrap" style={{ paddingTop: 64 }}>暂无周报。</div>;
  }

  const prevIssue = issues[currentIdx + 1];
  const nextIssue = issues[currentIdx - 1];

  return (
    <div className="dl-wrap" style={{ paddingBottom: 48 }}>
      <header className="dl-page-head">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div className="dl-kick">
            <CalendarDays size={14} /> Diulire 周报 第 {current.issue_number} 期 · {current.date_range}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="dl-btn sec sm"
              disabled={!prevIssue}
              onClick={() => prevIssue && navigate(`/weekly/${prevIssue.code}`)}
            >
              <ChevronLeft size={14} /> 上一期
            </button>
            <button
              type="button"
              className="dl-btn sec sm"
              disabled={!nextIssue}
              onClick={() => nextIssue && navigate(`/weekly/${nextIssue.code}`)}
            >
              下一期 <ChevronRight size={14} />
            </button>
          </div>
        </div>

        <h1 className="dl-h1">{current.headline}</h1>
        <p className="dl-lede">{current.summary}</p>

        <div style={{ display: 'flex', gap: 22, flexWrap: 'wrap', marginTop: 22, fontSize: 13.5, color: 'var(--ink-2)' }}>
          <span>
            <strong style={{ fontSize: 22, color: 'var(--ink)' }}>{current.articles?.length || 0}</strong> 篇解读
          </span>
          <span>
            <strong style={{ fontSize: 22, color: 'var(--ink)' }}>{lines.length}</strong> 条内容线
          </span>
          <span>
            <strong style={{ fontSize: 22, color: 'var(--rose)' }}>{current.active_days}/7</strong> 天有更新
          </span>
        </div>
      </header>

      {/* COVER STORY */}
      {current.cover_article && (
        <section style={{ marginTop: 18 }}>
          <Link to={`/article/${current.cover_article.slug}`} className="dl-featured-card" style={{ display: 'grid' }}>
            <div>
              <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
                <span className="dl-tag rose">封面故事</span>
                <span className="dl-tag">{current.cover_article.category}</span>
                <span style={{ fontSize: 12.5, color: 'var(--ink-3)' }}>约 {current.cover_article.read_minutes} 分钟</span>
              </div>
              <h2 style={{ margin: '0 0 10px', fontSize: 24, lineHeight: 1.3 }}>{current.cover_article.title}</h2>
              <p style={{ margin: 0, color: 'var(--ink-2)', fontSize: 14.5 }}>{current.cover_article.summary}</p>
            </div>
            <div className="dl-featured-cover">
              <img src={resolveAssetUrl('/images/weekly-cover.jpg')} alt={current.cover_article.title} />
            </div>
          </Link>
        </section>
      )}

      {/* MUST READS TOP 3 */}
      {current.must_reads && current.must_reads.length > 0 && (
        <section className="dl-section">
          <div className="dl-section-head">
            <div>
              <div className="dl-kick">本周必读</div>
              <h2 className="dl-h2">没时间全看，先读这 3 篇</h2>
            </div>
          </div>
          <div className="dl-grid-3">
            {current.must_reads.map((a, i) => (
              <Link key={a.id} to={`/article/${a.slug}`} className="dl-card interactive" style={{ padding: 20 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 15, fontWeight: 800, color: 'var(--rose)' }}>
                    0{i + 1}
                  </span>
                  <span className="dl-tag">{a.category}</span>
                </div>
                <h3 style={{ margin: '0 0 8px', fontSize: 16, lineHeight: 1.4 }}>{a.title}</h3>
                <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-2)' }}>{a.summary}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* WEEKLY RHYTHM MATRIX */}
      <section className="dl-section">
        <div className="dl-card" style={{ padding: 24, background: 'var(--bg-2)' }}>
          <div style={{ marginBottom: 14 }}>
            <div className="dl-kick">本周节奏</div>
            <h2 style={{ margin: '4px 0 4px', fontSize: 20 }}>7 天里有 {current.active_days} 天在更新</h2>
            <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-2)' }}>
              每一格是一篇解读，颜色对应它的内容线。点一格直接读；点下方图例只高亮那一条线。
            </p>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
            {(current.articles || []).map((a) => {
              const color = LINE_COLORS[a.category] || '#e54873';
              const dimmed = highlightCat && highlightCat !== a.category;
              return (
                <Link
                  key={a.id}
                  to={`/article/${a.slug}`}
                  title={`${a.category} · ${a.title}`}
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 9,
                    background: color,
                    opacity: dimmed ? 0.2 : 0.92,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#fff',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    fontWeight: 700,
                    transition: 'transform 0.14s, opacity 0.14s',
                  }}
                >
                  {formatShortDate(a.published_at).slice(3)}
                </Link>
              );
            })}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button
              type="button"
              className={`dl-btn sm ${!highlightCat ? 'rose' : 'sec'}`}
              onClick={() => setHighlightCat(null)}
            >
              全部显示
            </button>
            {lines.map(([cat, list]) => (
              <button
                key={cat}
                type="button"
                className={`dl-btn sm ${highlightCat === cat ? 'rose' : 'sec'}`}
                onClick={() => setHighlightCat(highlightCat === cat ? null : cat)}
              >
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: 99,
                    background: LINE_COLORS[cat] || '#e54873',
                    display: 'inline-block',
                  }}
                />
                {cat} {list.length}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* CONTENT LINES */}
      <section className="dl-section">
        <div className="dl-section-head">
          <div>
            <div className="dl-kick">{lines.length} 条内容线</div>
            <h2 className="dl-h2">沿一条线，把这周补完</h2>
          </div>
        </div>

        <div style={{ display: 'grid', gap: 24 }}>
          {lines
            .filter(([cat]) => !highlightCat || highlightCat === cat)
            .map(([cat, list], idx) => (
              <div key={cat} className="dl-card" style={{ padding: 22 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                  <span
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: 12,
                      fontWeight: 800,
                      padding: '2px 8px',
                      borderRadius: 6,
                      background: LINE_COLORS[cat] || 'var(--rose)',
                      color: '#fff',
                    }}
                  >
                    L{idx + 1}
                  </span>
                  <h3 style={{ margin: 0, fontSize: 18 }}>{cat}</h3>
                  <span style={{ fontSize: 12.5, color: 'var(--ink-3)', marginLeft: 'auto' }}>{list.length} 篇</span>
                </div>
                <div style={{ display: 'grid', gap: 8 }}>
                  {list.map((a) => (
                    <Link
                      key={a.id}
                      to={`/article/${a.slug}`}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 12,
                        padding: '10px 12px',
                        borderRadius: 10,
                        background: 'var(--bg-2)',
                      }}
                    >
                      <span style={{ fontWeight: 600, fontSize: 14.5 }}>{a.title}</span>
                      <span style={{ fontSize: 12, color: 'var(--ink-3)', whiteSpace: 'nowrap' }}>
                        {formatShortDate(a.published_at)} · {a.read_minutes} 分钟
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
        </div>
      </section>

      {/* PAST ISSUES */}
      <section className="dl-section">
        <div className="dl-section-head">
          <div>
            <div className="dl-kick">往期周报</div>
            <h2 className="dl-h2">按周翻，点一期就进去</h2>
          </div>
        </div>
        <div className="dl-grid-3">
          {issues.map((iss) => (
            <Link
              key={iss.id}
              to={`/weekly/${iss.code}`}
              className="dl-card interactive"
              style={{
                padding: 20,
                borderColor: iss.code === current.code ? 'var(--rose)' : undefined,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <span className={`dl-tag ${iss.code === current.code ? 'rose' : ''}`}>{iss.code}</span>
                <span style={{ fontSize: 12, color: 'var(--ink-3)' }}>{iss.date_range}</span>
              </div>
              <div style={{ fontWeight: 700, fontSize: 15.5, marginBottom: 8 }}>{iss.headline}</div>
              <div style={{ fontSize: 12.5, color: 'var(--rose)', fontWeight: 600 }}>
                {iss.code === current.code ? '正在看这一期' : '进入这一期 →'}
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
