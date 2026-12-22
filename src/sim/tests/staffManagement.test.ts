import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { eliteStaff, effectSlots, HiredCoach, staffGameDayEdge } from '../coachingStaff';
import { priceOf } from '../staffContracts';
import { coordinatorEffects, coordinatorSeatFor, eligiblePromotions, promoteCoach, promotionProblem } from '../staffManagement';
import { addCardLine, buildCardLine, expectedFromLine, hasCard, lastCard, signalOf, verdictOf } from '../coachReport';
import { MEETING_SLOTS, MEETINGS_PER_YEAR, meetingQuestion, slotFor } from '../staffMeeting';
import { candidateToHired } from '../coachWorldGlue';

vi.mock('../../services/db', () => ({ persistSaveGame: vi.fn(async () => undefined) }));
import { useGameStore } from '../../store/gameStore';

const coach = (role: HiredCoach['role'], rating: number, extra: Partial<HiredCoach> = {}): HiredCoach => ({ role, name: 'Sam Reed', rating, effectIds: [], hiredSeason: 2025, currency: rating >= 71 ? 'DUCATS' : 'CP', ...extra });
const pick = (to: Parameters<typeof coordinatorEffects>[0], n: number) => coordinatorEffects(to).slice(0, n).map((e) => e.id);

describe('Promotion rules', () => {
  it('only offense and defense position coaches have a coordinator seat', () => {
    expect(coordinatorSeatFor('QUARTERBACKS')).toBe('OFFENSIVE_COORDINATOR');
    expect(coordinatorSeatFor('SAFETIES')).toBe('DEFENSIVE_COORDINATOR');
    ['SPECIAL_TEAMS', 'STRENGTH_CONDITIONING', 'FOOTBALL_OPERATIONS', 'JV_HEAD_COACH'].forEach((r) => expect(coordinatorSeatFor(r as HiredCoach['role'])).toBeNull());
  });

  it('is only into an open seat, after a season, with the staff window open', () => {
    const lb = coach('LINEBACKERS', 68);
    expect(eligiblePromotions([lb], 2026, 3)).toHaveLength(1);
    expect(eligiblePromotions([lb, coach('DEFENSIVE_COORDINATOR', 80)], 2026, 3)).toHaveLength(0);
    expect(eligiblePromotions([coach('LINEBACKERS', 68, { hiredSeason: 2026 })], 2026, 3)).toHaveLength(0);
    expect(eligiblePromotions([lb], 2026, 12)).toHaveLength(0); // locked in season
  });

  it('keeps price, grade, contract and currency; picks come from the coordinator list with the right count', () => {
    for (const rating of [58, 68, 74, 88, 97]) {
      const lb = coach('LINEBACKERS', rating, { contractEndSeason: 2027, paidThroughSeason: 2026 });
      const slots = effectSlots(rating);
      expect(promotionProblem(lb, 'DEFENSIVE_COORDINATOR', pick('DEFENSIVE_COORDINATOR', slots))).toBeNull();
      const next = promoteCoach([lb], 'LINEBACKERS', pick('DEFENSIVE_COORDINATOR', slots), 2026)!;
      const moved = next[0];
      expect(moved.role).toBe('DEFENSIVE_COORDINATOR');
      expect(priceOf(moved)).toEqual(priceOf(lb));
      expect(moved).toMatchObject({ rating, currency: lb.currency, contractEndSeason: 2027, paidThroughSeason: 2026, promotedFrom: 'LINEBACKERS' });
      expect(moved.effectIds).toHaveLength(slots);
    }
  });

  it('rejects too many, too few, foreign and repeated picks', () => {
    const lb = coach('LINEBACKERS', 63); // C: 1 slot
    expect(promoteCoach([lb], 'LINEBACKERS', pick('DEFENSIVE_COORDINATOR', 2), 2026)).toBeNull();
    expect(promoteCoach([lb], 'LINEBACKERS', [], 2026)).toBeNull();
    expect(promoteCoach([lb], 'LINEBACKERS', ['play_caller'], 2026)).toBeNull();
    const a = coach('LINEBACKERS', 88);
    const id = pick('DEFENSIVE_COORDINATOR', 1)[0];
    expect(promoteCoach([a], 'LINEBACKERS', [id, id], 2026)).toBeNull();
  });

  it('never beats the staff cap: the best coach in every coordinator seat stays at or under +2.0', () => {
    const elite = eliteStaff().filter((c) => !['OFFENSIVE_COORDINATOR', 'DEFENSIVE_COORDINATOR'].includes(c.role));
    let staff: HiredCoach[] = elite.map((c) => ({ ...c, hiredSeason: 2025 }));
    (['QUARTERBACKS', 'LINEBACKERS'] as const).forEach((from) => {
      const c = staff.find((x) => x.role === from)!;
      const to = coordinatorSeatFor(from)!;
      const best = [...coordinatorEffects(to)].sort((a, b) => (b.gameDayEdge ?? 0) - (a.gameDayEdge ?? 0)).slice(0, effectSlots(c.rating)).map((e) => e.id);
      staff = promoteCoach(staff, from, best, 2026)!;
    });
    expect(staffGameDayEdge(staff)).toBeLessThanOrEqual(2);
  });
});

