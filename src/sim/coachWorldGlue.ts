import type { Team } from '../types/game';
import type { NewsArticle } from './newsEngine';
import { CoachRole, coachGrade, effectSlots, HiredCoach, COACH_ROLES } from './coachingStaff';
import { settleKind, hiringCurrency } from './staffContracts';
import {
  applyDrift,
  buildCoachWorld,
  Candidate,
  CoachId,
  CoachRecord,
  CoachWorld,
  effectsFor,
  familyOf,
  fullName,
  hashString,
  hireCurrencyOf,
  makeCoach,
  retireOld,
  seededRng,
  upgradeStaff,
  WorldSchool,
  yearlyUpdate
} from './coachWorld';
import { applyAnswer, CoachOffer, MAX_OFFERS_PER_YEAR, offerSeed, resolveStay, runMarket, StaffEntry, stayInputFor, bonusOptions } from './coachOffers';
import { priceOf } from './staffContracts';

// ---------------------------------------------------------------------------
// Glue between the coach world and the game's teams and staff (kept out of the store so it can be tested).
// ---------------------------------------------------------------------------

export const schoolOf = (t: Team): WorldSchool => ({
  id: t.id,
  name: t.name,
  city: t.city,
  state: t.state,
  districtId: t.districtId,
  prestige: t.prestige,
  wins: t.record.wins,
  losses: t.record.losses
});

/** The coach world for a save: built from the class's teams when missing; staff of old saves get records. */
export function ensureCoachWorld(world: CoachWorld | null, teams: Team[], userTeamId: string, staff: HiredCoach[], year: number): { world: CoachWorld; staff: HiredCoach[] } {
  const user = teams.find((t) => t.id === userTeamId);
  const rng = seededRng(`world:${userTeamId}:${year}`);
  const w =
    world ??
    buildCoachWorld(
      teams.filter((t) => t.id !== userTeamId).map((t) => ({ ...schoolOf(t), headCoachName: t.staff.headCoachName })),
      year,
      rng
    );
  const needs = staff.some((c) => !c.coachId || !w.coaches[c.coachId]);
  return { world: w, staff: needs && user ? upgradeStaff(w, staff, schoolOf(user), year, rng) : staff };
}

/** What a hired coach becomes when his contract is up: his waiting drift applied (the price follows in his own currency). Pure. */
export function renewalOf(c: HiredCoach, world: CoachWorld | null): HiredCoach {
  const rec = c.coachId ? world?.coaches[c.coachId] : undefined;
  if (!rec || !rec.drift) return c;
  const rating = Math.max(50, Math.min(99, Math.round(c.rating + rec.drift)));
  if (rating === c.rating) return c;
  const info = COACH_ROLES.find((r) => r.role === c.role)!;
  const slots = effectSlots(rating);
  const kept = c.effectIds.slice(0, slots);
  const extra = info.effects.map((e) => e.id).filter((id) => !kept.includes(id));
  const effectIds = [...kept, ...extra].slice(0, slots);
  const next: HiredCoach = { ...c, rating, effectIds, signedGrade: coachGrade(rating) };
  next.currency = c.currency === 'DUCATS' && priceOf(next).currency === 'CP' ? 'CP' : c.currency;
  return next;
}

/** "Rising" or "Slipping" for the staff card, from the waiting drift. */
export function trendOf(c: HiredCoach, world: CoachWorld | null): 'Rising' | 'Slipping' | null {
  const r = renewalOf(c, world);
  return r.rating > c.rating && coachGrade(r.rating) !== coachGrade(c.rating) ? 'Rising' : r.rating < c.rating && coachGrade(r.rating) !== coachGrade(c.rating) ? 'Slipping' : null;
}

/** Make a hiring card into a hired coach (coach id, the currency fixed now, the grade signed). */
export function candidateToHired(c: Candidate, role: CoachRole): HiredCoach {
  return { role, name: fullName(c.record), rating: c.rating, effectIds: c.effectIds, coachId: c.record.id, currency: hireCurrencyOf(c.record), signedGrade: coachGrade(c.rating) };
}

/** A recommended replacement ("Recommended by ..."): one extra card at the grade of the coach who left. */
export function recommendedCandidate(role: CoachRole, rating: number, by: string, seed: string, season: number): Candidate {
  const rng = seededRng(`rec:${seed}:${role}`);
  const scratch = { next: hashString(`rec:${seed}:${role}`) % 1000000 } as unknown as CoachWorld;
  const record = makeCoach(scratch, rng, { season, family: familyOf(role), rating, age: 28 + Math.floor(rng() * 20) });
  record.id = `r${hashString(`${seed}:${role}`).toString(36)}`;
  const effectIds = effectsFor(record, role, rng);
  return { record, rating, effectIds, isNew: true, former: false, recommendedBy: by } as Candidate & { recommendedBy: string };
}

export interface CarouselOutcome {
  offers: CoachOffer[];
  news: NewsArticle[];
  headChanged: string[]; // school ids whose head coach changed
}

const article = (id: string, headline: string, content: string): NewsArticle => ({ id, week: 1, outlet: 'TOWN_JOURNAL', headline, content, impactSentiment: 'NEUTRAL' });

/**
 * The first off-season week: ratings move, the old retire, the market fills every vacancy and your Coach Point
 * coaches may be picked. Mutates the world; returns the offers and a few news lines (only moves that touch your
 * former staff, plus your own coaches' offers are never named: fog of war).
 */
