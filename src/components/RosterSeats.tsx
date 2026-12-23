import React from 'react';
import type { FeederOutcome, FeederProspect, Player, PlayerClass, Position, Team } from '../types/game';
import { PositionNeed, priorityNeeds } from '../sim/teamNeeds';
import { Seat, SeatRow, newcomerKinds, nextSeats, nowSeats } from '../sim/rosterSeats';
import { DEPTH_TEMPLATE, depthGroup } from '../sim/depthChart';
import { currentCommitment, inUserPipeline, interestLabel, schoolInterest } from '../sim/feederEngine';
import { KEY_RATINGS } from '../utils/keyRatings';
import { CLASS_SHORT, fullName } from '../utils/playerFormat';
import { Sheet } from './ui/Sheet';
import { PotChip } from './ui/PlayerRow';
import { RatingBox, SquadColumn, SquadRow, SquadTable } from './ui/SquadTable';

/** Prospects › Needs as roster seats: one box per roster spot, and a sheet with a position's depth and prospects. */

export interface SeatsData {
  team: Team;
  needs: PositionNeed[];
  prospects: FeederProspect[]; // the pool and the wide lists: where commitments come from
  pool: FeederProspect[]; // the coach's own pipeline, for the position's prospects
  seniorsLeave: boolean; // this year's seniors are still on the roster, so "next season" is without them
  year: number;
  outcomes: FeederOutcome[] | null; // the last signing day
}

export type SeatsView = 'NOW' | 'NEXT';

const GROUPS: { name: string; positions: Position[] }[] = [
  { name: 'Offense', positions: ['QB', 'RB', 'WR', 'TE', 'OT', 'OG', 'C'] },
  { name: 'Defense', positions: ['DE', 'DT', 'LB', 'CB', 'S'] },
  { name: 'Kicking', positions: ['K', 'P'] }
];

const POSITION_NAMES: Record<Position, string> = {
  QB: 'Quarterback',
  RB: 'Running back',
  WR: 'Wide receiver',
  TE: 'Tight end',
  OT: 'Offensive tackle',
  OG: 'Guard',
  C: 'Center',
  DE: 'Defensive end',
  DT: 'Defensive tackle',
  LB: 'Linebacker',
  CB: 'Cornerback',
  S: 'Safety',
  K: 'Kicker',
  P: 'Punter'
};

const SeatBox: React.FC<{ seat: Seat }> = ({ seat }) => (
  <i className={`seat seat-${seat.kind}`}>{seat.kind === 'commit' ? (seat.grade ?? '✓') : (seat.rating ?? '')}</i>
);

/** A position's boxes: the starting spots on a blue tray, then the bench. */
export const Seats: React.FC<{ row: SeatRow }> = ({ row }) => (
  <span className="seats">
    <span className="seat-tray">
      {row.starters.map((s, i) => (
        <SeatBox key={i} seat={s} />
      ))}
    </span>
    {row.bench.map((s, i) => (
      <SeatBox key={i} seat={s} />
    ))}
  </span>
);

const seatsFor = (data: SeatsData, position: Position, view: SeatsView) =>
  view === 'NEXT' || !data.seniorsLeave
    ? nextSeats(data.team, data.needs.find((n) => n.position === position)!, data.prospects, data.seniorsLeave)
    : nowSeats(data.team, position, newcomerKinds(data.team, data.year, data.outcomes));

