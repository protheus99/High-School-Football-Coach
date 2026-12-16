import { describe, it, expect, vi } from 'vitest';
import { generateDistrictTeams } from '../../generators/rosterGenerator';
import { GAME_BALL_EXPOSURE_CAP, awardGameBall, gameBallSkill } from '../postGame';
import { PRESS_COACH_POINTS, PRESS_TONES, PRESS_TOPICS, PressContext, PressSeason, buildPressContext, pickPressQuestion, pressHeadline, pressReaction } from '../pressConference';
import { recruitScore } from '../collegeRecruitingEngine';
import { GameSimulationState, PlayEvent } from '../../types/game';

vi.mock('../../services/db', () => ({ persistSaveGame: vi.fn(async () => undefined) }));
import { useGameStore } from '../../store/gameStore';

describe('Player of the Game', () => {
  it('adds a point to a key skill and college exposure (three a season), never the overall rating', () => {
    const [team] = generateDistrictTeams();
    const player = team.roster.find((p) => p.position === 'RB')!;
    const skill = gameBallSkill(player);
    const before = { skill: player.attributes[skill], ovr: player.overallRating, score: recruitScore(player, false) };
    const first = awardGameBall(player, 2026);
    expect(first).toEqual({ skill, exposure: true });
    expect(player.attributes[skill]).toBe(Math.min(99, before.skill + 1));
    expect(player.overallRating).toBe(before.ovr);
    expect(recruitScore(player, false)).toBe(before.score + 1);
    for (let i = 1; i < GAME_BALL_EXPOSURE_CAP; i++) awardGameBall(player, 2026);
    expect(awardGameBall(player, 2026).exposure).toBe(false); // the fourth this season: skill and headline only
    expect(player.recruiting.exposure).toBe(GAME_BALL_EXPOSURE_CAP);
    expect(awardGameBall(player, 2027).exposure).toBe(true); // a new season
    expect(player.gameBalls).toBe(GAME_BALL_EXPOSURE_CAP + 2);
  });
});

const context = (over: Partial<PressContext> = {}): PressContext => {
  const [team] = generateDistrictTeams();
  const starters = team.roster.filter((p) => p.depthChartTier === 1);
  const [a] = starters;
  return {
    teamName: 'Westlake',
    opponentName: 'Lake Travis',
    won: true,
    ours: 24,
    theirs: 21,
    margin: 3,
    score: '24-21',
    week: 12,
    playoff: false,
    record: { wins: 5, losses: 1 },
    gamesPlayed: 6,
    regularSeasonGames: 10,
    homecoming: false,
    seniorNight: false,
    opener: false,
    firstSeasonHere: false,
    titleGame: false,
    districtTitle: false,
    playoffSpot: false,
    overtime: false,
    blewTenPointLead: false,
    changedPlanAtHalftime: true,
    ourRank: null,
    theirRank: null,
    favored: 0,
    winStreak: 1,
    lossStreak: 0,
    fourthDown: { converted: true, spot: '4th and 2 at your own 38' },
    turnoversLost: 0,
    takeaways: 0,
    ballHawkPicks: 0,
    penalties: 3,
    weather: 'CLEAR',
    carries: 30,
    startersOut: 0,
    fierySpeech: false,
    youngStarters: [],
    toughSchedule: false,
    gameBall: a,
    gameBallLine: '27 car, 183 yds, 2 TD',
    ...over
  };
};

