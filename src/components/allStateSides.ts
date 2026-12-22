import { AwardWinner, SeasonAwardsRecord } from '../sim/awardsEngine';
import { Position } from '../types/game';

export type Side = 'OFFENSE' | 'DEFENSE';

/** The kicker is listed with the specialists, including in a season saved when he was part of the offense. */
const OFFENSE: ReadonlySet<Position> = new Set<Position>(['QB', 'RB', 'WR', 'TE', 'OT', 'OG', 'C']);

export const sideWinners = (awards: SeasonAwardsRecord, side: Side): AwardWinner[] =>
  awards.allStateFirstTeam.filter((w) => OFFENSE.has(w.player.position) === (side === 'OFFENSE'));
