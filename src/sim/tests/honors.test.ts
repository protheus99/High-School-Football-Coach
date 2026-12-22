import { describe, it, expect, vi } from 'vitest';
import type { GameSaveRecord } from '../../services/db';

const saved: GameSaveRecord[] = [];
vi.mock('../../services/db', () => ({ persistSaveGame: vi.fn(async (record: GameSaveRecord) => void saved.push(record)) }));
import { useGameStore } from '../../store/gameStore';
import { HONOR_DEFS, honorLabel } from '../honors';

describe('Awards at the banquet', () => {
  it('names a winner for every award at the class and district level, plus a National Player of the Year', () => {
    const store = useGameStore;
    store.getState().newGame('MEDIUM', 'Georgia');
    while (!store.getState().isBanquetActive) store.getState().advanceWeek();
    const s = store.getState();
    const honors = s.seasonAwards?.honors ?? [];
    expect(honors.length).toBeGreaterThan(20);

    const key = (h: (typeof honors)[number]) => `${h.level}:${h.award}`;
    expect(new Set(honors.map(key)).size).toBe(honors.length); // one winner per award and level

    const national = honors.filter((h) => h.level === 'national');
    expect(national.map((h) => h.award)).toEqual(['NATIONAL_POY']);
    ['CLASS_POY', 'GUNSLINGER', 'WORKHORSE', 'HAMMER', 'SIDELINE'].forEach((id) => expect(honors.some((h) => h.level === 'class' && h.award === id), id).toBe(true));
    expect(honors.some((h) => h.level === 'district' && h.award === 'DISTRICT_MVP')).toBe(true);
    // a district award never shares its stored name with the class award (a player's card lists each once)
    honors.filter((h) => h.level === 'district' && h.award !== 'DISTRICT_MVP').forEach((h) => expect(h.award.startsWith('D_')).toBe(true));

    // Every award id is on the list with a label, the position awards go to the right positions
    honors.forEach((h) => expect(honorLabel(h.award), h.award).toBeTruthy());
    const at = (id: string) => honors.filter((h) => h.award === id || h.award === 'D_' + id).map((h) => h.pos);
    at('GUNSLINGER').forEach((p) => expect(p).toBe('QB'));
    at('WORKHORSE').forEach((p) => expect(p).toBe('RB'));
    at('GOLDEN_TOE').forEach((p) => expect(p).toBe('K'));
    at('THUMPER').forEach((p) => expect(p).toBe('LB'));
    honors.filter((h) => h.coach).forEach((h) => expect(h.playerId.startsWith('coach:')).toBe(true));

    // They go into the almanac with the season
    const entry = s.almanac.seasons[s.almanac.seasons.length - 1];
    expect(entry.awards.filter((a) => a.level && a.award !== 'ALL_AMERICAN').length).toBe(honors.length);
    expect(HONOR_DEFS.map((d) => d.id)).toContain('FIELD_GENERAL');
  }, 300000);
});
