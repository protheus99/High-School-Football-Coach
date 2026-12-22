import type { FeederProspect, Player } from '../types/game';
import { COACH_ROLES, HiredCoach } from './coachingStaff';
import { CoachWorld, fullName } from './coachWorld';
import { lastCard } from './coachReport';
import { contactProspect } from './feederEngine';
import { eligiblePromotions, roleTitle, coordinatorSeatFor, servedSeason } from './staffManagement';
import { FIRST_OFF_SEASON_WEEK } from './staffContracts';
import { LAST_REGULAR_SEASON_WEEK } from './scheduleEngine';
import type { PracticeIntensity } from './training';

// ---------------------------------------------------------------------------
// The staff meeting (Phase 6). A few times a season (MEETING_SLOTS) the staff asks ONE question: the most urgent
// thing it sees, with two or three choices. Every choice is free; the first is always "change nothing". A choice only
// reaches an existing lever (practice setting, one contact, a small grade nudge, a coach's loyalty). It never touches
// the game-day edge (cap +2.0) and never shows a rival's numbers. Pure: callers hand in state and apply the result.
// ---------------------------------------------------------------------------

export type MeetingKind = 'WEAR' | 'GRADES' | 'RECRUIT' | 'STAFF' | 'PROMOTE';

/** When meetings happen: each slot is open for its week and the next. Raise the count (or add slots) to meet more often. */
export const MEETING_SLOTS = [
  { id: 'camp', week: 6 },
  { id: 'midseason', week: 13 },
  { id: 'offseason', week: FIRST_OFF_SEASON_WEEK + 1 }
] as const;
export const MEETINGS_PER_YEAR = 3;
export const slotsInUse = () => MEETING_SLOTS.slice(0, MEETINGS_PER_YEAR);

export const GRADE_NUDGE = { table: 0.1, honor: 0.05, players: 3, nearMinimum: 0.3 } as const;

export interface MeetingChoice {
  id: string;
  label: string;
  detail: string;
}

export interface MeetingQuestion {
  key: string; // `${year}:${slot}`, so each meeting is answered once
  kind: MeetingKind;
  voice: string; // who raises it
  quote: string;
  choices: MeetingChoice[]; // 2 or 3, the first changes nothing
  refs: string[]; // player ids, a prospect id or a coach id the answer acts on
}

export interface MeetingLog {
  key: string;
  year: number;
  kind: MeetingKind;
  choice: string;
  result: string[];
}

export interface MeetingInput {
  year: number;
  week: number;
  staff: HiredCoach[];
  world: CoachWorld | null;
  roster: Player[];
  prospects: FeederProspect[];
  practice: PracticeIntensity;
  minGpa: number;
  log: MeetingLog[];
}

export const slotFor = (week: number) => slotsInUse().find((s) => week === s.week || week === s.week + 1) ?? null;
const inSeason = (week: number) => week >= 6 && week <= LAST_REGULAR_SEASON_WEEK + 3;
const surname = (name: string) => name.split(' ').slice(1).join(' ') || name;
const voiceOf = (staff: HiredCoach[], role: HiredCoach['role'], fallback: string) => {
  const c = staff.find((x) => x.role === role);
  return c ? `${c.name}, ${roleTitle(c.role).toLowerCase()}` : fallback;
};

/** Players the grades topic is about: within a third of a point of the minimum, closest first. */
export const nearMinimum = (roster: Player[], minGpa: number) =>
  roster.filter((p) => p.academics.gpa >= minGpa && p.academics.gpa < minGpa + GRADE_NUDGE.nearMinimum).sort((a, b) => a.academics.gpa - b.academics.gpa);

interface Candidate {
  urgency: number;
  q: Omit<MeetingQuestion, 'key'>;
}

