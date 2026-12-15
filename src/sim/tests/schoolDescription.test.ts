import { describe, it, expect } from 'vitest';
import SCHOOL_INDEX from '../../data/schoolIndex.json';
import { CHASE_LINES, HUNTED_LINES, JOB_LINES, OPENING_LINES, RIVAL_LINES, TOWN_LINES } from '../../data/schoolDescriptionLines';
import { buildProgramIndex, SchoolIndexState } from '../programIndex';
import { Program, QUICK_GROUPS } from '../quickPick';
import { createDescriber, districtName } from '../schoolDescription';

// The school card's description on New Game: made from game data, and not the same from school to school.

const { programs } = buildProgramIndex(SCHOOL_INDEX as unknown as SchoolIndexState[]);
const fake = (over: Partial<Program>): Program => ({ key: over.name ?? 'x', name: 'X', prestige: 50, state: 'Texas', className: '1A', level: 5, group: 'REBUILD', ...over });
/** Every n-th school: a spread across the country, the same on every run. */
const spread = (list: Program[], count: number) => Array.from({ length: count }, (_, i) => list[Math.floor((list.length * i) / count)]);

describe('The description lines', () => {
  const all = [OPENING_LINES, RIVAL_LINES, CHASE_LINES, HUNTED_LINES, TOWN_LINES, ...Object.values(JOB_LINES).flatMap((j) => [j.ask, j.expect])];

  it('are never written twice', () => {
    const lines = all.flat();
    expect(new Set(lines).size).toBe(lines.length);
  });

  it('have no "a" or "an" right before a school’s own word', () => {
    expect(all.flat().filter((l) => /\b[Aa]n? \{\w+\}/.test(l))).toEqual([]);
  });
});

describe('A school description', () => {
  it('fills every word, for every school in the country', () => {
    const describer = createDescriber();
    for (const p of spread(programs, 600)) {
      const t = describer(p, programs);
      expect(t.story.length, p.key).toBeGreaterThan(20);
      expect(`${t.story} ${t.challenge}`, p.key).not.toMatch(/[{}]|undefined/);
    }
  });

  it('works for a school with only a name', () => {
    const p = fake({ name: 'Lone Oak' });
    expect(createDescriber()(p, [p]).story).toContain('Lone Oak');
  });

  it('stays the same for a school while browsing', () => {
    const describer = createDescriber();
    const [a, b] = spread(programs, 2);
    const first = describer(a, programs);
    describer(b, programs);
    expect(describer(a, programs)).toEqual(first);
  });

  it('repeats no opening or job sentence across 30 schools of one job', () => {
    for (const g of QUICK_GROUPS) {
      const describer = createDescriber();
      const schools = spread(
        programs.filter((p) => p.group === g.id && !p.legend),
        30
      );
      const texts = schools.map((p) => describer(p, programs));
      const asks = texts.map((t) => JOB_LINES[g.id].ask.findIndex((l) => !l.includes('{') && t.challenge.startsWith(l)));
      const plain = asks.filter((i) => i >= 0);
      expect(new Set(plain).size, g.id).toBe(plain.length);
      expect(new Set(texts.map((t) => t.challenge)).size, g.id).toBe(30);
      const expectations = texts.map((t) => t.challenge.slice(t.challenge.lastIndexOf('Expect ')));
      expect(new Set(expectations).size, g.id).toBe(30);
    }
  });

  it('opens a legend with its history', () => {
    const legend = programs.find((p) => p.legend)!;
    expect(createDescriber()(legend, programs).story.startsWith(legend.legend!.legacy)).toBe(true);
  });

  it('names a rival only for the right one of the schools that share a name', () => {
    // Without a town or district, the rivalry is the only local fact left to tell
    const storyOf = (state: string, name: string, city: string) => {
      const p = { ...programs.find((x) => x.state === state && x.name === name && x.city === city)!, city: undefined, district: undefined };
      return createDescriber()(p, [p]).story;
    };
    expect(storyOf('Ohio', 'Springfield', 'Springfield')).toContain('Centerville');
    for (const city of ['Holland', 'Akron', 'New Middletown']) expect(storyOf('Ohio', 'Springfield', city), city).not.toMatch(/Centerville|GWOC/);
    expect(storyOf('Florida', 'Seminole', 'Sanford')).toContain('Lake Mary');
    expect(storyOf('Florida', 'Seminole', 'Seminole')).not.toMatch(/Lake Mary|Rinehart/);
  });

  it('says who leads the district, without ranking numbers', () => {
    const district = [fake({ name: 'Top Hill', prestige: 90, district: '7-1A' }), fake({ name: 'Low Creek', prestige: 50, district: '7-1A' })];
    const t = createDescriber()(district[1], district);
    expect(t.story).toContain('Top Hill');
    expect(t.story).not.toMatch(/No\. \d/);
    expect(districtName('7-1A')).toBe('District 7-1A');
    expect(districtName('3A East')).toBe('3A East');
  });
});
