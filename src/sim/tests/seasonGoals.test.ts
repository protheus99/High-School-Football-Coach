import { describe, it, expect } from 'vitest';
import {
  adminGoals,
  adminWinTarget,
  buildWishes,
  chanceToReach,
  easeWish,
  expectedWins,
  gameFee,
  goalGame,
  goalStatus,
  newPledge,
  newSeasonGoals,
  PLEDGE_TIERS,
  pledgeWeeklyCp,
  seasonFees,
  settleSeason,
  sponsorWeeklyCp,
  winChance,
  winDistribution,
  winsAtChance,
  type GoalGame,
  type SeasonOutcome
} from '../seasonGoals';
import { weeklyCpBreakdown, weeklyCpIncome } from '../coachPoints';
import { improvementReputation } from '../jobMarket';

const season = (gaps: number[]): GoalGame[] =>
  gaps.map((gap, i) => goalGame({ gameId: `g${i}`, week: 8 + i, ratingGap: gap, home: i % 2 === 0, isDistrict: i >= 3 }));
const outcome = (wins: boolean[], extra: Partial<SeasonOutcome> = {}): SeasonOutcome => ({
  results: wins.map((won, i) => ({ gameId: `g${i}`, week: 8 + i, won, isDistrict: i >= 3 })),
  ineligibleAfterLastReport: 0,
  teamGpa: 3,
  suspensions: 0,
  stateWarning: false,
  madePlayoffs: false,
  districtTitle: false,
  playoffWins: 0,
  stateTitle: false,
  nationalTop10: false,
  nationalTitle: false,
  ...extra
});

describe('Win chances and expected wins', () => {
  it('uses the game logistic with home field worth one point', () => {
    expect(winChance(0)).toBeCloseTo(0.5, 6);
    expect(winChance(1)).toBeCloseTo(0.62, 2);
    expect(winChance(0, true)).toBeCloseTo(winChance(1), 6);
    expect(winChance(0, false)).toBeCloseTo(winChance(-1), 6);
  });
  it('adds games into expected wins and a win distribution that sums to one', () => {
    const chances = season([3, 0, -2, 1, 0, 4, -1, 2, 0, 1]).map((g) => g.chance);
    const dist = winDistribution(chances);
    expect(dist.reduce((s, p) => s + p, 0)).toBeCloseTo(1, 9);
    expect(dist.reduce((s, p, k) => s + p * k, 0)).toBeCloseTo(expectedWins(chances), 9);
  });
});

describe('Targets hit their chance', () => {
  it.each([-6, -3, 0, 3, 6])('a team %i points off its schedule still reaches the 75%% target about 3 times in 4', (offset) => {
    const games = season(Array.from({ length: 10 }, (_, i) => offset + ((i % 5) - 2)));
    const chances = games.map((g) => g.chance);
    const n = winsAtChance(chances, 0.75);
    expect(chanceToReach(n, 0, chances)).toBeGreaterThanOrEqual(0.75 - 1e-9);
    expect(chanceToReach(n + 1, 0, chances)).toBeLessThan(0.75);
  });
  it('matches a simulation of the same games', () => {
    const chances = season([2, 1, 0, 0, -1, 1, 3, -2, 0, 1]).map((g) => g.chance);
    const n = winsAtChance(chances, 0.6);
    let hit = 0;
    const runs = 20000;
    for (let r = 0; r < runs; r++) if (chances.filter((c) => Math.random() < c).length >= n) hit++;
    expect(hit / runs).toBeGreaterThan(0.57);
  });
  it('gives equally likely targets to a small school and a powerhouse', () => {
    const weak = season(Array(10).fill(-4)).map((g) => g.chance);
    const strong = season(Array(10).fill(4)).map((g) => g.chance);
    expect(adminWinTarget(weak)).toBeLessThan(adminWinTarget(strong));
    expect(adminWinTarget(weak)).toBeGreaterThanOrEqual(1);
  });
  it('raises the target when weak opponents are booked', () => {
    const base = season([0, 0, 0, 0, 0, 0, 0, 0, 0, 0]).map((g) => g.chance);
    const easier = season([4, 4, 4, 0, 0, 0, 0, 0, 0, 0]).map((g) => g.chance);
    expect(expectedWins(easier)).toBeGreaterThan(expectedWins(base));
    expect(adminWinTarget(easier)).toBeGreaterThanOrEqual(adminWinTarget(base));
  });
});