/** Needs overview: the totals, the biggest gaps, then a row of seats for every position. */
export const SeatsPanel: React.FC<{ data: SeatsData; view: SeatsView; onView: (v: SeatsView) => void; onPick: (position: Position) => void }> = ({ data, view, onView, onPick }) => {
  // Before signing day the seniors are already gone: there is one roster to fill, this season's
  const filling = !data.seniorsLeave;
  const shown: SeatsView = filling ? 'NEXT' : view;
  const newcomers = newcomerKinds(data.team, data.year, data.outcomes);
  const jv = (data.outcomes ?? []).filter((o) => o.outcome === 'JV_TEAM').length;
  const count = (kind: 'signed' | 'walk') => [...newcomers.values()].filter((k) => k === kind).length;
  const sum = (f: (n: PositionNeed) => number) => data.needs.reduce((total, n) => total + f(n), 0);
  const biggest = priorityNeeds(data.needs).slice(0, 4);
  const tiles =
    shown === 'NEXT'
      ? [
          { label: 'RETURNING', value: sum((n) => n.returning) },
          { label: 'COMMITTED', value: sum((n) => n.committed) },
          { label: 'OPEN SEATS', value: sum((n) => n.need), alert: true },
          { label: 'STARTING JOBS OPEN', value: sum((n) => n.starterHoles), alert: true }
        ]
      : [];

  const row = (position: Position) => {
    const need = data.needs.find((n) => n.position === position)!;
    const seats = seatsFor(data, position, shown);
    const all = [...seats.starters, ...seats.bench];
    const of = (kind: Seat['kind']) => all.filter((s) => s.kind === kind).length;
    const [a, b] =
      shown === 'NEXT'
        ? [
            { text: need.need > 0 ? need.need : '✓', tone: need.need > 0 ? 'need' : 'ok' },
            { text: need.pipeline, tone: need.need === 0 ? 'none' : need.pipeline >= need.need ? 'ok' : 'short' }
          ]
        : [
            { text: of('signed') || '–', tone: of('signed') ? '' : 'none' },
            { text: of('walk') || '–', tone: of('walk') ? '' : 'none' }
          ];
    return (
      <button key={position} type="button" className={`seat-row${shown === 'NEXT' && need.need > 0 ? ' need' : ''}`} aria-label={`${position}: depth and prospects`} onClick={() => onPick(position)}>
        <b>{position}</b>
        <Seats row={seats} />
        <span className={`seat-num ${a.tone}`}>{a.text}</span>
        <span className={`seat-num ${b.tone}`}>{b.text}</span>
      </button>
    );
  };

  return (
    <div>
      {!filling && (
        <div className="ui-chip-row ui-chip-row-even" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', marginBottom: '8px' }}>
          {(
            [
              ['NOW', 'This season'],
              ['NEXT', 'Next season']
            ] as const
          ).map(([id, label]) => (
            <button key={id} className="ui-chip" aria-pressed={shown === id} onClick={() => onView(id)}>
              {label}
            </button>
          ))}
        </div>
      )}
      {tiles.length > 0 && (
        <div className="seat-tiles">
          {tiles.map((t) => (
            <div key={t.label}>
              <b style={t.alert && t.value > 0 ? { color: '#B91C1C' } : undefined}>{t.value}</b>
              <span>{t.label}</span>
            </div>
          ))}
        </div>
      )}
      {shown === 'NEXT' && biggest.length > 0 && (
        <div className="seat-biggest">
          Biggest needs
          {biggest.map((n) => (
            <button key={n.position} type="button" onClick={() => onPick(n.position)}>
              {n.position}
            </button>
          ))}
        </div>
      )}
      {shown === 'NOW' && count('signed') + count('walk') > 0 && (
        <div className="seat-signed-note">
          <b>✍️ Signing Day {data.year}</b>
          <br />
          {count('signed')} of your prospects took varsity seats
          {jv > 0 && `, and ${jv} more went to the JV team (the Signing Day board counts them as joined)`}. Walk-on freshmen took {count('walk')} more {count('walk') === 1 ? 'seat' : 'seats'}.
        </div>
      )}

      <div className="seat-groups">
        {GROUPS.map((g) => (
          <div key={g.name}>
            <div className="seat-head">
              <span>{g.name}</span>
              <span>{shown === 'NEXT' ? 'NEED' : 'SIGN'}</span>
              <span>{shown === 'NEXT' ? 'PROS' : 'WALK'}</span>
            </div>
            {g.positions.map(row)}
          </div>
        ))}
      </div>

      <div className="seat-legend">
        {shown === 'NEXT' ? (
          <>
            <span>
              <i className="seat seat-back">76</i>Returning
            </span>
            <span>
              <i className="seat seat-commit">B</i>Committed
            </span>
            <span>
              <i className="seat seat-open">82</i>Leaving
            </span>
          </>
        ) : (
          <>
            <span>
              <i className="seat seat-here">76</i>Here
            </span>
            <span>
              <i className="seat seat-signed">61</i>Signed
            </span>
            <span>
              <i className="seat seat-walk">48</i>Walk-on
            </span>
          </>
        )}
        <span>
          <span className="seat-tray">
            <i className="seat seat-back" />
          </span>
          Starters
        </span>
      </div>
      {shown === 'NEXT' && <p className="seat-foot">Open seats go to walk-on freshmen on Signing Day. Ratings are today&apos;s; players grow over the off season.</p>}
    </div>
  );
};

