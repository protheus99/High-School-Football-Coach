import { GameSimulationState, Player, ScheduledGame, Team, WeatherType } from '../types/game';
import { lineScore } from './lineScore';
import { FOCUS_NAMES, OFFENSE_NAMES, DEFENSE_NAMES, focusFromCall } from './gamePlan';
import { gameLine } from './postGame';
import { NewsArticle } from './newsEngine';
import { TALKS } from './talks';
import { fullName, shortName } from '../utils/playerFormat';

/**
 * The post-game press conference: one question a game, picked from what actually happened (a rivalry, overtime, an
 * upset, a 4th-down call, a big stat line...), with three answers. Every answer has a tone, and each tone always gets
 * the same reaction, in things the coach can see: Players (your team +1 or -1 in the next game), Boosters (Rating) and
 * the Board (Coach Points). A Confident answer fires up the next opponent; crediting a player by name lifts his college
 * exposure.
 *
 * Variety: 56 topics, each asked at most once a season. The biggest story of the night wins (playoffs and rivalries
 * before stat lines, stat lines before the everyday questions); within it, topics asked least in the career are
 * favored. A topic cycles through all of its wordings before any comes back. When no topic fits, there's no press
 * conference that week.
 */

export type PressOutlet = NewsArticle['outlet'];
export const OUTLET_NAMES: Record<PressOutlet, string> = {
  TOWN_JOURNAL: 'Town Journal',
  STUDENT_VOICE: 'The Student Voice',
  STATE_SPORTS_CENTRAL: 'State Sports Central',
  PREP_GRIDIRON_TALK: 'Prep Gridiron Talk'
};
export const OUTLET_STYLE: Record<PressOutlet, { icon: string; color: string }> = {
  TOWN_JOURNAL: { icon: '📰', color: '#0F766E' },
  STUDENT_VOICE: { icon: '🎒', color: '#B91C1C' },
  STATE_SPORTS_CENTRAL: { icon: '📺', color: '#1D4ED8' },
  PREP_GRIDIRON_TALK: { icon: '🎙️', color: '#7C3AED' }
};

// ------------------------------------------------------------------------------------------------ tones and reactions

export type PressTone = 'CREDIT' | 'NUMBERS' | 'CONFIDENT' | 'BLAME' | 'FIERY' | 'EXCUSE' | 'IN_HOUSE';
export type PressWho = 'PLAYERS' | 'BOOSTERS' | 'BOARD';

/** One step of a reaction, in what the coach sees: a game point, a Rating point (4 booster points), Coach Points. */
export const PRESS_GAME_EDGE = 1;
export const PRESS_BOOSTER_POINTS = 4;
export const PRESS_COACH_POINTS = 20;

export interface ToneInfo {
  name: string;
  icon: string;
  color: string;
  tint: string;
  up: PressWho[];
  down: PressWho[];
  opponentFiredUp: boolean;
}

export const PRESS_TONES: Record<PressTone, ToneInfo> = {
  CREDIT: { name: 'Credit the team', icon: '🙌', color: '#15803D', tint: '#F0FDF4', up: ['PLAYERS'], down: [], opponentFiredUp: false },
  NUMBERS: { name: 'By the numbers', icon: '📊', color: '#1D4ED8', tint: '#EFF6FF', up: ['BOARD'], down: [], opponentFiredUp: false },
  CONFIDENT: { name: 'Confident', icon: '🔥', color: '#B45309', tint: '#FFFBEB', up: ['BOOSTERS'], down: [], opponentFiredUp: true },
  BLAME: { name: 'Take the blame', icon: '🫡', color: '#4338CA', tint: '#EEF2FF', up: ['BOARD'], down: ['BOOSTERS'], opponentFiredUp: false },
  FIERY: { name: 'Fiery', icon: '😤', color: '#BE123C', tint: '#FFF1F2', up: ['PLAYERS'], down: ['BOARD'], opponentFiredUp: false },
  EXCUSE: { name: 'Excuse', icon: '🤷', color: '#475569', tint: '#F8FAFC', up: ['BOOSTERS'], down: ['BOARD'], opponentFiredUp: false },
  IN_HOUSE: { name: 'Keep it in-house', icon: '🤐', color: '#7E22CE', tint: '#FAF5FF', up: ['PLAYERS'], down: ['BOOSTERS'], opponentFiredUp: false }
};

export interface PressAnswer {
  id: string;
  tone: PressTone;
  text: string; // the quote, without quote marks
  playerId?: string; // the player it credits by name (college exposure +1)
  playerName?: string; // "G. Chambers"
}

/** What an answer does, in the things the coach sees. `null` is leaving without questions. */
export interface PressReaction {
  nextGame: number; // your team's edge in the next game
  opponentNextGame: number; // the next opponent's
  rating: number; // Rating points (the boosters)
  coachPoints: number; // ₡ (the board)
  exposurePlayerId?: string;
  chips: { kind: 'up' | 'down' | 'next'; text: string }[];
  rows: { icon: string; title: string; detail: string; kind: 'up' | 'down' | 'next'; mark: string }[];
}

const WHO_ICON: Record<PressWho, string> = { PLAYERS: '🏈', BOOSTERS: '💰', BOARD: '🏫' };
const WHY: Record<string, string> = {
  'PLAYERS:up:CREDIT': 'Their coach had their back.',
  'PLAYERS:up:FIERY': 'They heard you. They want to prove it.',
  'PLAYERS:up:IN_HOUSE': "What's said in the locker room stays there.",
  'BOARD:up:NUMBERS': 'A coach with a plan.',
  'BOARD:up:BLAME': 'A coach who owns it.',
  'BOARD:down:FIERY': "They don't like a coach calling out kids in the paper.",
  'BOARD:down:EXCUSE': 'They want results, not excuses.',
  'BOARD:down:SKIP': 'A coach should face the press.',
  'BOOSTERS:up:CONFIDENT': 'They love a confident coach.',
  'BOOSTERS:up:EXCUSE': "They agree: it wasn't the team's fault.",
  'BOOSTERS:down:BLAME': "They don't want to hear about mistakes.",
  'BOOSTERS:down:IN_HOUSE': "They want to know what's going on."
};

export function pressReaction(answer: PressAnswer | null): PressReaction {
  const tone = answer ? PRESS_TONES[answer.tone] : null;
  const up = tone?.up ?? [];
  const down = tone ? tone.down : (['BOARD'] as PressWho[]);
  const sign = (who: PressWho) => (up.includes(who) ? 1 : down.includes(who) ? -1 : 0);
  const r: PressReaction = {
    nextGame: sign('PLAYERS') * PRESS_GAME_EDGE,
    opponentNextGame: tone?.opponentFiredUp ? PRESS_GAME_EDGE : 0,
    rating: sign('BOOSTERS'),
    coachPoints: sign('BOARD') * PRESS_COACH_POINTS,
    exposurePlayerId: answer?.playerId,
    chips: [],
    rows: []
  };
  const key = answer?.tone ?? 'SKIP';
  const effect = (who: PressWho, s: number) => (who === 'PLAYERS' ? `next game ${s > 0 ? '+' : '−'}1` : who === 'BOOSTERS' ? `Rating ${s > 0 ? '+' : '−'}1` : `${s > 0 ? '+' : '−'}₡${PRESS_COACH_POINTS}`);
  const label = { PLAYERS: 'Players', BOOSTERS: 'Boosters', BOARD: 'Board' } as const;
  for (const who of ['PLAYERS', 'BOOSTERS', 'BOARD'] as PressWho[]) {
    const s = sign(who);
    if (!s) continue;
    const dir = s > 0 ? 'up' : 'down';
    r.chips.push({ kind: dir, text: `${label[who]} ${s > 0 ? '▲' : '▼'} ${effect(who, s)}` });
    const title = who === 'PLAYERS' ? (s > 0 ? 'Your players liked it' : "Your players didn't like it") : `The ${label[who].toLowerCase()} ${s > 0 ? 'liked it' : "didn't like it"}`;
    r.rows.push({ icon: WHO_ICON[who], title, detail: WHY[`${who}:${dir}:${key}`] ?? '', kind: dir, mark: effect(who, s) });
  }
  if (answer?.playerId) {
    r.chips.push({ kind: 'up', text: `${answer.playerName} college exposure +1` });
    r.rows.push({ icon: '🎓', title: answer.playerName ?? 'Your player', detail: 'College coaches read that.', kind: 'up', mark: 'Exposure +1' });
  }
  if (r.opponentNextGame) {
    r.chips.push({ kind: 'next', text: 'Next opponent fired up +1' });
    r.rows.push({ icon: '📰', title: 'Your next opponent', detail: "They'll pin your quote on the wall.", kind: 'next', mark: '+1 them' });
  }
  return r;
}

/** Tomorrow's paper: the headline and the first lines of the story. */
export function pressHeadline(question: PressQuestion, answer: PressAnswer | null): { headline: string; body: string } {
  const { team, opponent, won, score } = question.story;
  const result = `${team} ${won ? 'beat' : 'fell to'} ${opponent} ${score}.`;
  if (!answer) return { headline: `${team} coach skips the press after ${won ? 'the win' : 'the loss'}`, body: `${result} Asked "${question.question}", the coach left without taking questions.` };
  const first = answer.text.split(/(?<=[.!?])\s/)[0].replace(/[.]$/, '');
  return { headline: `${team} coach: “${first}”`, body: `${result} Asked "${question.question}"` };
}

// ------------------------------------------------------------------------------------------------ what the press knows

