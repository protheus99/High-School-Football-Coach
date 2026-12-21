import React from 'react';
import { AwardWinner } from '../sim/awardsEngine';
import { playerBio } from '../sim/playerBio';
import { useGameStore } from '../store/gameStore';
import { Position, Team } from '../types/game';

/** The lines of the field, top to bottom; a spot is filled by the next winner at that position. */
const OFFENSE_LINES: Position[][] = [['WR', 'TE', 'WR'], ['OT', 'C', 'OT'], ['OG', 'OG'], ['QB', 'RB'], ['K']];
const DEFENSE_LINES: Position[][] = [['CB', 'CB'], ['S', 'S'], ['LB', 'LB', 'LB'], ['DE', 'DT', 'DT', 'DE'], ['P']];

/** White on a dark jersey, near-black on a light one. */
const inkOn = (hex: string) => {
  const n = parseInt(hex.replace('#', '').slice(0, 6), 16);
  const lum = (((n >> 16) & 255) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000;
  return lum > 150 ? '#0F172A' : '#FFFFFF';
};

const Jersey: React.FC<{ color: string; trim: string; num?: number }> = ({ color, trim, num }) => (
  <svg width="44" height="42" viewBox="0 0 48 46" aria-hidden="true">
    <path d="M14 3h6q4 6 8 0h6l12 9-6 10-5-3v24H13V19l-5 3-6-10z" fill={color} stroke={trim} strokeWidth="2.5" strokeLinejoin="round" />
    <text x="24" y="33" textAnchor="middle" fontSize="16" fontWeight="800" fill={inkOn(color)}>
      {num ?? ''}
    </text>
  </svg>
);

/** One side of the All-State 1st Team laid out on a field, in each school's colors. The coach's players are ringed in gold. */
export const AllStateField: React.FC<{ winners: AwardWinner[]; side: 'OFFENSE' | 'DEFENSE'; userTeamId: string }> = ({ winners, side, userTeamId }) => {
  const teams = useGameStore((s) => s.leagueTeams);
  const colorsOf = new Map<string, Team>(teams.map((t) => [t.id, t]));
  const left = [...winners];
  const lines = (side === 'OFFENSE' ? OFFENSE_LINES : DEFENSE_LINES).map((line) =>
    line.flatMap((pos) => {
      const i = left.findIndex((w) => w.player.position === pos);
      return i < 0 ? [] : left.splice(i, 1);
    })
  );
  if (left.length) lines.push(left.splice(0));

  return (
    <div style={field}>
      {lines
        .filter((l) => l.length > 0)
        .map((line, i) => (
          <div key={i} style={{ display: 'flex', justifyContent: 'center', gap: '4px' }}>
            {line.map((w) => {
              const team = colorsOf.get(w.teamId);
              const mine = w.teamId === userTeamId;
              return (
                <div key={w.player.id} style={{ ...spot, ...(mine && ring) }}>
                  <Jersey color={team?.primaryColor ?? '#334155'} trim={team?.secondaryColor ?? '#FFFFFF'} num={playerBio(w.player).num} />
                  <span style={posTag}>{w.player.position}</span>
                  <span style={{ ...name, fontWeight: 500 }}>{w.player.firstName}</span>
                  <span style={name}>{w.player.lastName}</span>
                  <span style={school}>{team?.shortName ?? w.teamName}</span>
                </div>
              );
            })}
          </div>
        ))}
    </div>
  );
};

const field: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '10px',
  padding: '14px 6px',
  borderRadius: '14px',
  background: 'repeating-linear-gradient(180deg, #166534 0 56px, #15803D 56px 112px)',
  boxShadow: '0 4px 14px rgba(15,23,42,0.18)'
};
const spot: React.CSSProperties = { display: 'flex', flexDirection: 'column', alignItems: 'center', flex: '1 1 0', minWidth: 0, maxWidth: '118px', padding: '4px 2px', borderRadius: '8px', border: '2px solid transparent', textAlign: 'center' };
const ring: React.CSSProperties = { border: '2px solid #FACC15', background: 'rgba(15,23,42,0.35)' };
const posTag: React.CSSProperties = { fontSize: '10px', fontWeight: 800, color: '#FDE68A', letterSpacing: '0.04em' };
const name: React.CSSProperties = { fontSize: '12px', fontWeight: 800, color: '#FFFFFF', lineHeight: 1.2, overflowWrap: 'anywhere' };
const school: React.CSSProperties = { fontSize: '10.5px', color: '#BBF7D0', lineHeight: 1.2, overflowWrap: 'anywhere' };
