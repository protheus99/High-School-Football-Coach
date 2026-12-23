import { create } from 'zustand';
import {
  Team,
  GameSimulationState,
  NarrativeDilemma,
  FeederProspect,
  PitchTopic,
  DilemmaChoice,
  DepthChartTier,
  Player,
  StateAndNationalPolls,
  PlayerRankingsAndStatsState,
  ScheduledGame,
  DilemmaRecord,
  FeederOutcome,
  GradeFix,
  MisconductThread
} from '../types/game';
import { adoptClassLeague, buildClassWorld, classPlayoffRounds, classPlayoffs, classSchedule, classSchoolPrestige, ClassTarget, pickClassSchool } from '../sim/classLeague';
import { cachedStateTeams, teamsFor } from '../data/teamData';
import { topClassName, topClassSchool } from '../data/topClasses';
import { buildCustomLeague, buildTexasLeague, Difficulty, findDistrict, GameWorld, LeagueStructure, seasonLength, difficultyForPrestige } from '../sim/league';
import {
  applyGameResult,
  FEEDER_SIGNING_WEEK,
  FIRST_NON_DISTRICT_WEEK,
  forfeitMostRecentDistrictWin,
  getSeasonPhase,
  getTeamGameForWeek,
  LAST_REGULAR_SEASON_WEEK
} from '../sim/scheduleEngine';
import { generateWeeklyDilemma, executeDilemmaDecision, dilemmaFitsStaff, DILEMMA_COOLDOWN_WEEKS } from '../sim/dilemmaEngine';
import { exposureNews } from '../sim/dilemmaExposures';
import { TEMPLATES } from '../sim/dilemmaTemplates';
import { afterThreadChoice, buildThreadStep, CoachBench, maybeStartThread, NO_BENCH, reckoningInvalidates, threadSeverity } from '../sim/billyMartin';
import { canBookFix, GRADE_FIXES, isReportCardWeek, reviewKey, weeksToReportCard } from '../sim/grades';
import { attributeLabel, awardGameBall } from '../sim/postGame';
import { PRESS_BOOSTER_POINTS, PressAnswer, PressQuestion, PressRecord, pressHeadline, pressReaction } from '../sim/pressConference';
import {
  COLLEGE_ACTION_COSTS,
  CollegeAction,
  CollegeActionResult,
  RecruitingEvent,
  Signing,
  TIER_LABELS,
  advanceCollegeRecruiting,
  classCounts,
  isDivisionOne,
  performCollegeAction,
  resetSeasonRecruiting,
  runSigningDay,
  updateStarRatings
} from '../sim/collegeRecruitingEngine';
import {
  FEEDER_EVENTS,
  FeederEventType,
  TryoutSport,
  clearYearlyCooldowns,
  PROSPECT_ACTION_COSTS,
  generateFeederPool,
  inUserPipeline,
  CONTACT_ACTIONS,
  ContactAction,
  contactProspect,
  maybeMoveInArrival,
  pitchStarRecruit,
  enforceVarsityRosterLimit,
  resolveFeederClass,
  runFeederEvent,
  scoutProspect,
  visitProspect,
  boostProspect,
  COMMIT_THRESHOLD,
  currentCommitment,
  generateStatewideElite,
  resolveStatewideElite,
  RivalSigning
} from '../sim/feederEngine';
import {
  HEAT_DECAY,
  STRATEGY_FRESHMAN_ADJUSTMENT,
  RecruitingContext,
  advanceRivalRecruiting,
  buildRecruitingContext,
  chooseFeederStrategy,
  CLEAN_ETHICS,
  onProbation,
  PROBATION_FRESHMAN_PENALTY,
  PROBATION_SEASONS,
  removeImproperRecruits,
  restrictedOnProbation,
  initialFeederProfile,
  COACHING_CHANGE_CHANCE,
  weeklyDetectionChance,
  yearEndDetectionChance
} from '../sim/feederCompetition';
import { advanceRivalMoves, battleNews, recordContact, verbalCommitNews } from '../sim/recruitingBattle';
import { PitchReaction, pitchContact } from '../sim/recruitingPitch';
import { simulateMacroMatch, rollGameInjuries, teamStarterRating } from '../sim/macroSim';
import {
  evaluateAcademicReport,
  isAcademicallyAtRisk,
  processWeeklyInjuryHealing
} from '../sim/playerEngine';
import { advancePlayoffRound, BracketNode, bracketRoundForWeek, bracketRoundLabel, compactBracket, findUserNode, recordPlayoffResult, relinkBracketTeams, PlayoffBracketState } from '../sim/playoffEngine';
import { gameResultNews, generateWeeklyNewsStream, NewsArticle, rankingNews, rivalryWeekNews } from '../sim/newsEngine';
import { RivalryResult, applyRivalryWin, isTrophyName, rivalrySeries } from '../sim/rivalryEngine';
import { rivalryName } from '../data/rivalries';
import { allAmericanTeam, calculateSeasonAwards, honoredPlayers, SeasonAwardsRecord } from '../sim/awardsEngine';
import { fillExtraPositions, stateField } from '../sim/stateHonors';
import { computeHonors } from '../sim/honors';
import { generateNationalAndStatePolls } from '../sim/nationalRankingEngine';
import { collectResults } from '../sim/computerRankings';
import { advanceWidePool, generateWidePool, resolveWidePool } from '../sim/widePool';
import { HiredCoach, coachGrade, staffBonuses, staffGameDayEdge } from '../sim/coachingStaff';
import { NO_RECENT_TALKS, RecentTalks } from '../sim/talkPicker';
import { entrySource, track } from '../services/analytics';
import { commitStatus, gameContext, gpaBand, liveTally, moment, secondString, talkFamily, playerParams, pointsBand, prospectAfter, prospectParams, rankBand, ratingBand } from '../services/analyticsParams';
import { Career, CareerLength, CareerTerm, careerPoints, isCareerComplete, scoreSeason, vacateSeason } from '../sim/careerScore';
import {
  BoosterOffer,
  COMPLIANCE_TRAINING,
  ComplianceEvent,
  ComplianceState,
  RECORDS_CLEANUP,
  SELF_REPORT,
  activeBoosterOffers,
  advanceComplianceWeek,
  clearedCompliance,
  complianceHint,
  complianceSeasonEnd,
  finalReviewChance,
  foundPenalty,
  initialCompliance,
  offerTerms,
  boosterCashPaid,
  boosterCashOwed
} from '../sim/compliance';
import { JobOffer, jobOffers, newContract } from '../sim/jobMarket';
import { candidatesFor, CoachWorld, hireFromWorld, leaveStaff, Candidate, meetingNews, recordMeeting } from '../sim/coachWorld';
import { CoachOffer } from '../sim/coachOffers';
import { answerArc, arcDecision, DEFAULT_CHOICE, noteMajorInjuries, startArcs, StoryArc, tickArcs } from '../sim/coachStories';
import { applyAnswer } from '../sim/coachOffers';
import { answerCoachOffer, commitRenewal, ensureCoachWorld, recommendedCandidate, renewalOf, runCarousel, schoolOf } from '../sim/coachWorldGlue';
import { priceOf, contractTerms, firstContractSeason, ContractYears, FIRST_OFF_SEASON_WEEK, needsSettling, seasonCost, settled, settleKind, staffWindowOpen, withContract } from '../sim/staffContracts';
import { ScenarioId, scenarioById } from '../data/scenarios';
import { recordCareer } from '../services/leaderboard';
import { computeRaces, raceInputOf, raceRanks, RACES_OPEN_WEEK } from '../sim/races';
import { addGameRecords, FIRST_STAR_WEEK, LAST_STAR_WEEK, snapshotAll, weekLines, weekStars, WeekStars } from '../sim/weekly';
import { applyRunAheadRound, creditLines, gameKey, INTERSTATE, leagueKey, runAheadWeek, WeekResults } from '../sim/runAhead';
import { expandToFullRoster, INTERSTATE_WEEK, scheduleInterstateGames } from '../sim/interstate';
import {
  applyLightCalibration,
  buildNationalWorld,
  catchUpNationalWorld,
  LightCalibration,
  LightLeague,
  measureLightCalibration,
  nationalTeams,
  relinkNationalWorld,
  adoptLightLeagues,
  simulateLightWeek, allAmericanPool } from '../sim/nationalWorld';
import { generatePlayerRankingsAndLeaderboards } from '../sim/playerRankingEngine';
import { persistSaveGame } from '../services/db';
import { finalRecord, liveRecord, lockKey, newCareerKey, PlayedGame, snapshotStats, statLines } from '../sim/gameLock';
import { loadPlayedGames, storeFinal, storeLive } from '../services/playedGames';
import { getUserMatchup, UserMatchup } from '../sim/userMatchup';
import { riseLevel } from '../sim/opponentsRise';
import { PepRallyRecord, rallyById } from '../sim/pepRally';
import { pickHighlights, WeekReel } from '../sim/highlights';
import type { HurtPlayer, InjurySeverity, PostGamePending } from '../types/game';
import type { GameSaveRecord } from '../services/db';
import { Alum, alumniReport, recordSignees, rollAlumniSeason, toggleFollow } from '../sim/alumni';
import { Almanac, SAVE_SCHEMA_V, almanacForLoad, emptyAlmanac, isNewerSave, retiredNumbers, schoolKeyOf } from '../sim/almanac';
import { fillRosterBios, planNumberChange } from '../sim/playerBio';
import { DevelopmentReport, buildDevelopmentReport } from '../sim/developmentReport';
import { archiveSeason } from '../sim/almanacWriter';
import { repairAfterMove, switchSchool } from '../sim/almanacSchools';
import { buildBoxScore, withBoxScore } from '../sim/boxScoreWriter';
import { updateRecordBook } from '../sim/recordBook';
import { fatLightLeagues, slimLightLeagues } from '../sim/lightSlim';
import { addPlayerStats } from '../sim/playerStats';
import { addIncomingClass, graduateAndProgress } from '../sim/offseasonEngine';
import { NOTABLE_CLASS_WAVE, rollClassWave } from '../generators/rosterGenerator';
import { randomSurname } from '../generators/names';
import { calculateDistrictStandings } from '../sim/districtEngine';
import { normalizeDepthChart, nudgeInDepthChart, setDepthTier } from '../sim/depthChart';
import { REST_STARTERS_LEAD } from '../sim/matchEngine';
import { fullRecord, recordText } from '../sim/seasonRecord';
import { NO_BOOSTS, PHASE_TRAINING, PracticeIntensity, PracticeSeason, TrainingBoosts, TrainingReport, addPracticeWeek, aiIntensity, migrateIntensity, runTrainingWeek, trainingBoosts } from '../sim/training';
import {
  COACH_TALENTS,
  STARTING_COACH_POINTS,
  TalentId,
  collegeActionCost,
  feederEventCost,
  formatCP,
  offseasonConditioningBonus,
  talentBlocker,
  weeklyCpIncome,
  winBonus
} from '../sim/coachPoints';
import { bigYearAvailable, goalHistoryEntry, settleSeason, type GoalHistoryEntry, type PledgeTier, type PreseasonState, type ProgramGoalKind, type SeasonGoals } from '../sim/seasonGoals';
import { SLOT_WEEKS, applySwap, candidatesFor as opponentsFor, feesFor, redoSwap, undoSwap, withinEaseLimit } from '../sim/scheduleChoice';
import { DEFAULT_SPONSORS } from '../sim/sponsors';
import { snapshotTeam, type PreseasonPrior } from '../sim/seasonPreview';
import { CAPTAIN_COUNT, CAPTAIN_DILEMMA_TEMPLATE, PERK_BOARD, PERK_CP_NOW, PERK_FINE_MAX, PERK_PROGRAM_MAX, PERK_WEEKLY_CP, PERK_WEEKLY_WEEKS, canBeCaptain, captainDecision, captainDilemma, captainSteady, captainsAfter, perkFor, votedCaptains, type PerkKind } from '../sim/captains';
import { DEFAULT_PLEDGE, DEFAULT_PROGRAM_GOAL, buildGoals, userGoalGames, easeBehindWishes, goalPayFor, seasonOutcomeOf, teamGpa, type PreseasonWorld } from '../sim/preseason';
import { BOARD_RESULT_DELTA, boardReview, pickSuspension, prestigeReversion } from '../sim/programMeters';
import { rulesForState } from '../sim/stateRules';
import { addCardLine, buildCardLine, hasCard, lastCard } from '../sim/coachReport';
import { coordinatorSeatFor, promoteCoach, promoteInWorld } from '../sim/staffManagement';
import { answerMeeting, MeetingLog, MeetingOutcome, meetingQuestion, MeetingQuestion, settlePromises } from '../sim/staffMeeting';

const COMPLIANCE_SANCTION_THRESHOLD = 40;
const MAX_COMPLIANCE_HINTS = 8;

const MID_SEASON_STAR_UPDATE_WEEK = 11;

/** What a prospect program did, for its results pop-up: one kind of change each. */
export interface ProgramResult {
  type: FeederEventType;
  discovered: FeederProspect[]; // camps and the Multi-Sport Tryout
  warmed: { prospect: FeederProspect; before: number; after: number }[]; // position programs and Family Night
  scouted: FeederProspect[]; // the Combine: potential revealed
}

/** Last season in brief (shown on the Hub in week 1). */
export interface SeasonRecap {
  year: number;
  wins: number;
  losses: number;
  districtFinish: number;
  graduated: number;
  returningStarters: number;
}
const CAMP_MORALE = 2; // training camp brings the team together: morale a week

/** The coach's training boosts (talents and paid staff), for the week's practice and its preview. */
/** The coach world and staff of a loaded save: old saves get records for the hired staff (no world is built for an empty staff until needed). */
function loadedCoachWorld(save: GameSaveRecord, teams: Team[], userTeamId: string, year: number) {
  const staff = (save.coachingStaff ?? []).map((c) => withContract(c, year));
  let world = save.coachWorld ?? null;
  let out = staff;
  if (world || staff.length > 0) {
    const r = ensureCoachWorld(world, teams, userTeamId, staff, year);
    world = r.world;
    out = r.staff;
  }
  return { coachingStaff: out, coachWorld: world, coachOffers: save.coachOffers ?? [], coachRecommended: save.coachRecommended ?? [], staffMeetings: save.staffMeetings ?? [], storyArcs: save.storyArcs ?? [] };
}

/** An unanswered offer at the year turn: he stays, and the school fills the seat. */
function answerDefault(world: CoachWorld, offer: CoachOffer, from: Team, year: number) {
  applyAnswer(world, offer, schoolOf(from), true, year, () => 0.5);
}

export const userTrainingBoosts = (state: Pick<GameStoreState, 'coachTalents' | 'coachingStaff'>, team: Team): TrainingBoosts =>
  trainingBoosts(team, state.coachTalents.includes('ASSISTANT_UPGRADE'), staffBonuses(state.coachingStaff));

/** Whether a team has a game this week (regular season, out of state or a playoff round). */
export function playsThisWeek(state: Pick<GameStoreState, 'currentWeek' | 'seasonSchedule' | 'interstateGames' | 'playoffBracket'>, teamId: string): boolean {
  const week = state.currentWeek;
  if ([...state.seasonSchedule, ...state.interstateGames].some((g) => g.week === week && (g.homeTeamId === teamId || g.awayTeamId === teamId))) return true;
  const bracket = state.playoffBracket;
  return !!bracket?.isPlayoffsActive && bracketRoundForWeek(bracket, week) >= 0 && !!findUserNode(bracket, teamId);
}
/** How the coach's name reads on his team: "Coach Mike Smith" (a name typed with "Coach" keeps it as is). */
export function coachTitle(name: string): string {
  const n = name.trim();
  return !n ? 'Coach' : /^coach\b/i.test(n) ? n : `Coach ${n}`;
}
const STATEWIDE_RECRUITING_HEADLINES = 2; // five-star commitments elsewhere in the state, per week

/** Headlines from a week of college recruiting: the user's players, plus five-star news statewide. */
function collegeRecruitingNews(events: RecruitingEvent[], userTeamId: string, week: number, year: number): NewsArticle[] {
  const name = (e: RecruitingEvent) => `${e.player.firstName} ${e.player.lastName}`;
  const stars = (e: RecruitingEvent) => `${e.player.recruiting.starRating}★`;
  const article = (e: RecruitingEvent, headline: string, content: string, i: number): NewsArticle => ({
    id: `news_college_${e.type}_${e.player.id}_${year}_${week}_${i}`,
    week,
    outlet: e.team.id === userTeamId ? 'TOWN_JOURNAL' : 'PREP_GRIDIRON_TALK',
    headline,
    content,
    impactSentiment: e.type === 'DECOMMIT' && e.team.id === userTeamId ? 'NEUTRAL' : 'POSITIVE',
    featuredTeamName: e.team.name,
    featuredPlayerName: name(e)
  });
  const mine = events.filter((e) => e.team.id === userTeamId && (e.type !== 'OFFER' || e.tier === 'POWER_4'));
  const statewide = events.filter((e) => e.team.id !== userTeamId && e.type !== 'OFFER' && e.player.recruiting.starRating === 5).slice(0, STATEWIDE_RECRUITING_HEADLINES);
  return [...mine, ...statewide].map((e, i) => {
      if (e.type === 'COMMIT')
        return article(
          e,
          `${e.team.name} ${e.player.position} ${name(e)} Commits to ${e.collegeName}`,
          `The ${stars(e)} ${e.player.classYear.toLowerCase()} gave a verbal commitment to ${e.collegeName} (${TIER_LABELS[e.tier]}).`,
          i
        );
      if (e.type === 'DECOMMIT')
        return article(
          e,
          `${name(e)} Flips From ${e.previousCollege} to ${e.collegeName}`,
          `The ${stars(e)} ${e.player.position} from ${e.team.name} reopened his recruitment and committed to ${e.collegeName}.`,
          i
        );
      return article(e, `${e.collegeName} Offers ${e.team.name} ${e.player.position} ${name(e)}`, `A Power 4 scholarship offer for the ${stars(e)} ${e.player.classYear.toLowerCase()}.`, i);
    });
}

/** Signing day coverage: the user's class and the state's top signees. */
function signingDayNews(signings: Signing[], prestigeChange: number, userTeam: Team, year: number, week: number): NewsArticle[] {
  const mine = signings.filter((s) => s.team.id === userTeam.id);
  const d1 = mine.filter((s) => isDivisionOne(s.offer.tier));
  const articles: NewsArticle[] = [];
  if (mine.length > 0) {
    articles.push({
      id: `news_signing_day_${year}`,
      week,
      outlet: 'TOWN_JOURNAL',
      headline: `College Signing Day: ${mine.length} ${userTeam.name} Seniors Sign With Colleges${d1.length ? ` (${d1.length} Division I)` : ''}`,
      content: `${mine.map((s) => `${s.player.firstName} ${s.player.lastName} (${s.offer.collegeName})`).join(', ')}.${
        prestigeChange > 0 ? ' The class gives the program a boost in prestige.' : prestigeChange < 0 ? ' Program prestige slips after a thin class.' : ''
      }`,
      impactSentiment: d1.length > 0 ? 'POSITIVE' : 'NEUTRAL',
      featuredTeamName: userTeam.name
    });
  }
  signings
    .filter((s) => s.team.id !== userTeam.id && s.player.recruiting.starRating === 5)
    .slice(0, 3)
    .forEach((s, i) =>
      articles.push({
        id: `news_signing_star_${year}_${i}`,
        week,
        outlet: 'PREP_GRIDIRON_TALK',
        headline: `Five-Star ${s.player.position} ${s.player.firstName} ${s.player.lastName} Signs With ${s.offer.collegeName}`,
        content: `${s.team.name}'s standout makes it official on College signing day.`,
        impactSentiment: 'NEUTRAL',
        featuredTeamName: s.team.name
      })
    );
  return articles;
}

const recruitingContext = (state: { league: LeagueStructure | null; leagueTeams: Team[]; userTeamId: string }): RecruitingContext | undefined =>
  state.league ? buildRecruitingContext(state.league, state.leagueTeams, state.userTeamId) : undefined;

/** The roster side of a sanction, for the news: players ruled ineligible and the probation. */
const sanctionDetails = (ineligible: number, probationUntil: number) =>
  `${ineligible > 0 ? `, ${ineligible} improperly recruited ${ineligible === 1 ? 'player is' : 'players are'} ruled ineligible,` : ''} and the program is on recruiting probation through ${probationUntil}.`;

/** A rival program caught breaking recruiting rules: prestige hit, booster fallout, postseason ban, ineligible recruits, probation. */
function punishCaughtProgram(team: Team, bannedSeason: number, week: number): NewsArticle {
  const profile = team.feederProfile!;
  profile.bannedSeason = bannedSeason;
  profile.violationHeat = 0;
  profile.probationUntil = bannedSeason + PROBATION_SEASONS - 1;
  profile.strategy = 'BUILD_LOCAL'; // no chasing stars or transfers on probation
  profile.ethics = Math.max(profile.ethics, CLEAN_ETHICS); // the program cleans up: no more illegal offers
  team.prestige = Math.max(40, team.prestige - 8);
  team.programMeters.boosterApproval = Math.max(0, team.programMeters.boosterApproval - 10);
  const ineligible = removeImproperRecruits(team);
  return {
    id: `news_violation_${team.id}_${bannedSeason}_${week}`,
    week,
    outlet: 'STATE_SPORTS_CENTRAL',
    headline: `${team.name} Banned From ${bannedSeason} Playoffs Over Recruiting Violations`,
    content: `A state association investigation found ${team.name} boosters made improper offers to recruits. The program loses its postseason eligibility for ${bannedSeason}${sanctionDetails(ineligible.length, profile.probationUntil)}`,
    impactSentiment: 'NEGATIVE',
    featuredTeamName: team.name
  };
}

/** A full save of the current game in a given slot. */
/** A game's final by its id: a scheduled game (league or out-of-state) or a playoff game ("po_" + its matchup). */

/** The coach's side of a final, for game events. */
/**
 * The coach's rivalry game, once it's final: written in his log (the series record and the Trophy Case) and, for a
 * win, his boosters (Rating) and prestige go up. Once a week: a live final and the week's results both report it.
 */
function recordRivalryResult(get: () => GameStoreState, set: (partial: Partial<GameStoreState>) => void, opponent: Team, userScore: number, opponentScore: number): void {
  const { currentYear, currentWeek, leagueTeams, userTeamId, rivalryLog } = get();
  const team = leagueTeams.find((t) => t.id === userTeamId);
  const name = team && rivalryName(team, opponent);
  if (!team || !name || userScore === opponentScore) return;
  if (rivalryLog.some((g) => g.year === currentYear && g.week === currentWeek)) return;
  const won = userScore > opponentScore;
  const series = rivalrySeries(rivalryLog, team.name, opponent.name);
  track('rivalry_result', {
    won,
    trophy: isTrophyName(name),
    series: series.wins > series.losses ? 'leading' : series.wins < series.losses ? 'trailing' : 'even',
    meetings: series.wins + series.losses,
    ...moment(get())
  });
  if (won) applyRivalryWin(team);
  const result: RivalryResult = { year: currentYear, week: currentWeek, school: team.name, opponent: opponent.name, name, won, score: `${userScore}-${opponentScore}` };
  set({ rivalryLog: [...rivalryLog, result] });
}

/** A prospect on the coach's lists (the district pool, or the State and National lists). */
const findProspect = (s: Pick<GameStoreState, 'scoutingPool' | 'widePool'>, id: string) => s.scoutingPool.find((p) => p.id === id) ?? s.widePool.find((p) => p.id === id);

function gameOutcome(userTeamId: string, g: { homeId: string; homeScore: number; awayScore: number }) {
  const mine = g.homeId === userTeamId ? g.homeScore : g.awayScore;
  const theirs = g.homeId === userTeamId ? g.awayScore : g.homeScore;
  return { result: mine > theirs ? 'win' : mine < theirs ? 'loss' : 'tie', margin: mine - theirs };
}

function matchupResult(
  state: Pick<GameStoreState, 'seasonSchedule' | 'interstateGames' | 'playoffBracket'>,
  gameId: string
): { homeId: string; awayId: string; homeScore: number; awayScore: number } | null {
  if (gameId.startsWith('po_')) {
    const node = state.playoffBracket?.divisions.flatMap((d) => d.rounds.flat()).find((n) => `po_${n.matchupId}` === gameId);
    return node && node.team1Score !== undefined && node.team2Score !== undefined
      ? { homeId: node.team1.id, awayId: node.team2.id, homeScore: node.team1Score, awayScore: node.team2Score }
      : null;
  }
  const g = [...state.seasonSchedule, ...state.interstateGames].find((x) => x.gameId === gameId);
  return g && g.homeScore !== undefined && g.awayScore !== undefined ? { homeId: g.homeTeamId, awayId: g.awayTeamId, homeScore: g.homeScore, awayScore: g.awayScore } : null;
}

/** This week's matchups: team id -> the opponent's name (regular season, out of state, and the current playoff round). */
function weekOpponents(state: GameStoreState, week: number): Map<string, string> {
  const names = new Map(nationalTeams(state.leagueTeams, state.nationalLeagues).map((t) => [t.id, t.name]));
  const out = new Map<string, string>();
  const pair = (a: string, b: string) => {
    out.set(a, names.get(b) ?? '');
    out.set(b, names.get(a) ?? '');
  };
  [state.seasonSchedule, state.interstateGames, ...state.nationalLeagues.map((l) => l.schedule)].forEach((s) => s.filter((g) => g.week === week).forEach((g) => pair(g.homeTeamId, g.awayTeamId)));
  [state.playoffBracket, ...state.nationalLeagues.map((l) => l.bracket)].forEach((bracket) => {
    if (!bracket?.isPlayoffsActive || bracketRoundForWeek(bracket, week) < 0) return;
    bracket.divisions.forEach((d) => (d.rounds[bracket.currentRoundIndex] ?? []).filter((n) => !n.isBye).forEach((n) => pair(n.team1.id, n.team2.id)));
  });
  return out;
}