/** On the Students list filtered to a position group: that group's seats, a tap from the sheet. */
export const SeatStrip: React.FC<{ data: SeatsData; positions: Position[]; onPick: (position: Position) => void }> = ({ data, positions, onPick }) => (
  <>
    {positions.map((position) => {
      const need = data.needs.find((n) => n.position === position)!;
      return (
        <button key={position} type="button" className="seat-strip" onClick={() => onPick(position)}>
          <span className="seat-strip-top">
            <span>
              {position} {data.seniorsLeave ? 'next season' : 'this season'} · <span style={need.need > 0 ? { color: '#B91C1C' } : undefined}>{need.need > 0 ? `need ${need.need}` : 'set'}</span>
              {need.committed > 0 && ` · ${need.committed} committed`}
            </span>
            <span className="seat-strip-go">Depth ›</span>
          </span>
          <Seats row={seatsFor(data, position, 'NEXT')} />
        </button>
      );
    })}
  </>
);

const NEXT_CLASS: Record<PlayerClass, PlayerClass> = { Freshman: 'Sophomore', Sophomore: 'Junior', Junior: 'Senior', Senior: 'Senior' };
const yr = (c: PlayerClass) => CLASS_SHORT[c].toUpperCase();

interface DepthRow extends SquadRow {
  potential?: string;
  year: string;
  keys: (number | undefined)[];
  scouted?: { speed?: number; strength?: number }; // a committed prospect: only what the coach has seen
}

