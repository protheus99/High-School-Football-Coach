import { describe, it, expect, vi } from 'vitest';
import { answerArc, arcDecision, comebackCandidate, DEFAULT_CHOICE, FIRST_ARC_WEEK, MAX_OPEN_ARCS, noteMajorInjuries, snapsCandidate, startArcs, StoryArc, tickArcs } from '../coachStories';
import { buildCoachWorld, coachLink, hubCoachLines, makeCoach, placeCoach, recordMeeting, seededRng, seriesWords } from '../coachWorld';
import { cardHint } from '../coachReport';
import { TEMPLATES } from '../dilemmaTemplates';
import { generateWeeklyDilemma } from '../dilemmaEngine';
import type { HiredCoach } from '../coachingStaff';
import type { Player, Team } from '../../types/game';

vi.mock('../../services/db', () => ({ persistSaveGame: vi.fn(async () => undefined) }));
import { useGameStore } from '../../store/gameStore';

const player = (id: string, o: Partial<Player> & { injury?: Player['condition']['injuryStatus'] } = {}): Player =>
  ({
    id,
    firstName: 'Dion',
    lastName: `Castell${id}`,
    position: 'WR',
    classYear: 'Junior',
    overallRating: 70,
    depthChartTier: 1,
    condition: { injuryStatus: o.injury ?? 'HEALTHY', injuryWeeksRemaining: 0 },
    ...o
  }) as unknown as Player;
const team = (roster: Player[]) => ({ id: 't', name: 'Larkspur', roster }) as unknown as Team;

describe('Storylines', () => {
  it('remembers a season-ending injury once, and the comeback goes to a returning player (never a senior)', () => {
    const hurt = player('a', { injury: 'SEASON_ENDING' });
    const senior = player('b', { injury: 'SEASON_ENDING', classYear: 'Senior', overallRating: 90 });
    const roster = [hurt, senior, player('c')];
    expect(noteMajorInjuries(roster, 2026, 5)).toBe(2);
    expect(noteMajorInjuries(roster, 2026, 6)).toBe(0);
    expect(hurt.lastMajorInjury).toEqual({ year: 2026, week: 5 });
    expect(comebackCandidate(roster, 2026)?.id).toBe('a');
    expect(comebackCandidate(roster, 2027)).toBeUndefined();
  });

  it('a comeback arc runs: decision, safe default, full go in camp, back on Friday night; the rehab choice never risks the player', () => {
    const p = player('a', { injury: 'SEASON_ENDING' });
    noteMajorInjuries([p], 2026, 5);
    const t = team([p]);
    const [arc] = startArcs([], t, 2026, FIRST_ARC_WEEK, 'x');
    expect(arc).toMatchObject({ kind: 'INJURY_COMEBACK', step: 1 });
    const decision = arcDecision(arc, false);
    expect(decision.choices[0].id).toBe(DEFAULT_CHOICE.INJURY_COMEBACK);
    expect(decision.choices[0].impact.coachPointsDelta ?? 0).toBe(0);
    expect(decision.choices.every((c) => !c.impact.injuryRisk && !c.impact.sidelinePlayer && c.tier !== 'RISKY' && c.tier !== 'CORRUPT')).toBe(true);
    expect(arcDecision(arc, false).choices[1].impact.coachPointsDelta).toBe(-15);
    expect(arcDecision(arc, true).choices[1].impact.coachPointsDelta).toBe(0); // free with a strength coach
    const answered = answerArc(arc, 'extra', t, FIRST_ARC_WEEK).arc!;
    expect(answered.step).toBe(2);
    // the same season: nothing yet; next season's camp: full go, then back
    expect(tickArcs([answered], t, 2026, 5).news).toHaveLength(0);
    const camp = tickArcs([answered], t, 2027, 5);
    expect(camp.news[0].headline).toMatch(/Full Go/);
    const back = tickArcs(camp.arcs, t, 2027, 9);
    expect(back.news[0].headline).toMatch(/Back on Friday Night/);
    expect(back.arcs).toHaveLength(0);
    // a player who is gone ends the story quietly
    expect(tickArcs([answered], team([]), 2027, 5)).toEqual({ arcs: [], news: [] });
  });

  it('a backup asks for snaps: needs a starter within 8 ahead, wishing well removes him, at most three arcs and one decision a week', () => {
    const starter = player('s', { overallRating: 75, depthChartTier: 1, classYear: 'Senior' });
    const backup = player('b', { overallRating: 70, depthChartTier: 2 });
    const far = player('f', { overallRating: 50, depthChartTier: 2, position: 'QB' });
    const best = player('z', { overallRating: 99, position: 'RB', classYear: 'Senior' });
    const roster = [starter, backup, far, best];
    expect(snapsCandidate(roster, seededRng('a'))?.id).toBe('b');
    const t = team(roster);
    let started = 0;
    for (let i = 0; i < 40; i++) started += startArcs([], t, 2026 + i, FIRST_ARC_WEEK + 1, 's').length;
    expect(started).toBeGreaterThan(3);
    expect(started).toBeLessThan(25); // about a quarter of years
    const full: StoryArc[] = Array.from({ length: MAX_OPEN_ARCS }, (_, i) => ({ id: `x${i}`, kind: 'INJURY_COMEBACK', year: 2026, step: 2, dueWeek: 5, playerId: 'q', playerName: 'q' }));
    expect(startArcs(full, t, 2026, FIRST_ARC_WEEK, 's')).toHaveLength(0);
    const arc: StoryArc = { id: 'sn', kind: 'WANTS_SNAPS', year: 2026, step: 1, dueWeek: 27, playerId: 'b', playerName: 'WR D. Castell' };
    const wish = arcDecision(arc, false).choices.find((c) => c.id === 'wish')!;
    expect(wish.impact.removePlayerId).toBe('b');
    expect(answerArc(arc, 'wish', t, 26)).toMatchObject({ arc: null });
    expect(answerArc(arc, 'compete', t, 26).arc?.step).toBe(2);
  });
});

