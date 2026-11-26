import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, Headphones, Lock, Pause, Play, Rss } from 'lucide-react';
import type { PodcastEpisode } from '@diulire/shared';
import { apiFetch, formatShortDate, resolveAssetUrl } from '../lib/api';
import { useApp } from '../context/AppContext';

export function PodcastPage() {
  const { user, activePodcast, isPlaying, playPodcast, toast } = useApp();
  const [episodes, setEpisodes] = useState<PodcastEpisode[]>([]);

  useEffect(() => {
    apiFetch<{ items: PodcastEpisode[] }>('/podcasts')
      .then((res) => setEpisodes(res.items))
      .catch(() => {});
  }, []);

  const isMember = Boolean(user && user.membership_tier !== 'free');
  const rssUrl = `${window.location.origin}/podcast.xml`;

  const copyRss = async () => {
    await navigator.clipboard.writeText(rssUrl);
    toast('已复制播客 RSS 订阅源，可粘贴到 Apple Podcasts / 小宇宙 / Overcast');
  };

  return (
    <div className="dl-wrap" style={{ paddingBottom: 48 }}>
      <header className="dl-page-head">
        <div className="dl-featured-card" style={{ gridTemplateColumns: '160px 1fr' }}>
          <img
            src={resolveAssetUrl('/images/podcast-cover.jpg')}
            alt="Diulire 播客封面"
            style={{ width: 160, height: 160, borderRadius: 20, objectFit: 'cover' }}
          />
          <div>
            <div className="dl-kick">
              <Headphones size={14} /> Diulire · 双人中文 AI 播客
            </div>
            <h1 style={{ margin: '8px 0 8px', fontSize: 30, letterSpacing: '-0.025em' }}>通勤路上，用耳朵听完最新 AI 解读</h1>
            <p style={{ margin: '0 0 16px', color: 'var(--ink-2)', fontSize: 14.5 }}>
              双人自然对话拆解当日最重磅的模型发布、论文与工程实战。公开源可直接试听最新 2 期，会员解锁全部历史单集与私有 RSS。
            </p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button type="button" className="dl-btn sm" onClick={copyRss}>
                <Rss size={14} /> 复制播客 RSS 源 <Copy size={12} />
              </button>
              <Link to="/membership" className="dl-btn sec sm">
                {isMember ? '会员已解锁全部单集' : '升级会员解锁全部播客'}
              </Link>
            </div>
          </div>
        </div>
      </header>

      <section className="dl-section" style={{ paddingTop: 28 }}>
        <div style={{ display: 'grid', gap: 12 }}>
          {episodes.map((ep) => {
            const playingThis = activePodcast?.id === ep.id && isPlaying;
            const locked = ep.is_member_only && !isMember;
            return (
              <div
                key={ep.id}
                className="dl-card"
                style={{ padding: 20, display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}
              >
                <button
                  type="button"
                  onClick={() => {
                    if (locked) {
                      toast('该期为会员专享播客，可先体验免费试听单集或升级会员');
                      return;
                    }
                    playPodcast(ep);
                  }}
                  style={{
                    width: 46,
                    height: 46,
                    borderRadius: 999,
                    background: locked ? 'var(--bg-3)' : playingThis ? 'var(--rose)' : 'var(--ink)',
                    color: locked ? 'var(--ink-3)' : playingThis ? '#fff' : 'var(--bg)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                  aria-label={`播放第 ${ep.episode_no} 期`}
                >
                  {locked ? <Lock size={17} /> : playingThis ? <Pause size={18} /> : <Play size={18} />}
                </button>

                <div style={{ flex: 1, minWidth: 240 }}>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 4, flexWrap: 'wrap' }}>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 700, color: 'var(--rose)' }}>
                      EP.{ep.episode_no}
                    </span>
                    <span style={{ fontSize: 12, color: 'var(--ink-3)' }}>
                      {formatShortDate(ep.published_at)} · {ep.duration}
                    </span>
                    {ep.is_member_only ? (
                      <span className="dl-tag gold">会员专享</span>
                    ) : (
                      <span className="dl-tag ok">免费试听</span>
                    )}
                  </div>
                  <div style={{ fontWeight: 700, fontSize: 16 }}>{ep.title}</div>
                  <div style={{ fontSize: 13.5, color: 'var(--ink-2)', marginTop: 4 }}>{ep.description}</div>
                </div>

                {ep.article_slug && (
                  <Link to={`/article/${ep.article_slug}`} className="dl-btn sec sm">
                    读配套解读 →
                  </Link>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
