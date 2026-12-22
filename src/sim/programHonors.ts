import type { AwardEntry, SeasonEntry } from './almanac';
import { DISTRICT_PREFIX, HONOR_DEFS } from './honors';

/**
 * Phase 4, wave 1: what the trophy case and the players' awards page count, read from the saved seasons (nothing extra
 * is stored). An award counts for the school the coach had that season.
 */

export interface PlayerAward extends AwardEntry {
  y: number;
}

/** The categories of the players' awards page, in the order shown. */
export const AWARD_CATEGORIES = ['Top', 'All-State', 'Quarterback', 'Skill', 'Line', 'Defense', 'Special teams', 'Freshman'] as const;
export type AwardCategory = (typeof AWARD_CATEGORIES)[number];

const categoryOf = (award: string): AwardCategory => {
  if (award === 'ALL_STATE_1') return 'All-State';
  const id = award.startsWith(DISTRICT_PREFIX) ? award.slice(DISTRICT_PREFIX.length) : award;
  // The state's own three (Mr. Football, offense, defense) are not in HONOR_DEFS: they are top awards
  return (HONOR_DEFS.find((d) => d.id === id)?.group as AwardCategory | undefined) ?? 'Top';
};

const schoolAwards = (seasons: SeasonEntry[]): PlayerAward[] =>
  seasons.flatMap((s) => s.awards.filter((a) => a.teamId === s.schoolId).map((a) => ({ ...a, y: s.y })));

/** Every award the coach's players have won, by category, newest first. Empty categories are left out. */
export function playersAwards(seasons: SeasonEntry[]): { category: AwardCategory; awards: PlayerAward[] }[] {
  const all = schoolAwards(seasons).filter((a) => !a.coach);
  return AWARD_CATEGORIES.map((category) => ({
    category,
    awards: all.filter((a) => categoryOf(a.award) === category).sort((a, b) => b.y - a.y || a.name.localeCompare(b.name))
  })).filter((c) => c.awards.length > 0);
}

export interface CaseCounts {
  districtTitles: number[]; // the years
  coachAwards: PlayerAward[];
  playersCoached: number; // players with at least one award
}

/** The trophy case slots that `trophiesFor` does not count. */
export function caseCounts(seasons: SeasonEntry[]): CaseCounts {
  const all = schoolAwards(seasons);
  return {
    districtTitles: seasons.filter((s) => s.district.finish === 1 && s.district.w + s.district.l > 0).map((s) => s.y).sort((a, b) => a - b),
    coachAwards: all.filter((a) => a.coach).sort((a, b) => b.y - a.y),
    playersCoached: new Set(all.filter((a) => !a.coach).map((a) => a.playerId)).size
  };
}
