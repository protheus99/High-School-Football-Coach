import React, { useState } from 'react';
import { useGameStore } from '../store/gameStore';
import type { AwardEntry, AwardLevel } from '../sim/almanac';
import { DISTRICT_PREFIX, HONOR_DEFS, honorLabel } from '../sim/honors';
import { awardLabel, historyCard, historyMuted, historyTitle } from './historyStyles';
import { AllStateField } from './AllStateField';
import { RacesBoard } from './RacesBoard';
import { Side, sheetFromSeason, sidePicks } from './allStateSides';
import { playerBio } from '../sim/playerBio';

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

/** What the state's own honors are for (the others carry a blurb in HONOR_DEFS). */
const STATE_BLURBS: Record<string, string> = {
  MVP: 'Best player in the state',
  OPOY: 'Best season on offense',
  DPOY: 'Best season on defense',
  COY: 'Best season against expectations'
};
const blurbOf = (id: string) => STATE_BLURBS[id] ?? HONOR_DEFS.find((d) => d.id === id)?.blurb;

/** Leaders › Awards: the winners of each banquet, by level and group. */
export const AwardsBoard: React.FC = () => {
  const [mode, setMode] = useState<'RACES' | 'WINNERS'>('RACES');
  return (
    <div>
      <div style={two} role="group" aria-label="Awards">
        <button style={tab(mode === 'RACES')} aria-pressed={mode === 'RACES'} onClick={() => setMode('RACES')}>
          Races
        </button>
        <button style={tab(mode === 'WINNERS')} aria-pressed={mode === 'WINNERS'} onClick={() => setMode('WINNERS')}>
          Winners
        </button>
      </div>
      {mode === 'RACES' ? <RacesBoard /> : <Winners />}
    </div>
  );
};

const Winners: React.FC = () => {
  const almanac = useGameStore((s) => s.almanac);
  const userTeamId = useGameStore((s) => s.userTeamId);
  const [year, setYear] = useState<number | null>(null);
  const [level, setLevel] = useState<Level>('class');
  const [group, setGroup] = useState('All');
  const [view, setView] = useState<'WINNERS' | 'TEAM'>('WINNERS');
  const [side, setSide] = useState<Side>('OFFENSE');
  const classTeams = useGameStore((s) => s.leagueTeams);
  const otherClasses = useGameStore((s) => s.nationalLeagues);
  const teams = [...classTeams, ...otherClasses.flatMap((l) => l.teams)]; // All-State comes from every class of the state
  const seasons = [...almanac.seasons].filter((s) => s.awards.length > 0).sort((a, b) => b.y - a.y);
  const season = seasons.find((s) => s.y === year) ?? seasons[0];
  if (!season) return <div style={historyCard}>Awards are handed out at the season banquet. Play a season to see the winners here.</div>;

  const atLevel = season.awards.filter((a) => levelOf(a) === level);
  const groups = ['All', ...new Set(atLevel.flatMap((a) => groupOf(a) ?? []))];
  const shownGroup = groups.includes(group) ? group : 'All';
  const list = atLevel.filter((a) => a.award !== 'ALL_STATE_1' && a.award !== 'ALL_AMERICAN' && (shownGroup === 'All' || groupOf(a) === shownGroup));
  const numberOf = (id: string) => {
    const p = teams.flatMap((t) => t.roster).find((x) => x.id === id);
    return p && playerBio(p).num;
  };
  const teamName = level === 'national' ? 'All-American team' : 'All-State team';
  const sheet = level === 'state' || level === 'national' ? sheetFromSeason(season, numberOf, level === 'national' ? 'ALL_AMERICAN' : 'ALL_STATE_1') : undefined;
  const hasTeam = !!sheet?.picks.length;
  const showTeam = hasTeam && view === 'TEAM';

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
      {hasTeam && (
        <div style={two} role="group" aria-label="Winners or team">
          <button style={tab(!showTeam)} aria-pressed={!showTeam} onClick={() => setView('WINNERS')}>
            Award winners
          </button>
          <button style={tab(showTeam)} aria-pressed={showTeam} onClick={() => setView('TEAM')}>
            {teamName}
          </button>
        </div>
      )}
      {showTeam ? (
        <>
          <div style={two} role="group" aria-label="Side">
            <button style={tab(side === 'OFFENSE')} aria-pressed={side === 'OFFENSE'} onClick={() => setSide('OFFENSE')}>
              Offense ({sidePicks(sheet!.picks, 'OFFENSE').length})
            </button>
            <button style={tab(side === 'DEFENSE')} aria-pressed={side === 'DEFENSE'} onClick={() => setSide('DEFENSE')}>
              Defense &amp; more ({sidePicks(sheet!.picks, 'DEFENSE').length})
            </button>
          </div>
          <AllStateField key={`${season.y}_${level}_${side}`} showState={level === 'national'} sheet={sheet!} side={side} userTeamId={userTeamId} />
        </>
      ) : list.length === 0 ? (
        <div style={historyCard}>No awards at this level for {season.y}.</div>
      ) : (
        <div style={{ ...historyCard, padding: 0, overflow: 'hidden' }}>
          <div style={{ ...historyTitle, padding: '10px 12px' }}>
            {season.y} {LEVELS.find((l) => l.id === level)!.label.toLowerCase()} awards
          </div>
          {list.map((a, i) => (
            <div key={`${a.award}_${a.playerId}_${i}`} style={{ ...row, ...(a.teamId === userTeamId ? mine : {}) }}>
              <div style={{ ...oneLine, fontSize: '11.5px', fontWeight: 800, color: '#B45309', textTransform: 'uppercase' }}>{a.award === 'MVP' ? 'Mr. Football' : (honorLabel(baseId(a.award)) ?? awardLabel(a.award))}</div>
              {blurbOf(baseId(a.award)) && <div style={{ ...oneLine, ...historyMuted, fontSize: '11.5px' }}>{blurbOf(baseId(a.award))}</div>}
              <div style={{ ...oneLine, fontSize: '14px' }}>
                <strong>{a.name}</strong>{' '}
                <span style={historyMuted}>
                  {a.coach ? '' : `${a.pos} · `}
                  {a.teamName}
                </span>
              </div>
              {a.line && <div style={{ ...oneLine, fontSize: 'min(12.5px, 3.3vw)', color: '#334155' }}>{a.line}</div>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const two: React.CSSProperties = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', marginBottom: '8px' };
const tab = (on: boolean): React.CSSProperties => ({ minHeight: '40px', borderRadius: '10px', border: `1px solid ${on ? '#0F172A' : '#CBD5E1'}`, background: on ? '#0F172A' : '#fff', color: on ? '#fff' : '#0F172A', fontWeight: 800, fontSize: 'min(13px, 3.3vw)', whiteSpace: 'nowrap', cursor: 'pointer' });
const row: React.CSSProperties = { padding: '8px 12px', borderTop: '1px solid #E2E8F0' };
const oneLine: React.CSSProperties = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };
const mine: React.CSSProperties = { background: '#FEF9C3', boxShadow: 'inset 3px 0 0 #FACC15', paddingLeft: '8px' };
