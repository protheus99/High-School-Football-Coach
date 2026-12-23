import { describe, it, expect, vi } from 'vitest';

vi.mock('../../services/db', () => ({ persistSaveGame: vi.fn(async () => undefined) }));
import { useGameStore, preseasonWorld } from '../../store/gameStore';
import { userGoalGames } from '../preseason';
import { SLOT_WEEKS, withinEaseLimit, FAIR_MAX, FAIR_MIN, EASE_LIMIT, candidatesFor, changeableWeeks, scheduleExpectedWins, strengthLabel } from '../scheduleChoice';

const store = useGameStore;

/** Every team plays at most one game in a week, across every list. */
function checkSchedules() {
  const s = store.getState();
  const games = new Map<string, (typeof s.seasonSchedule)[number]>();
  [...s.seasonSchedule, ...s.interstateGames, ...s.nationalLeagues.flatMap((l) => l.schedule)].forEach((g) => games.set(g.gameId, g));
  const busy = new Set<string>();
  const meetings = new Set<string>();
  for (const g of games.values()) {
    for (const id of [g.homeTeamId, g.awayTeamId]) {
      const key = `${g.week}|${id}`;
      expect(busy.has(key), `${id} twice in week ${g.week}`).toBe(false);
      busy.add(key);
    }
    if (g.week <= 10) {
      const pair = [g.homeTeamId, g.awayTeamId].sort().join('|');
      expect(meetings.has(pair), `${pair} meet twice`).toBe(false);
      meetings.add(pair);
    }
  }
}

describe('Choosing non-district games', () => {
  it('labels strength by the rating gap', () => {
    expect([5, 2, 0, -2, -6].map(strengthLabel)).toEqual(['Much stronger', 'Stronger', 'Even', 'Weaker', 'Much weaker']);
  });

  it('swaps two games in the same week, keeps every schedule valid, stays fair, and can be taken back', () => {
    store.getState().newGame('MEDIUM', 'Georgia');
    while (store.getState().currentWeek < 3) store.getState().advanceWeek();
    const s0 = store.getState();
    const world = preseasonWorld(s0);
    const weeks = changeableWeeks(world);
    expect(weeks).toContain(8);
    const dealt = scheduleExpectedWins(world);
    const before = JSON.stringify(s0.interstateGames.map((g) => g.gameId).sort());
    let booked = 0;
    for (const week of weeks) {
      const { will, wont } = candidatesFor(preseasonWorld(store.getState()), week);
      will.forEach((c) => {
        expect(c.chance).toBeGreaterThanOrEqual(FAIR_MIN);
        expect(c.chance).toBeLessThanOrEqual(FAIR_MAX);
      });
      wont.forEach((d) => expect(d.reason.length).toBeGreaterThan(0));
      // Until one game is booked, take the hardest: a middle pick can be refused as too easy in every week
      const pick = will[booked ? Math.floor(will.length / 2) : 0];
      if (!pick) continue;
      const before = store.getState();
      const wasDealt = userGoalGames(preseasonWorld(before)).find((x) => x.week === week)!.chance;
      const allowed = withinEaseLimit(preseasonWorld(before), before.preseason?.swaps ?? [], wasDealt, pick);
      store.getState().bookGame(week, pick.team.id);
      const s = store.getState();
      const g = [...s.seasonSchedule, ...s.interstateGames].find((x) => x.week === week && (x.homeTeamId === s.userTeamId || x.awayTeamId === s.userTeamId))!;
      // A pick that would make the schedule too easy is refused and nothing changes
      expect([g.homeTeamId, g.awayTeamId].includes(pick.team.id)).toBe(allowed);
      checkSchedules();
      if (allowed) booked++;
    }
    expect(booked).toBeGreaterThan(0);
    // The three picks together never make the schedule more than 0.5 expected wins easier than dealt
    expect(scheduleExpectedWins(preseasonWorld(store.getState()))).toBeLessThanOrEqual(dealt + EASE_LIMIT + 1e-6);
    // Taking every pick back restores the schedule exactly
    for (const week of SLOT_WEEKS) store.getState().resetGame(week);
    checkSchedules();
    expect(JSON.stringify(store.getState().interstateGames.map((g) => g.gameId).sort())).toBe(before);
    expect(scheduleExpectedWins(preseasonWorld(store.getState()))).toBeCloseTo(dealt, 6);
  });

  it('the game fees are set when the season opens, and paid win or lose', () => {
    store.getState().newGame('MEDIUM', 'Georgia');
    while (store.getState().currentWeek < 7) {
      const s = store.getState();
      if (s.activeDilemma) s.resolveDilemma(s.activeDilemma.choices[0]);
      store.getState().advanceWeek();
    }
    store.getState().advanceWeek(); // arrives at week 8: the schedule locks
    const s = store.getState();
    expect(s.preseason?.fees).toBeDefined();
    // Fees are what the games step showed: from the table, for non-district games in weeks 8 to 10, at most three
    const entries = Object.entries(s.preseason!.fees!);
    expect(entries.length).toBeLessThanOrEqual(3);
    for (const [gameId, fee] of entries) {
      const g = [...s.seasonSchedule, ...s.interstateGames].find((x) => x.gameId === gameId)!;
      expect([25, 50, 100, 150]).toContain(fee);
      expect(g.isDistrictGame).toBe(false);
      expect(SLOT_WEEKS).toContain(g.week);
    }
    // Playing week 8 pays the fee for that game
    const cp = s.coachPoints;
    const week8 = Object.entries(s.preseason!.fees!).find(([id]) => [...s.seasonSchedule, ...s.interstateGames].find((x) => x.gameId === id)?.week === 8);
    if (s.activeDilemma) s.resolveDilemma(s.activeDilemma.choices[0]);
    store.getState().advanceWeek();
    if (week8) expect(store.getState().coachPoints - cp).toBeGreaterThanOrEqual(week8[1]);
  });
});
