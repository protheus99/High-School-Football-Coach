import { CoachRole } from './coachingStaff';
import { CoachId, CoachRecord, CoachWorld, CoachFamily, familyOf, fullName, ageOf, isFreeAgent, makeCoach, placeCoach, refillFreeAgents, seededRng, hashString, leaveStaff, WorldSchool, yearsCoaching } from './coachWorld';

// ---------------------------------------------------------------------------
// The coach market and the offers (Phase 6). Every vacancy at an AI school is filled by the school choosing the best
// fit from the coaches it can reach, bigger programs first. Your coaches paid in Coach Points are in that pool;
// coaches paid in ducats never are. When the pick is one of yours, he gets an offer: the player only learns that an
// offer exists and, at most, whether the school is local (fog of war). The stay check is one pure function.
// ---------------------------------------------------------------------------

export type OfferType = 'HEAD_JOB' | 'COORDINATOR' | 'BIGGER_JOB';
export type Locality = 'LOCAL' | 'OUT_OF_DISTRICT' | 'OUT_OF_STATE';

export interface CoachOffer {
  id: string;
  coachId: CoachId;
  role: CoachRole;
  type: OfferType;
  fromTeamId: string; // never shown while the offer is open
  locality: Locality; // the only thing the player may learn about the school
  underContract: boolean; // true: asks your permission; false: the contract is up
  answer?: { bonus: number; stayed: boolean };
}

export const MAX_OFFERS_PER_YEAR = 2;
export const BONUS_STEPS = [0, 50, 100, 150, 200] as const;

/** The retention bonuses the player may offer: ₡0, 50, 100, 150, 200, never more than one season's pay. */
export const bonusOptions = (seasonPrice: number): number[] => BONUS_STEPS.filter((b) => b <= seasonPrice);

// ---- the stay check ------------------------------------------------------------------------------------------------

export interface StayInput {
  loyalty: 0 | 1 | 2;
  fromHere: boolean; // he is from this town
  yearsHere: number;
  offerType: OfferType;
  biggerProgram: boolean; // the offering school is a bigger program than yours
  bonus: number; // ₡, paid only if he stays
  roll: number; // -10..+10, seeded by coach and year
}

export const STAY_THRESHOLD = 50;
/** How hard each kind of offer pulls (the owner may retune the head-job target: change HEAD_JOB_PULL or STAY_THRESHOLD). */
export const HEAD_JOB_PULL = 25;
export const COORDINATOR_PULL = 25;
export const BIGGER_JOB_PULL = 10;
export const BIGGER_PROGRAM_PULL = 10; // extra when the offering school is the bigger program
const PULL: Record<OfferType, number> = { HEAD_JOB: HEAD_JOB_PULL, COORDINATOR: COORDINATOR_PULL, BIGGER_JOB: BIGGER_JOB_PULL };

/** The seeded roll (-10..+10) for a coach in a year. */
export const stayRoll = (coachId: CoachId, year: number): number => Math.round((seededRng(`stay:${coachId}:${year}`)() * 2 - 1) * 10);

/** stayScore = 30 x loyalty + 20 if from here + 5 x years here (cap 30) - pull of the offer + bonus / 4 + roll. He stays at 50 or more. */
export function stayScore(i: StayInput): number {
  const bonus = Math.max(0, i.bonus);
  return 30 * i.loyalty + (i.fromHere ? 20 : 0) + Math.min(30, 5 * i.yearsHere) - (PULL[i.offerType] + (i.biggerProgram ? BIGGER_PROGRAM_PULL : 0)) + bonus / 4 + i.roll;
}

export const staysFor = (i: StayInput): boolean => stayScore(i) >= STAY_THRESHOLD;

/**
 * The player's answer to an offer. A coach paid in ducats is never in this flow (returns null). The bonus is a
 * multiple of 50 no larger than a season's pay, and is charged only when he stays; a leave costs nothing.
 */
export function resolveStay(input: StayInput, currency: 'CP' | 'DUCATS', seasonPrice: number): { stays: boolean; charged: number } | null {
  if (currency !== 'CP') return null;
  const bonus = Math.min(Math.floor(Math.max(0, input.bonus) / 50) * 50, Math.floor(seasonPrice / 50) * 50, 200);
  const stays = staysFor({ ...input, bonus });
  return { stays, charged: stays ? bonus : 0 };
}

// ---- the market ----------------------------------------------------------------------------------------------------

export interface StaffEntry {
  coachId: CoachId;
  role: CoachRole;
  currency: 'CP' | 'DUCATS';
  seasonsServed: number;
  shielded?: boolean; // just promoted: offers are rare for a while
  nextPaid: boolean; // next season already paid: never taken
  underContract: boolean;
  blessed?: boolean; // you blessed his move in a season dilemma
  success: number; // 2 title, 1.5 two playoff wins, 1 winning, 0.5 losing
}

export interface Move {
  coachId: CoachId;
  kind: 'RETIRED' | 'FIRED' | 'MOVED_UP' | 'HIRED_FREE_AGENT' | 'LEFT_YOUR_STAFF';
  teamId?: string;
  teamName?: string;
  fromTeamId?: string;
}

