import React from 'react';
import type { Player, Position, Team } from '../../types/game';
import { DEPTH_TEMPLATE, depthGroup } from '../../sim/depthChart';
import { KEY_RATINGS } from '../../utils/keyRatings';
import { CLASS_SHORT, fullName, outTag, showNewTag } from '../../utils/playerFormat';
import { PotChip } from '../ui/PlayerRow';
import { formatHeight, playerBio } from '../../sim/playerBio';
import { RatingBox, SquadColumn, SquadRow, SquadTable } from '../ui/SquadTable';

interface Row extends SquadRow {
  player: Player;
  index: number;
}

/**
 * One position's depth: everyone there in order, starters on a blue bar with a line under the last, the two key
 * ratings and the arrows that move a player up or down one place.
 */
export const PositionTable: React.FC<{
  team: Team;
  position: Position;
  currentYear: number;
  currentWeek: number;
  onMove: (playerId: string, direction: -1 | 1) => void;
  onOpen: (playerId: string) => void;
}> = ({ team, position, currentYear, currentWeek, onMove, onOpen }) => {
  const group = depthGroup(team.roster, position);
  const { starters } = DEPTH_TEMPLATE[position];
  const keys = KEY_RATINGS[position];
  const rows: Row[] = group.map((p, i) => {
    const out = outTag(p);
    const bio = playerBio(p);
    return {
      id: p.id,
      player: p,
      index: i,
      ovr: p.overallRating,
      name: fullName(p),
      sub: `#${bio.num} · ${formatHeight(bio.heightIn)} · ${bio.weightLb} lb`,
      tags: (
        <>
          {out && <span className="sq-tag sq-tag-out">{out}</span>}
          {showNewTag(p, currentYear, currentWeek) && <span className="sq-tag sq-tag-new">NEW</span>}
        </>
      ),
      tone: out ? 'out' : i === starters - 1 ? 'last-starter' : i < starters ? 'starter' : undefined,
      onOpen: () => onOpen(p.id)
    };
  });
  const arrow = (r: Row, direction: -1 | 1) => (
    <button
      type="button"
      className="sq-move"
      disabled={direction < 0 ? r.index === 0 : r.index === group.length - 1}
      onClick={() => onMove(r.id, direction)}
      aria-label={`Move ${r.player.lastName} ${direction < 0 ? 'up' : 'down'}`}
    >
      {direction < 0 ? '▲' : '▼'}
    </button>
  );
  const columns: SquadColumn<Row>[] = [
    { head: 'POT', width: 30, cell: (r) => <PotChip grade={r.player.potential} /> },
    { head: 'YR', width: 24, cell: (r) => <span className="sq-yr">{CLASS_SHORT[r.player.classYear].toUpperCase()}</span> },
    ...keys.map(([label, attr]): SquadColumn<Row> => ({ head: label, width: 33, cell: (r) => <RatingBox value={r.player.attributes[attr]} /> })),
    {
      head: <span className="sr-only">Move</span>,
      width: 56,
      cell: (r) => (
        <span className="sq-moves">
          {arrow(r, -1)}
          {arrow(r, 1)}
        </span>
      )
    }
  ];
  return (
    <>
      <SquadTable label={`${position} depth chart`} rows={rows} columns={columns} />
      <p className="sq-key">{keys.map(([label, , meaning]) => `${label} ${meaning}`).join(' · ')}</p>
    </>
  );
};
