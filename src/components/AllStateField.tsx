import React, { useState } from 'react';
import { ALL_STATE_COLUMNS } from '../sim/awardsEngine';
import { useGameStore } from '../store/gameStore';
import { Position, Team } from '../types/game';
import { shortName } from '../utils/shortName';
import { stateAbbreviation } from '../utils/format';
import { AllStateSheet, Side, sidePicks } from './allStateSides';

/** Where each spot stands, in percent of the field: the line at the top on both sides of the ball. */
const SPOTS: Record<Side, [Position, number, number][]> = {
  OFFENSE: [
    ['OT', 12, 12], ['OG', 31, 12], ['C', 50, 12], ['OG', 69, 12], ['OT', 88, 12],
    ['WR', 11, 38], ['WR', 29, 38], ['TE', 71, 38], ['WR', 89, 38],
    ['QB', 50, 60], ['RB', 50, 84]
  ],
  DEFENSE: [
    ['DE', 17, 10], ['DT', 39, 10], ['DT', 61, 10], ['DE', 83, 10],
    ['LB', 28, 32], ['LB', 50, 32], ['LB', 72, 32],
    ['CB', 11, 51], ['CB', 89, 51], ['S', 33, 60], ['S', 67, 60],
    ['K', 35, 85], ['P', 65, 85]
  ]
};