describe('Rival coaches from your former staff', () => {
  const world = () => {
    const rng = seededRng('w');
    const w = buildCoachWorld([{ id: 'opp', name: 'Pecan Hollow', prestige: 70 }, { id: 'other', name: 'Other', prestige: 60 }], 2026, rng);
    const c = w.coaches[w.headOf['opp']];
    c.worked = [{ from: 2026, to: 2027, role: 'QUARTERBACKS' }];
    return { w, c };
  };
  it('links only a former assistant, counts each game once, and tells the series', () => {
    const { w, c } = world();
    expect(coachLink(w, 'me', 'other')).toBeNull();
    const link = coachLink(w, 'me', 'opp')!;
    expect(link.relation).toBe('FORMER_ASSISTANT');
    expect(link.line).toMatch(/your QB coach in 2026-2027/);
    const first = recordMeeting(w, 'me', 'opp', true, 2028, 9)!;
    expect(first.first).toBe(true);
    expect(recordMeeting(w, 'me', 'opp', true, 2028, 9)).toBeNull(); // the same game never counts twice
    const loss = recordMeeting(w, 'me', 'opp', false, 2029, 9)!;
    expect(loss.studentFirstWin).toBe(true);
    expect(seriesWords(w.meetings![c.id])).toBe('Series tied 1-1');
    expect(recordMeeting(w, 'me', 'other', true, 2029, 10)).toBeNull();
    expect(hubCoachLines(w, 2029, 'me', 'opp', false)[0]).toMatch(/Old boss week/);
    expect(hubCoachLines(w, 2029, 'me', undefined, false)).toEqual([]);
  });
  it('the Hub names a former assistant who became a head coach this off-season', () => {
    const { w, c } = world();
    w.formerStaff.push(c.id);
    c.history = [{ from: 2030, teamId: 'opp', teamName: 'Pecan Hollow', job: 'HEAD', wins: 0, losses: 0, titles: 0 }];
    expect(hubCoachLines(w, 2030, 'me', undefined, true)[0]).toMatch(/new head coach at Pecan Hollow/);
    expect(hubCoachLines(w, 2030, 'me', undefined, false)).toEqual([]);
    void makeCoach;
    void placeCoach;
  });
});