describe('Admin goals, pledges and wishes', () => {
  const games = season([2, 1, 0, 1, 0, -1, 2, 0, 1, 3]);
  it('sets the win goal, the chosen program goal and the improvement bonus after year one', () => {
    const goals = adminGoals(games.map((g) => g.chance), 'strongFinish', { lastYearWins: 5, gpaLine: 2.9 });
    expect(goals.map((g) => g.kind)).toEqual(['wins', 'program', 'improvement']);
    expect(goals[2].target).toBe(7);
    expect(adminGoals([0.5], 'gpa', { lastYearWins: null, gpaLine: 2.9 })).toHaveLength(2);
  });
  it('pays the pledge weeks 4 to 23, halved from week 14 when the coach stood by it', () => {
    const solid = newPledge('solid', games);
    expect(pledgeWeeklyCp(solid, 3)).toBe(0);
    expect(pledgeWeeklyCp(solid, 4)).toBe(10);
    expect(pledgeWeeklyCp(solid, 23)).toBe(10);
    expect(pledgeWeeklyCp(solid, 24)).toBe(0);
    expect(pledgeWeeklyCp({ ...solid, halved: true }, 13)).toBe(10);
    expect(pledgeWeeklyCp({ ...solid, halved: true }, 14)).toBe(5);
    expect(pledgeWeeklyCp(newPledge('stay', games), 10)).toBe(5);
    expect(newPledge('stay', games).wishes).toHaveLength(0);
  });
  it('offers 2 Solid wishes at 75 and 3 Big year wishes at 100/100/150, each fitting the pledge chance', () => {
    const solid = buildWishes('solid', games);
    expect(solid.map((w) => w.reward)).toEqual([75, 75]);
    solid.forEach((w) => expect(w.chance).toBeGreaterThanOrEqual(0.6 - 1e-9));
    const big = buildWishes('big', games);
    expect(big.map((w) => w.reward)).toEqual([100, 100, 150]);
    big.forEach((w) => expect(w.chance).toBeGreaterThanOrEqual(0.25 - 1e-9));
  });
  it('gives the weakest team a full list: one win or the likeliest finish, never fewer wishes than the pledge has', () => {
    const hopeless = games.map((g) => ({ ...g, chance: 0.01 }));
    for (const [tier, count] of [['solid', 2], ['big', 3]] as const) {
      const wishes = buildWishes(tier, hopeless, [{ id: 'po', kind: 'playoffs', label: 'Make the playoffs', chance: 0.02 }]);
      expect(wishes).toHaveLength(count);
      expect(wishes.map((w) => w.reward)).toEqual(PLEDGE_TIERS[tier].rewards);
      wishes.forEach((w, i) => expect(w.chance).toBeLessThanOrEqual(wishes[Math.max(0, i - 1)].chance));
      expect(wishes.find((w) => w.kind === 'wins')?.label).toBe('Win at least 1 game');
    }
  });
  it('judges a season saved with a short wish list on the wishes it has', () => {
    const lost = { results: [], playoffWins: 0 } as unknown as Parameters<typeof settleSeason>[1];
    for (const tier of ['solid', 'big'] as const) {
      const none = newSeasonGoals(2027, games, [], { ...newPledge(tier, games), wishes: [] });
      const settled = settleSeason(none, lost);
      expect(settled.boosterApproval).toBe(0);
      expect(settled.lockBigYearNextSeason).toBe(false);
      const one = { ...none, pledge: { ...none.pledge, wishes: [{ ...newPledge(tier, games).wishes[0], kind: 'wins' as const, target: 0 }] } };
      expect(settleSeason(one, lost).boosterApproval).toBe(PLEDGE_TIERS[tier].approvalIfMet);
      expect(settleSeason(one, lost).lockBigYearNextSeason).toBe(false);
    }
  });
  it('offers a finish wish only when its chance fits', () => {
    const cands = [
      { id: 'title', kind: 'stateTitle' as const, label: 'Win the state title', chance: 0.08 },
      { id: 'po', kind: 'playoffs' as const, label: 'Make the playoffs', chance: 0.9 }
    ];
    expect(buildWishes('solid', games, cands).some((w) => w.id === 'title')).toBe(false);
    expect(buildWishes('solid', games, cands).some((w) => w.id === 'po')).toBe(true);
  });
  it('eases a wish to less than half the reward, from the games left', () => {
    const wish = buildWishes('big', games).find((w) => w.kind === 'wins')!;
    const eased = easeWish(wish, 1, games.slice(5).map((g) => g.chance));
    expect(eased.reward).toBeLessThan(wish.reward / 2);
    expect(eased.target).toBeLessThanOrEqual(wish.target);
    expect(eased.eased).toBe(true);
  });
  it('labels the mid-season status', () => {
    expect(goalStatus(0.7)).toBe('On track');
    expect(goalStatus(0.5)).toBe('Close');
    expect(goalStatus(0.2)).toBe('Behind');
    expect(goalStatus(0.001)).toBe('Out of reach');
  });
});

