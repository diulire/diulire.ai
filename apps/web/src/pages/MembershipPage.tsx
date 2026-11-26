import React, { useState } from 'react';
import { Check, Crown, Gift } from 'lucide-react';
import type { UserProfile } from '@diulire/shared';
import { apiFetch } from '../lib/api';
import { useApp } from '../context/AppContext';

export function MembershipPage() {
  const { user, setUser, settings, openAuthModal, setSubscribeModalOpen, toast } = useApp();
  const [code, setCode] = useState('');
  const [loadingTier, setLoadingTier] = useState<string | null>(null);

  const isMember = Boolean(user && user.membership_tier !== 'free');

  const upgrade = async (tier: 'monthly' | 'yearly') => {
    if (!user) {
      openAuthModal('login');
      return;
    }
    setLoadingTier(tier);
    try {
      const res = await apiFetch<{ user: UserProfile; message: string }>('/auth/upgrade', {
        method: 'POST',
        body: JSON.stringify({ tier }),
      });
      setUser(res.user);
      toast(res.message);
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setLoadingTier(null);
    }
  };

  const redeem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      openAuthModal('login');
      return;
    }
    try {
      const res = await apiFetch<{ user: UserProfile; message: string }>('/auth/redeem', {
        method: 'POST',
        body: JSON.stringify({ code }),
      });
      setUser(res.user);
      setCode('');
      toast(res.message);
    } catch (err) {
      toast((err as Error).message);
    }
  };

  const monthlyUsd = settings.monthly_price_usd || '6.99';
  const yearlyUsd = settings.yearly_price_usd || '59';
  const yearlyCny = settings.yearly_price_cny || '440';

  return (
    <div className="dl-wrap" style={{ paddingBottom: 48 }}>
      <header className="dl-page-head">
        <div className="dl-kick">
          <Crown size={14} /> Diulire 会员计划
        </div>
        <h1 className="dl-h1">全部解读，一直免费。会员多的，是这 7 件事。</h1>
        <p className="dl-lede">
          免费已经能读完站上全部深度解读和每天的完整日报。会员在此之上，打开灵感库的每一件完整拆解、每天 30 次问 Diulire、全部播客与私有源、原文中英对照及全文 Markdown 导出。
        </p>

        {isMember && (
          <div className="dl-tag ok" style={{ marginTop: 16, padding: '6px 14px', fontSize: 13 }}>
            你当前已是 Diulire.AI {user?.membership_tier === 'yearly' ? '年度' : '月度'}会员
            {user?.membership_expires_at ? `（有效期至 ${user.membership_expires_at}）` : ''}
          </div>
        )}
      </header>

      {/* PRICING TIERS */}
      <section className="dl-section" style={{ paddingTop: 24 }}>
        <div className="dl-grid-3">
          {/* Free */}
          <div className="dl-card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 700 }}>免费账号</div>
              <div style={{ fontSize: 34, fontWeight: 800, marginTop: 6 }}>$0</div>
              <div style={{ fontSize: 12.5, color: 'var(--ink-3)' }}>永久免费阅读全部解读与日报</div>
            </div>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 9, fontSize: 13.5, flex: 1 }}>
              {[
                '全部 AI 解读全文免费读',
                '每晚 20:00 新解读邮件（一键退订）',
                '完整每日 AI 日报 + RSS 订阅源',
                '灵感库卡片速览与公开样例',
                '公开播客源最新 2 期',
                '问 Diulire 共试问 5 次',
              ].map((t) => (
                <li key={t} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <Check size={14} color="var(--ok)" /> <span>{t}</span>
                </li>
              ))}
            </ul>
            <button type="button" className="dl-btn sec" onClick={() => setSubscribeModalOpen(true)}>
              先免费订阅日报
            </button>
          </div>

          {/* Monthly */}
          <div className="dl-card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 700 }}>月度会员</div>
              <div style={{ fontSize: 34, fontWeight: 800, marginTop: 6 }}>
                ${monthlyUsd}
                <span style={{ fontSize: 14, fontWeight: 500, color: 'var(--ink-3)' }}> / 月</span>
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--ink-3)' }}>随时取消，下个月不再扣费</div>
            </div>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 9, fontSize: 13.5, flex: 1 }}>
              {[
                '包含免费账号全部权益',
                '灵感库每件的完整拆解与模板',
                '问 Diulire 每天 30 次，每句带出处',
                '全部历史播客 + 私有订阅源',
                '原文中英逐段对照 + 全文 Markdown',
                '书架划线笔记同步与一键导出',
              ].map((t) => (
                <li key={t} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <Check size={14} color="var(--rose)" /> <span>{t}</span>
                </li>
              ))}
            </ul>
            <button
              type="button"
              className="dl-btn"
              disabled={loadingTier === 'monthly'}
              onClick={() => upgrade('monthly')}
            >
              {loadingTier === 'monthly' ? '开通中...' : `体验月度会员 · $${monthlyUsd}/月`}
            </button>
          </div>

          {/* Yearly */}
          <div
            className="dl-card"
            style={{
              padding: 24,
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
              borderColor: 'var(--rose)',
              background: 'var(--bg-2)',
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 14, fontWeight: 700 }}>年度会员</span>
                <span className="dl-tag rose">省 30%</span>
              </div>
              <div style={{ fontSize: 34, fontWeight: 800, marginTop: 6 }}>
                ${yearlyUsd}
                <span style={{ fontSize: 14, fontWeight: 500, color: 'var(--ink-3)' }}> / 年 · 约 ¥{yearlyCny}</span>
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--ink-3)' }}>每天约 1 块 2 · 7 天内不满意全额退</div>
            </div>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 9, fontSize: 13.5, flex: 1 }}>
              {[
                '包含月度会员全部 7 项核心权益',
                '比按月付费一年立省 $25',
                '年卡会员 VIP 深度交流群',
                '定制私有主题 Feed（接入自己的 AI）',
                '支持 7 天无理由全额退款保障',
              ].map((t) => (
                <li key={t} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <Check size={14} color="var(--rose)" /> <span>{t}</span>
                </li>
              ))}
            </ul>
            <button
              type="button"
              className="dl-btn rose"
              disabled={loadingTier === 'yearly'}
              onClick={() => upgrade('yearly')}
            >
              {loadingTier === 'yearly' ? '开通中...' : `成为年度会员 · $${yearlyUsd}/年`}
            </button>
          </div>
        </div>
      </section>

      {/* REDEEM CODE */}
      <section className="dl-section">
        <form
          onSubmit={redeem}
          className="dl-card"
          style={{
            padding: 22,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 14,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Gift size={20} color="var(--rose)" />
            <div>
              <div style={{ fontWeight: 700, fontSize: 15 }}>有激活码？直接兑换年度会员</div>
              <div style={{ fontSize: 12.5, color: 'var(--ink-3)' }}>演示测试激活码：DIULIRE2026</div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flex: '0 1 340px' }}>
            <input
              className="dl-input"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="输入激活码（如 DIULIRE2026）"
              required
            />
            <button type="submit" className="dl-btn sm">
              兑换
            </button>
          </div>
        </form>
      </section>

      {/* 7 BENEFITS OVERVIEW */}
      <section className="dl-section">
        <div className="dl-section-head">
          <div>
            <div className="dl-kick">买之前先说清楚</div>
            <h2 className="dl-h2">会员多的 7 件事</h2>
          </div>
        </div>
        <div className="dl-grid-2">
          {[
            ['01', '灵感库完整拆解', '别人用 AI 做成的酷案例，拆清工具链、提示词和避坑点，照着复刻。'],
            ['02', '问 Diulire 每天 30 次', '只用站内已核对解读作答，每句带出处编号，直达原文核对。'],
            ['03', '全部历史播客与私有源', '把完整双人播客私有 RSS 放进你常用的播客 App，通勤随时听。'],
            ['04', '原文中英逐段对照', '重要海外发布与研究报告提供一段英文一段中文对照，随时查原话。'],
            ['05', '全文 Markdown 一键带走', '复制或下载 .md 文件，直接贴进 Obsidian / Notion 或喂给你的 AI。'],
            ['06', '跨设备书架与划线导出', '收藏、已读进度与文章划线跨设备同步，支持批量导出 Markdown。'],
          ].map(([no, title, desc]) => (
            <div key={no} className="dl-card" style={{ padding: 20 }}>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 800, color: 'var(--rose)' }}>{no} / 07</div>
              <h3 style={{ margin: '6px 0 6px', fontSize: 17 }}>{title}</h3>
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-2)', lineHeight: 1.6 }}>{desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
