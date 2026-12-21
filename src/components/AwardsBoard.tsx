import React, { useState } from 'react';
import { useGameStore } from '../store/gameStore';
import type { AwardEntry, AwardLevel } from '../sim/almanac';
import { DISTRICT_PREFIX, HONOR_DEFS, honorLabel } from '../sim/honors';
import { awardLabel, historyCard, historyMuted, historyRow, historyTitle } from './historyStyles';

type Level = AwardLevel;
const LEVELS: { id: Level; label: string }[] = [
  { id: 'national', label: 'National' },
  { id: 'state', label: 'State' },
  { id: 'class', label: 'Class' },
  { id: 'district', label: 'District' }
];
/** Honors from before levels (Mr. Football, the Players of the Year, All-State) are the state's. */
const levelOf = (a: AwardEntry): Level => a.level ?? 'state';
const baseId = (id: string) => (id.startsWith(DISTRICT_PREFIX) ? id.slice(DISTRICT_PREFIX.length) : id);
const groupOf = (a: AwardEntry) => HONOR_DEFS.find((d) => d.id === baseId(a.award))?.group;

/** Leaders › Awards: the winners of each banquet, by level and group. */
export const AwardsBoard: React.FC = () => {
  const almanac = useGameStore((s) => s.almanac);
  const userTeamId = useGameStore((s) => s.userTeamId);
  const [year, setYear] = useState<number | null>(null);
  const [level, setLevel] = useState<Level>('class');
  const [group, setGroup] = useState('All');
  const seasons = [...almanac.seasons].filter((s) => s.awards.length > 0).sort((a, b) => b.y - a.y);
  const season = seasons.find((s) => s.y === year) ?? seasons[0];
  if (!season) return <div style={historyCard}>Awards are handed out at the season banquet. Play a season to see the winners here.</div>;

  const atLevel = season.awards.filter((a) => levelOf(a) === level);
  const groups = ['All', ...new Set(atLevel.flatMap((a) => groupOf(a) ?? []))];
  const shownGroup = groups.includes(group) ? group : 'All';
  const list = atLevel.filter((a) => shownGroup === 'All' || groupOf(a) === shownGroup);

  return (
    <div>
      {seasons.length > 1 && (
        <select aria-label="Season" value={season.y} onChange={(e) => setYear(Number(e.target.value))} style={{ marginBottom: '8px', minHeight: '40px', width: '100%', borderRadius: '10px', border: '1px solid #CBD5E1', background: '#fff', padding: '0 10px', fontWeight: 700 }}>
          {seasons.map((s) => (
            <option key={s.y} value={s.y}>
              {s.y} season
            </option>
          ))}
        </select>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px', marginBottom: '8px' }} role="group" aria-label="Level">
        {LEVELS.map((l) => (
          <button key={l.id} className="ui-chip" aria-pressed={level === l.id} onClick={() => setLevel(l.id)}>
            {l.label}
          </button>
        ))}
      </div>
      {groups.length > 2 && (
        <div className="ui-chip-grid" role="group" aria-label="Category" style={{ marginBottom: '10px', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
          {groups.map((g) => (
            <button key={g} className="ui-chip" aria-pressed={shownGroup === g} onClick={() => setGroup(g)}>
              {g}
            </button>
          ))}
        </div>
      )}
      {list.length === 0 ? (
        <div style={historyCard}>No awards at this level for {season.y}.</div>
      ) : (
        <div style={historyCard}>
          <div style={historyTitle}>
            {season.y} {LEVELS.find((l) => l.id === level)!.label.toLowerCase()} awards
          </div>
          {list.map((a, i) => (
            <div key={`${a.award}_${a.playerId}_${i}`} style={{ ...historyRow, ...(a.teamId === userTeamId ? mine : {}) }}>
              <span style={{ minWidth: 0 }}>
                <span style={{ display: 'block', fontSize: '11.5px', fontWeight: 800, color: '#B45309', textTransform: 'uppercase' }}>{honorLabel(baseId(a.award)) ?? awardLabel(a.award)}</span>
                <strong>{a.name}</strong> <span style={historyMuted}>{a.coach ? 'Coach' : a.pos} · {a.teamName}</span>
              </span>
              <span style={{ ...historyMuted, textAlign: 'right', maxWidth: '40%' }}>{a.line}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const mine: React.CSSProperties = { background: '#FEF9C3', boxShadow: 'inset 3px 0 0 #FACC15', paddingLeft: '8px' };
