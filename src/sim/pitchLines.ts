import { PitchTopic } from '../types/game';
import { ContactAction } from './feederEngine';
import type { PitchOutcome } from './recruitingPitch';

// Reaction wording for the pitch (Phase 6). Headlines are 5-6 words per outcome; quotes vary by topic and outcome,
// a scene line varies by contact, and a repeat adds a hint (never a label). Picked by a seed from prospect and week.

export const OUTCOME_HEADLINES: Record<PitchOutcome, string[]> = {
  LIT_UP: ['His face lit right up', 'This is what he wanted', 'He leaned in and listened'],
  INTERESTED: ['He liked what he heard', 'That got him thinking', 'He is clearly interested'],
  MIXED: ['Some interest, some doubts', 'He nodded, but not quickly', 'A mixed reaction'],
  DIDNT_BUY: ["He didn't buy it", 'That did not land well', 'He wanted to hear more'],
  SHRUGGED: ['He shrugged it off', 'That was not what mattered', 'Not his big concern']
};

export const OUTCOME_TONE: Record<PitchOutcome, 'good' | 'fair' | 'poor'> = { LIT_UP: 'good', INTERESTED: 'good', MIXED: 'fair', DIDNT_BUY: 'poor', SHRUGGED: 'fair' };

const QUOTES: Record<PitchTopic, Record<PitchOutcome, string[]>> = {
  PLAYING_TIME: {
    LIT_UP: [
      '"A real chance to start? That is exactly what I have been looking for."',
      '"I just want to be on the field. Tell me more about the depth chart."',
      '"If I can earn a starting job as a sophomore, I am all ears."',
      '"My parents asked me one thing: will he play? This answers it."',
      '"Nobody else has been this straight with me about snaps."'
    ],
    INTERESTED: [
      '"I like that there is a spot to compete for."',
      '"Playing time matters to me. It sounds like I would get a fair look."',
      '"If I work for it, I can see myself in that lineup."',
      '"That is encouraging. I will think about the roster."',
      '"I would want to see how the depth chart shakes out, but that sounds good."'
    ],
    MIXED: [
      '"There are some good players ahead of me, though."',
      '"I would be competing hard. I am not sure how I feel about that."',
      '"A shot is a shot, but I was hoping for more."',
      '"I would have to wait my turn, right?"',
      '"I can wait a year. Maybe."'
    ],
    DIDNT_BUY: [
      '"Honestly, it looks crowded at my position."',
      '"I do not want to sit for two years."',
      '"The depth chart worries me. I need to play."',
      '"Can you really promise me snaps? I am not sure."',
      '"I was hoping to hear a plan for me, not a long wait."'
    ],
    SHRUGGED: [
      '"I will play anywhere. Snaps are not my big thing."',
      '"That is fine, but it is not what I am deciding on."',
      '"Okay. What else can you tell me about the school?"',
      '"I figure I will earn it. Something else matters more to me."',
      '"Sure, sure. That is not really what I care about."'
    ]
  },
  WINNING: {
    LIT_UP: [
      '"I want to play for a winner. That is what I love to hear."',
      '"Championships are the whole point for me."',
      '"Your record speaks for itself. I want to be part of that."',
      '"Winning is everything to me. Keep going."',
      '"Friday nights like that? Sign me up."'
    ],
    INTERESTED: [
      '"Good record. That matters to me."',
      '"I like a team that expects to win."',
      '"The program has been trending the right way, hasn\'t it?"',
      '"That is a strong tradition. I am listening."',
      '"I want to be on a team that goes deep in the playoffs."'
    ],
    MIXED: [
      '"You are getting there. Not quite where I want it yet."',
      '"There have been good years and bad years, right?"',
      '"I like the direction. I want to see more wins."',
      '"It is a decent program. Not the best one I have seen."',
      '"Let me see how the season goes."'
    ],
    DIDNT_BUY: [
      '"I wanted to hear about titles, and that is not there yet."',
      '"I am looking for a winner, honestly."',
      '"Other schools have better results right now."',
      '"The record does not wow me."',
      '"I need to know you can win before I commit."'
    ],
    SHRUGGED: [
      '"Winning is nice, but it is not my main thing."',
      '"I care more about other stuff, to be honest."',
      '"Cool. Is there anything about the school itself?"',
      '"I am not picking a school by the trophy case."',
      '"The record is fine. I am more curious about the people."'
    ]
  },
  ACADEMICS: {
    LIT_UP: [
      '"My mom will love this. School comes first at home."',
      '"A real study hall? That is what we have been asking about."',
      '"I want to go to college. This helps a lot."',
      '"Good grades matter a ton to my family."',
      '"A school that takes tutoring seriously? That is huge."'
    ],
    INTERESTED: [
      '"Good to know the grades are looked after."',
      '"That is a plus. I do not want to fall behind."',
      '"A school that pushes the books too, I like that."',
      '"My parents will like to hear about the tutoring."',
      '"That sounds solid. Academics count for me."'
    ],
    MIXED: [
      '"It is okay. I was hoping for a bit more help."',
      '"Decent, I guess. I would want to see the study plan."',
      '"The school is fine. Not special on that front."',
      '"My parents have a few questions about it."',
      '"I will ask around about the classes."'
    ],
    DIDNT_BUY: [
      '"My family is worried about the grades there."',
      '"I need real academic support, and I am not sure it is there."',
      '"That does not sound like enough to keep my GPA up."',
      '"I wanted to hear about tutoring. That was thin."',
      '"We will look at schools with stronger classrooms."'
    ],
    SHRUGGED: [
      '"I do fine in class. That is not my worry."',
      '"Grades are fine. What about the football side?"',
      '"Sure, school is school. What else?"',
      '"That is not what I am deciding on."',
      '"Okay. I care about other things more."'
    ]
  },
  HOME: {
    LIT_UP: [
      '"I want to stay near home. That means everything."',
      '"My friends are here. My family is here. This is it."',
      '"Playing in front of my own neighborhood? Yes."',
      '"I never wanted to leave. Thank you for saying that."',
      '"Home is the whole reason I am listening."'
    ],
    INTERESTED: [
      '"Being close to home is a big plus."',
      '"I like that my family can come to every game."',
      '"It is nice to stay in the community."',
      '"I would not have to move. That helps."',
      '"My family would be thrilled to have me close."'
    ],
    MIXED: [
      '"It is a bit of a drive for my parents."',
      '"Not exactly next door, but not far."',
      '"I would miss my school friends."',
      '"The distance is fine. I just wish it was closer."',
      '"We would have to work out the rides."'
    ],
    DIDNT_BUY: [
      '"It is too far from home for my family."',
      '"My parents do not want me switching schools."',
      '"I would rather stay where I am."',
      '"My friends are at my own school. That matters."',
      '"I do not think we are ready to move."'
    ],
    SHRUGGED: [
      '"I do not mind where I play."',
      '"Home is fine. I am thinking about other things."',
      '"The distance is not a thing for me."',
      '"Okay. What else is there to know?"',
      '"I can go anywhere. Tell me about the team."'
    ]
  }
};

