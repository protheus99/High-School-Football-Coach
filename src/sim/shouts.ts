import type { GameSimulationState } from '../types/game';
import { NO_EFFECT, TalkEffect, talkEffect as speechEffect } from './talks';

// ---------------------------------------------------------------------------
// Shout (#90): two quick sideline calls a game, free, each with a good and a bad side. About a third to a half of a
// speech, except the two strong ones (Take a shot downfield, Hit somebody), doubled after a 1,200-game test: two calls
// then add about two points and five win-rate points a game. Only for SHOUT_SNAPS snaps (both teams' snaps counted, so about six of the coach's own plays).
// The computer coach never calls one: only startShout, run from the coach's button, ever sets state.shout.
// The engine already asks talkEffect(state, teamId); this file wraps it so the engine needs one changed import.
// ---------------------------------------------------------------------------

export const SHOUTS_PER_GAME = 2;
export const SHOUT_SNAPS = 12;
const CAP = 12; // no combined number may pass the biggest speech (BIG_PLAY is 10)

export interface Shout {
  id: string;
  label: string; // the button
  gains: string[]; // shown on the choice card ("▲ ...")
  costs: string[]; // ("▼ ...")
  effect: TalkEffect;
}

const fx = (e: Partial<TalkEffect>): TalkEffect => ({ ...NO_EFFECT, ...e });

export const SHOUTS: Shout[] = [
  { id: 'CONSERVATIVE', label: 'Go conservative', gains: ['▲ Fewer giveaways', '▲ Clock runs'], costs: ['▼ Fewer big plays'], effect: fx({ ballSecurity: -2, tempo: 1.15, explosive: -2 }) },
  { id: 'DEEP_SHOT', label: 'Take a shot downfield', gains: ['▲ More big plays'], costs: ['▼ More giveaways'], effect: fx({ explosive: 8, pass: 2, ballSecurity: 3 }) },
  { id: 'SWARM', label: 'Wrap up and swarm', gains: ['▲ Fewer big plays against'], costs: ['▼ Softer defense'], effect: fx({ giveUpBig: -3, defense: -1 }) },
  { id: 'COMPOSURE', label: 'Keep your heads', gains: ['▲ Fewer penalties'], costs: ['▼ Less spark'], effect: fx({ preSnapFouls: 0.7, liveFouls: 0.7, offense: -1 }) },
  { id: 'HIT', label: 'Hit somebody', gains: ['▲ More takeaways'], costs: ['▼ More penalties'], effect: fx({ takeaways: 5, defense: 2, liveFouls: 2 }) },
  { id: 'DIG_IN', label: 'Dig in', gains: ['▲ Goal line and 3rd and short'], costs: ['▼ More big plays against'], effect: fx({ redZoneDefense: 3, shortYardage: 2, giveUpBig: 1.5 }) }
];

export const shoutById = (id: string | undefined): Shout | undefined => SHOUTS.find((a) => a.id === id);

/** Saved with the live game, so a resumed game keeps the count and the call that is running. */
export interface ShoutState {
  left: Record<string, number>; // teamId -> calls left
  active: Record<string, { id: string; startLog: number } | undefined>; // teamId -> the call running, and the log length when it started
}

export const newShoutState = (teamIds: string[]): ShoutState => ({
  left: Object.fromEntries(teamIds.map((t) => [t, SHOUTS_PER_GAME])),
  active: {}
});

export function shoutsLeft(state: GameSimulationState, teamId: string): number {
  return state.shout ? state.shout.left[teamId] ?? 0 : SHOUTS_PER_GAME; // a game that has not used one yet has no state: full count
}

export function activeShout(state: GameSimulationState, teamId: string): Shout | undefined {
  const a = state.shout?.active[teamId];
  return a && state.eventLog.length < a.startLog + SHOUT_SNAPS ? shoutById(a.id) : undefined;
}

/** Plays left on the running call (for the box's countdown); 0 when none runs. */
export function shoutSnapsLeft(state: GameSimulationState, teamId: string): number {
  const a = state.shout?.active[teamId];
  return a ? Math.max(0, a.startLog + SHOUT_SNAPS - state.eventLog.length) : 0;
}

/** Gives a call. Returns the same state when none is left, one already runs, or the id is unknown (never throws). */
export function startShout(state: GameSimulationState, teamId: string, id: string): GameSimulationState {
  if (!shoutById(id) || shoutsLeft(state, teamId) < 1 || activeShout(state, teamId)) return state;
  const cur = state.shout ?? newShoutState([state.homeTeam.id, state.awayTeam.id]);
  return {
    ...state,
    shout: {
      left: { ...cur.left, [teamId]: cur.left[teamId] - 1 },
      active: { ...cur.active, [teamId]: { id, startLog: state.eventLog.length } }
    }
  };
}

const MULTIPLIED: (keyof TalkEffect)[] = ['preSnapFouls', 'liveFouls', 'tempo'];

/** A speech and a call together: added numbers add, multipliers multiply, each kept inside the cap. */
export function combineEffects(a: TalkEffect, b: TalkEffect): TalkEffect {
  const out = { ...NO_EFFECT };
  (Object.keys(NO_EFFECT) as (keyof TalkEffect)[]).forEach((k) => {
    out[k] = MULTIPLIED.includes(k) ? a[k] * b[k] : Math.max(-CAP, Math.min(CAP, a[k] + b[k]));
  });
  return out;
}

/** What the engine asks for: the speech for this half plus the call that is running, if any. */
export function talkEffect(state: GameSimulationState, teamId: string): TalkEffect {
  const speech = speechEffect(state, teamId);
  const call = activeShout(state, teamId);
  return call ? combineEffects(speech, call.effect) : speech;
}
