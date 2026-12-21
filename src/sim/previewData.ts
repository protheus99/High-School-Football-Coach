// ---------------------------------------------------------------------------
// The match preview (#9, #65): both teams side by side before the strategy room. Everything here is read from the
// teams as they stand today, using the same game-day lineup the simulation plays (a starter who is out is replaced by
// the next man up), so what the preview shows is who will take the field. Pure: no store, no screen.
// ---------------------------------------------------------------------------

import type { Player, Team } from '../types/game';
import { DEFENSE_POSITIONS, OFFENSE_POSITIONS } from './depthChart';
import { EMPTY_SLOT_RATING, gameDayLineup } from './macroSim';
import { CLASS_SHORT, playerTrouble } from '../utils/playerFormat';

export type OutReason = 'INJURY' | 'SEASON' | 'GRADES' | 'SUSPENDED';

/** The preview's slim view of a player: just what a line of the screen shows. */
export interface PreviewPlayer {
  id: string;
  position: string;
  name: string; // "T. Marlow"
  lastName: string; // "Marlow"
  overall: number; // shown as OVR
  classShort: string; // "Sr"
}

export interface UnitRatings {
  overall: number;
  offense: number;
  defense: number;
}

export type WatchSlot = 'QB' | 'RUSH' | 'REC' | 'DEF';
export interface WatchRow {
  slot: WatchSlot;
  us: PreviewPlayer | null;
  them: PreviewPlayer | null;
}

export interface OutRow {
  player: PreviewPlayer;
  reason: OutReason;
  /** The pill: "Injury · 2", "Season", "Grades", "Suspended" */
  pill: string;
  replacement: PreviewPlayer | null;
}

export function toPreviewPlayer(p: Player): PreviewPlayer {
  return {
    id: p.id,
    position: p.position,
    name: `${p.firstName.charAt(0)}. ${p.lastName}`,
    lastName: p.lastName,
    overall: p.overallRating,
    classShort: CLASS_SHORT[p.classYear]
  };
}

/** Which groups the "starters to watch" rows look in, best player first. */
const WATCH_SLOTS: { slot: WatchSlot; positions: Player['position'][] }[] = [
  { slot: 'QB', positions: ['QB'] },
  { slot: 'RUSH', positions: ['RB'] },
  { slot: 'REC', positions: ['WR', 'TE'] },
  { slot: 'DEF', positions: DEFENSE_POSITIONS }
];

/** Each starter's slot on game day: the starter, and whoever plays in his place (nobody: a walk-on). */
function lineupPairs(team: Team): { starter: Player; playing: Player | undefined }[] {
  const starters = team.roster.filter((p) => p.depthChartTier === 1);
  const lineup = gameDayLineup(team);
  return starters.map((starter, i) => ({ starter, playing: lineup[i] }));
}

/** The team's ratings as it will play: the lineup's average, replacements in, an empty slot counted as a walk-on. */
export function unitRatings(team: Team): UnitRatings {
  const pairs = lineupPairs(team);
  const average = (list: typeof pairs) => (list.length ? Math.round(list.reduce((sum, pair) => sum + (pair.playing?.overallRating ?? EMPTY_SLOT_RATING), 0) / list.length) : 0);
  return {
    overall: average(pairs),
    offense: average(pairs.filter((pair) => OFFENSE_POSITIONS.includes(pair.starter.position))),
    defense: average(pairs.filter((pair) => DEFENSE_POSITIONS.includes(pair.starter.position)))
  };
}

/**
 * The best player in each of four groups who will take the field (QB, rusher, receiver, defender). A player who is out
 * is never here; his replacement is, if he is the best of the group.
 */
export function watchList(team: Team): Record<WatchSlot, PreviewPlayer | null> {
  const playing = lineupPairs(team).flatMap((pair) => (pair.playing ? [pair.playing] : []));
  const found = {} as Record<WatchSlot, PreviewPlayer | null>;
  for (const { slot, positions } of WATCH_SLOTS) {
    const best = playing.filter((p) => positions.includes(p.position)).sort((a, b) => b.overallRating - a.overallRating)[0];
    found[slot] = best ? toPreviewPlayer(best) : null;
  }
  return found;
}

/** The two teams' watch lists as rows, one per group (a group neither team has anyone for is left out). */
export function watchRows(us: Team, them: Team): WatchRow[] {
  const ours = watchList(us);
  const theirs = watchList(them);
  return WATCH_SLOTS.map(({ slot }) => ({ slot, us: ours[slot], them: theirs[slot] })).filter((row) => row.us || row.them);
}

/** Why a starter can't play (and the pill that says so), or null when he can. */
export function outReason(p: Player): { reason: OutReason; pill: string } | null {
  const trouble = playerTrouble(p);
  if (!trouble || trouble.tone !== 'out') return null;
  switch (trouble.kind) {
    case 'INELIGIBLE':
      return { reason: 'GRADES', pill: 'Grades' };
    case 'SUSPENDED':
      return { reason: 'SUSPENDED', pill: 'Suspended' };
    case 'SEASON_ENDING':
      return { reason: 'SEASON', pill: 'Season' };
    default:
      return { reason: 'INJURY', pill: `Injury · ${p.condition.injuryWeeksRemaining}` };
  }
}

/** First-string players who can't play this week, best first, each with the player who takes his place. */
export function playersOut(team: Team): OutRow[] {
  return lineupPairs(team)
    .flatMap(({ starter, playing }) => {
      const why = outReason(starter);
      if (!why) return [];
      return [{ player: toPreviewPlayer(starter), ...why, replacement: playing && playing.id !== starter.id ? toPreviewPlayer(playing) : null }];
    })
    .sort((a, b) => b.player.overall - a.player.overall);
}