/** What the press knows about the game that just ended. */
export interface PressContext {
  teamName: string;
  opponentName: string;
  won: boolean;
  ours: number;
  theirs: number;
  margin: number;
  score: string; // "35-34", the coach's team first
  week: number;
  playoff: boolean;
  record: { wins: number; losses: number }; // the regular season, this game included
  gamesPlayed: number; // regular-season games, this game included
  regularSeasonGames: number; // on the coach's schedule
  // Big nights
  rivalry?: { name: string; trophy: boolean };
  homecoming: boolean;
  seniorNight: boolean;
  opener: boolean;
  firstSeasonHere: boolean;
  // Playoffs
  playoffRound?: string; // "Regional Final"
  nextRound?: string;
  titleGame: boolean;
  districtTitle: boolean; // clinched the district with this game
  playoffSpot: boolean; // clinched a playoff spot with this game
  // How it went
  overtime: boolean;
  late?: { scoredBy: 'US' | 'THEM'; time: string; player?: Player; fieldGoal: boolean };
  halftimeSwing?: { kind: 'COMEBACK' | 'COLLAPSE'; halftime: string };
  blewTenPointLead: boolean;
  changedPlanAtHalftime: boolean;
  // Rankings and streaks
  ourRank: number | null;
  theirRank: number | null;
  favored: number; // -1 to 1: how much the coach's team was favored before kickoff
  winStreak: number;
  lossStreak: number;
  // Game details
  fourthDown?: { converted: boolean; spot: string };
  turnoversLost: number;
  takeaways: number;
  ballHawk?: Player; // the coach's best defender at taking the ball away
  ballHawkPicks: number;
  penalties: number;
  weather: WeatherType;
  carries: number;
  longTd?: { player: Player; yards: number };
  bigLine?: { player: Player; line: string };
  defStar?: { player: Player; line: string };
  kick?: { made: boolean; kicker: Player };
  injury?: { player: Player; when: string }; // "in the 3rd quarter"
  backupQb?: { backup: Player; starter: Player };
  startersOut: number;
  // The coach's choices
  offensePlan?: { name: string; usual: string; theirDefense: string };
  defensePlan?: string; // "Stop Run"
  fierySpeech: boolean;
  // Players
  gameBall?: Player;
  gameBallLine?: string;
  prospect?: Player;
  commitment?: { player: Player; college: string };
  youngStarters: Player[];
  freshmanStar?: { player: Player; line: string };
  senior?: { player: Player; line: string };
  // Everyday
  next?: { name: string; record: string; offense: string };
  district?: { record: string; behind: boolean; gameNumber: number };
  toughSchedule: boolean;
}

export interface PressQuestion {
  id: string; // the topic
  phrasing: number; // which wording
  outlet: PressOutlet;
  question: string;
  scene: string; // "After the 35-14 win over South Forsyth"
  story: { team: string; opponent: string; won: boolean; score: string };
  answers: PressAnswer[];
}

export interface PressRecord {
  questionId: string;
  year: number;
  week: number;
  phrasing?: number;
  tone?: string; // the answer's PressTone, or NO_COMMENT
}

// ------------------------------------------------------------------------------------------------ the question bank

const TJ = 'TOWN_JOURNAL' as const;
const SV = 'STUDENT_VOICE' as const;
const SSC = 'STATE_SPORTS_CENTRAL' as const;
const PGT = 'PREP_GRIDIRON_TALK' as const;
type Wording = [PressOutlet, string] | false | undefined | null;
type Maybe<T> = T | false | undefined | null;
export type PressGroup = 'BIG_NIGHTS' | 'PLAYOFFS' | 'GAME' | 'STREAKS' | 'DETAILS' | 'CHOICES' | 'PLAYERS' | 'EVERYDAY';

export interface PressTopic {
  id: string;
  group: PressGroup;
  tier: 1 | 2 | 3 | 4; // the biggest story wins: 4 before 3 before 2 before 1
  when: (c: PressContext) => boolean;
  ask: (c: PressContext) => Wording[];
  answers: (c: PressContext) => Maybe<PressAnswer>[];
}

const say = (id: string, tone: PressTone, text: string, player?: Player): PressAnswer =>
  player ? { id, tone, text, playerId: player.id, playerName: shortName(player) } : { id, tone, text };
const n = (p: Player) => fullName(p);
const ranked = (r: number | null) => r !== null;
const resultWord = (c: PressContext) => (c.won ? 'win' : 'loss');
const badWeather = (w: WeatherType) => w === 'HEAVY_RAIN' || w === 'FREEZING_SNOW';
const WEATHER_WORDS: Record<WeatherType, string> = { CLEAR: 'clear', HEAVY_RAIN: 'pouring rain', HIGH_WIND: 'blowing hard', EXTREME_HEAT: 'brutally hot', FREEZING_SNOW: 'snowing' };

