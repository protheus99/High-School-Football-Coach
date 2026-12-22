import type { CollegeTier, Player, PotentialGrade, Position } from '../types/game';
import { COLLEGES, COLLEGES_BY_ID, COLLEGES_BY_NAME } from '../data/colleges';
import { shortCollegeName } from './signingCard';

// ---------------------------------------------------------------------------
// Former players (Phase 6, #23). Nothing is played: a signee gets a small saved record at the banquet and then one
// yearly roll at each banquet gives him a role, a short line, a college record and at most one event. The result is
// saved as one short line a year, so it never changes.
//
// The roll has its own seeded random numbers (player id + year). It never touches Math.random or any game state, so
// the league's results are the same with the roll on or off, and nothing here changes prestige, Coach Points or
// ratings. Results are not assumed to be good: a third of the seasons are spent without playing, starters are about
// 1 in 5, honors are rare and a draft pick is only for the truly great.
// ---------------------------------------------------------------------------

/** What a player did in one college season. */
export const ROLE = { REDSHIRT: 0, DID_NOT_PLAY: 1, RESERVE: 2, ROTATION: 3, STARTER: 4, STAR: 5, INJURED: 6, STOPPED: 7 } as const;
export type AlumRole = (typeof ROLE)[keyof typeof ROLE];

/** An event of the year (at most one). */
export const EVENT = { TRANSFER: 1, CAPTAIN: 2, ACADEMIC: 3, COMEBACK: 4, WON_JOB: 5 } as const;

/** Honors: 1 All-Conference, 2 All-American, 3 Freshman All-Conference. */
export const HONOR = { ALL_CONFERENCE: 1, ALL_AMERICAN: 2, FRESHMAN: 3 } as const;

/** One line a year, written once. */
export interface AlumSeason {
  y: number;
  r: AlumRole;
  c: string; // college id this season
  g: number; // games played
  ln: [number, number, number]; // position stats (see lineText)
  w: number;
  l: number;
  h?: 1 | 2 | 3;
  e?: 1 | 2 | 3 | 4 | 5;
  pro?: 1; // a pro season (drafted players only)
}

export type AlumStatus = 'C' | 'P' | 'D'; // in college, pro, finished

export interface Alum {
  id: string; // the player's id: his high school career is in the almanac under it
  f: string;
  l: string;
  pos: Position;
  cy: number; // class year (the year he signed)
  sid: string; // his high school's team id
  sn: string; // and its name at the time (a coach who changes job keeps these players)
  ovr: number; // rating at graduation
  pot: PotentialGrade;
  st: number; // stars at graduation
  cid: string; // college signed with
  cn: string;
  tier: CollegeTier;
  stat: AlumStatus;
  fol?: 1; // followed by the coach (up to 5)
  seasons: AlumSeason[];
  dr?: { y: number; rd: number }; // drafted: round 1-7, or 0 for signed as a free agent
}

/** The most alumni kept. Beyond it the oldest finished ones that are not followed or honored go first. */
export const ALUMNI_CAP = 400;
/** Followed alumni: at most this many. */
export const FOLLOW_MAX = 5;
/** Pro seasons written for a drafted player. */
export const PRO_YEARS = 3;

