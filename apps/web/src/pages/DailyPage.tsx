import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ExternalLink, Newspaper } from 'lucide-react';
import type { DailyBrief } from '@diulire/shared';
import { apiFetch } from '../lib/api';
import { useApp } from '../context/AppContext';

export function DailyPage() {
  const { setSubscribeModalOpen } = useApp();
  const [briefs, setBriefs] = useState<DailyBrief[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ items: DailyBrief[] }>('/daily')
      .then((res) => setBriefs(res.items))
      .finally(() => setLoading(false));
  }, []);

  const current = briefs[activeIndex];

  return (
    <div className="dl-wrap" style={{ paddingBottom: 48 }}>
      <header className="dl-page-head">
        <div className="dl-kick">
          <Newspaper size={14} /> 每日 AI 日报 · 整份免费看
        </div>
        <h1 className="dl-h1">我的日报</h1>
        <p className="dl-lede">
          每天早上替你读完当天的全球 AI 线索，筛出真正值得关注的几件事：每条一句话、关键数字、对谁有用，附原文链接与站内深读。
        </p>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginTop: 22 }}>
          <div className="dl-seg">
            {briefs.map((b, idx) => (
              <button
                key={b.id}
                type="button"
                className={idx === activeIndex ? 'active' : ''}
                onClick={() => setActiveIndex(idx)}
              >
                {idx === 0 ? `最新 · ${b.brief_date}` : b.brief_date}
              </button>
            ))}
          </div>
          <button type="button" className="dl-btn rose sm" onClick={() => setSubscribeModalOpen(true)}>
            每晚 20:00 邮件推送
          </button>
        </div>
      </header>

      {loading ? (
        <div style={{ color: 'var(--ink-3)', marginTop: 24 }}>正在加载日报...</div>
      ) : !current ? (
        <div className="dl-card" style={{ padding: 32, marginTop: 20 }}>暂无日报内容。</div>
      ) : (
        <div style={{ marginTop: 20, display: 'grid', gap: 18 }}>
          <div className="dl-card" style={{ padding: 24, background: 'var(--bg-2)' }}>
            <div style={{ fontSize: 12.5, fontFamily: 'var(--font-mono)', color: 'var(--rose)', fontWeight: 700 }}>
              {current.brief_date} · 共 {current.items.length} 条重点
            </div>
            <h2 style={{ margin: '8px 0 8px', fontSize: 22, lineHeight: 1.35 }}>{current.headline}</h2>
            <p style={{ margin: 0, fontSize: 14.5, color: 'var(--ink-2)' }}>{current.intro}</p>
          </div>

          <div style={{ display: 'grid', gap: 14 }}>
            {current.items.map((item, idx) => (
              <div key={item.id} className="dl-card" style={{ padding: 22 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10, flexWrap: 'wrap' }}>
                  <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, fontSize: 15, color: 'var(--rose)' }}>
                    0{idx + 1}
                  </span>
                  <span className="dl-tag">{item.category}</span>
                  <span style={{ fontSize: 12.5, color: 'var(--ink-3)' }}>来源：{item.source_name}</span>
                </div>

                <h3 style={{ margin: '0 0 12px', fontSize: 18.5, lineHeight: 1.38 }}>{item.title}</h3>

                <div className="dl-grid-3" style={{ gap: 10, marginBottom: 14 }}>
                  <div style={{ padding: 12, borderRadius: 12, background: 'var(--bg-2)' }}>
                    <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--ink-3)', marginBottom: 4 }}>一句话</div>
                    <div style={{ fontSize: 13.5, lineHeight: 1.55 }}>{item.one_liner}</div>
                  </div>
                  <div style={{ padding: 12, borderRadius: 12, background: 'var(--bg-2)' }}>
                    <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--rose)', marginBottom: 4 }}>关键数字</div>
                    <div style={{ fontSize: 13.5, lineHeight: 1.55, fontWeight: 600 }}>{item.key_metrics}</div>
                  </div>
                  <div style={{ padding: 12, borderRadius: 12, background: 'var(--bg-2)' }}>
                    <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--ok)', marginBottom: 4 }}>对谁有用</div>
                    <div style={{ fontSize: 13.5, lineHeight: 1.55 }}>{item.useful_for}</div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  {item.article_slug && (
                    <Link to={`/article/${item.article_slug}`} className="dl-btn sm">
                      读站内完整解读 <ArrowRight size={13} />
                    </Link>
                  )}
                  {item.source_url && (
                    <a href={item.source_url} target="_blank" rel="noreferrer" className="dl-btn sec sm">
                      查看原文出处 <ExternalLink size={12} />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
