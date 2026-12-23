// ============================================================================
// HIGH SCHOOL FOOTBALL HEAD COACH (HSFHC) - MASTER DATA CONTRACTS
// ============================================================================

export type Position =
  | 'QB' | 'RB' | 'WR' | 'TE' | 'OT' | 'OG' | 'C'
  | 'DE' | 'DT' | 'LB' | 'CB' | 'S'  | 'K'  | 'P';

export type PlayerClass = 'Freshman' | 'Sophomore' | 'Junior' | 'Senior';
export type DepthChartTier = 1 | 2 | 3;
export type PotentialGrade = 'D' | 'C' | 'B' | 'A' | 'A+';
export type OffensiveScheme = 'TRIPLE_OPTION' | 'AIR_RAID' | 'POWER_I' | 'SPREAD';
export type DefensiveScheme = 'FOUR_THREE' | 'FOUR_FOUR' | 'THREE_THREE_FIVE' | 'DROP_EIGHT';
export type WeatherType = 'CLEAR' | 'HEAVY_RAIN' | 'HIGH_WIND' | 'EXTREME_HEAT' | 'FREEZING_SNOW';
export type MomentumTier = -2 | -1 | 0 | 1 | 2;

/** A locker-room speech's id (sim/talks.ts): before kickoff or at halftime. */
export type HalftimeTalk = string;
export type InjurySeverity = 'HEALTHY' | 'DINGED' | 'MODERATE' | 'SEASON_ENDING';
export type CollegeTier = 'POWER_4' | 'GROUP_OF_5' | 'FCS' | 'DIVISION_2' | 'DIVISION_3' | 'PWO'; // PWO = preferred walk-on at a Division I program

export type PlayConcept =
  | 'INSIDE_RUN'
  | 'OUTSIDE_RUN'
  | 'SHORT_PASS'
  | 'DEEP_PASS'
  | 'PUNT'
  | 'FIELD_GOAL'
  | 'PAT_KICK'
  | 'TWO_POINT_TRY';

/** Per-snap defensive call (user-selected on AI possessions, situational for the AI). */
export type DefensiveCall = 'BASE' | 'RUN_BLITZ' | 'PASS_COVERAGE' | 'BLITZ';

export type LeverageType =
  | 'FOURTH_DOWN'
  | 'RED_ZONE_GOAL_TO_GO'
  | 'TWO_MINUTE_DRILL'
  | 'PAT_DECISION';

export interface PlayerAttributes {
  speed: number;
  strength: number;
  agility: number;
  stamina: number;
  passingAccuracy: number;
  armStrength: number;
  carrying: number;
  vision: number;
  routeRunning: number;
  catching: number;
  runBlocking: number;
  passBlocking: number;
  passRush: number;
  tackling: number;
  coverage: number;
  kickingPower: number;
  kickingAccuracy: number;
  footballIQ: number;
  discipline: number;
  ego: number;
  leadership: number;
  clutch: number;
}

export interface PlayerCondition {
  inGameStamina: number;
  seasonWear: number; // fatigue, 0-100% (sim/training)
  injuryStatus: InjurySeverity;
  injuryWeeksRemaining: number;
  injuredInWeek?: number; // hurt in this week's game: the week's healing skips him
  isSuspended?: boolean; // out for discipline (shown as suspended, heals like a 1-game injury)
  isHot: boolean;
  isCold: boolean;
}

/** The coach's help before a report card: study hall, a tutor, or a talk with the teacher (sim/grades.ts). */
export type GradeFix = 'STUDY_HALL' | 'TUTOR' | 'TEACHER';

export interface PlayerAcademics {
  gpa: number;
  isEligible: boolean;
  consecutiveFailingWeeks: number;
  gpaHistory?: number[]; // the last report cards' GPAs, oldest first (older saves: none yet)
  gradeFix?: GradeFix; // booked for the next report card
  teacherYear?: number; // the season the teacher's help was used (once a season)
}

