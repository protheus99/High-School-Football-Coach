import type { AllStateContender, SeasonAwardsRecord } from '../sim/awardsEngine';
import type { SeasonEntry } from '../sim/almanac';
import { playerBio } from '../sim/playerBio';
import { Position } from '../types/game';

export type Side = 'OFFENSE' | 'DEFENSE';

/** One player of the All-State team, as the field needs him. */
export interface AllStatePick {
  id: string;
  pos: Position;
  name: string;
  teamId: string;
  teamName: string;
  num?: number; // unknown for a player who left before numbers were kept with the award
  line: string;
}

export interface AllStateSheet {
  picks: AllStatePick[];
  top?: Partial<Record<Position, AllStateContender[]>>; // missing in a season decided before it was kept
}

/** The kicker is listed with the specialists, including in a season saved when he was part of the offense. */
const OFFENSE: ReadonlySet<Position> = new Set<Position>(['QB', 'RB', 'WR', 'TE', 'OT', 'OG', 'C']);

export const sidePicks = (picks: AllStatePick[], side: Side): AllStatePick[] => picks.filter((p) => OFFENSE.has(p.pos) === (side === 'OFFENSE'));

export const sheetFromAwards = (awards: SeasonAwardsRecord): AllStateSheet => ({
  picks: awards.allStateFirstTeam.map((w) => ({
    id: w.player.id,
    pos: w.player.position,
    name: `${w.player.firstName} ${w.player.lastName}`,
    teamId: w.teamId,
    teamName: w.teamName,
    num: playerBio(w.player).num,
    line: w.statHeadline
  })),
  top: awards.allStateTop
});

/** A past season's All-State or All-American team from the almanac; `numberOf` finds a number for a player the saved top five does not hold. */
export const sheetFromSeason = (season: SeasonEntry, numberOf: (id: string) => number | undefined, award: 'ALL_STATE_1' | 'ALL_AMERICAN' = 'ALL_STATE_1'): AllStateSheet => {
  const top = award === 'ALL_STATE_1' ? season.allStateTop : season.allAmericanTop;
  const saved = new Map(Object.values(top ?? {}).flatMap((rows) => rows.map((r) => [r.playerId, r.num] as const)));
  return {
    picks: season.awards
      .filter((a) => a.award === award)
      .map((a) => ({ id: a.playerId, pos: a.pos, name: a.name, teamId: a.teamId, teamName: a.teamName, num: saved.get(a.playerId) ?? numberOf(a.playerId), line: a.line ?? '' })),
    top
  };
};
