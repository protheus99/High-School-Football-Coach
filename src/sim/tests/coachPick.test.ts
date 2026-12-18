import { describe, expect, it } from 'vitest';
import { generateDistrictTeams } from '../../generators/rosterGenerator';
import { coachPick } from '../coachPick';
import { bestOffense, fitsTheirOffense } from '../gamePlan';

describe('Coach recommendation', () => {
  it('names the game plan the game already scores as the best fit, with the reason', () => {
    for (const opp of generateDistrictTeams()) {
      const pick = coachPick(opp);
      expect(pick.offense).toBe(bestOffense(opp.schemeDefense, 'CLEAR'));
      expect(pick.focus).toBe(fitsTheirOffense(opp.schemeOffense));
      expect(pick.defenseLine).toMatch(/\(they (pass 68|run 74)%\)$/);
      if (pick.offense) expect(pick.offenseLine).toMatch(/\((their .+ gives up passes|runs find room against their .+)\)$/);
      else expect(pick.offenseLine).toContain('stay with your usual');
    }
  });
});
