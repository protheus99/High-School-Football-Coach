import React, { useState } from 'react';
import {
  DEVELOPMENT_GROUPS,
  DevelopmentRow,
  DevelopmentSide,
  SIDE_POSITIONS,
  byGain,
  gainOf,
  growthOf,
  isBreakout,
  mostImproved
} from '../sim/developmentReport';
import { CLASS_SHORT } from '../utils/playerFormat';
import { PotChip } from './ui/PlayerRow';
import { SquadColumn, SquadRow, SquadTable } from './ui/SquadTable';

/**
 * The development rows, one line a player: the end-of-year report splits practice from new-year growth and marks the
 * breakouts and the most improved; "this season so far" (Team › Practice) shows the practice gain alone.
 */

interface Line extends SquadRow {
  row: DevelopmentRow;
}

export const DevelopmentList: React.FC<{ rows: DevelopmentRow[]; final: boolean; onOpen: (playerId: string) => void }> = ({ rows, final, onOpen }) => {
  const [sort, setSort] = useState<'GAIN' | 'POSITION'>('GAIN');
  const [unchanged, setUnchanged] = useState(false);
  const star = final ? mostImproved(rows)?.id : undefined;

  const line = (r: DevelopmentRow): Line => ({
    id: r.id,
    row: r,
    ovr: r.after,
    name: r.name,
    tags: (
      <>
        {r.id === star && (
          <span className="dev-mark dev-star" role="img" aria-label="Most improved">
            ★
          </span>
        )}
        {final && isBreakout(r) && (
          <span className="dev-mark dev-bolt" role="img" aria-label="Breakout">
            ⚡
          </span>
        )}
      </>
    ),
    tone: r.id === star ? 'commit' : undefined,
    onOpen: () => onOpen(r.id)
  });

  const columns = (showPos: boolean): SquadColumn<Line>[] => [
    ...(showPos ? [{ head: 'POS', width: 30, cell: (l: Line) => <span className="sq-yr">{DEVELOPMENT_GROUPS.find((g) => g.positions.includes(l.row.pos))!.short}</span> }] : []),
    { head: 'POT', width: 30, cell: (l) => <PotChip grade={l.row.potential} /> },
    { head: 'YR', width: 22, cell: (l) => <span className="sq-yr">{CLASS_SHORT[l.row.classYear].toUpperCase()}</span> },
    ...(final
      ? [
          { head: 'PR', width: 25, cell: (l: Line) => <b className="dev-practice">+{l.row.practice}</b> },
          { head: 'GR', width: 31, cell: (l: Line) => <b className="dev-growth">+{growthOf(l.row)}</b> }
        ]
      : []),
    { head: 'GAIN', width: 38, cell: (l) => <b className={`dev-gain${gainOf(l.row) > 0 ? '' : ' zero'}`}>{gainOf(l.row) > 0 ? `+${gainOf(l.row)}` : '0'}</b> }
  ];

  const sorted = [...rows].sort(byGain);
  const gained = sorted.filter((r) => gainOf(r) > 0);
  const flat = sorted.length - gained.length;

  return (
    <div>
      <div className="dev-bar">
        <div className="dev-legend">
          {final ? (
            <>
              <span>
                <span className="dev-mark dev-star">★</span> Most improved
              </span>
              <span>
                <span className="dev-mark dev-bolt">⚡</span> Breakout
              </span>
            </>
          ) : (
            <span>Start of season → now</span>
          )}
        </div>
        <div className="ui-chips" role="group" aria-label="Sort">
          <button className="ui-chip" aria-pressed={sort === 'GAIN'} onClick={() => setSort('GAIN')}>
            By gain
          </button>
          <button className="ui-chip" aria-pressed={sort === 'POSITION'} onClick={() => setSort('POSITION')}>
            By position
          </button>
        </div>
      </div>

      {sort === 'GAIN' ? (
        <div className="squad-card">
          {(unchanged || gained.length > 0) && <SquadTable label="Players by gain" rows={(unchanged ? sorted : gained).map(line)} columns={columns(true)} />}
          {flat > 0 && (
            <button type="button" className="dev-fold" onClick={() => setUnchanged(!unchanged)}>
              {unchanged ? 'Hide players with no change' : `${flat} more with no change ›`}
            </button>
          )}
        </div>
      ) : (
        DEVELOPMENT_GROUPS.map((g) => {
          const list = sorted.filter((r) => g.positions.includes(r.pos));
          if (list.length === 0) return null;
          const average = list.reduce((n, r) => n + gainOf(r), 0) / list.length;
          return (
            <div className="squad-card" key={g.label} style={{ marginBottom: '8px' }}>
              <div className="squad-card-head">
                {g.label} <small>average gain +{average.toFixed(1)}</small>
              </div>
              <SquadTable label={`${g.label} development`} rows={list.map(line)} columns={columns(false)} />
            </div>
          );
        })
      )}
      <p className="sq-key">{final ? 'OVR rating now · PR practice gain · GR new-year growth' : 'OVR rating now · GAIN from practice'}</p>
    </div>
  );
};

/** The four averages of the returning players, before and after; tapping one filters the list to that side. */
export const DevelopmentTiles: React.FC<{ rows: DevelopmentRow[]; side: DevelopmentSide; onSide: (side: DevelopmentSide) => void }> = ({ rows, side, onSide }) => (
  <div className="squad-tiles">
    {(Object.keys(SIDE_POSITIONS) as DevelopmentSide[]).map((key) => {
      const list = rows.filter((r) => SIDE_POSITIONS[key].includes(r.pos));
      const mean = (f: (r: DevelopmentRow) => number) => (list.length ? Math.round(list.reduce((n, r) => n + f(r), 0) / list.length) : 0);
      const now = mean((r) => r.after);
      const was = mean((r) => r.start);
      return (
        <button key={key} type="button" aria-pressed={side === key} onClick={() => onSide(key)}>
          <span>{key}</span>
          <b>{now}</b>
          <small>
            +{now - was} from {was}
          </small>
        </button>
      );
    })}
  </div>
);
