import { describe, it, expect, vi } from 'vitest';

vi.mock('../../services/db', () => ({ persistSaveGame: vi.fn(async () => undefined) }));
import { useGameStore } from '../../store/gameStore';
import { canBeCaptain, captainDecision, isWeakPick, leadershipOf, perkFor, votedCaptains } from '../captains';

const store = useGameStore;
const clearDilemmas = () => {
  let guard = 0;
  while (store.getState().activeDilemma && guard++ < 5) store.getState().resolveDilemma(store.getState().activeDilemma!.choices[0]);
};
const toWeek = (w: number) => {
  while (store.getState().currentWeek < w) {
    clearDilemmas();
    store.getState().advanceWeek();
  }
};
const userTeam = () => store.getState().leagueTeams.find((t) => t.id === store.getState().userTeamId)!;

describe('Captains', () => {
  it('votes four juniors or seniors, none of them weak, with no perk', () => {
    store.getState().newGame('MEDIUM', 'Georgia');
    toWeek(3);
    const team = userTeam();
    const voted = votedCaptains(team);
    expect(voted).toHaveLength(4);
    expect(voted.every((p) => canBeCaptain(p) && !isWeakPick(p, team))).toBe(true);
    const ids = new Set(voted.map((p) => p.id));
    voted.forEach((p) => expect(perkFor(p, team, ids)).toBeNull());
    expect(leadershipOf({ attributes: { leadership: 50 } as never, classYear: 'Senior' })).toBe(80);
    expect(leadershipOf({ attributes: { leadership: 95 } as never, classYear: 'Senior' })).toBe(99);
  });

  it('a weak pick brings the decision, and taking it back loses the perk; the team vote when nothing is named', () => {
    store.getState().newGame('MEDIUM', 'Georgia');
    toWeek(3);
    clearDilemmas();
    const team = userTeam();
    const weak = team.roster.filter((p) => canBeCaptain(p) && isWeakPick(p, team)).sort((a, b) => a.overallRating - b.overallRating)[0];
    expect(weak).toBeDefined();
    const voted = votedCaptains(team).slice(0, 3);
    const ids = [...voted.map((p) => p.id), weak.id];
    expect(captainDecision(team, ids)?.weakId).toBe(weak.id);
    store.getState().nameCaptains(ids);
    let s = store.getState();
    expect(s.activeDilemma?.templateId).toBe('TEAM_CAPTAIN_VOTE');
    expect(s.preseason?.captains).toHaveLength(4);
    const swap = s.activeDilemma!.choices.find((c) => c.id === 'opt_overrule')!;
    store.getState().resolveDilemma(swap);
    s = store.getState();
    expect(s.preseason?.captains).not.toContain(weak.id);
    expect(s.preseason?.perks?.[weak.id]).toBeUndefined();
    expect(s.preseason?.captainsLocked).toBe(true);
    expect(s.preseason?.captains).toHaveLength(4);
  });

  it('opens the season with the team vote when none were named, and pays a weekly perk only while he starts', () => {
    store.getState().newGame('MEDIUM', 'Georgia');
    toWeek(3);
    const team = userTeam();
    const voted = new Set(votedCaptains(team).map((p) => p.id));
    const starter = team.roster.find((p) => canBeCaptain(p) && !voted.has(p.id) && p.depthChartTier === 1)!;
    store.getState().nameCaptains([starter.id]);
    toWeek(8);
    let s = store.getState();
    expect(s.preseason?.captainsLocked).toBe(true);
    // forced weekly perk
    store.setState({ preseason: { ...s.preseason!, weeklyPerk: { playerId: starter.id, weeksLeft: 10 } } });
    const cp0 = store.getState().coachPoints;
    store.getState().advanceWeek();
    const gained = store.getState().coachPoints - cp0;
    expect(store.getState().preseason?.weeklyPerk?.weeksLeft).toBe(9);
    expect(gained).toBeGreaterThanOrEqual(5);
    // benched: the perk ends
    userTeam().roster.find((p) => p.id === starter.id)!.depthChartTier = 3;
    store.getState().advanceWeek();
    s = store.getState();
    expect(s.preseason?.weeklyPerk?.weeksLeft).toBe(0);
  });
});
