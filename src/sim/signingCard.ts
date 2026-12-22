import type { CollegeTier, FeederOutcome, Player, PotentialGrade, ProspectSource, Team } from '../types/game';
import { tierRank } from './collegeRecruitingEngine';

// ---------------------------------------------------------------------------
// Helpers for the signing-day class card (both signing days): school colors, short college names, level
// labels and the college class's rows and tiles. Pure functions, no game state.
// ---------------------------------------------------------------------------

/** The most rows the card shows before "+N more". */
export const CARD_ROWS = 8;

const NAME_CUTS = ['University', 'State', 'College', 'Tech', 'Academy', 'Institute', 'A&M', 'School of Mines'];

/**
 * "Chattahoochee University Redbones" -> "Chattahoochee University": the name is cut after the first of University,
 * State, College, Tech, Academy, Institute, A&M or School of Mines. A name with none of them is kept whole.
 */
export function shortCollegeName(name: string): string {
  let cut = -1;
  for (const word of NAME_CUTS) {
    const at = name.search(new RegExp(`(^|\\s)${word}(\\s|$)`));
    if (at < 0) continue;
    const end = at + (name[at] === ' ' ? 1 : 0) + word.length;
    if (cut < 0 || end < cut) cut = end;
  }
  return cut < 0 ? name : name.slice(0, cut);
}

/** The short label for a college level on a row. */
export const TIER_SHORT: Record<CollegeTier, string> = {
  POWER_4: 'P4',
  GROUP_OF_5: 'G5',
  FCS: 'FCS',
  DIVISION_2: 'D2',
  DIVISION_3: 'D3',
  PWO: 'PWO'
};

/** The level's chip color on the class card. */
export const TIER_CHIP: Record<CollegeTier, string> = {
  POWER_4: '#1D4ED8',
  GROUP_OF_5: '#4338CA',
  FCS: '#7C3AED',
  DIVISION_2: '#0F766E',
  DIVISION_3: '#047857',
  PWO: '#64748B'
};

const NEUTRAL = { main: '#1E293B', accent: '#CBD5E1' };

/** True for "#rgb" or "#rrggbb". */
const isHex = (c: string | undefined): c is string => !!c && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(c);

function rgb(hex: string): [number, number, number] {
  const h = hex.slice(1);
  const full = h.length === 3 ? [...h].map((x) => x + x).join('') : h;
  return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)];
}

/** Perceived brightness 0-255. */
export function brightness(hex: string): number {
  const [r, g, b] = rgb(hex);
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

export interface CardColors {
  main: string;
  accent: string;
  /** Text on the main color: white, or dark when the main color is light. */
  text: string;
}

/**
 * The card's colors from the school's main and secondary colors. Text turns dark when the main color is light.
 * Schools whose colors are not on file (colorsConfirmed === false) or that have no usable color get the neutral
 * slate and white pair.
 */
export function cardColors(team: Pick<Team, 'primaryColor' | 'secondaryColor' | 'colorsConfirmed'>): CardColors {
  if (team.colorsConfirmed === false || !isHex(team.primaryColor)) return { main: NEUTRAL.main, accent: NEUTRAL.accent, text: '#FFFFFF' };
  const accent = isHex(team.secondaryColor) ? team.secondaryColor : NEUTRAL.accent;
  const light = brightness(team.primaryColor) > 150;
  // An accent too close to the main color would vanish: use white or near-black instead
  const clash = Math.abs(brightness(accent) - brightness(team.primaryColor)) < 40;
  return { main: team.primaryColor, accent: clash ? (light ? '#0F172A' : '#FFFFFF') : accent, text: light ? '#0F172A' : '#FFFFFF' };
}

/** A senior's signing, as the class card needs it. */
export interface SigneeRow {
  player: Player;
  collegeName: string;
  tier: CollegeTier;
}

/** The signees of a class (seniors with a signed letter), the best level first, then rating. */
export function signeeRows(seniors: Player[]): SigneeRow[] {
  return seniors
    .filter((p) => p.recruiting.isNationalLetterOfIntentSigned && p.recruiting.signedTier)
    .map((player) => ({ player, collegeName: player.recruiting.committedCollege ?? '', tier: player.recruiting.signedTier! }))
    .sort((a, b) => tierRank(b.tier) - tierRank(a.tier) || b.player.overallRating - a.player.overallRating);
}

export interface CollegeClassTiles {
  signed: number;
  divisionOne: number;
  power4: number;
}

export function collegeClassTiles(rows: SigneeRow[]): CollegeClassTiles {
  return {
    signed: rows.length,
    divisionOne: rows.filter((r) => r.tier === 'POWER_4' || r.tier === 'GROUP_OF_5').length,
    power4: rows.filter((r) => r.tier === 'POWER_4').length
  };
}

/** The best signing: the highest level, then the highest rating (rows come sorted that way). */
export const bestSigning = (rows: SigneeRow[]): SigneeRow | undefined => rows[0];

/** Where one newcomer came from (the small line). */
export const SOURCE_LABEL: Record<ProspectSource, string> = {
  FEEDER_MIDDLE_SCHOOL: 'Middle school',
  SEVEN_ON_SEVEN: '7-on-7 athlete',
  MOVE_IN: 'Move-in',
  STAR_RECRUIT: 'Out-of-area star',
  OUT_OF_DISTRICT: 'Zoned elsewhere',
  TRYOUT: 'Walk-on',
  MULTI_SPORT: 'Multi-sport athlete'
};

/** Potential as a letter A to D (A+ shows as A); A is amber, the lower grades fade. */
export const POT_LETTER = (g: PotentialGrade) => g[0];
export const POT_COLOR: Record<string, string> = { A: '#F59E0B', B: '#64748B', C: '#94A3B8', D: '#B6C0CD' };

export interface Newcomer {
  outcome: FeederOutcome;
  player?: Player;
  ovr: number;
}

/** The newcomers of a signing day, the best rating first. */
export function newcomersOf(results: FeederOutcome[], roster: Player[]): Newcomer[] {
  return results
    .filter((r) => r.outcome === 'JOINED' || r.outcome === 'JV_TEAM')
    .map((outcome) => {
      const player = roster.find((p) => p.id === outcome.playerId);
      return { outcome, player, ovr: player?.overallRating ?? outcome.overall ?? 0 };
    })
    .sort((a, b) => b.ovr - a.ovr);
}