export function runCarousel(world: CoachWorld, teams: Team[], userTeamId: string, staff: HiredCoach[], year: number): CarouselOutcome {
  const user = teams.find((t) => t.id === userTeamId);
  if (!user) return { offers: [], news: [], headChanged: [] };
  const rng = seededRng(`year:${userTeamId}:${year}`);
  const byId = new Map(teams.map((t) => [t.id, t]));
  const staffIds = new Set<CoachId>(staff.flatMap((c) => (c.coachId ? [c.coachId] : [])));
  const headsBefore = { ...world.headOf };
  yearlyUpdate(world, year, rng, staffIds, (teamId) => {
    const t = byId.get(teamId);
    return t ? { wins: t.record.wins, losses: t.record.losses } : undefined;
  });
  retireOld(world, year, rng, staffIds);
  const entries: StaffEntry[] = staff.flatMap((c) =>
    c.coachId
      ? [
          {
            coachId: c.coachId,
            role: c.role,
            currency: (c.currency ?? hiringCurrency(c.rating)) as 'CP' | 'DUCATS',
            seasonsServed: year - (c.hiredSeason ?? year) + 1,
            blessed: world.coaches[c.coachId]?.blessedYear === year,
            shielded: (world.coaches[c.coachId]?.offerShieldUntil ?? -1) >= year,
            nextPaid: (c.paidThroughSeason ?? year) > year,
            underContract: settleKind(c, year) === 'PAYMENT',
            success: user.record.wins > user.record.losses ? 1 : 0.5
          }
        ]
      : []
  );
  const result = runMarket({ world, schools: teams.map(schoolOf), userSchool: schoolOf(user), year, staff: entries, seed: offerSeed(userTeamId, year) });
  const headChanged = Object.keys(world.headOf).filter((id) => world.headOf[id] !== headsBefore[id]);
  const news: NewsArticle[] = [];
  // Former staff on other sidelines make the paper
  result.moves
    .filter((m) => m.kind === 'MOVED_UP' || m.kind === 'HIRED_FREE_AGENT')
    .forEach((m) => {
      const c = world.coaches[m.coachId];
      if (c?.worked?.length && m.teamName && world.headOf[m.teamId ?? ''] === c.id)
        news.push(article(`news_coach_${year}_${c.id}`, `${fullName(c)} Named Head Coach at ${m.teamName}`, `${fullName(c)}, who served on your staff, takes over the ${m.teamName} program.`));
    });
  return { offers: result.offers.slice(0, MAX_OFFERS_PER_YEAR), news, headChanged };
}

export interface AnswerOutcome {
  ok: boolean;
  why?: string;
  stayed: boolean;
  charged: number;
  line: string;
  offers: CoachOffer[];
}

/** The player answers an offer with a bonus. Pure about the store: returns what to charge and the updated offers. */
export function answerCoachOffer(world: CoachWorld, offers: CoachOffer[], offerId: string, bonus: number, wishWell: boolean, teams: Team[], userTeamId: string, staff: HiredCoach[], coachPoints: number, year: number): AnswerOutcome {
  const offer = offers.find((o) => o.id === offerId);
  const user = teams.find((t) => t.id === userTeamId);
  const from = offer ? teams.find((t) => t.id === offer.fromTeamId) : undefined;
  const hired = offer ? staff.find((c) => c.coachId === offer.coachId) : undefined;
  if (!offer || offer.answer || !user || !from || !hired) return { ok: false, why: 'This offer is already answered.', stayed: true, charged: 0, line: '', offers };
  if (hired.currency === 'DUCATS') return { ok: false, why: 'This coach is not in the offer flow.', stayed: true, charged: 0, line: '', offers };
  const season = priceOf(hired).amount;
  const allowed = bonusOptions(season);
  const b = allowed.includes(bonus) ? bonus : 0;
  if (b > coachPoints) return { ok: false, why: 'Not enough Coach Points for that bonus.', stayed: true, charged: 0, line: '', offers };
  const input = stayInputFor(world, offer, schoolOf(user), schoolOf(from), year, b);
  // Wish well / give a blessing: he goes, nothing charged. Hold to the contract: always works and is free.
  const verdict = wishWell ? { stays: false, charged: 0 } : offer.underContract ? { stays: true, charged: 0 } : input ? resolveStay(input, 'CP', season) : null;
  if (!verdict) return { ok: false, why: 'No record for this coach.', stayed: true, charged: 0, line: '', offers };
  const { line } = applyAnswer(world, offer, schoolOf(from), verdict.stays, year, seededRng(`answer:${offer.id}:${year}`));
  const next = offers.map((o) => (o.id === offer.id ? { ...o, answer: { bonus: b, stayed: verdict.stays } } : o));
  return { ok: true, stayed: verdict.stays, charged: verdict.charged, line, offers: next };
}

/** Renew a coach: his drift is applied to his record when the contract is up. Returns the renewed hired coach. */
export function commitRenewal(world: CoachWorld | null, c: HiredCoach, year: number): HiredCoach {
  if (settleKind(c, year) !== 'RENEWAL') return c;
  const next = renewalOf(c, world);
  if (world && c.coachId) applyDrift(world, c.coachId);
  const rec = c.coachId ? world?.coaches[c.coachId] : undefined;
  if (rec) rec.effectsByRole = { ...rec.effectsByRole, [c.role]: next.effectIds };
  return next;
}

export type { CoachRecord };
