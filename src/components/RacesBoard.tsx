import React, { useMemo, useState } from 'react';
import { useGameStore } from '../store/gameStore';
import type { AwardLevel } from '../sim/almanac';
import { computeRaces, Race, RACES_OPEN_WEEK, raceInputOf } from '../sim/races';
import { historyCard, historyMuted } from './historyStyles';

const LEVELS: { id: AwardLevel; label: string }[] = [
  { id: 'national', label: 'National' },
  { id: 'state', label: 'State' },
  { id: 'class', label: 'Class' },
  { id: 'district', label: 'District' }
];
const CATEGORIES = ['All', 'Offense', 'Defense', 'Special', 'Freshman', 'Coaches'];
const categoryOf = (group: string) => (group === 'Quarterback' || group === 'Skill' || group === 'Line' ? 'Offense' : group === 'Special teams' ? 'Special' : group);

/** Leaders › Awards › Races: who leads each award on the season so far. Every award starts closed. */
export const RacesBoard: React.FC = () => {
  const leagueTeams = useGameStore((s) => s.leagueTeams);
  const nationalLeagues = useGameStore((s) => s.nationalLeagues);
  const league = useGameStore((s) => s.league);
  const userTeamId = useGameStore((s) => s.userTeamId);
  const playoffBracket = useGameStore((s) => s.playoffBracket);
  const week = useGameStore((s) => s.currentWeek);
  const year = useGameStore((s) => s.currentYear);
  const board = useGameStore((s) => s.raceBoard);
  const openPlayerCard = useGameStore((s) => s.openPlayerCard);
  const [level, setLevel] = useState<AwardLevel>('class');
  const [category, setCategory] = useState('All');
  const [open, setOpen] = useState<string | null>(null);
  const isOpen = week >= RACES_OPEN_WEEK;
  const races = useMemo(
    () => (isOpen ? computeRaces(raceInputOf({ leagueTeams, nationalLeagues, league, userTeamId, playoffBracket })) : []),
    [isOpen, leagueTeams, nationalLeagues, league, userTeamId, playoffBracket]
  );
  if (!races.length) return <div style={{ ...historyCard, textAlign: 'center', padding: '22px 12px', fontWeight: 800 }}>No standings yet</div>;

  const prev = board?.year === year ? board.prev : {};
  const wide = level === 'class' || level === 'district';
  const atLevel = races.filter((r) => r.level === level);
  const categories = CATEGORIES.filter((c) => c === 'All' || atLevel.some((r) => categoryOf(r.group) === c));
  const shown = categories.includes(category) ? category : 'All';
  const list = atLevel.filter((r) => !wide || shown === 'All' || categoryOf(r.group) === shown);

  const move = (race: Race, id: string, at: number) => {
    const before = prev[race.key];
    if (!before) return null;
    const was = before.indexOf(id);
    const [text, color] = was < 0 ? ['new', '#64748B'] : was > at ? [`▲${was - at}`, '#16A34A'] : was < at ? [`▼${at - was}`, '#B91C1C'] : ['–', '#64748B'];
    return <span style={{ flex: '0 0 30px', textAlign: 'right', fontSize: '11.5px', fontWeight: 800, color }}>{text}</span>;
  };

  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px', marginBottom: '8px' }} role="group" aria-label="Level">
        {LEVELS.map((l) => (
          <button key={l.id} className="ui-chip" aria-pressed={level === l.id} onClick={() => setLevel(l.id)}>
            {l.label}
          </button>
        ))}
      </div>
      {wide && categories.length > 2 && (
        <div className="ui-chip-grid" role="group" aria-label="Category" style={{ marginBottom: '10px', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
          {categories.map((c) => (
            <button key={c} className="ui-chip" aria-pressed={shown === c} onClick={() => setCategory(c)}>
              {c}
            </button>
          ))}
        </div>
      )}
      {list.length === 0 && <div style={{ ...historyCard, textAlign: 'center', fontWeight: 800 }}>No standings yet</div>}
      {list.map((race) => {
        // National and state run one race each: nothing to close it for
        const expanded = !wide || open === race.key;
        const leader = race.rows[0];
        return (
          <div key={race.key} style={{ ...historyCard, padding: 0, overflow: 'hidden', marginBottom: '8px' }}>
            <button type="button" aria-expanded={expanded} disabled={!wide} onClick={() => setOpen(expanded ? null : race.key)} style={{ ...head, background: leader.teamId === userTeamId && !expanded ? '#FFFBEB' : '#fff', cursor: wide ? 'pointer' : 'default' }}>
              <span style={{ minWidth: 0, flex: 1 }}>
                <span style={{ ...oneLine, fontWeight: 900, fontSize: '14px', color: '#0F172A' }}>{race.label}</span>
                {!expanded && (
                  <span style={{ ...oneLine, ...historyMuted }}>
                    Leader: {leader.name} · {leader.team}
                  </span>
                )}
              </span>
              {wide && <span style={{ color: '#64748B' }}>{expanded ? '▾' : '▸'}</span>}
            </button>
            {expanded &&
              race.rows.map((row, i) => (
                <div
                  key={row.id}
                  onClick={() => !row.id.startsWith('coach:') && openPlayerCard(row.id)}
                  style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '7px 12px', borderTop: '1px solid #E2E8F0', background: row.teamId === userTeamId ? '#FFFBEB' : '#fff', cursor: 'pointer' }}
                >
                  <span style={{ flex: '0 0 18px', fontWeight: 900, textAlign: 'center' }}>{i + 1}</span>
                  <span style={{ minWidth: 0, flex: 1 }}>
                    <span style={{ ...oneLine, fontWeight: 800, fontSize: '13.5px' }}>{row.name}</span>
                    <span style={{ ...oneLine, ...historyMuted, fontSize: '11.5px' }}>
                      {row.team}
                      {row.line && ` · ${row.line}`}
                    </span>
                  </span>
                  {move(race, row.id, i)}
                </div>
              ))}
          </div>
        );
      })}
    </div>
  );
};

const oneLine: React.CSSProperties = { display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };
const head: React.CSSProperties = { display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '8px', width: '100%', minHeight: '44px', padding: '8px 12px', border: 'none', textAlign: 'left' };