/** The teams that won in a regular-season week. */
function weekWinners(state: GameStoreState, week: number): Set<string> {
  const games = [state.seasonSchedule, state.interstateGames, ...state.nationalLeagues.map((l) => l.schedule)].flat();
  return new Set(games.filter((g) => g.week === week && g.homeScore !== undefined && g.awayScore !== undefined).map((g) => (g.homeScore! > g.awayScore! ? g.homeTeamId : g.awayTeamId)));
}

/** A simmed final of the coach's game, written down like a played one: the lock record with its lines, and the box score. */
function writeSimFinal(
  get: () => GameStoreState,
  set: (partial: Partial<GameStoreState>) => void,
  week: number,
  simmed: UserMatchup,
  before: ReturnType<typeof snapshotStats>,
  context: object
): void {
  const { userTeamId, seasonSchedule } = get();
  const result = matchupResult(get(), simmed.gameId);
  if (!result) return;
  const game = finalRecord(get().careerKey!, get().currentYear, week, userTeamId, { ...result, lines: statLines([simmed.home, simmed.away], before) });
  track('game_played', { mode: 'sim', ...gameOutcome(userTeamId, result), ...context, playoff: !!simmed.isPlayoff, ...moment({ currentYear: get().currentYear, currentWeek: week }) });
  set({ playedGames: { ...get().playedGames, [game.key]: game } });
  void storeFinal(game);
  // ...and in the almanac with names, numbers and totals (a simmed game has no plays: its line score is an even split)
  const box = buildBoxScore({
    year: get().currentYear,
    week,
    kind: simmed.isPlayoff ? 'P' : seasonSchedule.find((g) => g.gameId === simmed.gameId)?.isDistrictGame ? 'D' : 'N',
    round: simmed.isPlayoff ? simmed.label : undefined,
    home: simmed.home,
    away: simmed.away,
    homeScore: result.homeScore,
    awayScore: result.awayScore,
    lines: game.lines ?? {}
  });
  set({ almanac: { ...get().almanac, games: withBoxScore(get().almanac.games, box) } });
}

/** The coach's players among this game's injuries, as the recap lists them. */
function hurtOf(team: Team, rolled: { player: Player; severity: InjurySeverity }[]): HurtPlayer[] {
  return rolled
    .filter(({ player }) => team.roster.some((p) => p.id === player.id))
    .map(({ player, severity }) => ({ name: `${player.firstName} ${player.lastName}`, position: player.position, severity, weeks: player.condition.injuryWeeksRemaining }));
}

function buildSaveRecord(state: GameStoreState, id: string, saveName: string): GameSaveRecord {
  return {
    id,
    saveName,
    timestamp: Date.now(),
    currentWeek: state.currentWeek,
    userTeamId: state.userTeamId,
    coachPoints: state.coachPoints,
    coachTalents: state.coachTalents,
    practiceIntensity: state.practiceIntensity,
    secondStringLead: state.secondStringLead,
    recentTalks: state.recentTalks,
    feederClassYear: state.feederClassYear,
    seasonRecap: state.seasonRecap,
    preseason: state.preseason,
    seasonGoals: state.seasonGoals,
    goalHistory: state.goalHistory,
    preseasonPrior: state.preseasonPrior,
    bigYearLockedSeason: state.bigYearLockedSeason,
    districtTeams: state.districtTeams,
    activeDilemma: state.activeDilemma,
    scoutingPool: state.scoutingPool,
    history: [],
    currentYear: state.currentYear,
    league: state.league ?? undefined,
    leagueTeams: state.leagueTeams,
    seasonSchedule: state.seasonSchedule,
    nationalLeagues: slimLightLeagues(state.nationalLeagues).map((l) => ({ ...l, bracket: l.bracket && compactBracket(l.bracket) })) as unknown as LightLeague[],
    dilemmaLog: state.dilemmaLog,
    misconductThreads: state.misconductThreads,
    coachBench: state.coachBench,
    coachReckonings: state.coachReckonings,
    rivalryLog: state.rivalryLog,
    schemaV: SAVE_SCHEMA_V,
    almanac: state.almanac,
    ...(state.alumni.length > 0 && { alumni: state.alumni }),
    ...(state.gradesReviewed && { gradesReviewed: state.gradesReviewed }),
    bookedGradeFixes: state.bookedGradeFixes,
    pressLog: state.pressLog,
    playoffBracket: state.playoffBracket && compactBracket(state.playoffBracket),
    sanctionLevel: state.sanctionLevel,
    statewideRecruits: state.statewideRecruits,
    widePool: state.widePool,
    weekResults: state.weekResults,
    ...(state.weekStars && { weekStars: state.weekStars }),
    ...(state.raceBoard && { raceBoard: state.raceBoard }),
    interstateGames: state.interstateGames,
    coachingStaff: state.coachingStaff,
    ...(state.coachWorld && { coachWorld: state.coachWorld }),
    ...(state.coachOffers.length > 0 && { coachOffers: state.coachOffers }),
    ...(state.staffMeetings.length > 0 && { staffMeetings: state.staffMeetings }),
    ...(state.storyArcs.length > 0 && { storyArcs: state.storyArcs }),
    ...(state.coachRecommended.length > 0 && { coachRecommended: state.coachRecommended }),
    career: state.career,
    careerHistory: state.careerHistory,
    userProbationUntil: state.userProbationUntil,
    lightCalibration: state.lightCalibration,
    compliance: state.compliance,
    pendingUserBan: state.pendingUserBan,
    onHotSeat: state.onHotSeat,
    ...(state.careerKey && { careerKey: state.careerKey }),
    ...(state.postGame && { postGame: state.postGame }),
    ...(state.pepRally && { pepRally: state.pepRally }),
    ...(state.weekReel && { weekReel: state.weekReel }),
    shortlist: state.shortlist,
    programCooldowns: state.programCooldowns,
    practiceSeason: state.practiceSeason,
    developmentReport: state.developmentReport,
    ...(state.difficulty && { difficulty: state.difficulty })
  };
}

const AUTOSAVE_SLOT = 'current_save';
// A new coach's board trust starts at least here: a new hire isn't put on the hot seat before his first game
const NEW_JOB_BOARD_TRUST = 60;

/**
 * The season's out-of-state games for every state. The league's own are added to its schedule (the same
 * objects, so a result shows in both), and the coach's out-of-state opponents get full rosters for a live game.
 */
function planInterstate(
  state: string,
  teams: Team[],
  schedule: ScheduledGame[],
  nationalLeagues: LightLeague[],
  year: number,
  userTeamId: string,
  openerRatings?: Record<string, number> // the league's ratings at the last opener (its rosters are between classes now)
): ScheduledGame[] {
  const ratingOf = (t: Team) => openerRatings?.[t.id] ?? teamStarterRating(t);
  const games = scheduleInterstateGames([{ state, teams, schedule }, ...nationalLeagues.map((l) => ({ state: l.state, teams: l.teams, schedule: l.schedule }))], year, userTeamId, ratingOf);
  const ids = new Set(teams.map((t) => t.id));
  schedule.push(...games.filter((g) => ids.has(g.homeTeamId) || ids.has(g.awayTeamId)));
  const lightTeams = new Map(nationalLeagues.flatMap((l) => l.teams).map((t) => [t.id, t]));
  games
    .filter((g) => g.homeTeamId === userTeamId || g.awayTeamId === userTeamId)
    .forEach((g) => {
      const opponent = lightTeams.get(g.homeTeamId === userTeamId ? g.awayTeamId : g.homeTeamId);
      if (opponent) expandToFullRoster(opponent);
    });
  return games;
}

/** After loading: the schedule's out-of-state games point at the national list's objects again. */
function relinkInterstate(schedule: ScheduledGame[], interstate: ScheduledGame[]): ScheduledGame[] {
  const byId = new Map(interstate.map((g) => [g.gameId, g]));
  return schedule.map((g) => byId.get(g.gameId) ?? g);
}

/**
 * Runs `work` when the browser is idle (after the coach's screen has updated): the run-ahead simulation of the
 * week's other games. Tests skip it; their games are simulated at Advance Week as before.
 */