const SCENES: Record<ContactAction, string[]> = {
  TEXT: ['A quick reply came back.', 'He answered right away.', 'The reply took a minute.'],
  EMAIL: ['The email got a long answer.', 'A thoughtful reply came by email.', 'He wrote back that evening.'],
  CALL: ['On the phone, he took his time.', 'The call ran a little long.', 'He talked it over on the call.'],
  VISIT: ['At the kitchen table, the family listened.', 'The visit went to the porch and stayed there.', 'His parents sat in on the visit.'],
  INVITE: ['On campus, he looked around while you talked.', 'During the game night visit, he was listening.', 'He toured the field and asked questions.'],
  WINE_AND_DINE: ['Over dinner, the whole family joined in.', 'The family dinner got lively.', 'Dinner with the family went long.']
};

const REPEAT_HINTS = ['You have talked about this before.', 'He has heard this one a few times now.', 'This was not new to him.', 'Maybe try a different angle.'];

/** A small string hash, so the same prospect and week always pick the same line. */
function seed(...parts: (string | number)[]): number {
  let h = 2166136261;
  for (const c of parts.join('|')) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return h;
}

const pick = <T,>(list: T[], n: number): T => list[n % list.length];

export interface PitchText {
  headline: string;
  scene: string;
  quote: string;
  hint?: string;
}

export function pitchText(prospectId: string, week: number, topic: PitchTopic, outcome: PitchOutcome, action: ContactAction, repeat: number): PitchText {
  const n = seed(prospectId, week, topic, action);
  return {
    headline: pick(OUTCOME_HEADLINES[outcome], n),
    scene: pick(SCENES[action], n >>> 3),
    quote: pick(QUOTES[topic][outcome], n >>> 6),
    ...(repeat > 0 && { hint: pick(REPEAT_HINTS, (n >>> 9) + repeat) })
  };
}

/** How many quote lines exist (the plan asks for about 120 with scenes and hints). */
export const LINE_COUNT = Object.values(QUOTES).reduce((s, o) => s + Object.values(o).reduce((t, l) => t + l.length, 0), 0) + Object.values(SCENES).reduce((s, l) => s + l.length, 0) + Object.values(OUTCOME_HEADLINES).reduce((s, l) => s + l.length, 0) + REPEAT_HINTS.length;
