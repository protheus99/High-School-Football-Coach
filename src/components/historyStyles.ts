import type React from 'react';
import type { Almanac, BoxScore } from '../sim/almanac';
import { RECORD_STATS } from '../sim/recordBook';
import { honorLabel } from '../sim/honors';

export const historyCard: React.CSSProperties = {
  background: '#fff',
  border: '1px solid #E2E8F0',
  borderRadius: '12px',
  boxShadow: '0 1px 2px rgba(15,23,42,.08), 0 2px 8px rgba(15,23,42,.06)',
  padding: '12px',
  marginBottom: '10px'
};
export const historyTitle: React.CSSProperties = { fontSize: '16px', fontWeight: 900, color: '#0F172A' };
export const historyMuted: React.CSSProperties = { fontSize: '12.5px', color: '#64748B' };
export const historyRow: React.CSSProperties = { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px', fontSize: '13.5px', padding: '5px 0', borderTop: '1px solid #F1F5F9' };
// Inside a row the value is `flex: 0 0 auto; white-space: nowrap` (see HistoryRow): data stays on the line, a long name or tag may wrap

/** The name of a saved award key. */
export const awardLabel = (key: string) =>
  ({ MVP: 'Mr. Football (state MVP)', OPOY: 'Offensive Player of the Year', DPOY: 'Defensive Player of the Year', COY: 'State Coach of the Year', ALL_STATE_1: 'All-State, first team', ALL_AMERICAN: 'All-American, first team' })[key] ?? honorLabel(key) ?? key.replace(/_/g, ' ');

/** The award's short name for a list row (the long name stays on the player card). */
export const awardShort = (key: string) => ({ MVP: 'Mr. Football', OPOY: 'Offensive POY', DPOY: 'Defensive POY', COY: 'State coach', ALL_STATE_1: 'All-State 1st', ALL_AMERICAN: 'All-American' })[key] ?? key.replace(/_/g, ' ');

/** A short text for one stat line ("19/27, 251 yds, 3 TD"). */
export const lineText = (s: BoxScore['lines'][number][5]) =>
  [
    s.passAttempts ? `${s.passCompletions ?? 0}/${s.passAttempts}, ${s.passYards ?? 0} yds, ${s.passTDs ?? 0} TD` : '',
    s.rushAttempts ? `${s.rushAttempts} car, ${s.rushYards ?? 0} yds${s.rushTDs ? `, ${s.rushTDs} TD` : ''}` : '',
    s.receptions ? `${s.receptions} rec, ${s.receivingYards ?? 0} yds${s.receivingTDs ? `, ${s.receivingTDs} TD` : ''}` : '',
    s.tackles ? `${s.tackles} tkl` : '',
    s.sacks ? `${s.sacks} sack` : '',
    s.interceptionsCaught ? `${s.interceptionsCaught} INT` : '',
    s.fieldGoalsMade ? `${s.fieldGoalsMade} FG` : ''
  ]
    .filter(Boolean)
    .join(' · ');

const SPAN_NAME = { game: 'in a game', season: 'in a season', career: 'career' } as const;

/** The school records a player holds, one line each: what it is and the number. */
export function schoolRecordsHeldBy(almanac: Almanac, id: string): { label: string; value: string }[] {
  const out: { label: string; value: string }[] = [];
  RECORD_STATS.forEach(({ key, label }) =>
    (['game', 'season', 'career'] as const).forEach((span) => {
      const top = almanac.records.school?.[key]?.[span]?.[0];
      if (top?.pid === id) out.push({ label: `${label}, ${SPAN_NAME[span]}`, value: top.v.toLocaleString() });
    })
  );
  return out;
}

/** The records a player holds: the state's and the country's are named, the school's are counted. */
export function recordsHeldBy(almanac: Almanac, id: string): { named: string[]; school: number } {
  const named: string[] = [];
  let school = 0;
  const scopeName = { class: 'Class', state: 'State', national: 'National' } as const;
  (['national', 'state', 'class'] as const).forEach((scope) =>
    RECORD_STATS.forEach(({ key, label }) =>
      (['season', 'career'] as const).forEach((span) => {
        const top = almanac.records[scope]?.[key]?.[span]?.[0];
        if (top?.pid === id) named.push(`${scopeName[scope]} record: ${label.toLowerCase()}, ${span} (${top.v.toLocaleString()})`);
      })
    )
  );
  RECORD_STATS.forEach(({ key }) =>
    (['game', 'season', 'career'] as const).forEach((span) => {
      if (almanac.records.school?.[key]?.[span]?.[0]?.pid === id) school++;
    })
  );
  return { named, school };
}

