import React from 'react';
import type { SeasonAwardsRecord } from '../sim/awardsEngine';
import type { Team } from '../types/game';
import { honorLabel } from '../sim/honors';
import { playerBio } from '../sim/playerBio';

export interface Rider {
  key: string;
  badge: string; // jersey number, or 'HC'
  name: string;
  feat: string;
}

/** Who rides: the coach's Mr. Football or best award winners, then the coach. */
function ridersFor(awards: SeasonAwardsRecord, team: Team, coachName: string, stateTitles: number): Rider[] {
  const numberOf = (id: string) => {
    const p = team.roster.find((x) => x.id === id);
    return p ? String(playerBio(p).num) : '★';
  };
  const picked = new Map<string, Rider>();
  const add = (id: string, name: string, feat: string) => {
    if (picked.size < 3 && !picked.has(id)) picked.set(id, { key: id, badge: numberOf(id), name, feat });
  };
  const mvp = awards.mrFootballStateMVP;
  if (mvp.teamId === team.id) add(mvp.player.id, `${mvp.player.firstName} ${mvp.player.lastName}`, 'Mr. Football');
  (awards.honors ?? []).filter((a) => a.teamId === team.id && !a.coach).forEach((a) => add(a.playerId, a.name, honorLabel(a.award) ?? 'Award winner'));
  awards.allStateFirstTeam.filter((a) => a.teamId === team.id).forEach((a) => add(a.player.id, `${a.player.firstName} ${a.player.lastName}`, 'All-State'));
  [...team.roster].sort((a, b) => b.overallRating - a.overallRating).forEach((p) => picked.size === 0 && add(p.id, `${p.firstName} ${p.lastName}`, 'Team leader'));
  const ordinalTitle = ['First', 'Second', 'Third', 'Fourth', 'Fifth'][stateTitles - 1] ?? `${stateTitles}th`;
  return [...picked.values(), { key: 'coach', badge: 'HC', name: coachName, feat: `${ordinalTitle} state title` }];
}

const COLORS = ['#FACC15', '#EF4444', '#2563EB', '#16A34A', '#F472B6', '#FFFFFF'];