/** The one question for this week, or null (no slot open, already answered, or nothing worth a meeting). */
export function meetingQuestion(i: MeetingInput): MeetingQuestion | null {
  const slot = slotFor(i.week);
  if (!slot) return null;
  const key = `${i.year}:${slot.id}`;
  if (i.log.some((l) => l.key === key)) return null;
  const found: Candidate[] = [];

  // 1. Wear: tired or hurt starters while practice is hard
  const starters = i.roster.filter((p) => p.depthChartTier === 1);
  const tired = starters.filter((p) => p.condition.seasonWear >= 60);
  const hurt = starters.filter((p) => p.condition.injuryStatus !== 'HEALTHY');
  if (inSeason(i.week) && (tired.length >= 3 || hurt.length >= 2) && (i.practice === 'FULL' || i.practice === 'LIMITED')) {
    const choices: MeetingChoice[] = [{ id: 'keep', label: 'Keep the plan', detail: 'Nothing changes.' }];
    if (i.practice === 'FULL') choices.push({ id: 'light', label: 'Light week', detail: 'Practice drops to Limited.' });
    choices.push({ id: 'film', label: 'Film day', detail: 'No practice this week: everyone recovers.' });
    found.push({ urgency: 85, q: { kind: 'WEAR', voice: voiceOf(i.staff, 'STRENGTH_CONDITIONING', 'Your trainer'), quote: `${tired.length >= 3 ? `${tired.length} starters are worn down` : `${hurt.length} starters are hurt`}. Do we ease off?`, choices, refs: [] } });
  }

  // 2. Grades: players close to the minimum
  const close = nearMinimum(i.roster, i.minGpa).slice(0, GRADE_NUDGE.players);
  if (close.length > 0 && inSeason(i.week))
    found.push({
      urgency: 80,
      q: {
        kind: 'GRADES',
        voice: voiceOf(i.staff, 'FOOTBALL_OPERATIONS', 'Your staff'),
        quote: `${close.map((p) => p.lastName).join(', ')} ${close.length === 1 ? 'is' : 'are'} close to the grade line. A little help now keeps ${close.length === 1 ? 'him' : 'them'} on the field.`,
        choices: [
          { id: 'leave', label: 'Leave it', detail: 'Nothing changes.' },
          { id: 'table', label: 'Study table', detail: `Grades up ${GRADE_NUDGE.table.toFixed(1)} for ${close.length === 1 ? 'him' : 'each of them'}.` },
          { id: 'honor', label: 'Pair with the honor roll', detail: `Grades up ${GRADE_NUDGE.honor.toFixed(2)} for ${close.length === 1 ? 'him' : 'each of them'}.` }
        ],
        refs: close.map((p) => p.id)
      }
    });

  // 3. Recruiting: a prospect still deciding while other schools are calling (no rival numbers)
  const open = i.prospects
    .filter((p) => p.interestScore >= 35 && p.interestScore < 80 && p.suitors.length > 0 && !(p.actionsThisWeek ?? []).length)
    .sort((a, b) => b.interestScore - a.interestScore)[0];
  if (open) {
    const posCoach = i.staff.find((c) => COACH_ROLES.find((r) => r.role === c.role)?.effects.some((e) => e.positions?.includes(open.projectedPosition) && c.effectIds.includes(e.id)));
    found.push({
      urgency: 60,
      q: {
        kind: 'RECRUIT',
        voice: posCoach ? `${posCoach.name}, ${roleTitle(posCoach.role).toLowerCase()}` : 'Your staff',
        quote: `${open.name} (${open.projectedPosition}) is still deciding, and other schools are calling. A word from you could matter.`,
        choices: [
          { id: 'leave', label: 'Leave it', detail: 'Nothing changes.' },
          { id: 'text', label: 'Quick text', detail: 'A short note: a small step up in interest.' },
          { id: 'call', label: 'Staff call', detail: 'A real call: a bigger step up in interest.' }
        ],
        refs: [open.id]
      }
    });
  }

  // 4. Staff matters: a Coach Point coach who has done well and wants a bigger job
  if (i.world) {
    const star = i.staff.find((c) => {
      const rec = c.coachId ? i.world!.coaches[c.coachId] : undefined;
      return !!rec && c.currency === 'CP' && rec.ambition === 2 && servedSeason(c, i.year, i.week) && lastCard(c.reportCards, c.role)?.verdict === 'ABOVE';
    });
    if (star) {
      const seat = coordinatorSeatFor(star.role);
      const choices: MeetingChoice[] = [
        { id: 'nothing', label: 'Say nothing', detail: 'Nothing changes.' },
        { id: 'thank', label: 'Thank him in public', detail: 'He feels valued and is likelier to stay.' }
      ];
      if (seat && !i.staff.some((c) => c.role === seat)) choices.push({ id: 'promise', label: 'Promise a look at the coordinator job', detail: 'He is likelier to stay. If the seat is still open next off-season and you have not moved him up, it costs you his goodwill.' });
      found.push({ urgency: 70, q: { kind: 'STAFF', voice: voiceOf(i.staff, 'FOOTBALL_OPERATIONS', 'Your staff'), quote: `${surname(star.name)} had a strong year and is ambitious. How do we handle that?`, choices, refs: [star.coachId!] } });
    }
  }

  // 5. Promotion ready: an open coordinator seat and a position coach ready for it
  const ready = eligiblePromotions(i.staff, i.year, i.week)[0];
  if (ready && i.week >= FIRST_OFF_SEASON_WEEK)
    found.push({
      urgency: 75,
      q: {
        kind: 'PROMOTE',
        voice: voiceOf(i.staff, 'FOOTBALL_OPERATIONS', 'Your staff'),
        quote: `The ${roleTitle(ready.to).toLowerCase()} seat is open, and ${ready.coach.name} is ready to move up from ${roleTitle(ready.from).toLowerCase()}.`,
        choices: [
          { id: 'later', label: 'Not now', detail: 'Nothing changes.' },
          { id: 'open', label: 'Open the promote page', detail: 'Choose his new effects.' }
        ],
        refs: [ready.from]
      }
    });

  const best = found.sort((a, b) => b.urgency - a.urgency)[0];
  return best ? { key, ...best.q } : null;
}

