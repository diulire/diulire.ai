import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronUp, Lock, Sparkles } from 'lucide-react';
import type { InspirationItem } from '@diulire/shared';
import { apiFetch } from '../lib/api';
import { useApp } from '../context/AppContext';
import { MarkdownRenderer } from '../components/MarkdownRenderer';

export function InspirationsPage() {
  const { user } = useApp();
  const [items, setItems] = useState<InspirationItem[]>([]);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  useEffect(() => {
    apiFetch<{ items: InspirationItem[] }>('/inspirations')
      .then((res) => setItems(res.items))
      .catch(() => {});
  }, [user]);

  return (
    <div className="dl-wrap" style={{ paddingBottom: 48 }}>
      <header className="dl-page-head">
        <div className="dl-kick">
          <Sparkles size={14} /> 灵感库 · 原来还可以这样？
        </div>
        <h1 className="dl-h1">别人用 AI 做成的事，每件都能拆开看</h1>
        <p className="dl-lede">
          卡片速览所有人都能免费翻；点进去的完整实现步骤、提示词与工具链配置，供会员随时复刻。
        </p>
      </header>

      <section style={{ marginTop: 22, display: 'grid', gap: 16 }}>
        {items.map((item) => {
          const isOpen = expandedId === item.id;
          return (
            <div key={item.id} className="dl-card" style={{ padding: 22 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {item.tags.map((t) => (
                    <span key={t} className="dl-tag">
                      {t}
                    </span>
                  ))}
                  {item.is_member_only ? (
                    <span className="dl-tag gold">会员完整拆解</span>
                  ) : (
                    <span className="dl-tag ok">免费公开样例</span>
                  )}
                </div>
                <span style={{ fontSize: 12, color: 'var(--ink-3)' }}>{item.source_name}</span>
              </div>

              <h2 style={{ margin: '0 0 14px', fontSize: 20, lineHeight: 1.38 }}>{item.title}</h2>

              <div className="dl-grid-2" style={{ gap: 12, marginBottom: 16 }}>
                <div style={{ padding: 14, borderRadius: 12, background: 'var(--bg-2)' }}>
                  <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--ink-3)', marginBottom: 4 }}>以前</div>
                  <div style={{ fontSize: 14, color: 'var(--ink-2)' }}>{item.before_text}</div>
                </div>
                <div style={{ padding: 14, borderRadius: 12, background: 'var(--rose-soft)' }}>
                  <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--rose)', marginBottom: 4 }}>现在这样</div>
                  <div style={{ fontSize: 14, color: 'var(--ink)', fontWeight: 500 }}>{item.after_text}</div>
                </div>
              </div>

              <button
                type="button"
                className="dl-btn sec sm"
                onClick={() => setExpandedId(isOpen ? null : item.id)}
              >
                {item.locked ? <Lock size={13} /> : isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                {item.locked ? '会员解锁完整拆解' : isOpen ? '收起拆解' : '展开怎么做到的'}
              </button>

              {isOpen && (
                <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--line)' }}>
                  {item.locked ? (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
                      <div style={{ fontSize: 14, color: 'var(--ink-2)' }}>
                        完整拆解包含具体工具链、代码/提示词模板与避坑记录，登录会员账号即可全部展开。
                      </div>
                      <Link to="/membership" className="dl-btn rose sm">
                        查看会员计划 / 兑换激活码
                      </Link>
                    </div>
                  ) : (
                    <div className="dl-prose" style={{ maxWidth: '100%' }}>
                      <MarkdownRenderer content={item.full_guide_md} />
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
}
