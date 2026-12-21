import { describe, expect, it } from 'vitest';
import type { Player } from '../../types/game';
import type { PlayerSeasonRow, SeasonEntry } from '../almanac';
import { awardsOf, progression, seasonLines, tableColumns } from '../playerCard';
import { createEmptyPlayerStats } from '../playerStats';

const stats = (o: Partial<Player['stats']> = {}) => ({ ...createEmptyPlayerStats(), ...o });

const junior = (o: Partial<Player> = {}): Player =>
  ({ id: 'p1', position: 'QB', classYear: 'Junior', overallRating: 78, num: 7, heightIn: 74, weightLb: 190, stats: stats({ gamesPlayed: 5, passYards: 1284 }), ...o }) as Player;

const row = (y: number, cls: PlayerSeasonRow['cls'], ovr: number, s: PlayerSeasonRow['s'] = {}): PlayerSeasonRow => ({ y, cls, ovr, ovr0: ovr, tier: 1, s, h: 72, w: 170 });

describe('player card: Player Progression', () => {
  it('shows recorded years, this year live and dashes for the years to come', () => {
    const cols = progression(junior(), [row(2027, 'Fr', 61), row(2028, 'So', 70)]);
    expect(cols.map((c) => [c.cls, c.state, c.ovr, c.gain])).toEqual([
      ['FR', 'past', 61, undefined],
      ['SO', 'past', 70, 9],
      ['JR', 'now', 78, 8],
      ['SR', 'next', undefined, undefined]
    ]);
    expect(cols[2].weightLb).toBe(190);
  });

  it('leaves a year before the record started blank, with no gain from nothing', () => {
    const cols = progression(junior(), []);
    expect(cols[0]).toEqual({ cls: 'FR', state: 'past' });
    expect(cols[2].gain).toBeUndefined();
  });
});

describe('player card: season by season', () => {
  it('lists past seasons, this one and a single career row', () => {
    const p = junior({ careerStats: stats({ gamesPlayed: 21, passYards: 3482 }) });
    const lines = seasonLines(p, [row(2027, 'Fr', 61, { gamesPlayed: 8, passYards: 612 }), row(2028, 'So', 70, { gamesPlayed: 13, passYards: 2870 })], 2029);
    expect(lines.map((l) => l.label)).toEqual(['FR 2027', 'SO 2028', 'JR 2029', 'Career']);
    expect(lines[3].stats.passYards).toBe(612 + 2870 + 1284);
    expect(lines.filter((l) => l.total)).toHaveLength(1);
  });

  it('puts seasons from before the record into one Earlier line, so the career still adds up', () => {
    const p = junior({ careerStats: stats({ gamesPlayed: 21, passYards: 3482 }) });
    const lines = seasonLines(p, [row(2028, 'So', 70, { gamesPlayed: 13, passYards: 2870 })], 2029);
    expect(lines.map((l) => l.label)).toEqual(['Earlier', 'SO 2028', 'JR 2029', 'Career']);
    expect(lines[0].stats).toMatchObject({ gamesPlayed: 8, passYards: 612 });
    expect(lines[3].stats.passYards).toBe(3482 + 1284);
  });

  it("does not count this season's archived row twice after the banquet", () => {
    const lines = seasonLines(junior(), [row(2029, 'Jr', 78, { gamesPlayed: 5, passYards: 1284 })], 2029);
    expect(lines.map((l) => l.label)).toEqual(['JR 2029', 'Career']);
    expect(lines[1].stats.passYards).toBe(1284);
  });

  it('keeps linemen and punters to games played', () => {
    expect(tableColumns('OT').map((c) => c.label)).toEqual(['GP']);
    expect(tableColumns('QB').map((c) => c.label)).toEqual(['GP', 'YDS', 'TD', 'INT', 'RUSH', 'TD']);
  });
});

describe('player card: awards', () => {
  it('gives each award once with its years, newest first', () => {
    const season = (y: number, ...awards: string[]) => ({ y, awards: awards.map((award) => ({ award, playerId: 'p1' })) }) as unknown as SeasonEntry;
    expect(awardsOf({ seasons: [season(2027, 'ALL_STATE_1'), season(2028, 'ALL_STATE_1', 'MVP')] }, 'p1')).toEqual([
      { award: 'ALL_STATE_1', years: [2028, 2027] },
      { award: 'MVP', years: [2028] }
    ]);
  });
});

describe('player card: school records', () => {
  it('names each school record the player holds, with its value', async () => {
    const { schoolRecordsHeldBy } = await import('../../components/historyStyles');
    const entry = (pid: string, v: number) => ({ pid, v, name: 'A', teamId: 't', team: 'T', y: 2028 });
    const almanac = { records: { school: { rushYards: { season: [entry('p1', 1420)], career: [entry('p2', 3000)] }, tackles: { game: [entry('p1', 19)] } } } };
    expect(schoolRecordsHeldBy(almanac as never, 'p1')).toEqual([
      { label: 'Rushing yards, in a season', value: '1,420' },
      { label: 'Tackles, in a game', value: '19' }
    ]);
    expect(schoolRecordsHeldBy(almanac as never, 'nobody')).toEqual([]);
  });
});
