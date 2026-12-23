import { describe, it, expect, vi } from 'vitest';
import type { GameSaveRecord } from '../../services/db';

const saved: GameSaveRecord[] = [];
vi.mock('../../services/db', () => ({ persistSaveGame: vi.fn(async (record: GameSaveRecord) => void saved.push(record)) }));
import { useGameStore } from '../../store/gameStore';

describe('Phase 5 save fields', () => {
  it('loads a save without them unchanged and plays on', async () => {
    const store = useGameStore;
    store.getState().newGame('MEDIUM', 'Georgia');
    store.getState().advanceWeek();
    const id = await store.getState().saveGame('Before phase 5');
    const old = JSON.parse(JSON.stringify(saved.find((r) => r.id === id)!)) as GameSaveRecord;
    delete old.preseason;
    delete old.seasonGoals;
    delete old.goalHistory;
    delete old.bigYearLockedSeason;
    const before = store.getState();
    const { coachPoints, currentWeek, userTeamId } = before;

    store.getState().newGame('EASY', 'Texas');
    store.getState().loadGame(old);
    const s = store.getState();
    expect(s.preseason).toBeNull();
    expect(s.seasonGoals).toBeNull();
    expect(s.goalHistory).toEqual([]);
    expect(s.bigYearLockedSeason).toBeUndefined();
    expect(s.coachPoints).toBe(coachPoints);
    expect(s.currentWeek).toBe(currentWeek);
    expect(s.userTeamId).toBe(userTeamId);
    store.getState().advanceWeek();
    expect(store.getState().currentWeek).toBe(currentWeek + 1);
  });

  it('keeps the fields when they are present', async () => {
    const store = useGameStore;
    store.getState().newGame('MEDIUM', 'Georgia');
    store.setState({ preseason: { year: 2027, stepsDone: [1, 2] }, goalHistory: [{ year: 2026, school: 'X', expectedWins: 5.5, wins: 7, met: 2, set: 3, tier: 'solid' }], bigYearLockedSeason: 2028 });
    const id = await store.getState().saveGame('With phase 5');
    const record = JSON.parse(JSON.stringify(saved.find((r) => r.id === id)!)) as GameSaveRecord;
    store.getState().newGame('EASY', 'Texas');
    store.getState().loadGame(record);
    const s = store.getState();
    expect(s.preseason).toEqual({ year: 2027, stepsDone: [1, 2] });
    expect(s.goalHistory).toHaveLength(1);
    expect(s.bigYearLockedSeason).toBe(2028);
  });
});