function whenIdle(work: () => void): void {
  if (import.meta.env?.MODE === 'test' || typeof window === 'undefined') return;
  const idle = (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
  if (idle) idle(work, { timeout: 2000 });
  else setTimeout(work, 50);
}

/** The user's district as team objects (shared with leagueTeams). */
/** Where a new game starts, for its analytics event: the school (its game id, a public program, never anything about a
 * person) and its class. */
const startedAt = (s: { league: LeagueStructure | null; userTeamId: string }) => ({
  school: s.userTeamId,
  class: s.league?.className
});

/** The league as the national world and the calibration name it: its state and class. */
const leagueRef = (league?: LeagueStructure | null) => ({ state: league?.state ?? 'Texas', className: league?.className });

/** A league's regular season. */
const leagueSchedule = (league: LeagueStructure, teams: Team[], year: number) => classSchedule(league, teams, year, [INTERSTATE_WEEK]);

export function userDistrictTeams(league: LeagueStructure, teams: Team[], userTeamId: string): Team[] {
  const district = findDistrict(league, userTeamId);
  return district ? teams.filter((t) => district.teamIds.includes(t.id)) : [];
}

const emptyRecord = () => ({
  wins: 0,
  losses: 0,
  districtWins: 0,
  districtLosses: 0,
  pointsFor: 0,
  pointsAgainst: 0,
  districtPointDifferential: 0,
  headToHeadHistory: {}
});

interface GameStoreState {
  difficulty: Difficulty | null; // chosen at New Game
  career: Career | null; // the current contract: its seasons are scored for its Hall of Fame entry
  careerHistory: Career[]; // the coach's finished contracts in this save (Team › Career)
  jobOffers: JobOffer[]; // offers waiting when a contract ends
  contractRenewable: boolean; // the board would extend the coach when his contract ends
  currentWeek: number;
  currentYear: number;
  userTeamId: string;
  league: LeagueStructure | null; // regions and districts of the game world (Texas 6A by default)
  leagueTeams: Team[]; // every team in the world
  districtTeams: Team[]; // the user's district (same objects as in leagueTeams)
  seasonSchedule: ScheduledGame[];
  activeGame: GameSimulationState | null;
  activeDilemma: NarrativeDilemma | null;
  dilemmaLog: DilemmaRecord[];
  misconductThreads: MisconductThread[]; // shady calls that can still come back (the Billy Martin rule, sim/billyMartin.ts)
  coachBench: CoachBench; // games and seasons the coach sits out (his coordinator coaches them)
  alumni: Alum[]; // former players who signed with a college: one yearly line each (sim/alumni.ts); old saves start empty
  followAlum: (id: string) => void;
  formerPlayersOpen: boolean; // the Hub card asked for Team › College › Former players (read once by the screen)
  setFormerPlayersOpen: (open: boolean) => void;
  almanac: Almanac; // what the game remembers about the past (sim/almanac.ts); empty until the writers land
  rivalryLog: RivalryResult[]; // the coach's rivalry games: series records and the Trophy Case (sim/rivalryEngine.ts)
  coachReckonings: number; // reckonings in this coach's career: each one's penalty is bigger
  firedForMisconduct: boolean; // fired at the 3rd reckoning, not by the board's review
  gradesReviewed: string | null; // the week the coach last opened Team › Grades (sim/grades reviewKey)
  markGradesReviewed: () => void;
  bookGradeFix: (playerId: string, fix: GradeFix) => void; // books a fix for the next report card, or cancels it for a refund
  bookedGradeFixes: Record<string, GradeFix>; // fixes paid for and not yet used, by player: refunded if he leaves first
  settleGradeFixes: () => void; // refunds the fixes of players who left the program before their report card
  pressLog: PressRecord[]; // post-game press questions asked (rotation and cooldowns)
  shortlist: string[]; // prospects the coach put on his list (Prospects › List › My List)
  careerKey: string | null; // this playthrough, across its saves: its played games are written down (sim/gameLock.ts)
  playedGames: Record<string, PlayedGame>; // the career's games that kicked off, live or final
  postGame: PostGamePending | null;
  pepRally: PepRallyRecord | null;
  weekReel: WeekReel | null; // this week's highlights of a played game
  holdPepRally: (choice: PepRallyRecord['choice']) => void;
  lockNotice: { year: number; week: number; opponentName: string; userScore: number; opponentScore: number; seen: boolean } | null; // a final put back after loading a save
  sanctionLevel: 0 | 1 | 2 | 3; // state association sanctions this season (design spec 12.2)
  scoutingPool: FeederProspect[]; // next season's feeder pipeline (15-40 prospects)
  feederEventsThisWeek: FeederEventType[];
  programCooldowns: Partial<Record<FeederEventType, number>>; // weeks before each program can run again
  lastFeederResults: FeederOutcome[] | null; // how last year's class turned out
  signingCardOpen: boolean; // the Prospect signing day class card is on screen (shown once after the day; the Hub card reopens it)
  setSigningCardOpen: (open: boolean) => void;
  statewideRecruits: FeederProspect[]; // elite out-of-area recruits contested by the top AI programs
  widePool: FeederProspect[]; // prospects beyond the region: the rest of the state (Texas) and the other states
  weekStars: WeekStars | null; // the Players of the Week of the week just ended
  raceBoard: { year: number; now: Record<string, string[]>; prev: Record<string, string[]> } | null; // who stood where in the award races
  weekResults: WeekResults | null; // this week's other games, simulated ahead (shown live during the coach's game)
  interstateGames: ScheduledGame[]; // the season's out-of-state games, every state (the league's are also in its schedule)
  coachingStaff: HiredCoach[]; // the coach's paid assistants (game-day edge, development, injuries, Coach Points)
  coachWorld: CoachWorld | null; // every tracked coach: AI heads, your staff and former staff, free agents (sim/coachWorld)
  coachOffers: CoachOffer[]; // this off-season's offers to your Coach Point coaches
  staffMeetings: MeetingLog[]; // the staff meetings answered, newest last (the last 12)
  storyArcs: StoryArc[]; // open storylines: at most three (sim/coachStories)
  answerStory: (arcId: string, choiceId: string) => string | null; // null when answered, else why not
  tickStories: (week: number) => void; // the week's storyline steps: defaults, news, new arcs
  staffPage: 'MEETING' | 'CARDS' | 'PROMOTE' | null; // a page the Staff screen should open at (set by a Hub card)
  openStaffPage: (page: 'MEETING' | 'CARDS' | 'PROMOTE' | null) => void;
  promoteStaffCoach: (from: HiredCoach['role'], effectIds: string[]) => string | null; // null when moved up, else why not
  currentMeeting: () => MeetingQuestion | null; // the one question the staff has this week, if any
  answerStaffMeeting: (choiceId: string) => MeetingOutcome | null;
  coachRecommended: { role: HiredCoach['role']; rating: number; by: string; year: number }[]; // replacements recommended by coaches who left on good terms
  candidatesForRole: (role: HiredCoach['role']) => Candidate[]; // the hiring list for a role (seeded: stable all week)
  answerOffer: (offerId: string, bonus: number, wishWell?: boolean) => string | null; // null when answered, else why not
  setCoachingStaff: (staff: HiredCoach[]) => void;
  hireCoach: (coach: HiredCoach, years: ContractYears, ducatsPaid?: boolean) => string | null; // null when hired, else why not (ducat coaches: paid on the account first)
  releaseCoach: (role: HiredCoach['role']) => void;
  settleStaff: (keep: HiredCoach['role'][], letGo: HiredCoach['role'][], ducatsPaid?: boolean) => string | null; // the off-season: pay or renew, and let go (the ducat part paid on the account first)
  runAhead: () => WeekResults; // simulates this week's other games now if they haven't been (idempotent)
  compliance: ComplianceState; // the coach's booster offers and the state's slow investigation (sim/compliance)
  pendingUserBan: boolean; // caught at year end: banned from next season's playoffs
  newsArticles: NewsArticle[];
  newsMark: number; // newsArticles.length when the week last advanced: everything after it is this week's news (the Hub's headlines)
  newsSeen: number; // newsArticles.length when the coach last opened News: the rest are unread
  markNewsSeen: () => void;
  polls: StateAndNationalPolls | null;
  playerRankings: PlayerRankingsAndStatsState | null;
  nationalLeagues: LightLeague[]; // every other playable state, on the same calendar (national polls and leaders)
  coachPoints: number; // Coach Points: the one currency (see sim/coachPoints)
  coachTalents: TalentId[]; // skill-tree talents bought with CP
  practiceIntensity: PracticeIntensity; // how hard the team practices: the coach's one training decision (sim/training)
  secondStringLead: number | null; // the lead that sends in the coach's second string (null: never), from the strategy room
  recentTalks: RecentTalks; // last game's speech offers and each speech's last line, so the next game's differ
  setRecentTalks: (recent: RecentTalks) => void;
  setSecondStringLead: (lead: number | null) => void;
  feederClassYear: number; // the season the current pipeline's class arrives (signing day is week 2 of that season)
  seasonRecap: SeasonRecap | null; // last season in brief, for the Hub's new-season headline
  // Phase 5 (pre-season and expectations): saved, not used by any screen yet; older saves have none
  preseason: PreseasonState | null; // the pre-season steps done this season
  seasonGoals: SeasonGoals | null; // this season's administration goals and booster pledge
  goalHistory: GoalHistoryEntry[]; // one small entry per finished season
  bigYearLockedSeason?: number; // the season with no Big year pledge (after a missed one)
  preseasonPrior: PreseasonPrior | null; // the team as last season ended, for the season preview (the user's school only)
  viewedTeamId: string | null; // the team page that is open (not saved)
  openTeamProfile: (teamId: string | null) => void;
  viewedPlayerId: string | null; // the player card that is open (not saved): the same card from every screen
  openPlayerCard: (playerId: string | null) => void;
  lastTrainingReport: TrainingReport | null; // what last week's practice did
  practiceSeason: PracticeSeason | null; // what practice has added up to this year
  developmentReport: DevelopmentReport | null; // how the returning players grew over the last year (saved)

  // Postseason & Offseason state
  playoffBracket: PlayoffBracketState | null;
  graduatingSeniors: Player[];
  seasonAwards: SeasonAwardsRecord | null; // the state's honors, decided when the banquet opens
  isBanquetActive: boolean;
  onHotSeat: boolean; // the board's warning: another season under 35 Board Trust ends the job
  firedFrom: string | null; // set when the board fires the coach (game over for this save)
  careerComplete: boolean; // the contract's last season is done: extend, take a job, or leave the world
  extendContract: (length: CareerLength) => void; // a new contract at the same school (a new Hall of Fame entry)
  acceptJob: (teamId: string, length: CareerLength) => void; // a new contract at another school in the world
  userProbationUntil: number | null; // last season of the coach's recruiting probation after getting caught
  lightCalibration: LightCalibration | null; // how the other states' rolled ratings map onto the coach's league (measured each opener)

  // Actions
  startNewSeason: (world?: GameWorld) => void; // default: the Texas 6A world
  newGame: (difficulty: Difficulty, state?: string, className?: string) => string; // random school in the state (Texas by default) for the difficulty; returns its name
  newScenarioGame: (scenario: ScenarioId, state: string, school: string, coachName: string, length: CareerTerm, target?: ClassTarget) => void; // a scored career at a scenario program (UNLIMITED: no end, no Hall of Fame)
  loadGame: (save: GameSaveRecord) => void;
  saveGame: (saveName?: string) => Promise<string>; // new save slot; returns its id
  autosave: () => Promise<void>; // the autosave slot, now (before leaving the page, e.g. to sign in)
  advanceWeek: () => void;
  resolveDilemma: (choice: DilemmaChoice) => void;
  applyReckoning: (reckoning: NonNullable<DilemmaChoice['impact']['reckoning']>, thread: MisconductThread) => void; // a major call ignored to the end
  awardGameBall: (playerId: string, summary: { opponentName: string; won: boolean; score: string; line: string }) => void;
  answerPress: (question: PressQuestion, answer: PressAnswer | null) => void;
  setPracticeIntensity: (mode: PracticeIntensity) => void;
  setActiveGame: (game: GameSimulationState | null) => void;
  /** Sim Game: plays only the coach's game, stays on the week; false when there's none to play */
  simUserGame: () => boolean;
  /** The coach's injuries for a live final, rolled at the whistle so the recap can show them */
  rollLiveInjuries: (finalState: GameSimulationState) => GameSimulationState;
  finishPostGame: () => void;
  recordUserGame: (finalState: GameSimulationState) => void;
  markGameLive: (state: GameSimulationState, now?: boolean) => void; // kickoff (now), then as the game is played
  markGameFinal: (finalState: GameSimulationState) => void; // a live game's final, kept outside the saves
  applyLockedGame: () => void; // this week's game already played in this career: its final stands
  dismissLockNotice: () => void;
  unlockTalent: (id: TalentId) => string | null; // null on success, otherwise why not
  runFeederEvent: (type: FeederEventType, sport?: TryoutSport) => ProgramResult | null; // what it did (null: it couldn't run)
  scoutFeederProspect: (prospectId: string) => void;
  visitFeederProspect: (prospectId: string) => void;
  removeFeederProspect: (prospectId: string) => void;
  toggleShortlist: (prospectId: string) => void; // "+ Add to List" / "✓ On List" // drop a prospect the program doesn't want (frees a pipeline spot)
  contactFeederProspect: (prospectId: string, action: ContactAction, topic?: PitchTopic) => PitchReaction | null; // text, email, call, visit, invite, wine & dine
  pitchFeederStar: (prospectId: string) => void;
  makeBoosterOffer: (prospectId: string, offer: BoosterOffer) => void; // free interest now, evidence for later
  holdComplianceTraining: () => void; // CP: suspicion cools (once a season)
  cleanUpRecords: () => void; // CP: less evidence (once a season)
  selfReport: () => void; // come clean: a fine and a penalty that grows with the stage
  deferComplianceDecision: () => void; // "Decide later" on a self-report pop-up
  dismissFinalReview: () => void; // the contract-end review has been seen
  collegeRecruitAction: (playerId: string, action: CollegeAction) => CollegeActionResult; // promote a player to colleges
  updatePlayerTier: (playerId: string, tier: DepthChartTier) => void;
  changePlayerNumber: (playerId: string, num: number) => void; // your own player: a teammate who wore it swaps
  setReturner: (playerId: string | null) => void; // your return man; null: back to the game's own rule
  moveDepthChartPlayer: (playerId: string, direction: -1 | 1) => void; // up/down one place in the position's order
  runFeederSigningDay: () => void; // end of pre season week 2: prospects pick a school, newcomers join every roster
  startPostseason: () => void;
  advancePlayoffGame: (userScore?: { homeScore: number; awayScore: number }) => void;
  finishBanquet: () => void; // banquet done: on to the off-season week
  transitionToNextYear: () => void;
  showDevelopmentReport: (show: boolean) => void;
  // Phase 5: season goals and the pre-season steps
  setSeasonGoals: (goals: SeasonGoals) => void; // the goals step: replaces this season's goals (until week 8)
  ensureSeasonGoals: () => void; // Stay the course and the usual program goal, when the coach never chose
  markPreseasonStep: (step: number) => void;
  answerMidseason: (choice: 'stand' | 'smaller' | 'continue') => void;
  nameCaptains: (ids: string[]) => void; // the captains step: names them (a weak pick brings a decision); open until week 8
  lockCaptains: () => void; // the season opens: the team's vote when none were named, and the perks start
  bookGame: (week: number, opponentId: string) => void; // the games step: swaps the coach's week 8-10 opponent
  resetGame: (week: number) => void; // takes a booked game back
  setSponsors: (picks: (string | null)[]) => void; // the sponsors step: two spots, the same one allowed twice
  lockSchedule: () => void; // the season opens: the new opponents get full rosters and the game fees are set
}

/** Perks start: coach points and board support now, the weekly one and the credits (free contact, half-price program, tutors, a waived fine) for later. */
function grantCaptainPerks(get: () => GameStoreState, set: (p: Partial<GameStoreState>) => void, ids: string[], perks: Record<string, string>) {
  const pre = get().preseason;
  if (!pre || pre.perksGranted) return;
  const team = get().leagueTeams.find((t) => t.id === get().userTeamId)!;
  const credits = { ...(pre.credits ?? {}) };
  let cp = 0;
  let weekly = pre.weeklyPerk;
  ids.forEach((id) => {
    const kind = perks[id] as PerkKind | undefined;
    if (kind === 'cp') cp += PERK_CP_NOW;
    else if (kind === 'board') team.programMeters.schoolBoardTrust = Math.min(100, team.programMeters.schoolBoardTrust + PERK_BOARD);
    else if (kind === 'weekly') weekly = { playerId: id, weeksLeft: PERK_WEEKLY_WEEKS };
    else if (kind === 'contact') credits.contact = true;
    else if (kind === 'program') credits.program = true;
    else if (kind === 'tutor') credits.tutors = 2;
    else if (kind === 'fine') credits.fine = true;
  });
  set({ preseason: { ...pre, perksGranted: true, credits, weeklyPerk: weekly }, coachPoints: get().coachPoints + cp, leagueTeams: [...get().leagueTeams] });
}

/** How hard the coach's opponent plays in `week`: by his team's winning streak and, in the playoffs, the round (sim/opponentsRise). */
function setRiseLevel(get: () => GameStoreState, week: number) {
  const { leagueTeams, userTeamId, playoffBracket } = get();
  const team = leagueTeams.find((t) => t.id === userTeamId);
  if (!team) return;
  // Older saves don't have the streak: an unbeaten season so far counts
  team.winRun ??= team.record.losses === 0 ? team.record.wins : 0;
  const round = playoffBracket?.isPlayoffsActive ? bracketRoundForWeek(playoffBracket, week) : -1;
  team.riseLevel = riseLevel(team.winRun, round >= 0 ? { round, rounds: playoffBracket!.roundNames.length } : null);
}

/** A weak captain pick is a decision: show it as soon as no other decision is waiting. */
function queueCaptainDilemma(get: () => GameStoreState, set: (p: Partial<GameStoreState>) => void) {
  const s = get();
  const decision = s.preseason?.captainDecision;
  if (!decision || s.activeDilemma) return;
  const team = s.leagueTeams.find((t) => t.id === s.userTeamId)!;
  const weak = team.roster.find((p) => p.id === decision.weakId);
  const best = team.roster.find((p) => p.id === decision.bestId);
  if (weak && best) set({ activeDilemma: captainDilemma(weak, best, s.currentYear, s.currentWeek) });
}

/** Spends a captain's credit (a refund of what the coach just paid) and returns the refund. */
function spendCaptainCredit(get: () => GameStoreState, set: (p: Partial<GameStoreState>) => void, kind: 'contact' | 'program' | 'fine', paid: number): number {
  const pre = get().preseason;
  if (!pre?.credits?.[kind]) return 0;
  const refund = kind === 'program' ? Math.min(PERK_PROGRAM_MAX, Math.floor(paid / 2)) : kind === 'fine' ? Math.min(PERK_FINE_MAX, paid) : paid;
  set({ preseason: { ...pre, credits: { ...pre.credits, [kind]: false } }, coachPoints: get().coachPoints + refund });
  return refund;
}

/** The slice of the game the pre-season and goal helpers read. */
export const preseasonWorld = (s: Pick<GameStoreState, 'seasonSchedule' | 'interstateGames' | 'leagueTeams' | 'districtTeams' | 'nationalLeagues' | 'userTeamId' | 'league'>): PreseasonWorld => ({
  seasonSchedule: s.seasonSchedule,
  interstateGames: s.interstateGames,
  leagueTeams: s.leagueTeams,
  districtTeams: s.districtTeams,
  nationalLeagues: s.nationalLeagues,
  userTeamId: s.userTeamId,
  league: s.league
});

/** Wins in the season before this one, for the improvement goal (null in a first season). */
export function lastYearWinsOf(s: Pick<GameStoreState, 'seasonRecap' | 'career' | 'currentYear'>): number | null {
  // Regular-season wins, as the goals count them (the recap's record includes the playoffs)
  const scored = s.career?.seasons.find((x) => x.year === s.currentYear - 1)?.wins;
  if (scored !== undefined) return scored;
  return s.seasonRecap?.year === s.currentYear - 1 ? s.seasonRecap.wins : null;
}

/** Feeder program events (clinics, 7-on-7, tryouts) run only in the off season. */
/** Programs run all year except the post season (the banquet and signing day week). */
export function feederEventsOpen(state: Pick<GameStoreState, 'currentWeek' | 'league'>): boolean {
  return getSeasonPhase(state.currentWeek) !== 'POST_SEASON';
}

/** A week passes: every program's cooldown is a week shorter. */
const tickCooldowns = (cooldowns: Partial<Record<FeederEventType, number>>) =>
  Object.fromEntries(
    Object.entries(cooldowns)
      .map(([type, weeks]) => [type, (weeks ?? 0) - 1] as const)
      .filter(([, weeks]) => weeks > 0)
  ) as Partial<Record<FeederEventType, number>>;

/** Whether the coach's team still has games this season in a week: the regular season, or a playoff run. */
const gamesLeftThisSeason = (week: number, bracket: PlayoffBracketState | null, userTeamId: string) =>
  week <= LAST_REGULAR_SEASON_WEEK || (!!bracket?.isPlayoffsActive && !!findUserNode(bracket, userTeamId));

/** Older saves: calls due to come out in the next few weeks become a first warning instead (the Billy Martin rule). */
function pendingExposureThreads(log: DilemmaRecord[], year: number, week: number, team: Team): MisconductThread[] {
  return log
    .filter((r) => r.year === year && r.exposureWeek !== undefined && r.exposureWeek > week)
    .map((r) => {
      const base = TEMPLATES.find((t) => t.id === r.templateId)?.severity ?? 'SERIOUS';
      const player = r.playerName ? team.roster.find((p) => `${p.firstName} ${p.lastName}` === r.playerName) : undefined;
      return {
        id: `bm_${r.templateId.toLowerCase()}_${r.year}_${r.week}`,
        templateId: r.templateId,
        title: r.title,
        ...(r.choiceLabel && { choiceLabel: r.choiceLabel }),
        ...(player && { playerId: player.id }),
        ...(r.playerName && { playerName: r.playerName }),
        severity: threadSeverity(base, r.tier),
        year: r.year,
        week: r.week,
        step: 1 as const,
        weeksLeft: r.exposureWeek! - week
      };
    });
}

/** The last season of a probation that starts now: this season if its regular season isn't over, else the next. */
const probationEnd = (year: number, week: number, seasons: number) => (week <= LAST_REGULAR_SEASON_WEEK ? year + seasons - 1 : year + seasons);

export const useGameStore = create<GameStoreState>((set, get) => {
  /** The week's compliance events: news, hints for Team › Compliance, and a finding's penalties. */
  const complianceNews = (events: ComplianceEvent[], team: Team, week: number) => {
    if (events.length === 0) return;
    const year = get().currentYear;
    const article = (id: string, outlet: NewsArticle['outlet'], headline: string, content: string): NewsArticle => ({
      id: `news_compliance_${id}_${year}_${week}`,
      week,
      outlet,
      headline,
      content,
      impactSentiment: 'NEGATIVE',
      featuredTeamName: team.name
    });
    const news: NewsArticle[] = [];
    let hint: string | null = null;
    for (const event of events) {
      if (event === 'WHISPERS') {
        hint = complianceHint('WHISPERS', team.name);
        news.push(article('whispers', 'PREP_GRIDIRON_TALK', `Rivals Whisper About ${team.name} Recruiting`, hint));
      } else if (event === 'QUESTIONS') {
        hint = `The state association asked ${team.name} for its recruiting records.`;
        news.push(article('questions', 'STATE_SPORTS_CENTRAL', `State Asks ${team.name} for Recruiting Records`, `${hint} Nothing official has been opened yet.`));
      } else if (event === 'INQUIRY') {
        hint = `State investigators opened an inquiry into ${team.name} recruiting.`;
        news.push(article('inquiry', 'STATE_SPORTS_CENTRAL', `State Opens Inquiry Into ${team.name} Recruiting`, `${hint} It can run for up to three seasons.`));
      } else if (event === 'INQUIRY_CLOSED') {
        hint = `The inquiry into ${team.name} recruiting closed without findings.`;
        const closed = article('closed', 'STATE_SPORTS_CENTRAL', `Inquiry Into ${team.name} Recruiting Closes`, `${hint}`);
        news.push({ ...closed, impactSentiment: 'POSITIVE' });
      } else if (event === 'HINT') {
        hint = complianceHint(get().compliance.stage, team.name);
      } else if (event === 'FOUND') {
        news.push(complianceFound(team, week));
        hint = `The inquiry found improper booster offers at ${team.name}.`;
      }
    }
    const compliance = get().compliance;
    set({
      compliance: hint ? { ...compliance, hints: [{ year, week, text: hint }, ...compliance.hints].slice(0, MAX_COMPLIANCE_HINTS) } : compliance,
      ...(news.length > 0 && { newsArticles: [...news, ...get().newsArticles] })
    });
  };

  /** The inquiry found the booster offers: the paid players are ruled ineligible, probation, maybe a playoff ban. */
  const complianceFound = (team: Team, week: number): NewsArticle => {
    const { currentYear, compliance } = get();
    const { probationSeasons, playoffBan } = foundPenalty(compliance.evidence);
    const meters = team.programMeters;
    meters.complianceScore = Math.max(0, meters.complianceScore - 35);
    meters.boosterApproval = Math.max(0, meters.boosterApproval - 15);
    team.prestige = Math.max(40, team.prestige - 6);
    const ineligible = removeImproperRecruits(team, true);
    const probationUntil = Math.max(get().userProbationUntil ?? 0, probationEnd(currentYear, week, probationSeasons));
    const banNow = playoffBan && week <= LAST_REGULAR_SEASON_WEEK;
    const report = (p: FeederProspect) => (activeBoosterOffers(p) ? { ...p, boosterReported: true } : p);
    set({
      userProbationUntil: probationUntil,
      ...(boosterCashOwed(compliance) > 0 && { coachPoints: get().coachPoints - boosterCashOwed(compliance) }), // the boosters' money goes back
      compliance: clearedCompliance(compliance),
      scoutingPool: get().scoutingPool.map(report),
      widePool: get().widePool.map(report),
      ...(banNow && { sanctionLevel: 3 as const }),
      ...(playoffBan && !banNow && { pendingUserBan: true })
    });
    return {
      id: `news_user_violation_${currentYear}_${week}`,
      week,
      outlet: 'STATE_SPORTS_CENTRAL',
      headline: `Inquiry Finds ${team.name} Boosters Made Improper Recruiting Offers`,
      content: `State association investigators uncovered improper offers to recruits.${
        playoffBan ? (banNow ? ' The program is barred from the playoffs this season' : ' The program is barred from the playoffs next season') : ' The program avoids a postseason ban'
      }${sanctionDetails(ineligible.length, probationUntil)}`,
      impactSentiment: 'NEGATIVE',
      featuredTeamName: team.name
    };
  };

  /** A contract's final review: what booster evidence is left may be found, and the seasons with offers lose their wins. */
  const runFinalReview = (career: Career, team: Team) => {
    const { compliance, currentYear } = get();
    if (compliance.offerSeasons.length === 0 && compliance.evidence <= 0) return;
    const found = Math.random() < finalReviewChance(compliance.evidence);
    const scoreBefore = careerPoints(career);
    let updated = career;
    if (found) {
      updated = { ...career, seasons: career.seasons.map((s) => (compliance.offerSeasons.includes(s.year) ? vacateSeason(s) : s)) };
      removeImproperRecruits(team, true);
      recordCareer(updated);
    }
    const vacatedWins = updated.seasons.reduce((n, s) => n + (s.vacated ? s.vacated.wins + s.vacated.playoffWins : 0), 0);
    const finalReview = { school: team.name, found, vacatedWins, scoreBefore, scoreAfter: careerPoints(updated) };
    set({
      career: updated,
      compliance: { ...clearedCompliance(compliance), finalReview },
      ...(found && boosterCashOwed(compliance) > 0 && { coachPoints: get().coachPoints - boosterCashOwed(compliance) }),
      ...(found && { userProbationUntil: Math.max(get().userProbationUntil ?? 0, currentYear + 1) }),
      ...(found && {
        newsArticles: [
          {
            id: `news_final_review_${currentYear}`,
            week: get().currentWeek,
            outlet: 'STATE_SPORTS_CENTRAL',
            headline: `${team.name} Vacates ${vacatedWins} Wins Over Booster Violations`,
            content: `A review as ${coachTitle(career.coachName)}'s contract ended found improper booster offers to recruits. ${team.name} vacates ${vacatedWins} wins and serves recruiting probation next season.`,
            impactSentiment: 'NEGATIVE',
            featuredTeamName: team.name
          },
          ...get().newsArticles
        ]
      })
    });
  };

  return {
  difficulty: null,
  career: null,
  careerHistory: [],
  jobOffers: [],
  contractRenewable: true,
  currentWeek: 1,
  currentYear: 2026,
  userTeamId: 'team_austin_westlake',
  league: null,
  leagueTeams: [],
  districtTeams: [],
  seasonSchedule: [],
  activeGame: null,
  activeDilemma: null,
  dilemmaLog: [],
  misconductThreads: [],
  coachBench: NO_BENCH,
  almanac: emptyAlmanac(2026, ''),
  alumni: [],
  formerPlayersOpen: false,
  setFormerPlayersOpen: (open) => set({ formerPlayersOpen: open }),
  followAlum: (id) => set({ alumni: toggleFollow(get().alumni, id) }),
  rivalryLog: [],
  coachReckonings: 0,
  firedForMisconduct: false,
  gradesReviewed: null,
  bookedGradeFixes: {},
  pressLog: [],
  shortlist: [],
  careerKey: null,
  playedGames: {},
  postGame: null,
  pepRally: null,
  weekReel: null,
  lockNotice: null,
  sanctionLevel: 0,
  scoutingPool: [],
  feederEventsThisWeek: [],
  programCooldowns: {},
  lastFeederResults: null,
  signingCardOpen: false,
  setSigningCardOpen: (open) => set({ signingCardOpen: open }),
  statewideRecruits: [],
  widePool: [],
  weekResults: null,
  weekStars: null,
  raceBoard: null,
  interstateGames: [],
  coachingStaff: [],
  coachWorld: null,
  coachOffers: [],
  coachRecommended: [],
  staffMeetings: [],
  storyArcs: [],
  staffPage: null,
  compliance: initialCompliance(),
  pendingUserBan: false,
  onHotSeat: false,
  firedFrom: null,
  careerComplete: false,
  userProbationUntil: null,
  lightCalibration: null,
  newsArticles: [],
  newsMark: 0,
  newsSeen: 0,
  polls: null,
  playerRankings: null,
  nationalLeagues: [],
  coachPoints: STARTING_COACH_POINTS,
  coachTalents: [],
  practiceIntensity: 'LIMITED',
  secondStringLead: REST_STARTERS_LEAD,
  recentTalks: NO_RECENT_TALKS,
  feederClassYear: 2027,
  seasonRecap: null,
  preseason: null,
  seasonGoals: null,
  goalHistory: [],
  preseasonPrior: null,
  viewedTeamId: null,
  openTeamProfile: (teamId) => set({ viewedTeamId: teamId }),
  viewedPlayerId: null,
  openPlayerCard: (playerId) => set({ viewedPlayerId: playerId }),
  lastTrainingReport: null,
  practiceSeason: null,
  developmentReport: null,
  playoffBracket: null,
  graduatingSeniors: [],
  seasonAwards: null,
  isBanquetActive: false,

  startNewSeason: (world) => {
    const { league, teams, userTeamId } = world ?? buildTexasLeague();
    const districtTeams = userDistrictTeams(league, teams, userTeamId);
    const userTeam = teams.find((t) => t.id === userTeamId)!;
    // Every rival program gets a hidden integrity rating and a feeder strategy
    teams.filter((t) => t.id !== userTeamId).forEach((t) => {
      t.feederProfile = initialFeederProfile();
      t.feederProfile.strategy = chooseFeederStrategy(t);
    });
    const ctx = buildRecruitingContext(league, teams, userTeamId);
    updateStarRatings(teams, false);
    const nationalLeagues = buildNationalWorld(leagueRef(league), get().currentYear, [], teams.map((t) => t.id));
    // The generated league is complete (freshmen in): put the country on its scale before pairing out-of-state games
    const lightCalibration = measureLightCalibration(leagueRef(league), teams);
    applyLightCalibration(nationalLeagues, lightCalibration);
    updateStarRatings(nationalLeagues.flatMap((l) => l.teams), false); // the other states' stars, by the same quotas
    const everyone = nationalTeams(teams, nationalLeagues);
    const seasonSchedule = leagueSchedule(league, teams, get().currentYear);
    const interstateGames = planInterstate(league.state ?? 'Texas', teams, seasonSchedule, nationalLeagues, get().currentYear, userTeamId);

    set({
      currentWeek: 1,
      league,
      leagueTeams: teams,
      districtTeams,
      seasonSchedule,
      interstateGames,
      userTeamId,
      scoutingPool: generateFeederPool(userTeam, ctx),
      statewideRecruits: generateStatewideElite(ctx),
      widePool: generateWidePool(ctx, league.state ?? 'Texas', nationalLeagues),
      weekResults: null,
      shortlist: [],
      programCooldowns: {},
      practiceSeason: null,
      developmentReport: null,
      feederClassYear: get().currentYear + 1,
      seasonRecap: null,
      preseason: null,
      seasonGoals: null,
      goalHistory: [],
      preseasonPrior: null,
      bigYearLockedSeason: undefined,
      compliance: initialCompliance(),
      pendingUserBan: false,
      onHotSeat: false,
      firedFrom: null,
      careerComplete: false,
      userProbationUntil: null,
      lightCalibration,
      coachingStaff: [], // a new program starts without assistants
      coachWorld: null,
      coachOffers: [],
      coachRecommended: [],
      staffMeetings: [],
      storyArcs: [],
      staffPage: null,
      feederEventsThisWeek: [],
      lastFeederResults: null,
      signingCardOpen: false,
      newsArticles: generateWeeklyNewsStream(1, userTeam),
      nationalLeagues,
      polls: generateNationalAndStatePolls(everyone, null, 1, [], league.state ?? 'Texas'),
      playerRankings: generatePlayerRankingsAndLeaderboards(everyone, 1),
      coachPoints: STARTING_COACH_POINTS,
      coachTalents: [],
      activeGame: null,
      activeDilemma: null,
      dilemmaLog: [],
      misconductThreads: [],
      coachBench: NO_BENCH,
      almanac: emptyAlmanac(get().currentYear, schoolKeyOf(league.state, userTeamId)),
      alumni: [],
      rivalryLog: [],
      coachReckonings: 0,
      firedForMisconduct: false,
      gradesReviewed: null,
      bookedGradeFixes: {},
      pressLog: [],
      sanctionLevel: 0,
      playoffBracket: null,
      graduatingSeniors: [],
      seasonAwards: null,
      isBanquetActive: false
    });
  },

  newGame: (difficulty, state = 'Texas', className) => {
    const cls = className ?? topClassName(state);
    const data = cls === topClassName(state) ? teamsFor(state) : cachedStateTeams(state);
    if (!data || !cls) throw new Error(`${state} teams are not loaded`);
    const target = pickClassSchool(data, cls, difficulty);
    set({ currentYear: 2026, difficulty, career: null, careerHistory: [], careerKey: newCareerKey(), playedGames: {}, postGame: null, pepRally: null, weekReel: null, lockNotice: null, weekStars: null, raceBoard: null });
    get().startNewSeason(buildClassWorld(data, cls, target.id));
    track('new_game', { mode: 'quick', state, difficulty, ...startedAt(get()) });
    return target.name;
  },

  newScenarioGame: (scenarioId, state, school, coachName, length, target) => {
    const scenario = scenarioById(scenarioId);
    // No target: the school in the state's top class, by name (team links and tests)
    const className = target?.className ?? topClassName(state);
    const classData = className === topClassName(state) ? teamsFor(state) : cachedStateTeams(state);
    if (!classData || !className) throw new Error(`${state} teams are not loaded`);
    const schoolId = target?.schoolId ?? classData.classes.find((c) => c.className === className)?.districts.flatMap((d) => d.schools).find((x) => x.name === school)?.id;
    const program = scenario.programs.find((p) => p.state === state && p.school === school);
    const career: Career = {
      id: `career_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      coachName: coachName.trim() || 'Coach',
      scenario: scenarioId,
      state,
      startingSchool: school,
      className,
      ...(schoolId && { startingSchoolId: schoolId }),
      startingProgram: program?.displayName ?? school,
      startedYear: 2026,
      length,
      token: crypto.randomUUID(),
      coachId: `coach_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      seasons: []
    };
    set({ currentYear: 2026, difficulty: scenarioId === 'OPEN' ? difficultyForPrestige((schoolId ? classSchoolPrestige(classData, { className, schoolId }) : undefined) ?? 75) : scenario.difficulty, career, careerHistory: [], careerKey: newCareerKey(), playedGames: {}, postGame: null, pepRally: null, weekReel: null, lockNotice: null });
    get().startNewSeason(buildClassWorld(classData, className, schoolId ?? school, { userPrestige: scenario.startingPrestige }));
    // The coach's own name, on his team (profile, awards, news); the contract's starting prestige sets its Hall of Fame bonus
    const team = get().leagueTeams.find((t) => t.id === get().userTeamId);
    if (team) team.staff.headCoachName = coachTitle(career.coachName);
    if (team) set({ career: { ...career, startingPrestige: team.prestige } });
    track('new_game', { mode: 'career', scenario: scenarioId, state, length: length || 'unlimited', ...startedAt(get()), ...entrySource() });
  },

  // League saves restore the whole world; older saves get a world built around their district
  loadGame: (save) => {
    const year = save.currentYear ?? 2026;
    const world = save.league && save.leagueTeams ? { league: save.league, teams: save.leagueTeams } : buildCustomLeague(save.districtTeams, 'Saved District');
    // Saves from before every class came from the team data: the league plays on as its state's top class
    adoptClassLeague(world.league, world.teams);
    // 1.24.0 saved class leagues without their playoff rounds
    if (world.league.playoffRounds === undefined) world.league.playoffRounds = classPlayoffRounds(world.league, world.teams);
    const userTeam = world.teams.find((t) => t.id === save.userTeamId) ?? world.teams[0];
    // A career's coach goes by his own name (saves from before it carry a generated one)
    if (save.career) userTeam.staff.headCoachName = coachTitle(save.career.coachName);
    // The other states: from the save, or (older saves) built and played up to this week
    const loadedWeek = save.league ? save.currentWeek : Math.min(save.currentWeek, LAST_REGULAR_SEASON_WEEK);
    let nationalLeagues = save.nationalLeagues ? relinkNationalWorld(fatLightLeagues(save.nationalLeagues)) : null;
    if (nationalLeagues) adoptLightLeagues(nationalLeagues);
    if (!nationalLeagues) {
      nationalLeagues = buildNationalWorld(leagueRef(world.league), year, [], world.teams.map((t) => t.id));
      applyLightCalibration(nationalLeagues, save.lightCalibration ?? measureLightCalibration(leagueRef(world.league), world.teams));
      catchUpNationalWorld(nationalLeagues, loadedWeek - 1);
    }
    // Saves from before state and national teams covered every league: light teams gain the missing positions
    fillExtraPositions(nationalLeagues);
    const everyone = nationalTeams(world.teams, nationalLeagues);
    // Saves from before prestige history: each school's history comes from the data
    world.teams.forEach((t) => {
      if (t.historicalPrestige === undefined) t.historicalPrestige = topClassSchool(world.league.state ?? 'Texas', t.name)?.prestige ?? t.prestige;
    });
    // Saves from before jersey numbers, heights and weights: every league player gets his from his id (the coach's
    // school keeps its retired numbers free); a save with them is untouched
    const retired = retiredNumbers(save.almanac);
    world.teams.forEach((t) => fillRosterBios(t.roster, t.id === userTeam.id ? retired : undefined));
    if (isNewerSave(save.schemaV)) console.warn('This save was written by a newer version of the game; reload to update before playing on.');
    // Saves from before the third receiver: strings follow today's depth chart shape (the off-season fills the room)
    world.teams.forEach((t) => normalizeDepthChart(t.roster));
    // Saves from before star quotas get today's star ratings
    updateStarRatings(everyone, loadedWeek >= MID_SEASON_STAR_UPDATE_WEEK);
    set({
      difficulty: save.difficulty ?? null,
      currentYear: year,
      league: world.league,
      leagueTeams: world.teams,
      districtTeams: userDistrictTeams(world.league, world.teams, userTeam.id),
      // The league's out-of-state games are the same objects as the national list's
      seasonSchedule: save.league && save.seasonSchedule ? relinkInterstate(save.seasonSchedule, save.interstateGames ?? []) : leagueSchedule(world.league, world.teams, year),
      interstateGames: save.interstateGames ?? [],
      ...loadedCoachWorld(save, world.teams, userTeam.id, year),
      career: save.career ?? null,
      careerHistory: save.careerHistory ?? [],
      playoffBracket: save.league && save.playoffBracket ? relinkBracketTeams(save.playoffBracket, world.teams) : null,
      sanctionLevel: save.sanctionLevel ?? 0,
      statewideRecruits: save.league ? save.statewideRecruits ?? [] : [],
      weekResults: save.weekResults?.week === save.currentWeek ? save.weekResults : null,
      weekStars: save.weekStars ?? null,
      raceBoard: save.raceBoard ?? null,
      widePool: save.widePool ?? generateWidePool(buildRecruitingContext(world.league, world.teams, userTeam.id), world.league.state ?? 'Texas', nationalLeagues),
      compliance: { ...initialCompliance(), ...save.compliance },
      pendingUserBan: save.pendingUserBan ?? false,
      onHotSeat: save.onHotSeat ?? false,
      firedFrom: null,
      careerComplete: false,
      userProbationUntil: save.userProbationUntil ?? null,
      lightCalibration: save.lightCalibration ?? null,
      dilemmaLog: save.dilemmaLog ?? [],
      misconductThreads: save.misconductThreads ?? pendingExposureThreads(save.dilemmaLog ?? [], year, save.currentWeek, userTeam),
      coachBench: save.coachBench ?? NO_BENCH,
      alumni: save.alumni ?? [],
      almanac: repairAfterMove(almanacForLoad(save.almanac, year, schoolKeyOf(world.league.state, userTeam.id)), schoolKeyOf(world.league.state, userTeam.id)),
      rivalryLog: save.rivalryLog ?? [],
      // Older saves: the reckonings their careers recorded (each one made the career invalid, and still does)
      coachReckonings: save.coachReckonings ?? [...(save.careerHistory ?? []), ...(save.career ? [save.career] : [])].reduce((n, c) => n + (c.reckonings?.length ?? 0), 0),
      firedForMisconduct: false,
      gradesReviewed: save.gradesReviewed ?? null,
      bookedGradeFixes: save.bookedGradeFixes ?? {},
      pressLog: save.pressLog ?? [],
      shortlist: save.shortlist ?? [],
      programCooldowns: save.programCooldowns ?? {},
      practiceSeason: save.practiceSeason ?? null,
      developmentReport: save.developmentReport ?? null,
      currentWeek: save.league ? save.currentWeek : Math.min(save.currentWeek, LAST_REGULAR_SEASON_WEEK),
      userTeamId: userTeam.id,
      coachPoints: save.coachPoints ?? save.coachingAP ?? STARTING_COACH_POINTS,
      coachTalents: save.coachTalents ?? [],
      practiceIntensity: migrateIntensity(save.practiceIntensity),
      secondStringLead: save.secondStringLead === undefined ? REST_STARTERS_LEAD : save.secondStringLead,
      postGame: save.postGame && save.postGame.year === save.currentYear && save.postGame.week === save.currentWeek ? save.postGame : null,
      pepRally: save.pepRally ?? null,
      weekReel: save.weekReel ?? null,
      recentTalks: save.recentTalks ?? NO_RECENT_TALKS,
      // Older saves: the pipeline was always next season's class
      feederClassYear: save.feederClassYear ?? year + 1,
      seasonRecap: save.seasonRecap ?? null,
      preseason: save.preseason ?? null,
      seasonGoals: save.seasonGoals ?? null,
      goalHistory: save.goalHistory ?? [],
      preseasonPrior: save.preseasonPrior ?? null,
      bigYearLockedSeason: save.bigYearLockedSeason,
      lastTrainingReport: null,
      activeDilemma: save.activeDilemma && dilemmaFitsStaff(save.activeDilemma, save.coachingStaff ?? []) ? save.activeDilemma : null,
      activeGame: null,
      isBanquetActive: false,
      signingCardOpen: false,
      graduatingSeniors: [],
      seasonAwards: null,
      feederEventsThisWeek: [],
      newsArticles: [],
      newsMark: 0,
      newsSeen: 0,
      nationalLeagues,
      polls: generateNationalAndStatePolls(everyone, null, save.currentWeek, collectResults({ seasonSchedule: save.seasonSchedule ?? [], nationalLeagues, interstateGames: save.interstateGames, playoffBracket: save.playoffBracket ?? null }), save.league?.state ?? 'Texas'),
      playerRankings: generatePlayerRankingsAndLeaderboards(everyone, save.currentWeek),
      // Pre-pipeline saves stored simple prospects; give those a fresh feeder pool
      scoutingPool: save.scoutingPool.every((p) => 'source' in p && 'suitors' in p) ? save.scoutingPool : generateFeederPool(userTeam)
    });
    // The career's played games: the ones already known here, then the ones written down in this browser. Saves from
    // before this get a new key, so they start counting now
    const careerKey = save.careerKey ?? newCareerKey();
    set({ careerKey, playedGames: careerKey === get().careerKey ? get().playedGames : {}, lockNotice: null });
    setRiseLevel(get, get().currentWeek);
    get().applyLockedGame();
    void loadPlayedGames(careerKey).then((games) => {
      if (get().careerKey !== careerKey || games.length === 0) return;
      set({ playedGames: { ...Object.fromEntries(games.map((g) => [g.key, g])), ...get().playedGames } });
      get().applyLockedGame();
    });
    whenIdle(() => get().runAhead());
    track('load_game', moment(get()));
  },

  autosave: async () => {
    const state = get();
    const userTeam = state.leagueTeams.find((t) => t.id === state.userTeamId);
    if (!state.league || !userTeam) return;
    await persistSaveGame(buildSaveRecord(state, AUTOSAVE_SLOT, `Week ${state.currentWeek} - ${userTeam.name}`));
  },

  saveGame: async (saveName) => {
    const state = get();
    const userTeam = state.leagueTeams.find((t) => t.id === state.userTeamId);
    const id = `save_${Date.now()}`;
    track('save_game', moment(state));
    await persistSaveGame(buildSaveRecord(state, id, saveName?.trim() || `${userTeam?.name ?? 'Season'} - ${state.currentYear} Week ${state.currentWeek}`));
    return id;
  },

  advanceWeek: () => {
    const { currentWeek, districtTeams, leagueTeams, seasonSchedule, userTeamId, practiceIntensity, polls, league } = get();
    const coachPointsBefore = get().coachPoints; // what the week left the coach, before the new allowance
    // Everything reported from here on is next week's news (the Hub's headlines)
    set({ newsMark: get().newsArticles.length, postGame: null });
    // The pep rally was for this week's game
    const rallied = get().leagueTeams.find((t) => t.id === get().userTeamId);
    // What the week gives (Players of the Week, game records): every player's line, and who played whom
    const allTeams = () => nationalTeams(get().leagueTeams, get().nationalLeagues);
    const statsBefore = snapshotAll(allTeams());
    const opponents = weekOpponents(get(), currentWeek);
    // Fixes booked for players who have since left the program come back
    get().settleGradeFixes();
    // A season-ending injury is remembered (the year turn heals everyone)
    const hurtTeam = get().districtTeams.find((t) => t.id === userTeamId);
    if (hurtTeam) noteMajorInjuries(hurtTeam.roster, get().currentYear, currentWeek);
    // A week closer to each open warning (they carry across seasons)
    if (get().misconductThreads.length > 0) set({ misconductThreads: get().misconductThreads.map((t) => ({ ...t, weeksLeft: t.weeksLeft - 1 })) });
    // Advancing out of the off-season week starts next year
    if (league && currentWeek >= seasonLength(league)) {
      get().transitionToNextYear();
      return;
    }
    const nextWeek = currentWeek + 1;
    const userTeam = districtTeams.find((t) => t.id === userTeamId)!;
    const phase = getSeasonPhase(currentWeek);
    track('week_advance', { ...moment(get()), week: nextWeek, phase: getSeasonPhase(nextWeek) });
    if (currentWeek === FEEDER_SIGNING_WEEK && get().currentYear >= get().feederClassYear) get().runFeederSigningDay();

    // A suspended coach serves a game each time his team plays one
    const bench = get().coachBench;
    if (bench.gamesLeft > 0 && getUserMatchup(get())) set({ coachBench: { ...bench, gamesLeft: bench.gamesLeft - 1 } });

    // The coach's game, if it's simmed now: its players' stats before, so its final is written down with their lines
    const simmed = get().careerKey ? getUserMatchup(get()) : undefined;
    const simmedBefore = simmed && !simmed.isPlayed ? snapshotStats([simmed.home, simmed.away]) : null;
    const simmedContext = simmedBefore ? { ...gameContext(get()), coach_out: bench.gamesLeft > 0, second_string: secondString(get().secondStringLead) } : {};

    // Finish this week's schedule: every unplayed game (including the user's, if skipped) is simulated, or
    // takes its run-ahead result
    const ahead = get().weekResults?.week === currentWeek ? get().weekResults : null;
    const teamsById = new Map(leagueTeams.map((t) => [t.id, t]));
    seasonSchedule
      .filter((g) => g.week === currentWeek && g.homeScore === undefined)
      .forEach((g) => {
        const home = teamsById.get(g.homeTeamId);
        const away = teamsById.get(g.awayTeamId);
        if (!home || !away) return;
        const pre = ahead?.games[gameKey(leagueKey(league), g.gameId)];
        const box = pre ?? simulateMacroMatch(g.gameId, g.week, home, away);
        creditLines(pre, home, away);
        rollGameInjuries(home, g.week);
        rollGameInjuries(away, g.week);
        g.homeScore = box.homeScore;
        g.awayScore = box.awayScore;
        applyGameResult(home, away, box.homeScore, box.awayScore, g.isDistrictGame);
      });

    // The rest of the country plays the same week (regular season, then each state's playoffs)
    get().nationalLeagues.forEach((light) => simulateLightWeek(light, currentWeek, ahead));
    // Out-of-state games (the coach's own, if he skipped it, too)
    const everyTeam = new Map(nationalTeams(leagueTeams, get().nationalLeagues).map((t) => [t.id, t]));
    get().interstateGames
      .filter((g) => g.week === currentWeek && g.homeScore === undefined)
      .forEach((g) => {
        const home = everyTeam.get(g.homeTeamId);
        const away = everyTeam.get(g.awayTeamId);
        if (!home || !away) return;
        const pre = ahead?.games[gameKey(INTERSTATE, g.gameId)];
        const box = pre ?? simulateMacroMatch(g.gameId, g.week, home, away);
        creditLines(pre, home, away);
        [home, away].filter((t) => teamsById.has(t.id)).forEach((t) => rollGameInjuries(t, g.week));
        g.homeScore = box.homeScore;
        g.awayScore = box.awayScore;
        applyGameResult(home, away, box.homeScore, box.awayScore, false);
      });

    // Coach Points: the weekly allowance plus a bonus for a regular-season win; unspent CP carries over.
    // Program events can run once per week.
    const userGame = getTeamGameForWeek(seasonSchedule, currentWeek, userTeamId);
    const logRivalry = (opponent: Team, userScore: number, opponentScore: number) => recordRivalryResult(get, set, opponent, userScore, opponentScore);
    const finalGame = getTeamGameForWeek([...seasonSchedule, ...get().interstateGames], currentWeek, userTeamId);
    const finalOpponent = finalGame?.homeScore !== undefined ? everyTeam.get(finalGame.homeTeamId === userTeamId ? finalGame.awayTeamId : finalGame.homeTeamId) : undefined;
    if (finalGame && finalOpponent) {
      const home = finalGame.homeTeamId === userTeamId;
      logRivalry(finalOpponent, home ? finalGame.homeScore! : finalGame.awayScore!, home ? finalGame.awayScore! : finalGame.homeScore!);
    }
    const userWon =
      userGame?.homeScore !== undefined &&
      (userGame.homeTeamId === userTeamId ? userGame.homeScore > userGame.awayScore! : userGame.awayScore! > userGame.homeScore);
    const { coachTalents } = get();
    const meters = userTeam.programMeters;
    // The board rewards wins and notices losses
    if (userGame?.homeScore !== undefined) {
      meters.schoolBoardTrust = Math.max(0, Math.min(100, meters.schoolBoardTrust + (userWon ? BOARD_RESULT_DELTA.win : BOARD_RESULT_DELTA.loss)));
    }
    // The booster pledge starts at week 4: a coach who never set goals gets Stay the course
    if (nextWeek === 4) get().ensureSeasonGoals();
    // The season opens: captains are fixed (the team's vote when none were named) and their perks start
    if (nextWeek === FIRST_NON_DISTRICT_WEEK) {
      get().lockCaptains();
      get().lockSchedule();
    }
    set({
      coachPoints:
        get().coachPoints +
        weeklyCpIncome(nextWeek, coachTalents, meters.schoolBoardTrust, { staff: staffBonuses(get().coachingStaff), win: userWon ? 'regular' : undefined, pledge: goalPayFor(get(), { currentWeek, nextWeek, game: undefined, homeGame: false }).pledge }),
      feederEventsThisWeek: [],
      programCooldowns: tickCooldowns(get().programCooldowns)
    });
    // Records and scores changed in place: new array references so every screen (standings, scoreboard) refreshes
    set({ leagueTeams: [...leagueTeams], seasonSchedule: [...seasonSchedule] });

    // Families occasionally move into the district during the year
    const ctx = recruitingContext(get());
    const arrival = maybeMoveInArrival(get().scoutingPool, userTeam, nextWeek, ctx);
    if (arrival) {
      set({
        scoutingPool: [...get().scoutingPool, arrival],
        newsArticles: [
          {
            id: `news_movein_${arrival.id}`,
            week: nextWeek,
            outlet: 'TOWN_JOURNAL',
            headline: `New Family in Town: ${arrival.incomingClass} ${arrival.projectedPosition} ${arrival.name}`,
            content: `${arrival.name} (${arrival.middleSchool.replace('Moving from ', 'from ')}) is enrolling in the district. Coaches should reach out before another program does.`,
            impactSentiment: 'POSITIVE',
            featuredTeamName: userTeam.name
          },
          ...get().newsArticles
        ]
      });
    }

    // Recruiting contacts can be made once a week each
    set({ scoutingPool: get().scoutingPool.map((p) => (p.actionsThisWeek?.length ? { ...p, actionsThisWeek: [] } : p)) });

    // Rival programs keep working their recruiting targets (and some bend the rules)
    if (ctx) {
      const poolBefore = get().scoutingPool;
      const poolAfter = advanceRivalMoves(advanceRivalRecruiting(poolBefore, ctx, nextWeek), ctx, nextWeek);
      set({
        scoutingPool: poolAfter,
        statewideRecruits: advanceRivalRecruiting(get().statewideRecruits, ctx, nextWeek)
      });
      // Recruiting stories for top talent (at most two a week)
      const stories = battleNews(poolBefore, poolAfter, ctx, userTeam.name, nextWeek);
      if (stories.length > 0) set({ newsArticles: [...stories, ...get().newsArticles] });
    }
    // The State and National lists: zoned schools keep working their kids, contacts reset
    set({ widePool: advanceWidePool(get().widePool) });

    // In-season investigations: evidence of recruiting violations can surface any week
    if (currentWeek <= LAST_REGULAR_SEASON_WEEK) {
      const year = get().currentYear;
      const caughtNews = leagueTeams
        .filter((t) => t.id !== userTeamId && t.feederProfile && t.feederProfile.violationHeat > 0)
        .filter((t) => Math.random() < weeklyDetectionChance(t.feederProfile!.violationHeat))
        .map((t) => punishCaughtProgram(t, year, nextWeek));
      if (caughtNews.length > 0) set({ newsArticles: [...caughtNews, ...get().newsArticles] });
    }
    // The coach's booster money: suspicion grows with the evidence, and the state may come asking
    if (get().compliance.evidence > 0 || get().compliance.suspicion > 0 || get().compliance.stage !== 'QUIET') {
      const { state: compliance, events } = advanceComplianceWeek(get().compliance);
      set({ compliance });
      complianceNews(events, userTeam, nextWeek);
    }

    // Playoff weeks: finish the current round (simulating the user's game if skipped) and seed the next
    const { playoffBracket } = get();
    // Who played this week: game fatigue for the week's practice
    const played = new Set<string>();
    [...seasonSchedule, ...get().interstateGames]
      .filter((g) => g.week === currentWeek && g.homeScore !== undefined)
      .forEach((g) => [g.homeTeamId, g.awayTeamId].forEach((id) => played.add(id)));
    let playoffResult: { node: BracketNode; label: string } | null = null; // the coach's playoff game this week, for the news
    if (playoffBracket?.isPlayoffsActive && bracketRoundForWeek(playoffBracket, currentWeek) >= 0) {
      const userNode = findUserNode(playoffBracket, userTeamId)?.node;
      const linked = relinkBracketTeams(playoffBracket, leagueTeams);
      // Games played ahead keep their results (their injuries are rolled here, as the round is decided)
      const before = new Set(linked.divisions.flatMap((d) => d.rounds[linked.currentRoundIndex] ?? []).filter((n) => n.winnerTeamId).map((n) => n.matchupId));
      applyRunAheadRound(linked, league, get().weekResults, currentWeek);
      linked.divisions
        .flatMap((d) => d.rounds[linked.currentRoundIndex] ?? [])
        .filter((n) => n.winnerTeamId && !n.isBye && !before.has(n.matchupId))
        .forEach((n) => [n.team1, n.team2].forEach((t) => rollGameInjuries(t, currentWeek)));
      linked.divisions
        .flatMap((d) => d.rounds[linked.currentRoundIndex] ?? [])
        .filter((n) => !n.isBye)
        .forEach((n) => [n.team1, n.team2].forEach((t) => played.add(t.id)));
      const mine = linked.divisions.flatMap((d) => d.rounds[linked.currentRoundIndex] ?? []).find((n) => !n.isBye && (n.team1.id === userTeamId || n.team2.id === userTeamId));
      if (mine?.team1Score !== undefined) playoffResult = { node: mine, label: bracketRoundLabel(linked, linked.currentRoundIndex, rulesForState(league?.state).playoffs.roundLabels) };
      if (mine?.team1Score !== undefined && mine.team2Score !== undefined) {
        const first = mine.team1.id === userTeamId;
        logRivalry(first ? mine.team2 : mine.team1, first ? mine.team1Score : mine.team2Score, first ? mine.team2Score : mine.team1Score);
      }
      set({ playoffBracket: advancePlayoffRound(linked) });
      if (userNode?.winnerTeamId === userTeamId) {
        userTeam.programMeters.schoolBoardTrust = Math.min(100, userTeam.programMeters.schoolBoardTrust + BOARD_RESULT_DELTA.playoffWin);
        set({ coachPoints: get().coachPoints + winBonus(true, get().coachTalents) });
      }
    }

    // Sponsors and game fees: paid when the coach's game is played (the pledge went out with the weekly allowance)
    {
      const homeGame = playoffResult ? playoffResult.node.team1.id === userTeamId : finalGame?.homeTeamId === userTeamId;
      const pay = goalPayFor(get(), { currentWeek, nextWeek, game: playoffResult ? undefined : finalGame, homeGame: !!homeGame && (!!playoffResult || finalGame?.homeScore !== undefined) });
      // A captain's weekly perk: ₡5 while he starts, ten weeks; a benched captain ends it
      const wp = get().preseason?.weeklyPerk;
      let perk = 0;
      if (wp && wp.weeksLeft > 0 && currentWeek >= FIRST_NON_DISTRICT_WEEK) {
        const holder = userTeam.roster.find((p) => p.id === wp.playerId);
        const starts = holder?.depthChartTier === 1;
        if (starts) perk = PERK_WEEKLY_CP;
        set({ preseason: { ...get().preseason!, weeklyPerk: { ...wp, weeksLeft: starts ? wp.weeksLeft - 1 : 0 } } });
      }
      if (pay.sponsors + pay.fees + perk > 0) set({ coachPoints: get().coachPoints + pay.sponsors + pay.fees + perk });
    }

    // A dilemma's Friday edge is used up by the coach's game this week (camp and bye weeks keep it for the next one)
    const userPlayed =
      currentWeek > LAST_REGULAR_SEASON_WEEK ||
      [...seasonSchedule, ...get().interstateGames].some((g) => g.week === currentWeek && (g.homeTeamId === userTeamId || g.awayTeamId === userTeamId));
    // The winning streak, and how hard next week's opponent plays because of it
    const userWonPlayoff = playoffResult && !playoffResult.node.isBye ? playoffResult.node.winnerTeamId === userTeamId : undefined;
    const homeWon = finalGame?.homeScore !== undefined ? finalGame.homeScore > finalGame.awayScore! : undefined;
    const wonThisWeek = userWonPlayoff ?? (homeWon === undefined ? undefined : homeWon === (finalGame!.homeTeamId === userTeamId));
    if (wonThisWeek !== undefined) userTeam.winRun = wonThisWeek ? (userTeam.winRun ?? 0) + 1 : 0;
    setRiseLevel(get, nextWeek);
    if (userPlayed) {
      userTeam.fridayEdge = 0;
      userTeam.opponentEdge = 0;
      if (userTeam.pressNote?.active) delete userTeam.pressNote;
    }
    // What the coach said at the post-game press carries into next week's game (for his team, or for the opponent)
    if (userTeam.pendingFridayEdge) {
      userTeam.fridayEdge = Math.max(-3, Math.min(3, (userTeam.fridayEdge ?? 0) + userTeam.pendingFridayEdge));
      userTeam.pendingFridayEdge = 0;
    }
    if (userTeam.pendingOpponentEdge) {
      userTeam.opponentEdge = Math.min(3, (userTeam.opponentEdge ?? 0) + userTeam.pendingOpponentEdge);
      userTeam.pendingOpponentEdge = 0;
    }
    if (userTeam.pressNote && !userTeam.pressNote.active) userTeam.pressNote.active = true;

    // The Director of Football Operations works the boosters and the compliance office every week
    // (meters stay whole numbers: a fraction of a point lands as a full point that often)
    const programStaff = staffBonuses(get().coachingStaff);
    const wholePoints = (x: number) => Math.floor(x) + (Math.random() < x - Math.floor(x) ? 1 : 0);
    userTeam.programMeters.boosterApproval = Math.min(100, userTeam.programMeters.boosterApproval + wholePoints(programStaff.boosterDrift));
    userTeam.programMeters.complianceScore = Math.min(100, userTeam.programMeters.complianceScore + wholePoints(programStaff.complianceDrift));

    // State association sanctions escalate each regular-season week compliance stays below 40
    const { sanctionLevel } = get();
    if (currentWeek <= LAST_REGULAR_SEASON_WEEK && userTeam.programMeters.complianceScore < COMPLIANCE_SANCTION_THRESHOLD && sanctionLevel < 3) {
      const level = (sanctionLevel + 1) as 1 | 2 | 3;
      let content = '';
      if (level === 1) {
        userTeam.programMeters.boosterApproval = Math.max(0, userTeam.programMeters.boosterApproval - 10);
        content = 'The state association issued a public reprimand. Booster donations are drying up.';
      } else if (level === 2) {
        const forfeited = forfeitMostRecentDistrictWin(seasonSchedule, leagueTeams, userTeamId);
        content = forfeited
          ? `The program must forfeit its Week ${forfeited.week} district win, recorded as a 1-0 loss.`
          : 'The program was placed on probation; any further violation brings a postseason ban.';
      } else {
        content = 'The program is barred from the state playoffs this season.';
      }
      const article: NewsArticle = {
        id: `news_sanction_${level}_${currentWeek}`,
        week: nextWeek,
        outlet: 'STATE_SPORTS_CENTRAL',
        headline: ['', 'State Association Reprimands', 'State Association Orders Forfeit for', 'Postseason Ban Handed to'][level] + ` ${userTeam.name}`,
        content,
        impactSentiment: 'NEGATIVE',
        featuredTeamName: userTeam.name
      };
      set({ sanctionLevel: level, newsArticles: [article, ...get().newsArticles] });
    }

    // Season opener: the other states develop at the same pace as the coach's fully simulated league
    // Season opener: measure the league against a rolled one (next season's light leagues are mapped with it)
    if (nextWeek === FIRST_NON_DISTRICT_WEEK && league) set({ lightCalibration: measureLightCalibration(leagueRef(league), leagueTeams) });

    // Practice: every program trains (and its players tire and recover). The coach picks the intensity;
    // computer programs push in weeks without a game and ease off in game weeks.
    const userBoosts = userTrainingBoosts(get(), userTeam);
    leagueTeams.forEach((team) => {
      const isUser = team.id === userTeamId;
      const intensity = isUser ? practiceIntensity : aiIntensity(played.has(team.id));
      const report = runTrainingWeek(team, intensity, phase, currentWeek, played.has(team.id), isUser ? userBoosts : NO_BOOSTS);
      if (isUser && PHASE_TRAINING[phase] > 0) set({ lastTrainingReport: report, practiceSeason: addPracticeWeek(get().practiceSeason, get().currentYear, report, team.roster) });
    });

    // The coach's simmed game counts like a played one: its final and lines are written down. This runs before the
    // postseason and banquet hand-offs below, which return early (the last regular-season game and the state final)
    if (simmed && simmedBefore && get().careerKey) writeSimFinal(get, set, currentWeek, simmed, simmedBefore, simmedContext);

    if (rallied) delete rallied.rallyEdge;

    // Postseason starts the week after the regular season
    if (nextWeek === LAST_REGULAR_SEASON_WEEK + 1) {
      get().startPostseason();
      // The last regular-season game (rivalry week) still makes the news
      if (finalGame && finalOpponent) {
        const home = finalGame.homeTeamId === userTeamId;
        const story = gameResultNews(nextWeek, userTeam, finalOpponent, home ? finalGame.homeScore! : finalGame.awayScore!, home ? finalGame.awayScore! : finalGame.homeScore!, polls, recordText(userTeam, get().playoffBracket));
        set({ newsArticles: [story, ...get().newsArticles] });
      }
      return;
    }

    // Banquet once the state championship games are decided: signing day for every senior in the state
    if (phase === 'STATE_PLAYOFFS' && get().playoffBracket?.isPlayoffsActive === false) {
      const seniors = userTeam.roster.filter((p) => p.classYear === 'Senior');
      const { signings, prestigeChanges } = runSigningDay(leagueTeams, get().currentYear);
      const news = signingDayNews(signings, prestigeChanges.get(userTeamId) ?? 0, userTeam, get().currentYear, nextWeek);
      // The final polls and leaders, with every state's title game in
      const everyone = nationalTeams(leagueTeams, get().nationalLeagues);
      const finalPolls = generateNationalAndStatePolls(everyone, polls, nextWeek, collectResults(get()), league?.state ?? 'Texas');
      // Last season, for recruits who want to win: each state's champions and the final national Top 25
      const champions = new Set(
        [get().playoffBracket, ...get().nationalLeagues.map((l) => l.bracket)].flatMap((b) => b?.divisions.map((d) => d.championTeamId) ?? []).filter((id): id is string => !!id)
      );
      const nationalRank = new Map(finalPolls.nationalTop25.map((e) => [e.teamId, e.rank]));
      everyone.forEach((t) => (t.lastSeason = { year: get().currentYear, stateChampion: champions.has(t.id), ...(nationalRank.has(t.id) && { nationalRank: nationalRank.get(t.id) }) }));
      // The full year is in: score it for the career's Hall of Fame entry (#1 in the final national poll is a national title)
      const career = get().career;
      const nationalTitle = finalPolls.nationalTop25[0]?.teamId === userTeamId;
      // The season's goals are settled now: Coach Points, board support and booster approval move before the board's review
      let expectedWins: number | undefined;
      const goals = get().seasonGoals;
      if (goals && goals.year === get().currentYear && !goals.settled) {
        const score = scoreSeason(userTeam, get().playoffBracket, get().currentYear, nationalTitle);
        const stage = get().compliance.stage;
        const outcome = seasonOutcomeOf(preseasonWorld(get()), {
          madePlayoffs: !!get().playoffBracket?.divisions.some((d) => d.rounds.flat().some((n) => n.team1?.id === userTeamId || n.team2?.id === userTeamId)),
          playoffWins: score.playoffWins,
          stateTitle: score.stateTitle,
          nationalTitle,
          nationalTop10: (nationalRank.get(userTeamId) ?? 99) <= 10,
          suspensions: goals.suspensions ?? 0,
          stateWarning: !!goals.warned || stage === 'QUESTIONS' || stage === 'INQUIRY',
          districtTitle: calculateDistrictStandings(get().districtTeams)[0]?.teamId === userTeamId
        });
        const settlement = settleSeason(goals, outcome);
        const meters = userTeam.programMeters;
        meters.schoolBoardTrust = Math.max(0, Math.min(100, meters.schoolBoardTrust + settlement.boardSupport));
        meters.boosterApproval = Math.max(0, Math.min(100, meters.boosterApproval + settlement.boosterApproval));
        expectedWins = goals.expectedWins;
        set({
          coachPoints: get().coachPoints + settlement.cp,
          seasonGoals: { ...goals, settled: true, result: settlement, endGpa: teamGpa(userTeam) },
          goalHistory: [...get().goalHistory, goalHistoryEntry(get().currentYear, userTeam.name, settlement)],
          ...(settlement.lockBigYearNextSeason && { bigYearLockedSeason: get().currentYear + 1 })
        });
      }
      const scored =
        career && !isCareerComplete(career) && !career.seasons.some((s) => s.year === get().currentYear)
          ? { ...career, seasons: [...career.seasons, { ...scoreSeason(userTeam, get().playoffBracket, get().currentYear, nationalTitle), ...(expectedWins !== undefined && { expectedWins: Math.round(expectedWins * 10) / 10 }) }] }
          : career;
      if (scored && scored !== career) recordCareer(scored);
      track('season_end', {
        season: get().currentYear - 2025,
        wins: userTeam.record.wins,
        losses: userTeam.record.losses,
        state_champion: champions.has(userTeamId),
        national_rank: nationalRank.get(userTeamId),
        national_title: nationalTitle,
        made_playoffs: !!get().playoffBracket?.divisions.some((d) => d.rounds.flat().some((n) => n.team1?.id === userTeamId || n.team2?.id === userTeamId)),
        rivalry_won: get().rivalryLog.some((r) => r.year === get().currentYear && r.won),
        reckonings: get().coachReckonings,
        prestige_band: ratingBand(userTeam.prestige)
      });
      // The state's honors: every All-State player and award winner gets a little more college exposure
      const state = stateField(leagueTeams, get().nationalLeagues, league?.state ?? 'Texas', get().playoffBracket);
      const seasonAwards = calculateSeasonAwards(get().currentYear, state.teams, state.bracket);
      // The All-American team: the All-State spots, over the top class of the 12 states and the coach's
      const pool = allAmericanPool(leagueTeams, league?.state ?? 'Texas', league?.className, get().nationalLeagues);
      const national = allAmericanTeam(pool, [get().playoffBracket, ...get().nationalLeagues.map((l) => l.bracket)]);
      seasonAwards.allAmerican = national.team;
      seasonAwards.allAmericanTop = national.top;
      seasonAwards.honors = computeHonors({ classTeams: leagueTeams, everyone, userTeamId, className: userTeam.className ?? league?.className ?? '', bracket: get().playoffBracket });
      honoredPlayers(seasonAwards).forEach((p) => (p.recruiting.exposure = (p.recruiting.exposure ?? 0) + 1));
      // The season goes into the almanac before the seniors leave and the awards, bracket and polls are replaced
      const almanac = archiveSeason(get().almanac, {
        year: get().currentYear,
        userTeam,
        leagueTeams,
        schedule: [...get().seasonSchedule, ...get().interstateGames],
        bracket: get().playoffBracket,
        otherBrackets: get().nationalLeagues.map((l) => l.bracket),
        awards: seasonAwards,
        nationalTop25: finalPolls.nationalTop25,
        stateTop: finalPolls.stateRankings[league?.state ?? 'Texas']?.find((e) => e.teamId === userTeamId)?.rank,
        coachName: get().career?.coachName ?? 'Coach',
        schoolState: league?.state ?? 'Texas',
        allTeams: everyone
      });
      const myState = league?.state;
      const stateTeams = [...leagueTeams, ...get().nationalLeagues.filter((l) => l.state === myState).flatMap((l) => l.teams)];
      almanac.records = updateRecordBook(almanac, { year: get().currentYear, userTeamId, stateTeams, classTeams: leagueTeams, everyone });
      // Former players: this class is saved as alumni, and last year's classes get their yearly line (sim/alumni.ts; own seeded
      // numbers, nothing else in the game is read or changed)
      const alumni = rollAlumniSeason(recordSignees(get().alumni, seniors, { id: userTeam.id, name: userTeam.name }, get().currentYear), get().currentYear);
      const alumniNews: NewsArticle[] = alumniReport(alumni, get().currentYear).headlines.slice(0, 2).map((h, i) => ({
        id: `news_alumni_${get().currentYear}_${i}`,
        week: nextWeek,
        outlet: i === 0 ? 'TOWN_JOURNAL' : 'PREP_GRIDIRON_TALK',
        headline: h.title,
        content: h.text,
        impactSentiment: 'POSITIVE',
        featuredTeamName: h.alum.sn
      }));
      set({
        career: scored,
        seasonAwards,
        alumni,
        almanac,
        currentWeek: nextWeek,
        graduatingSeniors: seniors,
        isBanquetActive: true,
        newsArticles: [...alumniNews, ...news, ...get().newsArticles],
        polls: finalPolls,
        playerRankings: generatePlayerRankingsAndLeaderboards(everyone, nextWeek),
        leagueTeams: [...leagueTeams]
      });
      return;
    }

    // 1. Weekly triage for every program: injuries heal, and every sixth week brings
    // report cards ("No Pass, No Play"). AI programs keep their struggling students in study hall; the
    // coach books fixes on Team › Grades (sim/grades.ts), and some dilemmas touch grades too.
    const stateRules = rulesForState(league?.state);
    const inCamp = phase === 'SUMMER_CAMP';
    // Suspensions count games: they run down only for teams that played this week (any playoff week counts)
    const weekGames = [...seasonSchedule, ...get().interstateGames];
    const reportCard = { ineligible: 0, starters_ineligible: 0, fixes_used: 0, saved: 0 };
    let tutorSessions = 0;
    leagueTeams.forEach((team) => {
      const isUser = team.id === userTeamId;
      const playedGame = phase === 'STATE_PLAYOFFS' || getTeamGameForWeek(weekGames, currentWeek, team.id) !== undefined;
      team.roster.forEach((p) => {
        processWeeklyInjuryHealing(p, currentWeek, playedGame);
        // Report cards every sixth week once the school year and season are under way; a booked fix counts now
        if (isReportCardWeek(nextWeek)) {
          const fix = isUser ? p.academics.gradeFix : undefined;
          evaluateAcademicReport(p, (!isUser && isAcademicallyAtRisk(p, stateRules) ? 0.15 : 0) + (fix ? GRADE_FIXES[fix].gain : 0), stateRules);
          delete p.academics.gradeFix;
          if (isUser) {
            if (fix === 'TUTOR') tutorSessions++;
            if (!p.academics.isEligible) reportCard.ineligible++;
            if (!p.academics.isEligible && p.depthChartTier === 1) reportCard.starters_ineligible++;
            if (fix) reportCard.fixes_used++;
            if (fix && p.academics.isEligible) reportCard.saved++;
          }
        }
      });
    });
    // A captain's perk: free tutor sessions for two players (what they cost comes back)
    const tutorCredit = get().preseason?.credits?.tutors ?? 0;
    if (tutorSessions > 0 && tutorCredit > 0) {
      const free = Math.min(tutorSessions, tutorCredit);
      set({ coachPoints: get().coachPoints + free * GRADE_FIXES.TUTOR.cost, preseason: { ...get().preseason!, credits: { ...get().preseason!.credits, tutors: tutorCredit - free } } });
    }
    if (isReportCardWeek(nextWeek)) track('report_card', { ...reportCard, ...moment({ currentYear: get().currentYear, currentWeek: nextWeek }) });
    // Morale: training camp brings the team together. Below 50, starters get suspended.
    if (inCamp) meters.lockerRoomDiscipline = Math.min(100, meters.lockerRoomDiscipline + CAMP_MORALE);
    // The captains steady a shaky locker room (never above the neutral 78)
    if (nextWeek > FIRST_NON_DISTRICT_WEEK && nextWeek <= 23) meters.lockerRoomDiscipline += captainSteady(userTeam, get().preseason?.year === get().currentYear ? (get().preseason?.captains ?? []) : []);
    const suspended = currentWeek < LAST_REGULAR_SEASON_WEEK + 6 ? pickSuspension(userTeam) : undefined;
    if (suspended) {
      Object.assign(suspended.condition, { injuryStatus: 'DINGED', injuryWeeksRemaining: 1, injuredInWeek: currentWeek, isSuspended: true });
      const goalsNow = get().seasonGoals;
      if (goalsNow?.year === get().currentYear) set({ seasonGoals: { ...goalsNow, suspensions: (goalsNow.suspensions ?? 0) + 1 } });
      set({
        newsArticles: [
          {
            id: `news_suspension_${suspended.id}_${nextWeek}`,
            week: nextWeek,
            outlet: 'TOWN_JOURNAL',
            headline: `${userTeam.name} Suspends ${suspended.position} ${suspended.firstName} ${suspended.lastName}`,
            content: `Sagging locker-room morale costs ${userTeam.name} a starter: ${suspended.lastName} sits the next game.`,
            impactSentiment: 'NEGATIVE',
            featuredTeamName: userTeam.name
          },
          ...get().newsArticles
        ]
      });
    }

    // 2. Recalculate National & State Team Polls
    const everyone = nationalTeams(leagueTeams, get().nationalLeagues);
    const updatedPolls = generateNationalAndStatePolls(everyone, polls, nextWeek, collectResults(get()), league?.state ?? 'Texas');
    // The coach's result and any real move in the polls lead next week's headlines
    const headlineNews: NewsArticle[] = [];
    const userRecord = recordText(userTeam, get().playoffBracket);
    if (userGame?.homeScore !== undefined && userGame.awayScore !== undefined) {
      const home = userGame.homeTeamId === userTeamId;
      const opponent = everyone.find((t) => t.id === (home ? userGame.awayTeamId : userGame.homeTeamId));
      if (opponent) headlineNews.push(gameResultNews(nextWeek, userTeam, opponent, home ? userGame.homeScore : userGame.awayScore, home ? userGame.awayScore : userGame.homeScore, polls, userRecord));
    } else if (playoffResult) {
      const { node, label } = playoffResult;
      const first = node.team1.id === userTeamId;
      headlineNews.push(gameResultNews(nextWeek, userTeam, first ? node.team2 : node.team1, (first ? node.team1Score : node.team2Score) ?? 0, (first ? node.team2Score : node.team1Score) ?? 0, polls, userRecord, label));
    }
    const pollStory = rankingNews(polls, updatedPolls, userTeam, league?.state ?? 'Texas', nextWeek, userRecord);
    if (pollStory) headlineNews.push(pollStory);
    // A former assistant on the other sideline: the series and the old-boss stories
    const rivalWorld = get().coachWorld;
    if (rivalWorld) {
      const g = userGame?.homeScore !== undefined && userGame.awayScore !== undefined ? userGame : undefined;
      const meetOpp = g ? everyone.find((t) => t.id === (g.homeTeamId === userTeamId ? g.awayTeamId : g.homeTeamId)) : playoffResult ? (playoffResult.node.team1.id === userTeamId ? playoffResult.node.team2 : playoffResult.node.team1) : undefined;
      const mine = g ? (g.homeTeamId === userTeamId ? g.homeScore! : g.awayScore!) : playoffResult ? (playoffResult.node.team1.id === userTeamId ? playoffResult.node.team1Score : playoffResult.node.team2Score) ?? 0 : 0;
      const theirs = g ? (g.homeTeamId === userTeamId ? g.awayScore! : g.homeScore!) : playoffResult ? (playoffResult.node.team1.id === userTeamId ? playoffResult.node.team2Score : playoffResult.node.team1Score) ?? 0 : 0;
      const meet = meetOpp && (g || playoffResult) ? recordMeeting(rivalWorld, userTeamId, meetOpp.id, mine > theirs, get().currentYear, currentWeek) : null;
      const line = meet && meetingNews(meet, userTeam.name, meetOpp!.name, nextWeek, get().currentYear);
      if (line) headlineNews.push(line);
    }

    // 3. Recalculate Player Stats Leaderboards & Positional Prospect Rankings
    const updatedPlayerRankings = generatePlayerRankingsAndLeaderboards(everyone, nextWeek);

    // 4. College recruiting statewide (offers, commitments, flips) & Weekly Dilemma
    const { dilemmaLog, currentYear } = get();
    if (nextWeek === MID_SEASON_STAR_UPDATE_WEEK) updateStarRatings(nationalTeams(leagueTeams, get().nationalLeagues), true);
    const collegeNews = collegeRecruitingNews(advanceCollegeRecruiting(leagueTeams, nextWeek, currentYear), userTeamId, nextWeek, currentYear);
    const recentTemplates = dilemmaLog
      .filter((r) => r.year === currentYear && nextWeek - r.week < DILEMMA_COOLDOWN_WEEKS)
      .map((r) => r.templateId);
    // Once the user's season is over (eliminated or not in the playoffs), program dilemmas stop until next year
    const bracket = get().playoffBracket;
    const seasonOver = !!bracket?.isPlayoffsActive && !findUserNode(bracket, userTeamId);
    // A warning that's due comes before the week's dilemma (it waits for a week the Hub can show it); otherwise the dilemma
    const due = get().careerComplete ? undefined : get().misconductThreads.find((t) => t.weeksLeft <= 0);
    const warning = due && { ...buildThreadStep(due, userTeam, get().coachReckonings, gamesLeftThisSeason(nextWeek, get().playoffBracket, userTeamId)), weekTriggered: nextWeek };
    const dilemma = warning || (seasonOver ? null : generateWeeklyDilemma(nextWeek, userTeam, recentTemplates, get().coachingStaff, coachPointsBefore));
    // The second warning is the story going public: the Town Journal runs it
    if (due?.step === 2) {
      const story = exposureNews({ templateId: due.templateId, title: due.title, year: due.year, week: due.week, tier: 'RISKY', choiceLabel: due.choiceLabel, playerName: due.playerName }, userTeam.name);
      set({
        newsArticles: [
          { id: `news_exposed_${due.id}`, week: nextWeek, outlet: 'TOWN_JOURNAL', headline: story.headline, content: story.content, impactSentiment: 'NEGATIVE', featuredTeamName: userTeam.name },
          ...get().newsArticles
        ]
      });
    }


    // 5. Generate Weekly Press Articles
    // (a warning isn't news until it goes public: the second one runs its own story above)
    const newArticles = generateWeeklyNewsStream(nextWeek, userTeam, undefined, warning ? undefined : dilemma?.title);
    // Next week's game against a rival is a story of its own
    const nextGame = getTeamGameForWeek([...get().seasonSchedule, ...get().interstateGames], nextWeek, userTeamId);
    const nextOpponent = nextGame && everyone.find((t) => t.id === (nextGame.homeTeamId === userTeamId ? nextGame.awayTeamId : nextGame.homeTeamId));
    const rivalryWeek = nextOpponent && rivalryWeekNews(nextWeek, userTeam, nextOpponent, nextGame!.homeTeamId === userTeamId, get().rivalryLog);
    if (rivalryWeek) newArticles.unshift(rivalryWeek);

    // The week's stars and single-game marks, from every line of the week (the coach's own game may have been played already)
    const ownLines = get().almanac.games.filter((g) => g.y === get().currentYear && g.w === currentWeek).flatMap((g) => g.lines.map((l) => [l[0], l[5]] as [string, typeof l[5]]));
    const lines = weekLines(allTeams(), statsBefore, ownLines);
    const weekInput = raceInputOf(get());
    const stateIds = new Set(weekInput.stateTeams.map((t) => t.id));
    const almanacNow = get().almanac;
    set({
      almanac: {
        ...almanacNow,
        records: addGameRecords(almanacNow.records, { year: get().currentYear, week: currentWeek, everyone: weekInput.everyone, stateIds, classIds: new Set(weekInput.classTeams.map((t) => t.id)), lines, opponents })
      }
    });
    if (league && currentWeek >= FIRST_STAR_WEEK && currentWeek <= LAST_STAR_WEEK) {
      const stars = weekStars({ year: get().currentYear, week: currentWeek, state: weekInput.state, league, classTeams: weekInput.classTeams, stateTeams: weekInput.stateTeams, userTeamId, lines, winners: weekWinners(get(), currentWeek) });
      set({ weekStars: stars });
      const best = stars.groups.find((g) => g.id === 'district');
      if (best) {
        const [first] = best.rows;
        newArticles.push({
          id: `news_star_${get().currentYear}_${currentWeek}`,
          week: nextWeek,
          outlet: 'TOWN_JOURNAL',
          headline: `${first.name} is the ${best.title} Player of the Week`,
          content: `${first.team}'s ${first.pos}: ${first.line}.`,
          impactSentiment: first.teamId === userTeamId ? 'POSITIVE' : 'NEUTRAL',
          featuredTeamName: first.team
        });
      }
    }
    if (nextWeek >= RACES_OPEN_WEEK) {
      const now = raceRanks(computeRaces(raceInputOf(get())));
      const board = get().raceBoard;
      set({ raceBoard: { year: get().currentYear, now, prev: board?.year === get().currentYear ? board.now : {} } });
    }

    const updatedState = {
      currentWeek: nextWeek,
      activeDilemma: dilemma,
      polls: updatedPolls,
      playerRankings: updatedPlayerRankings,
      newsArticles: [...headlineNews, ...collegeNews, ...newArticles, ...get().newsArticles],
      districtTeams: [...districtTeams],
      leagueTeams: [...leagueTeams] // sanctions/forfeits above can change records too
    };

    set({ ...updatedState, weekResults: null });
    get().tickStories(nextWeek);

    // Next week's game, if this career already played it (an older save): its final stands
    get().applyLockedGame();

    // Auto-save state to IndexedDB in background
    persistSaveGame(buildSaveRecord(get(), AUTOSAVE_SLOT, `Week ${nextWeek} - ${userTeam.name}`));
    // The rest of the week's games play out in the background while the coach makes his decisions
    whenIdle(() => get().runAhead());
  },

  // The paid staff: its game-day edge and injury resistance live on the coach's team (the engines read them there)
  setCoachingStaff: (staff) => {
    const team = get().leagueTeams.find((t) => t.id === get().userTeamId);
    if (team) {
      team.gameDayEdge = staffGameDayEdge(staff);
      team.injuryResistance = staffBonuses(staff).injuryReduction;
    }
    set({ coachingStaff: staff, weekResults: null });
  },

  // The hiring list for a role: free agents and made-up coaches in all four grades, seeded so it is stable all week
  candidatesForRole: (role) => {
    const st = get();
    const { world, staff } = ensureCoachWorld(st.coachWorld, st.leagueTeams, st.userTeamId, st.coachingStaff, st.currentYear);
    if (world !== st.coachWorld || staff !== st.coachingStaff) set({ coachWorld: world, coachingStaff: staff });
    const team = st.leagueTeams.find((t) => t.id === st.userTeamId);
    const seed = `${st.userTeamId}:${st.currentYear}:${st.currentWeek}`;
    const list = candidatesFor(world, role, seed, st.currentYear, team?.city);
    // Recommended by a coach who left on good terms: one more card at his grade
    st.coachRecommended
      .filter((r) => r.role === role && r.year === st.currentYear)
      .forEach((r) => list.push(recommendedCandidate(role, r.rating, r.by, seed, st.currentYear)));
    return list;
  },

  // Hiring: only while the staff window is open; the first season is paid now (in ducats, by the account beforehand)
  hireCoach: (coach, years, ducatsPaid = false) => {
    const { currentWeek, currentYear, coachPoints, coachingStaff } = get();
    if (!staffWindowOpen(currentWeek)) return 'The staff is locked until the off-season.';
    const price = priceOf(coach);
    if (price.currency === 'DUCATS') {
      if (!ducatsPaid) return 'Pay the first season in ducats first.';
    } else {
      if (coachPoints < price.amount) return `Needs ${formatCP(price.amount)}`;
      set({ coachPoints: coachPoints - price.amount });
    }
    // The coach joins the world: his record gets this school as his job (older callers hire without one)
    const team = get().leagueTeams.find((t) => t.id === get().userTeamId);
    let hired: HiredCoach = { ...coach, currency: coach.currency ?? price.currency, ...contractTerms(currentWeek, currentYear, years) };
    if (team) {
      const { world } = ensureCoachWorld(get().coachWorld, get().leagueTeams, get().userTeamId, get().coachingStaff, currentYear);
      const rec = (coach.coachId && world.coaches[coach.coachId]) || get().candidatesForRole(coach.role).find((c) => c.record.id === coach.coachId)?.record;
      if (rec) {
        rec.effectsByRole = { ...rec.effectsByRole, [coach.role]: coach.effectIds };
        const first = firstContractSeason(currentWeek, currentYear);
        const made = hireFromWorld(world, rec, coach.role, schoolOf(team), first, () => 0.5);
        hired = { ...hired, coachId: rec.id, currency: coach.currency ?? made.currency, signedGrade: coachGrade(coach.rating), hiredSeason: first };
      }
      set({ coachWorld: world });
    }
    get().setCoachingStaff([...coachingStaff.filter((c) => c.role !== coach.role), hired]);
    track('coach_hired', { role: coach.role, grade: coachGrade(coach.rating), currency: price.currency === 'DUCATS' ? 'ducats' : 'coach_points', price: price.amount, years, ...moment(get()) });
    return null;
  },

  openStaffPage: (page) => set({ staffPage: page }),

  // Assistant management: a position coach moves up to an open coordinator seat. Price, grade, contract and what is paid stay;
  // the player picks the effects. Loyalty, the history note and the shield from offers happen underneath.
  promoteStaffCoach: (from, effectIds) => {
    const { coachingStaff, currentYear, currentWeek, coachWorld } = get();
    if (!staffWindowOpen(currentWeek)) return 'The staff is locked until the off-season.';
    const to = coordinatorSeatFor(from);
    const next = promoteCoach(coachingStaff, from, effectIds, currentYear);
    const team = get().leagueTeams.find((t) => t.id === get().userTeamId);
    if (!to || !next) return 'That move is not possible right now.';
    const moved = next.find((c) => c.role === to)!;
    if (coachWorld && moved.coachId && team) promoteInWorld(coachWorld, moved.coachId, to, effectIds, schoolOf(team), currentYear);
    get().setCoachingStaff(next);
    set({
      coachWorld,
      newsArticles: [{ id: `news_promote_${currentYear}_${to}`, week: currentWeek, outlet: 'TOWN_JOURNAL', headline: `${moved.name} Moves Up to ${to === 'OFFENSIVE_COORDINATOR' ? 'Offensive' : 'Defensive'} Coordinator`, content: `${moved.name} steps up on the ${team?.name ?? 'program'} staff.`, impactSentiment: 'NEUTRAL' as const }, ...get().newsArticles]
    });
    track('coach_promoted', { from, to, grade: coachGrade(moved.rating), ...moment(get()) });
    return null;
  },

  currentMeeting: () => {
    const st = get();
    const team = st.leagueTeams.find((t) => t.id === st.userTeamId);
    if (!team) return null;
    return meetingQuestion({ year: st.currentYear, week: st.currentWeek, staff: st.coachingStaff, world: st.coachWorld, roster: team.roster, prospects: st.scoutingPool, practice: st.practiceIntensity, minGpa: rulesForState(team.state).academics.minimumGpa, log: st.staffMeetings });
  },

  // One question, one answer, all free. The effect goes through an existing lever; the answer is logged (the last 12).
  answerStaffMeeting: (choiceId) => {
    const st = get();
    const q = st.currentMeeting();
    const team = st.leagueTeams.find((t) => t.id === st.userTeamId);
    if (!q || !team) return null;
    const out = answerMeeting(q, choiceId, st.currentYear, { roster: team.roster, prospects: st.scoutingPool, practice: st.practiceIntensity, staff: st.coachingStaff });
    if (!out) return null;
    if (out.practice) get().setPracticeIntensity(out.practice);
    if (out.gpaChanges) {
      out.gpaChanges.forEach((c) => {
        const p = team.roster.find((x) => x.id === c.playerId);
        if (p) p.academics.gpa = c.to;
      });
      set({ districtTeams: [...st.districtTeams] });
    }
    if (out.prospect) set({ scoutingPool: get().scoutingPool.map((p) => (p.id === out.prospect!.id ? out.prospect! : p)) });
    if (out.loyalty && st.coachWorld) {
      const rec = st.coachWorld.coaches[out.loyalty.coachId];
      if (rec) {
        rec.loyalty = Math.min(2, rec.loyalty + 1) as 0 | 1 | 2;
        if (out.loyalty.promised) rec.promisedYear = st.currentYear;
        set({ coachWorld: st.coachWorld });
      }
    }
    set({ staffMeetings: [...get().staffMeetings, out.log].slice(-12), staffPage: out.openPromote ? 'PROMOTE' : get().staffPage });
    track('staff_meeting', { kind: q.kind, choice: choiceId, ...moment(get()) });
    return out;
  },

  releaseCoach: (role) => {
    if (!staffWindowOpen(get().currentWeek)) return;
    const gone = get().coachingStaff.find((c) => c.role === role);
    if (gone?.coachId && get().coachWorld) leaveStaff(get().coachWorld!, gone.coachId, get().currentYear);
    get().setCoachingStaff(get().coachingStaff.filter((c) => c.role !== role));
    track('coach_released', { role, ...moment(get()) });
  },

  // The off-season: pay next season for the coaches kept (a renewal applies the coach's growth: a Coach Point coach costs a
  // little more Coach Points, in his own currency) and let the rest go
  settleStaff: (keep, letGo, ducatsPaid = false) => {
    const { coachingStaff, currentWeek, currentYear, coachPoints, coachWorld } = get();
    const kept = coachingStaff.filter((c) => keep.includes(c.role) && needsSettling(c, currentWeek, currentYear)).map((c) => (settleKind(c, currentYear) === 'RENEWAL' ? renewalOf(c, coachWorld) : c));
    const cost = seasonCost(kept);
    if (cost.ducats > 0 && !ducatsPaid) return 'Pay the ducats first.';
    if (cost.cp > coachPoints) return `Needs ${formatCP(cost.cp)}`;
    set({ coachPoints: coachPoints - cost.cp });
    const settledStaff = coachingStaff
      .filter((c) => !letGo.includes(c.role))
      .map((c) => {
        const k = kept.find((x) => x.role === c.role);
        if (!k) return c;
        return settled(commitRenewal(coachWorld, c, currentYear), currentYear);
      });
    letGo.forEach((role) => {
      const gone = coachingStaff.find((c) => c.role === role);
      if (gone?.coachId && coachWorld) leaveStaff(coachWorld, gone.coachId, currentYear);
    });
    get().setCoachingStaff(settledStaff);
    track('staff_settled', { kept: kept.length, let_go: letGo.length, cp: cost.cp, ducats: cost.ducats, ...moment(get()) });
    return null;
  },

  // The player answers an offer to one of his Coach Point coaches with a retention bonus (paid only if he stays)
  answerOffer: (offerId, bonus, wishWell = false) => {
    const st = get();
    if (!st.coachWorld) return 'No offers right now.';
    const out = answerCoachOffer(st.coachWorld, st.coachOffers, offerId, bonus, wishWell, st.leagueTeams, st.userTeamId, st.coachingStaff, st.coachPoints, st.currentYear);
    if (!out.ok) return out.why ?? 'Could not answer.';
    const offer = st.coachOffers.find((o) => o.id === offerId)!;
    const gone = st.coachingStaff.find((c) => c.coachId === offer.coachId);
    const user = st.leagueTeams.find((t) => t.id === st.userTeamId);
    let coachPointsNow = st.coachPoints - out.charged;
    const news = [...st.newsArticles];
    if (!out.stayed && gone) {
      // He leaves on good terms: former staff, a little from the alumni, the board is proud of a head job, and a recommended replacement
      const yearGift = st.coachOffers.some((o) => o.answer && !o.answer.stayed && o.id !== offerId);
      if (!yearGift) coachPointsNow += 50;
      if (user && offer.type === 'HEAD_JOB') user.programMeters.schoolBoardTrust = Math.min(100, user.programMeters.schoolBoardTrust + 2);
      set({ coachRecommended: [...st.coachRecommended, { role: gone.role, rating: gone.rating, by: gone.name, year: st.currentYear }] });
      get().setCoachingStaff(st.coachingStaff.filter((c) => c.coachId !== offer.coachId));
    }
    if (out.line) news.unshift({ id: `news_offer_${offerId}_${st.currentYear}`, week: 1, outlet: 'TOWN_JOURNAL', headline: out.stayed ? 'An Assistant Turns Down a Job' : 'An Assistant Moves On', content: out.line, impactSentiment: 'NEUTRAL', featuredTeamName: user?.name });
    set({ coachOffers: out.offers, coachPoints: coachPointsNow, newsArticles: news });
    return null;
  },

  // A storyline decision: a choice with its effects, then the arc moves on (news in the next season)
  answerStory: (arcId, choiceId) => {
    const st = get();
    const arc = st.storyArcs.find((a) => a.id === arcId);
    const team = st.districtTeams.find((t) => t.id === st.userTeamId);
    if (!arc || arc.step !== 1 || !team) return 'This story is already settled.';
    const decision = arcDecision(arc, st.coachingStaff.some((c) => c.role === 'STRENGTH_CONDITIONING'));
    const picked = decision.choices.find((c) => c.id === choiceId);
    if (!picked) return 'Pick one of the choices.';
    const cost = -(picked.impact.coachPointsDelta ?? 0);
    if (cost > st.coachPoints) return 'Not enough Coach Points for that.';
    executeDilemmaDecision(team, picked, retiredNumbers(st.almanac));
    if (picked.impact.removePlayerId) get().settleGradeFixes();
    const next = answerArc(arc, choiceId, team, st.currentWeek);
    set({
      districtTeams: [...st.districtTeams],
      coachPoints: Math.max(0, st.coachPoints + (picked.impact.coachPointsDelta ?? 0)),
      storyArcs: st.storyArcs.flatMap((a) => (a.id !== arcId ? [a] : next.arc ? [next.arc] : [])),
      newsArticles: [...next.news, ...st.newsArticles]
    });
    return null;
  },

  // Each week: storylines nobody answered take their safe choice, next season's news runs, new arcs start
  tickStories: (week) => {
    const st = get();
    const team = st.districtTeams.find((t) => t.id === st.userTeamId);
    if (!team) return;
    st.storyArcs.filter((a) => a.step === 1 && (a.year < st.currentYear || week > a.dueWeek)).forEach((a) => get().answerStory(a.id, DEFAULT_CHOICE[a.kind]));
    const now = get();
    const ticked = tickArcs(now.storyArcs, team, now.currentYear, week);
    const started = startArcs(ticked.arcs, team, now.currentYear, week, now.userTeamId);
    if (started.length === 0 && ticked.news.length === 0 && ticked.arcs.length === now.storyArcs.length) return;
    set({ storyArcs: [...ticked.arcs, ...started], newsArticles: [...ticked.news, ...now.newsArticles] });
  },

  runAhead: () => {
    const { weekResults, currentWeek } = get();
    if (weekResults?.week === currentWeek) return weekResults;
    const results = runAheadWeek(get());
    set({ weekResults: results });
    return results;
  },

  startPostseason: () => {
    const { league, leagueTeams, sanctionLevel, userTeamId } = get();
    if (!league) return;
    // A postseason ban removes the user's team from seeding; the next team in the standings qualifies
    const excludeTeamIds = [
      ...(sanctionLevel >= 3 ? [userTeamId] : []),
      ...leagueTeams.filter((t) => t.feederProfile?.bannedSeason === get().currentYear).map((t) => t.id)
    ];
    const bracket = classPlayoffs(league, leagueTeams, get().seasonSchedule, excludeTeamIds);
    set({ currentWeek: LAST_REGULAR_SEASON_WEEK + 1, playoffBracket: bracket });
    setRiseLevel(get, LAST_REGULAR_SEASON_WEEK + 1);
    track('playoffs_start', { made: !!findUserNode(bracket, userTeamId), season: get().currentYear - 2025 });
  },

  // Records the user's live playoff result; Advance Week finishes the round
  advancePlayoffGame: (userScore) => {
    const { playoffBracket, userTeamId } = get();
    if (!playoffBracket || !userScore) return;
    set({ playoffBracket: recordPlayoffResult(playoffBracket, userTeamId, userScore) });
  },

  setSeasonGoals: (goals) => {
    const locked = goals.pledge.tier === 'big' && !bigYearAvailable(goals.year, get().bigYearLockedSeason);
    if (locked) return;
    set({ seasonGoals: goals });
  },

  ensureSeasonGoals: () => {
    const s = get();
    if (s.seasonGoals?.year === s.currentYear) return;
    const prev = s.seasonGoals;
    set({
      seasonGoals: buildGoals(preseasonWorld(s), s.currentYear, DEFAULT_PLEDGE as PledgeTier, DEFAULT_PROGRAM_GOAL as ProgramGoalKind, {
        lastYearWins: lastYearWinsOf(s),
        lastYearGpa: prev?.year === s.currentYear - 1 ? (prev.endGpa ?? null) : null
      })
    });
  },

  markPreseasonStep: (step) => {
    const { preseason, currentYear } = get();
    const done = preseason?.year === currentYear ? preseason.stepsDone : [];
    set({ preseason: { ...(preseason?.year === currentYear ? preseason : {}), year: currentYear, stepsDone: done.includes(step) ? done : [...done, step] } });
  },

  answerMidseason: (choice) => {
    const s = get();
    const goals = s.seasonGoals;
    if (!goals || goals.year !== s.currentYear || goals.midDone) return;
    if (choice === 'stand') set({ seasonGoals: { ...goals, midDone: true, pledge: { ...goals.pledge, halved: true } } });
    else if (choice === 'smaller') set({ seasonGoals: { ...goals, midDone: true, pledge: { ...goals.pledge, wishes: easeBehindWishes(preseasonWorld(s), goals) } } });
    else set({ seasonGoals: { ...goals, midDone: true } });
  },

  nameCaptains: (ids) => {
    const s = get();
    const pre = s.preseason?.year === s.currentYear ? s.preseason : { year: s.currentYear, stepsDone: [] as number[] };
    if (pre.captainsLocked) return;
    const team = s.leagueTeams.find((t) => t.id === s.userTeamId)!;
    const picked = team.roster.filter((p) => ids.includes(p.id) && canBeCaptain(p)).slice(0, CAPTAIN_COUNT);
    if (picked.length === 0) return;
    const voted = new Set(votedCaptains(team).map((p) => p.id));
    const perks: Record<string, string> = {};
    picked.forEach((p) => {
      const perk = perkFor(p, team, voted);
      if (perk) perks[p.id] = perk.kind;
    });
    const decision = captainDecision(team, picked.map((p) => p.id));
    set({ preseason: { ...pre, captains: picked.map((p) => p.id), perks, captainDecision: decision ?? undefined } });
    // A weak pick is a decision like any other: the Hub shows it, and the week can't move on until it is answered
    queueCaptainDilemma(get, set);
  },

  lockCaptains: () => {
    const s = get();
    const team = s.leagueTeams.find((t) => t.id === s.userTeamId)!;
    const pre = s.preseason?.year === s.currentYear ? s.preseason : { year: s.currentYear, stepsDone: [] as number[] };
    if (pre.captainsLocked) return;
    if (pre.captainDecision) return queueCaptainDilemma(get, set); // a decision still waits on the coach
    const ids = pre.captains?.length ? pre.captains : votedCaptains(team).map((p) => p.id);
    set({ preseason: { ...pre, captains: ids } });
    grantCaptainPerks(get, set, ids, pre.perks ?? {});
    set({ preseason: { ...get().preseason!, captainsLocked: true } });
  },

  bookGame: (week, opponentId) => {
    const s = get();
    if (!SLOT_WEEKS.includes(week) || s.currentWeek >= FIRST_NON_DISTRICT_WEEK) return;
    const pre = s.preseason?.year === s.currentYear ? s.preseason : { year: s.currentYear, stepsDone: [] as number[] };
    const world = preseasonWorld(s);
    const previous = pre.swaps?.find((x) => x.week === week);
    const others = (pre.swaps ?? []).filter((x) => x !== previous);
    // Judge the pick against the schedule without the pick it replaces
    if (previous) undoSwap(world, previous);
    const dealtChance = previous?.dealtChance ?? userGoalGames(world).find((g) => g.week === week)?.chance ?? 0.5;
    const candidate = opponentsFor(world, week).will.find((c) => c.team.id === opponentId);
    // The ease limit: all picks together may make the schedule at most 0.5 expected wins easier than dealt
    if (!candidate || !withinEaseLimit(world, others, dealtChance, candidate)) {
      if (previous) redoSwap(world, previous);
      return;
    }
    const record = applySwap(world, week, candidate.team);
    set({ preseason: { ...pre, swaps: [...others, { ...record, dealtChance }] }, seasonSchedule: [...world.seasonSchedule], interstateGames: [...world.interstateGames], nationalLeagues: [...s.nationalLeagues] });
  },

  resetGame: (week) => {
    const s = get();
    const pre = s.preseason;
    const swap = pre?.swaps?.find((x) => x.week === week);
    if (!pre || !swap || s.currentWeek >= FIRST_NON_DISTRICT_WEEK) return;
    const world = preseasonWorld(s);
    undoSwap(world, swap);
    set({ preseason: { ...pre, swaps: (pre.swaps ?? []).filter((x) => x !== swap) }, seasonSchedule: [...world.seasonSchedule], interstateGames: [...world.interstateGames], nationalLeagues: [...s.nationalLeagues] });
  },

  setSponsors: (picks) => {
    const { preseason, currentYear, currentWeek } = get();
    if (currentWeek >= FIRST_NON_DISTRICT_WEEK) return;
    const pre = preseason?.year === currentYear ? preseason : { year: currentYear, stepsDone: [] as number[] };
    set({ preseason: { ...pre, sponsors: [picks[0] ?? null, picks[1] ?? null] } });
  },

  lockSchedule: () => {
    const s = get();
    const world = preseasonWorld(s);
    // The fees are what the coach saw on the games step (worked out before another state's school gets a full roster, whose rating comes from its prestige)
    const fees = feesFor(world);
    // The coach's opponents in the opening weeks play a live game: any other state's school gets a full roster now
    const lights = new Map(s.nationalLeagues.flatMap((l) => l.teams).map((t) => [t.id, t]));
    [...s.seasonSchedule, ...s.interstateGames]
      .filter((g) => SLOT_WEEKS.includes(g.week) && (g.homeTeamId === s.userTeamId || g.awayTeamId === s.userTeamId))
      .forEach((g) => {
        const opp = lights.get(g.homeTeamId === s.userTeamId ? g.awayTeamId : g.homeTeamId);
        if (opp) expandToFullRoster(opp);
      });
    const pre = s.preseason?.year === s.currentYear ? s.preseason : { year: s.currentYear, stepsDone: [] as number[] };
    // Sponsors the coach never picked: the first two on the list, so skipping the step does not cost the money
    set({ preseason: { ...pre, fees, sponsors: pre.sponsors ?? DEFAULT_SPONSORS }, nationalLeagues: [...s.nationalLeagues] });
  },

  finishBanquet: () => {
    const { currentWeek, coachPoints, coachTalents } = get();
    // Once-a-year programs come back after the banquet
    set({ isBanquetActive: false, currentWeek: currentWeek + 1, feederEventsThisWeek: [], programCooldowns: clearYearlyCooldowns(tickCooldowns(get().programCooldowns)), coachPoints: coachPoints + weeklyCpIncome(currentWeek + 1, coachTalents, get().districtTeams.find((t) => t.id === get().userTeamId)?.programMeters.schoolBoardTrust) });
    // The off-season opens: Coach Point coaches still under contract are paid for next season when there's enough; the rest
    // (and every ducat coach: real money is only spent on a tap) wait for the coach
    if (get().currentWeek === FIRST_OFF_SEASON_WEEK) {
      const year = get().currentYear;
      // The coach market runs first: ratings move, schools fill their vacancies and your Coach Point coaches may get offers
      const ensured = ensureCoachWorld(get().coachWorld, get().leagueTeams, get().userTeamId, get().coachingStaff, year);
      // Report cards: one line a season for every coach with a unit, kept on the coach; promises not kept cost goodwill
      const userNow = get().leagueTeams.find((t) => t.id === get().userTeamId);
      const carded = ensured.staff.map((c) => {
        const line = userNow && hasCard(c.role) ? buildCardLine(c.role, year, userNow, get().leagueTeams, lastCard(c.reportCards, c.role)) : null;
        return line ? { ...c, reportCards: addCardLine(c.reportCards, line) } : c;
      });
      ensured.staff = carded;
      settlePromises(ensured.world, carded, year);
      const carousel = runCarousel(ensured.world, get().leagueTeams, get().userTeamId, carded, year);
      get().leagueTeams.forEach((t) => {
        const head = ensured.world.headOf[t.id];
        if (!head || t.id === get().userTeamId || !carousel.headChanged.includes(t.id)) return;
        const c = ensured.world.coaches[head];
        t.staff.headCoachName = `Coach ${c.first} ${c.last}`;
        if (t.feederProfile) t.feederProfile.ethics = initialFeederProfile().ethics; // a new head coach brings his own integrity
      });
      get().tickStories(FIRST_OFF_SEASON_WEEK);
      set({ coachWorld: ensured.world, coachOffers: carousel.offers, coachRecommended: [], coachingStaff: ensured.staff, ...(carousel.news.length > 0 && { newsArticles: [...carousel.news, ...get().newsArticles] }) });
      let cp = get().coachPoints;
      const offered = new Set(carousel.offers.map((o) => o.coachId));
      const staff = get().coachingStaff.map((c) => {
        if (!needsSettling(c, FIRST_OFF_SEASON_WEEK, year) || settleKind(c, year) !== 'PAYMENT') return c;
        if (c.coachId && offered.has(c.coachId)) return c; // an open offer: autopay waits for the answer
        const price = priceOf(c);
        if (price.currency === 'DUCATS' || price.amount > cp) return c;
        cp -= price.amount;
        return settled(c, year);
      });
      set({ coachPoints: cp });
      get().setCoachingStaff(staff);
    }
  },

  // The contract is done and the board will keep him: a new contract at the same school, then next season
  extendContract: (length) => {
    const { career, leagueTeams, userTeamId, currentYear } = get();
    const team = leagueTeams.find((t) => t.id === userTeamId);
    if (!career || !team) return;
    set({ careerHistory: [...get().careerHistory, career], career: newContract(career, team, length, currentYear + 1, true), careerComplete: false, jobOffers: [], compliance: initialCompliance() });
    track('contract_extended', { years: length });
    get().transitionToNextYear();
  },

  // A new job in the same world: the coach takes over another program (its roster, district and pipeline)
  acceptJob: (teamId, length) => {
    const { career, leagueTeams, league, userTeamId, currentYear, nationalLeagues } = get();
    const oldTeam = leagueTeams.find((t) => t.id === userTeamId);
    const team = leagueTeams.find((t) => t.id === teamId);
    if (!career || !oldTeam || !team || !league) return;
    // The old school hires a new coach and recruits like every other program
    track('job_accepted', { years: length });
    oldTeam.staff.headCoachName = `Coach ${randomSurname(oldTeam.nameProfile)}`;
    oldTeam.feederProfile = initialFeederProfile();
    oldTeam.feederProfile.strategy = chooseFeederStrategy(oldTeam);
    const leftProbation = get().userProbationUntil;
    if (onProbation(leftProbation, currentYear + 1)) oldTeam.feederProfile.probationUntil = leftProbation!;
    delete oldTeam.gameDayEdge;
    delete oldTeam.fridayEdge;
    delete oldTeam.pendingFridayEdge;
    delete oldTeam.opponentEdge;
    delete oldTeam.pendingOpponentEdge;
    delete oldTeam.pressNote;
    delete oldTeam.winRun;
    delete oldTeam.riseLevel;
    delete oldTeam.returnerId;
    // The new school: the coach's name, a board that gives him time, and any probation it is already serving
    const probation = team.feederProfile?.probationUntil;
    delete team.feederProfile;
    team.staff.headCoachName = coachTitle(career.coachName);
    team.programMeters.schoolBoardTrust = Math.max(team.programMeters.schoolBoardTrust, NEW_JOB_BOARD_TRUST);
    const ctx = buildRecruitingContext(league, leagueTeams, team.id);
    const article: NewsArticle = {
      id: `news_new_job_${currentYear}`,
      week: 1,
      outlet: 'STATE_SPORTS_CENTRAL',
      headline: `${coachTitle(career.coachName)} Takes Over at ${team.name}`,
      content: `After ${career.length} seasons at ${oldTeam.name}, ${coachTitle(career.coachName)} signs a ${length}-year contract with ${team.name}.`,
      impactSentiment: 'POSITIVE',
      featuredTeamName: team.name
    };
    set({
      userTeamId: team.id,
      // the school he leaves keeps its record book and retired jerseys; the new one starts its own
      almanac: switchSchool(get().almanac, schoolKeyOf(league.state, team.id)),
      districtTeams: userDistrictTeams(league, leagueTeams, team.id),
      scoutingPool: generateFeederPool(team, ctx),
      statewideRecruits: generateStatewideElite(ctx),
      widePool: generateWidePool(ctx, league.state ?? 'Texas', nationalLeagues),
      compliance: initialCompliance(),
      pendingUserBan: false,
      userProbationUntil: probation != null && probation > currentYear ? probation : null,
      onHotSeat: false,
      // A new job: the goals and pre-season start over at the new school
      seasonGoals: null,
      preseason: null,
      careerHistory: [...get().careerHistory, career],
      career: newContract(career, team, length, currentYear + 1, false),
      careerComplete: false,
      jobOffers: [],
      newsArticles: [article, ...get().newsArticles]
    });
    get().transitionToNextYear();
    set({ developmentReport: null }); // the new school's players: last year's gains weren't this coach's
  },

  showDevelopmentReport: (show) => {
    const report = get().developmentReport;
    if (report) set({ developmentReport: { ...report, seen: !show } });
  },

  transitionToNextYear: () => {
    const { districtTeams, leagueTeams, league, userTeamId, currentYear } = get();
    // Every program graduates seniors, moves classes up and progresses; newcomers arrive after feeder signing
    // day (pre season week 2), when the pipeline's prospects pick their schools
    const userTeam = leagueTeams.find((t) => t.id === userTeamId)!;
    // The career's last season is in the books
    const career = get().career;
    if (career && isCareerComplete(career)) {
      runFinalReview(career, userTeam);
      track('career_complete', { seasons: career.length, season: currentYear - 2025 });
      set({
        careerComplete: true,
        misconductThreads: [], // a career that ends drops the warnings still open
        jobOffers: jobOffers(career, leagueTeams, userTeamId),
        contractRenewable: boardReview(userTeam.programMeters.schoolBoardTrust, get().onHotSeat) !== 'FIRED'
      });
      return;
    }
    // The school board's season-end review
    const review = boardReview(userTeam.programMeters.schoolBoardTrust, get().onHotSeat);
    if (review === 'FIRED') {
      set({ firedFrom: userTeam.name, misconductThreads: [] });
      return;
    }
    // Offers nobody answered: skipping changes nothing (the coach stays and the school fills the seat from the pool)
    const worldNow = get().coachWorld;
    if (worldNow) {
      get().coachOffers.filter((o) => !o.answer).forEach((o) => {
        const from = leagueTeams.find((t) => t.id === o.fromTeamId);
        if (from) answerDefault(worldNow, o, from, currentYear);
      });
      set({ coachOffers: [], coachRecommended: [] });
    }
    // Assistants nobody paid for next season leave the staff
    const leaving = get().coachingStaff.filter((c) => (c.paidThroughSeason ?? currentYear) <= currentYear);
    if (leaving.length > 0) get().setCoachingStaff(get().coachingStaff.filter((c) => !leaving.includes(c)));
    const staffNews: NewsArticle[] = leaving.length
      ? [
          {
            id: `news_staff_leave_${currentYear}`,
            week: 1,
            outlet: 'TOWN_JOURNAL',
            headline: `${leaving.length === 1 ? 'An Assistant Leaves' : `${leaving.length} Assistants Leave`} the ${userTeam.name} Staff`,
            content: `${leaving.map((c) => c.name).join(', ')} ${leaving.length === 1 ? 'was' : 'were'} not signed for next season and ${leaving.length === 1 ? 'has' : 'have'} moved on.`,
            impactSentiment: 'NEGATIVE',
            featuredTeamName: userTeam.name
          }
        ]
      : [];
    const boardNews: NewsArticle[] =
      review === 'HOT_SEAT'
        ? [
            {
              id: `news_hot_seat_${currentYear}`,
              week: 1,
              outlet: 'TOWN_JOURNAL',
              headline: `School Board Puts ${userTeam.name} Coach on the Hot Seat`,
              content: `Board members say confidence in the program is low. Another season like this one and the board will make a change.`,
              impactSentiment: 'NEGATIVE',
              featuredTeamName: userTeam.name
            }
          ]
        : [];
    // The preview's "last season": the team as the year ended, before the seniors leave
    const priorSnapshot = snapshotTeam(userTeam, currentYear, get().polls?.teamRanks?.[userTeamId], calculateDistrictStandings(districtTeams).findIndex((r) => r.teamId === userTeamId) + 1, fullRecord(userTeam, get().playoffBracket));
    const seasonRecap: SeasonRecap = {
      year: currentYear,
      ...fullRecord(userTeam, get().playoffBracket), // the whole season, playoffs included
      districtFinish: calculateDistrictStandings(districtTeams).findIndex((r) => r.teamId === userTeamId) + 1,
      graduated: userTeam.roster.filter((p) => p.classYear === 'Senior').length,
      returningStarters: userTeam.roster.filter((p) => p.depthChartTier === 1 && p.classYear !== 'Senior').length
    };
    const staff = staffBonuses(get().coachingStaff);
    // Where the coach's players stood at the last whistle, for the development report
    const ratingsBefore = new Map(userTeam.roster.map((p) => [p.id, p.overallRating]));
    leagueTeams.forEach((team) =>
      team.id === userTeamId
        ? graduateAndProgress(team, offseasonConditioningBonus(get().coachTalents), { byPosition: staff.developmentByPosition, allPlayers: staff.allPlayersDevelopment, young: staff.freshmanDevelopment })
        : graduateAndProgress(team, 0)
    );
    const developmentReport = buildDevelopmentReport(ratingsBefore, userTeam.roster, get().practiceSeason, currentYear);
    // New recruiting cycle: offers carry over, exposure and calls reset, stars re-evaluated after progression
    resetSeasonRecruiting(leagueTeams);
    updateStarRatings(leagueTeams, false);

    // AI programs' prestige drifts back toward their history (the coach's program is his to build or lose)
    leagueTeams.forEach((team) => {
      if (team.id === userTeamId) return;
      team.prestige = Math.max(40, Math.min(99, team.prestige + prestigeReversion(team.prestige, team.historicalPrestige ?? team.prestige)));
    });

    // Year-end investigations: some programs get caught, the rest see their evidence fade
    const investigationNews: NewsArticle[] = [];
    leagueTeams.forEach((team) => {
      const profile = team.feederProfile;
      if (!profile || team.id === userTeamId) return;
      // Coaching changes: a new head coach brings his own integrity (a cleaned-up program can slip again)
      if (!get().coachWorld?.headOf[team.id] && Math.random() < COACHING_CHANGE_CHANCE) {
        profile.ethics = initialFeederProfile().ethics;
        team.staff.headCoachName = `Coach ${randomSurname(team.nameProfile)}`;
      }
      if (profile.violationHeat > 0 && Math.random() < yearEndDetectionChance(profile.violationHeat)) {
        investigationNews.push(punishCaughtProgram(team, currentYear + 1, 1));
      } else {
        profile.violationHeat = Math.round(profile.violationHeat * HEAT_DECAY);
      }
      profile.strategy = onProbation(profile.probationUntil, currentYear + 1) ? 'BUILD_LOCAL' : chooseFeederStrategy(team);
    });
    // The coach's booster evidence fades by a quarter; a playoff ban found after last season's regular season starts now
    const { pendingUserBan, userProbationUntil } = get();
    const compliance = complianceSeasonEnd(get().compliance);

    leagueTeams.forEach((t) => {
      t.record = emptyRecord();
    });

    // The other states start their new season too (programs keep their prestige, nudged by last season)
    const nationalLeagues = buildNationalWorld(leagueRef(league), currentYear + 1, get().nationalLeagues, leagueTeams.map((t) => t.id));
    // Mapped with this season's opener measurement (rosters are between classes now), before the pairing below
    applyLightCalibration(nationalLeagues, get().lightCalibration ?? measureLightCalibration(leagueRef(league), leagueTeams));
    updateStarRatings(nationalLeagues.flatMap((l) => l.teams), false);
    const everyone = nationalTeams(leagueTeams, nationalLeagues);
    const nextSchedule = league ? leagueSchedule(league, leagueTeams, currentYear + 1) : [];
    // Paired on last opener's ratings: this year's freshmen haven't arrived, and the thinned rosters would have drawn
    // weaker opponents (the league then opened every season as a favorite and inflated its national rankings)
    const interstateGames = league
      ? planInterstate(league.state ?? 'Texas', leagueTeams, nextSchedule, nationalLeagues, currentYear + 1, userTeamId, get().lightCalibration?.teamRatings)
      : [];
    const newPolls = generateNationalAndStatePolls(everyone, null, 1, [], get().league?.state ?? 'Texas');
    const newPlayerRankings = generatePlayerRankingsAndLeaderboards(everyone, 1);

    set({
      currentWeek: 1,
      currentYear: currentYear + 1,
      isBanquetActive: false,
      playoffBracket: null,
      sanctionLevel: pendingUserBan ? 3 : 0,
      graduatingSeniors: [],
      seasonAwards: null,
      developmentReport,
      nationalLeagues,
      polls: newPolls,
      playerRankings: newPlayerRankings,
      compliance,
      pendingUserBan: false,
      userProbationUntil,
      feederEventsThisWeek: [],
      coachPoints: get().coachPoints + weeklyCpIncome(1, get().coachTalents, userTeam.programMeters.schoolBoardTrust),
      onHotSeat: review === 'HOT_SEAT',
      seasonRecap,
      preseasonPrior: priorSnapshot,
      newsArticles: [...staffNews, ...boardNews, ...investigationNews, ...get().newsArticles],
      districtTeams: [...districtTeams],
      leagueTeams: [...leagueTeams],
      seasonSchedule: nextSchedule,
      interstateGames
    });
  },

  // Player of the Game: +1 to a key skill and college exposure, and a story in the paper
  awardGameBall: (playerId, summary) => {
    const { districtTeams, userTeamId, currentYear, currentWeek } = get();
    const team = districtTeams.find((t) => t.id === userTeamId);
    const player = team?.roster.find((p) => p.id === playerId);
    if (!team || !player) return;
    const { skill, exposure } = awardGameBall(player, currentYear);
    track('game_ball', { ...playerParams(player), ...moment(get()) });
    const article: NewsArticle = {
      id: `news_gameball_${player.id}_${currentYear}_${currentWeek}`,
      week: currentWeek,
      outlet: 'TOWN_JOURNAL',
      headline: `${player.position} ${player.firstName} ${player.lastName} Earns the Game Ball ${summary.won ? 'in' : 'Despite'} ${summary.won ? 'Win Over' : 'Loss to'} ${summary.opponentName}`,
      content: `${player.position} ${player.firstName} ${player.lastName} was ${team.name}'s Player of the Game (${summary.score}): ${summary.line}. ${attributeLabel(skill)} +1${exposure ? ', and more college exposure' : ''}.`,
      impactSentiment: 'POSITIVE',
      featuredPlayerName: `${player.firstName} ${player.lastName}`,
      featuredTeamName: team.name
    };
    set({ districtTeams: [...districtTeams], newsArticles: [article, ...get().newsArticles] });
  },

  // The post-game press: each tone gets its reaction (sim/pressConference): the next game (for the coach's team or
  // the opponent, once this week's game is in the books), Rating (the boosters), Coach Points (the board), exposure
  answerPress: (question, answer) => {
    const { districtTeams, userTeamId, currentYear, currentWeek, pressLog } = get();
    const team = districtTeams.find((t) => t.id === userTeamId);
    if (!team) return;
    const fx = pressReaction(answer);
    executeDilemmaDecision(team, {
      id: answer?.id ?? 'no_comment',
      label: answer?.text ?? 'No comment',
      description: '',
      tier: 'GOOD',
      impact: { schoolBoardTrustDelta: 0, boosterApprovalDelta: fx.rating * PRESS_BOOSTER_POINTS, lockerRoomDisciplineDelta: 0, complianceScoreDelta: 0, exposurePlayerIds: fx.exposurePlayerId ? [fx.exposurePlayerId] : undefined }
    });
    if (fx.nextGame) team.pendingFridayEdge = (team.pendingFridayEdge ?? 0) + fx.nextGame;
    if (fx.opponentNextGame) team.pendingOpponentEdge = (team.pendingOpponentEdge ?? 0) + fx.opponentNextGame;
    if (answer && (fx.nextGame > 0 || fx.opponentNextGame > 0)) team.pressNote = { quote: answer.text, ours: fx.nextGame, theirs: fx.opponentNextGame, active: false };
    else delete team.pressNote;
    track('press_answer', { question: question.id, answer: answer?.id ?? 'no_comment', tone: answer?.tone ?? 'NO_COMMENT', ...moment(get()) });
    const paper = pressHeadline(question, answer);
    const quote: NewsArticle = {
      id: `news_press_${question.id}_${currentYear}_${currentWeek}`,
      week: currentWeek,
      outlet: question.outlet,
      headline: paper.headline,
      content: answer ? `${paper.body} The coach said: "${answer.text}"` : paper.body,
      impactSentiment: answer ? 'NEUTRAL' : 'NEGATIVE',
      featuredTeamName: team.name
    };
    set({
      districtTeams: [...districtTeams],
      pressLog: [...pressLog, { questionId: question.id, year: currentYear, week: currentWeek, phrasing: question.phrasing, tone: answer?.tone ?? 'NO_COMMENT' }],
      coachPoints: Math.max(0, get().coachPoints + fx.coachPoints),
      newsArticles: [quote, ...get().newsArticles]
    });
  },

  resolveDilemma: (choice) => {
    const { districtTeams, userTeamId, activeDilemma, dilemmaLog, currentWeek, currentYear } = get();
    const userTeam = districtTeams.find((t) => t.id === userTeamId)!;
    // Named before the decision runs: a player who leaves the program is still the one the story is about
    const involved = userTeam.roster.find((p) => p.id === activeDilemma?.involvedPlayerId);
    const before = new Set(userTeam.roster.map((p) => p.id));
    executeDilemmaDecision(userTeam, choice, retiredNumbers(get().almanac));
    // A blessing for a coordinator another school wants: that school remembers it in the off-season
    const blessed = activeDilemma?.involvedCoachId && choice.id === 'opt_bless' ? get().coachWorld?.coaches[activeDilemma.involvedCoachId] : undefined;
    if (blessed) blessed.blessedYear = currentYear;
    // A transfer who joins is a newcomer this season
    userTeam.roster.filter((p) => !before.has(p.id)).forEach((p) => (p.joinedYear = currentYear));

    const record: DilemmaRecord = {
      templateId: activeDilemma?.templateId ?? activeDilemma?.id ?? 'UNKNOWN',
      title: activeDilemma?.title ?? choice.label,
      year: currentYear,
      week: currentWeek,
      tier: choice.tier,
      choiceLabel: choice.label,
      ...(involved && { playerName: `${involved.firstName} ${involved.lastName}` }),
      ...(activeDilemma?.threadStep && { threadStep: activeDilemma.threadStep })
    };
    const severity = TEMPLATES.find((t) => t.id === record.templateId)?.severity;
    const choiceEvent = {
      dilemma: record.templateId,
      tier: choice.tier,
      choice: choice.id,
      ...(activeDilemma?.threadStep && { thread_step: activeDilemma.threadStep }),
      ...(choice.thread && { thread_action: choice.thread.toLowerCase() }),
      ...(choice.impact.coachPointsDelta && { coach_points_delta: choice.impact.coachPointsDelta }),
      ...(choice.impact.coachGamesOut && { games_out: choice.impact.coachGamesOut }),
      ...moment(get())
    };
    // The captain decision: the swap options take the weak pick back (and his perk); the others keep him
    if (record.templateId === CAPTAIN_DILEMMA_TEMPLATE && get().preseason?.captainDecision) {
      const pre = get().preseason!;
      const after = captainsAfter(pre.captains ?? [], pre.captainDecision!, choice.id);
      const perks = { ...(pre.perks ?? {}) };
      if (!after.keepPerk) delete perks[pre.captainDecision!.weakId];
      set({ preseason: { ...pre, captains: after.ids, perks, captainDecision: undefined } });
      grantCaptainPerks(get, set, after.ids, perks);
      set({ preseason: { ...get().preseason!, captainsLocked: true } });
    }
    set({
      activeDilemma: null,
      districtTeams: [...districtTeams],
      dilemmaLog: [...dilemmaLog, record],
      coachPoints: Math.max(0, get().coachPoints + (choice.impact.coachPointsDelta ?? 0)) // a booster's thanks, or tutors paid for
    });
    // A player who leaves the program takes no fix with him: it's refunded
    get().settleGradeFixes();
    // Sitting out games: the coach's own choice, or the end of a warning let ride
    // A weak captain pick that waited for this decision to be answered
    queueCaptainDilemma(get, set);
    if (choice.impact.coachGamesOut) set({ coachBench: { ...get().coachBench, gamesLeft: get().coachBench.gamesLeft + choice.impact.coachGamesOut } });

    const thread = activeDilemma?.threadId ? get().misconductThreads.find((t) => t.id === activeDilemma.threadId) : undefined;
    if (thread) {
      // A warning answered: made right, let ride (the next step comes later), or taken
      const next = afterThreadChoice(thread, choice);
      track('dilemma_choice', { ...choiceEvent, dilemma: thread.templateId, severity: thread.severity });
      set({ misconductThreads: get().misconductThreads.flatMap((t) => (t.id !== thread.id ? [t] : next ? [next] : [])) });
      if (choice.impact.reckoning) get().applyReckoning(choice.impact.reckoning, thread);
      return;
    }
    // A risky or corrupt call can come back (the Billy Martin rule)
    const started = maybeStartThread(record, severity, involved?.id);
    track('dilemma_choice', { ...choiceEvent, ...(severity && { severity }), warning_started: !!started });
    if (started) set({ misconductThreads: [...get().misconductThreads, started] });
  },

  applyReckoning: (reckoning, thread) => {
    const { currentYear, currentWeek, userTeamId, districtTeams } = get();
    const team = districtTeams.find((t) => t.id === userTeamId)!;
    // The career is marked: from the 2nd reckoning on, an invalid playthrough on the Hall of Fame
    const career = get().career;
    if (career && !get().careerComplete) {
      const marked = { ...career, reckonings: [...(career.reckonings ?? []), { year: currentYear, week: currentWeek, title: thread.title, invalidates: reckoningInvalidates(reckoning) }] };
      set({ career: marked });
      if (marked.seasons.length > 0) recordCareer(marked);
    }
    const headline: Record<typeof reckoning, string> = {
      SEASON: `${team.name} Coach Suspended for the Rest of the Season`,
      NEXT_SEASON: `${team.name} Coach Suspended for Next Season`,
      BAN: `State Bans ${team.name} Coach for a Year`,
      FIRED: `${team.name} Fires Its Football Coach`
    };
    const bench = get().coachBench;
    track('misconduct_reckoning', { reckoning, severity: thread.severity, dilemma: thread.templateId, reckonings: get().coachReckonings + 1, ...moment(get()) });
    set({
      coachReckonings: get().coachReckonings + 1,
      newsArticles: [
        {
          id: `news_reckoning_${thread.id}`,
          week: currentWeek,
          outlet: 'TOWN_JOURNAL',
          headline: headline[reckoning],
          content: `The decision follows months of questions about "${thread.title}". ${reckoning === 'FIRED' ? 'An interim coach takes over the program.' : 'A fill-in coach will run the team on game day.'}`,
          impactSentiment: 'NEGATIVE',
          featuredTeamName: team.name
        },
        ...get().newsArticles
      ],
      // The season he sits: this one (the 1st), or the next (the 1st with no games left, or the 2nd)
      ...(reckoning !== 'FIRED' && { coachBench: { ...bench, seasons: [...bench.seasons, reckoning === 'SEASON' ? currentYear : currentYear + 1] } })
    });
    // The 3rd: the career at this school is over (open warnings go with it)
    if (reckoning === 'FIRED') set({ firedFrom: team.name, firedForMisconduct: true, misconductThreads: [] });
  },

  markGradesReviewed: () => {
    const key = reviewKey(get().currentYear, get().currentWeek);
    if (get().gradesReviewed !== key) set({ gradesReviewed: key });
  },

  bookGradeFix: (playerId, fix) => {
    const { districtTeams, userTeamId, currentYear, coachPoints } = get();
    const player = districtTeams.find((t) => t.id === userTeamId)?.roster.find((p) => p.id === playerId);
    if (!player || !canBookFix(player, fix, currentYear)) return;
    const { cost } = GRADE_FIXES[fix];
    const academics = player.academics;
    const fixEvent = (action: 'book' | 'cancel') =>
      track('grade_fix', {
        fix,
        action,
        cost,
        ...playerParams(player),
        gpa_band: gpaBand(academics.gpa),
        eligible: academics.isEligible,
        weeks_to_report_card: weeksToReportCard(get().currentWeek, get().league ? seasonLength(get().league!) : 28),
        ...moment(get())
      });
    if (academics.gradeFix === fix) {
      fixEvent('cancel');
      // Cancelled before the report card: the money comes back (and so does the teacher's help this season)
      delete academics.gradeFix;
      if (fix === 'TEACHER') delete academics.teacherYear;
      const rest = { ...get().bookedGradeFixes };
      delete rest[playerId];
      set({ coachPoints: coachPoints + cost, districtTeams: [...districtTeams], bookedGradeFixes: rest });
      return;
    }
    if (coachPoints < cost) return;
    academics.gradeFix = fix;
    if (fix === 'TEACHER') academics.teacherYear = currentYear;
    fixEvent('book');
    set({ coachPoints: coachPoints - cost, districtTeams: [...districtTeams], bookedGradeFixes: { ...get().bookedGradeFixes, [playerId]: fix } });
  },

  settleGradeFixes: () => {
    const booked = Object.entries(get().bookedGradeFixes);
    if (booked.length === 0) return;
    const roster = new Map(get().leagueTeams.find((t) => t.id === get().userTeamId)?.roster.map((p) => [p.id, p]) ?? []);
    // Still booked: kept. Used at a report card (the player is here, the fix is gone): settled. Gone: refunded
    const kept = booked.filter(([id, fix]) => roster.get(id)?.academics.gradeFix === fix);
    const refund = booked.filter(([id]) => !roster.has(id)).reduce((sum, [, fix]) => sum + GRADE_FIXES[fix].cost, 0);
    if (kept.length === booked.length) return;
    set({ bookedGradeFixes: Object.fromEntries(kept), ...(refund > 0 && { coachPoints: get().coachPoints + refund }) });
  },

  setSecondStringLead: (lead) => set({ secondStringLead: lead }),
  setRecentTalks: (recent) => set({ recentTalks: recent }),
  setPracticeIntensity: (mode) => {
    if (mode !== get().practiceIntensity) track('practice_set', { intensity: mode, ...moment(get()) });
    set({ practiceIntensity: mode });
  },
  markNewsSeen: () => set({ newsSeen: get().newsArticles.length }),
  setActiveGame: (game) => set({ activeGame: game }),

  // Applies a finished live game: the scheduled result and team records (regular season only) and player season stats
  simUserGame: () => {
    const state = get();
    const matchup = getUserMatchup(state);
    if (!matchup || matchup.isPlayed) return false;
    const { currentWeek, currentYear, userTeamId } = state;
    const { home, away, gameId } = matchup;
    const before = snapshotStats([home, away]);
    const context = { ...gameContext(state), coach_out: state.coachBench.gamesLeft > 0, second_string: secondString(state.secondStringLead) };
    const result = simulateMacroMatch(gameId, currentWeek, home, away);
    const userTeam = home.id === userTeamId ? home : away;
    const hurt = hurtOf(userTeam, [...rollGameInjuries(home, currentWeek), ...rollGameInjuries(away, currentWeek)]);
    const userHome = home.id === userTeamId;
    if (matchup.isPlayoff) {
      if (state.playoffBracket) set({ playoffBracket: recordPlayoffResult(state.playoffBracket, userTeamId, { homeScore: result.homeScore, awayScore: result.awayScore }) });
    } else {
      const scheduled = [...state.seasonSchedule, ...state.interstateGames].find((g) => g.gameId === gameId);
      if (!scheduled) return false;
      const sameOrientation = scheduled.homeTeamId === home.id;
      scheduled.homeScore = sameOrientation ? result.homeScore : result.awayScore;
      scheduled.awayScore = sameOrientation ? result.awayScore : result.homeScore;
      applyGameResult(home, away, result.homeScore, result.awayScore, scheduled.isDistrictGame);
    }
    recordRivalryResult(get, set, userHome ? away : home, userHome ? result.homeScore : result.awayScore, userHome ? result.awayScore : result.homeScore);
    set({ leagueTeams: [...get().leagueTeams], districtTeams: [...get().districtTeams], seasonSchedule: [...get().seasonSchedule], interstateGames: [...get().interstateGames] });
    if (get().careerKey) writeSimFinal(get, set, currentWeek, matchup, before, context);
    set({ postGame: { year: currentYear, week: currentWeek, gameId, hurt } });
    // Saved at once: the result and the steps still to do survive a closed browser
    void get().autosave();
    return true;
  },

  rollLiveInjuries: (finalState) => {
    if (finalState.hurt) return finalState;
    const { leagueTeams, currentWeek, userTeamId } = get();
    const everyTeam = nationalTeams(leagueTeams, get().nationalLeagues);
    const teams = [finalState.homeTeam, finalState.awayTeam].map((t) => everyTeam.find((e) => e.id === t.id)).filter((t): t is Team => !!t);
    const rolled = teams.flatMap((t) => rollGameInjuries(t, currentWeek));
    const user = teams.find((t) => t.id === userTeamId);
    set({ leagueTeams: [...get().leagueTeams], districtTeams: [...get().districtTeams] });
    return { ...finalState, hurt: user ? hurtOf(user, rolled) : [] };
  },

  holdPepRally: (choice) => {
    const { currentYear, currentWeek, userTeamId, coachPoints, leagueTeams, districtTeams } = get();
    const team = leagueTeams.find((t) => t.id === userTeamId);
    if (!team) return;
    const rally = choice === 'SKIP' ? undefined : rallyById(choice);
    if (rally && rally.cost > coachPoints) return;
    if (rally) {
      team.rallyEdge = rally.edge;
      if (rally.boosters) team.programMeters.boosterApproval = Math.max(0, Math.min(100, team.programMeters.boosterApproval + rally.boosters));
      if (rally.seniorExposure) {
        team.roster
          .filter((p) => p.classYear === 'Senior' && p.depthChartTier === 1)
          .forEach((p) => (p.recruiting.exposure = (p.recruiting.exposure ?? 0) + rally.seniorExposure));
      }
      track('pep_rally', { id: rally.id, ...moment(get()) });
    }
    set({ pepRally: { year: currentYear, week: currentWeek, choice }, coachPoints: coachPoints - (rally?.cost ?? 0), leagueTeams: [...leagueTeams], districtTeams: [...districtTeams] });
    void get().autosave();
  },

  finishPostGame: () => {
    set({ postGame: null });
    void get().autosave();
  },

  recordUserGame: (finalState) => {
    const { districtTeams, leagueTeams, seasonSchedule, currentWeek, userTeamId, playoffBracket } = get();
    const everyTeam = nationalTeams(leagueTeams, get().nationalLeagues);
    const home = everyTeam.find((t) => t.id === finalState.homeTeam.id);
    const away = everyTeam.find((t) => t.id === finalState.awayTeam.id);

    const scheduled = playoffBracket ? undefined : getTeamGameForWeek(seasonSchedule, currentWeek, userTeamId);
    if (scheduled && scheduled.homeScore === undefined && home && away) {
      const sameOrientation = scheduled.homeTeamId === home.id;
      scheduled.homeScore = sameOrientation ? finalState.homeScore : finalState.awayScore;
      scheduled.awayScore = sameOrientation ? finalState.awayScore : finalState.homeScore;
      applyGameResult(home, away, finalState.homeScore, finalState.awayScore, scheduled.isDistrictGame);
      // A rivalry win counts right away (the Hub's final shows what it was worth)
      const userHome = home.id === userTeamId;
      recordRivalryResult(get, set, userHome ? away : home, userHome ? finalState.homeScore : finalState.awayScore, userHome ? finalState.awayScore : finalState.homeScore);
    }

    [home, away].forEach((team) =>
      team?.roster.forEach((p) => {
        const line = finalState.playerGameStats?.[p.id];
        if (line) addPlayerStats(p.stats, line);
        if (line || p.depthChartTier === 1) p.stats.gamesPlayed += 1;
      })
    );
    // Live games cause injuries too (rolled at the whistle when the recap showed them)
    if (!finalState.hurt) [home, away].forEach((team) => team && rollGameInjuries(team, currentWeek));

    set({ districtTeams: [...districtTeams], leagueTeams: [...leagueTeams], seasonSchedule: [...seasonSchedule] });
    // The week's highlights, from the final's play log (a game finished after a reload still has all of it; a result
    // put back from the lock record has none and keeps what's there)
    if (finalState.eventLog?.length) set({ weekReel: { year: get().currentYear, week: currentWeek, clips: pickHighlights(finalState.eventLog, finalState.clips) } });
  },

  markGameLive: (state, now = false) => {
    const { careerKey, currentYear, currentWeek, userTeamId } = get();
    if (!careerKey) return;
    const game = liveRecord(careerKey, currentYear, currentWeek, userTeamId, state);
    if (get().playedGames[game.key]?.status === 'FINAL') return;
    set({ playedGames: { ...get().playedGames, [game.key]: game } });
    void storeLive(game, state, now);
  },

  markGameFinal: (finalState) => {
    const { careerKey, currentYear, currentWeek, userTeamId } = get();
    const outcome = gameOutcome(userTeamId, { homeId: finalState.homeTeam.id, homeScore: finalState.homeScore, awayScore: finalState.awayScore });
    const pregame = finalState.pregameTalks?.[userTeamId];
    const halftime = finalState.halftimeTalks?.[userTeamId];
    track('game_played', {
      mode: 'live',
      ...outcome,
      playoff: false,
      ...gameContext(get()),
      pregame_family: pregame ? talkFamily(pregame) : 'none',
      halftime_family: halftime ? talkFamily(halftime) : 'none',
      second_string: secondString(finalState.secondStringLead && userTeamId in finalState.secondStringLead ? finalState.secondStringLead[userTeamId] : get().secondStringLead),
      coach_out: false,
      ...liveTally.params(),
      ...moment(get())
    });
    if (!careerKey) return;
    const game = finalRecord(careerKey, currentYear, currentWeek, userTeamId, {
      homeId: finalState.homeTeam.id,
      awayId: finalState.awayTeam.id,
      homeScore: finalState.homeScore,
      awayScore: finalState.awayScore,
      lines: finalState.playerGameStats ?? {}
    });
    set({ playedGames: { ...get().playedGames, [game.key]: game } });
    void storeFinal(game);
    // The box score, with the play log's line score and flags
    const matchup = getUserMatchup(get());
    const box = buildBoxScore({
      year: currentYear,
      week: currentWeek,
      kind: matchup?.isPlayoff ? 'P' : get().seasonSchedule.find((g) => g.gameId === finalState.gameId)?.isDistrictGame ? 'D' : 'N',
      round: matchup?.isPlayoff ? matchup.label : undefined,
      home: finalState.homeTeam,
      away: finalState.awayTeam,
      homeScore: finalState.homeScore,
      awayScore: finalState.awayScore,
      lines: finalState.playerGameStats ?? {},
      events: finalState.eventLog,
      weather: finalState.weather,
      overtime: finalState.overtime?.period
    });
    set({ almanac: { ...get().almanac, games: withBoxScore(get().almanac.games, box) } });
  },

  applyLockedGame: () => {
    const state = get();
    if (!state.careerKey) return;
    const matchup = getUserMatchup(state);
    if (!matchup || matchup.isPlayed) return;
    const opponent = matchup.home.id === state.userTeamId ? matchup.away : matchup.home;
    const played = state.playedGames[lockKey(state.careerKey, state.currentYear, state.currentWeek, opponent.id)];
    if (played?.status !== 'FINAL') return;
    // The final as it was: the same score, box score lines and records (the press and the game ball were done then)
    const flipped = played.homeId !== matchup.home.id;
    const homeScore = flipped ? played.awayScore : played.homeScore;
    const awayScore = flipped ? played.homeScore : played.awayScore;
    get().recordUserGame({
      homeTeam: matchup.home,
      awayTeam: matchup.away,
      homeScore,
      awayScore,
      playerGameStats: played.lines as GameSimulationState['playerGameStats']
    } as GameSimulationState);
    if (matchup.isPlayoff) get().advancePlayoffGame({ homeScore, awayScore });
    const home = matchup.home.id === state.userTeamId;
    set({
      lockNotice: { year: state.currentYear, week: state.currentWeek, opponentName: opponent.name, userScore: home ? homeScore : awayScore, opponentScore: home ? awayScore : homeScore, seen: false }
    });
  },

  dismissLockNotice: () => {
    const notice = get().lockNotice;
    if (notice) set({ lockNotice: { ...notice, seen: true } });
  },

  unlockTalent: (id) => {
    const { coachPoints, coachTalents, districtTeams, userTeamId } = get();
    const blocker = talentBlocker(id, coachTalents, coachPoints);
    if (blocker) return blocker;
    const talent = COACH_TALENTS.find((t) => t.id === id)!;
    // Politician talents pay off immediately
    const meters = districtTeams.find((t) => t.id === userTeamId)?.programMeters;
    if (meters && id === 'BOARD_ROOM_SHIELD') meters.schoolBoardTrust = Math.min(100, meters.schoolBoardTrust + 15);
    if (meters && id === 'BOOSTER_BREAKFASTS') meters.boosterApproval = Math.min(100, meters.boosterApproval + 10);
    set({ coachPoints: coachPoints - talent.cost, coachTalents: [...coachTalents, id], districtTeams: [...districtTeams] });
    track('talent_unlocked', { talent: id, cost: talent.cost, ...moment(get()) });
    return null;
  },

  runFeederEvent: (type, sport) => {
    const { coachPoints, feederEventsThisWeek, scoutingPool, districtTeams, userTeamId, programCooldowns, shortlist } = get();
    const staff = staffBonuses(get().coachingStaff);
    const cost = feederEventCost(FEEDER_EVENTS[type].cost, get().coachTalents, staff.programDiscount);
    if (coachPoints < cost || (programCooldowns[type] ?? 0) > 0 || !feederEventsOpen(get())) return null;
    const userTeam = districtTeams.find((t) => t.id === userTeamId)!;
    const family = type === 'FAMILY_NIGHT' ? staff.familyBoost : 0;
    const result = runFeederEvent(scoutingPool, type, userTeam, recruitingContext(get()), (p) => 1 + (staff.feederInterestByPosition[p.projectedPosition] ?? 0) + family, {
      sport,
      shortlist
    });
    set({
      coachPoints: coachPoints - cost,
      scoutingPool: result.pool,
      feederEventsThisWeek: [...feederEventsThisWeek, type],
      programCooldowns: { ...programCooldowns, [type]: FEEDER_EVENTS[type].every }
    });
    spendCaptainCredit(get, set, 'program', cost);
    const wasOurs = new Set(scoutingPool.filter((p) => commitStatus(p, userTeamId) === 'us').map((p) => p.id));
    track('program_run', {
      program: type,
      cost,
      found: result.discovered.length,
      warmed: result.warmed.length,
      scouted: result.scouted.length,
      ...(sport && { sport }),
      interest_gain: Math.round(result.warmed.reduce((sum, w) => sum + w.after - w.before, 0)),
      committed: result.pool.filter((p) => !wasOurs.has(p.id) && commitStatus(p, userTeamId) === 'us').length,
      ...(result.discovered.length > 0 && { best_found: ratingBand(Math.max(...result.discovered.map((p) => p.trueOverall))) }),
      pool_size: result.pool.length,
      points_left: pointsBand(coachPoints - cost),
      ...moment(get())
    });
    // The results pop-up: the prospects as they are now
    const byId = new Map(result.pool.map((p) => [p.id, p]));
    return {
      type,
      discovered: result.discovered,
      warmed: result.warmed.flatMap((w) => (byId.has(w.id) ? [{ prospect: byId.get(w.id)!, before: w.before, after: w.after }] : [])),
      scouted: result.scouted.flatMap((id) => (byId.has(id) ? [byId.get(id)!] : []))
    };
  },

  collegeRecruitAction: (playerId, action) => {
    const { coachPoints, leagueTeams, userTeamId, currentWeek, currentYear, districtTeams } = get();
    const cost = collegeActionCost(COLLEGE_ACTION_COSTS[action], get().coachTalents);
    if (coachPoints < cost) return { ok: false, message: 'Not enough Coach Points' };
    const userTeam = leagueTeams.find((t) => t.id === userTeamId)!;
    const player = userTeam.roster.find((p) => p.id === playerId);
    if (!player) return { ok: false, message: 'Player not found' };
    const result = performCollegeAction(player, userTeam, action, currentWeek, currentYear, classCounts(leagueTeams));
    if (result.ok) set({ coachPoints: coachPoints - cost, districtTeams: [...districtTeams], leagueTeams: [...leagueTeams] });
    if (result.ok) track('college_recruit', { action, cost, ...playerParams(player), exposure: player.recruiting.exposure ?? 0, ...moment(get()) });
    return result;
  },

  scoutFeederProspect: (prospectId) => {
    const { coachPoints, scoutingPool } = get();
    if (coachPoints < PROSPECT_ACTION_COSTS.SCOUT) return;
    const prospect = scoutingPool.find((p) => p.id === prospectId);
    if (prospect) track('prospect_scout', { cost: PROSPECT_ACTION_COSTS.SCOUT, ...prospectParams(prospect, scoutingPool, get().userTeamId), ...moment(get()) });
    set({
      coachPoints: coachPoints - PROSPECT_ACTION_COSTS.SCOUT,
      scoutingPool: scoutingPool.map((p) => (p.id === prospectId ? scoutProspect(p) : p))
    });
  },

  removeFeederProspect: (prospectId) => {
    const prospect = findProspect(get(), prospectId);
    if (prospect) track('prospect_dropped', { ...prospectParams(prospect, prospect.scope ? get().widePool : get().scoutingPool, get().userTeamId), ...moment(get()) });
    set({
      scoutingPool: get().scoutingPool.filter((p) => p.id !== prospectId),
      widePool: get().widePool.filter((p) => p.id !== prospectId),
      shortlist: get().shortlist.filter((id) => id !== prospectId)
    });
  },

  toggleShortlist: (prospectId) => {
    const { shortlist } = get();
    // The list holds prospects and the coach's own seniors (College recruiting)
    const prospect = findProspect(get(), prospectId);
    const senior = prospect ? undefined : get().leagueTeams.find((t) => t.id === get().userTeamId)?.roster.find((p) => p.id === prospectId);
    track('my_list', {
      list: prospect ? 'prospects' : 'college',
      added: !shortlist.includes(prospectId),
      ...(prospect && { position: prospect.projectedPosition, rating_band: ratingBand(prospect.trueOverall), rank_band: rankBand(prospect, prospect.scope ? get().widePool : get().scoutingPool) }),
      ...(senior && { position: senior.position, rating_band: ratingBand(senior.overallRating) })
    });
    set({ shortlist: shortlist.includes(prospectId) ? shortlist.filter((id) => id !== prospectId) : [...shortlist, prospectId] });
  },

  contactFeederProspect: (prospectId, action, topic) => {
    const { coachPoints, scoutingPool, widePool } = get();
    const prospect = scoutingPool.find((p) => p.id === prospectId) ?? widePool.find((p) => p.id === prospectId);
    const { cost } = CONTACT_ACTIONS[action];
    if (!prospect || coachPoints < cost || prospect.actionsThisWeek?.includes(action)) return null;
    if (onProbation(get().userProbationUntil, get().currentYear) && restrictedOnProbation(prospect)) return null;
    const staff = staffBonuses(get().coachingStaff);
    const bonus = staff.feederInterest + (staff.feederInterestByPosition[prospect.projectedPosition] ?? 0);
    const week = get().currentWeek;
    // A pitch needs the league (your case against his wants); without one the contact is a plain check-in
    const userTeam = get().leagueTeams.find((t) => t.id === get().userTeamId);
    const league = get().league;
    let reaction: PitchReaction | null = null;
    const contact = (p: FeederProspect) => {
      if (p.id !== prospectId) return p;
      if (topic && userTeam && league) {
        const ctx = buildRecruitingContext(league, get().leagueTeams, get().userTeamId);
        const result = pitchContact(p, action, topic, userTeam, ctx, week, bonus);
        reaction = result.reaction;
        return recordContact(result.prospect, week, action);
      }
      return recordContact(contactProspect(p, action, bonus), week, action);
    };
    const before = prospectParams(prospect, prospect.scope ? widePool : scoutingPool, get().userTeamId);
    set({ coachPoints: coachPoints - cost, ...(prospect.scope ? { widePool: widePool.map(contact) } : { scoutingPool: scoutingPool.map(contact) }) });
    spendCaptainCredit(get, set, 'contact', cost);
    track('prospect_contact', { method: action, cost, ...(topic && { pitch_topic: topic }), ...before, ...prospectAfter(findProspect(get(), prospectId), get().userTeamId), ...moment(get()) });
    // A verbal commitment from top talent is news
    const after = findProspect(get(), prospectId);
    if (after && prospect.interestScore < COMMIT_THRESHOLD && currentCommitment(after, get().userTeamId)?.teamId === get().userTeamId) {
      const userName = get().leagueTeams.find((t) => t.id === get().userTeamId)?.name ?? 'your school';
      const story = verbalCommitNews(after, userName, week);
      if (story) set({ newsArticles: [story, ...get().newsArticles] });
    }
    return reaction;
  },

  visitFeederProspect: (prospectId) => {
    const { coachPoints, scoutingPool } = get();
    if (coachPoints < PROSPECT_ACTION_COSTS.VISIT) return;
    const prospect = scoutingPool.find((p) => p.id === prospectId);
    const before = prospect && prospectParams(prospect, scoutingPool, get().userTeamId);
    set({
      coachPoints: coachPoints - PROSPECT_ACTION_COSTS.VISIT,
      scoutingPool: scoutingPool.map((p) => (p.id === prospectId ? visitProspect(p) : p))
    });
    if (before) track('prospect_visit', { cost: PROSPECT_ACTION_COSTS.VISIT, ...before, ...prospectAfter(findProspect(get(), prospectId), get().userTeamId), ...moment(get()) });
  },

  makeBoosterOffer: (prospectId, offer) => {
    const { scoutingPool, widePool, compliance, currentYear } = get();
    const prospect = scoutingPool.find((p) => p.id === prospectId) ?? widePool.find((p) => p.id === prospectId);
    if (!prospect || prospect.source === 'TRYOUT' || prospect.source === 'MULTI_SPORT' || prospect.boosterOffers?.includes(offer) || onProbation(get().userProbationUntil, currentYear)) return;
    const prestige = get().leagueTeams.find((t) => t.id === get().userTeamId)?.prestige ?? 0;
    const paid = boosterCashPaid(compliance, currentYear);
    const terms = offerTerms(offer, prestige, prospect.source === 'STAR_RECRUIT', paid);
    const boost = (p: FeederProspect) => (p.id === prospectId ? boostProspect(p, offer, terms.interest) : p);
    track('booster_offer', { offer, stage: compliance.stage, ...prospectParams(prospect, prospect.scope ? widePool : scoutingPool, get().userTeamId), ...moment(get()) });
    const record = compliance.offers.find((r) => r.prospectId === prospectId);
    const offers = record
      ? compliance.offers.map((r) => (r === record ? { ...r, offers: [...r.offers, offer] } : r))
      : [{ prospectId, name: prospect.name, position: prospect.projectedPosition, offers: [offer], season: currentYear }, ...compliance.offers];
    set({
      ...(prospect.scope ? { widePool: widePool.map(boost) } : { scoutingPool: scoutingPool.map(boost) }),
      ...(terms.cash > 0 && { coachPoints: get().coachPoints + terms.cash }),
      compliance: {
        ...compliance,
        evidence: compliance.evidence + terms.evidence,
        ...(terms.cash > 0 && { boosterCash: { season: currentYear, paid: paid + terms.cash, owed: boosterCashOwed(compliance) + terms.cash } }),
        offers,
        offerSeasons: compliance.offerSeasons.includes(currentYear) ? compliance.offerSeasons : [...compliance.offerSeasons, currentYear]
      }
    });
  },

  holdComplianceTraining: () => {
    const { compliance, coachPoints, currentYear } = get();
    if (coachPoints < COMPLIANCE_TRAINING.cost || compliance.trainingSeason === currentYear) return;
    track('compliance_action', { action: 'training', stage: compliance.stage, ...moment(get()) });
    set({
      coachPoints: coachPoints - COMPLIANCE_TRAINING.cost,
      compliance: { ...compliance, suspicion: Math.max(0, compliance.suspicion - COMPLIANCE_TRAINING.suspicion), trainingSeason: currentYear }
    });
  },

  cleanUpRecords: () => {
    const { compliance, coachPoints, currentYear } = get();
    if (coachPoints < RECORDS_CLEANUP.cost || compliance.cleanupSeason === currentYear) return;
    track('compliance_action', { action: 'records_cleanup', stage: compliance.stage, ...moment(get()) });
    set({
      coachPoints: coachPoints - RECORDS_CLEANUP.cost,
      compliance: { ...compliance, evidence: compliance.evidence * RECORDS_CLEANUP.evidenceKept, cleanupSeason: currentYear }
    });
  },

  // Coming clean: the fine (Coach Points can go below zero), then the stage's penalty, and the slate is wiped
  selfReport: () => {
    const { compliance, currentYear, currentWeek, leagueTeams, userTeamId, scoutingPool, widePool } = get();
    const team = leagueTeams.find((t) => t.id === userTeamId);
    if (!team) return;
    const terms = SELF_REPORT[compliance.stage];
    track('compliance_action', { action: 'self_report', stage: compliance.stage, ...moment(get()) });
    const paid = team.roster.filter((p) => p.improperlyRecruited);
    let ineligible: Player[] = [];
    if (terms.ineligible) ineligible = removeImproperRecruits(team, true);
    else
      paid.forEach((p) => {
        Object.assign(p.condition, { injuryStatus: 'DINGED', injuryWeeksRemaining: terms.gamesOut, injuredInWeek: currentWeek, isSuspended: true });
        p.improperlyRecruited = false; // reported and served: he stays
      });
    const report = (p: FeederProspect) => (activeBoosterOffers(p) ? { ...p, boosterReported: true } : p);
    const probationUntil = terms.probationSeasons > 0 ? probationEnd(currentYear, currentWeek, terms.probationSeasons) : null;
    const names = (terms.ineligible ? ineligible : paid).map((p) => `${p.firstName} ${p.lastName}`);
    const article: NewsArticle = {
      id: `news_self_report_${currentYear}_${currentWeek}`,
      week: currentWeek,
      outlet: 'STATE_SPORTS_CENTRAL',
      headline: `${team.name} Self-Reports Recruiting Violations`,
      content: `${team.name} told the state association its boosters made improper offers to recruits and paid a fine.${
        names.length ? ` ${names.join(', ')} ${terms.ineligible ? (names.length === 1 ? 'is ruled ineligible' : 'are ruled ineligible') : `${names.length === 1 ? 'sits' : 'sit'} ${terms.gamesOut} games`}.` : ''
      }${probationUntil ? ` The program is on recruiting probation through ${probationUntil}.` : ''}`,
      impactSentiment: 'NEGATIVE',
      featuredTeamName: team.name
    };
    spendCaptainCredit(get, set, 'fine', terms.fine);
    set({
      coachPoints: get().coachPoints - terms.fine - boosterCashOwed(compliance), // the boosters' money goes back too
      compliance: { ...clearedCompliance(compliance), hints: [] },
      scoutingPool: scoutingPool.map(report),
      widePool: widePool.map(report),
      ...(probationUntil && { userProbationUntil: Math.max(get().userProbationUntil ?? 0, probationUntil) }),
      districtTeams: [...get().districtTeams],
      leagueTeams: [...leagueTeams],
      newsArticles: [article, ...get().newsArticles]
    });
  },

  deferComplianceDecision: () => {
    track('compliance_action', { action: 'defer', stage: get().compliance.stage, ...moment(get()) });
    set({ compliance: { ...get().compliance, decisionDeferred: true } });
  },

  dismissFinalReview: () => set({ compliance: { ...get().compliance, finalReview: null } }),

  pitchFeederStar: (prospectId) => {
    const { coachPoints, scoutingPool, districtTeams, userTeamId } = get();
    if (coachPoints < PROSPECT_ACTION_COSTS.PITCH_STAR || onProbation(get().userProbationUntil, get().currentYear)) return;
    const prospect = scoutingPool.find((p) => p.id === prospectId);
    const before = prospect && prospectParams(prospect, scoutingPool, userTeamId);
    const userTeam = districtTeams.find((t) => t.id === userTeamId)!;
    set({
      coachPoints: coachPoints - PROSPECT_ACTION_COSTS.PITCH_STAR,
      scoutingPool: scoutingPool.map((p) => (p.id === prospectId ? pitchStarRecruit(p, userTeam) : p))
    });
    if (before) track('prospect_pitch', { cost: PROSPECT_ACTION_COSTS.PITCH_STAR, ...before, ...prospectAfter(findProspect(get(), prospectId), userTeamId), ...moment(get()) });
  },

  updatePlayerTier: (playerId, tier) => {
    const { districtTeams, userTeamId } = get();
    const userTeam = districtTeams.find((t) => t.id === userTeamId);
    if (!userTeam) return;

    const player = userTeam.roster.find((p) => p.id === playerId);
    const from = player?.depthChartTier;
    setDepthTier(userTeam.roster, playerId, tier);
    if (player && from !== tier) track('depth_change', { how: 'string', position: player.position, tier_from: from, tier_to: tier, ...moment(get()) });
    set({ districtTeams: [...districtTeams] });
  },

  changePlayerNumber: (playerId, num) => {
    const { districtTeams, leagueTeams, userTeamId, almanac } = get();
    const userTeam = leagueTeams.find((t) => t.id === userTeamId);
    if (!userTeam) return;
    const change = planNumberChange(userTeam.roster, playerId, num, retiredNumbers(almanac));
    if (!change) return;
    // The history book's card carries the number too
    const players = { ...almanac.players };
    const wear = (id: string, n: number) => {
      const p = userTeam.roster.find((x) => x.id === id);
      if (p) p.num = n;
      if (players[id]) players[id] = { ...players[id], num: n };
    };
    wear(playerId, change.num);
    if (change.mate) wear(change.mate.id, change.mate.num);
    set({ districtTeams: [...districtTeams], leagueTeams: [...leagueTeams], almanac: { ...almanac, players } });
  },

  setReturner: (playerId) => {
    const { districtTeams, leagueTeams, userTeamId } = get();
    const userTeam = leagueTeams.find((t) => t.id === userTeamId);
    if (!userTeam) return;
    if (playerId) userTeam.returnerId = playerId;
    else delete userTeam.returnerId;
    set({ districtTeams: [...districtTeams], leagueTeams: [...leagueTeams] });
  },

  moveDepthChartPlayer: (playerId, direction) => {
    const { districtTeams, leagueTeams, userTeamId } = get();
    const userTeam = leagueTeams.find((t) => t.id === userTeamId);
    if (!userTeam || !nudgeInDepthChart(userTeam.roster, playerId, direction)) return;
    const player = userTeam.roster.find((p) => p.id === playerId);
    if (player) track('depth_change', { how: 'move', position: player.position, direction: direction < 0 ? 'up' : 'down', ...moment(get()) });
    set({ districtTeams: [...districtTeams], leagueTeams: [...leagueTeams] });
  },


  // Feeder signing day: the user's pipeline and the statewide elite pick their schools, every program's
  // incoming class joins (open spots filled with freshmen), and the next cycle's pipeline opens
  runFeederSigningDay: () => {
    const { leagueTeams, districtTeams, userTeamId, scoutingPool, currentYear, currentWeek } = get();
    const userTeam = leagueTeams.find((t) => t.id === userTeamId)!;
    const returning = new Set(userTeam.roster.map((p) => p.id));
    const ctx = recruitingContext(get());
    const feederClass = resolveFeederClass(scoutingPool, userTeam, ctx);
    const elite = ctx ? resolveStatewideElite(get().statewideRecruits, ctx) : { signings: [] as RivalSigning[], headlines: [] as string[] };
    // The State and National lists sign too: the user's wins join the class
    const wide = ctx ? resolveWidePool(get().widePool, ctx) : { joined: [] as Player[], rivalSignings: [] as RivalSigning[], outcomes: [] as FeederOutcome[] };
    feederClass.joined.push(...wide.joined);
    feederClass.outcomes.push(...wide.outcomes);
    const rivalIncoming = new Map<string, Player[]>();
    [...feederClass.rivalSignings, ...wide.rivalSignings, ...elite.signings].forEach(({ teamId, player }) => {
      rivalIncoming.set(teamId, [...(rivalIncoming.get(teamId) ?? []), player]);
    });
    const probationPenalty = (until: number | null | undefined) => (onProbation(until, currentYear) ? PROBATION_FRESHMAN_PENALTY : 0);
    // Every program's walk-on class rides its own talent wave this year
    const userWave = rollClassWave();
    leagueTeams.forEach((team) => {
      if (team.id === userTeamId) addIncomingClass(team, feederClass.joined, userWave - probationPenalty(get().userProbationUntil), false, retiredNumbers(get().almanac));
      else
        addIncomingClass(
          team,
          rivalIncoming.get(team.id) ?? [],
          rollClassWave() + STRATEGY_FRESHMAN_ADJUSTMENT[team.feederProfile?.strategy ?? 'BUILD_LOCAL'] - probationPenalty(team.feederProfile?.probationUntil),
          true
        );
    });
    enforceVarsityRosterLimit(userTeam, feederClass.joined, feederClass.outcomes);
    // Everyone new on the coach's roster (signees and walk-on freshmen) is a newcomer this season
    userTeam.roster.filter((p) => !returning.has(p.id)).forEach((p) => (p.joinedYear = currentYear));
    // The pool is shared across the region: report only on the user's own pipeline (and anyone who chose the user)
    const pipelineIds = new Set([...scoutingPool.filter(inUserPipeline), ...get().widePool.filter((p) => p.coachContacts > 0)].map((p) => p.id));
    const outcomes = feederClass.outcomes.filter((o) => pipelineIds.has(o.prospectId) || o.outcome === 'JOINED' || o.outcome === 'JV_TEAM');
    const count = (outcome: FeederOutcome['outcome']) => outcomes.filter((o) => o.outcome === outcome).length;
    track('signing_day', {
      signees: feederClass.joined.length,
      joined: count('JOINED'),
      jv: count('JV_TEAM'),
      lost_to_rivals: count('OTHER_SCHOOL'),
      not_playing: count('NOT_PLAYING'),
      left_area: count('LEFT_AREA'),
      ...(feederClass.joined.length > 0 && { best_signee: ratingBand(Math.max(...feederClass.joined.map((p) => p.overallRating))) }),
      ...moment(get())
    });
    updateStarRatings(leagueTeams, false);

    const week = currentWeek + 1;
    const eliteNews: NewsArticle[] = elite.headlines.map((headline, i) => ({
      id: `news_elite_${currentYear}_${i}`,
      week,
      outlet: 'PREP_GRIDIRON_TALK',
      headline,
      content: 'One of the most sought-after newcomers in the state has picked a program.',
      impactSentiment: 'NEUTRAL'
    }));
    const joinedCount = outcomes.filter((o) => o.outcome === 'JOINED').length;
    const classArticle: NewsArticle = {
      id: `news_feeder_class_${currentYear}`,
      week,
      outlet: 'TOWN_JOURNAL',
      headline: `Prospect Signing Day: ${userTeam.name} Welcomes ${joinedCount} Newcomers to the Program`,
      content: `${joinedCount} of ${outcomes.length} prospects in your pool chose ${userTeam.name}. ${
        outcomes.filter((o) => o.outcome === 'OTHER_SCHOOL').length
      } enrolled elsewhere and ${outcomes.filter((o) => o.outcome === 'LEFT_AREA').length} moved away.${
        userWave >= NOTABLE_CLASS_WAVE
          ? ' Coaches say the walk-on freshmen are the deepest group in years.'
          : userWave <= -NOTABLE_CLASS_WAVE
            ? ' The walk-on freshman class is thin this year.'
            : ''
      }`,
      impactSentiment: joinedCount >= outcomes.length / 2 ? 'POSITIVE' : 'NEUTRAL',
      featuredTeamName: userTeam.name
    };
    set({
      scoutingPool: generateFeederPool(userTeam, ctx),
      statewideRecruits: ctx ? generateStatewideElite(ctx) : [],
      widePool: ctx ? generateWidePool(ctx, get().league?.state ?? 'Texas', get().nationalLeagues) : [],
      lastFeederResults: outcomes,
      signingCardOpen: outcomes.some((o) => o.outcome === 'JOINED'),
      feederClassYear: currentYear + 1,
      newsArticles: [classArticle, ...eliteNews, ...get().newsArticles],
      districtTeams: [...districtTeams],
      leagueTeams: [...leagueTeams]
    });
  },


};
});
