import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, GraduationCap } from 'lucide-react';
import type { Article } from '@diulire/shared';
import { apiFetch } from '../lib/api';

interface TutorialData {
  total_practical: number;
  series: Array<{
    id: string;
    badge: string;
    title: string;
    description: string;
    avg_minutes: number;
    articles: Article[];
  }>;
  all_articles: Article[];
}

export function TutorialsPage() {
  const [data, setData] = useState<TutorialData | null>(null);

  useEffect(() => {
    apiFetch<TutorialData>('/tutorials')
      .then(setData)
      .catch(() => {});
  }, []);

  if (!data) {
    return <div className="dl-wrap" style={{ paddingTop: 64, color: 'var(--ink-3)' }}>加载教程与课程...</div>;
  }

  const goals = [
    {
      title: '用 AI 写代码与自动化交付',
      desc: 'Claude Ship、多 Agent 自检循环与 AGENTS.md 编写原则',
      filter: (a: Article) => a.tags.some((t) => /Claude|代码|Agent|提示词/.test(t)),
    },
    {
      title: '做商业海报与视觉内容',
      desc: '杂志级版式、角色一致性锁定与高性价比视频生成',
      filter: (a: Article) => a.category === '商业视觉实战' || a.tags.some((t) => /海报|视觉|Midjourney/.test(t)),
    },
    {
      title: '搭团队知识库与 Bot 工作流',
      desc: '知识工厂、四层记忆架构与财务/办公 Bot 分级放权',
      filter: (a: Article) => a.tags.some((t) => /知识|记忆|Bot|Skills|MCP/.test(t)),
    },
  ];

  return (
    <div className="dl-wrap" style={{ paddingBottom: 48 }}>
      <header className="dl-page-head">
        <div className="dl-kick">
          <GraduationCap size={14} /> 教程与课程
        </div>
        <h1 className="dl-h1">不止看懂，还要做出来。</h1>
        <p className="dl-lede">
          把解读站里能照着一步步落地的实操指南沉淀成系列课与目标地图，共精选 {data.total_practical} 篇硬核实操。
        </p>
      </header>

      <section className="dl-section" style={{ paddingTop: 26 }}>
        <div className="dl-section-head">
          <div>
            <div className="dl-kick">Diulire 自研系列</div>
            <h2 className="dl-h2">两套成体系的实战小课</h2>
          </div>
        </div>

        <div className="dl-grid-2">
          {data.series.map((s) => (
            <div key={s.id} className="dl-card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <span className="dl-tag rose">{s.badge}</span>
                <h3 style={{ margin: '10px 0 6px', fontSize: 22 }}>{s.title}</h3>
                <p style={{ margin: 0, fontSize: 14, color: 'var(--ink-2)' }}>{s.description}</p>
              </div>
              <div style={{ display: 'grid', gap: 8 }}>
                {s.articles.slice(0, 4).map((a) => (
                  <Link
                    key={a.id}
                    to={`/article/${a.slug}`}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: 10,
                      padding: '10px 12px',
                      borderRadius: 10,
                      background: 'var(--bg-2)',
                      fontSize: 13.5,
                      fontWeight: 600,
                    }}
                  >
                    <span>{a.title}</span>
                    <span style={{ color: 'var(--ink-3)', whiteSpace: 'nowrap' }}>{a.read_minutes} 分钟</span>
                  </Link>
                ))}
              </div>
              <Link to="/jiedu" className="dl-more" style={{ marginTop: 'auto' }}>
                浏览更多实操 <ArrowRight size={14} />
              </Link>
            </div>
          ))}
        </div>
      </section>

      <section className="dl-section">
        <div className="dl-section-head">
          <div>
            <div className="dl-kick">按目标挑</div>
            <h2 className="dl-h2">你现在想做什么？</h2>
          </div>
        </div>
        <div className="dl-grid-3">
          {goals.map((g) => {
            const matched = data.all_articles.filter(g.filter).slice(0, 3);
            return (
              <div key={g.title} className="dl-card" style={{ padding: 20, display: 'grid', gap: 12 }}>
                <div>
                  <h3 style={{ margin: '0 0 4px', fontSize: 17 }}>{g.title}</h3>
                  <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-3)' }}>{g.desc}</p>
                </div>
                <div style={{ display: 'grid', gap: 8 }}>
                  {matched.map((a) => (
                    <Link
                      key={a.id}
                      to={`/article/${a.slug}`}
                      style={{
                        padding: '9px 11px',
                        borderRadius: 10,
                        background: 'var(--bg-2)',
                        fontSize: 13,
                        fontWeight: 600,
                        lineHeight: 1.45,
                      }}
                    >
                      {a.title}
                    </Link>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