/** Every story at once, plus the variants that flip a topic's answers (win or loss, made or missed...). */
const everything = (): PressContext[] => {
  const [team] = generateDistrictTeams();
  const s = team.roster.filter((p) => p.depthChartTier === 1);
  const all: Partial<PressContext> = {
    rivalry: { name: 'Jubilee Cup', trophy: true },
    homecoming: true,
    seniorNight: true,
    opener: true,
    playoffSpot: true,
    districtTitle: true,
    overtime: true,
    late: { scoredBy: 'US', time: '0:41', player: s[0], fieldGoal: false },
    halftimeSwing: { kind: 'COMEBACK', halftime: '7-14' },
    ourRank: 4,
    theirRank: 2,
    favored: -0.2,
    winStreak: 5,
    record: { wins: 6, losses: 1 },
    gamesPlayed: 7,
    turnoversLost: 4,
    takeaways: 3,
    ballHawk: s[5],
    ballHawkPicks: 2,
    penalties: 9,
    weather: 'HEAVY_RAIN',
    longTd: { player: s[1], yards: 72 },
    bigLine: { player: s[1], line: '22 car, 214 yds, 3 TD' },
    defStar: { player: s[6], line: '13 tkl, 3 sack' },
    kick: { made: true, kicker: s[7] },
    injury: { player: s[2], when: 'in the 3rd quarter' },
    backupQb: { backup: s[3], starter: s[4] },
    startersOut: 3,
    offensePlan: { name: 'Air Raid', usual: 'Spread', theirDefense: '4-3' },
    defensePlan: 'Stop Run',
    fierySpeech: true,
    prospect: s[0],
    commitment: { player: s[0], college: 'State University' },
    youngStarters: s.slice(8, 11),
    freshmanStar: { player: s[8], line: '9 tkl' },
    senior: { player: s[9], line: '6 rec, 120 yds' },
    next: { name: 'Dripping Springs', record: '4-2', offense: 'Spread' },
    district: { record: '3-1', behind: true, gameNumber: 4 },
    toughSchedule: true
  };
  const won = context(all);
  return [
    won,
    context({ ...all, won: false, ours: 21, theirs: 24, score: '21-24', late: { scoredBy: 'THEM', time: '1:02', fieldGoal: false }, kick: { made: false, kicker: s[7] }, halftimeSwing: { kind: 'COLLAPSE', halftime: '14-7' }, blewTenPointLead: false, lossStreak: 3, record: { wins: 1, losses: 3 }, favored: 0.3 }),
    context({ ...all, won: true, ours: 45, theirs: 0, margin: 45, score: '45-0', firstSeasonHere: true, fourthDown: { converted: false, spot: '4th and 1 at their 30' }, record: { wins: 1, losses: 2 } }),
    context({ ...all, won: false, ours: 0, theirs: 35, margin: 35, score: '0-35', blewTenPointLead: true, weather: 'EXTREME_HEAT' }),
    context({ ...all, ours: 42, theirs: 38, margin: 4, score: '42-38', record: { wins: 7, losses: 0 }, gamesPlayed: 7 }),
    context({ ...all, ours: 10, theirs: 7, score: '10-7', weather: 'HIGH_WIND' }),
    context({ ...all, playoff: true, playoffRound: 'Regional Final', nextRound: 'State Semifinal' }),
    context({ ...all, playoff: true, won: false, ours: 14, theirs: 28, margin: 14, score: '14-28', playoffRound: 'Area' }),
    context({ ...all, playoff: true, titleGame: true }),
    context({ ...all, playoff: true, titleGame: true, won: false, ours: 20, theirs: 27, margin: 7, score: '20-27' }),
    context({ ...all, overtime: false, districtTitle: false, won: false, ours: 17, theirs: 20, score: '17-20', late: { scoredBy: 'THEM', time: '0:30', fieldGoal: true }, gamesPlayed: 5, record: { wins: 3, losses: 2 } })
  ];
};