// --- Seeded numbers ------------------------------------------------------------------------------------------

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** A small seeded generator: the same text always gives the same numbers. */
export function seeded(text: string): () => number {
  let a = hash(text) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A bell-shaped number around 0 (sum of three, about sd 0.5 per unit; scaled to sd 1). */
function bell(rand: () => number): number {
  return (rand() + rand() + rand() - 1.5) * 2;
}

const between = (rand: () => number, lo: number, hi: number) => Math.round(lo + rand() * (hi - lo));
const clampN = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

// --- The bars -----------------------------------------------------------------------------------------------

/** A signee's usual rating at each level (measured on signing classes), so a rating is judged against his own level. */
const TIER_MEAN: Record<CollegeTier, [mean: number, sd: number]> = {
  POWER_4: [97, 4],
  GROUP_OF_5: [81, 7],
  FCS: [73, 8],
  DIVISION_2: [64, 3.5],
  DIVISION_3: [58.5, 3],
  PWO: [69, 6]
};

/** Rating growth (in levels of his class) per college year by potential. It only raises the average. */
const GROWTH: Record<PotentialGrade, number> = { 'A+': 0.2, A: 0.15, B: 0.1, C: 0.06, D: 0.03 };

/** Draft chance for a player, by his stars at graduation: only the truly great. */
export const DRAFT_CHANCE: Record<number, number> = { 5: 0.25, 4: 0.06, 3: 0.01 };
const draftChance = (stars: number) => DRAFT_CHANCE[stars] ?? 0;

/** Role cut-offs on the season's score (calibrated by the Monte Carlo test). */
const CUT = { didNotPlay: 0.0, reserve: 0.65, rotation: 1.4, starter: 2.5 };

// --- Making an alum -----------------------------------------------------------------------------------------

export interface SchoolRef {
  id: string;
  name: string;
}

/** The record for a senior who signed at the banquet (null when he did not sign). */
export function alumFromSenior(p: Player, school: SchoolRef, year: number): Alum | null {
  const r = p.recruiting;
  if (!r.isNationalLetterOfIntentSigned || !r.signedTier) return null;
  const college = (r.committedCollegeId && COLLEGES_BY_ID.get(r.committedCollegeId)) || (r.committedCollege ? COLLEGES_BY_NAME.get(r.committedCollege) : undefined);
  return {
    id: p.id,
    f: p.firstName,
    l: p.lastName,
    pos: p.position,
    cy: year,
    sid: school.id,
    sn: school.name,
    ovr: p.overallRating,
    pot: p.potential,
    st: r.starRating,
    cid: college?.id ?? r.committedCollegeId ?? '',
    cn: college?.name ?? r.committedCollege ?? 'a college',
    tier: r.signedTier,
    stat: 'C',
    seasons: []
  };
}

/**
 * Adds this class's signees. Safe to call again: an id already on the list is kept as it is. The caller passes the
 * seniors as they are at the banquet (a coach who takes a new job right after still keeps these players).
 */
export function recordSignees(alumni: Alum[], seniors: Player[], school: SchoolRef, year: number): Alum[] {
  const have = new Set(alumni.map((a) => a.id));
  const added = seniors.map((p) => (have.has(p.id) ? null : alumFromSenior(p, school, year))).filter((a): a is Alum => !!a);
  return added.length ? trimAlumni([...alumni, ...added]) : alumni;
}

/** Keeps the list at the cap: the oldest finished alumni who are not followed, drafted or honored go first. */
export function trimAlumni(alumni: Alum[], cap = ALUMNI_CAP): Alum[] {
  if (alumni.length <= cap) return alumni;
  const keep = (a: Alum) => a.stat !== 'D' || !!a.fol || !!a.dr || a.seasons.some((s) => s.h);
  const drop = new Set<string>();
  const order = [...alumni].sort((a, b) => a.cy - b.cy);
  for (const a of order) {
    if (alumni.length - drop.size <= cap) break;
    if (!keep(a)) drop.add(a.id);
  }
  // Still over: the oldest of the rest (never a followed alum)
  for (const a of order) {
    if (alumni.length - drop.size <= cap) break;
    if (!a.fol && !drop.has(a.id)) drop.add(a.id);
  }
  return alumni.filter((a) => !drop.has(a.id));
}

/** Follows or unfollows an alum (at most five followed; the oldest follow drops off when a sixth is added). */
export function toggleFollow(alumni: Alum[], id: string): Alum[] {
  const target = alumni.find((a) => a.id === id);
  if (!target) return alumni;
  if (target.fol) return alumni.map((a) => (a.id === id ? { ...a, fol: undefined } : a));
  const followed = alumni.filter((a) => a.fol);
  const release = followed.length >= FOLLOW_MAX ? followed.sort((a, b) => a.cy - b.cy)[0].id : null;
  return alumni.map((a) => (a.id === id ? { ...a, fol: 1 as const } : a.id === release ? { ...a, fol: undefined } : a));
}

// --- The yearly roll ----------------------------------------------------------------------------------------

const playedSeasons = (a: Alum) => a.seasons.filter((s) => s.r !== ROLE.REDSHIRT && !s.pro).length;
const collegeSeasons = (a: Alum) => a.seasons.filter((s) => !s.pro);

/** Whether this alum is drafted-bound: a hidden, fixed fact decided from his id and his stars. */
export const isDraftBound = (a: Pick<Alum, 'id' | 'st'>): boolean => seeded(`${a.id}|draft`)() < draftChance(a.st);

function collegeOfAlum(a: Alum, id: string) {
  return COLLEGES_BY_ID.get(id) ?? COLLEGES_BY_ID.get(a.cid);
}

/** The college's record that year: the same for every alum at that college. */
export function collegeRecord(collegeId: string, year: number, games = 12): { w: number; l: number } {
  const prestige = COLLEGES_BY_ID.get(collegeId)?.prestige ?? 50;
  const rand = seeded(`${collegeId}|${year}|record`);
  const p = clampN(0.2 + (prestige / 100) * 0.55, 0.15, 0.85);
  let w = 0;
  for (let i = 0; i < games; i++) if (rand() < p) w++;
  return { w, l: games - w };
}

/** A college a transfer may move to: one level lower when there is one in his home state, else the same level. */
function transferTarget(a: Alum, fromId: string, rand: () => number): string {
  const from = COLLEGES_BY_ID.get(fromId);
  const order: CollegeTier[] = ['POWER_4', 'GROUP_OF_5', 'FCS', 'DIVISION_2', 'DIVISION_3'];
  const at = Math.max(0, order.indexOf(from?.tier ?? a.tier));
  const pool = COLLEGES.filter((c) => c.id !== fromId && c.tier === order[Math.min(order.length - 1, at + 1)] && c.state === from?.state);
  const fallback = COLLEGES.filter((c) => c.id !== fromId && c.tier === order[Math.min(order.length - 1, at + 1)]);
  const list = pool.length ? pool : fallback;
  return list.length ? list[Math.floor(rand() * list.length)].id : fromId;
}

/** The line of numbers for a season: position stats scaled by his role. */
function statLine(pos: Position, role: AlumRole, games: number, rand: () => number): [number, number, number] {
  const scale = { [ROLE.REDSHIRT]: 0, [ROLE.DID_NOT_PLAY]: 0, [ROLE.RESERVE]: 0.15, [ROLE.ROTATION]: 0.45, [ROLE.STARTER]: 0.85, [ROLE.STAR]: 1.15, [ROLE.INJURED]: 0.1, [ROLE.STOPPED]: 0 }[role];
  const f = scale * (0.8 + rand() * 0.4);
  const n = (base: number) => Math.round(base * f);
  switch (pos) {
    case 'QB': {
      const yds = n(3000);
      return [yds, Math.round(yds / 150 + rand() * 3), Math.round(yds / 280 + rand() * 2)];
    }
    case 'RB': {
      const yds = n(1100);
      return [yds, Math.round(yds / 110 + rand() * 2), 0];
    }
    case 'WR':
    case 'TE': {
      const rec = n(options(pos));
      return [rec, Math.round(rec * (pos === 'WR' ? 13 : 10.5)), Math.round(rec / 9 + rand() * 1.5)];
    }
    case 'OT':
    case 'OG':
    case 'C':
      return [role >= ROLE.ROTATION ? Math.min(games, Math.round(games * (role >= ROLE.STARTER ? 1 : 0.5))) : 0, 0, 0];
    case 'K':
      return [n(18), Math.round(n(18) * 1.25), 0];
    case 'P':
      return [n(55), clampN(Math.round(38 + rand() * 6), 36, 46), 0];
    default: {
      // DE, DT, LB, CB, S
      const tackles = n(pos === 'LB' ? 95 : pos === 'S' ? 75 : pos === 'CB' ? 50 : 55);
      const sacks = pos === 'DE' || pos === 'LB' ? Math.round(tackles / 14 + rand() * 1.5) : pos === 'DT' ? Math.round(tackles / 25) : 0;
      const picks = pos === 'CB' || pos === 'S' ? Math.round(tackles / 22 + rand() * 1.2) : 0;
      return [tackles, sacks, picks];
    }
  }
}
const options = (pos: Position) => (pos === 'WR' ? 55 : 38);

/** The result line shown on a row, short enough for one cropped line. */
export function seasonLine(pos: Position, s: Pick<AlumSeason, 'r' | 'g' | 'ln' | 'pro'>): string {
  const [a, b, c] = s.ln;
  if (s.pro) {
    return s.r === ROLE.STARTER || s.r === ROLE.STAR ? 'Starting in the pros' : s.r === ROLE.INJURED ? 'Hurt, missed the season' : 'Practice squad';
  }
  switch (s.r) {
    case ROLE.REDSHIRT:
      return 'Redshirt year';
    case ROLE.DID_NOT_PLAY:
      return 'Did not play';
    case ROLE.INJURED:
      return 'Injured, missed the season';
    case ROLE.STOPPED:
      return 'Stopped playing football';
    default:
      break;
  }
  switch (pos) {
    case 'QB':
      return `${a.toLocaleString('en-US')} yds, ${b} TD`;
    case 'RB':
      return `${a.toLocaleString('en-US')} rush yds, ${b} TD`;
    case 'WR':
    case 'TE':
      return `${b.toLocaleString('en-US')} rec yds, ${c} TD`;
    case 'OT':
    case 'OG':
    case 'C':
      return a > 0 ? `${a} starts` : `${s.g} games`;
    case 'K':
      return `${a} of ${b} field goals`;
    case 'P':
      return `${a} punts, ${b} avg`;
    default:
      return c > 0 ? `${a} tackles, ${c} INT` : b > 0 ? `${a} tackles, ${b} sacks` : `${a} tackles`;
  }
}

/** The short label for a role (one fixed-width tag on a row). */
export function roleLabel(a: Alum, s: AlumSeason | undefined): string {
  if (a.dr && a.stat !== 'C' && (!s || !s.pro)) return a.stat === 'P' ? 'Pro' : 'Drafted';
  if (!s) return 'New';
  if (s.pro) return a.stat === 'P' ? 'Pro' : 'Finished';
  if (s.h === HONOR.ALL_AMERICAN) return 'All-American';
  if (s.h === HONOR.ALL_CONFERENCE) return 'All-Conf.';
  switch (s.r) {
    case ROLE.REDSHIRT:
      return 'Redshirt';
    case ROLE.DID_NOT_PLAY:
      return 'Bench';
    case ROLE.RESERVE:
      return 'Reserve';
    case ROLE.ROTATION:
      return 'Rotation';
    case ROLE.STARTER:
    case ROLE.STAR:
      return 'Starter';
    case ROLE.INJURED:
      return 'Out';
    default:
      return 'Stopped';
  }
}

/**
 * One alum's season (pure: the same alum and year always give the same line). Returns the alum with the line added, or
 * unchanged when he has already been rolled for this year or has nothing left to roll.
 */
export function rollAlum(a: Alum, year: number): Alum {
  if (a.stat === 'D' || a.cy >= year) return a;
  const last = a.seasons[a.seasons.length - 1];
  if (last && last.y >= year) return a;
  const rand = seeded(`${a.id}|${year}|season`);
  const bound = isDraftBound(a);

  // After college: a drafted player gets a short pro line for a few years, anyone else is finished
  if (a.stat === 'P') {
    const proYears = a.seasons.filter((s) => s.pro).length;
    const prev = last?.r ?? ROLE.RESERVE;
    const role: AlumRole = rand() < 0.07 ? ROLE.INJURED : clampN(Math.round(prev + (rand() < 0.4 ? 1 : 0) - (rand() < 0.3 ? 1 : 0)), ROLE.RESERVE, ROLE.STAR) as AlumRole;
    const season: AlumSeason = { y: year, r: role, c: last?.c ?? a.cid, g: role === ROLE.INJURED ? between(rand, 1, 4) : between(rand, 8, 17), ln: [0, 0, 0], w: 0, l: 0, pro: 1 };
    return { ...a, seasons: [...a.seasons, season], stat: proYears + 1 >= PRO_YEARS ? 'D' : 'P' };
  }

  const done = collegeSeasons(a);
  const yearInCollege = done.length + 1;
  const collegeId = last?.c ?? a.cid;
  let college = collegeId;
  const [mean, sd] = TIER_MEAN[a.tier];
  const talent = bell(seeded(`${a.id}|talent`)) * 0.8;
  const growth = GROWTH[a.pot] * Math.min(4, yearInCollege - 1) * 2;
  const collegeData = collegeOfAlum(a, collegeId);
  const hardness = collegeData ? ((collegeData.prestige - 60) / 60) * 0.35 : 0;
  // His rating against his own level, a little growth, a fixed talent, this year's luck, the year in school and the college
  let score = clampN((a.ovr - mean) / sd, -2, 2.2) * 0.9 + growth + talent + bell(rand) * 0.45 - hardness;
  if (yearInCollege === 1) score -= 0.4;
  if (yearInCollege >= 4) score += 0.25;
  if (bound) score += 1.3;

  // Redshirt: first year only (a redshirt season does not use one of the four seasons of play)
  if (yearInCollege === 1 && !bound && rand() < (score < 0.2 ? 0.45 : 0.1)) {
    const rec = collegeRecord(college, year);
    return { ...a, seasons: [...a.seasons, { y: year, r: ROLE.REDSHIRT, c: college, g: 0, ln: [0, 0, 0], w: rec.w, l: rec.l }] };
  }

  let role: AlumRole = score < CUT.didNotPlay ? ROLE.DID_NOT_PLAY : score < CUT.reserve ? ROLE.RESERVE : score < CUT.rotation ? ROLE.ROTATION : score < CUT.starter ? ROLE.STARTER : ROLE.STAR;
  let event: AlumSeason['e'];
  const roll = rand();
  const finalYear = playedSeasons(a) >= 3;

  if (!bound && roll < 0.06 && role <= ROLE.RESERVE && yearInCollege >= 1) {
    // Some players stop playing football
    const rec = collegeRecord(college, year);
    return { ...a, stat: 'D', seasons: [...a.seasons, { y: year, r: ROLE.STOPPED, c: college, g: 0, ln: [0, 0, 0], w: rec.w, l: rec.l }] };
  }
  if (roll < 0.075 && !(bound && finalYear)) {
    // An injury year: he comes back the next year
    role = ROLE.INJURED;
  } else if (roll < 0.105 && role <= ROLE.RESERVE) {
    college = transferTarget(a, college, rand);
    role = (role + 1) as AlumRole;
    event = EVENT.TRANSFER;
  } else if (roll < 0.125 && role >= ROLE.STARTER) event = EVENT.CAPTAIN;
  else if (roll < 0.14) event = EVENT.ACADEMIC;
  const wasInjured = last?.r === ROLE.INJURED;
  if (!event && wasInjured && role >= ROLE.ROTATION) event = EVENT.COMEBACK;
  if (!event && role >= ROLE.STARTER && done.every((s) => s.r < ROLE.STARTER)) event = EVENT.WON_JOB;
  // A drafted player is always a starter in his last season
  if (bound && finalYear && role < ROLE.STARTER) role = ROLE.STARTER;

  const games = role === ROLE.DID_NOT_PLAY ? 0 : role === ROLE.INJURED ? between(rand, 1, 4) : role === ROLE.RESERVE ? between(rand, 3, 9) : role === ROLE.ROTATION ? between(rand, 8, 12) : between(rand, 11, 13);
  const ln = statLine(a.pos, role, games, rand);
  // Honors: rare, only for starters
  let honor: AlumSeason['h'];
  const hr = rand();
  if (role === ROLE.STAR) honor = hr < 0.04 ? HONOR.ALL_AMERICAN : hr < 0.3 ? HONOR.ALL_CONFERENCE : undefined;
  else if (role === ROLE.STARTER) honor = hr < 0.05 ? HONOR.ALL_CONFERENCE : undefined;
  else if (role === ROLE.ROTATION && yearInCollege === 1 && hr < 0.02) honor = HONOR.FRESHMAN;
  if (bound && finalYear && !honor && hr < 0.5) honor = HONOR.ALL_CONFERENCE;
  const rec = collegeRecord(college, year);
  const season: AlumSeason = { y: year, r: role, c: college, g: games, ln, w: rec.w, l: rec.l, ...(honor && { h: honor }), ...(event && { e: event }) };
  const seasons = [...a.seasons, season];

  // Four seasons of play: college is over
  if (playedSeasons({ ...a, seasons }) >= 4) {
    if (bound) {
      const dr = rand();
      const early = a.st >= 5 ? 0.6 : a.st === 4 ? 0.3 : 0.1;
      const rd = dr < 0.12 ? 0 : Math.max(1, Math.min(7, Math.ceil((rand() ** (1 + (1 - early) * 1.6)) * 7)));
      return { ...a, seasons, stat: 'P', dr: { y: year, rd } };
    }
    return { ...a, seasons, stat: 'D' };
  }
  return { ...a, seasons };
}

/** The yearly roll for every alum who signed before this year's banquet (this year's signees start next year). */
export function rollAlumniSeason(alumni: Alum[], year: number): Alum[] {
  let changed = false;
  const next = alumni.map((a) => {
    const rolled = rollAlum(a, year);
    if (rolled !== a) changed = true;
    return rolled;
  });
  return changed ? next : alumni;
}

// --- The banquet report -------------------------------------------------------------------------------------

const lastSeason = (a: Alum) => a.seasons[a.seasons.length - 1];
export const seasonOf = (a: Alum, year: number): AlumSeason | undefined => a.seasons.find((s) => s.y === year);

export interface AlumReport {
  year: number;
  inCollege: number;
  starters: number;
  honors: number;
  drafted: number;
  /** Everyone who had a season this year, the most interesting first. */
  rows: Alum[];
  headlines: { alum: Alum; title: string; text: string }[];
}

const fullName = (a: Alum) => `${a.f} ${a.l}`;
const classText = (a: Alum) => `Class of ${a.cy}`;

/** Headline kinds, best first. */
function headlineFor(a: Alum, s: AlumSeason): { rank: number; title: string; text: string } | null {
  const school = shortCollegeName(COLLEGES_BY_ID.get(s.c)?.name ?? a.cn);
  const line = seasonLine(a.pos, s);
  if (a.dr && a.dr.y === s.y) {
    const where = a.dr.rd === 0 ? 'signed as a free agent' : `taken in round ${a.dr.rd} of the draft`;
    return { rank: 0, title: `${fullName(a)} is ${a.dr.rd === 0 ? 'signing with a pro team' : 'drafted'}`, text: `${classText(a)} ${a.pos} out of ${school}, ${where}.` };
  }
  if (s.h === HONOR.ALL_AMERICAN) return { rank: 1, title: `${fullName(a)} named All-American`, text: `${classText(a)} ${a.pos} at ${school}. A rare honor.` };
  if (s.h === HONOR.ALL_CONFERENCE) return { rank: 2, title: `${fullName(a)} named All-Conference`, text: `${classText(a)} ${a.pos} at ${school}. ${line}.` };
  if (s.e === EVENT.WON_JOB) return { rank: 3, title: `${fullName(a)} wins the starting job`, text: `${classText(a)} ${a.pos}. Starter at ${school}: ${line}.` };
  if (s.e === EVENT.TRANSFER) return { rank: 4, title: `${fullName(a)} transfers`, text: `${classText(a)} ${a.pos} moves to ${school} and gets a new role.` };
  if (s.e === EVENT.COMEBACK) return { rank: 5, title: `${fullName(a)} comes back from injury`, text: `${classText(a)} ${a.pos} is back on the field at ${school}.` };
  if (s.e === EVENT.CAPTAIN) return { rank: 6, title: `${fullName(a)} named captain`, text: `${classText(a)} ${a.pos} leads the team at ${school}.` };
  return null;
}

/** What to say at the banquet about this year's season: tiles, up to three headlines and the rows. */
export function alumniReport(alumni: Alum[], year: number): AlumReport {
  const active = alumni.filter((a) => seasonOf(a, year));
  const inCollege = active.filter((a) => {
    const s = seasonOf(a, year)!;
    return !s.pro && s.r !== ROLE.STOPPED;
  });
  const starters = inCollege.filter((a) => seasonOf(a, year)!.r >= ROLE.STARTER && seasonOf(a, year)!.r <= ROLE.STAR);
  const honors = active.filter((a) => seasonOf(a, year)!.h && seasonOf(a, year)!.h !== HONOR.FRESHMAN);
  const drafted = alumni.filter((a) => a.dr?.y === year);
  const heads = active
    .map((a) => ({ alum: a, h: headlineFor(a, seasonOf(a, year)!) }))
    .filter((x): x is { alum: Alum; h: NonNullable<ReturnType<typeof headlineFor>> } => !!x.h)
    .sort((x, y) => x.h.rank - y.h.rank || (y.alum.fol ? 1 : 0) - (x.alum.fol ? 1 : 0));
  const weight = (a: Alum) => {
    const s = seasonOf(a, year)!;
    return (a.fol ? 100 : 0) + (a.dr?.y === year ? 90 : 0) + (s.h ? 60 : 0) + (s.e ? 30 : 0) + s.r * 3 + (s.r === ROLE.INJURED ? 4 : 0);
  };
  return {
    year,
    inCollege: inCollege.length,
    starters: starters.length,
    honors: honors.length,
    drafted: drafted.length,
    rows: [...active].sort((x, y) => weight(y) - weight(x) || y.cy - x.cy),
    headlines: heads.slice(0, 3).map((x) => ({ alum: x.alum, title: x.h.title, text: x.h.text }))
  };
}

/** A short line for a headline article's body. */
export const alumHomeLine = (a: Alum) => `${fullName(a)}, ${classText(a).toLowerCase()} ${a.pos} from ${a.sn}`;

/** The alum's current college id and name (after any transfer). */
export function currentCollege(a: Alum): { id: string; name: string } {
  const id = lastSeason(a)?.c ?? a.cid;
  return { id, name: COLLEGES_BY_ID.get(id)?.name ?? a.cn };
}
