import React from 'react';
import { Team } from '../types/game';
import { useGameStore } from '../store/gameStore';
import { recordText } from '../sim/seasonRecord';
import { DEFENSE_NAMES } from '../sim/gamePlan';
import { scoutProfile } from '../sim/scoutTendencies';
import { OutRow, PreviewPlayer, WatchSlot, playersOut, unitRatings, watchRows } from '../sim/previewData';
import { ratingColor } from '../utils/playerFormat';
import { shortName } from '../utils/shortName';

const SLOT_LABEL: Record<WatchSlot, string> = { QB: 'QB', RUSH: 'RUSH', REC: 'REC', DEF: 'DEF' };
const MAX_OUT_LINES = 5; // keeps the preview on one phone screen: the rest are counted

/** A school color mixed with white: pct of the color (8 = a pale wash). Falls back to slate for a color it can't read. */
function wash(hex: string, pct: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  const rgb = m ? [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)) : [51, 65, 85];
  return `rgb(${rgb.map((c) => Math.round(255 + (c - 255) * (pct / 100))).join(', ')})`;
}

const fullTeamName = (t: Team) => (t.mascot && !t.name.endsWith(t.mascot) ? `${shortName(t)} ${t.mascot}` : shortName(t));

/**
 * The match preview, the first step of the pre-game room: both teams side by side (rank, record, OVR / OFF / DEF as
 * they will play), the best players who will take the field, who is out with who replaces them, and what the film
 * says about the opponent. Built to fit one phone screen. The opponent is on the left, the coach's team on the right.
 */