export interface HurtPlayer {
  name: string;
  position: Position;
  severity: InjurySeverity;
  weeks: number;
}

/** The coach's game this week whose recap, game ball and press are still to do (a simmed game, or one left mid-way) */
export interface PostGamePending {
  year: number;
  week: number;
  gameId: string;
  hurt: HurtPlayer[];
}

export interface PlayerStats {
  gamesPlayed: number;
  passAttempts: number;
  passCompletions: number;
  passYards: number;
  passTDs: number;
  interceptionsThrown: number;
  rushAttempts: number;
  rushYards: number;
  rushTDs: number;
  fumblesLost: number;
  receptions: number;
  receivingYards: number;
  receivingTDs: number;
  tackles: number;
  tacklesForLoss: number;
  sacks: number;
  interceptionsCaught: number;
  fieldGoalsAttempted: number;
  fieldGoalsMade: number;
}

export interface CollegeOffer {
  collegeName: string;
  collegeId?: string;
  tier: CollegeTier;
  offerDateWeek: number;
  offerYear?: number;
}

export interface RecruitingProfile {
  starRating: 0 | 1 | 2 | 3 | 4 | 5;
  offers: CollegeOffer[];
  committedCollege?: string;
  committedCollegeId?: string;
  committedWeek?: number;
  decommitCount?: number;
  isNationalLetterOfIntentSigned: boolean;
  signedTier?: CollegeTier;
  visibility?: number; // 0-100: how much college coaches know about the player
  campBoost?: number; // evaluation bump earned at a summer camp
  exposure?: number; // evaluation bump from game balls and the coach talking him up to the press
  filmSentYear?: number;
  campYear?: number;
  coachCalls?: number; // college calls made by the head coach this season
}

export interface ParentProfile {
  sentiment: number;
  isBoosterDonor: boolean;
  archetype: 'SUPPORTIVE' | 'HELICOPTER' | 'DEMANDING_BOOSTER';
  activeComplaint: string | null;
}

export interface Player {
  id: string;
  firstName: string;
  lastName: string;
  position: Position;
  secondaryPosition?: Position;
  classYear: PlayerClass;
  age: number;
  overallRating: number;
  potential: PotentialGrade;
  joinedYear?: number; // the year he joined the program (signing day or a transfer): "NEW" for that season
  depthChartTier: DepthChartTier;
  depthOrder?: number; // order within the position group (0 = first starter); see sim/depthChart
  improperlyRecruited?: boolean; // joined through an illegal booster offer: ruled ineligible if the program is caught
  attributes: PlayerAttributes;
  condition: PlayerCondition;
  academics: PlayerAcademics;
  stats: PlayerStats; // this season
  careerStats?: PlayerStats; // previous seasons at this school (this season is added when shown)
  recruiting: RecruitingProfile;
  parent: ParentProfile;
  lastMajorInjury?: { year: number; week: number }; // a season-ending injury: the year turn heals everyone, this keeps the story (sim/coachStories)
  gameBalls?: number; // Player of the Game awards, career
  gameBallsThisSeason?: number;
  gameBallYear?: number; // the season gameBallsThisSeason counts
  training?: { progress: number; points: number }; // weekly practice: progress to the next skill point, points earned (sim/training)
  // Cosmetic (sim/playerBio): league players store them, the other states' light players derive them from the id
  num?: number; // jersey number: fixed for his whole career, unique on a roster, never a retired one
  heightIn?: number; // inches; grows with his class year
  weightLb?: number; // pounds; grows with his class year
}

export interface ProgramMeters {
  schoolBoardTrust: number;
  boosterApproval: number;
  lockerRoomDiscipline: number;
  complianceScore: number;
}

export interface CoachingStaff {
  headCoachId: string;
  headCoachName: string;
  reputation: number;
  offensiveCoordinator: { playCalling: number; qbWhispering: number };
  defensiveCoordinator: { schemeDiscipline: number; tacklingTech: number };
  strengthCoach: { name: string; conditioningRating: number };
}

