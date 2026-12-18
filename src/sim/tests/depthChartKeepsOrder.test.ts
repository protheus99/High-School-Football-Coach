import { describe, it, expect, vi } from 'vitest';
import { generateDistrictTeams } from '../../generators/rosterGenerator';
import { executeDilemmaDecision } from '../dilemmaEngine';
import { addToDepthChart, depthGroup, moveInDepthChart, normalizeDepthChart, promoteToStarter } from '../depthChart';
import { generateProceduralPlayer } from '../../generators/rosterGenerator';
import { removeImproperRecruits } from '../feederCompetition';
import { addIncomingClass, graduateAndProgress } from '../offseasonEngine';
import { DilemmaChoice, Position } from '../../types/game';

vi.mock('../../services/db', () => ({ persistSaveGame: vi.fn(async () => undefined) }));

/**
 * The coach's own depth chart (arrows and "start him") must survive a player joining or leaving mid-season.
 * Only a new-season rebuild (graduation, signing day) re-sorts by rating.
 */

const choice = (impact: Partial<DilemmaChoice['impact']>): DilemmaChoice => ({
  id: 'c',
  label: 'Test',
  description: '',
  tier: 'GOOD',
  impact: { schoolBoardTrustDelta: 0, boosterApprovalDelta: 0, lockerRoomDisciplineDelta: 0, complianceScoreDelta: 0, ...impact }
});

const ids = (roster: Parameters<typeof depthGroup>[0], pos: Position) => depthGroup(roster, pos).map((p) => p.id);

/** A district team where the coach has pushed the second-best QB (and RB) in front of the best. */
function coachedTeam() {
  const [team] = generateDistrictTeams();
  (['QB', 'RB'] as Position[]).forEach((pos) => {
    const group = depthGroup(team.roster, pos);
    group.forEach((p, i) => (p.overallRating = 80 - i * 10)); // strictly descending: no ties, so the coach's move is a real change
    moveInDepthChart(team.roster, group[1].id, -1);
  });
  return team;
}

describe('A coach\'s depth chart survives a player leaving', () => {
  it('a backup leaves: everyone else stays exactly where the coach put them', () => {
    const team = coachedTeam();
    const [first, second, third] = depthGroup(team.roster, 'QB'); // coach's order: first = the lower-rated one he chose
    expect(first.overallRating).toBeLessThanOrEqual(second.overallRating);
    executeDilemmaDecision(team, choice({ removePlayerId: third.id }));
    expect(ids(team.roster, 'QB')).toEqual([first.id, second.id]);
    expect(first.depthChartTier).toBe(1);
    // The other positions the coach reordered are untouched too
    expect(depthGroup(team.roster, 'RB')[0].overallRating).toBeLessThanOrEqual(depthGroup(team.roster, 'RB')[1].overallRating);
  });

  it('the starter leaves: the next player in the coach\'s order steps up, not the best-rated one', () => {
    const team = coachedTeam();
    const [starter, nextUp, last] = depthGroup(team.roster, 'QB');
    // Make the order unambiguous: the coach's number two is the weakest of the three
    nextUp.overallRating = 40;
    last.overallRating = 60;
    executeDilemmaDecision(team, choice({ removePlayerId: starter.id }));
    expect(ids(team.roster, 'QB')).toEqual([nextUp.id, last.id]);
    expect(nextUp.depthChartTier).toBe(1);
    expect(nextUp.depthOrder).toBe(0);
  });

  it('thrown out of the program (improper recruit): the coach\'s order stays', () => {
    const team = coachedTeam();
    const [first, second, third] = depthGroup(team.roster, 'QB');
    third.improperlyRecruited = true;
    expect(removeImproperRecruits(team, true).map((p) => p.id)).toEqual([third.id]);
    expect(ids(team.roster, 'QB')).toEqual([first.id, second.id]);
  });

  it('an AI program (no coach order) is still re-sorted by rating when its improper recruits are removed', () => {
    const team = coachedTeam();
    const [first, second, third] = depthGroup(team.roster, 'QB');
    third.improperlyRecruited = true;
    removeImproperRecruits(team);
    expect(ids(team.roster, 'QB')).toEqual([second.id, first.id]); // best rating first again
  });
});