describe('Report card measures', () => {
  it('signals use margins and the verdict is the sum', () => {
    expect(signalOf(30, 26, 2.5, true)).toBe(1);
    expect(signalOf(20, 26, 2.5, false)).toBe(1); // fewer points allowed
    expect(signalOf(27, 26, 2.5)).toBe(0);
    expect(verdictOf([1, 1, 0])).toBe('ABOVE');
    expect(verdictOf([1, 0, 0])).toBe('EVEN');
    expect(verdictOf([-1, -1, 0])).toBe('BELOW');
  });

  it('expected points follow the class line', () => {
    const pts = [60, 65, 70, 75, 80].map((x) => ({ x, y: x / 3 }));
    expect(expectedFromLine(pts, 72)).toBeCloseTo(24, 5);
    expect(expectedFromLine([{ x: 1, y: 5 }], 99)).toBe(5);
  });
});

describe('Report card from a real team', () => {
  it('builds a first-season card (small sample), keeps five seasons and gives support roles none', () => {
    useGameStore.getState().newScenarioGame('OPEN', 'Maryland', 'Quince Orchard', 'Tester', 5);
    const s = useGameStore.getState();
    const team = s.leagueTeams.find((t) => t.id === s.userTeamId)!;
    team.record.wins = 6;
    team.record.losses = 4;
    team.record.pointsFor = 250;
    team.record.pointsAgainst = 200;
    const oc = buildCardLine('OFFENSIVE_COORDINATOR', 2026, team, s.leagueTeams)!;
    expect(oc.early).toBe(true);
    expect(oc.a[0]).toBe(25);
    expect([1, 0, -1]).toContain(oc.s[0]);
    expect(buildCardLine('LINEBACKERS', 2026, team, s.leagueTeams)!.a[1]).toBeNull(); // no earlier card: no change to show
    expect(hasCard('STRENGTH_CONDITIONING')).toBe(false);
    let cards = addCardLine(undefined, oc);
    for (let y = 2027; y < 2033; y++) cards = addCardLine(cards, { ...oc, year: y });
    expect(cards).toHaveLength(5);
    expect(lastCard(cards, 'OFFENSIVE_COORDINATOR')!.year).toBe(2032);
  });
});