export interface DistrictMatchupRecord {
  opponentTeamId: string;
  won: boolean;
  pointsFor: number;
  pointsAgainst: number;
  pointDifferentialCapped: number;
}

export interface TeamRecord {
  wins: number;
  losses: number;
  districtWins: number;
  districtLosses: number;
  pointsFor: number;
  pointsAgainst: number;
  districtPointDifferential: number;
  headToHeadHistory: Record<string, DistrictMatchupRecord>;
}

export interface Team {
  id: string;
  name: string;
  mascot: string;
  classification: string; // the class it was built in; old saves store '6A' for every team, so screens read teamClassLabel()
  state?: string; // e.g. 'Texas'; ranking engines default to Texas when unset
  className?: string; // the school's class in its state's data ('5A-D1', 'D3'); saves from before classes: set when loaded
  shortName?: string; // from the team data (12 characters at most); the original states' short names live in the state data
  city?: string;
  returnerId?: string; // the coach's return man; absent: the running back returns kickoffs, a cornerback punts
  colorsConfirmed?: boolean; // false: the school's colors are not on file and the neutral slate/white pair stands in
  enrollment?: number; // drives the UIL 6A Division 1 / Division 2 playoff split
  historicalPrestige?: number; // the school's prestige in the data: AI programs' prestige drifts back toward it
  lastSeason?: { year: number; stateChampion: boolean; nationalRank?: number }; // last full season: recruits who want to win notice
  nameProfile?: 'DEFAULT' | 'BORDER'; // regional name mix for generated players
  feederProfile?: FeederProfile;
  districtId: string;
  primaryColor: string;
  secondaryColor: string;
  prestige: number;
  playbookFamiliarity: number;
  schemeOffense: OffensiveScheme;
  schemeDefense: DefensiveScheme;
  programMeters: ProgramMeters;
  staff: CoachingStaff;
  roster: Player[];
  record: TeamRecord;
  lightRating?: number; // a light team (another state's league): its fixed game-day rating; the roster holds only its stat leaders
  gameDayEdge?: number; // the coach's paid staff: team-rating points added on game day (capped at +2)
  fridayEdge?: number; // a dilemma decision's edge (or handicap) for the coach's next game, in team-rating points
  rallyEdge?: number; // the rivalry-week pep rally: this game only, cleared at Advance Week
  pendingFridayEdge?: number; // from the post-game press: becomes the Friday edge once this week's game is in the books
  opponentEdge?: number; // the press fired up the coach's next opponent: their edge in that game, in team-rating points
  pendingOpponentEdge?: number; // from the post-game press: becomes the opponent's edge once this week's game is in the books
  winRun?: number; // the coach's team: straight wins, across seasons (missing in older saves)
  riseLevel?: number; // the coach's team: how much its next opponent rises to the occasion, 0 to 1 (sim/opponentsRise)
  pressNote?: { quote: string; ours: number; theirs: number; active: boolean }; // what the Strategy Room says about it
  injuryResistance?: number; // the coach's paid staff: share of game injuries avoided (0-1)
}

