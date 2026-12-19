import { describe, it, expect, vi, afterEach } from 'vitest';
import type { Player, PlayerClass, Position } from '../../types/game';
import { generateCompleteTeamRoster } from '../../generators/rosterGenerator';
import { BODY_SHAPES, bodyFor, derivedNumber, fillRosterBios, formatHeight, growPlayer, pickNumber, planNumberChange, playerBio } from '../playerBio';
import { graduateAndProgress } from '../offseasonEngine';
import { DEPTH_TEMPLATE } from '../depthChart';

const POSITIONS = Object.keys(DEPTH_TEMPLATE) as Position[];
const CLASSES: PlayerClass[] = ['Freshman', 'Sophomore', 'Junior', 'Senior'];
const ids = (n: number) => Array.from({ length: n }, (_, i) => `ply_1790000000000_${i + 1}`);

/** The numbers each position may wear (the rule in the plan). */
const NUMBER_RULES: Record<Position, [number, number][]> = {
  QB: [[1, 19]],
  K: [[1, 19]],
  P: [[1, 19]],
  RB: [[1, 49]],
  CB: [[1, 49]],
  S: [[1, 49]],
  WR: [[1, 19], [80, 89]],
  TE: [[80, 89], [40, 49], [30, 39]],
  LB: [[40, 59], [30, 39]],
  OT: [[50, 79]],
  OG: [[50, 79]],
  C: [[50, 79]],
  DE: [[50, 79], [90, 99]],
  DT: [[50, 79], [90, 99]]
};
const inRanges = (n: number, ranges: [number, number][]) => ranges.some(([lo, hi]) => n >= lo && n <= hi);

afterEach(() => vi.restoreAllMocks());

describe('height and weight fit the position', () => {
  it.each(POSITIONS)('%s: every class year stays inside the position range', (pos) => {
    const shape = BODY_SHAPES[pos];
    ids(1500).forEach((id) =>
      CLASSES.forEach((cls) => {
        const { heightIn, weightLb } = bodyFor(id, pos, cls);
        expect(Number.isInteger(heightIn) && Number.isInteger(weightLb)).toBe(true);
        expect(heightIn).toBeGreaterThanOrEqual(shape.h[2] - 3);
        expect(heightIn).toBeLessThanOrEqual(shape.h[3]);
        expect(weightLb).toBeGreaterThanOrEqual(shape.wFloor);
        expect(weightLb).toBeLessThanOrEqual(shape.w[3]);
      })
    );
  });

  it('the owner examples: offensive linemen are 240-330 lb (seniors 255+) and quarterbacks 165-225 lb', () => {
    (['OT', 'OG', 'C'] as Position[]).forEach((pos) =>
      ids(2000).forEach((id) => {
        CLASSES.forEach((cls) => {
          const w = bodyFor(id, pos, cls).weightLb;
          expect(w).toBeGreaterThanOrEqual(235);
          expect(w).toBeLessThanOrEqual(330);
        });
        expect(bodyFor(id, pos, 'Senior').weightLb).toBeGreaterThanOrEqual(255);
      })
    );
    ids(2000).forEach((id) => CLASSES.forEach((cls) => expect(bodyFor(id, 'QB', cls).weightLb).toBeGreaterThanOrEqual(165)));
    ids(2000).forEach((id) => CLASSES.forEach((cls) => expect(bodyFor(id, 'QB', cls).weightLb).toBeLessThanOrEqual(225)));
  });

  it('linemen are heavier than backs and the positions differ on average', () => {
    const avg = (pos: Position) => ids(800).reduce((s, id) => s + bodyFor(id, pos, 'Senior').weightLb, 0) / 800;
    expect(avg('OT')).toBeGreaterThan(avg('LB') + 50);
    expect(avg('DT')).toBeGreaterThan(avg('DE'));
    expect(avg('LB')).toBeGreaterThan(avg('CB') + 20);
  });

  it('players grow by class year and never shrink', () => {
    ids(800).forEach((id) =>
      POSITIONS.forEach((pos) => {
        const bodies = CLASSES.map((cls) => bodyFor(id, pos, cls));
        for (let i = 1; i < bodies.length; i++) {
          expect(bodies[i].heightIn).toBeGreaterThanOrEqual(bodies[i - 1].heightIn);
          expect(bodies[i].weightLb).toBeGreaterThanOrEqual(bodies[i - 1].weightLb);
        }
      })
    );
    // and a senior is heavier than a freshman for most players
    const heavier = ids(400).filter((id) => bodyFor(id, 'QB', 'Senior').weightLb > bodyFor(id, 'QB', 'Freshman').weightLb).length;
    expect(heavier).toBeGreaterThan(380);
  });

  it('is a function of the id alone, and never touches the shared random stream', () => {
    const random = vi.spyOn(Math, 'random');
    const first = ids(50).map((id) => [bodyFor(id, 'WR', 'Junior'), derivedNumber(id, 'WR')]);
    const roster: Player[] = [];
    fillRosterBios(roster);
    expect(ids(50).map((id) => [bodyFor(id, 'WR', 'Junior'), derivedNumber(id, 'WR')])).toEqual(first);
    expect(random).not.toHaveBeenCalled();
  });

  it('formats a height', () => {
    expect(formatHeight(74)).toBe(`6'2"`);
    expect(formatHeight(69)).toBe(`5'9"`);
  });
});