describe('Press conference', () => {
  it('has 56 topics, each with three wordings and three answers in three tones wherever it fits', () => {
    expect(PRESS_TOPICS).toHaveLength(56);
    expect(new Set(PRESS_TOPICS.map((t) => t.id)).size).toBe(56);
    const fits = new Set<string>();
    for (const c of everything()) {
      PRESS_TOPICS.filter((t) => t.when(c)).forEach((t) => {
        fits.add(t.id);
        const wordings = t.ask(c).filter(Boolean) as [string, string][];
        const answers = t.answers(c).filter(Boolean) as { tone: string; text: string }[];
        const label = t.id;
        expect({ label, wordings: wordings.length >= 2, answers: answers.length }).toEqual({ label, wordings: true, answers: 3 });
        answers.forEach((a) => expect(PRESS_TONES[a.tone as keyof typeof PRESS_TONES]).toBeDefined());
        const text = [...wordings.map((w) => w[1]), ...answers.map((a) => a.text)].join(' ');
        expect({ label, text }).not.toMatchObject({ text: expect.stringMatching(/\bundefined\b|\bnull\b|\bNaN\b|\{|\}|\b[Bb]racket/) }); // whole words: Hernandez holds "nan"
      });
    }
    expect([...PRESS_TOPICS.map((t) => t.id)].filter((id) => !fits.has(id))).toEqual([]); // every topic can come up
  });

  it('asks the biggest story of the night, each topic once a season, with no wording repeated until all are used', () => {
    const rivalry = context({ rivalry: { name: 'Jubilee Cup', trophy: true } });
    expect(pickPressQuestion(rivalry, [], 2026, () => 0)!.id).toBe('RIVALRY_WIN'); // before the 4th-down call
    const plain = context({ fourthDown: undefined, margin: 20, ours: 34, theirs: 14, score: '34-14', gameBall: undefined });
    const first = pickPressQuestion(plain, [], 2026, () => 0)!;
    expect(first.id).toBe('WIN_MEANS');
    expect(pickPressQuestion(plain, [{ questionId: 'WIN_MEANS', year: 2026, week: 5, phrasing: 0 }], 2026)).toBeNull(); // nothing else fits: no press
    const used = [0, 1].map((phrasing) => ({ questionId: 'WIN_MEANS', year: 2020 + phrasing, week: 5, phrasing }));
    expect(pickPressQuestion(plain, used, 2026)!.phrasing).toBe(2);
  });

  it('spreads a season across many topics', () => {
    const history: { questionId: string; year: number; week: number; phrasing: number }[] = [];
    const contexts = everything();
    for (let week = 1; week <= 14; week++) {
      const q = pickPressQuestion({ ...contexts[week % contexts.length], week }, history, 2026);
      if (q) history.push({ questionId: q.id, year: 2026, week, phrasing: q.phrasing });
    }
    expect(new Set(history.map((h) => h.questionId)).size).toBe(history.length);
  });

  it('gives every tone the same reaction, only in things the coach sees', () => {
    for (const [tone, info] of Object.entries(PRESS_TONES)) {
      const fx = pressReaction({ id: 'x', tone: tone as keyof typeof PRESS_TONES, text: 'Hi.' });
      expect(info.up.length + info.down.length + (info.opponentFiredUp ? 1 : 0)).toBeGreaterThan(0);
      expect(Math.abs(fx.rating)).toBeLessThanOrEqual(1);
      expect(Math.abs(fx.nextGame)).toBeLessThanOrEqual(1);
      expect(fx.chips.length).toBe(fx.rows.length);
      fx.chips.forEach((c) => expect(c.text).not.toMatch(/board trust|discipline|compliance/i));
    }
    const skip = pressReaction(null);
    expect(skip).toMatchObject({ coachPoints: -PRESS_COACH_POINTS, rating: 0, nextGame: 0, opponentNextGame: 0 });
    const named = pressReaction({ id: 'x', tone: 'CREDIT', text: 'He was special.', playerId: 'p1', playerName: 'G. Chambers' });
    expect(named.exposurePlayerId).toBe('p1');
    expect(named.chips.map((c) => c.text)).toContain('G. Chambers college exposure +1');
  });

  it("writes tomorrow's headline from the quote", () => {
    const q = pickPressQuestion(context(), [], 2026, () => 0)!;
    const answer = q.answers.find((a) => a.tone === 'CONFIDENT')!;
    expect(pressHeadline(q, answer).headline).toBe(`Westlake coach: “${answer.text.split(/(?<=[.!?])\s/)[0].replace(/[.]$/, '')}”`);
    expect(pressHeadline(q, null).headline).toBe('Westlake coach skips the press after the win');
  });

  it('reads the game: your 4th-down attempt, a halftime comeback, a late winner and the losing streak', () => {
    const [home, away] = generateDistrictTeams();
    const scorer = home.roster.find((p) => p.position === 'RB')!;
    const ev = (over: Partial<PlayEvent>): PlayEvent =>
      ({ playId: 'p', quarter: 2, clockTimeRemainingSeconds: 300, down: 1, distance: 10, yardLine: 40, possessionTeamId: home.id, playConcept: 'INSIDE_RUN', yardsGained: 3, isTurnover: false, isScore: false, textCommentary: '', isLeverageMoment: false, ...over }) as PlayEvent;
    const game = {
      gameId: 'y2026_w12_h_a',
      homeTeam: home,
      awayTeam: away,
      homeScore: 21,
      awayScore: 17,
      weather: 'CLEAR',
      overtime: undefined,
      eventLog: [
        ev({ snapQuarter: 2, snapTeamId: away.id, homeScoreAfter: 0, awayScoreAfter: 14 }),
        ev({ snapQuarter: 3, snapTeamId: home.id, snapDown: 4, snapDistance: 2, snapYardLine: 38, down: 1, homeScoreAfter: 7, awayScoreAfter: 14 }),
        ev({ snapQuarter: 4, quarter: 4, snapTeamId: home.id, homeScoreAfter: 14, awayScoreAfter: 17 }),
        ev({ snapQuarter: 4, quarter: 4, clockTimeRemainingSeconds: 64, snapTeamId: home.id, isScore: true, scoreType: 'TOUCHDOWN', ballCarrierPlayerId: scorer.id, homeScoreAfter: 20, awayScoreAfter: 17 }),
        ev({ snapQuarter: 4, quarter: 4, clockTimeRemainingSeconds: 64, snapTeamId: home.id, isTry: true, isScore: true, scoreType: 'PAT', homeScoreAfter: 21, awayScoreAfter: 17 })
      ]
    } as unknown as GameSimulationState;
    const schedule = [5, 6, 7].map((w) => ({ gameId: `g${w}`, week: w, homeTeamId: home.id, awayTeamId: 'x', isDistrictGame: false, homeScore: 0, awayScore: 7 }));
    const season: PressSeason = { schedule, teams: [home, away], districtTeams: [home, away], finishSpots: 0, ourRank: null, theirRank: null, favored: 0, homecoming: false, seniorNight: false, firstSeasonHere: false, titleGame: false };
    const c = buildPressContext({ game, team: home, userTeamId: home.id, week: 12, season, changedPlanAtHalftime: false });
    expect(c.fourthDown).toEqual({ converted: true, spot: '4th and 2 at your own 38' });
    expect(c.halftimeSwing).toEqual({ kind: 'COMEBACK', halftime: '0-14' });
    expect(c.late).toMatchObject({ scoredBy: 'US', time: '1:04', fieldGoal: false });
    expect(c.late?.player?.id).toBe(scorer.id);
    expect(c.won).toBe(true);
    expect(c.lossStreak).toBe(0); // this win ends the three-game streak
    const lost = buildPressContext({ game: { ...game, homeScore: 10, awayScore: 17, eventLog: [] }, team: home, userTeamId: home.id, week: 12, season, changedPlanAtHalftime: false });
    expect(lost.lossStreak).toBe(4);
  });

  it('holds what the press heard until this week’s game is in the books: your edge, or the opponent’s', () => {
    useGameStore.getState().startNewSeason();
    const { userTeamId } = useGameStore.getState();
    const team = () => useGameStore.getState().districtTeams.find((t) => t.id === userTeamId)!;
    const firstGame = Math.min(...useGameStore.getState().seasonSchedule.filter((g) => g.homeTeamId === userTeamId || g.awayTeamId === userTeamId).map((g) => g.week));
    useGameStore.setState({ currentWeek: firstGame, coachPoints: 100 });
    const question = pickPressQuestion(context({ week: firstGame }), [], 2026, () => 0)!;
    useGameStore.getState().answerPress(question, { id: 'confident', tone: 'CONFIDENT', text: "I'd make that call every week." });
    expect(team().pendingOpponentEdge).toBe(1);
    expect(team().pressNote).toMatchObject({ theirs: 1, active: false });
    useGameStore.getState().advanceWeek();
    expect(team().opponentEdge).toBe(1); // next week's opponent is fired up
    expect(team().pressNote?.active).toBe(true);
    expect(useGameStore.getState().pressLog.at(-1)).toMatchObject({ questionId: question.id, phrasing: question.phrasing, tone: 'CONFIDENT' });
    const board = team().programMeters.schoolBoardTrust;
    useGameStore.getState().answerPress(question, { id: 'credit', tone: 'CREDIT', text: 'I trust my guys.' });
    expect(team().pendingFridayEdge).toBe(1);
    const cp = useGameStore.getState().coachPoints;
    useGameStore.getState().answerPress(question, null);
    expect(useGameStore.getState().coachPoints).toBe(Math.max(0, cp - PRESS_COACH_POINTS)); // leaving costs ₡
    expect(team().programMeters.schoolBoardTrust).toBe(board); // the press never moves a hidden meter
  });
});
