import { describe, it, expect } from 'vitest';
import { generateDistrictTeams } from '../../generators/rosterGenerator';
import { COMMIT_THRESHOLD, generateFeederPool, inUserPipeline, isEvaluated, runFeederEvent, LINE_POSITIONS } from '../feederEngine';
import { needLabel, priorityNeeds, seniorsStillHere, teamNeeds } from '../teamNeeds';
import { DEPTH_TEMPLATE } from '../depthChart';

describe('Team needs', () => {
  it('counts graduating seniors as holes until signing day, then uses the roster as it stands', () => {
    const [team] = generateDistrictTeams();
    const qbs = team.roster.filter((p) => p.position === 'QB');
    qbs.forEach((p, i) => {
      p.classYear = i === 0 ? 'Senior' : 'Junior';
      p.depthChartTier = i === 0 ? 1 : 2;
    });
    const withSeniors = teamNeeds(team, [], true).find((n) => n.position === 'QB')!;
    expect(withSeniors.leaving).toBe(1);
    expect(withSeniors.leavingStarters).toBe(1);
    expect(withSeniors.returning).toBe(qbs.length - 1);
    expect(withSeniors.need).toBe(DEPTH_TEMPLATE.QB.roster - (qbs.length - 1));
    expect(withSeniors.starterHoles).toBe(1);
    expect(priorityNeeds(teamNeeds(team, [], true))[0].starterHoles).toBeGreaterThan(0);

    const afterGraduation = teamNeeds(team, [], false).find((n) => n.position === 'QB')!;
    expect(afterGraduation.leaving).toBe(0);
    expect(seniorsStillHere(2027, 2027, 2)).toBe(false); // pre season of a signing year
    expect(seniorsStillHere(2027, 2028, 10)).toBe(true);
  });

  it('targets programs at positions: The Trenches warms offensive linemen (no one new, no rating); the combine scouts', () => {
    const [team] = generateDistrictTeams();
    const pool = generateFeederPool(team).slice(0, 10).map((p) => ({ ...p, interestScore: Math.min(p.interestScore, 80) }));
    const OL = ['OT', 'OG', 'C'];
    const camp = runFeederEvent(pool, 'THE_TRENCHES', team);
    expect(camp.discovered).toEqual([]);
    pool.filter((p) => OL.includes(p.projectedPosition) && inUserPipeline(p) && p.source !== 'STAR_RECRUIT').forEach((p) => {
      const after = camp.pool.find((q) => q.id === p.id)!;
      expect(after.interestScore).toBeGreaterThan(p.interestScore);
      expect(after.trueOverall).toBe(p.trueOverall);
    });
    pool.filter((p) => !OL.includes(p.projectedPosition)).forEach((p) => expect(camp.pool.find((q) => q.id === p.id)!.interestScore).toBe(p.interestScore));
    expect(LINE_POSITIONS).toContain('OT');
    const combine = runFeederEvent(pool, 'COMBINE', team);
    // The combine evaluates up to five who aren't evaluated yet; everyone at 50+ interest already counts
    const newlyScouted = combine.pool.filter((p) => isEvaluated(p) && !isEvaluated(pool.find((q) => q.id === p.id)!));
    expect(newlyScouted.length).toBe(Math.min(5, pool.filter((p) => !isEvaluated(p) && inUserPipeline(p)).length));
    combine.pool.filter((p) => p.interestScore >= 50).forEach((p) => expect(p.revealedPotential).toBe(p.truePotential));
  });

  it('counts prospects committed to you as filling the need (player report: "need 3 CB" stayed after 3 committed)', () => {
    const [team] = generateDistrictTeams();
    // Leave CB three spots short, with the seniors already gone (before signing day)
    const target = DEPTH_TEMPLATE.CB.roster;
    const cbs = team.roster.filter((p) => p.position === 'CB');
    team.roster = team.roster.filter((p) => p.position !== 'CB' || cbs.indexOf(p) < target - 3);
    // Five CB prospects in the pool, cold, with no rival suitors
    const pool = generateFeederPool(team)
      .slice(0, 5)
      .map((p) => ({ ...p, projectedPosition: 'CB' as const, homeTeamId: undefined, interestScore: 45, suitors: [] }));
    const before = teamNeeds(team, pool, false).find((n) => n.position === 'CB')!;
    expect(before.need).toBe(3);
    expect(before.committed).toBe(0);
    expect(before.pipeline).toBe(5);
    expect(needLabel(before)).toBe('need 3');

    // One commits: need 2, one fewer still being recruited
    const oneIn = pool.map((p, i) => (i === 0 ? { ...p, interestScore: COMMIT_THRESHOLD } : p));
    const afterOne = teamNeeds(team, oneIn, false).find((n) => n.position === 'CB')!;
    expect(afterOne.need).toBe(2);
    expect(afterOne.committed).toBe(1);
    expect(afterOne.pipeline).toBe(4);
    expect(needLabel(afterOne)).toBe('need 2 · 1 committed');

    // Three commit: the position is set and drops off the priority list
    const threeIn = pool.map((p, i) => (i < 3 ? { ...p, interestScore: 90 } : p));
    const afterThree = teamNeeds(team, threeIn, false).find((n) => n.position === 'CB')!;
    expect(afterThree.need).toBe(0);
    expect(afterThree.committed).toBe(3);
    expect(needLabel(afterThree)).toBe('set · 3 committed');
    expect(priorityNeeds(teamNeeds(team, threeIn, false)).some((n) => n.position === 'CB' && n.starterHoles === 0)).toBe(false);

    // A rival ahead of you holds the commitment: it doesn't count for you
    const rivalHeld = oneIn.map((p, i) => (i === 0 ? { ...p, suitors: [{ teamId: 'rival', teamName: 'Rival', effort: 95, inducement: false }] } : p));
    expect(teamNeeds(team, rivalHeld, false).find((n) => n.position === 'CB')!.need).toBe(3);

    // A State/National prospect committed to you counts too
    const far = { ...pool[0], id: 'far-cb', scope: 'NATIONAL' as const, interestScore: 85 };
    expect(teamNeeds(team, pool, false, [far]).find((n) => n.position === 'CB')!.need).toBe(2);
  });
});