export const PRESS_TOPICS: PressTopic[] = [
  // ---------------------------------------------------------------- Big nights
  {
    id: 'RIVALRY_WIN', group: 'BIG_NIGHTS', tier: 4,
    when: (c) => !!c.rivalry && c.won,
    ask: (c) => [
      c.rivalry!.trophy ? [TJ, `The ${c.rivalry!.name} stays home for a year. What does that mean to this town?`] : [TJ, `You won the ${c.rivalry!.name}. What does that mean to this town?`],
      [SSC, `${c.score} in the ${c.rivalry!.name}. Where does this one rank for you?`],
      [SV, 'The student section stormed the field. Did you hear them?']
    ],
    answers: () => [
      say('credit', 'CREDIT', 'This one belongs to the kids and everybody in those stands.'),
      say('confident', 'CONFIDENT', "Get used to it. We're not giving this one back."),
      say('numbers', 'NUMBERS', "We won the turnover battle and the line of scrimmage. That's the whole story.")
    ]
  },
  {
    id: 'RIVALRY_LOSS', group: 'BIG_NIGHTS', tier: 4,
    when: (c) => !!c.rivalry && !c.won,
    ask: (c) => [
      [TJ, `Losing the ${c.rivalry!.name} stings. What do you say to the town?`],
      [SSC, `${c.opponentName} takes the ${c.rivalry!.name}, ${c.score}. What went wrong?`],
      [PGT, "That's a long year of hearing about it. How do you handle that?"]
    ],
    answers: (c) => [
      say('blame', 'BLAME', "That's on me. I didn't have them ready for this one."),
      say('fiery', 'FIERY', "Remember how this feels. We'll see them next year."),
      c.startersOut >= 2 ? say('excuse', 'EXCUSE', `We played this one without ${c.startersOut} starters.`) : say('in_house', 'IN_HOUSE', 'What I tell the team stays in that locker room.')
    ]
  },
  {
    id: 'HOMECOMING', group: 'BIG_NIGHTS', tier: 3,
    when: (c) => c.homecoming,
    ask: (c) => [
      [TJ, `A homecoming ${resultWord(c)} in front of the alumni. What did tonight mean?`],
      [SV, 'Homecoming week was packed. Hard to keep the players focused?'],
      [PGT, 'The whole town came out. Did the moment get to anybody?']
    ],
    answers: (c) => [
      say('credit', 'CREDIT', 'Our alumni built this program. Tonight was for them.'),
      say('numbers', 'NUMBERS', "We treated it like any other Friday. That's how we prepare."),
      c.won ? say('confident', 'CONFIDENT', "We put on a show. That's what homecoming should be.") : say('fiery', 'FIERY', 'Too much dance, not enough football this week. That changes Monday.')
    ]
  },
  {
    id: 'SENIOR_NIGHT', group: 'BIG_NIGHTS', tier: 3,
    when: (c) => c.seniorNight,
    ask: (c) => [
      [TJ, "Senior night. What's one memory of this class you'll keep?"],
      [SV, 'Some seniors played their last home game tonight. What did you tell them?'],
      c.senior && [SSC, `${n(c.senior.player)} had ${c.senior.line} on senior night. A fitting send-off?`]
    ],
    answers: (c) => [
      c.senior ? say('credit', 'CREDIT', `${n(c.senior.player)} has given everything to this program.`, c.senior.player) : say('credit', 'CREDIT', 'This senior class has given everything to this program.'),
      say('numbers', 'NUMBERS', "They showed up every day for four years. That's the standard."),
      say('fiery', 'FIERY', "Nobody's done yet. We have more football to play.")
    ]
  },
  {
    id: 'OPENER', group: 'BIG_NIGHTS', tier: 3,
    when: (c) => c.opener && !c.firstSeasonHere,
    ask: (c) => [
      [TJ, 'First game of the year. What did you learn about this team?'],
      [SSC, `${c.score} in the opener. Is that who you are?`],
      [PGT, 'Opening night jitters, or a sign of things to come?']
    ],
    answers: (c) => [
      say('numbers', 'NUMBERS', "One game is one game. We'll know a lot more in October."),
      say('confident', 'CONFIDENT', 'This is just the start. Buckle up.'),
      c.won ? say('credit', 'CREDIT', 'The kids did the work all summer. It showed.') : say('blame', 'BLAME', "We weren't ready, and that starts with me.")
    ]
  },
  {
    id: 'FIRST_GAME_HERE', group: 'BIG_NIGHTS', tier: 4,
    when: (c) => c.opener && c.firstSeasonHere,
    ask: (c) => [
      [TJ, `Your first game as head coach at ${c.teamName}. How did it feel?`],
      [SV, 'The students want to know: is this the start of something?'],
      [SSC, `New coach, ${c.score} ${resultWord(c)}. Early verdict?`]
    ],
    answers: () => [
      say('credit', 'CREDIT', 'This place has a great tradition. I just want to add to it.'),
      say('confident', 'CONFIDENT', "We're building something here. Tonight was the first brick."),
      say('numbers', 'NUMBERS', 'Ask me after ten games. One game tells you very little.')
    ]
  },

  // ---------------------------------------------------------------- Playoffs
  {
    id: 'PLAYOFF_WIN', group: 'PLAYOFFS', tier: 4,
    when: (c) => c.playoff && c.won && !c.titleGame,
    ask: (c) => [
      [SSC, `On to the ${c.nextRound || 'next round'}. What makes this team dangerous now?`],
      [TJ, 'The town is buzzing. How do you keep the players grounded?'],
      [PGT, 'Survive and advance. Is this team peaking at the right time?']
    ],
    answers: () => [
      say('credit', 'CREDIT', "These kids just don't want the season to end."),
      say('confident', 'CONFIDENT', 'Nobody wants to see us in these playoffs.'),
      say('numbers', 'NUMBERS', "We play our best football in November. That's by design.")
    ]
  },
  {
    id: 'PLAYOFF_EXIT', group: 'PLAYOFFS', tier: 4,
    when: (c) => c.playoff && !c.won && !c.titleGame,
    ask: (c) => [
      [TJ, `The season ends in the ${c.playoffRound || 'playoffs'}. What do you tell the seniors?`],
      [SSC, `Out in the ${c.playoffRound || 'playoffs'}, ${c.score}. What's next for this program?`],
      [SV, 'What will the players remember about this run?']
    ],
    answers: () => [
      say('credit', 'CREDIT', "These seniors changed this program. I'll miss them."),
      say('blame', 'BLAME', "We came up short, and I'll own that this off-season."),
      say('fiery', 'FIERY', 'Every guy coming back is going to remember this feeling.')
    ]
  },
  {
    id: 'STATE_TITLE', group: 'PLAYOFFS', tier: 4,
    when: (c) => c.playoff && c.won && c.titleGame,
    ask: (c) => [
      [TJ, 'State champions. What does this mean for the town?'],
      [SSC, `${c.teamName} wins the state title, ${c.score}. Where does this team rank all-time?`],
      [SV, 'You just got the water cooler dumped on you. How cold was it?']
    ],
    answers: () => [
      say('credit', 'CREDIT', 'This is for every kid who ever wore this jersey.'),
      say('confident', 'CONFIDENT', "We're not done. We want to be back here next year."),
      say('numbers', 'NUMBERS', 'We got better every week. Tonight was the payoff.')
    ]
  },
  {
    id: 'STATE_FINAL_LOSS', group: 'PLAYOFFS', tier: 4,
    when: (c) => c.playoff && !c.won && c.titleGame,
    ask: (c) => [
      [TJ, 'One game short of a title. How do you sum up the season?'],
      [SSC, `Runner-up, ${c.score}. What separates you from ${c.opponentName}?`],
      [PGT, 'So close. Does this hurt more than an early exit?']
    ],
    answers: () => [
      say('credit', 'CREDIT', "I'm proud of every one of them. What a run."),
      say('blame', 'BLAME', "They were ready for this stage. I didn't get us over the top."),
      say('fiery', 'FIERY', "We'll use this. Every day of the off-season.")
    ]
  },
  {
    id: 'DISTRICT_CHAMPS', group: 'PLAYOFFS', tier: 3,
    when: (c) => c.districtTitle,
    ask: (c) => [
      [TJ, 'District champions. What does a banner mean to this group?'],
      [SSC, `${c.teamName} clinches the district. Can you make a deep run?`],
      [PGT, 'Is the district title the goal, or just the start?']
    ],
    answers: () => [
      say('credit', 'CREDIT', 'The kids earned that banner.'),
      say('confident', 'CONFIDENT', "That's one banner. We want two this year."),
      say('numbers', 'NUMBERS', "It gets us a better playoff seed. That's what matters.")
    ]
  },
  {
    id: 'PLAYOFF_SPOT', group: 'PLAYOFFS', tier: 3,
    when: (c) => c.playoffSpot && !c.districtTitle,
    ask: (c) => [
      [TJ, "You're in the playoffs. What does that mean to this group?"],
      c.regularSeasonGames > c.gamesPlayed && [SSC, `Playoff spot locked up with ${c.regularSeasonGames - c.gamesPlayed} to play. What now?`],
      [SV, 'The students are already planning road trips. Should they?']
    ],
    answers: () => [
      say('credit', 'CREDIT', 'These kids worked for this since January.'),
      say('confident', 'CONFIDENT', "Getting in isn't the goal. Winning it is."),
      say('numbers', 'NUMBERS', 'Now we can focus on seeding. Every win still counts.')
    ]
  },

  // ---------------------------------------------------------------- How the game went
  {
    id: 'OVERTIME', group: 'GAME', tier: 4,
    when: (c) => c.overtime,
    ask: (c) => [
      [SSC, `Overtime, ${c.score}. What was the call on the last possession?`],
      [TJ, 'What were you thinking going into overtime?'],
      [PGT, c.won ? 'Heart-attack football. Can you keep winning games like this?' : 'Heart-attack football. How do you get over one like this?']
    ],
    answers: (c) => [
      say('credit', 'CREDIT', 'The kids never blinked.'),
      say('numbers', 'NUMBERS', "We'd practiced that overtime situation all week."),
      c.won ? say('confident', 'CONFIDENT', 'We want the ball in those moments.') : say('fiery', 'FIERY', 'Overtime losses stay with you. Good. Use it.')
    ]
  },
  {
    id: 'LATE_WINNER', group: 'GAME', tier: 3,
    when: (c) => c.won && c.late?.scoredBy === 'US' && !c.late.fieldGoal,
    ask: (c) => [
      [TJ, `The winning score with ${c.late!.time} left. Walk us through that drive.`],
      c.late!.player && [SSC, `${n(c.late!.player)} finished the game-winning drive. Was he your first option?`],
      [SV, 'Did you think you had enough time?']
    ],
    answers: (c) => [
      c.late!.player ? say('credit', 'CREDIT', `${n(c.late!.player)} wanted the ball, and he made the play.`, c.late!.player) : say('credit', 'CREDIT', 'Our kids wanted the ball, and they made the play.'),
      say('numbers', 'NUMBERS', "We've run that two-minute drill every Thursday since August."),
      say('confident', 'CONFIDENT', 'Give us the ball with two minutes left any time.')
    ]
  },
  {
    id: 'LATE_LOSS', group: 'GAME', tier: 3,
    when: (c) => !c.won && !c.overtime && c.late?.scoredBy === 'THEM',
    ask: (c) => [
      [TJ, `They scored with ${c.late!.time} left. What happened on that last drive?`],
      [SSC, `${c.opponentName} won it late. Too soft at the end?`],
      [PGT, 'Prevent defense, or just a great drive by them?']
    ],
    answers: () => [
      say('blame', 'BLAME', "I played it too safe on that drive. That's on me."),
      say('fiery', 'FIERY', 'We had them, and we let them off the hook.'),
      say('numbers', 'NUMBERS', 'They made two great plays. Sometimes you tip your cap.')
    ]
  },
  {
    id: 'COMEBACK', group: 'GAME', tier: 3,
    when: (c) => c.halftimeSwing?.kind === 'COMEBACK',
    ask: (c) => [
      [TJ, 'What did you tell the team at halftime?'],
      [SSC, `It was ${c.halftimeSwing!.halftime} at the half. What changed?`],
      [SV, 'What turned this game around after halftime?']
    ],
    answers: (c) => [
      say('in_house', 'IN_HOUSE', 'That stays in the locker room.'),
      say('numbers', 'NUMBERS', c.changedPlanAtHalftime ? 'We changed the game plan at halftime, and it showed.' : 'We stuck to our plan, and it worked.'),
      say('credit', 'CREDIT', "Nobody panicked. That's on our seniors.")
    ]
  },
  {
    id: 'COLLAPSE', group: 'GAME', tier: 3,
    when: (c) => c.halftimeSwing?.kind === 'COLLAPSE' && !c.blewTenPointLead,
    ask: (c) => [
      [TJ, `You led ${c.halftimeSwing!.halftime} at the half. What happened?`],
      [SSC, 'Where did the second half get away from you?'],
      [PGT, `Did ${c.opponentName} outcoach you after halftime?`]
    ],
    answers: () => [
      say('blame', 'BLAME', "They adjusted and we didn't. That's my job."),
      say('fiery', 'FIERY', "We stopped playing hard. That won't happen again."),
      say('in_house', 'IN_HOUSE', "We'll talk about it as a team, not in the paper.")
    ]
  },
  {
    id: 'BLOWN_LEAD', group: 'GAME', tier: 3,
    when: (c) => c.blewTenPointLead,
    ask: (c) => [
      [TJ, "What's the message to the team after giving up a double-digit lead?"],
      [SSC, `You led by double digits in the second half and lost ${c.score}. What happened?`],
      [SV, 'How do the players come back from a second half like that?']
    ],
    answers: () => [
      say('blame', 'BLAME', "We got too conservative. That's on me."),
      say('in_house', 'IN_HOUSE', "We'll learn from this together, in our locker room."),
      say('fiery', 'FIERY', 'Some guys stopped playing in the fourth quarter.')
    ]
  },
  {
    id: 'BLOWOUT_WIN', group: 'GAME', tier: 3,
    when: (c) => c.won && c.margin >= 28,
    ask: (c) => [
      [TJ, `A ${c.score} win. Did you think about calling off the dogs?`],
      [SSC, `${c.opponentName} didn't have an answer. Is your team that good?`],
      [SV, 'Everybody on the roster played tonight. What does that mean to the backups?']
    ],
    answers: () => [
      say('credit', 'CREDIT', 'Our backups work just as hard. They earned tonight.'),
      say('numbers', 'NUMBERS', "Our starters came out once the game was decided. That's our rule every week."),
      say('confident', 'CONFIDENT', "We play four quarters. That's who we are.")
    ]
  },
  {
    id: 'BLOWOUT_LOSS', group: 'GAME', tier: 3,
    when: (c) => !c.won && c.margin >= 28,
    ask: (c) => [
      [TJ, `A tough night, ${c.score}. Where do you start?`],
      [SSC, `${c.opponentName} was clearly better tonight. How far away are you?`],
      [PGT, 'Is this the gap between you and the top teams?']
    ],
    answers: (c) => [
      say('blame', 'BLAME', "They were better prepared, and that's my job."),
      say('fiery', 'FIERY', 'Nobody in that locker room should sleep well tonight.'),
      c.backupQb ? say('excuse', 'EXCUSE', 'We played with our backup quarterback.') : say('numbers', 'NUMBERS', `Give ${c.opponentName} credit. They're as good as anybody we'll see.`)
    ]
  },
  {
    id: 'SHUTOUT', group: 'GAME', tier: 3,
    when: (c) => c.won && c.theirs === 0,
    ask: (c) => [
      [SSC, "A shutout. What's working for your defense?"],
      [TJ, 'Zero points allowed. What did you tell the defense after?'],
      [PGT, `Is this the best defense ${c.playoff ? 'left in the playoffs' : 'in the district'}?`]
    ],
    answers: (c) => {
      const star = c.defStar?.player ?? c.ballHawk;
      return [
        star ? say('credit', 'CREDIT', `${n(star)} and our front seven were outstanding.`, star) : say('credit', 'CREDIT', 'Our front seven was outstanding.'),
        say('numbers', 'NUMBERS', 'We stopped the run on first down. Everything else follows.'),
        say('confident', 'CONFIDENT', "Nobody's scoring on this defense. Put that in the paper.")
      ];
    }
  },
  {
    id: 'SHUT_OUT', group: 'GAME', tier: 3,
    when: (c) => !c.won && c.ours === 0,
    ask: (c) => [
      [TJ, "Your offense didn't score tonight. What's the fix?"],
      [SSC, `Shut out by ${c.opponentName}. Any changes coming at quarterback?`],
      [PGT, 'Zero points. Is the playbook the problem?']
    ],
    answers: () => [
      say('blame', 'BLAME', "I didn't put our players in good spots. I'll fix it."),
      say('fiery', 'FIERY', 'Every job on offense is open this week.'),
      say('numbers', 'NUMBERS', "We moved the ball and stalled in the red zone. That's fixable.")
    ]
  },
  {
    id: 'SHOOTOUT', group: 'GAME', tier: 2,
    when: (c) => c.ours >= 35 && c.theirs >= 35,
    ask: (c) => [
      [SSC, `${c.score}. Did anybody play defense tonight?`],
      [PGT, 'That was a track meet. Fun to coach?'],
      [TJ, 'The scoreboard got a workout. What did you make of it?']
    ],
    answers: (c) => [
      say('credit', 'CREDIT', "Our offense answered every time. That's character."),
      say('numbers', 'NUMBERS', "Their offense is the best we've seen. We'll learn from it."),
      say('fiery', 'FIERY', `We gave up ${c.theirs} points. Defense is the whole week of practice.`)
    ]
  },
  {
    id: 'DEFENSIVE_BATTLE', group: 'GAME', tier: 2,
    when: (c) => Math.max(c.ours, c.theirs) <= 14 && c.ours !== c.theirs && c.ours > 0 && c.theirs > 0,
    ask: (c) => [
      [TJ, `A ${c.score} game. Old-school football?`],
      [SSC, 'Points were hard to find. Is that your identity?'],
      [PGT, `Fans don't love a ${c.score} game. Do you care?`]
    ],
    answers: (c) => [
      say('credit', 'CREDIT', c.won ? 'Our defense won this game.' : 'Our defense gave us every chance tonight.'),
      say('numbers', 'NUMBERS', "Field position and no turnovers. That's how you win games like this."),
      c.won ? say('confident', 'CONFIDENT', "Ugly wins count the same. We'll take it.") : say('fiery', 'FIERY', 'We had one touchdown in us tonight. That has to change.')
    ]
  },
  {
    id: 'TURNING_POINT', group: 'GAME', tier: 2,
    when: (c) => c.margin <= 8,
    ask: (c) => [
      [TJ, 'What was the turning point tonight?'],
      [SSC, `A ${c.score} ${resultWord(c)}. Which play decided it?`],
      [PGT, `Close one tonight. Where did it swing ${c.won ? 'your way' : 'away from you'}?`]
    ],
    answers: (c) =>
      c.won
        ? [say('credit', 'CREDIT', 'Our kids made the plays when it mattered.'), say('numbers', 'NUMBERS', 'The adjustment our staff made in the second half.'), say('confident', 'CONFIDENT', 'We were the better team all night.')]
        : [say('numbers', 'NUMBERS', "One or two plays. We'll find them on film."), say('blame', 'BLAME', "One or two calls I'd like back. That's on me."), say('excuse', 'EXCUSE', 'That call by the officials.')]
  },

  // ---------------------------------------------------------------- Rankings and streaks
  {
    id: 'UPSET_WIN', group: 'STREAKS', tier: 4,
    when: (c) => c.won && ranked(c.theirRank) && c.favored < 0,
    ask: (c) => [
      [SSC, `You just beat #${c.theirRank} ${c.opponentName}. Did anybody outside this locker room think you could?`],
      [TJ, 'The town will talk about this one for years. What was the plan?'],
      [PGT, 'Is this the upset of the season?']
    ],
    answers: () => [
      say('credit', 'CREDIT', 'These kids believed all week.'),
      say('confident', 'CONFIDENT', "It's not an upset to us. Rank us."),
      say('numbers', 'NUMBERS', 'We found two things on film we could take advantage of.')
    ]
  },
  {
    id: 'UPSET_LOSS', group: 'STREAKS', tier: 4,
    when: (c) => !c.won && ranked(c.ourRank) && c.favored > 0,
    ask: (c) => [
      [SSC, `A ranked team losing to ${c.opponentName}. What happened?`],
      [PGT, 'Trap game?'],
      [TJ, 'Did the team take this one lightly?']
    ],
    answers: (c) => [
      say('blame', 'BLAME', "That's on me. I didn't have them ready."),
      say('fiery', 'FIERY', 'We read our own headlines. That ends now.'),
      say('numbers', 'NUMBERS', `${c.opponentName} played a great game. Give them credit.`)
    ]
  },
  {
    id: 'TOP_TEN', group: 'STREAKS', tier: 4,
    when: (c) => ranked(c.ourRank) && ranked(c.theirRank),
    ask: (c) => [
      [SSC, `#${c.ourRank} against #${c.theirRank}. Did it live up to the billing?`],
      [PGT, c.playoff ? 'Was this the best game of the playoffs so far?' : 'Was tonight a preview of a playoff game?'],
      [TJ, 'The stadium was full an hour early. What was that like?']
    ],
    answers: (c) => [
      say('credit', 'CREDIT', 'That was high school football at its best. Both teams.'),
      c.won ? say('confident', 'CONFIDENT', "We're the best team in the state. Tonight proved it.") : say('fiery', 'FIERY', "We'll see them again, and we'll be ready."),
      say('numbers', 'NUMBERS', "Rankings don't matter in October. We'll see in November.")
    ]
  },
  {
    id: 'WIN_STREAK', group: 'STREAKS', tier: 3,
    when: (c) => !c.playoff && c.winStreak >= 4 && c.record.losses > 0,
    ask: (c) => [
      [SSC, `That's ${c.winStreak} straight wins. What's the secret?`],
      [TJ, 'The town is starting to believe. Should they?'],
      [PGT, `${c.winStreak} in a row. Who's going to stop you?`]
    ],
    answers: () => [
      say('credit', 'CREDIT', "Nobody cares who gets the credit. That's the secret."),
      say('confident', 'CONFIDENT', 'Nobody, if we play like this.'),
      say('numbers', 'NUMBERS', 'We take it one week at a time. Really.')
    ]
  },
  {
    id: 'UNBEATEN', group: 'STREAKS', tier: 3,
    when: (c) => !c.playoff && c.record.losses === 0 && c.gamesPlayed >= 6,
    ask: (c) => [
      [SSC, `Still unbeaten at ${c.record.wins}-0. Feeling the pressure?`],
      [TJ, 'Is this the best team in school history?'],
      [PGT, 'Can anybody in the state beat you?']
    ],
    answers: () => [
      say('numbers', 'NUMBERS', "The record doesn't matter until November."),
      say('confident', 'CONFIDENT', "Nobody's beaten us yet. Come try."),
      say('credit', 'CREDIT', 'Ask me in December. For now, these kids are having fun.')
    ]
  },
  {
    id: 'FIRST_WIN', group: 'STREAKS', tier: 3,
    when: (c) => !c.playoff && c.won && c.record.wins === 1 && c.record.losses >= 2,
    ask: (c) => [
      [TJ, 'The first win of the season. What was the locker room like?'],
      [SV, 'The students finally got to celebrate. What do you want to say to them?'],
      [SSC, `First win of the year, ${c.score}. Turning point?`]
    ],
    answers: () => [
      say('credit', 'CREDIT', 'These kids never stopped working. They deserved this one.'),
      say('confident', 'CONFIDENT', 'This is the first of a lot of them.'),
      say('numbers', 'NUMBERS', 'We cut down our mistakes this week. That was the difference.')
    ]
  },
  {
    id: 'LOSING_STREAK', group: 'STREAKS', tier: 3,
    when: (c) => !c.playoff && !c.won && c.lossStreak >= 3,
    ask: (c) => [
      [TJ, `That's ${c.lossStreak} losses in a row. How do you keep the locker room positive?`],
      [SSC, `${c.lossStreak} straight losses. Is the season slipping away?`],
      [SV, 'What do you say to the students who keep showing up?']
    ],
    answers: (c) => [
      say('numbers', 'NUMBERS', "Our process hasn't changed. Results will follow."),
      say('fiery', 'FIERY', 'Every position is open this week.'),
      c.toughSchedule ? say('excuse', 'EXCUSE', 'Nobody has played a tougher schedule.') : say('blame', 'BLAME', 'I need to find answers, and I will.')
    ]
  },

  // ---------------------------------------------------------------- Game details
  {
    id: 'FOURTH_DOWN', group: 'DETAILS', tier: 2,
    when: (c) => !!c.fourthDown,
    ask: (c) => [
      [TJ, `You went for it on ${c.fourthDown!.spot} and ${c.fourthDown!.converted ? 'got it' : 'came up short'}. What went into that call?`],
      [SSC, `Walk us through the decision to go for it on ${c.fourthDown!.spot}.`],
      [PGT, `Gutsy call on ${c.fourthDown!.spot}. Would you make it again?`]
    ],
    answers: (c) => [
      c.fourthDown!.converted ? say('credit', 'CREDIT', 'I trust my guys in those spots.') : say('blame', 'BLAME', "That one's on me."),
      say('numbers', 'NUMBERS', 'The numbers said go. We play the percentages.'),
      say('confident', 'CONFIDENT', "I'd make that call every week.")
    ]
  },
  {
    id: 'TURNOVERS_LOST', group: 'DETAILS', tier: 2,
    when: (c) => c.turnoversLost >= 3,
    ask: (c) => [
      [SSC, `${c.turnoversLost} turnovers tonight. Is ball security the issue?`],
      [TJ, 'The turnovers seemed to change the game. What happened?'],
      [PGT, 'Did you think about benching anybody after the turnovers?']
    ],
    answers: (c) => [
      say('blame', 'BLAME', "We didn't coach ball security well enough. That's on us."),
      say('fiery', 'FIERY', 'Anybody who puts it on the ground will sit. Simple.'),
      badWeather(c.weather) ? say('excuse', 'EXCUSE', 'It was a wet ball all night.') : say('numbers', 'NUMBERS', "We'll do ball-security drills every day this week.")
    ]
  },
  {
    id: 'TAKEAWAYS', group: 'DETAILS', tier: 2,
    when: (c) => c.takeaways >= 3,
    ask: (c) => [
      [SSC, `Your defense forced ${c.takeaways} turnovers. Is that by design?`],
      [TJ, "The defense kept taking the ball away. What's the coaching point?"],
      c.ballHawk && c.ballHawkPicks >= 2 && [PGT, `${n(c.ballHawk)} had ${c.ballHawkPicks} interceptions. Best ball hawk around?`]
    ],
    answers: (c) => [
      c.ballHawk ? say('credit', 'CREDIT', `${n(c.ballHawk)} has a nose for the football.`, c.ballHawk) : say('credit', 'CREDIT', 'Our defense has a nose for the football.'),
      say('numbers', 'NUMBERS', 'We drill stripping the ball every single day.'),
      say('confident', 'CONFIDENT', 'Throw it near our secondary at your own risk.')
    ]
  },
  {
    id: 'PENALTIES', group: 'DETAILS', tier: 2,
    when: (c) => c.penalties >= 8,
    ask: (c) => [
      [TJ, `${c.penalties} penalties tonight. Is discipline a concern?`],
      [SSC, "The flags kept moving you backward. What's the fix?"],
      [PGT, 'Were the officials tight tonight, or was it on you?']
    ],
    answers: () => [
      say('blame', 'BLAME', "That's undisciplined football, and it starts with me."),
      say('fiery', 'FIERY', "Anybody with a personal foul runs on Monday until I'm tired."),
      say('excuse', 'EXCUSE', 'Some of those were tough calls.')
    ]
  },
  {
    id: 'WEATHER', group: 'DETAILS', tier: 2,
    when: (c) => c.weather !== 'CLEAR',
    ask: (c) => [
      [TJ, `It was ${WEATHER_WORDS[c.weather]} out there tonight. How did it change your plan?`],
      [SSC, c.weather === 'EXTREME_HEAT' ? 'The heat was brutal. How did you keep the players fresh?' : 'The weather grounded the passing game. Did you adjust?'],
      [SV, 'The fans stayed through all of it. Did the team notice?']
    ],
    answers: (c) => [
      say('credit', 'CREDIT', 'Our fans stayed through all of it. Unbelievable.'),
      say('numbers', 'NUMBERS', c.weather === 'EXTREME_HEAT' ? 'Water breaks and rotation. We planned for it all week.' : `We ran it ${c.carries} times. That's the plan in this weather.`),
      say('confident', 'CONFIDENT', "We practice in this. They don't.")
    ]
  },
  {
    id: 'LONG_TD', group: 'DETAILS', tier: 2,
    when: (c) => !!c.longTd,
    ask: (c) => [
      [SSC, `That ${c.longTd!.yards}-yard touchdown by ${n(c.longTd!.player)}. Did you draw it up like that?`],
      [TJ, `The crowd went wild on ${n(c.longTd!.player)}'s long touchdown. What did you see from the sideline?`],
      [PGT, `Is ${n(c.longTd!.player)} the fastest player around?`]
    ],
    answers: (c) => [
      say('credit', 'CREDIT', `${n(c.longTd!.player)} made that play all by himself.`, c.longTd!.player),
      say('numbers', 'NUMBERS', "We'd seen that coverage on film all week."),
      say('confident', 'CONFIDENT', "He's the fastest player in the state. Write that down.")
    ]
  },
  {
    id: 'BIG_STAT_LINE', group: 'DETAILS', tier: 2,
    when: (c) => !!c.bigLine,
    ask: (c) => [
      [SSC, `${n(c.bigLine!.player)} finished with ${c.bigLine!.line}. Best player in the district?`],
      [PGT, `Are college coaches calling about ${n(c.bigLine!.player)}?`],
      [TJ, `Did you know ${n(c.bigLine!.player)} was having that kind of night?`]
    ],
    answers: (c) => [
      say('credit_line', 'CREDIT', 'Credit his line. Five guys made that possible.'),
      say('credit', 'CREDIT', `${n(c.bigLine!.player)} is a special talent. Colleges should be watching.`, c.bigLine!.player),
      say('confident', 'CONFIDENT', "He's the best player in the state, and it's not close.")
    ]
  },
  {
    id: 'DEFENSIVE_STAR', group: 'DETAILS', tier: 2,
    when: (c) => !!c.defStar,
    ask: (c) => [
      [SSC, `${n(c.defStar!.player)} had ${c.defStar!.line}. Was he unblockable?`],
      [TJ, `The crowd chanted ${n(c.defStar!.player)}'s name. What makes him so good?`],
      [PGT, `Is ${n(c.defStar!.player)} the best defender in the district?`]
    ],
    answers: (c) => [
      say('credit', 'CREDIT', `${n(c.defStar!.player)} lives in the film room. It shows.`, c.defStar!.player),
      say('numbers', 'NUMBERS', "We moved him around so they couldn't find him."),
      say('confident', 'CONFIDENT', 'Best defender in the state. Next question.')
    ]
  },
  {
    id: 'THE_KICK', group: 'DETAILS', tier: 3,
    when: (c) => !!c.kick,
    ask: (c) =>
      c.kick!.made
        ? [[TJ, `${n(c.kick!.kicker)} won it with his leg. How calm was he?`], [PGT, 'Do you trust your kicker in those moments?'], [SSC, 'A field goal to win it. Did you ever think about going for the touchdown?']]
        : [[SSC, `The missed field goal will sting. What do you say to ${n(c.kick!.kicker)}?`], [PGT, 'Do you trust your kicker in those moments?'], [TJ, 'It came down to a kick. How do you move on from that?']],
    answers: (c) =>
      c.kick!.made
        ? [say('credit', 'CREDIT', `${n(c.kick!.kicker)} has been money all year.`, c.kick!.kicker), say('numbers', 'NUMBERS', 'We practice that kick every Thursday.'), say('confident', 'CONFIDENT', "We'd kick that from 50 if we had to.")]
        : [say('credit', 'CREDIT', "That kick didn't lose us the game. We had chances all night."), say('blame', 'BLAME', "I put him in a tough spot. That's on me."), say('fiery', 'FIERY', 'Our offense should never have left it to the kicker.')]
  },
  {
    id: 'INJURY', group: 'DETAILS', tier: 2,
    when: (c) => !!c.injury,
    ask: (c) => [
      [TJ, `${n(c.injury!.player)} went down ${c.injury!.when}. Any update?`],
      [SSC, `How do you replace ${n(c.injury!.player)}?`],
      [PGT, `Is ${n(c.injury!.player)}'s injury serious?`]
    ],
    answers: (c) => [
      say('credit', 'CREDIT', `We take care of ${n(c.injury!.player)} first. Football comes second.`),
      say('numbers', 'NUMBERS', "Our trainers will check him out. We'll know more Monday."),
      c.won ? say('confident', 'CONFIDENT', "Next man up. We don't skip a beat.") : say('excuse', 'EXCUSE', `Losing ${n(c.injury!.player)} changed everything tonight.`)
    ]
  },
  {
    id: 'BACKUP_QB', group: 'DETAILS', tier: 2,
    when: (c) => !!c.backupQb,
    ask: (c) => [
      [TJ, `How has the team rallied around ${n(c.backupQb!.backup)} with ${n(c.backupQb!.starter)} out?`],
      [SSC, `Is ${n(c.backupQb!.backup)} your quarterback until ${n(c.backupQb!.starter)} is back?`],
      [PGT, `Did the offense change with ${n(c.backupQb!.backup)} under center?`]
    ],
    answers: (c) => [
      say('credit', 'CREDIT', `${n(c.backupQb!.backup)} has our full trust. Next man up.`, c.backupQb!.backup),
      say('numbers', 'NUMBERS', "We'll look at every option at quarterback."),
      say('excuse', 'EXCUSE', `Our season depends on ${n(c.backupQb!.starter)}'s recovery.`)
    ]
  },

  // ---------------------------------------------------------------- The coach's choices
  {
    id: 'NEW_PLAN', group: 'CHOICES', tier: 2,
    when: (c) => !!c.offensePlan,
    ask: (c) => [
      [SSC, `You came out in the ${c.offensePlan!.name}, not your usual ${c.offensePlan!.usual}. Why?`],
      [PGT, 'New-look offense tonight. Was that a one-week plan?'],
      [TJ, 'Fans noticed the new offense. Here to stay?']
    ],
    answers: (c) => [
      say('numbers', 'NUMBERS', `We saw something in their ${c.offensePlan!.theirDefense} we could attack.`),
      say('confident', 'CONFIDENT', 'We can beat you any way you want.'),
      say('credit', 'CREDIT', 'Our players can run anything we put in.')
    ]
  },
  {
    id: 'ALL_OUT_DEFENSE', group: 'CHOICES', tier: 2,
    when: (c) => !!c.defensePlan,
    ask: (c) => [
      [SSC, `You played ${c.defensePlan} all night. Was that the plan from the start?`],
      [PGT, 'That was an aggressive defensive plan. Too risky?'],
      [TJ, 'The defense looked different tonight. What changed?']
    ],
    answers: () => [
      say('numbers', 'NUMBERS', 'Their offense told us what to take away.'),
      say('confident', 'CONFIDENT', "We're coming every snap. Get ready."),
      say('credit', 'CREDIT', 'Our defense earned the right to play that way.')
    ]
  },
  {
    id: 'THE_SPEECH', group: 'CHOICES', tier: 2,
    when: (c) => c.fierySpeech,
    ask: () => [
      [PGT, 'Word is the locker room was loud before kickoff. What did you tell them?'],
      [TJ, 'The players came out fired up. Something special before the game?'],
      [SV, 'The team looked different from the first snap. What did you say?']
    ],
    answers: (c) => [
      say('in_house', 'IN_HOUSE', 'That stays in the locker room.'),
      say('credit', 'CREDIT', "I didn't say much. They were ready."),
      say('confident', 'CONFIDENT', `I told them the truth: we're better than ${c.opponentName}.`)
    ]
  },

  // ---------------------------------------------------------------- Players
  {
    id: 'COLLEGE', group: 'PLAYERS', tier: 2,
    when: (c) => !!c.prospect,
    ask: (c) => [
      [SSC, `How are you helping ${n(c.prospect!)} get to the next level?`],
      [PGT, `College coaches are calling about ${n(c.prospect!)}. Where does he fit?`],
      [TJ, `Is ${n(c.prospect!)} the best player you've coached here?`]
    ],
    answers: (c) => [
      say('credit', 'CREDIT', `${n(c.prospect!)} has Division I talent. We'll send his film everywhere.`, c.prospect!),
      say('numbers', 'NUMBERS', 'We win games. College coaches find winners.'),
      say('confident', 'CONFIDENT', "He'll sign with a Power 4 school. Guaranteed.")
    ]
  },
  {
    id: 'COMMITMENT', group: 'PLAYERS', tier: 3,
    when: (c) => !!c.commitment,
    ask: (c) => [
      [TJ, `${n(c.commitment!.player)} committed to ${c.commitment!.college} this week. What does that mean for the program?`],
      [SSC, `Did the commitment change how ${n(c.commitment!.player)} played tonight?`],
      [SV, `What do you tell the younger players about ${n(c.commitment!.player)}'s path?`]
    ],
    answers: (c) => [
      say('credit', 'CREDIT', `${n(c.commitment!.player)} earned that with years of work.`, c.commitment!.player),
      say('confident', 'CONFIDENT', "He won't be the last one from here."),
      say('numbers', 'NUMBERS', 'More college coaches watch our film every week.')
    ]
  },
  {
    id: 'STEPPED_UP', group: 'PLAYERS', tier: 2,
    when: (c) => c.won && !!c.gameBall,
    ask: (c) => [
      [TJ, 'Which players stepped up in the key moments?'],
      !!c.gameBallLine && [SSC, `${n(c.gameBall!)} finished with ${c.gameBallLine}. Who else stood out?`],
      [SV, `Who deserves the credit for tonight's ${c.score} win?`]
    ],
    answers: (c) => [
      say('credit', 'CREDIT', `${n(c.gameBall!)} was special tonight.`, c.gameBall!),
      say('credit_unit', 'CREDIT', `Give the credit to our ${['QB', 'RB', 'WR', 'TE'].includes(c.gameBall!.position) ? 'offensive line' : 'defense'}.`),
      say('fiery', 'FIERY', 'Nobody yet. We have a long way to go.')
    ]
  },
  {
    id: 'YOUNG_STARTERS', group: 'PLAYERS', tier: 2,
    when: (c) => c.youngStarters.length >= 2 && !c.playoff,
    ask: (c) => [
      [TJ, 'Can you talk about the progress of your young starters?'],
      [SV, `You start ${c.youngStarters.length} freshmen and sophomores. Are they ready for this?`],
      [SSC, `${n(c.youngStarters[0])} is starting as an underclassman. What have you seen from him?`]
    ],
    answers: () => [
      say('credit', 'CREDIT', "They're ahead of schedule."),
      say('numbers', 'NUMBERS', "They're learning hard lessons every Friday."),
      say('confident', 'CONFIDENT', "They'll be the best class this school has seen.")
    ]
  },
  {
    id: 'FRESHMAN_STAR', group: 'PLAYERS', tier: 2,
    when: (c) => !!c.freshmanStar,
    ask: (c) => [
      [SSC, `A freshman, ${n(c.freshmanStar!.player)}, had ${c.freshmanStar!.line}. Is he ready for this?`],
      [TJ, `The crowd is already talking about ${n(c.freshmanStar!.player)}. Too much too soon?`],
      [PGT, `Is ${n(c.freshmanStar!.player)} the future of this program?`]
    ],
    answers: (c) => [
      say('credit', 'CREDIT', 'He plays like a senior.', c.freshmanStar!.player),
      say('numbers', 'NUMBERS', 'We bring young players along slowly. He forced our hand.'),
      say('confident', 'CONFIDENT', 'Wait until you see him as a senior.')
    ]
  },

  // ---------------------------------------------------------------- Everyday
  {
    id: 'WIN_MEANS', group: 'EVERYDAY', tier: 1,
    when: (c) => c.won,
    ask: (c) => [
      [TJ, `What does this win mean for ${c.teamName} and the community?`],
      [SV, 'The student section was loud tonight. What does that support mean to the team?'],
      [PGT, `Beating ${c.opponentName} ${c.score}. Statement win?`]
    ],
    answers: () => [
      say('credit', 'CREDIT', 'It belongs to this community.'),
      say('confident', 'CONFIDENT', 'Expect a lot more of these.'),
      say('fiery', 'FIERY', "One win doesn't change anything.")
    ]
  },
  {
    id: 'BOUNCE_BACK', group: 'EVERYDAY', tier: 1,
    when: (c) => !c.won,
    ask: (c) => [
      [TJ, 'How do you bounce back from this loss?'],
      [SSC, `A ${c.score} loss to ${c.opponentName}. What do you fix first?`],
      [SV, 'What do you tell the team on the bus ride home?']
    ],
    answers: (c) => [
      say('numbers', 'NUMBERS', "We'll watch the film and fix it."),
      say('fiery', 'FIERY', 'Practice will be a lot tougher this week.'),
      c.startersOut >= 2 ? say('excuse', 'EXCUSE', 'We were missing key players tonight.') : say('blame', 'BLAME', "We weren't ready, and that's on me.")
    ]
  },
  {
    id: 'NEXT_OPPONENT', group: 'EVERYDAY', tier: 1,
    when: (c) => !c.playoff && !!c.next,
    ask: (c) => [
      [SSC, `Next up is ${c.next!.name} (${c.next!.record}). What worries you?`],
      [TJ, `${c.next!.name} is next on the schedule. What do you know about them?`],
      [PGT, `Is ${c.next!.name} the toughest team left on your schedule?`]
    ],
    answers: (c) => [
      say('numbers', 'NUMBERS', `Their ${c.next!.offense} offense. We'll spend all week on it.`),
      say('confident', 'CONFIDENT', 'Nothing. Let them worry about us.'),
      say('credit', 'CREDIT', 'Our guys will be ready. They always are.')
    ]
  },
  {
    id: 'DISTRICT_RACE', group: 'EVERYDAY', tier: 1,
    when: (c) => !!c.district && c.district.gameNumber >= 3,
    ask: (c) => [
      [SSC, `You're ${c.district!.record} in the district. What do you need to make the playoffs?`],
      [TJ, 'How much does the district title matter to this team?'],
      [PGT, "Who's the team to beat in the district?"]
    ],
    answers: (c) => [
      say('numbers', 'NUMBERS', "Win the next one. That's all we control."),
      say('confident', 'CONFIDENT', "We're the team to beat. Everybody knows it."),
      c.district!.behind ? say('blame', 'BLAME', "We put ourselves in this hole. We'll dig out.") : say('credit', 'CREDIT', 'Our kids have put us in a great spot.')
    ]
  },
  {
    id: 'HALFWAY', group: 'EVERYDAY', tier: 1,
    when: (c) => !c.playoff && c.gamesPlayed === Math.ceil(c.regularSeasonGames / 2),
    ask: (c) => [
      [TJ, `Halfway through the season at ${c.record.wins}-${c.record.losses}. How would you grade the team?`],
      [SSC, 'Halfway home. What has surprised you most?'],
      [SV, 'What should the students expect in the second half of the season?']
    ],
    answers: () => [
      say('numbers', 'NUMBERS', 'A B-minus. We still make too many mistakes.'),
      say('confident', 'CONFIDENT', "An A. And we're getting better."),
      say('credit', 'CREDIT', 'The effort is an A every week.')
    ]
  }
];