export interface PlayEvent {
  playId: string;
  quarter: 1 | 2 | 3 | 4 | 'OT';
  clockTimeRemainingSeconds: number;
  down: 1 | 2 | 3 | 4; // after the play
  distance: number; // after the play
  yardLine: number; // 1 to 99 relative to offense goal line (after the play)
  snapDown?: 1 | 2 | 3 | 4; // down, distance and spot when the ball was snapped (for the play-by-play)
  snapDistance?: number;
  snapYardLine?: number;
  isTry?: boolean; // the snap was a PAT or two-point try
  snapTeamId?: string; // the team that snapped the ball (possessionTeamId is who has it after the play)
  snapQuarter?: 1 | 2 | 3 | 4 | 'OT'; // the period the ball was snapped in (quarter is stamped after the clock runs)
  homeScoreAfter?: number; // the score after the play (the box score's line score)
  awayScoreAfter?: number;
  possessionTeamId: string;
  playConcept: PlayConcept;
  yardsGained: number;
  passerPlayerId?: string;
  ballCarrierPlayerId?: string;
  receiverPlayerId?: string;
  tacklerPlayerId?: string;
  assistTacklerPlayerId?: string;
  sackerPlayerId?: string;
  intercepterPlayerId?: string;
  kickerPlayerId?: string;
  punterPlayerId?: string;
  isTurnover: boolean;
  // KICKOFF_FUMBLE: the kickoff after the play (a score, a try, or the second-half kickoff) was fumbled, not the snap
  turnoverType?: 'INTERCEPTION' | 'FUMBLE' | 'DOWNS' | 'MUFFED_PUNT' | 'KICKOFF_FUMBLE';
  isScore: boolean;
  scoreType?: 'TOUCHDOWN' | 'FIELD_GOAL' | 'SAFETY' | 'PAT' | 'TWO_POINT';
  textCommentary: string;
  isLeverageMoment: boolean;
  defensiveCall?: DefensiveCall;
  leverageType?: LeverageType;
  penalty?: PenaltyCall; // a flag: the snap is blown dead or called back (sim/penalties)
  substitution?: { teamId: string; in: boolean; lead: number }; // after this play the team's second string goes in (or its starters come back)
  // PLAYTEST: a player hurt on this play (he leaves the game; his backup takes over)
  injury?: { playerId: string; teamId: string; name: string; severity: InjurySeverity; role: 'carrier' | 'receiver' | 'tackler' | 'sacker' | 'intercepter' | 'qb' };
  // PLAYTEST: the seconds a timeout right after this play gives back (the time between the whistle and the next snap;
  // 0 when the clock stopped anyway: an incompletion, a score, a change of possession, the end of a quarter)
  clockRunoff?: number;
  // PLAYTEST: a timeout called right after this play (by the coach, or by a staff: the opponent's, or the coach's own
  // while he sims ahead)
  timeout?: { teamId: string; left: number; saved: number; by: 'coach' | 'staff' };
  // PLAYTEST: the defense's staff called a timeout before this field goal (icing the kicker)
  iceTimeout?: { teamId: string; left: number };
}

export interface PenaltyCall {
  id: string;
  name: string; // "Holding"
  teamId: string; // the team that committed it
  side: 'OFFENSE' | 'DEFENSE';
  timing: 'PRE_SNAP' | 'LIVE';
  playerId?: string;
  player: string; // "OT #Garza"
  yards: number; // walked off (half the distance near the goal)
  firstDown?: boolean; // the defense's foul moved the chains
  play?: string; // a live-ball foul: the play the flag came on ("QB #Rogers complete to WR #Hill for 18 yds.")
}

export interface CompactPlayerLeader {
  playerId: string;
  name: string;
  line: string;
}

export interface CompactBoxScore {
  gameId: string;
  week: number;
  homeTeamId: string;
  awayTeamId: string;
  homeScore: number;
  awayScore: number;
  weather: WeatherType;
  overtimePeriods?: number; // set when the game went to Kansas Plan overtime
  leaders: {
    passing: CompactPlayerLeader;
    rushing: CompactPlayerLeader;
    receiving: CompactPlayerLeader;
    defense: CompactPlayerLeader;
  };
  teamTotals: {
    homeTotalYards: number;
    homePassYards: number;
    homeRushYards: number;
    homeTurnovers: number;
    awayTotalYards: number;
    awayPassYards: number;
    awayRushYards: number;
    awayTurnovers: number;
    homePenalties?: number; // flags and yards (games simulated since penalties were added)
    homePenaltyYards?: number;
    awayPenalties?: number;
    awayPenaltyYards?: number;
  };
}

