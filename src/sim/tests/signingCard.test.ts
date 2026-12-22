import { describe, expect, it } from 'vitest';
import { COLLEGES } from '../../data/colleges';
import { brightness, cardColors, CARD_ROWS, collegeClassTiles, shortCollegeName, signeeRows } from '../signingCard';

describe('shortCollegeName', () => {
  it('cuts after the first of University, State, College, Tech, Academy, Institute', () => {
    expect(shortCollegeName('Chattahoochee University Redbones')).toBe('Chattahoochee University');
    expect(shortCollegeName('Bayou State Cypress Kings')).toBe('Bayou State');
    expect(shortCollegeName('Lake Lanier College')).toBe('Lake Lanier College');
    expect(shortCollegeName('Sunbelt Tech Hornets')).toBe('Sunbelt Tech');
  });
  it('handles the names without those words', () => {
    expect(shortCollegeName('Clear Creek School of Mines Assayers')).toBe('Clear Creek School of Mines');
    expect(shortCollegeName('Seven Hills A&M Diamondbacks')).toBe('Seven Hills A&M');
  });
  it('gives every college a short, non-empty name that is never longer than the full one', () => {
    for (const c of COLLEGES) {
      const s = shortCollegeName(c.name);
      expect(s.length).toBeGreaterThan(3);
      expect(s.length).toBeLessThanOrEqual(c.name.length);
      expect(c.name.startsWith(s)).toBe(true);
      expect(s.length).toBeLessThanOrEqual(32);
    }
  });
});

describe('cardColors', () => {
  it('uses the school colors, with dark text on a light main color', () => {
    const dark = cardColors({ primaryColor: '#1E3A8A', secondaryColor: '#F59E0B' });
    expect(dark).toEqual({ main: '#1E3A8A', accent: '#F59E0B', text: '#FFFFFF' });
    const light = cardColors({ primaryColor: '#FDE68A', secondaryColor: '#1E3A8A' });
    expect(light.text).toBe('#0F172A');
    expect(brightness('#FFFFFF')).toBeGreaterThan(brightness('#000000'));
  });
  it('falls back to slate and white when the colors are not on file', () => {
    const c = cardColors({ primaryColor: '#FF0000', secondaryColor: '#00FF00', colorsConfirmed: false });
    expect(c.main).toBe('#1E293B');
    expect(c.text).toBe('#FFFFFF');
    expect(cardColors({ primaryColor: 'red', secondaryColor: 'blue' }).main).toBe('#1E293B');
  });
  it('keeps the accent visible when it matches the main color', () => {
    expect(cardColors({ primaryColor: '#1E3A8A', secondaryColor: '#1E3A8A' }).accent).toBe('#FFFFFF');
  });
});

describe('class rows', () => {
  const mk = (id: string, ovr: number, tier: string | null, college = 'X College') =>
    ({ id, overallRating: ovr, recruiting: { isNationalLetterOfIntentSigned: !!tier, signedTier: tier ?? undefined, committedCollege: college } }) as never;
  it('sorts by level then rating and counts the tiles', () => {
    const rows = signeeRows([mk('a', 70, 'GROUP_OF_5'), mk('b', 60, 'POWER_4'), mk('c', 80, 'POWER_4'), mk('d', 90, null), mk('e', 55, 'DIVISION_3')]);
    expect(rows.map((r) => r.player.id)).toEqual(['c', 'b', 'a', 'e']);
    expect(collegeClassTiles(rows)).toEqual({ signed: 4, divisionOne: 3, power4: 2 });
    expect(CARD_ROWS).toBe(8);
  });
});

describe('newcomers', () => {
  it('lists the ones who joined, best rating first, and shows potential as a letter A to D', async () => {
    const { newcomersOf, POT_LETTER } = await import('../signingCard');
    const out = (id: string, outcome: string, overall: number) => ({ prospectId: id, prospectName: id, outcome, overall, source: 'MOVE_IN', position: 'QB' }) as never;
    const list = newcomersOf([out('a', 'JOINED', 70), out('b', 'OTHER_SCHOOL', 99), out('c', 'JV_TEAM', 80)], []);
    expect(list.map((n) => n.outcome.prospectId)).toEqual(['c', 'a']);
    expect(POT_LETTER('A+')).toBe('A');
    expect(POT_LETTER('C')).toBe('C');
  });
});
