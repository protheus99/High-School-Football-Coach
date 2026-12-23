import { describe, it, expect, vi } from 'vitest';
import type { GameSaveRecord } from '../../services/db';

const saved: GameSaveRecord[] = [];
vi.mock('../../services/db', () => ({ persistSaveGame: vi.fn(async (record: GameSaveRecord) => void saved.push(record)) }));
import { useGameStore, preseasonWorld } from '../../store/gameStore';
import { buildGoals } from '../preseason';
import { weeklyCpIncome } from '../coachPoints';

const store = useGameStore;
const clear = () => {
  let g = 0;
  while (store.getState().activeDilemma && g++ < 5) store.getState().resolveDilemma(store.getState().activeDilemma!.choices[0]);
};
const user = () => store.getState().leagueTeams.find((t) => t.id === store.getState().userTeamId)!;

/** Goals that are met whatever happens (target 0), a Big year so the boosters' approval moves too. */
function setSureGoals() {
  const s = store.getState();
  const goals = buildGoals(preseasonWorld(s), s.currentYear, 'big', 'ineligible', { lastYearWins: null, lastYearGpa: null });
  const wish = (w: (typeof goals.pledge.wishes)[number], reward: number) => ({ ...w, kind: 'wins' as const, target: 0, reward });
  store.getState().setSeasonGoals({
    ...goals,
    admin: [{ kind: 'wins', target: 0, label: 'Win at least 0 games' }, { kind: 'program', programKind: 'ineligible', target: 0, label: 'Keep them in class' }],
    pledge: { ...goals.pledge, wishes: [wish(goals.pledge.wishes[0], 100), wish(goals.pledge.wishes[1], 100), wish(goals.pledge.wishes[2], 150)] }
  });
}

describe('Goal payouts at the banquet', () => {
  it('pays coach points, board support and booster approval once, and keeps that through a save and reload', async () => {
    store.getState().newGame('MEDIUM', 'Georgia');
    while (store.getState().currentWeek < 3) {
      clear();
      store.getState().advanceWeek();
    }
    clear();
    setSureGoals();
    // Play up to the last week before the banquet
    let guard = 0;
    while (guard++ < 40) {
      clear();
      const nextIsBanquet = store.getState().playoffBracket?.isPlayoffsActive === false;
      if (nextIsBanquet || store.getState().isBanquetActive) break;
      const before = store.getState();
      // One week before the banquet is the state final week: stop when only the final week is left
      if (before.currentWeek >= 23) break;
      store.getState().advanceWeek();
      if (store.getState().isBanquetActive) break;
    }
    // If the team went out of the playoffs early the banquet may already be open: then the settlement has happened in that advance
    const goalsBefore = store.getState().seasonGoals!;
    expect(goalsBefore.settled || !store.getState().isBanquetActive).toBe(true);
    // Save just before the banquet's advance when it is still ahead, and reload from it
    if (!store.getState().isBanquetActive) {
      const id = await store.getState().saveGame('before the banquet');
      const record = JSON.parse(JSON.stringify(saved.find((r) => r.id === id)!)) as GameSaveRecord;
      store.getState().newGame('EASY', 'Texas');
      store.getState().loadGame(record);
      expect(store.getState().seasonGoals?.settled).toBe(false);
      expect(store.getState().goalHistory).toHaveLength(0);
    }
    const t0 = user();
    t0.programMeters.boosterApproval = 50; // away from the 100 cap so the change shows
    t0.programMeters.schoolBoardTrust = 50;
    const cp0 = store.getState().coachPoints;
    const board0 = t0.programMeters.schoolBoardTrust;
    guard = 0;
    while (!store.getState().isBanquetActive && guard++ < 10) {
      clear();
      store.getState().advanceWeek();
    }
    const s = store.getState();
    expect(s.isBanquetActive).toBe(true);
    const result = s.seasonGoals!.result!;
    expect(s.seasonGoals!.settled).toBe(true);
    expect(result.cp).toBe(100 + 100 + 100 + 100 + 150);
    expect(result.boosterApproval).toBe(4);
    expect(result.boardSupport).toBe(10);
    // Coach points: the settled amount plus that week's ordinary income (allowance, board, win bonus), and nothing more
    const ordinary = s.coachPoints - cp0 - result.cp;
    expect(ordinary).toBeGreaterThanOrEqual(80);
    expect(ordinary).toBeLessThanOrEqual(150);
    // Board and booster approval moved by the settled amounts (the board also reacts to the last game: -2 to +3)
    const t1 = user();
    expect(t1.programMeters.boosterApproval).toBe(54);
    expect(t1.programMeters.schoolBoardTrust - board0 - result.boardSupport).toBeGreaterThanOrEqual(-2);
    expect(t1.programMeters.schoolBoardTrust - board0 - result.boardSupport).toBeLessThanOrEqual(3);
    expect(s.goalHistory).toHaveLength(1);
    expect(s.goalHistory[0]).toMatchObject({ year: s.currentYear, met: 5, set: 5, tier: 'big' });

    // Reload the banquet itself: nothing is paid or recorded again
    const id = await store.getState().saveGame('at the banquet');
    const record = JSON.parse(JSON.stringify(saved.find((r) => r.id === id)!)) as GameSaveRecord;
    const cpAtBanquet = s.coachPoints;
    store.getState().newGame('EASY', 'Texas');
    store.getState().loadGame(record);
    let r = store.getState();
    expect(r.coachPoints).toBe(cpAtBanquet);
    expect(r.goalHistory).toHaveLength(1);
    expect(r.seasonGoals?.settled).toBe(true);
    expect(r.seasonGoals?.result?.cp).toBe(result.cp);
    expect(user().programMeters.boosterApproval).toBe(54);
    // Leaving the banquet pays the ordinary weekly income only (a reload opens the off-season, not the banquet), and nothing settles again
    const year = r.currentYear;
    if (r.isBanquetActive) {
      store.getState().finishBanquet();
      r = store.getState();
      expect(r.coachPoints - cpAtBanquet).toBe(weeklyCpIncome(r.currentWeek, r.coachTalents, user().programMeters.schoolBoardTrust));
    }
    guard = 0;
    while (store.getState().currentYear === year && guard++ < 20) {
      clear();
      store.getState().advanceWeek();
    }
    expect(store.getState().goalHistory).toHaveLength(1);
    expect(store.getState().seasonGoals?.result?.cp).toBe(result.cp);
    expect(user().programMeters.boosterApproval).toBeLessThanOrEqual(54);
  });
});