export interface GameSimulationState {
  gameId: string;
  homeTeam: Team;
  awayTeam: Team;
  homeScore: number;
  awayScore: number;
  weather: WeatherType;
  temperatureFahrenheit: number;
  windSpeedMph: number;
  teamMomentum: MomentumTier;
  currentQuarter: 1 | 2 | 3 | 4 | 'OT';
  clockSecondsRemaining: number;
  possessionTeamId: string;
  down: 1 | 2 | 3 | 4;
  distance: number;
  yardLine: number;
  isMercyRuleActive: boolean;
  isGameOver: boolean;
  eventLog: PlayEvent[];
  /** The coach's players hurt in this game, once the injuries are rolled at the final whistle (absent: not rolled yet) */
  hurt?: HurtPlayer[];
  /** The real play the live field acted out for a snap (playId -> library play id), so a replay shows the same one */
  clips?: Record<string, string>;
  openingPossessionTeamId?: string; // receives the opening kickoff; kicks off the second half
  overtime?: OvertimeState;
  defensiveGamePlan?: Record<string, DefensiveCall>; // teamId -> default call when none is chosen
  offensiveGamePlan?: Record<string, OffensiveScheme>; // teamId -> scheme chosen for this game (defaults to the team's)
  playerGameStats?: Record<string, PlayerStats>; // playerId -> this game's stat line
  gameDayForm?: Record<string, number>; // teamId -> 'Any Given Friday' play-quality offset for this game
  shout?: import('../sim/shouts').ShoutState; // the sideline shouts left and the one running (sim/shouts.ts)
  pregameTalks?: Record<string, HalftimeTalk>; // teamId -> the pre-game speech, for the first half
  halftimeTalks?: Record<string, HalftimeTalk>; // teamId -> the halftime speech, for the second half and overtime
  secondStringLead?: Record<string, number | null>; // teamId -> the lead that sends in the backups (null: never; default 35)
  timeoutsLeft?: Record<string, number>; // PLAYTEST: teamId -> timeouts left this half (3 a half, 1 each overtime)
}

/** Kansas Plan overtime: one possession per team per period from the opponent's 10. */
export interface OvertimeState {
  period: number;
  possessionsCompleted: 0 | 1;
  firstOffenseTeamId: string;
}

/** One game on the season schedule; scores are filled in once it has been played. */
export interface ScheduledGame {
  gameId: string;
  week: number;
  homeTeamId: string;
  awayTeamId: string;
  isDistrictGame: boolean;
  homeScore?: number;
  awayScore?: number;
  forfeitedByTeamId?: string; // state association sanction: result recorded as a 1-0 forfeit loss
}

/** A resolved dilemma; risky/corrupt choices may be exposed by a whistleblower in a later week. */
export interface DilemmaRecord {
  templateId: string;
  title: string;
  year: number;
  week: number;
  tier: DilemmaChoice['tier'];
  exposureWeek?: number; // older saves: when the call came out (now a thread of warnings, MisconductThread)
  choiceLabel?: string; // the call that was made (quoted if it comes out)
  playerName?: string; // the player the dilemma was about
  threadStep?: 1 | 2 | 3; // a Billy Martin warning answered (not a dilemma of its own)
}

/** How bad a dilemma's shady call is: how long it takes to come back, and how it ends if it's never made right. */
export type DilemmaSeverity = 'MINOR' | 'SERIOUS' | 'MAJOR';

/**
 * The Billy Martin rule: a risky or corrupt call can come back in up to three steps (a warning, a second warning,
 * then the end), and every step offers a way to make it right. It follows the choice, not the player.
 */
export interface MisconductThread {
  id: string;
  templateId: string; // the dilemma the call was made in
  title: string;
  choiceLabel?: string;
  playerId?: string;
  playerName?: string;
  severity: DilemmaSeverity;
  year: number; // when the call was made
  week: number;
  step: 1 | 2 | 3; // the next step to show
  weeksLeft: number; // weeks until it does
}

