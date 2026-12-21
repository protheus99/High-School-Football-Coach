import { describe, it, expect } from 'vitest';
import { addRecord, recordOf, TOP_PER_RECORD, updateRecordBook } from '../recordBook';
import { emptyAlmanac, type RecordEntry } from '../almanac';
import { generateDistrictTeams } from '../../generators/rosterGenerator';
import { createEmptyPlayerStats } from '../playerStats';
import type { Player, Team } from '../../types/game';

const e = (v: number, pid: string, y = 2027, w?: number): RecordEntry => ({ v, pid, name: pid, teamId: 't', team: 'T', y, ...(w && { w }) });

describe('record book lists', () => {
  it('keeps the best three, best first, and drops a non-positive value', () => {
    let list: RecordEntry[] = [];
    [e(900, 'a'), e(1500, 'b'), e(1200, 'c'), e(1300, 'd'), e(0, 'z')].forEach((x) => (list = addRecord(list, x)));
    expect(list.map((x) => x.pid)).toEqual(['b', 'd', 'c']);
    expect(list).toHaveLength(TOP_PER_RECORD);
  });

  it('writing the same season twice does not make two entries', () => {
    let list = addRecord([], e(1000, 'a'));
    list = addRecord(list, e(1000, 'a'));
    expect(list).toHaveLength(1);
  });

  it('a career is one entry per player: a later total replaces the earlier one', () => {
    let list = addRecord([], e(1000, 'a', 2027), 'career');
    list = addRecord(list, e(2100, 'a', 2028), 'career');
    expect(list.map((x) => x.v)).toEqual([2100]);
  });
});

describe('the record book with floors, class scope and careers everywhere', () => {
  const make = () => {
    const [a, b] = generateDistrictTeams();
    const [c] = generateDistrictTeams();
    c.id = 'team_other_class'; // two calls to the generator give the same team ids
    c.roster.forEach((p, i) => (p.id = `other_${i}`));
    const star = (t: Team, stats: Partial<Player['stats']>, career?: Partial<Player['stats']>) => {
      const qb = t.roster.find((p) => p.position === 'QB')!;
      Object.assign(qb.stats, stats);
      if (career) qb.careerStats = { ...createEmptyPlayerStats(), ...career };
      return qb;
    };
    return { a, b, c, star };
  };
  const input = (a: Team, b: Team, c: Team) => ({ year: 2027, userTeamId: a.id, classTeams: [a, b], stateTeams: [a, b, c], everyone: [a, b, c] });

  it('keeps marks under the floor out and fills class, state and national levels', () => {
    const { a, b, c, star } = make();
    star(b, { passYards: 1500 }); // under the 2,000 season floor
    star(c, { passYards: 2600 }); // over it, but another class of the state
    const book = updateRecordBook(emptyAlmanac(2027, 'Texas:x'), input(a, b, c));
    const teams = (scope: 'class' | 'state' | 'national') => recordOf(book, scope, 'passYards', 'season').map((e) => e.teamId);
    expect(teams('class')).toEqual([]); // nothing in his class reached the floor
    expect(teams('state')).toEqual([c.id]);
    expect(teams('national')).toEqual([c.id]);
  });

  it('a career counts the seasons behind a player, in every league, and the next year replaces the same player', () => {
    const { a, b, c, star } = make();
    const kid = star(c, { passYards: 1800 }, { passYards: 3900 }); // 5,700 in all
    let book = updateRecordBook(emptyAlmanac(2027, 'Texas:x'), input(a, b, c));
    expect(recordOf(book, 'national', 'passYards', 'career')[0]).toMatchObject({ teamId: c.id, v: 5700 });
    kid.stats.passYards = 2100;
    const almanac = { ...emptyAlmanac(2027, 'Texas:x'), records: book };
    book = updateRecordBook(almanac, { ...input(a, b, c), year: 2028 });
    expect(recordOf(book, 'national', 'passYards', 'career').filter((e) => e.teamId === c.id)).toHaveLength(1);
    expect(recordOf(book, 'national', 'passYards', 'career')[0].v).toBe(6000);
  });
});
