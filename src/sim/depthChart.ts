import { Player, Position } from '../types/game';

/**
 * Roster shape per position: three deep at every slot (a 70-man varsity like a real 6A program) plus two
 * kickers and two punters. `starters` start; the `core` players roll starter/backup talent and the rest are
 * developmental depth (third-string talent), so adding depth doesn't inflate starter quality. Shared by the
 * roster generator and the off-season so depth charts always have the same shape.
 */
export const DEPTH_TEMPLATE: Record<Position, { roster: number; starters: number; core: number }> = {
  QB: { roster: 3, starters: 1, core: 2 },
  RB: { roster: 3, starters: 1, core: 3 },
  WR: { roster: 9, starters: 3, core: 6 }, // two outside receivers and the slot
  TE: { roster: 3, starters: 1, core: 2 },
  OT: { roster: 6, starters: 2, core: 2 },
  OG: { roster: 6, starters: 2, core: 2 },
  C: { roster: 3, starters: 1, core: 1 },
  DE: { roster: 6, starters: 2, core: 2 },
  DT: { roster: 6, starters: 2, core: 2 },
  LB: { roster: 9, starters: 3, core: 3 },
  CB: { roster: 6, starters: 2, core: 3 },
  S: { roster: 6, starters: 2, core: 2 },
  K: { roster: 2, starters: 1, core: 1 },
  P: { roster: 2, starters: 1, core: 1 }
};

/** Field slots per position, left to right (one column per starter). */
export const SLOT_LABELS: Record<Position, string[]> = {
  QB: ['QB'],
  RB: ['RB'],
  WR: ['WR', 'WR', 'SLOT'],
  TE: ['TE'],
  OT: ['LT', 'RT'],
  OG: ['LG', 'RG'],
  C: ['C'],
  DE: ['LDE', 'RDE'],
  DT: ['DT', 'NT'],
  LB: ['WLB', 'MLB', 'SLB'],
  CB: ['LCB', 'RCB'],
  S: ['FS', 'SS'],
  K: ['K'],
  P: ['P']
};

/** Strings shown on the depth chart for each slot (starter, 2nd, 3rd). */
export const DEPTH_ROWS = 3;

/**
 * Depth order: within a position, `depthOrder` 0..k-1 are the starters (k = starters at the position),
 * k..2k-1 the second string, and so on. Slot column = order % k, row = floor(order / k).
 * Older saves without an order fall back to tier, then rating.
 */
export function compareDepth(a: Player, b: Player): number {
  return a.depthChartTier - b.depthChartTier || (a.depthOrder ?? 999) - (b.depthOrder ?? 999) || b.overallRating - a.overallRating;
}

/** A position's players in depth order. */
export function depthGroup(roster: Player[], position: Position): Player[] {
  return roster.filter((p) => p.position === position).sort(compareDepth);
}

/** Writes order and tier (1st / 2nd / 3rd string) from the group's sequence. */
function applyOrder(group: Player[], position: Position): void {
  const starters = DEPTH_TEMPLATE[position].starters;
  group.forEach((p, i) => {
    p.depthOrder = i;
    p.depthChartTier = Math.min(3, Math.floor(i / starters) + 1) as Player['depthChartTier'];
  });
}

/**
 * Re-applies each position's strings from its current order (keeps the coach's order). Saves from before a
 * position's starter count changed (the third receiver) get strings that match the new shape. Also what to call
 * after a player leaves mid-season: his slot is filled by the next player in that position's order.
 */
export function normalizeDepthChart(roster: Player[]): void {
  (Object.keys(DEPTH_TEMPLATE) as Position[]).forEach((pos) => applyOrder(depthGroup(roster, pos), pos));
}

/**
 * Best players at each position start; the rest fill the second and third strings by rating. This throws away the
 * coach's own order, so it is only for a new roster or a new season; mid-season joins and leaves use addToDepthChart
 * and normalizeDepthChart.
 */
export function rebuildDepthChart(roster: Player[]): void {
  (Object.keys(DEPTH_TEMPLATE) as Position[]).forEach((pos) => {
    applyOrder(
      roster.filter((p) => p.position === pos).sort((a, b) => b.overallRating - a.overallRating),
      pos
    );
  });
}

/**
 * A player joins mid-season (a transfer, a returning player): he goes in at his spot in his position's order and
 * nobody else moves. If the coach has not touched the position (it is still in rating order) he slots in by rating,
 * the way a full re-sort would put him. If the coach has set his own order, the newcomer goes in below the starters
 * (by rating among the backups), so no starter the coach chose is bumped; an open starting spot is still his.
 * The caller adds him to the roster; his own old order and string are ignored.
 */