export interface MeetingOutcome {
  log: MeetingLog;
  practice?: PracticeIntensity;
  gpaChanges?: { playerId: string; to: number }[];
  prospect?: FeederProspect;
  loyalty?: { coachId: string; promised?: boolean };
  openPromote?: boolean;
}

/** What a choice does, as plain data the store applies. Returns null for an unknown choice. */
export function answerMeeting(q: MeetingQuestion, choiceId: string, year: number, i: Pick<MeetingInput, 'roster' | 'prospects' | 'practice' | 'staff'>): MeetingOutcome | null {
  const choice = q.choices.find((c) => c.id === choiceId);
  if (!choice) return null;
  const log = (result: string[]): MeetingLog => ({ key: q.key, year, kind: q.kind, choice: choice.label, result });
  const first = q.choices[0].id === choiceId;
  if (first) return { log: log(['Nothing changed.']) };
  if (q.kind === 'WEAR') {
    const practice: PracticeIntensity = choiceId === 'light' ? 'LIMITED' : 'NO_PRACTICE';
    return { log: log([`Practice this week: ${practice === 'LIMITED' ? 'Limited' : 'No practice'}.`]), practice };
  }
  if (q.kind === 'GRADES') {
    const amount = choiceId === 'table' ? GRADE_NUDGE.table : GRADE_NUDGE.honor;
    const changes = q.refs.flatMap((id) => {
      const p = i.roster.find((x) => x.id === id);
      return p ? [{ playerId: id, to: Math.min(4, Math.round((p.academics.gpa + amount) * 100) / 100), name: `${p.firstName} ${p.lastName}`, from: p.academics.gpa }] : [];
    });
    return { log: log(changes.map((c) => `${c.name}: grades ${c.from.toFixed(2)} → ${c.to.toFixed(2)}.`)), gpaChanges: changes.map(({ playerId, to }) => ({ playerId, to })) };
  }
  if (q.kind === 'RECRUIT') {
    const p = i.prospects.find((x) => x.id === q.refs[0]);
    if (!p) return null;
    const next = contactProspect(p, choiceId === 'call' ? 'CALL' : 'TEXT');
    return { log: log([`${p.name}: interest ${p.interestScore} → ${next.interestScore}.`]), prospect: next };
  }
  if (q.kind === 'STAFF') {
    const coach = i.staff.find((c) => c.coachId === q.refs[0]);
    const name = coach ? surname(coach.name) : 'The coach';
    return { log: log([choiceId === 'promise' ? `${name} took it to heart: he is likelier to stay.` : `${name} appreciated it: he is likelier to stay.`]), loyalty: { coachId: q.refs[0], promised: choiceId === 'promise' } };
  }
  return { log: log(['Opening the promote page.']), openPromote: true };
}

/** Next off-season: a promise not kept (the seat is still open and he was not moved up) costs his goodwill. Returns who lost it. */
export function settlePromises(world: CoachWorld, staff: HiredCoach[], year: number): string[] {
  const lost: string[] = [];
  Object.values(world.coaches).forEach((c) => {
    if (c.promisedYear === undefined || c.promisedYear >= year) return;
    const hired = staff.find((s) => s.coachId === c.id);
    const seat = hired && coordinatorSeatFor(hired.role);
    if (hired && seat && !staff.some((s) => s.role === seat)) {
      c.loyalty = Math.max(0, c.loyalty - 1) as 0 | 1 | 2;
      lost.push(fullName(c));
    }
    c.promisedYear = undefined;
  });
  return lost;
}