describe('jersey numbers', () => {
  it.each(POSITIONS)('%s: his own numbers first', (pos) => {
    ids(500).forEach((id) => expect(inRanges(derivedNumber(id, pos), NUMBER_RULES[pos])).toBe(true));
  });

  it('a generated roster has a unique number for every player, inside the position rules', () => {
    for (let i = 0; i < 200; i++) {
      const roster = generateCompleteTeamRoster(0);
      const nums = roster.map((p) => p.num);
      expect(nums.every((n) => n !== undefined)).toBe(true);
      expect(new Set(nums).size).toBe(roster.length);
      roster.forEach((p) => {
        expect(inRanges(p.num!, NUMBER_RULES[p.position]), `${p.position} #${p.num}`).toBe(true);
        expect(p.heightIn).toBeDefined();
        expect(p.weightLb).toBeDefined();
      });
    }
  });

  it('never gives out a retired number', () => {
    const retired = new Set([7, 12, 72, 85]);
    for (let i = 0; i < 10; i++) {
      const roster = generateCompleteTeamRoster(0);
      roster.forEach((p) => delete p.num);
      fillRosterBios(roster, retired);
      expect(roster.some((p) => retired.has(p.num!))).toBe(false);
      expect(new Set(roster.map((p) => p.num)).size).toBe(roster.length);
    }
    // and a full position falls through to the next numbers rather than a retired one
    const taken = new Set(Array.from({ length: 19 }, (_, i) => i + 1));
    expect(inRanges(pickNumber('x', 'QB', taken)!, [[20, 99]])).toBe(true);
  });

  it('a number is his for his whole career: kept through a new year, a refill and a growth', () => {
    const roster = generateCompleteTeamRoster(0);
    const team = { roster, staff: { strengthCoach: { conditioningRating: 70 } } } as never;
    const before = new Map(roster.map((p) => [p.id, p.num]));
    const heights = new Map(roster.map((p) => [p.id, p.heightIn!]));
    const left = graduateAndProgress(team, 0);
    const stayed = (team as { roster: Player[] }).roster;
    expect(left.every((p) => p.classYear === 'Senior')).toBe(true);
    stayed.forEach((p) => {
      expect(p.num).toBe(before.get(p.id));
      expect(p.heightIn!).toBeGreaterThanOrEqual(heights.get(p.id)!);
    });
    fillRosterBios(stayed);
    stayed.forEach((p) => expect(p.num).toBe(before.get(p.id)));
  });

  it('a player added later gets a free number and nobody else changes', () => {
    const roster = generateCompleteTeamRoster(0);
    const before = new Map(roster.map((p) => [p.id, p.num]));
    const newcomer = { ...roster[0], id: 'ply_new_1', position: 'QB' as Position };
    delete newcomer.num;
    roster.push(newcomer);
    fillRosterBios(roster);
    expect(new Set(roster.map((p) => p.num)).size).toBe(roster.length);
    roster.slice(0, -1).forEach((p) => expect(p.num).toBe(before.get(p.id)));
  });
});

describe('light players store nothing and still show a bio', () => {
  it('playerBio derives from the id for a player without stored values', () => {
    const light = { id: 'ply_light_9', position: 'RB' as Position, classYear: 'Junior' as PlayerClass };
    expect(playerBio(light)).toEqual({ num: derivedNumber(light.id, 'RB'), ...bodyFor(light.id, 'RB', 'Junior') });
    expect(playerBio({ ...light, num: 33, heightIn: 70, weightLb: 190 })).toEqual({ num: 33, heightIn: 70, weightLb: 190 });
  });

  it('growPlayer leaves a player with no stored bio alone', () => {
    const p = { id: 'a', position: 'RB', classYear: 'Senior' } as Player;
    growPlayer(p);
    expect(p.heightIn).toBeUndefined();
  });
});

describe('changing a number', () => {
  const man = (id: string, position: Position, num: number) => ({ id, position, num, classYear: 'Senior' as const, heightIn: 72, weightLb: 200 });

  it('takes a free number of the position, and nothing else', () => {
    const roster = [man('qb', 'QB', 7)];
    expect(planNumberChange(roster, 'qb', 12)).toEqual({ num: 12 });
    expect(planNumberChange(roster, 'qb', 7)).toBeNull(); // already his
    expect(planNumberChange(roster, 'qb', 55)).toBeNull(); // not a quarterback number
    expect(planNumberChange(roster, 'qb', 10, new Set([10]))).toBeNull(); // retired
  });

  it("swaps with a teammate who can wear the old number", () => {
    const roster = [man('qb', 'QB', 7), man('wr', 'WR', 1)];
    expect(planNumberChange(roster, 'qb', 1)).toEqual({ num: 1, mate: { id: 'wr', num: 7, swap: true } });
  });

  it("gives the teammate the next free number when their position can't wear the old one", () => {
    // Receivers wear 1-19 and 80-89; a corner 1-49. The corner's 30 is not a receiver number.
    const roster = [man('cb', 'CB', 30), man('wr', 'WR', 2), man('k', 'K', 1)];
    expect(planNumberChange(roster, 'cb', 2)).toEqual({ num: 2, mate: { id: 'wr', num: 3, swap: false } });
    expect(planNumberChange(roster, 'cb', 2, new Set([3]))).toEqual({ num: 2, mate: { id: 'wr', num: 4, swap: false } });
  });

  it('never hands the teammate a retired old number', () => {
    const roster = [man('qb', 'QB', 7), man('wr', 'WR', 1)];
    expect(planNumberChange(roster, 'qb', 1, new Set([7]))?.mate).toEqual({ id: 'wr', num: 2, swap: false });
  });
});
