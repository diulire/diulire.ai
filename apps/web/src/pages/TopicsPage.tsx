import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Layers } from 'lucide-react';
import type { Topic } from '@diulire/shared';
import { apiFetch, formatShortDate, resolveAssetUrl } from '../lib/api';

export function TopicsPage() {
  const [topics, setTopics] = useState<Topic[]>([]);
  const [cat, setCat] = useState('全部');

  useEffect(() => {
    apiFetch<{ items: Topic[] }>('/topics')
      .then((res) => setTopics(res.items))
      .catch(() => {});
  }, []);

  const categories = ['全部', ...Array.from(new Set(topics.map((t) => t.category)))];
  const filtered = cat === '全部' ? topics : topics.filter((t) => t.category === cat);
  const hero = topics[0];

  return (
    <div className="dl-wrap" style={{ paddingBottom: 48 }}>
      <header className="dl-page-head">
        <div className="dl-kick">
          <Layers size={14} /> 专题 · 系统学习路线
        </div>
        <h1 className="dl-h1">想深入哪一个方向？</h1>
        <p className="dl-lede">选一个主题，从入门走到真实实践。每个专题都是一条按步骤排好的阅读路线。</p>
      </header>

      {hero && (
        <section style={{ marginTop: 14 }}>
          <Link to={`/topics/${hero.slug}`} className="dl-featured-card" style={{ display: 'grid' }}>
            <div>
              <span className="dl-tag rose" style={{ marginBottom: 12 }}>
                最近更新 · {hero.article_count || hero.article_ids.length} 篇解读
              </span>
              <h2 style={{ margin: '0 0 10px', fontSize: 28 }}>{hero.title}</h2>
              <p style={{ margin: '0 0 14px', color: 'var(--ink-2)', fontSize: 15 }}>{hero.subtitle}</p>
              <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--rose)', marginBottom: 16 }}>
                {hero.steps.join(' → ')}
              </div>
              <span className="dl-btn sm">
                开始按路线阅读 <ArrowRight size={14} />
              </span>
            </div>
            <div className="dl-featured-cover">
              <img src={resolveAssetUrl(hero.cover_image || '/images/topic-agents.jpg')} alt={hero.title} />
            </div>
          </Link>
        </section>
      )}

      <section className="dl-section">
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 22 }}>
          {categories.map((c) => (
            <button key={c} type="button" className={`dl-btn sm ${cat === c ? 'rose' : 'sec'}`} onClick={() => setCat(c)}>
              {c}
            </button>
          ))}
        </div>

        <div className="dl-grid-3">
          {filtered.map((t) => (
            <Link
              key={t.id}
              to={`/topics/${t.slug}`}
              className="dl-card interactive"
              style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column' }}
            >
              <div style={{ aspectRatio: '16 / 9', overflow: 'hidden', background: 'var(--bg-2)' }}>
                <img
                  src={resolveAssetUrl(t.cover_image || '/images/topic-agents.jpg')}
                  alt={t.title}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              </div>
              <div style={{ padding: 18, flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="dl-tag">{t.category}</span>
                  <span style={{ fontSize: 12, color: 'var(--ink-3)' }}>{t.article_count || t.article_ids.length} 篇</span>
                </div>
                <h3 style={{ margin: 0, fontSize: 17.5 }}>{t.title}</h3>
                <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-2)', lineHeight: 1.55 }}>{t.subtitle}</p>
                <div style={{ marginTop: 'auto', paddingTop: 8, fontSize: 12.5, fontWeight: 600, color: 'var(--rose)' }}>
                  {t.steps.join(' → ')}
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

export function TopicDetailPage() {
  const { slug } = useParams();
  const [topic, setTopic] = useState<Topic | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    apiFetch<{ topic: Topic }>(`/topics/${slug}`)
      .then((res) => setTopic(res.topic))
      .catch(() => setTopic(null))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) return <div className="dl-wrap" style={{ paddingTop: 64, color: 'var(--ink-3)' }}>加载专题中...</div>;
  if (!topic) return <div className="dl-wrap" style={{ paddingTop: 64 }}>未找到该专题。</div>;

  return (
    <div className="dl-wrap" style={{ paddingBottom: 48 }}>
      <header className="dl-page-head">
        <Link to="/topics" className="dl-more" style={{ marginBottom: 16 }}>
          <ArrowLeft size={15} /> 返回全部专题
        </Link>
        <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
          <span className="dl-tag rose">{topic.category}</span>
          <span className="dl-tag">{topic.articles?.length || 0} 篇精选解读</span>
        </div>
        <h1 className="dl-h1">{topic.title}</h1>
        <p className="dl-lede">{topic.subtitle}</p>

        {/* STEPPER */}
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 22 }}>
          {topic.steps.map((step, i) => (
            <div
              key={step}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '8px 14px',
                borderRadius: 12,
                background: 'var(--bg-2)',
                border: '1px solid var(--line)',
                fontSize: 13.5,
                fontWeight: 600,
              }}
            >
              <span style={{ color: 'var(--rose)', fontFamily: 'var(--font-mono)' }}>0{i + 1}</span>
              <span>{step}</span>
            </div>
          ))}
        </div>
      </header>

      <section style={{ marginTop: 24, display: 'grid', gap: 12 }}>
        {(topic.articles || []).map((a, idx) => (
          <Link key={a.id} to={`/article/${a.slug}`} className="dl-article-row">
            <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, color: 'var(--rose)', fontSize: 15, paddingTop: 2 }}>
              {String(idx + 1).padStart(2, '0')}
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 700, fontSize: 16, lineHeight: 1.4 }}>{a.title}</div>
              <div style={{ fontSize: 13.5, color: 'var(--ink-2)', marginTop: 4 }}>{a.summary}</div>
              <div style={{ fontSize: 12, color: 'var(--ink-3)', marginTop: 6 }}>
                {a.category} · 约 {a.read_minutes} 分钟 · {formatShortDate(a.published_at)}
              </div>
            </div>
          </Link>
        ))}
      </section>
    </div>
  );
}
