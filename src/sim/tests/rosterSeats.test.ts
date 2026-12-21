import { describe, expect, it } from 'vitest';
import { generateCompleteTeamRoster } from '../../generators/rosterGenerator';
import type { Team } from '../../types/game';
import { DEPTH_TEMPLATE, depthGroup, rebuildDepthChart } from '../depthChart';
import { newcomerKinds, nextSeats, nowSeats } from '../rosterSeats';
import { teamNeeds } from '../teamNeeds';

const makeTeam = (): Team => {
  const roster = generateCompleteTeamRoster(0);
  rebuildDepthChart(roster);
  return { id: 'me', roster } as unknown as Team;
};
const seatsOf = (team: Team, position: 'WR' | 'QB') => nextSeats(team, teamNeeds(team, [], true).find((n) => n.position === position)!, [], true);

describe('roster seats', () => {
  it('gives every spot a box: returning players in order, the rest open with the leaving ratings', () => {
    const team = makeTeam();
    const group = depthGroup(team.roster, 'WR');
    group.forEach((p, i) => (p.classYear = i < 2 ? 'Senior' : 'Sophomore'));
    const row = seatsOf(team, 'WR');
    const all = [...row.starters, ...row.bench];
    expect(row.starters).toHaveLength(DEPTH_TEMPLATE.WR.starters);
    expect(all).toHaveLength(DEPTH_TEMPLATE.WR.roster);
    expect(all.filter((s) => s.kind === 'open').map((s) => s.rating)).toEqual([group[0].overallRating, group[1].overallRating]);
    expect(all.filter((s) => s.kind === 'back')).toHaveLength(group.length - 2);
  });

  it('lets the next man in the depth chart start when the starter leaves', () => {
    const team = makeTeam();
    const group = depthGroup(team.roster, 'QB');
    group.forEach((p, i) => (p.classYear = i === 0 ? 'Senior' : 'Sophomore'));
    const row = seatsOf(team, 'QB');
    // the starter leaves: the next man in the coach's order is the starter, the open seat is on the bench
    expect(row.starters.map((s) => s.kind)).toEqual(['back']);
    expect(row.bench.map((s) => s.kind)).toEqual(['back', 'open']);
  });

  it("marks this season's newcomers as signed or walk-on", () => {
    const team = makeTeam();
    const [signee, walkOn] = depthGroup(team.roster, 'QB');
    signee.joinedYear = 2029;
    walkOn.joinedYear = 2029;
    const kinds = newcomerKinds(team, 2029, [{ prospectId: 'x', playerId: signee.id, prospectName: 'A', source: 'TRYOUT', position: 'QB', outcome: 'JOINED' }]);
    expect(kinds.get(signee.id)).toBe('signed');
    expect(kinds.get(walkOn.id)).toBe('walk');
    const row = nowSeats(team, 'QB', kinds);
    expect([...row.starters, ...row.bench].map((s) => s.kind).sort()).toEqual(['here', 'signed', 'walk']);
  });
});

describe('commitments and starting seats', () => {
  it('a commitment is a bench seat: the starting tray holds no committed prospect', () => {
    const team = makeTeam();
    const group = depthGroup(team.roster, 'QB');
    group.forEach((p, i) => (p.classYear = i === 0 ? 'Senior' : 'Sophomore')); // the starter leaves
    const prospect = { id: 'c1', projectedPosition: 'QB', revealedPotential: 'B', suitors: [], interestScore: 95 } as never;
    const need = teamNeeds(team, [prospect], true).find((n) => n.position === 'QB')!;
    const row = nextSeats(team, need, [prospect], true);
    expect(row.starters.map((s) => s.kind)).not.toContain('commit');
    expect([...row.starters, ...row.bench].filter((s) => s.kind === 'commit')).toHaveLength(1);
    // the next man in the coach's order steps into the tray
    expect(row.starters[0]).toMatchObject({ kind: 'back', id: group[1].id });
  });
});

describe('after a reload', () => {
  it('does not call anyone a walk-on when the Signing Day results are not known', () => {
    const team = makeTeam();
    depthGroup(team.roster, 'QB')[0].joinedYear = 2029;
    expect(newcomerKinds(team, 2029, null).size).toBe(0);
  });
});
