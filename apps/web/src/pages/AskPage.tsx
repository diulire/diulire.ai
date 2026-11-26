import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, BookOpen, MessageSquareText, Send, Sparkles } from 'lucide-react';
import type { AskResponse } from '@diulire/shared';
import { apiFetch } from '../lib/api';
import { useApp } from '../context/AppContext';
import { MarkdownRenderer } from '../components/MarkdownRenderer';

const SUGGESTED_QUESTIONS = [
  'Claude Ship 指南解决了什么问题？适合哪些团队？',
  '微软 MAI 语音和编程模型的成本降到了多少？',
  '企业 AI 化为什么光买账号效果有限？',
  'LangChain 知识工厂是怎么防止内部文档过期的？',
  '商业海报怎么去掉廉价 AI 味？',
];

export function AskPage() {
  const { user, refreshUser } = useApp();
  const [searchParams] = useSearchParams();
  const [input, setInput] = useState(searchParams.get('q') || '');
  const [history, setHistory] = useState<AskResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const runAsk = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed || loading) return;
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<AskResponse>('/ask', {
        method: 'POST',
        body: JSON.stringify({ question: trimmed }),
      });
      setHistory((prev) => [res, ...prev]);
      setInput('');
      if (user) refreshUser();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const initialQ = searchParams.get('q');
    if (initialQ) {
      runAsk(initialQ);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const remaining = user ? Math.max(0, user.ask_quota_limit - user.ask_quota_used) : 5;

  return (
    <div className="dl-wrap" style={{ paddingBottom: 48 }}>
      <header className="dl-page-head">
        <div className="dl-kick">
          <MessageSquareText size={14} /> 问 Diulire · 只用站内解读回答
        </div>
        <h1 className="dl-h1">今天想弄明白什么？</h1>
        <p className="dl-lede">
          每一句回答都来自 Diulire.AI 站内已核对的解读库，并附上可跳转的编号出处；站上没写过的，会直说不编造。
        </p>
      </header>

      {/* ASK COMPOSER */}
      <div className="dl-card" style={{ padding: 20, marginTop: 12, background: 'var(--bg-2)' }}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runAsk(input);
          }}
          style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}
        >
          <input
            className="dl-input"
            style={{ flex: '1 1 280px', height: 44 }}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="输入你的问题，例如：Claude Ship 适合独立开发者吗？"
          />
          <button type="submit" className="dl-btn rose" style={{ height: 44 }} disabled={loading}>
            <Send size={15} /> {loading ? '检索解读中...' : '提问'}
          </button>
        </form>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginTop: 12 }}>
          <div style={{ fontSize: 12.5, color: 'var(--ink-3)' }}>
            {user
              ? `当前账号剩余提问额度：${remaining} / ${user.ask_quota_limit} 次`
              : '未登录可体验试问；免费账号 5 次，会员每天 30 次。'}
          </div>
          <Link to="/membership" style={{ fontSize: 12.5, color: 'var(--rose)', fontWeight: 600 }}>
            升级会员享每天 30 次 →
          </Link>
        </div>

        {error && <div style={{ marginTop: 10, fontSize: 13.5, color: 'var(--rose)' }}>{error}</div>}
      </div>

      {/* SUGGESTED QUESTIONS */}
      {history.length === 0 && (
        <section style={{ marginTop: 28 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink-3)', marginBottom: 12 }}>试试直接问这些：</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            {SUGGESTED_QUESTIONS.map((q) => (
              <button key={q} type="button" className="dl-btn sec sm" onClick={() => runAsk(q)}>
                <Sparkles size={13} color="var(--rose)" /> {q}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* ANSWERS STREAM */}
      <section style={{ marginTop: 28, display: 'grid', gap: 20 }}>
        {history.map((item, idx) => (
          <div key={idx} className="dl-card" style={{ padding: 24 }}>
            <div style={{ fontSize: 17, fontWeight: 700, marginBottom: 14, display: 'flex', gap: 10, alignItems: 'center' }}>
              <span className="dl-tag rose">问</span>
              <span>{item.question}</span>
            </div>

            <div className="dl-prose" style={{ maxWidth: '100%', fontSize: 15 }}>
              <MarkdownRenderer content={item.answer} />
            </div>

            {item.citations.length > 0 && (
              <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid var(--line)' }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink-3)', marginBottom: 10 }}>
                  引用出处（点击直达站内原文）
                </div>
                <div style={{ display: 'grid', gap: 8 }}>
                  {item.citations.map((c) => (
                    <Link
                      key={c.article_id}
                      to={`/article/${c.slug}`}
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 10,
                        padding: '10px 14px',
                        borderRadius: 12,
                        background: 'var(--bg-2)',
                        border: '1px solid var(--line)',
                      }}
                    >
                      <span
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: 6,
                          background: 'var(--rose-soft)',
                          color: 'var(--rose)',
                          fontFamily: 'var(--font-mono)',
                          fontWeight: 700,
                          fontSize: 12,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        {c.index}
                      </span>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 700, fontSize: 14 }}>{c.title}</div>
                        <div style={{ fontSize: 12.5, color: 'var(--ink-2)', marginTop: 3 }}>{c.excerpt}...</div>
                      </div>
                      <ArrowRight size={15} color="var(--ink-3)" style={{ flexShrink: 0, marginTop: 4 }} />
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
      </section>
    </div>
  );
}
