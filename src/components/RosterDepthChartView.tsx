import React, { useMemo, useState } from 'react';
import type { Player, Position, Team } from '../types/game';
import { useGameStore } from '../store/gameStore';
import { DEPTH_TEMPLATE, depthGroup, starterAverages } from '../sim/depthChart';
import { gameDayLineup } from '../sim/macroSim';
import { teamClassLabel } from '../sim/classLeague';
import { ratingColor } from '../utils/playerFormat';
import { PositionTable } from './squad/PositionTable';
import { ReturnManSheet } from './squad/ReturnManSheet';
import { pickedReturner } from '../sim/returnMan';
import { FORMATIONS, UNIT_POSITIONS, UnitId } from './squad/formation';

const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;

type Side = keyof ReturnType<typeof starterAverages>;
const TILES: { id: Side; label: string; unit?: UnitId }[] = [
  { id: 'team', label: 'TEAM' },
  { id: 'offense', label: 'OFF', unit: 'offense' },
  { id: 'defense', label: 'DEF', unit: 'defense' },
  { id: 'special', label: 'ST', unit: 'special' }
];

/** Where the starters' average ranks among the teams of the coach's class (1 = best). */
function classRanks(teams: Team[], userTeamId: string): { of: number; rank: Record<Side, number> } {
  const all = teams.map((t) => ({ id: t.id, avg: starterAverages(t.roster) }));
  const mine = all.find((t) => t.id === userTeamId)?.avg;
  const rank = (side: Side) => 1 + all.filter((t) => mine && t.avg[side] > mine[side]).length;
  return { of: all.length, rank: { team: rank('team'), offense: rank('offense'), defense: rank('defense'), special: rank('special') } };
}

/**
 * Team › Players › Roster: the starters' ratings with the school's rank in its class (the Off, Def and ST tiles
 * switch the unit), then the unit on a field or as a list of positions. A spot on the field, or a row in the list,
 * opens that position's depth table.
 */
export const RosterDepthChartView: React.FC<{ onSection: (section: 'INJURIES' | 'GRADES') => void }> = ({ onSection }) => {
  const { districtTeams, leagueTeams, userTeamId, setReturner, moveDepthChartPlayer, openPlayerCard, currentYear, currentWeek, league } = useGameStore();
  const [unit, setUnit] = useState<UnitId>('offense');
  const [view, setView] = useState<'FIELD' | 'ROSTER'>('FIELD');
  const [selected, setSelected] = useState<Position>('QB');
  const [open, setOpen] = useState<Position[]>([]);
  const [picking, setPicking] = useState(false);

  const userTeam = districtTeams.find((t) => t.id === userTeamId);
  // The league array is replaced after each week and each depth change, so the ranks follow
  const ranks = useMemo(() => classRanks(leagueTeams, userTeamId), [leagueTeams, userTeamId]);
  if (!userTeam) return null;

  const averages = starterAverages(userTeam.roster);
  const classLabel = teamClassLabel(userTeam);
  const injured = userTeam.roster.filter((p) => p.condition.injuryStatus !== 'HEALTHY').length;
  const ineligible = userTeam.roster.filter((p) => !p.academics.isEligible).length;
  const returner = userTeam.roster.find((p) => p.id === userTeam.returnerId);
  const tableProps = { team: userTeam, currentYear, currentWeek, onMove: moveDepthChartPlayer, onOpen: openPlayerCard };

  const pickUnit = (u: UnitId) => {
    setUnit(u);
    setSelected(UNIT_POSITIONS[u][0]);
  };

  return (
    <div className="ui-screen squad">
      {(injured > 0 || ineligible > 0) && (
        <div className="squad-alerts">
          {injured > 0 && (
            <button type="button" onClick={() => onSection('INJURIES')}>
              ✚ {injured} injured
            </button>
          )}
          {ineligible > 0 && (
            <button type="button" onClick={() => onSection('GRADES')}>
              📚 {ineligible} ineligible
            </button>
          )}
        </div>
      )}

      <div className="squad-tiles" aria-label="Starter ratings">
        {TILES.map((t) => {
          const inner = (
            <>
              <span>{t.label}</span>
              <b>{Math.round(averages[t.id])}</b>
              {/* The rank alone: the line under the tiles names the class, and a long name ran past the tile */}
              <small>{ordinal(ranks.rank[t.id])}</small>
            </>
          );
          return t.unit ? (
            <button key={t.id} type="button" aria-pressed={unit === t.unit} onClick={() => pickUnit(t.unit!)}>
              {inner}
            </button>
          ) : (
            <div key={t.id}>{inner}</div>
          );
        })}
      </div>
      <p className="squad-note">
        Rank among {league?.state ?? userTeam.state ?? 'the state'}&apos;s {ranks.of} {classLabel} teams, by starters&apos; ratings.
      </p>

      <div className="ui-chips squad-view" role="group" aria-label="Roster view">
        <button className="ui-chip" aria-pressed={view === 'FIELD'} onClick={() => setView('FIELD')}>
          Field
        </button>
        <button className="ui-chip" aria-pressed={view === 'ROSTER'} onClick={() => setView('ROSTER')}>
          Roster
        </button>
      </div>

      {view === 'FIELD' ? (
        <div className="squad-split">
          <div>
            <Field team={userTeam} unit={unit} selected={selected} onSelect={setSelected} onReturn={() => setPicking(true)} />
          </div>
          <div className="squad-card">
            <div className="squad-card-head">
              {selected}
              <small>
                {DEPTH_TEMPLATE[selected].starters} {DEPTH_TEMPLATE[selected].starters === 1 ? 'starter' : 'starters'} · {depthGroup(userTeam.roster, selected).length} listed
              </small>
            </div>
            <PositionTable {...tableProps} position={selected} />
          </div>
        </div>
      ) : (
        <div className="squad-card">
          <div className="squad-card-head">
            Starters <small>tap a position for the full list</small>
          </div>
          {UNIT_POSITIONS[unit].map((position) => {
            const isOpen = open.includes(position);
            const starters = depthGroup(userTeam.roster, position).slice(0, DEPTH_TEMPLATE[position].starters);
            return (
              <React.Fragment key={position}>
                <button
                  type="button"
                  className={`squad-row${isOpen ? ' open' : ''}`}
                  aria-expanded={isOpen}
                  onClick={() => setOpen(isOpen ? open.filter((p) => p !== position) : [...open, position])}
                >
                  <span className="squad-pos">{position}</span>
                  <span className="squad-starters">
                    {starters.map((p) => (
                      <Starter key={p.id} p={p} />
                    ))}
                  </span>
                  <span className="squad-chev" aria-hidden="true">
                    {isOpen ? '⌃' : '›'}
                  </span>
                </button>
                {isOpen && <PositionTable {...tableProps} position={position} />}
              </React.Fragment>
            );
          })}
          {unit === 'special' && (
            <button type="button" className="squad-row" onClick={() => setPicking(true)}>
              <span className="squad-pos">RET</span>
              <span className="squad-starters">{returner ? <Starter p={returner} /> : <span className="squad-rule">Today&apos;s rule</span>}</span>
              <span className="squad-chev" aria-hidden="true">
                ›
              </span>
            </button>
          )}
        </div>
      )}
      {picking && (
        <ReturnManSheet
          team={userTeam}
          onPick={setReturner}
          onOpen={(id) => {
            setPicking(false);
            openPlayerCard(id);
          }}
          onClose={() => setPicking(false)}
        />
      )}
    </div>
  );
};

