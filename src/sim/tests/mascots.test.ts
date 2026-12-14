import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { loadStateTeams, TEAM_STATES } from '../../data/teamData';

// The game's sentences put the mascot after "the" and before a plural verb ("the Blue Devils haven't won state"), on New
// Game's cards and the school pages. scripts/build-all-teams.mjs applies scripts/data/mascot-fixes.json; this keeps new
// data from bringing singular, cut-off or all-caps mascots back.

/** Last words that are already a team name as they stand: collective nouns, colors, weather, Hawaiian names. */
const COLLECTIVE = new Set([
  'Alii', 'Armada', 'Bison', 'Black', 'Blaze', 'Blue', 'Bluegold', 'Buffalo', 'Caravan', 'Clan', 'Crimson', 'Deer',
  'Dutch', 'Feet', 'Fire', 'Flame', 'Force', 'Fury', 'Galaxy', 'Green', 'Greenwave', 'Guard', 'Heat', 'Herd', 'Horde',
  'Irish', 'Lightning', 'Magic', 'Makani', 'Maroon', 'Menehune', 'Monsoon', 'Moose', 'Norse', 'Pac', 'Pack', 'Pride',
  'Purple', 'Red', 'Revolution', 'Squadron', 'Stampede', 'Steel', 'Sting', 'Storm', 'Thunder', 'Tide', 'Tribe', 'Wave',
  'WolfPack', 'Wolfpack'
]);

/** Why a mascot reads wrong in a sentence, or null when it reads right. */
function mascotProblem(mascot: string): string | null {
  if (mascot !== mascot.trim()) return 'spaces around it';
  if (mascot.endsWith('.')) return 'cut off';
  if (/^the\s/i.test(mascot)) return 'starts with "The"';
  if (mascot.length > 3 && mascot === mascot.toUpperCase()) return 'all caps';
  const last = mascot.split(/[\s-]+/).pop()!;
  if (/(s|men|x|z)$/i.test(last) || COLLECTIVE.has(last)) return null;
  return 'singular or cut off';
}

describe('Mascots', () => {
  it('every mascot reads right after "the" and before a plural verb', async () => {
    const problems: string[] = [];
    for (const state of TEAM_STATES) {
      const data = (await loadStateTeams(state))!;
      for (const cls of data.classes)
        for (const d of cls.districts)
          for (const s of d.schools) {
            if (s.mascot === undefined) continue;
            const problem = s.mascot === '' ? 'empty string' : mascotProblem(s.mascot);
            if (problem) problems.push(`${state} ${s.name}: "${s.mascot}" (${problem})`);
          }
    }
    expect(problems).toEqual([]);
  });

  it('the checks catch the kinds of mistakes the fixes list corrects', () => {
    expect(mascotProblem('Blue Devil')).toBe('singular or cut off');
    expect(mascotProblem('Flying Dutchm')).toBe('singular or cut off');
    expect(mascotProblem('Golden Torn.')).toBe('cut off');
    expect(mascotProblem('TIGERS')).toBe('all caps');
    expect(mascotProblem('The Storm')).toBe('starts with "The"');
    for (const ok of ['Blue Devils', 'Flying Dutchmen', 'Phoenix', 'Crimson Tide', 'Wildcatz', 'Na Alii']) expect(mascotProblem(ok)).toBeNull();
  });

  it('every fix in the list is itself a mascot that reads right', () => {
    const file = resolve(__dirname, '../../../scripts/data/mascot-fixes.json');
    const { fixes } = JSON.parse(readFileSync(file, 'utf8')) as { fixes: Record<string, string> };
    for (const [from, to] of Object.entries(fixes)) if (to) expect(mascotProblem(to), `"${from}" -> "${to}"`).toBeNull();
  });
});