/** Each topic comes up at most this often in a season. */
export const PRESS_MAX_PER_SEASON = 1;

/**
 * The question for this game, or null (no press conference this week). Of the topics that fit and haven't been asked
 * this season, the biggest story wins; among those, topics asked least in the career are likelier. The wording is
 * one the topic has used least, so every wording comes up before any repeats. The answers come in a random order.
 */
export function pickPressQuestion(context: PressContext, history: PressRecord[], year: number, random: () => number = Math.random): PressQuestion | null {
  const eligible = PRESS_TOPICS.filter((t) => t.when(context) && history.filter((r) => r.questionId === t.id && r.year === year).length < PRESS_MAX_PER_SEASON);
  if (eligible.length === 0) return null;
  const top = Math.max(...eligible.map((t) => t.tier));
  const pool = eligible.filter((t) => t.tier === top);
  const weights = pool.map((t) => 1 / (1 + history.filter((r) => r.questionId === t.id).length));
  let roll = random() * weights.reduce((s, w) => s + w, 0);
  const topic = pool.find((_, i) => (roll -= weights[i]) <= 0) ?? pool[pool.length - 1];

  const wordings = topic.ask(context);
  const usable = wordings.map((w, i) => (w ? i : -1)).filter((i) => i >= 0);
  const used = (i: number) => history.filter((r) => r.questionId === topic.id && r.phrasing === i).length;
  const least = Math.min(...usable.map(used));
  const fresh = usable.filter((i) => used(i) === least);
  const phrasing = fresh[Math.floor(random() * fresh.length)];
  const [outlet, question] = wordings[phrasing] as [PressOutlet, string];

  const answers = topic.answers(context).filter((a): a is PressAnswer => !!a);
  for (let i = answers.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [answers[i], answers[j]] = [answers[j], answers[i]];
  }
  return {
    id: topic.id,
    phrasing,
    outlet,
    question,
    scene: `After the ${context.score} ${context.won ? 'win over' : 'loss to'} ${context.opponentName}${context.overtime ? ' in overtime' : ''}`,
    story: { team: context.teamName, opponent: context.opponentName, won: context.won, score: context.score },
    answers: answers.slice(0, 3)
  };
}

