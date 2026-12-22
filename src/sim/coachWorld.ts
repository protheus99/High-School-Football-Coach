import { seededPersonName } from '../generators/names';
import type { NewsArticle } from './newsEngine';
import { COACH_ROLES, CoachGrade, CoachRole, coachGrade, effectSlots, HiredCoach } from './coachingStaff';

// ---------------------------------------------------------------------------
// The coach world (Phase 6). Coaches are people with a record: the game's existing 50-99 rating (shown as a grade,
// the only rating), plain facts (age, years coaching, hometown, career stops) and two hidden values, ambition and
// loyalty, that are never shown as words. AI schools' head coaches, your staff and free agents share one pool.
// Everything here is pure: callers pass a seeded random source, so tests and saves are repeatable.
// ---------------------------------------------------------------------------

export type CoachId = string;
export type CoachFamily = 'OFFENSE' | 'DEFENSE' | 'SPECIAL' | 'PROGRAM';
export type CoachJob = 'HEAD' | CoachRole;
export type Ambition = 0 | 1 | 2; // 0 content, 1 open to a move, 2 wants a head job (hidden)
export type Loyalty = 0 | 1 | 2; // 0 restless, 1 even, 2 loyal (hidden)

export interface CoachStint {
  from: number;
  to?: number;
  teamId: string;
  teamName: string; // kept: the school may not be in this world later
  job: CoachJob;
  wins: number;
  losses: number;
  titles: number;
}

export type CoachNoteKind = 'HIRED' | 'PROMOTED' | 'LEFT' | 'FIRED' | 'RETIRED' | 'TITLE' | 'GREW' | 'FELL';
export interface CoachNote {
  year: number;
  kind: CoachNoteKind;
  teamName?: string;
}

export interface CoachRecord {
  id: CoachId;
  first: string;
  last: string;
  born: number; // age = season - born
  started: number; // first season coaching
  rating: number; // the existing 50-99 rating; for your staff it is the rating signed for, drift waits in `drift`
  family: CoachFamily;
  ambition: Ambition;
  loyalty: Loyalty;
  hometown?: string;
  job: { teamId: string | null; job: CoachJob | null; since: number }; // teamId null: a free agent
  history: CoachStint[]; // newest last, at most MAX_STINTS
  notes: CoachNote[]; // newest last, at most MAX_NOTES
  effectsByRole?: Partial<Record<CoachRole, string[]>>; // fixed the first time a role is shown, so a coach does not reroll
  drift?: number; // growth or fall waiting for his contract to end (your staff only)
  retired?: number;
  alumni?: boolean; // started his career at a high school football program you coached (special class, always priced in ₡)
  worked?: { from: number; to: number; role: CoachRole }[]; // seasons he served YOU
  offerShieldUntil?: number; // after a promotion: other schools rarely approach him through this off-season
  promisedYear?: number; // you promised him a look at a coordinator job in a staff meeting that season
  blessedYear?: number; // you blessed his move in a season dilemma: other schools notice that off-season
  turnedDown?: number; // the last season he was offered a job and stayed (only a hint is shown)
}

export interface CoachWorld {
  v: 1;
  next: number; // id counter
  coaches: Record<CoachId, CoachRecord>;
  headOf: Record<string, CoachId>; // head coach of every tracked school
  formerStaff: CoachId[]; // everyone who worked for you, oldest first
  meetings?: Record<CoachId, CoachMeetings>; // your games against head coaches who worked for you
}

/** Your record against a former assistant who is now a head coach. */
export interface CoachMeetings {
  won: number;
  lost: number;
  last?: { year: number; week: number; won: boolean };
}

export const MAX_STINTS = 8;
export const MAX_NOTES = 6;
export const MAX_FORMER_STAFF = 150;
export const MAX_RECORDS = 600;

/** What the world needs to know about a school. */
export interface WorldSchool {
  id: string;
  name: string;
  city?: string;
  state?: string;
  districtId?: string;
  prestige: number; // bigger programs pick first
  wins?: number;
  losses?: number;
  titles?: number;
  playoffWins?: number;
}

// ---- seeded random ---------------------------------------------------------------------------------------------