/** The state title parade: cosmetic, shown once between the honors and the banquet in a championship season. */
export const ParadeScreen: React.FC<{
  awards: SeasonAwardsRecord;
  team: Team;
  stateName: string; // "7A Georgia"
  coachName: string;
  stateTitles: number;
  onContinue: () => void;
}> = ({ awards, team, stateName, coachName, stateTitles, onContinue }) => {
  const riders = ridersFor(awards, team, coachName, stateTitles);
  const floats = [{ key: 'band', badge: '♪', name: 'Marching Band', feat: 'Leading the way' }, ...riders];
  const paint = (i: number) => ['#1E3A8A', team.primaryColor, team.primaryColor, team.primaryColor, '#334155'][i % 5];
  return (
    <div className="ui-screen" style={{ maxWidth: '640px', paddingBottom: '96px' }}>
      <style>{CSS}</style>
      <div style={{ textAlign: 'center', background: 'linear-gradient(135deg,#0F172A,#1E3A8A)', border: '2px solid #FACC15', borderRadius: '14px', padding: '12px 8px', marginBottom: '10px' }}>
        <h1 style={{ margin: 0, fontSize: 'min(28px, 7.5vw)', lineHeight: 1.1, fontWeight: 900, color: '#fff', textTransform: 'uppercase' }}>
          {team.name} {team.mascot}
        </h1>
        <div style={{ fontSize: '13px', fontWeight: 800, color: '#FACC15', marginTop: '3px' }}>
          {awards.year} {stateName} State Champions
        </div>
      </div>
      <div className="par" aria-hidden="true">
        <div className="par-ban">GO {team.mascot.toUpperCase()}!</div>
        {[[18, 34, '#FACC15', 0], [52, 56, '#EF4444', 0.9], [82, 40, '#60A5FA', 1.7]].map(([x, y, color, delay]) => (
          <span key={String(x)} className="par-fw" style={{ left: `${x}%`, top: `${y}px`, color: String(color), animationDelay: `${delay}s` }} />
        ))}
        <div className="par-fans">
          {Array.from({ length: 28 }, (_, k) => (
            <i key={k} style={{ left: `${k * 3.6}%`, background: COLORS[k % 5], animationDelay: `-${(k % 7) * 0.11}s` }} />
          ))}
        </div>
        <div className="par-track" style={{ animationDuration: `${floats.length * 4.5}s` }}>
          {[...floats, ...floats].map((f, i) => (
            <div key={`${f.key}_${i}`} className="par-float" style={{ background: paint(i % floats.length) }}>
              <div className="par-rider">
                <span />
                <b>{f.badge}</b>
              </div>
              <strong>{f.name}</strong>
              <small>{f.feat}</small>
              <i style={{ left: '16px' }} />
              <i style={{ right: '16px' }} />
            </div>
          ))}
        </div>
        {Array.from({ length: 46 }, (_, k) => (
          <em key={k} style={{ left: `${(k * 37) % 100}%`, background: COLORS[k % 6], animationDuration: `${2.4 + (k % 5) * 0.45}s`, animationDelay: `-${(k * 0.31) % 3}s` }} />
        ))}
      </div>
      <div style={{ background: '#fff', borderRadius: '12px', border: '1px solid #E2E8F0', overflow: 'hidden' }}>
        <div style={{ background: '#F1F5F9', padding: '8px 12px', fontWeight: 900, fontSize: '13px' }}>On the floats</div>
        {riders.map((r) => (
          <div key={r.key} style={{ display: 'flex', gap: '10px', alignItems: 'center', padding: '8px 12px', borderTop: '1px solid #E2E8F0' }}>
            <span style={{ flex: '0 0 36px', textAlign: 'center', background: '#0F172A', color: '#fff', borderRadius: '6px', fontSize: '12px', fontWeight: 900, padding: '3px 0' }}>{r.badge}</span>
            <span style={{ minWidth: 0 }}>
              <strong style={{ display: 'block', fontSize: '14px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.name}</strong>
              <span style={{ fontSize: '12.5px', color: '#64748B' }}>{r.feat}</span>
            </span>
          </div>
        ))}
      </div>
      <div style={{ position: 'fixed', left: 0, right: 0, bottom: 0, padding: '10px 16px calc(10px + env(safe-area-inset-bottom))', background: '#fff', borderTop: '1px solid #E2E8F0', zIndex: 10 }}>
        <button className="ui-btn ui-btn-block" style={{ background: '#047857', borderColor: '#047857', color: '#fff', minHeight: '50px', fontSize: '16px', maxWidth: '640px', margin: '0 auto', display: 'block' }} onClick={onContinue}>
          🎓 Continue to team banquet
        </button>
      </div>
    </div>
  );
};

const CSS = `
.par{position:relative;height:250px;border-radius:14px;overflow:hidden;margin-bottom:10px;background:linear-gradient(#0f2a5c 0,#3b82f6 45%,#fdba74 62%,#475569 62.5%,#334155 100%)}
.par-ban{position:absolute;top:8px;left:50%;transform:translateX(-50%);white-space:nowrap;background:#facc15;color:#422006;font-weight:900;font-size:14px;padding:4px 12px;border-radius:6px;z-index:3;animation:par-sway 2.2s ease-in-out infinite}
.par-fans{position:absolute;left:0;right:0;bottom:92px;height:26px}
.par-fans i{position:absolute;bottom:0;width:9px;height:16px;border-radius:6px 6px 2px 2px;animation:par-hop .7s ease-in-out infinite alternate}
.par-fans i::after{content:"";position:absolute;top:-7px;left:1px;width:7px;height:7px;border-radius:9px;background:#f1c7a3}
.par-track{position:absolute;bottom:16px;left:0;display:flex;width:max-content;animation:par-roll linear infinite}
.par-float{position:relative;box-sizing:border-box;width:132px;margin-right:26px;border-radius:10px 10px 6px 6px;color:#fff;text-align:center;padding:30px 4px 8px;box-shadow:0 4px 10px rgba(0,0,0,.35);animation:par-bump .55s ease-in-out infinite alternate}
.par-float strong,.par-float small{display:block;font-size:10.5px;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.par-float small{color:#fde68a;font-size:10px}
.par-float>i{position:absolute;bottom:-10px;width:20px;height:20px;box-sizing:border-box;border-radius:12px;background:#0f172a;border:3px dashed #94a3b8;animation:par-spin .9s linear infinite}
.par-rider{position:absolute;left:50%;top:-30px;transform:translateX(-50%);text-align:center;animation:par-wave 1s ease-in-out infinite alternate}
.par-rider span{display:block;width:18px;height:18px;box-sizing:border-box;border-radius:9px;background:#c98e62;margin:0 auto -2px;border:2px solid #fff}
.par-rider b{display:block;min-width:34px;height:30px;line-height:30px;border-radius:10px 10px 4px 4px;background:#fff;color:#0f172a;font-size:13px}
.par em{position:absolute;top:-10px;width:6px;height:10px;border-radius:1px;animation:par-fall linear infinite;z-index:4}
.par-fw{position:absolute;width:4px;height:4px;border-radius:9px;opacity:0;animation:par-boom 2.6s ease-out infinite}
@keyframes par-roll{to{transform:translateX(-50%)}}
@keyframes par-fall{to{transform:translateY(270px) rotate(540deg)}}
@keyframes par-hop{to{transform:translateY(-7px)}}
@keyframes par-bump{to{transform:translateY(-2px)}}
@keyframes par-wave{from{transform:translateX(-50%) rotate(-6deg)}to{transform:translateX(-50%) rotate(6deg)}}
@keyframes par-spin{to{transform:rotate(360deg)}}
@keyframes par-sway{50%{transform:translateX(-50%) rotate(2deg)}}
@keyframes par-boom{0%{opacity:0;box-shadow:0 0 0 0 currentColor}10%{opacity:1;box-shadow:0 -6px,6px 0,0 6px,-6px 0,4px -4px,4px 4px,-4px 4px,-4px -4px}60%,100%{opacity:0;box-shadow:0 -28px,28px 0,0 28px,-28px 0,20px -20px,20px 20px,-20px 20px,-20px -20px}}
@media (prefers-reduced-motion: reduce){.par *{animation:none !important}.par em,.par-fw{display:none}}
`;
