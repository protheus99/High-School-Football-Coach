import { describe, it, expect, vi } from 'vitest';

vi.mock('../../services/db', () => ({ persistSaveGame: vi.fn(async () => undefined) }));
import { useGameStore, preseasonWorld } from '../../store/gameStore';
import { buildGoals } from '../preseason';
import { weeklyCpIncome } from '../coachPoints';
import type { PledgeTier } from '../seasonGoals';

const store = useGameStore;

describe('Season goals reach coach points in a real season', () => {
  it('pays the weekly pledge from week 4, settles at the banquet and records the season', () => {
    store.getState().newGame('MEDIUM', 'Georgia');
    let guard = 0;
    while (store.getState().currentWeek < 3 && guard++ < 10) store.getState().advanceWeek();
    expect(store.getState().currentWeek).toBe(3);
    const s0 = store.getState();
    const goals = buildGoals(preseasonWorld(s0), s0.currentYear, 'big' as PledgeTier, 'ineligible', { lastYearWins: null, lastYearGpa: null });
    expect(goals.pledge.wishes.length).toBe(3);
    // Goals that are met whatever happens, so the banquet payout is certain
    const rigged = { ...goals, admin: [{ kind: 'wins' as const, target: 0, label: 'Win at least 0 games' }], pledge: { ...goals.pledge, wishes: [{ ...goals.pledge.wishes[0], kind: 'wins' as const, target: 0, reward: 100 }, ...goals.pledge.wishes.slice(1).map((w) => ({ ...w, kind: 'wins' as const, target: 0 }))] } };
    store.getState().setSeasonGoals(rigged);

    const before = store.getState().coachPoints;
    store.getState().advanceWeek(); // arrives at week 4
    const s1 = store.getState();
    const board = s1.leagueTeams.find((t) => t.id === s1.userTeamId)!.programMeters.schoolBoardTrust;
    const staffPay = s1.coachPoints - before - 15 - weeklyCpIncome(4, s1.coachTalents, board);
    expect(staffPay).toBeGreaterThanOrEqual(0); // allowance + the pledge's 15 (staff pay is the only other thing)
    expect(staffPay).toBeLessThan(50);

    // The pledge stops after week 23, and the banquet pays the goals
    let pledgeWeeks = 1;
    let settled = false;
    guard = 0;
    while (!settled && guard++ < 40) {
      if (store.getState().isBanquetActive) break;
      const cpBefore = store.getState().coachPoints;
      store.getState().advanceWeek();
      const st = store.getState();
      if (st.isBanquetActive) {
        expect(st.seasonGoals?.settled).toBe(true);
        expect(st.seasonGoals?.result?.cp).toBe(100 + 100 + 100 + 150);
        expect(st.coachPoints - cpBefore).toBeGreaterThanOrEqual(550);
        expect(st.goalHistory).toHaveLength(1);
        expect(st.goalHistory[0].met).toBe(st.goalHistory[0].set);
        settled = true;
      } else if (st.currentWeek <= 23) pledgeWeeks++;
    }
    expect(settled).toBe(true);
    expect(pledgeWeeks).toBeGreaterThan(15);
  });

  it('offers every school in the league the full list of wishes', () => {
    store.getState().newGame('MEDIUM', 'Georgia');
    const s = store.getState();
    for (const team of s.leagueTeams)
      for (const [tier, count] of [['solid', 2], ['big', 3]] as const)
        expect(buildGoals(preseasonWorld({ ...s, userTeamId: team.id }), s.currentYear, tier, 'ineligible', { lastYearWins: null, lastYearGpa: null }).pledge.wishes, team.name).toHaveLength(count);
  });

  it('gives a coach who never set goals Stay the course at week 4', () => {
    store.getState().newGame('MEDIUM', 'Georgia');
    while (store.getState().currentWeek < 3) store.getState().advanceWeek();
    expect(store.getState().seasonGoals).toBeNull();
    store.getState().advanceWeek();
    const g = store.getState().seasonGoals;
    expect(g?.pledge.tier).toBe('stay');
    expect(g?.admin.length).toBeGreaterThanOrEqual(2);
  });
});
