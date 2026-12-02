import { describe, it, expect, vi } from 'vitest';
import type { GameSaveRecord } from '../../services/db';

const saved: GameSaveRecord[] = [];
vi.mock('../../services/db', () => ({ persistSaveGame: vi.fn(async (record: GameSaveRecord) => void saved.push(record)) }));
import { useGameStore } from '../../store/gameStore';

/**
 * A save from before every class came from the team data: the original states' top classes had no class name, their
 * teams none either, and the background top classes neither. It loads as its state's top class and plays on.
 */
function asOldSave(record: GameSaveRecord): GameSaveRecord {
  const old = JSON.parse(JSON.stringify(record)) as GameSaveRecord;
  delete old.league!.className;
  delete old.league!.playoffRounds;
  old.leagueTeams!.forEach((t) => {
    delete t.className;
    t.classification = '6A'; // what every team stored before the expansion
  });
  old.nationalLeagues!.forEach((l) => {
    delete l.className;
    delete l.league.className;
    delete l.league.playoffRounds;
    l.teams.forEach((t) => delete t.className);
  });
  return old;
}

describe('A save from before every class came from the team data', () => {
  it('loads as its state top class, plays its playoffs on the class engine and starts the next season', async () => {
    const store = useGameStore;
    store.getState().newGame('MEDIUM', 'Georgia');
    store.getState().advanceWeek();
    const id = await store.getState().saveGame('Old save');
    const record = asOldSave(saved.find((r) => r.id === id)!);
    const userTeamId = store.getState().userTeamId;

    store.getState().newGame('EASY', 'Texas');
    store.getState().loadGame(record);
    let s = store.getState();
    expect(s.userTeamId).toBe(userTeamId);
    expect(s.league?.className).toBe('7A');
    expect(s.leagueTeams.every((t) => t.className === '7A')).toBe(true);
    expect(s.nationalLeagues.every((l) => l.className && l.league.className === l.className)).toBe(true);

    let guard = 0;
    while (!store.getState().isBanquetActive && guard++ < 40) store.getState().advanceWeek();
    s = store.getState();
    expect(s.isBanquetActive).toBe(true);
    expect(s.playoffBracket?.divisions.every((d) => d.championTeamId)).toBe(true);
    s.nationalLeagues.forEach((l) => expect(l.bracket?.divisions.every((d) => d.championTeamId), `${l.state} ${l.className}`).toBe(true));

    // The next season: the same league, its background world rebuilt from the team data
    guard = 0;
    while (store.getState().currentWeek !== 1 && guard++ < 40) {
      if (store.getState().isBanquetActive) store.getState().finishBanquet();
      else store.getState().advanceWeek();
    }
    s = store.getState();
    expect(s.currentYear).toBe(record.currentYear! + 1);
    expect(s.league?.className).toBe('7A');
    const ids = [...s.leagueTeams, ...s.nationalLeagues.flatMap((l) => l.teams)].map((t) => t.id);
    expect(ids.length - new Set(ids).size).toBe(0);
  }, 180_000);
});