export interface DilemmaChoice {
  id: string;
  label: string;
  description: string;
  tier: 'GOOD' | 'COMPROMISE' | 'RISKY' | 'CORRUPT';
  impact: {
    schoolBoardTrustDelta: number;
    boosterApprovalDelta: number;
    lockerRoomDisciplineDelta: number;
    complianceScoreDelta: number;
    playerAvailabilityOverride?: { playerId: string; isEligible: boolean };
    sidelinePlayer?: { playerId: string; weeks: number; medical?: boolean }; // held out for this many games: a suspension, or a medical hold (injury protocol)
    promoteToStarterPlayerId?: string;
    addTransfer?: { position: Position; overallRating: number; name: string };
    injuryRisk?: { chance: number; weeks: number }; // a random first-string player may get hurt
    removePlayerId?: string; // the player leaves the program (transfers out, quits)
    gpaChanges?: { playerId: string; amount: number }[]; // tutoring / study hall (eligibility re-checked at 2.0)
    coachPointsDelta?: number; // ₡ gained (a booster's thanks) or spent (tutors, travel)
    fridayEdgeDelta?: number; // team-rating points for the next game: scouting, preparation, practice time lost or won
    exposurePlayerIds?: string[]; // college exposure +1 (the coach talks a player up)
    skillBoostPlayerIds?: string[]; // +1 to a key skill for each
    coachGamesOut?: number; // the coach sits this many games (his coordinator coaches; the games are simulated)
    plainLosses?: string[]; // losses shown as written ("Suspended: rest of the season")
    reckoning?: 'SEASON' | 'NEXT_SEASON' | 'BAN' | 'FIRED'; // a reckoning's penalty (sim/billyMartin.ts)
  };
  thread?: 'RESOLVE' | 'IGNORE' | 'ACCEPT'; // a Billy Martin step: make it right, let it ride, or take the outcome
}

export interface NarrativeDilemma {
  id: string;
  templateId?: string; // which scenario template produced it (drives repeat cooldowns)
  weekTriggered: number;
  title: string;
  scenario: string;
  involvedPlayerId?: string;
  involvedCoachId?: string; // the hired coach the scenario is about (a blessing raises his chance of an offer in the off-season)
  choices: DilemmaChoice[];
  threadId?: string; // a Billy Martin step (MisconductThread), not a dilemma of its own
  threadStep?: 1 | 2 | 3;
}

/** Where a prospect comes from (feeder pipeline). */
export type ProspectSource =
  | 'FEEDER_MIDDLE_SCHOOL' // 8th graders playing tackle at the district's middle schools
  | 'SEVEN_ON_SEVEN' // good athletes from 7-on-7 clubs who don't play tackle yet
  | 'MOVE_IN' // families relocating into the district
  | 'STAR_RECRUIT' // elite out-of-area talent; only top programs can try to coax them in
  | 'OUT_OF_DISTRICT' // players zoned to a rival program that you can try to pull away
  | 'TRYOUT' // general students who come out for the team
  | 'MULTI_SPORT'; // an athlete from another sport at the school (the Multi-Sport Tryout): he always signs

/** What a prospect weighs when choosing a program; every prospect weights these differently. */
/** The coach's booster offers to a prospect, smallest to largest (see sim/compliance). */
export type BoosterOffer = 'GIFT' | 'TRIP' | 'PAYOFF';

export type RecruitingFactor = 'PLAYING_TIME' | 'WINNING' | 'HOME' | 'RELATIONSHIP' | 'BOOSTERS' | 'ACADEMICS';

/** The four things a coach can pitch (relationship comes from contact, boosters from offers). */
export type PitchTopic = 'PLAYING_TIME' | 'WINNING' | 'ACADEMICS' | 'HOME';