export interface MarketResult {
  moves: Move[];
  offers: CoachOffer[];
}

export interface MarketInput {
  world: CoachWorld;
  schools: WorldSchool[]; // every school in the class (the user's is skipped)
  userSchool: WorldSchool;
  year: number;
  staff: StaffEntry[]; // your coaches
  seed: string;
  /** Candidates sampled per seat. */
  reach?: number;
}

const AMBITION_FIT = 3;
const REACH = 6;
const GAP = 11; // a user coach is only a rival pick when nothing else at the school's level fits better: weight against churn

const SEAT_CHANCE = 0.1; // a coordinator seat opens at a school a year

type Seat = { school: WorldSchool; job: 'HEAD' | 'OFFENSIVE_COORDINATOR' | 'DEFENSIVE_COORDINATOR' };

const localityOf = (user: WorldSchool, s: WorldSchool): Locality =>
  s.state && user.state && s.state !== user.state ? 'OUT_OF_STATE' : s.districtId && s.districtId === user.districtId ? 'LOCAL' : 'OUT_OF_DISTRICT';

const eligibleStaff = (e: StaffEntry) => e.currency === 'CP' && !e.nextPaid && e.seasonsServed >= 1;

/**
 * One off-season of the coach market. Retirements and firings open head seats, a few coordinator seats open too, and
 * bigger programs fill theirs first from free agents, smaller schools' head coaches and your Coach Point coaches. The
 * seat a head coach leaves opens in turn. Your coaches are only picked if eligible (never ducat coaches, never a paid
 * season); at most two offers, and an offer is only an offer: the coach is not moved until the player answers.
 */
export function runMarket(input: MarketInput): MarketResult {
  const { world, schools, userSchool, year, seed } = input;
  const rng = seededRng(`market:${seed}:${year}`);
  const reach = input.reach ?? REACH;
  const moves: Move[] = [];
  const offers: CoachOffer[] = [];
  const staffById = new Map(input.staff.map((e) => [e.coachId, e]));
  const schoolById = new Map(schools.map((s) => [s.id, s]));

  // 1. Vacancies: retirements (already done by the caller) and firings
  const seats: Seat[] = [];
  schools.forEach((s) => {
    if (s.id === userSchool.id) return;
    const headId = world.headOf[s.id];
    const head = headId ? world.coaches[headId] : undefined;
    if (head) {
      const losing = (s.wins ?? 0) < (s.losses ?? 0);
      if (rng() < 0.015 + (losing ? 0.05 : 0)) {
        moves.push({ coachId: head.id, kind: 'FIRED', teamId: s.id, teamName: s.name });
        delete world.headOf[s.id];
        placeCoach(head, null, null, year, 'FIRED');
        seats.push({ school: s, job: 'HEAD' });
      }
    } else seats.push({ school: s, job: 'HEAD' });
    if (rng() < SEAT_CHANCE) seats.push({ school: s, job: rng() < 0.5 ? 'OFFENSIVE_COORDINATOR' : 'DEFENSIVE_COORDINATOR' });
  });

  // 2. Bigger programs first; a seat opened by a move is added and the queue re-sorted
  const taken = new Set<CoachId>(); // user coaches already offered something, or AI coaches already moved
  const queue = [...seats];
  const settledSeats = new Set<string>();
  while (queue.length) {
    queue.sort((a, b) => b.school.prestige - a.school.prestige);
    const seat = queue.shift()!;
    const family: CoachFamily = seat.job === 'HEAD' ? 'PROGRAM' : familyOf(seat.job);
    const pool: CoachRecord[] = Object.values(world.coaches).filter((c) => {
      if (taken.has(c.id) || c.retired !== undefined) return false;
      const staff = staffById.get(c.id);
      if (staff) {
        if (!eligibleStaff(staff) || offers.length >= MAX_OFFERS_PER_YEAR) return false;
        if (staff.shielded && rng() < 0.7) return false;
        if (seat.job === 'HEAD') return ageOf(c, year) >= 28 && c.rating >= 66 && c.ambition >= 1;
        return true; // a position coach is offered a coordinator job; a coordinator a bigger one
      }
      if (c.worked && c.job.teamId === userSchool.id) return false; // your own staff who are not in the flow: never
      if (isFreeAgent(c)) return seat.job === 'HEAD' ? true : c.family === family;
      // a head coach at a smaller school moves up, never down
      const here = c.job.teamId ? schoolById.get(c.job.teamId) : undefined;
      return seat.job === 'HEAD' && !!here && here.prestige < seat.school.prestige - 8 && world.headOf[here.id] === c.id;
    });
    const sample: CoachRecord[] = [];
    const copy = [...pool];
    for (let i = 0; i < reach && copy.length; i++) sample.push(copy.splice(Math.floor(rng() * copy.length), 1)[0]);
    const fit = (c: CoachRecord): number => {
      const staff = staffById.get(c.id);
      let f = c.rating + rng() * 10 + (c.ambition - 1) * AMBITION_FIT + (c.loyalty === 0 ? 2 : 0);
      if (staff) {
        f += staff.success * 2 - GAP + (staff.blessed ? 4 : 0); // famous, winning coaches get picked; a long list of rivals keeps it rare
        if (staff.role === seat.job) f += 3;
        else if (familyOf(staff.role) === family) f += 1;
      }
      return f;
    };
    const best = sample.sort((a, b) => fit(b) - fit(a))[0];
    const key = `${seat.school.id}:${seat.job}`;
    if (settledSeats.has(key)) continue;
    settledSeats.add(key);
    let chosen = best;
    if (chosen && staffById.has(chosen.id)) {
      const e = staffById.get(chosen.id)!;
      const type: OfferType = seat.job === 'HEAD' ? 'HEAD_JOB' : e.role === seat.job ? 'BIGGER_JOB' : 'COORDINATOR';
      if (type === 'BIGGER_JOB' && seat.school.prestige <= userSchool.prestige) chosen = undefined as unknown as CoachRecord; // not a bigger job
      else {
        taken.add(chosen.id);
        offers.push({ id: `o${offers.length + 1}`, coachId: chosen.id, role: e.role, type, fromTeamId: seat.school.id, locality: localityOf(userSchool, seat.school), underContract: e.underContract });
        continue; // the seat waits for his answer (filled below if he stays)
      }
    }
    if (!chosen) chosen = makeInvented(world, rng, year, seat.job === 'HEAD' ? 'PROGRAM' : family);
    if (chosen) {
      const wasAt = chosen.job.teamId;
      taken.add(chosen.id);
      const wasHead = wasAt && world.headOf[wasAt] === chosen.id;
      if (wasHead && wasAt) {
        delete world.headOf[wasAt];
        const from = schoolById.get(wasAt);
        if (from) queue.push({ school: from, job: 'HEAD' });
      }
      placeCoach(chosen, seat.school, seat.job === 'HEAD' ? 'HEAD' : seat.job, year, wasHead ? 'PROMOTED' : 'HIRED');
      if (seat.job === 'HEAD') world.headOf[seat.school.id] = chosen.id;
      moves.push({ coachId: chosen.id, kind: wasHead ? 'MOVED_UP' : 'HIRED_FREE_AGENT', teamId: seat.school.id, teamName: seat.school.name, fromTeamId: wasAt ?? undefined });
    }
  }
  refillFreeAgents(world, year, rng);
  return { moves, offers };
}