const Starter: React.FC<{ p: Player }> = ({ p }) => {
  const out = p.condition.injuryStatus !== 'HEALTHY' || !p.academics.isEligible;
  return (
    <span className="squad-starter">
      <span className="depth-ovr sq-box" style={{ background: ratingColor(p.overallRating) }}>
        {p.overallRating}
      </span>
      <small className={out ? 'out' : undefined}>{out ? 'OUT' : p.lastName}</small>
    </span>
  );
};

/** The unit on the field: rating markers only. A red ring and "+" marks a backup playing for a starter who can't. */
const Field: React.FC<{ team: Team; unit: UnitId; selected: Position; onSelect: (p: Position) => void; onReturn: () => void }> = ({ team, unit, selected, onSelect, onReturn }) => {
  // Who really plays: the engine's lineup, keyed by the starter it stands in for
  const starters = team.roster.filter((p) => p.depthChartTier === 1);
  const playing = new Map(gameDayLineup(team).map((p, i) => [starters[i].id, p]));
  const filling: string[] = [];
  const markers = FORMATIONS[unit].map((spot) => {
    const starter = depthGroup(team.roster, spot.position)[spot.index] as Player | undefined;
    const actual = starter ? playing.get(starter.id) : undefined;
    const sub = !!starter && actual?.id !== starter.id;
    const shown = actual ?? starter;
    if (sub && starter) filling.push(actual ? `${starter.lastName} is out, ${actual.lastName} fills in` : `${starter.lastName} is out with nobody to fill in`);
    return (
      <button
        key={`${spot.position}-${spot.index}`}
        type="button"
        className={`field-spot${selected === spot.position ? ' sel' : ''}${sub ? ' sub' : ''}`}
        style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
        aria-label={`${spot.position} ${shown ? `${shown.firstName} ${shown.lastName}, ${shown.overallRating}` : 'open'}`}
        aria-pressed={selected === spot.position}
        onClick={() => onSelect(spot.position)}
      >
        <span className="depth-ovr" style={{ background: shown ? ratingColor(shown.overallRating) : '#94a3b8' }}>
          {shown?.overallRating ?? '–'}
        </span>
        <i>{spot.position}</i>
      </button>
    );
  });
  // Special teams also has the return man's spot: dashed until the coach picks one
  const picked = team.roster.find((p) => p.id === team.returnerId);
  const sitting = !!picked && !pickedReturner(team);
  if (unit === 'special' && sitting) filling.push(`${picked!.lastName} is out, the usual returner steps in`);
  return (
    <>
      <div className="squad-field">
        {markers}
        {unit === 'special' && (
          <button
            type="button"
            className={`field-spot${sitting ? ' sub' : ''}`}
            style={{ left: '50%', top: '24%' }}
            aria-label={picked ? `Return man ${picked.firstName} ${picked.lastName}` : 'Return man: pick one'}
            onClick={onReturn}
          >
            <span className={`depth-ovr${picked ? '' : ' field-empty'}`} style={picked ? { background: ratingColor(picked.overallRating) } : undefined}>
              {picked ? picked.overallRating : '+'}
            </span>
            <i>RET</i>
          </button>
        )}
      </div>
      <p className="squad-fill">{filling.length > 0 ? filling.join('. ') + '.' : ''}</p>
    </>
  );
};