/** What the coach has learned about a prospect from pitching (hidden wants are found out by reactions). */
export interface ProspectPitchState {
  learned: Partial<Record<PitchTopic, 'TOP' | 'SECOND' | 'NONE'>>;
  weeks: Partial<Record<PitchTopic, number[]>>; // the weeks each topic was pitched (repeats pay less, recovering after about 3 weeks)
  bonus: number; // positive pitch points paid so far this season (capped)
}

/** A rival program recruiting a prospect. */
export interface ProspectSuitor {
  teamId: string;
  teamName: string;
  effort: number; // 0-100 relationship built by that program's coaches
  inducement: boolean; // boosters made an illegal offer
}

/** One line of a prospect's recruiting story (kept short: at most 8 per prospect). k: YOU = your contact, TOUCH = a rival visited, PUSH = a rival made a push. */
export interface BattleEntry {
  w: number; // week
  k: 'YOU' | 'TOUCH' | 'PUSH';
  a?: string; // YOU: the contact used
  o?: 'LOCAL' | 'DISTRICT' | 'STATE'; // rival entries: where the school is from (never which school)
}

/** The recruiting story of a prospect the coach chases (resets with the pool every signing day). */
export interface ProspectBattle {
  lastPushWeek?: number;
  log: BattleEntry[];
}

export interface FeederProspect {
  id: string;
  programBoost?: number; // older saves: rating points programs added (programs no longer raise ratings)
  name: string;
  source: ProspectSource;
  middleSchool: string; // origin: middle school, 7-on-7 club, or hometown
  projectedPosition: Position;
  incomingClass: PlayerClass; // grade they would play next season
  trueOverall: number; // hidden until scouted
  truePotential: PotentialGrade; // hidden until scouted
  trueSpeed: number;
  trueStrength: number;
  revealedPotential: PotentialGrade | 'UNKNOWN';
  scoutedSpeed: number | null;
  scoutedStrength: number | null;
  interestScore: number; // 0-100: how likely they are to come play for the program
  coachContacts: number; // visits / pitches so far (diminishing returns)
  isTransferRisk: boolean; // family may leave the area before next season
  priorities: Record<Exclude<RecruitingFactor, 'ACADEMICS'>, number> & { ACADEMICS?: number }; // weights summing to 1 (older saves have no ACADEMICS: counts as 0)
  pitch?: ProspectPitchState; // Phase 6: what pitching has taught the coach
  suitors: ProspectSuitor[]; // rival programs also recruiting this player
  homeTeamId?: string; // the school the player is zoned to, when it isn't the user's
  userInducement?: boolean; // older saves: the user's boosters made an illegal offer
  boosterOffers?: BoosterOffer[]; // the coach's booster offers to him (each once; sim/compliance)
  boosterReported?: boolean; // the coach self-reported them: he signs clean
  actionsThisWeek?: string[]; // recruiting contacts the user already made this week (each once a week)
  scope?: 'STATE' | 'NATIONAL'; // a wide-pool prospect: elsewhere in the state, or in another state
  homeState?: string; // NATIONAL: the state he lives in
  battle?: ProspectBattle; // Phase 6: the recruiting story (your contacts, rival touches and pushes)
}

export type FeederOutcomeType = 'JOINED' | 'JV_TEAM' | 'NOT_PLAYING' | 'LEFT_AREA' | 'OTHER_SCHOOL';

/** What happened to a prospect when the class was decided at the end of the year. */
export interface FeederOutcome {
  prospectId: string;
  playerId?: string; // set when the prospect joined and became a player
  prospectName: string;
  source: ProspectSource;
  position: Position;
  outcome: FeederOutcomeType;
  overall?: number; // revealed for players who joined
  potential?: PotentialGrade; // as the coach knew it at signing (evaluated prospects only)
  destinationTeamId?: string; // OTHER_SCHOOL: the program they chose, when known
  destinationName?: string;
  beat?: string; // JOINED: the school he chose us over (the runner-up), when a rival was after him
}