describe('Staff meeting', () => {
  it('has 2 to 3 slots a year, each open for two weeks', () => {
    expect(MEETINGS_PER_YEAR).toBeLessThanOrEqual(3);
    expect(MEETING_SLOTS.length).toBeGreaterThanOrEqual(2);
    expect(slotFor(MEETING_SLOTS[0].week)).not.toBeNull();
    expect(slotFor(MEETING_SLOTS[0].week + 1)).not.toBeNull();
    expect(slotFor(3)).toBeNull();
  });

  it('asks nothing outside a slot and never touches the game-day edge', () => {
    const src = readFileSync('src/sim/staffMeeting.ts', 'utf8');
    expect(src).not.toMatch(/fridayEdgeDelta|staffGameDayEdge|GAME_DAY_LEVEL_CAP/);
  });

  it('asks one question with free choices, first changes nothing, through the store', () => {
    useGameStore.getState().newScenarioGame('OPEN', 'Maryland', 'Quince Orchard', 'Tester', 5);
    const s = useGameStore.getState();
    const team = s.leagueTeams.find((t) => t.id === s.userTeamId)!;
    // make the tired-starters topic fire in midseason
    team.roster.filter((p) => p.depthChartTier === 1).slice(0, 4).forEach((p) => (p.condition.seasonWear = 80));
    useGameStore.setState({ currentWeek: MEETING_SLOTS[1].week, practiceIntensity: 'FULL', staffMeetings: [] });
    const q = useGameStore.getState().currentMeeting();
    expect(q).not.toBeNull();
    expect(q!.choices.length).toBeGreaterThanOrEqual(2);
    expect(q!.choices.length).toBeLessThanOrEqual(3);
    expect(q!.choices[0].detail).toMatch(/Nothing changes/);
    const cp = useGameStore.getState().coachPoints;
    const out = useGameStore.getState().answerStaffMeeting('film');
    expect(out).not.toBeNull();
    expect(useGameStore.getState().practiceIntensity).toBe('NO_PRACTICE');
    expect(useGameStore.getState().coachPoints).toBe(cp); // free
    expect(useGameStore.getState().currentMeeting()).toBeNull(); // answered: no second question this slot
    expect(useGameStore.getState().staffMeetings).toHaveLength(1);
  });

  it('promoting through the store keeps price and contract, adds loyalty and a history note', () => {
    useGameStore.getState().newScenarioGame('OPEN', 'Maryland', 'Quince Orchard', 'Tester', 5);
    useGameStore.setState({ coachPoints: 5000, currentWeek: 3 });
    const s = useGameStore.getState();
    const c = s.candidatesForRole('LINEBACKERS').map((x) => candidateToHired(x, 'LINEBACKERS')).find((x) => x.currency === 'CP')!;
    expect(s.hireCoach(c, 2, false)).toBeNull();
    const hired = useGameStore.getState().coachingStaff.find((x) => x.role === 'LINEBACKERS')!;
    useGameStore.setState({ currentYear: useGameStore.getState().currentYear + 1 });
    const slots = effectSlots(hired.rating);
    const before = useGameStore.getState().coachWorld!.coaches[hired.coachId!].loyalty;
    expect(useGameStore.getState().promoteStaffCoach('LINEBACKERS', pick('DEFENSIVE_COORDINATOR', slots))).toBeNull();
    const st = useGameStore.getState();
    const moved = st.coachingStaff.find((x) => x.role === 'DEFENSIVE_COORDINATOR')!;
    expect(moved.coachId).toBe(hired.coachId);
    expect(priceOf(moved)).toEqual(priceOf(hired));
    expect(st.coachWorld!.coaches[hired.coachId!].loyalty).toBe(Math.min(2, before + 1));
    expect(st.coachWorld!.coaches[hired.coachId!].notes.some((n) => n.kind === 'PROMOTED')).toBe(true);
    expect(st.coachingStaff.find((x) => x.role === 'LINEBACKERS')).toBeUndefined();
  });

  it('meetingQuestion returns null when the log already holds the slot', () => {
    const q = meetingQuestion({ year: 2026, week: 6, staff: [], world: null, roster: [], prospects: [], practice: 'FULL', minGpa: 2, log: [{ key: '2026:camp', year: 2026, kind: 'WEAR', choice: 'x', result: [] }] });
    expect(q).toBeNull();
  });
});
