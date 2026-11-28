import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { InspirationItem, PodcastEpisode, StudioProduct } from '@diulire/shared';
import { adminFetch } from '../lib/api';

export function MediaStudioPage({ onToast }: { onToast: (m: string) => void }) {
  const [tab, setTab] = useState<'podcasts' | 'inspirations' | 'studio'>('podcasts');
  const [podcasts, setPodcasts] = useState<PodcastEpisode[]>([]);
  const [inspirations, setInspirations] = useState<InspirationItem[]>([]);
  const [studio, setStudio] = useState<StudioProduct[]>([]);

  // Podcast form
  const [pTitle, setPTitle] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pDur, setPDur] = useState('22:00');
  const [pMember, setPMember] = useState(true);

  // Inspiration form
  const [iTitle, setITitle] = useState('');
  const [iBefore, setIBefore] = useState('');
  const [iAfter, setIAfter] = useState('');
  const [iGuide, setIGuide] = useState('');

  // Studio form
  const [sName, setSName] = useState('');
  const [sTagline, setSTagline] = useState('');
  const [sPlatform, setSPlatform] = useState('Web / macOS');
  const [sBadge, setSBadge] = useState('可申请内测');

  const load = () => {
    adminFetch<{ items: PodcastEpisode[] }>('/admin/podcasts').then((r) => setPodcasts(r.items));
    adminFetch<{ items: InspirationItem[] }>('/admin/inspirations').then((r) => setInspirations(r.items));
    adminFetch<{ items: StudioProduct[] }>('/admin/studio').then((r) => setStudio(r.items));
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div>
      <div className="adm-page-header">
        <div>
          <h1>播客 · 灵感库 · 出品管理</h1>
          <div style={{ fontSize: 13, color: 'var(--ink-3)', marginTop: 2 }}>统一维护音频节目、每日 AI 玩法案例和 Diulire 出品应用</div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className={`adm-btn sm ${tab === 'podcasts' ? 'rose' : 'sec'}`} onClick={() => setTab('podcasts')}>
            播客 ({podcasts.length})
          </button>
          <button type="button" className={`adm-btn sm ${tab === 'inspirations' ? 'rose' : 'sec'}`} onClick={() => setTab('inspirations')}>
            灵感库 ({inspirations.length})
          </button>
          <button type="button" className={`adm-btn sm ${tab === 'studio' ? 'rose' : 'sec'}`} onClick={() => setTab('studio')}>
            Diulire 出品 ({studio.length})
          </button>
        </div>
      </div>

      {tab === 'podcasts' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <form
            className="adm-card"
            style={{ padding: 20, display: 'grid', gap: 12 }}
            onSubmit={async (e) => {
              e.preventDefault();
              await adminFetch('/admin/podcasts', {
                method: 'POST',
                body: JSON.stringify({ title: pTitle, description: pDesc, duration: pDur, is_member_only: pMember }),
              });
              setPTitle('');
              setPDesc('');
              onToast('新播客单集已发布');
              load();
            }}
          >
            <h3 style={{ margin: 0, fontSize: 15.5 }}>发布新播客单集</h3>
            <div className="adm-grid-2">
              <input className="adm-input" placeholder="单集标题" value={pTitle} onChange={(e) => setPTitle(e.target.value)} required />
              <input className="adm-input" placeholder="时长（如 24:15）" value={pDur} onChange={(e) => setPDur(e.target.value)} required />
            </div>
            <textarea className="adm-textarea" rows={2} placeholder="节目简介" value={pDesc} onChange={(e) => setPDesc(e.target.value)} />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label style={{ display: 'inline-flex', gap: 6, fontSize: 13 }}>
                <input type="checkbox" checked={pMember} onChange={(e) => setPMember(e.target.checked)} />
                仅会员可完整收听
              </label>
              <button type="submit" className="adm-btn rose sm"><Plus size={14} /> 发布单集</button>
            </div>
          </form>

          <div className="adm-card adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>EP</th>
                  <th>标题</th>
                  <th>时长</th>
                  <th>权限</th>
                  <th style={{ textAlign: 'right' }}>操作</th>
                </tr>
              </thead>
              <tbody>
                {podcasts.map((p) => (
                  <tr key={p.id}>
                    <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>EP.{p.episode_no}</td>
                    <td style={{ fontWeight: 600 }}>{p.title}</td>
                    <td style={{ fontFamily: 'var(--font-mono)' }}>{p.duration}</td>
                    <td><span className={`adm-badge ${p.is_member_only ? 'gold' : 'ok'}`}>{p.is_member_only ? '会员专享' : '免费公开'}</span></td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        type="button"
                        className="adm-btn danger sm"
                        onClick={async () => {
                          await adminFetch(`/admin/podcasts/${p.id}`, { method: 'DELETE' });
                          onToast('已删除播客单集');
                          load();
                        }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'inspirations' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <form
            className="adm-card"
            style={{ padding: 20, display: 'grid', gap: 12 }}
            onSubmit={async (e) => {
              e.preventDefault();
              await adminFetch('/admin/inspirations', {
                method: 'POST',
                body: JSON.stringify({
                  title: iTitle,
                  before_text: iBefore,
                  after_text: iAfter,
                  full_guide_md: iGuide,
                  source_name: 'Diulire 灵感库',
                  tags: ['AI 玩法'],
                  is_member_only: true,
                }),
              });
              setITitle('');
              setIBefore('');
              setIAfter('');
              setIGuide('');
              onToast('灵感库卡片已发布');
              load();
            }}
          >
            <h3 style={{ margin: 0, fontSize: 15.5 }}>新增灵感库案例</h3>
            <input className="adm-input" placeholder="案例标题" value={iTitle} onChange={(e) => setITitle(e.target.value)} required />
            <div className="adm-grid-2">
              <input className="adm-input" placeholder="以前的做法（痛点）" value={iBefore} onChange={(e) => setIBefore(e.target.value)} required />
              <input className="adm-input" placeholder="现在用 AI 这样做（解法）" value={iAfter} onChange={(e) => setIAfter(e.target.value)} required />
            </div>
            <textarea className="adm-textarea" rows={3} placeholder="会员可见的完整拆解步骤（Markdown）" value={iGuide} onChange={(e) => setIGuide(e.target.value)} />
            <div>
              <button type="submit" className="adm-btn rose sm"><Plus size={14} /> 发布灵感卡片</button>
            </div>
          </form>

          <div className="adm-card adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>标题</th>
                  <th>对比摘要</th>
                  <th>状态</th>
                  <th>权限</th>
                  <th style={{ textAlign: 'right' }}>操作</th>
                </tr>
              </thead>
              <tbody>
                {inspirations.map((i) => (
                  <tr key={i.id}>
                    <td style={{ fontWeight: 600, maxWidth: 280 }}>{i.title}</td>
                    <td style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>{i.after_text}</td>
                    <td>
                      <span className={`adm-badge ${i.status === 'draft' ? 'gold' : 'ok'}`}>
                        {i.status === 'draft' ? '草稿' : '已发布'}
                      </span>
                    </td>
                    <td><span className={`adm-badge ${i.is_member_only ? 'gold' : 'ok'}`}>{i.is_member_only ? '会员拆解' : '公开样例'}</span></td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      {i.status === 'draft' && (
                        <button
                          type="button"
                          className="adm-btn rose sm"
                          style={{ marginRight: 6 }}
                          onClick={async () => {
                            await adminFetch('/admin/pipeline/publish', {
                              method: 'POST',
                              body: JSON.stringify({ type: 'inspiration', id: i.id }),
                            });
                            onToast('灵感卡片已发布');
                            load();
                          }}
                        >
                          发布
                        </button>
                      )}
                      <button
                        type="button"
                        className="adm-btn danger sm"
                        onClick={async () => {
                          await adminFetch(`/admin/inspirations/${i.id}`, { method: 'DELETE' });
                          onToast('已删除灵感卡片');
                          load();
                        }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'studio' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <form
            className="adm-card"
            style={{ padding: 20, display: 'grid', gap: 12 }}
            onSubmit={async (e) => {
              e.preventDefault();
              await adminFetch('/admin/studio', {
                method: 'POST',
                body: JSON.stringify({
                  name: sName,
                  tagline: sTagline,
                  description: sTagline,
                  platform: sPlatform,
                  badge: sBadge,
                  status: 'beta',
                }),
              });
              setSName('');
              setSTagline('');
              onToast('新应用已加入 Diulire 出品');
              load();
            }}
          >
            <h3 style={{ margin: 0, fontSize: 15.5 }}>上架 Diulire 出品应用</h3>
            <div className="adm-grid-2">
              <input className="adm-input" placeholder="应用名称" value={sName} onChange={(e) => setSName(e.target.value)} required />
              <input className="adm-input" placeholder="平台（如 macOS / iPhone）" value={sPlatform} onChange={(e) => setSPlatform(e.target.value)} />
            </div>
            <div className="adm-grid-2">
              <input className="adm-input" placeholder="一句话介绍" value={sTagline} onChange={(e) => setSTagline(e.target.value)} required />
              <input className="adm-input" placeholder="状态徽章（如 现在就能用 / 可申请内测）" value={sBadge} onChange={(e) => setSBadge(e.target.value)} />
            </div>
            <div>
              <button type="submit" className="adm-btn rose sm"><Plus size={14} /> 上架应用</button>
            </div>
          </form>

          <div className="adm-card adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>应用名称</th>
                  <th>一句话定位</th>
                  <th>平台</th>
                  <th>状态</th>
                  <th style={{ textAlign: 'right' }}>操作</th>
                </tr>
              </thead>
              <tbody>
                {studio.map((s) => (
                  <tr key={s.id}>
                    <td style={{ fontWeight: 700 }}>{s.name}</td>
                    <td>{s.tagline}</td>
                    <td>{s.platform}</td>
                    <td><span className="adm-badge gold">{s.badge}</span></td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        type="button"
                        className="adm-btn danger sm"
                        onClick={async () => {
                          await adminFetch(`/admin/studio/${s.id}`, { method: 'DELETE' });
                          onToast('已移除应用');
                          load();
                        }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