describe('A coach\'s depth chart survives a player joining', () => {
  it('a transfer arrives: the coach\'s starters stay put and nobody else moves', () => {
    const team = coachedTeam();
    const before = ids(team.roster, 'QB');
    const existing = new Set(team.roster.map((p) => p.id));
    executeDilemmaDecision(team, choice({ addTransfer: { position: 'QB', overallRating: 95, name: 'Trey Hayes' } }));
    const transfer = team.roster.find((p) => !existing.has(p.id))!;
    const after = ids(team.roster, 'QB');
    expect(after[0]).toBe(before[0]); // the coach's starter still starts, even against a 95
    expect(after.filter((id) => id !== transfer.id)).toEqual(before); // everyone else in the same order
    expect(transfer.depthChartTier).not.toBe(1);
    // Other positions are not touched
    expect(depthGroup(team.roster, 'RB')[0].overallRating).toBeLessThanOrEqual(depthGroup(team.roster, 'RB')[1].overallRating);
  });

  it('a move to starter survives a transfer arriving in the same decision', () => {
    const [team] = generateDistrictTeams();
    const third = depthGroup(team.roster, 'WR')[8];
    third.overallRating = 30;
    executeDilemmaDecision(team, choice({ promoteToStarterPlayerId: third.id, addTransfer: { position: 'WR', overallRating: 60, name: 'Sam Walker' } }));
    expect(third.depthChartTier).toBe(1);
  });

  it('a move to starter survives a player leaving in the same decision', () => {
    const [team] = generateDistrictTeams();
    const [, , backup] = depthGroup(team.roster, 'RB');
    backup.overallRating = 30;
    const [starter] = depthGroup(team.roster, 'RB');
    const other = team.roster.find((p) => p.position === 'QB' && p.depthChartTier === 3)!;
    promoteToStarter(team.roster, backup.id);
    executeDilemmaDecision(team, choice({ removePlayerId: other.id }));
    expect(backup.depthChartTier).toBe(1);
    expect(starter.depthChartTier).not.toBe(1);
  });
});

describe('A new season still rebuilds by rating', () => {
  const sorted = (team: ReturnType<typeof generateDistrictTeams>[number], pos: Position) => {
    const r = depthGroup(team.roster, pos).map((p) => p.overallRating);
    return r.every((v, i) => i === 0 || r[i - 1] >= v);
  };

  it('graduation and progression re-sort every position', () => {
    const team = coachedTeam();
    expect(sorted(team, 'QB')).toBe(false);
    graduateAndProgress(team, 0);
    (['QB', 'RB', 'WR', 'OT', 'LB', 'CB'] as Position[]).forEach((pos) => expect(sorted(team, pos)).toBe(true));
  });

  it('signing day re-sorts every position', () => {
    const team = coachedTeam();
    expect(sorted(team, 'RB')).toBe(false);
    addIncomingClass(team, []);
    (['QB', 'RB', 'WR', 'OT', 'LB', 'CB'] as Position[]).forEach((pos) => expect(sorted(team, pos)).toBe(true));
  });
});

describe('addToDepthChart', () => {
  it('slots a newcomer in by rating while the position is still in rating order', () => {
    const [team] = generateDistrictTeams();
    const before = depthGroup(team.roster, 'QB');
    const star = generateProceduralPlayer('QB', 'Junior', 1);
    star.overallRating = before[0].overallRating + 5;
    team.roster.push(star);
    addToDepthChart(team.roster, star);
    expect(ids(team.roster, 'QB')).toEqual([star.id, ...before.map((p) => p.id)]);
    expect(star.depthChartTier).toBe(1);
  });

  it('puts a newcomer below the coach\'s starters, by rating among the backups', () => {
    const team = coachedTeam();
    const [a, b, c] = depthGroup(team.roster, 'RB');
    b.overallRating = 70;
    c.overallRating = 50;
    const mid = generateProceduralPlayer('RB', 'Junior', 1);
    mid.overallRating = 60;
    team.roster.push(mid);
    addToDepthChart(team.roster, mid);
    expect(ids(team.roster, 'RB')).toEqual([a.id, b.id, mid.id, c.id]);
    expect(a.depthChartTier).toBe(1);
  });

  it('fills an open starting spot', () => {
    const team = coachedTeam();
    const [a, b, c] = depthGroup(team.roster, 'QB');
    team.roster = team.roster.filter((p) => p.position !== 'QB' || p === a);
    normalizeDepthChart(team.roster);
    const newcomer = generateProceduralPlayer('QB', 'Junior', 1);
    newcomer.overallRating = 1;
    team.roster.push(newcomer);
    addToDepthChart(team.roster, newcomer);
    expect(ids(team.roster, 'QB')).toEqual([a.id, newcomer.id]);
    expect([b, c]).toHaveLength(2);
  });

  it('leaves every other position alone', () => {
    const team = coachedTeam();
    const snapshot = team.roster.filter((p) => p.position !== 'RB').map((p) => [p.id, p.depthOrder, p.depthChartTier]);
    const newcomer = generateProceduralPlayer('RB', 'Junior', 1);
    team.roster.push(newcomer);
    addToDepthChart(team.roster, newcomer);
    expect(team.roster.filter((p) => p.position !== 'RB').map((p) => [p.id, p.depthOrder, p.depthChartTier])).toEqual(snapshot);
  });
});