/** An AI program's feeder approach and hidden integrity (no prospect lists are kept for AI teams). */
export type FeederStrategy = 'BUILD_LOCAL' | 'CHASE_TRANSFERS' | 'RECRUIT_STARS' | 'STAND_PAT';

export interface FeederProfile {
  strategy: FeederStrategy;
  ethics: number; // 0-100 hidden; low-ethics programs make illegal recruiting offers
  violationHeat: number; // accumulated evidence of recruiting violations; fades slowly
  bannedSeason?: number; // year the program is barred from the playoffs after getting caught
  probationUntil?: number; // last season of recruiting probation after getting caught
}

// ============================================================================
// STATE CHAMPIONSHIP RULES
// ============================================================================

export type StateGoverningBody =
  | 'UIL'      // Texas
  | 'FHSAA'    // Florida
  | 'GHSA'     // Georgia
  | 'CIF'      // California
  | 'OHSAA'    // Ohio
  | 'PIAA'     // Pennsylvania
  | 'MPSSAA'   // Maryland
  | 'LHSAA'    // Louisiana
  | 'AHSAA'    // Alabama
  | 'NJSIAA'   // New Jersey
  | 'NCHSAA'   // North Carolina
  | 'TSSAA';   // Tennessee

// ============================================================================
// TEAM POLLS (NATIONAL TOP 25 & STATE RANKINGS)
// ============================================================================

export type RankMovement = 'UP' | 'DOWN' | 'UNCHANGED' | 'NEW_ENTRY' | 'UNRANKED';

export interface RankedTeamEntry {
  rank: number;
  previousRank: number | null; // null if unranked previously
  movement: RankMovement;
  movementDelta: number; // e.g. +3, -2, 0
  teamId: string;
  teamName: string;
  mascot: string;
  state: string;
  classification: string;
  record: { wins: number; losses: number };
  pollPoints: number; // computer rating: points better than an average team
  strengthOfSchedule: number; // average opponent rating
  firstPlaceVotes: number;
  qualityWinsCount: number;
}

export interface StateAndNationalPolls {
  week: number;
  nationalTop25: RankedTeamEntry[];
  stateRankings: Record<string, RankedTeamEntry[]>; // StateName -> Top 10/25
  bubbleTeams: RankedTeamEntry[]; // "Others Receiving Votes"
  teamRanks?: Record<string, { national: number; state: number }>; // every team in the coach's state, ranked or not (the Hub's season card)
  previousTeamRanks?: Record<string, { national: number; state: number }>; // last week's, for movement
}

// ============================================================================
// PLAYER LEADERBOARDS & PROSPECT RANKINGS
// ============================================================================

export interface RankedPlayerEntry {
  rank: number;
  player: Player;
  teamId: string;
  teamName: string;
  state: string;
  classification: string;
  primaryStatLine: string;
  compositeRecruitScore: number; // 0 to 1000
}

export type StatCategory =
  | 'PASS_YARDS'
  | 'PASS_TDS'
  | 'RUSH_YARDS'
  | 'RUSH_TDS'
  | 'REC_YARDS'
  | 'TACKLES'
  | 'SACKS'
  | 'INTERCEPTIONS';

export interface PositionalProspectGroup {
  position: Position;
  nationalRankings: RankedPlayerEntry[];
  stateRankings: Record<string, RankedPlayerEntry[]>; // StateName -> RankedPlayerEntry[]
}

export interface PlayerRankingsAndStatsState {
  week: number;
  // 1. Stat Leaderboards
  nationalStatLeaders: Record<StatCategory, RankedPlayerEntry[]>;
  stateStatLeaders: Record<string, Record<StatCategory, RankedPlayerEntry[]>>; // StateName -> Category -> Entries

  // 2. Positional Prospect Rankings
  positionalProspects: Record<Position, PositionalProspectGroup>;
  nationalOverallTop100: RankedPlayerEntry[];
}