describe('Game fees and sponsors', () => {
  it('follows the fee table and caps three games at 450', () => {
    expect([0.2, 0.4, 0.6, 0.7, 0.9].map(gameFee)).toEqual([150, 100, 50, 25, 0]);
    expect(seasonFees([0.1, 0.1, 0.1, 0.1])).toBe(450);
    expect(seasonFees([0.9, 0.95, 0.85])).toBe(0);
  });
  it('pays sponsors 10 a spot on home games in weeks 8 to 23', () => {
    expect(sponsorWeeklyCp(2, 9, true)).toBe(20);
    expect(sponsorWeeklyCp(2, 9, false)).toBe(0);
    expect(sponsorWeeklyCp(2, 7, true)).toBe(0);
    expect(sponsorWeeklyCp(1, 23, true)).toBe(10);
    expect(sponsorWeeklyCp(5, 24, true)).toBe(0);
  });
});

describe('Settling the season', () => {
  const games = season([2, 1, 0, 1, 0, -1, 2, 0, 1, 3]);
  const goals = () => newSeasonGoals(2027, games, adminGoals(games.map((g) => g.chance), 'strongFinish', { lastYearWins: 4, gpaLine: 3 }), newPledge('big', games));
  it('pays and rewards a season that meets everything', () => {
    const o = outcome(Array(10).fill(true));
    const s = settleSeason(goals(), o);
    expect(s.admin.every((g) => g.met)).toBe(true);
    expect(s.boardSupport).toBe(10);
    expect(s.boosterApproval).toBe(4);
    expect(s.lockBigYearNextSeason).toBe(false);
    expect(s.cp).toBe(300 + 350);
    expect(s.met).toBe(s.set);
  });
  it('costs board support and approval, and locks Big year, in a bad season; improvement costs nothing', () => {
    const o = outcome(Array(10).fill(false), { teamGpa: 2 });
    const s = settleSeason(goals(), o);
    expect(s.boardSupport).toBe(-10);
    expect(s.boosterApproval).toBe(-8);
    expect(s.lockBigYearNextSeason).toBe(true);
    expect(s.cp).toBe(0);
    expect(s.history.wins).toBe(0);
  });
  it('strong finish needs 3 of the last 4', () => {
    const g = () => newSeasonGoals(2027, games, adminGoals([0.5], 'strongFinish', { lastYearWins: null, gpaLine: 3 }), newPledge('stay', games));
    const win = (w: boolean[]) => settleSeason(g(), outcome(w)).admin[1].met;
    expect(win([false, false, false, false, false, false, true, true, true, false])).toBe(true);
    expect(win([true, true, true, true, true, true, true, true, false, false])).toBe(false);
  });
  it('Solid: both wishes missed costs 4, one of two is neutral, both met gives 4', () => {
    const solid = newSeasonGoals(2027, games, [], newPledge('solid', games));
    expect(settleSeason(solid, outcome(Array(10).fill(false))).boosterApproval).toBe(-4);
    expect(settleSeason(solid, outcome(Array(10).fill(true))).boosterApproval).toBe(4);
  });
});

describe('Coach point income breakdown', () => {
  it('stays equal to the old formula and adds up', () => {
    expect(weeklyCpIncome(9, ['BIGGER_BUDGET'], 85)).toBe(120);
    expect(weeklyCpIncome(9, [], 30)).toBe(90);
    const b = weeklyCpBreakdown(9, ['BIGGER_BUDGET', 'DEEP_POCKETS'], 85, { win: 'playoff', staff: { weeklyCoachPoints: 17, coachPointMultiplier: 1.1 } });
    expect(b.base).toBe(110);
    expect(b.board).toBe(10);
    expect(b.wins).toBe(40);
    expect(b.playoffs).toBe(40);
    expect(b.staff).toBe(Math.round(120 * 1.1) - 120 + 17);
    expect(b.total).toBe(b.base + b.board + b.wins + b.staff);
    expect(b.total).toBe(Math.round(120 * 1.1) + 17 + 40);
  });
});

describe('Reputation from improvement', () => {
  const season = (year: number, wins: number, expectedWins?: number) => ({ year, school: 'X', wins, losses: 10 - wins, playoffWins: 0, stateTitle: false, collegeSignees: 0, points: 0, ...(expectedWins !== undefined && { expectedWins }) });
  const career = (seasons: ReturnType<typeof season>[]) => ({ seasons }) as never;
  it('adds up to 6 for beating expectations and up to 3 for big jumps, and nothing for old careers', () => {
    expect(improvementReputation(career([season(1, 5), season(2, 5)]))).toBe(0);
    expect(improvementReputation(career([season(1, 9, 6)]))).toBeCloseTo(6, 6);
    expect(improvementReputation(career([season(1, 2, 6)]))).toBeCloseTo(-6, 6);
    expect(improvementReputation(career([season(1, 7, 6)]))).toBeCloseTo(2, 6);
    expect(improvementReputation(career([season(1, 3), season(2, 6)]))).toBeCloseTo(1.5, 6);
  });
});