export function addToDepthChart(roster: Player[], player: Player): void {
  const pos = player.position;
  const group = depthGroup(roster, pos).filter((p) => p !== player);
  const ratingOrder = group.every((p, i) => i === 0 || group[i - 1].overallRating >= p.overallRating);
  let i = ratingOrder ? 0 : Math.min(DEPTH_TEMPLATE[pos].starters, group.length);
  while (i < group.length && group[i].overallRating >= player.overallRating) i++;
  group.splice(i, 0, player);
  applyOrder(group, pos);
}

/** Moves a player up (-1) or down (+1) one string in his slot column, swapping with that player. */
export function moveInDepthChart(roster: Player[], playerId: string, direction: -1 | 1): boolean {
  const player = roster.find((p) => p.id === playerId);
  if (!player) return false;
  const group = depthGroup(roster, player.position);
  const i = group.indexOf(player);
  const j = i + direction * DEPTH_TEMPLATE[player.position].starters;
  if (j < 0 || j >= group.length) return false;
  [group[i], group[j]] = [group[j], group[i]];
  applyOrder(group, player.position);
  return true;
}

/** Swaps a player with the one just above (-1) or below (+1) in the position's order (the squad's arrows). */
export function nudgeInDepthChart(roster: Player[], playerId: string, direction: -1 | 1): boolean {
  const player = roster.find((p) => p.id === playerId);
  if (!player) return false;
  const group = depthGroup(roster, player.position);
  const i = group.indexOf(player);
  const j = i + direction;
  if (j < 0 || j >= group.length) return false;
  [group[i], group[j]] = [group[j], group[i]];
  applyOrder(group, player.position);
  return true;
}

/** Each position's starters' average overall, unrounded, for the whole team and each unit (ranks compare these). */
export function starterAverages(roster: Player[]): Record<'team' | 'offense' | 'defense' | 'special', number> {
  const starters = roster.filter((p) => p.depthChartTier === 1);
  const mean = (list: Player[]) => (list.length ? list.reduce((s, p) => s + p.overallRating, 0) / list.length : 0);
  return {
    team: mean(starters),
    offense: mean(starters.filter((p) => OFFENSE_POSITIONS.includes(p.position))),
    defense: mean(starters.filter((p) => DEFENSE_POSITIONS.includes(p.position))),
    special: mean(starters.filter((p) => SPECIAL_TEAMS_POSITIONS.includes(p.position)))
  };
}

/** Puts a player in the starting lineup in place of the weakest starter at his position. */
export function promoteToStarter(roster: Player[], playerId: string): void {
  const player = roster.find((p) => p.id === playerId);
  if (!player || player.depthChartTier === 1) return;
  const group = depthGroup(roster, player.position);
  const starters = group.slice(0, DEPTH_TEMPLATE[player.position].starters);
  const weakest = starters.reduce((w, p) => (p.overallRating < w.overallRating ? p : w), starters[0]);
  const i = group.indexOf(player);
  const j = weakest ? group.indexOf(weakest) : 0;
  [group[i], group[j]] = [group[j], group[i]];
  applyOrder(group, player.position);
}

/** Moves a player to the top of a string (1st, 2nd or 3rd), shifting the others down. */
export function setDepthTier(roster: Player[], playerId: string, tier: Player['depthChartTier']): void {
  const player = roster.find((p) => p.id === playerId);
  if (!player) return;
  const group = depthGroup(roster, player.position).filter((p) => p !== player);
  group.splice(Math.min(group.length, (tier - 1) * DEPTH_TEMPLATE[player.position].starters), 0, player);
  applyOrder(group, player.position);
}

export const OFFENSE_POSITIONS: Position[] = ['QB', 'RB', 'WR', 'TE', 'OT', 'OG', 'C'];
export const DEFENSE_POSITIONS: Position[] = ['DE', 'DT', 'LB', 'CB', 'S'];
export const SPECIAL_TEAMS_POSITIONS: Position[] = ['K', 'P'];

/** The depth chart's ratings: the average overall of every starter, and of the offensive, defensive and special teams starters. */
export function starterRatings(roster: Player[]): Record<'team' | 'offense' | 'defense' | 'special', { rating: number; starters: number }> {
  const starters = roster.filter((p) => p.depthChartTier === 1);
  const rate = (players: Player[]) => ({
    rating: players.length ? Math.round(players.reduce((s, p) => s + p.overallRating, 0) / players.length) : 0,
    starters: players.length
  });
  return {
    team: rate(starters),
    offense: rate(starters.filter((p) => OFFENSE_POSITIONS.includes(p.position))),
    defense: rate(starters.filter((p) => DEFENSE_POSITIONS.includes(p.position))),
    special: rate(starters.filter((p) => SPECIAL_TEAMS_POSITIONS.includes(p.position)))
  };
}