/** White on a dark square, near-black on a light one. */
const inkOn = (hex: string) => {
  const n = parseInt(hex.replace('#', '').slice(0, 6), 16);
  const lum = (((n >> 16) & 255) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000;
  return lum > 150 ? '#0F172A' : '#FFFFFF';
};

/**
 * One side of the All-State 1st Team laid out on a field, each player's number in his school's colors. Tapping a spot
 * lists that position's top five underneath. A star marks the coach's players.
 */
export const AllStateField: React.FC<{ sheet: AllStateSheet; side: Side; userTeamId: string; showState?: boolean }> = ({ sheet, side, userTeamId, showState }) => {
  const classTeams = useGameStore((s) => s.leagueTeams);
  const otherClasses = useGameStore((s) => s.nationalLeagues);
  const teams = [...classTeams, ...otherClasses.flatMap((l) => l.teams)]; // All-State comes from every class of the state
  const teamOf = new Map<string, Team>(teams.map((t) => [t.id, t]));
  // A national team says which state each school is in; the coach's own league's teams carry none, so its state stands in
  const homeState = useGameStore((s) => s.league?.state) ?? 'Texas';
  const stateOf = (teamId: string) => (showState ? stateAbbreviation(teamOf.get(teamId)?.state ?? homeState) : '');
  const winners = sidePicks(sheet.picks, side);
  // The coach's own position first, else the first spot of the side
  const [picked, setPicked] = useState<Position>(() => winners.find((w) => w.teamId === userTeamId)?.pos ?? (side === 'OFFENSE' ? 'QB' : 'DE'));

  const left = [...winners];
  const placed = SPOTS[side].flatMap(([pos, x, y]) => {
    const i = left.findIndex((w) => w.pos === pos);
    return i < 0 ? [] : [{ w: left.splice(i, 1)[0], x, y }];
  });

  const square = (teamId: string, num: number | string, small = false) => {
    const color = teamOf.get(teamId)?.primaryColor ?? '#334155';
    return (
      <span style={{ ...box, ...(small && { width: '30px', height: '28px', fontSize: '13px' }), background: color, color: inkOn(color), borderColor: teamOf.get(teamId)?.secondaryColor ?? '#FFFFFF' }}>
        {num}
        {teamId === userTeamId && (
          <span style={star} aria-label="your player">
            ★
          </span>
        )}
      </span>
    );
  };
  const schoolOf = (teamId: string, fallback: string) => shortName(teamOf.get(teamId) ?? fallback);

  const honored = new Set(winners.map((w) => w.id));
  // A season saved before the top five was kept lists only the players who made the team, with their stat line
  const top = sheet.top?.[picked];
  const columns = top ? ALL_STATE_COLUMNS[picked] : [];
  const rows: { playerId: string; name: string; num: number | string; teamId: string; teamName: string; values: string[]; line?: string }[] =
    top ?? winners.filter((w) => w.pos === picked).map((w) => ({ playerId: w.id, name: w.name, num: w.num ?? w.pos, teamId: w.teamId, teamName: w.teamName, values: [], line: w.line }));
  const grid: React.CSSProperties = { display: 'grid', gridTemplateColumns: ['30px', 'minmax(0, 1fr)', ...columns.map(() => '40px')].join(' '), gap: '6px', alignItems: 'center', padding: '6px 10px', whiteSpace: 'nowrap' };

  return (
    <>
      <div style={field}>
        {placed.map(({ w, x, y }) => (
          <button
            key={w.id}
            className="field-spot"
            onClick={() => setPicked(w.pos)}
            aria-pressed={picked === w.pos}
            aria-label={`${w.pos} ${w.name}, ${w.teamName}: show the top five`}
            style={{ ...spot, left: `${x}%`, top: `${y}%` }}
          >
            <span style={{ display: 'block', borderRadius: '12px', boxShadow: picked === w.pos ? '0 0 0 3px #FFFFFF' : 'none' }}>{square(w.teamId, w.num ?? w.pos)}</span>
            <span style={posTag}>{showState ? `${w.pos} · ${stateOf(w.teamId)}` : w.pos}</span>
            <span style={school}>{schoolOf(w.teamId, w.teamName)}</span>
          </button>
        ))}
      </div>

      <div style={card}>
        <div style={{ ...grid, background: '#0F172A', color: '#fff', fontWeight: 800, fontSize: '13px' }}>
          <span style={{ gridColumn: '1 / 3' }}>
            {picked} · {top ? `top ${rows.length}` : '1st team'}
          </span>
          {columns.map(([label]) => (
            <span key={label} style={{ fontSize: '10px', color: '#CBD5E1', textAlign: 'right' }}>
              {label}
            </span>
          ))}
        </div>
        {rows.map((r) => (
          <div key={r.playerId} style={{ ...grid, borderTop: '1px solid #E2E8F0', fontSize: '13px', ...(honored.has(r.playerId) && { background: '#FEFCE8', boxShadow: 'inset 4px 0 #FACC15' }) }}>
            {square(r.teamId, r.num, true)}
            <span style={{ fontWeight: 800, overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {r.name}
              <span style={{ fontWeight: 500, color: '#64748B', fontSize: '11.5px', marginLeft: '5px' }}>{schoolOf(r.teamId, r.teamName)}{showState && `, ${stateOf(r.teamId)}`}</span>
              {r.line && <span style={{ display: 'block', fontWeight: 500, fontSize: 'min(12px, 3.2vw)', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.line}</span>}
            </span>
            {r.values.map((v, i) => (
              <span key={i} style={{ textAlign: 'right', fontWeight: 700, fontSize: '12.5px' }}>
                {v}
              </span>
            ))}
          </div>
        ))}
      </div>
      <div style={{ fontSize: '11.5px', color: '#475569', margin: '8px 2px 0' }}>{sheet.top ? 'Tap a spot for its top five.' : 'Tap a spot to see who made it.'} Yellow bar = made the 1st team. ★ = your player.</div>
    </>
  );
};

const field: React.CSSProperties = {
  position: 'relative',
  height: '400px',
  borderRadius: '14px',
  overflow: 'hidden',
  background: 'repeating-linear-gradient(180deg, #166534 0 40px, #15803D 40px 80px)',
  boxShadow: '0 4px 14px rgba(15,23,42,0.18)'
};
const spot: React.CSSProperties = { position: 'absolute', transform: 'translate(-50%, -50%)', width: '18%', maxWidth: '96px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1px', padding: 0, background: 'none', border: 'none', font: 'inherit', cursor: 'pointer' };
const box: React.CSSProperties = { position: 'relative', width: '36px', height: '33px', borderRadius: '9px', borderWidth: '2px', borderStyle: 'solid', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none', fontWeight: 900, fontSize: '15px' };
const star: React.CSSProperties = { position: 'absolute', top: '-9px', right: '-9px', width: '17px', height: '17px', borderRadius: '50%', background: '#FACC15', color: '#422006', fontSize: '11px', lineHeight: '17px', textAlign: 'center' };
const posTag: React.CSSProperties = { fontSize: '10px', fontWeight: 900, letterSpacing: '0.04em', color: '#FDE68A', textShadow: '0 1px 2px rgba(0,0,0,.7)' };
const school: React.CSSProperties = { maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: '9.5px', fontWeight: 700, color: '#D1FAE5', textShadow: '0 1px 2px rgba(0,0,0,.7)' };
const card: React.CSSProperties = { background: '#fff', border: '1px solid #E2E8F0', borderRadius: '12px', overflow: 'hidden', marginTop: '10px' };
