import { describe, it, expect } from 'vitest';
import { ROUND_LABELS } from '../playoffEngine';
import { evaluateAcademicReport, isAcademicallyAtRisk } from '../playerEngine';
import { generateDistrictTeams } from '../../generators/rosterGenerator';
import { GEORGIA_RULES, StateRules, TEXAS_RULES, rulesForState } from '../stateRules';

// A made-up state: top two per district, one statewide bracket, a 1.5 grade line, no mercy rule
const TEST_RULES: StateRules = {
  ...TEXAS_RULES,
  state: 'Testland',
  playoffs: { ...TEXAS_RULES.playoffs, qualifiersPerDistrict: 2, divisionSplit: 'NONE', divisionNames: ['State'], championshipTitle: 'Testland Bowl', championshipVenue: 'Test Field' },
  academics: { ruleName: 'Test rule', minimumGpa: 1.5, atRiskGpa: 1.8 },
  mercyRuleMargin: null
};

describe('State rules', () => {
  it("a state's game rules (grades, overtime, mercy rule): its own where written, else Texas'", () => {
    expect(rulesForState('Georgia')).toBe(GEORGIA_RULES);
    expect(rulesForState('Nevada')).toBe(TEXAS_RULES);
    expect(rulesForState(undefined)).toBe(TEXAS_RULES);
    expect(ROUND_LABELS).toBe(TEXAS_RULES.playoffs.roundLabels);
  });

  it('drives grades: the eligibility line and the at-risk flag come from the rules', () => {
    const [team] = generateDistrictTeams();
    const p = team.roster[0];
    p.academics.gpa = 1.7;
    expect(isAcademicallyAtRisk({ ...p, academics: { ...p.academics, isEligible: true } }, TEST_RULES)).toBe(true);
    p.academics.gpa = 1.9;
    expect(isAcademicallyAtRisk({ ...p, academics: { ...p.academics, isEligible: true } }, TEST_RULES)).toBe(false);
    expect(isAcademicallyAtRisk({ ...p, academics: { ...p.academics, isEligible: true } }, TEXAS_RULES)).toBe(true);
    // A 1.7 average keeps a player eligible under a 1.5 line but not under Texas's 2.0
    const runs = 300;
    let eligibleTest = 0;
    let eligibleTexas = 0;
    for (let i = 0; i < runs; i++) {
      const a = { ...p, academics: { ...p.academics, gpa: 1.8 } };
      evaluateAcademicReport(a, 0, TEST_RULES);
      if (a.academics.isEligible) eligibleTest++;
      const b = { ...p, academics: { ...p.academics, gpa: 1.8 } };
      evaluateAcademicReport(b, 0, TEXAS_RULES);
      if (b.academics.isEligible) eligibleTexas++;
    }
    expect(eligibleTest).toBeGreaterThan(eligibleTexas);
  });
});
