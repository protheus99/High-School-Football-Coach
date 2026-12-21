import { describe, expect, it } from 'vitest';
import { generateDistrictTeams } from '../../generators/rosterGenerator';
import { depthGroup } from '../depthChart';
import { pickedReturner } from '../returnMan';

describe('return man', () => {
  const [team] = generateDistrictTeams();
  const wr = depthGroup(team.roster, 'WR')[0];

  it('keeps the game’s own rule until the coach picks', () => {
    expect(pickedReturner(team)).toBeUndefined();
  });

  it('plays the pick while healthy and eligible, and not otherwise', () => {
    team.returnerId = wr.id;
    expect(pickedReturner(team)?.id).toBe(wr.id);
    wr.condition.injuryStatus = 'DINGED';
    expect(pickedReturner(team)).toBeUndefined();
    wr.condition.injuryStatus = 'HEALTHY';
    wr.academics.isEligible = false;
    expect(pickedReturner(team)).toBeUndefined();
    wr.academics.isEligible = true;
  });

  it('takes backs, receivers and tight ends only, and ignores a player who left', () => {
    team.returnerId = depthGroup(team.roster, 'QB')[0].id;
    expect(pickedReturner(team)).toBeUndefined();
    team.returnerId = 'gone';
    expect(pickedReturner(team)).toBeUndefined();
  });
});