/** A position opened: your depth, who is committed and leaving, and the prospects there. */
export const PositionSeatsSheet: React.FC<{
  data: SeatsData;
  position: Position;
  onClose: () => void;
  onOpenPlayer: (player: Player) => void;
  onSeeProspects: (position: Position) => void;
  onPrograms: () => void;
}> = ({ data, position, onClose, onOpenPlayer, onSeeProspects, onPrograms }) => {
  const { team, seniorsLeave } = data;
  const need = data.needs.find((n) => n.position === position)!;
  const keys = KEY_RATINGS[position];
  const group = depthGroup(team.roster, position);
  const leaving = seniorsLeave ? group.filter((p) => p.classYear === 'Senior') : [];
  const staying = group.filter((p) => !leaving.includes(p));
  const starters = DEPTH_TEMPLATE[position].starters;
  const newcomers = newcomerKinds(team, data.year, data.outcomes);

  const playerRow = (p: Player, nextClass: boolean, tone?: DepthRow['tone']): DepthRow => ({
    id: p.id,
    ovr: p.overallRating,
    name: fullName(p),
    potential: p.potential,
    year: yr(nextClass ? NEXT_CLASS[p.classYear] : p.classYear),
    keys: keys.map(([, attr]) => p.attributes[attr]),
    tags: !seniorsLeave && newcomers.has(p.id) ? <span className="sq-tag sq-tag-new">NEW</span> : undefined,
    tone,
    onOpen: () => onOpenPlayer(p)
  });
  const commits = data.prospects.filter((p) => p.projectedPosition === position && currentCommitment(p, team.id)?.teamId === team.id);
  const stayRows: DepthRow[] = [
    ...staying.map((p, i) => playerRow(p, seniorsLeave, i === starters - 1 ? 'last-starter' : i < starters ? 'starter' : undefined)),
    ...commits.map(
      (p): DepthRow => ({
        id: p.id,
        name: p.name,
        potential: p.revealedPotential === 'UNKNOWN' ? undefined : p.revealedPotential,
        year: yr(p.incomingClass),
        keys: [],
        scouted: { speed: p.scoutedSpeed ?? undefined, strength: p.scoutedStrength ?? undefined },
        tags: <span className="sq-tag sq-tag-commit">COMMIT</span>,
        tone: 'commit'
      })
    )
  ];
  const columns: SquadColumn<DepthRow>[] = [
    { head: 'POT', width: 30, cell: (r) => (r.potential ? <PotChip grade={r.potential} /> : '–') },
    { head: 'YR', width: 26, cell: (r) => <span className="sq-yr">{r.year}</span> },
    ...keys.map(
      ([label], i): SquadColumn<DepthRow> => ({
        head: label,
        width: 34,
        // A committed prospect has no ratings yet: show the speed and strength the coach has seen, named
        cell: (r) => (r.scouted ? <RatingBox value={i === 0 ? r.scouted.speed : r.scouted.strength} caption={i === 0 ? 'SPD' : 'STR'} /> : <RatingBox value={r.keys[i]} />)
      })
    )
  ];

  const prospects = data.pool
    .filter((p) => p.projectedPosition === position && inUserPipeline(p) && currentCommitment(p, team.id)?.teamId !== team.id)
    .map((p) => ({ p, interest: schoolInterest(p, team.id).find((s) => s.teamId === team.id)?.interest ?? 0 }))
    .sort((a, b) => b.interest - a.interest);

  return (
    <Sheet
      title={`${POSITION_NAMES[position]} · ${seniorsLeave ? 'next season' : 'this season'}`}
      subtitle={
        <>
          <b style={{ color: need.need > 0 ? '#B91C1C' : '#15803D' }}>{need.need > 0 ? `Need ${need.need}` : 'Set'}</b> · {need.target} spots · {need.returning} back
          {need.committed > 0 && ` · ${need.committed} committed`}
        </>
      }
      onClose={onClose}
      footer={
        <div style={{ display: 'grid', gridTemplateColumns: '1.6fr 1fr', gap: '8px' }}>
          <button className="ui-btn ui-btn-primary" onClick={() => onSeeProspects(position)}>
            See {position} prospects
          </button>
          <button className="ui-btn" onClick={onPrograms}>
            Programs
          </button>
        </div>
      }
    >
      <Seats row={seatsFor(data, position, 'NEXT')} />
      <h3 className="seat-section">Your depth {seniorsLeave ? 'next season' : 'now'}</h3>
      {stayRows.length > 0 ? <SquadTable label={`${position} depth`} rows={stayRows} columns={columns} /> : <p className="seat-foot">Nobody is coming back here.</p>}
      {leaving.length > 0 && (
        <>
          <h3 className="seat-section">
            Leaving ({leaving.length} {leaving.length === 1 ? 'senior' : 'seniors'})
          </h3>
          <SquadTable label={`${position} seniors leaving`} rows={leaving.map((p) => playerRow(p, false, 'gone'))} columns={columns} />
        </>
      )}
      <p className="sq-key">
        {keys.map(([label, , meaning]) => `${label} ${meaning}`).join(' · ')}
        {commits.length > 0 && ' · COMMIT rows show scouted speed and strength; a dash means not scouted yet'}
      </p>

      <h3 className="seat-section">
        {position} prospects ({prospects.length})
      </h3>
      {prospects.map(({ p, interest }) => (
        <button key={p.id} type="button" className="seat-prospect" onClick={() => onSeeProspects(position)}>
          <span>
            <b>{p.name}</b>
            <small>
              {[p.incomingClass !== 'Freshman' ? `${yr(p.incomingClass)} transfer` : null, p.revealedPotential !== 'UNKNOWN' ? p.revealedPotential : null].filter(Boolean).join(' · ')} ›
            </small>
          </span>
          <span className="seat-bar">
            <span className="seat-track">
              <i style={{ width: `${interest}%` }} />
            </span>
            {interestLabel(interest)} ({Math.round(interest)})
          </span>
        </button>
      ))}
      {prospects.length === 0 && <p className="seat-foot">None in your pool yet. Programs find them.</p>}
    </Sheet>
  );
};
