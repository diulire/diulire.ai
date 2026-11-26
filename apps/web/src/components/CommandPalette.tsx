import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen, Headphones, Layers, MessageSquareText, Search, Sparkles, X } from 'lucide-react';
import type { Article, InspirationItem, PodcastEpisode, Topic } from '@diulire/shared';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../lib/api';

interface SearchResults {
  articles: Article[];
  topics: Topic[];
  podcasts: PodcastEpisode[];
  inspirations: InspirationItem[];
}

export function CommandPalette() {
  const { cmdkOpen, setCmdkOpen, playPodcast } = useApp();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SearchResults>({
    articles: [],
    topics: [],
    podcasts: [],
    inspirations: [],
  });

  useEffect(() => {
    if (!cmdkOpen) return;
    if (!query.trim()) {
      setResults({ articles: [], topics: [], podcasts: [], inspirations: [] });
      return;
    }
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const data = await apiFetch<SearchResults>(`/search?q=${encodeURIComponent(query.trim())}`);
        setResults(data);
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    }, 180);
    return () => window.clearTimeout(timer);
  }, [query, cmdkOpen]);

  if (!cmdkOpen) return null;

  const go = (path: string) => {
    setCmdkOpen(false);
    navigate(path);
  };

  const askDirect = () => {
    setCmdkOpen(false);
    navigate(`/ask?q=${encodeURIComponent(query.trim())}`);
  };

  const hasAny =
    results.articles.length > 0 ||
    results.topics.length > 0 ||
    results.podcasts.length > 0 ||
    results.inspirations.length > 0;

  return (
    <div className="dl-backdrop" onClick={() => setCmdkOpen(false)}>
      <div className="dl-cmdk" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="站内搜索">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '14px 18px',
            borderBottom: '1px solid var(--line)',
          }}
        >
          <Search size={18} color="var(--ink-3)" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && query.trim()) askDirect();
            }}
            placeholder="搜索 AI 解读、专题、播客，或直接输入问题问 Diulire..."
            style={{
              flex: 1,
              border: 0,
              background: 'transparent',
              color: 'var(--ink)',
              fontSize: 15,
              outline: 'none',
            }}
          />
          <button type="button" className="dl-icon-btn" onClick={() => setCmdkOpen(false)}>
            <X size={16} />
          </button>
        </div>

        <div style={{ overflowY: 'auto', padding: 14, display: 'grid', gap: 14 }}>
          {query.trim() && (
            <button
              type="button"
              onClick={askDirect}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '12px 14px',
                borderRadius: 12,
                background: 'var(--rose-soft)',
                color: 'var(--rose)',
                fontWeight: 600,
                fontSize: 13.5,
                textAlign: 'left',
              }}
            >
              <MessageSquareText size={16} />
              <span style={{ flex: 1 }}>直接问 Diulire：「{query.trim()}」（基于站内解读带出处作答）</span>
              <ArrowRight size={15} />
            </button>
          )}

          {!query.trim() && (
            <div style={{ display: 'grid', gap: 8 }}>
              <div style={{ fontSize: 12, color: 'var(--ink-3)', padding: '0 6px' }}>热门搜索词</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {['Claude Ship', '语音模型', 'MCP', '知识工厂', '企业 AI 化', '商业海报'].map((kw) => (
                  <button key={kw} type="button" className="dl-btn sec sm" onClick={() => setQuery(kw)}>
                    {kw}
                  </button>
                ))}
              </div>
            </div>
          )}

          {loading && <div style={{ fontSize: 13, color: 'var(--ink-3)', padding: 8 }}>搜索中...</div>}

          {!loading && query.trim() && !hasAny && (
            <div style={{ fontSize: 13.5, color: 'var(--ink-3)', padding: '12px 6px' }}>
              未找到直接匹配条目，你可以点击上方「直接问 Diulire」试试。
            </div>
          )}

          {results.articles.length > 0 && (
            <div>
              <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--ink-3)', padding: '4px 8px 6px' }}>AI 解读</div>
              <div style={{ display: 'grid', gap: 4 }}>
                {results.articles.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => go(`/article/${a.slug}`)}
                    className="dl-nav-item"
                    style={{ textAlign: 'left', whiteSpace: 'normal', alignItems: 'flex-start' }}
                  >
                    <BookOpen size={15} style={{ marginTop: 3 }} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600, color: 'var(--ink)', fontSize: 13.5 }}>{a.title}</div>
                      <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>
                        {a.category} · 约 {a.read_minutes} 分钟
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {results.topics.length > 0 && (
            <div>
              <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--ink-3)', padding: '4px 8px 6px' }}>专题</div>
              {results.topics.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => go(`/topics/${t.slug}`)}
                  className="dl-nav-item"
                  style={{ width: '100%', textAlign: 'left' }}
                >
                  <Layers size={15} />
                  <span>{t.title}</span>
                  <span className="dl-nav-meta">{t.category}</span>
                </button>
              ))}
            </div>
          )}

          {results.podcasts.length > 0 && (
            <div>
              <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--ink-3)', padding: '4px 8px 6px' }}>播客</div>
              {results.podcasts.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    playPodcast(p);
                    setCmdkOpen(false);
                  }}
                  className="dl-nav-item"
                  style={{ width: '100%', textAlign: 'left' }}
                >
                  <Headphones size={15} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    EP.{p.episode_no} {p.title}
                  </span>
                  <span className="dl-nav-meta">{p.duration}</span>
                </button>
              ))}
            </div>
          )}

          {results.inspirations.length > 0 && (
            <div>
              <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--ink-3)', padding: '4px 8px 6px' }}>灵感库</div>
              {results.inspirations.map((ins) => (
                <button
                  key={ins.id}
                  type="button"
                  onClick={() => go('/inspirations')}
                  className="dl-nav-item"
                  style={{ width: '100%', textAlign: 'left' }}
                >
                  <Sparkles size={15} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{ins.title}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
