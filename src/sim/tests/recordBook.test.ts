import { describe, it, expect } from 'vitest';
import { addRecord, TOP_PER_RECORD } from '../recordBook';
import type { RecordEntry } from '../almanac';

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