export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function seededRng(seed: string | number): () => number {
  let a = typeof seed === 'number' ? seed >>> 0 : hashString(seed);
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const randInt = (rng: () => number, lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

// ---- roles and families -----------------------------------------------------------------------------------------

const FAMILY_BY_ROLE: Record<CoachRole, CoachFamily> = {
  OFFENSIVE_COORDINATOR: 'OFFENSE',
  QUARTERBACKS: 'OFFENSE',
  RUNNING_BACKS: 'OFFENSE',
  WIDE_RECEIVERS: 'OFFENSE',
  TIGHT_ENDS: 'OFFENSE',
  OFFENSIVE_LINE: 'OFFENSE',
  JV_OFFENSIVE_COORDINATOR: 'OFFENSE',
  DEFENSIVE_COORDINATOR: 'DEFENSE',
  DEFENSIVE_LINE: 'DEFENSE',
  LINEBACKERS: 'DEFENSE',
  CORNERBACKS: 'DEFENSE',
  SAFETIES: 'DEFENSE',
  JV_DEFENSIVE_COORDINATOR: 'DEFENSE',
  SPECIAL_TEAMS: 'SPECIAL',
  STRENGTH_CONDITIONING: 'PROGRAM',
  FOOTBALL_OPERATIONS: 'PROGRAM',
  JV_HEAD_COACH: 'PROGRAM'
};
export const familyOf = (role: CoachRole): CoachFamily => FAMILY_BY_ROLE[role];

/** The four bands every role always offers. A free agent matches a band by his rating. */
export const CANDIDATE_BANDS: [number, number][] = [
  [90, 99],
  [73, 89],
  [61, 70],
  [50, 60]
];
/** Rating drawn when a band has to be made up (the old candidate bands). */
const BAND_DRAW: [number, number][] = [
  [93, 99],
  [76, 86],
  [61, 69],
  [50, 60]
];

export const ageOf = (c: CoachRecord, season: number) => season - c.born;
export const yearsCoaching = (c: CoachRecord, season: number) => Math.max(0, season - c.started);
export const fullName = (c: Pick<CoachRecord, 'first' | 'last'>) => `${c.first} ${c.last}`;

// ---- creating people ----------------------------------------------------------------------------------------------

export const emptyWorld = (): CoachWorld => ({ v: 1, next: 1, coaches: {}, headOf: {}, formerStaff: [] });

const newId = (world: CoachWorld): CoachId => 'c' + (world.next++).toString(36);

/** Seeded effects for a role: the usual `effectSlots` rule, drawn once and kept. */
export function effectsFor(record: CoachRecord, role: CoachRole, rng: () => number): string[] {
  const kept = record.effectsByRole?.[role];
  if (kept) return kept;
  const info = COACH_ROLES.find((r) => r.role === role)!;
  const pool = [...info.effects].map((e) => ({ id: e.id, k: rng() })).sort((a, b) => a.k - b.k);
  const ids = pool.slice(0, effectSlots(record.rating)).map((e) => e.id);
  record.effectsByRole = { ...record.effectsByRole, [role]: ids };
  return ids;
}

const hiddenValue = (rng: () => number, weights: [number, number, number]): 0 | 1 | 2 => {
  const roll = rng() * (weights[0] + weights[1] + weights[2]);
  return roll < weights[0] ? 0 : roll < weights[0] + weights[1] ? 1 : 2;
};

export interface NewCoachOptions {
  rating?: number;
  family?: CoachFamily;
  age?: number;
  season: number;
  hometown?: string;
  alumni?: boolean;
}

/** A new coach record (not added to the world). */
export function makeCoach(world: CoachWorld, rng: () => number, o: NewCoachOptions): CoachRecord {
  const age = o.age ?? randInt(rng, 24, 62);
  const name = seededPersonName(rng);
  const rating = o.rating ?? clamp(Math.round(52 + rng() * 40 + rng() * 6), 50, 99);
  return {
    id: newId(world),
    first: name.firstName,
    last: name.lastName,
    born: o.season - age,
    started: o.season - clamp(age - 22 - randInt(rng, 0, 3), 0, 40),
    rating,
    family: o.family ?? (['OFFENSE', 'DEFENSE', 'SPECIAL', 'PROGRAM'] as CoachFamily[])[Math.floor(rng() * 4)],
    ambition: hiddenValue(rng, age < 35 ? [1, 2, 3] : age < 50 ? [2, 3, 1] : [4, 2, 0]),
    loyalty: hiddenValue(rng, [2, 3, 2]),
    hometown: o.hometown,
    job: { teamId: null, job: null, since: o.season },
    history: [],
    notes: [],
    ...(o.alumni && { alumni: true })
  };
}

const trim = <T,>(list: T[], max: number) => (list.length > max ? list.slice(list.length - max) : list);

const addStint = (c: CoachRecord, stint: CoachStint) => {
  c.history = trim([...c.history, stint], MAX_STINTS);
};
const addNote = (c: CoachRecord, note: CoachNote) => {
  c.notes = trim([...c.notes, note], MAX_NOTES);
};

/** Put a coach in a job (closes his last open stint). */
export function placeCoach(c: CoachRecord, school: Pick<WorldSchool, 'id' | 'name'> | null, job: CoachJob | null, year: number, kind?: CoachNoteKind) {
  const open = c.history[c.history.length - 1];
  if (open && open.to === undefined) open.to = year - 1;
  if (school && job) {
    addStint(c, { from: year, teamId: school.id, teamName: school.name, job, wins: 0, losses: 0, titles: 0 });
    c.job = { teamId: school.id, job, since: year };
    addNote(c, { year, kind: kind ?? 'HIRED', teamName: school.name });
  } else {
    c.job = { teamId: null, job: null, since: year };
    if (kind) addNote(c, { year, kind });
  }
}

/** Build a world from the user's class: a head coach for every school (the made-up name stays) plus free agents. */
export function buildCoachWorld(schools: (WorldSchool & { headCoachName?: string })[], season: number, rng: () => number): CoachWorld {
  const world = emptyWorld();
  schools.forEach((s) => {
    const c = makeCoach(world, rng, { season, age: randInt(rng, 32, 64), hometown: rng() < 0.5 ? s.city : undefined });
    c.rating = clamp(Math.round(55 + s.prestige * 0.3 + (rng() - 0.5) * 24), 50, 99);
    c.family = 'PROGRAM';
    if (s.headCoachName) {
      const parts = s.headCoachName.replace(/^Coach\s+/i, '').trim().split(/\s+/);
      c.last = parts.pop() ?? c.last;
      if (parts.length) c.first = parts.join(' ');
    }
    placeCoach(c, s, 'HEAD', season - randInt(rng, 0, 6));
    world.coaches[c.id] = c;
    world.headOf[s.id] = c.id;
  });
  refillFreeAgents(world, season, rng);
  return world;
}

const FREE_AGENT_TARGET: Record<CoachFamily, number> = { OFFENSE: 5, DEFENSE: 5, SPECIAL: 3, PROGRAM: 3 }; // per band: about 64 in all

const bandIndex = (rating: number) => CANDIDATE_BANDS.findIndex(([lo, hi]) => rating >= lo && rating <= hi);

export const isFreeAgent = (c: CoachRecord) => c.job.teamId === null && c.retired === undefined;

/** Refill the free-agent pool so every family and band holds its share (new people, so the four grades never run dry). */
export function refillFreeAgents(world: CoachWorld, season: number, rng: () => number) {
  (Object.keys(FREE_AGENT_TARGET) as CoachFamily[]).forEach((family) => {
    CANDIDATE_BANDS.forEach((band, b) => {
      const have = Object.values(world.coaches).filter((c) => isFreeAgent(c) && c.family === family && bandIndex(c.rating) === b).length;
      for (let i = have; i < FREE_AGENT_TARGET[family]; i++) {
        const c = makeCoach(world, rng, { season, family, rating: randInt(rng, band[0], band[1]), age: randInt(rng, 25, 60) });
        world.coaches[c.id] = c;
      }
    });
  });
}

/** Keep the world inside its caps: retired, unlinked, oldest first; heads, staff and former staff stay. */
export function trimWorld(world: CoachWorld, protectedIds: Set<CoachId>) {
  world.formerStaff = trim(world.formerStaff, MAX_FORMER_STAFF);
  const keep = new Set<CoachId>([...protectedIds, ...world.formerStaff, ...Object.values(world.headOf)]);
  const all = Object.values(world.coaches);
  if (all.length <= MAX_RECORDS) return;
  const droppable = all.filter((c) => !keep.has(c.id)).sort((a, b) => Number(b.retired !== undefined) - Number(a.retired !== undefined) || a.job.since - b.job.since);
  droppable.slice(0, all.length - MAX_RECORDS).forEach((c) => delete world.coaches[c.id]);
}

// ---- your staff ---------------------------------------------------------------------------------------------------

/** The currency a coach is hired in: alumni coaches are always Coach Points, everyone else by grade. */
export const hireCurrencyOf = (c: Pick<CoachRecord, 'alumni' | 'rating'>): 'CP' | 'DUCATS' => (c.alumni || ['C+', 'C', 'D+', 'D'].includes(coachGrade(c.rating)) ? 'CP' : 'DUCATS');

/** A coach joins your staff: his record is updated and a HiredCoach is made from it (contract fields added by the caller). */
export function hireFromWorld(world: CoachWorld, c: CoachRecord, role: CoachRole, school: WorldSchool, year: number, rng: () => number): HiredCoach {
  if (!world.coaches[c.id]) world.coaches[c.id] = c;
  placeCoach(c, school, role, year);
  c.worked = [...(c.worked ?? []), { from: year, to: year, role }];
  if (!world.formerStaff.includes(c.id)) world.formerStaff.push(c.id);
  const grade = coachGrade(c.rating);
  return {
    role,
    name: fullName(c),
    rating: c.rating,
    effectIds: effectsFor(c, role, rng),
    coachId: c.id,
    currency: hireCurrencyOf(c),
    signedGrade: grade,
    hiredSeason: year
  };
}

/** A coach leaves your staff (released, contract not renewed, or moved on): he is a free agent and former staff. */
export function leaveStaff(world: CoachWorld, coachId: CoachId, year: number, kind: CoachNoteKind = 'LEFT') {
  const c = world.coaches[coachId];
  if (!c) return;
  const w = c.worked?.[c.worked.length - 1];
  if (w) w.to = year;
  placeCoach(c, null, null, year, kind);
}

/** Give old saves a record for every staff coach (age made up, history starts now). */
export function upgradeStaff(world: CoachWorld, staff: HiredCoach[], school: WorldSchool, year: number, rng: () => number): HiredCoach[] {
  return staff.map((h) => {
    if (h.coachId && world.coaches[h.coachId]) return h;
    const parts = h.name.split(' ');
    const c = makeCoach(world, rng, { season: year, rating: h.rating, family: familyOf(h.role), age: randInt(rng, 28, 56) });
    c.first = parts[0] ?? c.first;
    c.last = parts.slice(1).join(' ') || c.last;
    c.effectsByRole = { [h.role]: h.effectIds };
    placeCoach(c, school, h.role, h.hiredSeason ?? year);
    c.worked = [{ from: h.hiredSeason ?? year, to: year, role: h.role }];
    world.coaches[c.id] = c;
    world.formerStaff.push(c.id);
    return { ...h, coachId: c.id, currency: h.currency ?? hireCurrencyOf(c), signedGrade: h.signedGrade ?? coachGrade(h.rating), hiredSeason: h.hiredSeason ?? year };
  });
}

// ---- candidates (the hiring pool) ---------------------------------------------------------------------------------

export interface Candidate {
  record: CoachRecord;
  rating: number;
  effectIds: string[];
  isNew: boolean; // made up for this list: becomes a record only when hired
  former: boolean; // worked for you before
}

/**
 * The list for a role: one coach in each of the four bands, always (a free agent when one fits, else a made-up one),
 * plus up to two former staff at any grade. Seeded by school, year, week and role, so it is stable without storage.
 */
export function candidatesFor(world: CoachWorld, role: CoachRole, seed: string, season: number, hometown?: string): Candidate[] {
  const rng = seededRng(`cand:${seed}:${role}`);
  const family = familyOf(role);
  const free = Object.values(world.coaches)
    .filter((c) => isFreeAgent(c) && (c.family === family || c.family === 'PROGRAM') && !c.alumni)
    .sort((a, b) => a.id.localeCompare(b.id));
  const out: Candidate[] = [];
  const used = new Set<CoachId>();
  const scratch = { next: 0 } as unknown as CoachWorld; // ids for made-up candidates come from the seed, not the world counter
  CANDIDATE_BANDS.forEach((_band, b) => {
    const fits = free.filter((c) => bandIndex(c.rating) === b && !used.has(c.id));
    const ranked = fits
      .map((c) => ({ c, k: (world.formerStaff.includes(c.id) ? 0 : 1) + (hometown && c.hometown === hometown ? 0 : 1) + rng() * 0.5 }))
      .sort((x, y) => x.k - y.k);
    const pick = ranked[0]?.c;
    if (pick) {
      used.add(pick.id);
      out.push({ record: pick, rating: pick.rating, effectIds: effectsFor({ ...pick }, role, rng), isNew: false, former: world.formerStaff.includes(pick.id) });
    } else {
      scratch.next = hashString(`${seed}:${role}:${b}`) % 1000000;
      const c = makeCoach(scratch, rng, { season, family, rating: randInt(rng, BAND_DRAW[b][0], BAND_DRAW[b][1]), age: randInt(rng, 25, 60) });
      c.id = `n${hashString(`${seed}:${role}:${b}`).toString(36)}`;
      out.push({ record: c, rating: c.rating, effectIds: effectsFor(c, role, rng), isNew: true, former: false });
    }
  });
  const extras = free
    .filter((c) => !used.has(c.id) && world.formerStaff.includes(c.id))
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 2);
  extras.forEach((c) => out.push({ record: c, rating: c.rating, effectIds: effectsFor({ ...c }, role, rng), isNew: false, former: true }));
  return out;
}

/** The coach's grade on a candidate card. */
export const candidateGrade = (c: Candidate): CoachGrade => coachGrade(c.rating);

// ---- the yearly update ----------------------------------------------------------------------------------------

export interface YearResult {
  wins: number;
  losses: number;
  title?: boolean;
  playoffWins?: number;
}

/** How a coach's rating moves in one year (the plan's formula; -4 to +4). */
export function ratingChange(age: number, result: YearResult | undefined, noise: number): number {
  const ageStep = age < 35 ? 1 : age < 49 ? 0.3 : age < 59 ? 0 : -0.8;
  let resultStep = 0;
  if (result) {
    if (result.title) resultStep = 2;
    else if ((result.playoffWins ?? 0) >= 2) resultStep = 1;
    else if (result.wins === 0) resultStep = -1;
    else resultStep = result.wins > result.losses ? 0.5 : -0.5;
  }
  return clamp(ageStep + resultStep + noise, -4, 4);
}

/**
 * Once a year: every coach's rating moves; your staff's change waits in `drift` until the contract ends; the old
 * retire; heads' stints get their record. `resultFor` gives the team's season for a school id.
 */
export function yearlyUpdate(world: CoachWorld, year: number, rng: () => number, staffIds: Set<CoachId>, resultFor: (teamId: string) => YearResult | undefined) {
  Object.values(world.coaches).forEach((c) => {
    if (c.retired !== undefined) return;
    const result = c.job.teamId ? resultFor(c.job.teamId) : undefined;
    const open = c.history[c.history.length - 1];
    if (open && open.to === undefined && result) {
      open.wins += result.wins;
      open.losses += result.losses;
      if (result.title) open.titles += 1;
    }
    const change = ratingChange(ageOf(c, year), result, (rng() - 0.5) * 2);
    if (staffIds.has(c.id)) c.drift = (c.drift ?? 0) + change;
    else {
      const before = coachGrade(c.rating);
      c.rating = clamp(Math.round(c.rating + change), 50, 99);
      const after = coachGrade(c.rating);
      if (after !== before) addNote(c, { year, kind: change > 0 ? 'GREW' : 'FELL' });
    }
  });
}

/** At renewal: your coach's waiting drift becomes his rating (a ₡ coach just costs a little more, a ducat coach keeps his price list). */
export function applyDrift(world: CoachWorld, coachId: CoachId): number | null {
  const c = world.coaches[coachId];
  if (!c) return null;
  c.rating = clamp(Math.round(c.rating + (c.drift ?? 0)), 50, 99);
  c.drift = 0;
  c.effectsByRole = undefined; // effect slots follow the new grade; the caller re-draws for the role
  return c.rating;
}

/** The rating a coach would renew at (for the "Rising / Slipping" word); null without a record. */
export function renewalTrend(world: CoachWorld, coachId: CoachId): 'Rising' | 'Slipping' | null {
  const c = world.coaches[coachId];
  if (!c || c.drift === undefined) return null;
  const next = coachGrade(clamp(Math.round(c.rating + c.drift), 50, 99));
  const now = coachGrade(c.rating);
  if (next === now) return null;
  return Math.round(c.rating + c.drift) > c.rating ? 'Rising' : 'Slipping';
}

/** Retirements: coaches in their sixties step down, more each year. Returns the retired. */
export function retireOld(world: CoachWorld, year: number, rng: () => number, staffIds: Set<CoachId>): CoachRecord[] {
  const out: CoachRecord[] = [];
  Object.values(world.coaches).forEach((c) => {
    if (c.retired !== undefined || staffIds.has(c.id)) return;
    const age = ageOf(c, year);
    if (age < 60) return;
    if (rng() < Math.min(0.6, 0.06 + (age - 60) * 0.06)) {
      c.retired = year;
      const school = c.job.teamId ? { id: c.job.teamId, name: c.history[c.history.length - 1]?.teamName ?? '' } : null;
      if (school && world.headOf[school.id] === c.id) delete world.headOf[school.id];
      placeCoach(c, null, null, year, 'RETIRED');
      out.push(c);
    }
  });
  return out;
}

// ---- rivals: former staff on the other sideline ---------------------------------------------------------------------

/** Read-only hook for the match preview: the opponent's head coach, when he worked for you. Null when there is no link. */
export interface CoachLink {
  coachId: CoachId;
  name: string;
  relation: 'FORMER_ASSISTANT' | 'FROM_YOUR_TREE';
  roleWithYou?: CoachRole;
  seasonsWithYou?: number;
  meetings: { won: number; lost: number }; // yours against him
  line: string; // ready text for one row
}

export const ROLE_WORDS: Partial<Record<CoachRole, string>> = { OFFENSIVE_COORDINATOR: 'offensive coordinator', DEFENSIVE_COORDINATOR: 'defensive coordinator', QUARTERBACKS: 'QB coach', RUNNING_BACKS: 'running backs coach', WIDE_RECEIVERS: 'receivers coach', TIGHT_ENDS: 'tight ends coach', OFFENSIVE_LINE: 'line coach', DEFENSIVE_LINE: 'defensive line coach', LINEBACKERS: 'linebackers coach', CORNERBACKS: 'cornerbacks coach', SAFETIES: 'safeties coach', SPECIAL_TEAMS: 'special teams coach', STRENGTH_CONDITIONING: 'strength coach', FOOTBALL_OPERATIONS: 'operations coordinator' };

export function coachLink(world: CoachWorld | null | undefined, userTeamId: string, opponentTeamId: string): CoachLink | null {
  if (!world || userTeamId === opponentTeamId) return null;
  const id = world.headOf[opponentTeamId];
  const c = id ? world.coaches[id] : undefined;
  if (!c || (!c.worked?.length && !c.alumni)) return null;
  const last = c.worked?.[c.worked.length - 1];
  const seasons = (c.worked ?? []).reduce((n, w) => n + (w.to - w.from + 1), 0);
  const meetings = world.meetings?.[c.id] ?? { won: 0, lost: 0 };
  const word = last ? ROLE_WORDS[last.role] ?? 'assistant' : 'assistant';
  const line = last
    ? `${fullName(c)}, your ${word} in ${last.from === last.to ? last.from : `${last.from}-${last.to}`}`
    : `${fullName(c)}, who started coaching at your school`;
  return { coachId: c.id, name: fullName(c), relation: last ? 'FORMER_ASSISTANT' : 'FROM_YOUR_TREE', roleWithYou: last?.role, seasonsWithYou: seasons || undefined, meetings: { won: meetings.won, lost: meetings.lost }, line };
}

/** "You lead 2-1", "Tied 1-1", "He leads 2-1" or "First meeting". */
export function seriesWords(m: { won: number; lost: number }): string {
  if (m.won + m.lost === 0) return 'First meeting';
  if (m.won === m.lost) return `Series tied ${m.won}-${m.lost}`;
  return m.won > m.lost ? `You lead ${m.won}-${m.lost}` : `Your former coach leads ${m.lost}-${m.won}`;
}

export interface MeetingOutcome {
  link: CoachLink;
  first: boolean; // the first time the two met
  studentFirstWin: boolean; // the former assistant beat you for the first time
}

/** Counts a game against the opponent's head coach when he is a former assistant. Once per game (year and week). */
export function recordMeeting(world: CoachWorld, userTeamId: string, opponentTeamId: string, userWon: boolean, year: number, week: number): MeetingOutcome | null {
  const id = world.headOf[opponentTeamId];
  if (!id || !coachLink(world, userTeamId, opponentTeamId)) return null;
  const meetings = (world.meetings = world.meetings ?? {});
  const m = (meetings[id] = meetings[id] ?? { won: 0, lost: 0 });
  if (m.last && m.last.year === year && m.last.week === week) return null;
  const first = m.won + m.lost === 0;
  if (userWon) m.won++;
  else m.lost++;
  m.last = { year, week, won: userWon };
  const studentFirstWin = !userWon && m.lost === 1;
  return { link: coachLink(world, userTeamId, opponentTeamId)!, first, studentFirstWin };
}

/** The paper's line when you meet a former assistant for the first time, or he beats you for the first time. Null otherwise. */
export function meetingNews(out: MeetingOutcome, userSchool: string, opponentSchool: string, week: number, year: number): NewsArticle | null {
  const { link } = out;
  if (!out.first && !out.studentFirstWin) return null;
  const series = seriesWords(link.meetings);
  const headline = out.studentFirstWin ? `${link.name} Tops the Old Boss for the First Time` : `${opponentSchool} Coach Faces the Old Boss`;
  const content = out.studentFirstWin
    ? `${link.name}, ${link.line.replace(/^[^,]+, /, '')}, leads ${opponentSchool} past ${userSchool}. ${series}.`
    : `${link.name}, ${link.line.replace(/^[^,]+, /, '')}, leads ${opponentSchool} against ${userSchool}. ${series}.`;
  return { id: `news_meeting_${year}_${week}_${link.coachId}`, week, outlet: 'TOWN_JOURNAL', headline, content, impactSentiment: 'NEUTRAL', featuredTeamName: opponentSchool };
}

/**
 * The Hub's lines about the coach world: where former assistants landed this off-season, and (in a game week) the
 * old-boss story of the next opponent. Plain facts only; empty when there is nothing to say.
 */
export function hubCoachLines(world: CoachWorld | null | undefined, year: number, userTeamId: string, opponentId: string | undefined, offSeason: boolean): string[] {
  if (!world) return [];
  const lines: string[] = [];
  if (offSeason) {
    world.formerStaff
      .map((id) => world.coaches[id])
      .filter((c) => c && c.retired === undefined && c.history.length > 0)
      .forEach((c) => {
        const stint = c.history[c.history.length - 1];
        if (stint.from === year && stint.job === 'HEAD' && Object.values(world.headOf).includes(c.id)) lines.push(`${fullName(c)}, a former assistant of yours, is the new head coach at ${stint.teamName}.`);
      });
  }
  if (opponentId) {
    const link = coachLink(world, userTeamId, opponentId);
    if (link) lines.push(`Old boss week: ${link.line}, leads the other sideline. ${seriesWords(link.meetings)}.`);
  }
  return lines.slice(0, 3);
}