function makeInvented(world: CoachWorld, rng: () => number, year: number, family: CoachFamily): CoachRecord {
  const c = makeCoach(world, rng, { season: year, family, age: 30 + Math.floor(rng() * 25) });
  world.coaches[c.id] = c;
  return c;
}

/**
 * The player's answer is in. He stays (the seat is filled from the pool) or he leaves for the school: the staff slot
 * opens, he becomes a free-agent-turned-employee elsewhere and former staff. Returns what the paper should say.
 */
export function applyAnswer(world: CoachWorld, offer: CoachOffer, school: WorldSchool, stayed: boolean, year: number, rng: () => number): { line: string } {
  const c = world.coaches[offer.coachId];
  const job = offer.type === 'HEAD_JOB' ? 'HEAD' : offer.role === 'OFFENSIVE_COORDINATOR' || offer.role === 'DEFENSIVE_COORDINATOR' ? offer.role : offer.role;
  if (!c) return { line: '' };
  if (stayed) {
    c.turnedDown = year;
    if (offer.type === 'HEAD_JOB' && !world.headOf[school.id]) {
      const fill = makeInvented(world, rng, year, 'PROGRAM');
      placeCoach(fill, school, 'HEAD', year);
      world.headOf[school.id] = fill.id;
    }
    return { line: `${fullName(c)} turned down ${school.name} to stay with your staff.` };
  }
  leaveStaff(world, c.id, year, 'LEFT');
  placeCoach(c, school, job, year, 'PROMOTED');
  if (offer.type === 'HEAD_JOB') world.headOf[school.id] = c.id;
  return { line: offer.type === 'HEAD_JOB' ? `${fullName(c)} is the new head coach at ${school.name}.` : `${fullName(c)} joins ${school.name}'s staff.` };
}

/** An input for the stay check from the world (seeded roll included). */
export function stayInputFor(world: CoachWorld, offer: CoachOffer, userSchool: WorldSchool, fromSchool: WorldSchool, year: number, bonus: number): StayInput | null {
  const c = world.coaches[offer.coachId];
  if (!c) return null;
  const w = c.worked?.[c.worked.length - 1];
  return {
    loyalty: c.loyalty,
    fromHere: !!c.hometown && c.hometown === userSchool.city,
    yearsHere: w ? Math.max(0, year - w.from + 1) : yearsCoaching(c, year) > 0 ? 1 : 0,
    offerType: offer.type,
    biggerProgram: fromSchool.prestige > userSchool.prestige,
    bonus,
    roll: stayRoll(c.id, year)
  };
}

export const offerSeed = (userTeamId: string, year: number) => `${userTeamId}:${year}:${hashString(userTeamId)}`;
