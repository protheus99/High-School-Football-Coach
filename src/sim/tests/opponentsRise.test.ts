import { describe, it, expect, vi } from 'vitest';

vi.mock('../../services/db', () => ({ persistSaveGame: vi.fn(async () => undefined) }));
import { useGameStore } from '../../store/gameStore';
import { generateDistrictTeams } from '../../generators/rosterGenerator';
import { RISE, riseEdge, riseLevel } from '../opponentsRise';
import { calculateMatchupDelta } from '../matchEngine';
import { simulateMacroMatch, teamStarterRating } from '../macroSim';
import { generateWeeklyDilemma } from '../dilemmaEngine';
import { BOOSTER_CASH_SEASON_CAP, offerTerms, SELF_REPORT } from '../compliance';
import { getUserMatchup } from '../userMatchup';

const store = useGameStore;
const me = () => store.getState().leagueTeams.find((t) => t.id === store.getState().userTeamId)!;

describe('Opponents rise to the occasion', () => {
  it('grows with the winning streak and with every playoff round, up to a limit', () => {
    expect(riseLevel(0, null)).toBe(0);
    expect(riseLevel(RISE.streakFrom, null)).toBe(0);
    expect(riseLevel(20, null)).toBeGreaterThan(0);
    expect(riseLevel(30, null)).toBeGreaterThan(riseLevel(20, null));
    expect(riseLevel(400, null)).toBe(1);
    const rounds = [0, 1, 2, 3, 4].map((round) => riseLevel(RISE.streakFrom * 2, { round, rounds: 5 }));
    expect([...rounds].sort((a, b) => a - b)).toEqual(rounds);
    // A team without a run gets ordinary playoff opponents
    expect(riseLevel(0, { round: 4, rounds: 5 })).toBe(0);
    expect(riseLevel(400, { round: 4, rounds: 5 })).toBe(1);
  });

  it('gives at most three points, in full against the same level, and nothing to a better team', () => {
    expect(riseEdge(1, 20)).toBe(3);
    expect(riseEdge(1, 0)).toBe(3);
    expect(riseEdge(1, -1.5)).toBeCloseTo(1.5);
    expect(riseEdge(1, -3)).toBe(0);
    expect(riseEdge(1, -10)).toBe(0);
    expect(riseEdge(undefined, 20)).toBe(0);
    expect(riseEdge(0, 20)).toBe(0);
  });

  it('works the same way in live and simmed games', () => {
    const [strong, weak] = generateDistrictTeams();
    strong.gameDayEdge = 2 + teamStarterRating(weak) - teamStarterRating(strong); // nearly the same level, where the edge counts
    const live = () => calculateMatchupDelta('INSIDE_RUN', strong, weak).delta;
    const before = live();
    strong.riseLevel = 1;
    expect(before - live()).toBeCloseTo(RISE.maxEdge);
    const margin = () => {
      let sum = 0;
      for (let i = 0; i < 600; i++) {
        const box = simulateMacroMatch('g', 9, strong, weak);
        sum += box.homeScore - box.awayScore;
      }
      return sum / 600;
    };
    const risen = margin();
    strong.riseLevel = 0;
    expect(margin()).toBeGreaterThan(risen + 2);
  });

  it('counts the streak across the season and drops it with a loss', () => {
    store.getState().newGame('EASY', 'Maryland');
    const play = (won: boolean) => {
      while (!getUserMatchup(store.getState())) store.getState().advanceWeek();
      const m = getUserMatchup(store.getState())!;
      const home = m.home.id === me().id;
      store.getState().recordUserGame({ homeTeam: m.home, awayTeam: m.away, homeScore: home === won ? 30 : 3, awayScore: home === won ? 3 : 30, playerGameStats: {} } as never);
      store.getState().advanceWeek();
    };
    play(true);
    play(true);
    expect(me().winRun).toBe(2);
    me().winRun = 30;
    play(true);
    expect(me().winRun).toBe(31);
    expect(me().riseLevel).toBeGreaterThan(0);
    play(false);
    expect(me().winRun).toBe(0);
    expect(me().riseLevel).toBe(0);
  });
});

describe('Bigger booster money for strong programs', () => {
  it('leaves other programs as they were', () => {
    expect(offerTerms('PAYOFF', 80, false)).toEqual({ interest: 60, cash: 0, evidence: 20 });
    const top = offerTerms('PAYOFF', 99, false);
    expect(top.interest).toBeGreaterThan(60);
    expect(top.cash).toBe(300);
    expect(top.evidence).toBeGreaterThan(20);
    expect(offerTerms('PAYOFF', 99, false, BOOSTER_CASH_SEASON_CAP - 100).cash).toBe(100);
    expect(offerTerms('PAYOFF', 99, false, BOOSTER_CASH_SEASON_CAP).cash).toBe(0);
  });

  it('pays up to the season cap, and self-reporting gives it all back', () => {
    store.getState().newGame('EASY', 'Maryland');
    me().prestige = 99;
    const start = store.getState().coachPoints;
    const prospects = store.getState().scoutingPool.filter((p) => p.source !== 'TRYOUT' && p.source !== 'MULTI_SPORT').slice(0, 6);
    prospects.forEach((p) => store.getState().makeBoosterOffer(p.id, 'PAYOFF'));
    expect(prospects.length).toBeGreaterThan(3);
    expect(store.getState().coachPoints).toBe(start + BOOSTER_CASH_SEASON_CAP);
    store.getState().selfReport();
    expect(store.getState().coachPoints).toBe(start - SELF_REPORT.QUIET.fine);
    // A clean slate doesn't open a second pot the same season
    const next = store.getState().scoutingPool.find((p) => p.source !== 'TRYOUT' && p.source !== 'MULTI_SPORT' && !p.boosterOffers)!;
    store.getState().makeBoosterOffer(next.id, 'PAYOFF');
    expect(store.getState().coachPoints).toBe(start - SELF_REPORT.QUIET.fine);
  });
});

describe('The envelope for an empty budget', () => {
  it('finds only a coach who is nearly out of Coach Points', () => {
    const [team] = generateDistrictTeams();
    team.programMeters.boosterApproval = 80;
    const seen = (cp: number) => Array.from({ length: 400 }, () => generateWeeklyDilemma(3, team, [], [], cp)?.templateId).filter((id) => id === 'BROKE_PROGRAM').length;
    expect(seen(500)).toBe(0);
    expect(seen(20)).toBeGreaterThan(40);
    expect(Array.from({ length: 200 }, () => generateWeeklyDilemma(3, team, ['BROKE_PROGRAM'], [], 20)?.templateId)).not.toContain('BROKE_PROGRAM');
  });
});