// ------------------------------------------------------------------------------------------------ reading the game

const spotLabel = (snapDistance: number | undefined, snapYardLine: number | undefined): string => {
  const toGo = snapYardLine !== undefined && snapDistance !== undefined && snapYardLine + snapDistance >= 100 ? 'goal' : `${snapDistance ?? '?'}`;
  if (snapYardLine === undefined) return `4th and ${toGo}`;
  const where = snapYardLine === 50 ? 'midfield' : snapYardLine < 50 ? `your own ${snapYardLine}` : `their ${100 - snapYardLine}`;
  return `4th and ${toGo} at ${where}`;
};
const clock = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;
const QUARTER_WORDS: Record<string, string> = { '1': 'in the 1st quarter', '2': 'in the 2nd quarter', '3': 'in the 3rd quarter', '4': 'in the 4th quarter', OT: 'in overtime' };

/** The season around the game, read from the store by the caller. */
export interface PressSeason {
  schedule: ScheduledGame[]; // the coach's regular season and interstate games
  teams: Team[]; // every team the schedule names (records, schemes)
  districtTeams: Team[]; // the coach's district (standings)
  finishSpots: number; // the top N of the district make the playoffs (0: picked another way)
  ourRank: number | null; // state ranks before kickoff (ranked: top 10)
  theirRank: number | null;
  favored: number;
  rivalry?: { name: string; trophy: boolean };
  homecoming: boolean;
  seniorNight: boolean;
  firstSeasonHere: boolean;
  playoffRound?: string;
  nextRound?: string;
  titleGame: boolean;
}

