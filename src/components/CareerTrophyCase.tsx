import React, { useState } from 'react';
import { useGameStore } from '../store/gameStore';
import { trophiesFor } from '../sim/trophies';
import { caseCounts, playersAwards } from '../sim/programHonors';
import { stateAbbreviation } from '../utils/format';
import { awardLabel, historyCard, historyMuted, historyTitle } from './historyStyles';

interface Slot {
  id: string;
  icon: string;
  name: [string, string]; // always two lines, so every slot is the same height
  count: number;
  note: string; // one short line under the count
  detail: string[]; // every year, shown when the slot is tapped
}

const lastOf = (years: number[]) => (years.length ? `last ${Math.max(...years)}` : '');

/** Team › Career: the trophy case. A slot shows its count and last year; tapping it lists them all. */
export const CareerTrophyCase: React.FC<{ onAwards: () => void }> = ({ onAwards }) => {
  const almanac = useGameStore((s) => s.almanac);
  const rivalryLog = useGameStore((s) => s.rivalryLog);
  const [open, setOpen] = useState<string | null>(null);
  const t = trophiesFor(almanac.seasons, rivalryLog);
  const c = caseCounts(almanac.seasons);
  const awards = playersAwards(almanac.seasons).reduce((n, g) => n + g.awards.length, 0);
  const stateYears = t.state.flatMap((l) => l.years);
  const regionYears = t.region.flatMap((l) => l.years);
  const rivalryWins = t.rivalries.reduce((n, r) => n + r.wins, 0);
  const byClass = new Map<string, number>();
  almanac.seasons.filter((s) => s.po.champion).forEach((s) => {
    const key = `${stateAbbreviation(s.state)} ${s.cls}`.trim();
    byClass.set(key, (byClass.get(key) ?? 0) + 1);
  });

  const slots: Slot[] = [
    { id: 'state', icon: '👑', name: ['State', 'titles'], count: stateYears.length, note: lastOf(stateYears), detail: t.state.map((l) => `${l.label}: ${l.years.join(', ')}`) },
    { id: 'region', icon: '🥇', name: ['Region', 'titles'], count: regionYears.length, note: lastOf(regionYears), detail: t.region.map((l) => `${l.label}: ${l.years.join(', ')}`) },
    { id: 'district', icon: '🏅', name: ['District', 'titles'], count: c.districtTitles.length, note: lastOf(c.districtTitles), detail: [c.districtTitles.join(', ')] },
    { id: 'rivalry', icon: '⚔️', name: ['Rivalry', 'wins'], count: rivalryWins, note: t.rivalries.length ? `${t.rivalries.length} ${t.rivalries.length === 1 ? 'rival' : 'rivals'}` : '', detail: t.rivalries.map((r) => `${r.name} vs ${r.opponent}: ${r.wins}`) },
    { id: 'coach', icon: '📋', name: ['Coach', 'awards'], count: c.coachAwards.length, note: lastOf(c.coachAwards.map((a) => a.y)), detail: c.coachAwards.map((a) => `${a.y} · ${awardLabel(a.award)}`) },
    { id: 'retired', icon: '🎽', name: ['Retired', 'numbers'], count: almanac.retired.length, note: '', detail: almanac.retired.map((r) => `#${r.num} ${r.name}`) }
  ];
  const national: Slot = { id: 'national', icon: '🏆', name: ['National title', ''], count: t.national.length, note: '', detail: [t.national.join(', ')] };
  const toggle = (s: Slot) => s.count > 0 && setOpen(open === s.id ? null : s.id);
  const shown = [national, ...slots].find((s) => s.id === open && s.count > 0);

  return (
    <div style={{ ...historyCard, padding: 0, overflow: 'hidden' }}>
      <div style={{ ...historyTitle, padding: '10px 12px', background: '#F1F5F9' }}>Trophy case</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '8px', padding: '10px' }}>
        <button type="button" onClick={() => toggle(national)} style={{ ...slot(national.count), gridColumn: '1 / -1', display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '12px', textAlign: 'left' }}>
          <span style={cup(national.count)}>🏆</span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ ...name(national.count), display: 'block' }}>National title</span>
            <span style={{ ...historyMuted, fontSize: '11px' }}>{national.count ? `${lastOf(t.national)} · ` : ''}#1 in the final national poll</span>
          </span>
          <span style={count(national.count)}>{national.count}</span>
        </button>
        {slots.map((s) => (
          <button key={s.id} type="button" onClick={() => toggle(s)} aria-expanded={open === s.id} style={slot(s.count)}>
            <span style={cup(s.count)}>{s.icon}</span>
            <span style={name(s.count)}>
              {s.name[0]}
              <br />
              {s.name[1]}
            </span>
            <span style={count(s.count)}>{s.count}</span>
            <span style={{ ...historyMuted, fontSize: '11px', minHeight: '15px', whiteSpace: 'nowrap' }}>{s.note}</span>
          </button>
        ))}
        {shown && (
          <div style={{ gridColumn: '1 / -1', borderLeft: '3px solid #FCD34D', paddingLeft: '8px', fontSize: '12.5px' }}>
            {shown.detail.map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>
        )}
        <div style={{ ...slot(byClass.size), gridColumn: '1 / -1', alignItems: 'flex-start', cursor: 'default' }}>
          <span style={name(byClass.size)}>Titles by class</span>
          <span style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '4px' }}>
            {byClass.size === 0 && <span style={{ ...chip, background: '#F1F5F9', color: '#94A3B8' }}>—</span>}
            {[...byClass].map(([k, n]) => (
              <span key={k} style={chip}>
                {k} ×{n}
              </span>
            ))}
          </span>
        </div>
      </div>
      <button type="button" onClick={onAwards} style={{ display: 'flex', width: '100%', minHeight: '52px', alignItems: 'center', justifyContent: 'space-between', border: 0, borderTop: '1px solid #E2E8F0', background: '#fff', padding: '0 12px', cursor: 'pointer' }}>
        <span style={{ fontWeight: 900, fontSize: '14px', color: awards ? '#0F172A' : '#94A3B8' }}>Players&apos; awards</span>
        <span style={{ fontWeight: 900, fontSize: '18px', color: awards ? '#0F172A' : '#CBD5E1' }}>{awards} ›</span>
      </button>
    </div>
  );
};

const slot = (n: number): React.CSSProperties => ({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  minWidth: 0,
  padding: '8px 6px',
  borderRadius: '12px',
  border: n ? '1px solid #FCD34D' : '1.5px dashed #CBD5E1',
  background: n ? '#FFFBEB' : '#F8FAFC',
  cursor: n ? 'pointer' : 'default',
  font: 'inherit'
});
const cup = (n: number): React.CSSProperties => ({ fontSize: '26px', lineHeight: 1.1, ...(n ? null : { filter: 'grayscale(1)', opacity: 0.35 }) });
const name = (n: number): React.CSSProperties => ({ fontSize: '11px', fontWeight: 800, textTransform: 'uppercase', color: n ? '#92400E' : '#94A3B8', marginTop: '2px', lineHeight: 1.3 });
const count = (n: number): React.CSSProperties => ({ fontSize: '22px', fontWeight: 800, color: n ? '#0F172A' : '#CBD5E1' });
const chip: React.CSSProperties = { fontSize: '11px', fontWeight: 800, borderRadius: '6px', padding: '1px 6px', background: '#FDE68A', color: '#78350F' };