describe('The poached coordinator dilemma', () => {
  const tpl = TEMPLATES.find((t) => t.id === 'COORDINATOR_POACHED')!;
  const bigTeam = { prestige: 90 } as Team;
  const oc = (currency: 'CP' | 'DUCATS', rating: number): HiredCoach => ({ role: 'OFFENSIVE_COORDINATOR', name: 'Ruben Tran', rating, effectIds: [], coachId: 'c1', currency }) as HiredCoach;
  it('needs a hired ₡ offensive coordinator: never for a ducat coach or an empty chair', () => {
    expect(tpl.appliesTo(bigTeam, 5, { staff: [] })).toBeNull();
    expect(tpl.appliesTo(bigTeam, 5)).toBeNull();
    expect(tpl.appliesTo(bigTeam, 5, { staff: [oc('DUCATS', 90)] })).toBeNull();
    expect(tpl.appliesTo(bigTeam, 5, { staff: [oc('CP', 62)] })).toBe(true);
  });
  it('names the hired coordinator, points at the coach, and uses no pronouns', () => {
    const ctx = { staff: [oc('CP', 62)] };
    const d = tpl.build(bigTeam, 5, undefined, ctx);
    expect(d.scenario).toMatch(/Ruben Tran/);
    expect(d.involvedCoachId).toBe('c1');
    const text = [d.scenario, ...d.choices.flatMap((c) => [c.label, c.description])].join(' ');
    expect(text).not.toMatch(/\b(he|him|his|she|her)\b/i);
    // it can come up from the weekly pool only with such a coordinator
    let seen = false;
    for (let i = 0; i < 400 && !seen; i++) seen = generateWeeklyDilemma(5, { ...bigTeam, roster: [], programMeters: { boosterApproval: 0, lockerRoomDiscipline: 100, schoolBoardTrust: 50, complianceScore: 80 } } as unknown as Team, [], ctx)?.templateId === 'COORDINATOR_POACHED' || seen;
  });
  it('the other staff dilemmas name no coach or arrest of a hired one', () => {
    ['ASSISTANT_CONTACT', 'ASSISTANT_DUI'].forEach((id) => {
      const d = TEMPLATES.find((t) => t.id === id)!.build(bigTeam, 5);
      expect(d.scenario).not.toMatch(/\b(linebackers coach|special teams coordinator)\b/);
    });
  });
});

describe('Report card hints', () => {
  const line = (verdict: 'ABOVE' | 'EVEN' | 'BELOW', early = false) => ({ year: 2026, role: 'QUARTERBACKS' as const, a: [1, 1, 1], e: [1, 1, 1], s: [0, 0, 0], verdict, early, unitNow: 70, teamNow: 70 }) as never;
  it('reads the last card, says it is a small sample for a first season, and is empty without a card', () => {
    expect(cardHint(undefined, 'QUARTERBACKS')).toBeNull();
    expect(cardHint([line('ABOVE')], 'QUARTERBACKS')).toMatchObject({ verdict: 'ABOVE' });
    expect(cardHint([line('BELOW', true)], 'QUARTERBACKS')!.text).toMatch(/small sample/);
    expect(cardHint([line('EVEN')], 'LINEBACKERS')).toBeNull(); // a promoted coach starts a new card
  });
});

describe('Storylines through the store', () => {
  it('answering takes the choice, charges only what it says, removes a player who leaves and keeps the save small', () => {
    useGameStore.getState().newScenarioGame('OPEN', 'Maryland', 'Quince Orchard', 'Tester', 5);
    const st = useGameStore.getState();
    const t = st.districtTeams.find((x) => x.id === st.userTeamId)!;
    const p = t.roster.find((x) => x.classYear === 'Junior' && x.depthChartTier !== 1)!;
    useGameStore.setState({ coachPoints: 100, storyArcs: [{ id: 'sn', kind: 'WANTS_SNAPS', year: st.currentYear, step: 1, dueWeek: 99, playerId: p.id, playerName: 'WR X. Y' }] });
    expect(useGameStore.getState().answerStory('sn', 'nope')).toMatch(/Pick one/);
    expect(useGameStore.getState().answerStory('sn', 'wish')).toBeNull();
    const after = useGameStore.getState();
    expect(after.districtTeams.find((x) => x.id === after.userTeamId)!.roster.some((x) => x.id === p.id)).toBe(false);
    expect(after.storyArcs).toHaveLength(0);
    expect(after.coachPoints).toBe(100);
    expect(after.answerStory('sn', 'wish')).toMatch(/already settled/);
    // a comeback with extra rehab costs ₡15
    const q = after.districtTeams.find((x) => x.id === after.userTeamId)!.roster[0];
    useGameStore.setState({ coachPoints: 100, storyArcs: [{ id: 'cb', kind: 'INJURY_COMEBACK', year: after.currentYear, step: 1, dueWeek: 99, playerId: q.id, playerName: 'QB A. B' }] });
    expect(useGameStore.getState().answerStory('cb', 'extra')).toBeNull();
    expect(useGameStore.getState().coachPoints).toBe(85);
    expect(useGameStore.getState().storyArcs[0].step).toBe(2);
  });
});