/** Reads the finished game for the press: the score story, the plays, the stat lines, streaks and the season around it. */
export function buildPressContext(args: {
  game: GameSimulationState;
  team: Team; // the coach's team in the store (its roster as it stands)
  userTeamId: string;
  week: number;
  season: PressSeason;
  gameBall?: Player;
  gameBallLine?: string;
  changedPlanAtHalftime: boolean;
}): PressContext {
  const { game, team, userTeamId, week, season, gameBall, gameBallLine, changedPlanAtHalftime } = args;
  const home = game.homeTeam.id === userTeamId;
  const ours = home ? game.homeScore : game.awayScore;
  const theirs = home ? game.awayScore : game.homeScore;
  const won = ours > theirs;
  const opponent = home ? game.awayTeam : game.homeTeam;
  const playoff = game.gameId.startsWith('po_');
  const stats = game.playerGameStats ?? {};
  const mine = (id?: string) => (id ? team.roster.find((p) => p.id === id) : undefined);
  const statsOf = (p: Player) => stats[p.id];
  const played = team.roster.filter((p) => !!stats[p.id]);
  const theirIds = new Set(opponent.roster.map((p) => p.id));
  const leadAfter = (e: { homeScoreAfter?: number; awayScoreAfter?: number }) => (home ? 1 : -1) * ((e.homeScoreAfter ?? 0) - (e.awayScoreAfter ?? 0));
  const quarterOf = (e: { snapQuarter?: 1 | 2 | 3 | 4 | 'OT'; quarter: 1 | 2 | 3 | 4 | 'OT' }) => e.snapQuarter ?? e.quarter;

  // The coach's last 4th-down attempt (not a punt or field goal)
  const attempts = game.eventLog.filter((e) => e.snapTeamId === userTeamId && e.snapDown === 4 && !e.isTry && !e.penalty && e.playConcept !== 'PUNT' && e.playConcept !== 'FIELD_GOAL');
  const lastTry = attempts[attempts.length - 1];
  const fourthDown = lastTry ? { converted: !lastTry.isTurnover && (lastTry.isScore || lastTry.down === 1), spot: spotLabel(lastTry.snapDistance, lastTry.snapYardLine) } : undefined;

  // The halftime score from the line score; second-half leads from each play's score
  const line = lineScore(game);
  const half = (side: number[]) => side[0] + side[1];
  const ourHalf = home ? half(line.home) : half(line.away);
  const theirHalf = home ? half(line.away) : half(line.home);
  const kind = ourHalf < theirHalf && won ? 'COMEBACK' : ourHalf > theirHalf && !won ? 'COLLAPSE' : undefined;
  const halftimeSwing = kind ? { kind: kind as 'COMEBACK' | 'COLLAPSE', halftime: `${ourHalf}-${theirHalf}` } : undefined;
  const blewTenPointLead = !won && game.eventLog.some((e) => (quarterOf(e) === 3 || quarterOf(e) === 4) && leadAfter(e) >= 10);

  // The go-ahead score that held up: late in the 4th quarter (or the kick that won it)
  const scores = game.eventLog.filter((e) => e.homeScoreAfter !== undefined && e.awayScoreAfter !== undefined);
  let goAhead = -1;
  scores.forEach((e, i) => {
    const before = i > 0 ? leadAfter(scores[i - 1]) : 0;
    const after = leadAfter(e);
    if ((won && after > 0 && before <= 0) || (!won && ours !== theirs && after < 0 && before >= 0)) goAhead = i;
  });
  const decisive = goAhead >= 0 ? scores[goAhead] : undefined;
  let late: PressContext['late'];
  let kick: PressContext['kick'];
  if (decisive) {
    const q = quarterOf(decisive);
    const td = decisive.isTry ? [...scores.slice(0, goAhead)].reverse().find((e) => e.scoreType === 'TOUCHDOWN') : decisive;
    const fieldGoal = decisive.scoreType === 'FIELD_GOAL';
    if (q === 4 && decisive.clockTimeRemainingSeconds <= 120) {
      late = { scoredBy: won ? 'US' : 'THEM', time: clock(decisive.clockTimeRemainingSeconds), player: won ? mine(td?.receiverPlayerId ?? td?.ballCarrierPlayerId) : undefined, fieldGoal };
    }
    const kicker = mine(decisive.kickerPlayerId);
    if (won && fieldGoal && kicker && (q === 'OT' || (q === 4 && decisive.clockTimeRemainingSeconds <= 120))) kick = { made: true, kicker };
  }
  if (!kick && !won && ours !== theirs && theirs - ours <= 3) {
    const miss = [...game.eventLog].reverse().find((e) => e.snapTeamId === userTeamId && e.playConcept === 'FIELD_GOAL' && !e.isScore && !e.penalty);
    const kicker = mine(miss?.kickerPlayerId);
    if (kicker) kick = { made: false, kicker };
  }

  // The regular season so far, this game included
  const results = season.schedule
    .filter((g) => g.homeScore !== undefined && g.awayScore !== undefined && (g.homeTeamId === userTeamId || g.awayTeamId === userTeamId) && g.gameId !== game.gameId)
    .sort((a, b) => a.week - b.week)
    .map((g) => (g.homeTeamId === userTeamId ? g.homeScore! > g.awayScore! : g.awayScore! > g.homeScore!));
  if (!playoff) results.push(won);
  const streak = (w: boolean) => {
    let k = 0;
    for (let i = results.length - 1; i >= 0 && results[i] === w; i--) k++;
    return k;
  };
  const regularSeasonGames = season.schedule.filter((g) => g.homeTeamId === userTeamId || g.awayTeamId === userTeamId).length;
  const record = { wins: results.filter(Boolean).length, losses: results.filter((r) => !r).length };

  // Turnovers: the coach's players' interceptions and lost fumbles, and the other side's
  const giveaways = (side: (id: string) => boolean) => Object.entries(stats).reduce((s, [id, st]) => (side(id) ? s + st.interceptionsThrown + st.fumblesLost : s), 0);
  const turnoversLost = giveaways((id) => !!mine(id));
  const takeaways = giveaways((id) => theirIds.has(id));
  const ballHawk = [...played].sort((a, b) => statsOf(b).interceptionsCaught - statsOf(a).interceptionsCaught || statsOf(b).tackles - statsOf(a).tackles)[0];

  // The long touchdown, the big stat lines and the injury
  const longPlay = game.eventLog
    .filter((e) => e.snapTeamId === userTeamId && e.scoreType === 'TOUCHDOWN' && !e.isTurnover && !e.penalty && e.yardsGained >= 50)
    .sort((a, b) => b.yardsGained - a.yardsGained)[0];
  const longPlayer = mine(longPlay?.receiverPlayerId ?? longPlay?.ballCarrierPlayerId);
  const tds = (p: Player) => statsOf(p).rushTDs + statsOf(p).receivingTDs + statsOf(p).passTDs;
  const big = played.filter((p) => statsOf(p).rushYards >= 200 || statsOf(p).passYards >= 300 || tds(p) >= 4).sort((a, b) => tds(b) - tds(a))[0];
  const defense = played.filter((p) => statsOf(p).sacks >= 3 || statsOf(p).interceptionsCaught >= 2 || statsOf(p).tackles >= 12).sort((a, b) => statsOf(b).tackles - statsOf(a).tackles)[0];
  const hurt = game.eventLog.find((e) => e.injury?.teamId === userTeamId && mine(e.injury.playerId)?.depthChartTier === 1);
  const hurtPlayer = mine(hurt?.injury?.playerId);

  // The roster: who's out, the quarterback, the young starters, a freshman star, a senior to send off
  const available = (p: Player) => p.condition.injuryStatus === 'HEALTHY' && p.academics.isEligible;
  const starters = team.roster.filter((p) => p.depthChartTier === 1);
  const qbs = team.roster.filter((p) => p.position === 'QB').sort((a, b) => a.depthChartTier - b.depthChartTier || (a.depthOrder ?? 99) - (b.depthOrder ?? 99));
  const starterQb = qbs.find((p) => p.depthChartTier === 1);
  const backupQb = starterQb && !available(starterQb) ? qbs.find((p) => p !== starterQb && available(p)) : undefined;
  const youngStarters = starters.filter((p) => p.classYear === 'Freshman' || p.classYear === 'Sophomore');
  const impact = (p: Player) => statsOf(p).rushYards + statsOf(p).receivingYards + statsOf(p).passYards / 2 + statsOf(p).tackles * 10 + tds(p) * 30;
  const freshman = played.filter((p) => p.classYear === 'Freshman' && (statsOf(p).rushYards + statsOf(p).receivingYards >= 100 || statsOf(p).tackles >= 8 || tds(p) >= 2)).sort((a, b) => impact(b) - impact(a))[0];
  const senior = played.filter((p) => p.classYear === 'Senior').sort((a, b) => impact(b) - impact(a))[0];
  const isProspect = (p: Player) => (p.classYear === 'Junior' || p.classYear === 'Senior') && p.recruiting.starRating >= 4 && p.depthChartTier === 1;
  const starred = (p: Player) => !!stats[p.id] && (statsOf(p).rushYards + statsOf(p).receivingYards + statsOf(p).passYards / 2 >= 80 || statsOf(p).tackles >= 7);
  const prospect = gameBall && isProspect(gameBall) ? gameBall : starters.filter((p) => isProspect(p) && starred(p)).sort((a, b) => b.overallRating - a.overallRating)[0];
  const committed = team.roster.find(
    (p) => (p.classYear === 'Senior' || p.classYear === 'Junior') && !!p.recruiting.committedCollege && p.recruiting.committedWeek === week && !p.recruiting.isNationalLetterOfIntentSigned
  );

  // The coach's choices: another offense than usual, an all-out defense, a fiery speech
  const plan = game.offensiveGamePlan?.[userTeamId];
  const focus = focusFromCall(game.defensiveGamePlan?.[userTeamId]);
  const speech = TALKS.find((t) => t.id === game.pregameTalks?.[userTeamId] && t.phase === 'PRE');

  // The season around it: next week's opponent, the district race, how tough the schedule has been
  const teamOf = (id: string) => season.teams.find((t) => t.id === id);
  const nextGame = season.schedule
    .filter((g) => g.week > week && g.homeScore === undefined && (g.homeTeamId === userTeamId || g.awayTeamId === userTeamId))
    .sort((a, b) => a.week - b.week)[0];
  const nextTeam = nextGame && teamOf(nextGame.homeTeamId === userTeamId ? nextGame.awayTeamId : nextGame.homeTeamId);
  const thisGame = season.schedule.find((g) => g.gameId === game.gameId);
  const districtGame = !playoff && !!thisGame?.isDistrictGame;
  const districtPlayed = season.schedule.filter((g) => g.isDistrictGame && g.homeScore !== undefined && g.gameId !== game.gameId && (g.homeTeamId === userTeamId || g.awayTeamId === userTeamId)).length;
  const counted = thisGame?.homeScore !== undefined;
  // District records with this game counted (the store records a live game after the post-game, a simmed one before)
  const dWins = (t: Team) => t.record.districtWins + (districtGame && !counted && ((t.id === userTeamId && won) || (t.id === opponent.id && !won)) ? 1 : 0);
  const dLosses = (t: Team) => t.record.districtLosses + (districtGame && !counted && ((t.id === userTeamId && !won) || (t.id === opponent.id && won)) ? 1 : 0);
  const left = (id: string, afterThisGame: boolean) =>
    season.schedule.filter((g) => g.isDistrictGame && g.homeScore === undefined && (g.homeTeamId === id || g.awayTeamId === id) && !(afterThisGame && g.gameId === game.gameId)).length;
  // Clinched: fewer than `spots` other teams can still reach the coach's district wins (ties count against him)
  const clinched = (spots: number, after: boolean) => {
    const me = season.districtTeams.find((t) => t.id === userTeamId);
    if (!me) return false;
    const myWins = after ? dWins(me) : me.record.districtWins;
    const others = season.districtTeams.filter((t) => t.id !== userTeamId);
    return others.filter((t) => (after ? dWins(t) : t.record.districtWins) + left(t.id, after) >= myWins).length < spots;
  };
  const districtTitle = districtGame && won && clinched(1, true) && !clinched(1, false);
  const playoffSpot = districtGame && won && season.finishSpots > 0 && clinched(season.finishSpots, true) && !clinched(season.finishSpots, false);
  const meNow = season.districtTeams.find((t) => t.id === userTeamId);
  const behind = !!meNow && season.districtTeams.some((t) => t.id !== userTeamId && dWins(t) > dWins(meNow));
  const opponentsPlayed = season.schedule
    .filter((g) => (g.homeScore !== undefined || g.gameId === game.gameId) && (g.homeTeamId === userTeamId || g.awayTeamId === userTeamId))
    .map((g) => teamOf(g.homeTeamId === userTeamId ? g.awayTeamId : g.homeTeamId))
    .filter((t): t is Team => !!t);
  const oppWins = opponentsPlayed.reduce((s, t) => s + t.record.wins, 0);
  const oppGames = opponentsPlayed.reduce((s, t) => s + t.record.wins + t.record.losses, 0);

  return {
    teamName: team.name,
    opponentName: opponent.name,
    won,
    ours,
    theirs,
    margin: Math.abs(ours - theirs),
    score: `${ours}-${theirs}`,
    week,
    playoff,
    record,
    gamesPlayed: results.length,
    regularSeasonGames,
    rivalry: season.rivalry,
    homecoming: !playoff && season.homecoming,
    seniorNight: !playoff && season.seniorNight,
    opener: !playoff && results.length === 1,
    firstSeasonHere: season.firstSeasonHere,
    playoffRound: season.playoffRound,
    nextRound: season.nextRound,
    titleGame: playoff && season.titleGame,
    districtTitle,
    playoffSpot,
    overtime: !!game.overtime || game.eventLog.some((e) => e.quarter === 'OT'),
    late,
    halftimeSwing,
    blewTenPointLead,
    changedPlanAtHalftime,
    ourRank: season.ourRank,
    theirRank: season.theirRank,
    favored: season.favored,
    winStreak: playoff ? 0 : streak(true),
    lossStreak: playoff ? 0 : streak(false),
    fourthDown,
    turnoversLost,
    takeaways,
    ballHawk: ballHawk && (statsOf(ballHawk).interceptionsCaught > 0 || statsOf(ballHawk).tackles > 0) ? ballHawk : undefined,
    ballHawkPicks: ballHawk ? statsOf(ballHawk).interceptionsCaught : 0,
    penalties: game.eventLog.filter((e) => e.penalty?.teamId === userTeamId).length,
    weather: game.weather,
    carries: played.reduce((s, p) => s + statsOf(p).rushAttempts, 0),
    longTd: longPlay && longPlayer ? { player: longPlayer, yards: longPlay.yardsGained } : undefined,
    bigLine: big ? { player: big, line: gameLine(statsOf(big)) } : undefined,
    defStar: defense ? { player: defense, line: gameLine(statsOf(defense)) } : undefined,
    kick,
    injury: hurt && hurtPlayer ? { player: hurtPlayer, when: QUARTER_WORDS[String(quarterOf(hurt))] ?? 'tonight' } : undefined,
    backupQb: backupQb && starterQb ? { backup: backupQb, starter: starterQb } : undefined,
    startersOut: starters.filter((p) => !available(p)).length,
    offensePlan: plan && plan !== team.schemeOffense ? { name: OFFENSE_NAMES[plan], usual: OFFENSE_NAMES[team.schemeOffense], theirDefense: DEFENSE_NAMES[opponent.schemeDefense] } : undefined,
    defensePlan: focus !== 'BALANCED' ? FOCUS_NAMES[focus] : undefined,
    fierySpeech: !!speech && (speech.family === 'MOMENTUM' || !!speech.risky),
    gameBall,
    gameBallLine,
    prospect,
    commitment: committed ? { player: committed, college: committed.recruiting.committedCollege! } : undefined,
    youngStarters,
    freshmanStar: freshman ? { player: freshman, line: gameLine(statsOf(freshman)) } : undefined,
    senior: senior && impact(senior) > 0 ? { player: senior, line: gameLine(statsOf(senior)) } : undefined,
    next: nextTeam ? { name: nextTeam.name, record: `${nextTeam.record.wins}-${nextTeam.record.losses}`, offense: OFFENSE_NAMES[nextTeam.schemeOffense] } : undefined,
    district: districtGame && meNow ? { record: `${dWins(meNow)}-${dLosses(meNow)}`, behind, gameNumber: districtPlayed + 1 } : undefined,
    toughSchedule: oppGames >= 6 && oppWins / oppGames >= 0.6
  };
}