export const MatchPreview: React.FC<{ userTeam: Team; opponentTeam: Team; isHome?: boolean }> = ({ userTeam, opponentTeam, isHome }) => {
  const polls = useGameStore((s) => s.polls);
  const playoffs = useGameStore((s) => s.playoffBracket);
  const rankOf = (t: Team) => polls?.nationalTop25?.find((e) => e.teamId === t.id)?.rank;

  const tile = (team: Team, extra?: string) => {
    const rank = rankOf(team);
    const units = unitRatings(team);
    const label = [rank !== undefined ? `#${rank}` : null, extra].filter(Boolean).join(' · ');
    return (
      <div style={{ ...tileBox, background: wash(team.primaryColor, 8), borderTop: `6px solid ${team.primaryColor}` }} data-testid="preview-team">
        <div style={{ fontSize: '11px', fontWeight: 800, color: '#64748B', minHeight: '14px' }}>{label}</div>
        <div style={{ fontSize: '14px', fontWeight: 900, lineHeight: 1.2, overflowWrap: 'anywhere', color: '#0F172A' }}>{fullTeamName(team)}</div>
        <div style={{ fontSize: '12.5px', color: '#475569', fontVariantNumeric: 'tabular-nums' }}>{recordText(team, playoffs)}</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '4px', marginTop: '6px' }}>
          {([['OVR', units.overall], ['OFF', units.offense], ['DEF', units.defense]] as const).map(([name, value]) => (
            <span key={name} style={{ background: 'rgba(255,255,255,.7)', borderRadius: '8px', padding: '2px', fontSize: '10.5px', fontWeight: 800, color: '#64748B' }}>
              <b style={{ display: 'block', fontSize: '18px', color: ratingColor(value) }}>{value}</b>
              {name}
            </span>
          ))}
        </div>
      </div>
    );
  };

  const player = (p: PreviewPlayer | null, align: 'left' | 'right') => (
    <span style={{ minWidth: 0, textAlign: align }}>
      {p ? (
        <>
          <span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 700 }}>
            {p.position} {p.name}
          </span>
          <small style={{ display: 'block', color: '#64748B', fontSize: '11.5px' }}>
            {p.overall} · {p.classShort}
          </small>
        </>
      ) : (
        <span style={{ color: '#94A3B8' }}>-</span>
      )}
    </span>
  );

  const rows = watchRows(opponentTeam, userTeam); // "us" in the data is the left side: the opponent
  const outLines: { team: string; mine: boolean; row: OutRow }[] = [
    ...playersOut(userTeam).map((row) => ({ team: 'You', mine: true, row })),
    ...playersOut(opponentTeam).map((row) => ({ team: shortName(opponentTeam), mine: false, row }))
  ];
  const profile = scoutProfile(opponentTeam);

  return (
    <div data-testid="match-preview">
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '10px' }}>
        {tile(opponentTeam, isHome === undefined ? undefined : isHome ? 'Away' : 'Home')}
        {tile(userTeam, isHome === undefined ? undefined : isHome ? 'Home' : 'Away')}
      </div>

      <div style={card}>
        <div style={cardHead}>
          Starters to watch <small style={{ fontWeight: 600, color: '#64748B' }}>OVR · class</small>
        </div>
        {rows.map((row) => (
          <div key={row.slot} style={{ display: 'grid', gridTemplateColumns: '1fr 44px 1fr', gap: '4px', alignItems: 'center', padding: '5px 10px', borderTop: '1px solid #E2E8F0', fontSize: '13px' }}>
            {player(row.us, 'left')}
            <span style={{ textAlign: 'center', fontSize: '10.5px', fontWeight: 900, color: '#94A3B8' }}>{SLOT_LABEL[row.slot]}</span>
            {player(row.them, 'right')}
          </div>
        ))}
      </div>

      <div style={card}>
        <div style={cardHead}>
          Players out <small style={{ fontWeight: 600, color: '#64748B' }}>replacement in brackets</small>
        </div>
        {outLines.length === 0 && <div style={{ padding: '6px 10px', borderTop: '1px solid #E2E8F0', fontSize: '12.5px', color: '#166534', fontWeight: 700 }}>✅ Everyone is healthy and eligible</div>}
        {outLines.slice(0, MAX_OUT_LINES).map(({ team, mine, row }) => (
          <div key={`${team}-${row.player.id}`} style={outLine} data-testid="preview-out">
            <b style={{ flex: 'none', color: mine ? '#1D4ED8' : '#475569' }}>{team}</b>
            <span style={{ flex: '0 1 auto', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {row.player.position} {row.player.name}
            </span>
            <span style={{ ...pill, ...(row.reason === 'INJURY' || row.reason === 'SEASON' ? pillRed : pillAmber) }}>{row.pill}</span>
            <em style={{ marginLeft: 'auto', flex: 'none', fontStyle: 'normal', fontSize: '12px', color: '#64748B' }}>
              {row.replacement ? `(${row.replacement.lastName} ${row.replacement.overall})` : '(walk-on)'}
            </em>
          </div>
        ))}
        {outLines.length > MAX_OUT_LINES && <div style={{ padding: '4px 10px', borderTop: '1px solid #E2E8F0', fontSize: '12px', color: '#64748B', fontWeight: 700 }}>+{outLines.length - MAX_OUT_LINES} more starters out</div>}
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }} aria-label="On film">
        <span style={chip}>🎥 {shortName(opponentTeam)}: {profile.passHeavy ? 'pass 68%' : 'run 74%'}</span>
        <span style={chip}>{DEFENSE_NAMES[opponentTeam.schemeDefense]} defense</span>
        <span style={chip}>{profile.blitzes ? 'Blitz on 3rd' : 'Plays it safe'}</span>
      </div>
    </div>
  );
};

const tileBox: React.CSSProperties = { borderRadius: '12px', border: '1px solid #E2E8F0', padding: '8px 6px', textAlign: 'center', minWidth: 0, boxShadow: '0 2px 6px rgba(15,23,42,.06)' };
const card: React.CSSProperties = { background: '#fff', border: '1px solid #E2E8F0', borderRadius: '12px', overflow: 'hidden', marginBottom: '10px', boxShadow: '0 2px 6px rgba(15,23,42,.05)' };
const cardHead: React.CSSProperties = { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '6px 10px', fontSize: '13px', fontWeight: 900, color: '#0F172A', background: '#F8FAFC' };
const outLine: React.CSSProperties = { display: 'flex', gap: '6px', alignItems: 'center', padding: '5px 10px', borderTop: '1px solid #FEE2E2', background: '#FFF7F7', fontSize: '12.5px' };
const pill: React.CSSProperties = { flex: 'none', borderRadius: '999px', padding: '1px 7px', fontSize: '11px', fontWeight: 800, whiteSpace: 'nowrap' };
const pillRed: React.CSSProperties = { background: '#FEE2E2', color: '#B91C1C' };
const pillAmber: React.CSSProperties = { background: '#FEF3C7', color: '#92400E' };
const chip: React.CSSProperties = { fontSize: '12px', background: '#F1F5F9', color: '#334155', borderRadius: '999px', padding: '2px 8px' };
