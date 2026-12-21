import type { FeederOutcome, FeederProspect, Player, Position, Team } from '../types/game';
import { DEPTH_TEMPLATE, depthGroup } from './depthChart';
import { PositionNeed } from './teamNeeds';
import { currentCommitment } from './feederEngine';

/** The roster as seats: one box per roster spot at each position. Computed from the roster; nothing is saved. */

export type SeatKind = 'back' | 'commit' | 'open' | 'here' | 'signed' | 'walk';

export interface Seat {
  kind: SeatKind;
  rating?: number; // open: the leaving senior's (struck through)
  grade?: string; // commit: potential as the coach knows it
  id?: string; // the player or prospect in it
}

export interface SeatRow {
  position: Position;
  starters: Seat[];
  bench: Seat[];
}

const seatRow = (position: Position, list: Seat[]): SeatRow => {
  const { starters } = DEPTH_TEMPLATE[position];
  return { position, starters: list.slice(0, starters), bench: list.slice(starters) };
};

const commitsAt = (position: Position, teamId: string, prospects: FeederProspect[]) =>
  prospects.filter((p) => p.projectedPosition === position && currentCommitment(p, teamId)?.teamId === teamId);

/**
 * Next season's seats: who returns, who has committed, and the spots still open (with the ratings of the seniors
 * leaving them). `seniorsLeave` as in teamNeeds: false once this year's seniors are already gone. The starting tray
 * is the returning players in the coach's order (commitments never take a starting seat on their own).
 */
export function nextSeats(team: Team, need: PositionNeed, prospects: FeederProspect[], seniorsLeave: boolean): SeatRow {
  const { position } = need;
  const group = depthGroup(team.roster, position);
  const leaving = seniorsLeave ? group.filter((p) => p.classYear === 'Senior') : [];
  const staying = group.filter((p) => !leaving.includes(p));
  const back = (p: Player): Seat => ({ kind: 'back', rating: p.overallRating, id: p.id });
  const commits: Seat[] = commitsAt(position, team.id, prospects).map((p) => ({ kind: 'commit', grade: p.revealedPotential === 'UNKNOWN' ? undefined : p.revealedPotential, id: p.id }));
  const open: Seat[] = Array.from({ length: need.need }, (_, i) => ({ kind: 'open', rating: leaving[i]?.overallRating }));
  const size = DEPTH_TEMPLATE[position].starters;
  // A commitment is a roster seat; who starts is the coach's depth chart. The starting tray is the next season's
  // depth chart (the returning players in the coach's order); a job nobody returning can take shows as open
  const ordered = staying.map(back);
  const tray = ordered.slice(0, size);
  const holes = open.slice(0, Math.max(0, size - tray.length));
  return seatRow(position, [...tray, ...holes, ...ordered.slice(size), ...commits, ...open.slice(holes.length)]);
}

/** Who on the roster joined this year: the signees from the pipeline, and the walk-on freshmen who filled the rest. */
export function newcomerKinds(team: Team, year: number, outcomes: FeederOutcome[] | null): Map<string, 'signed' | 'walk'> {
  // The results of the last Signing Day are not in a save: after a reload nobody can be told apart, so nobody is marked
  if (!outcomes) return new Map();
  const signed = new Set(outcomes.filter((o) => o.outcome === 'JOINED' || o.outcome === 'JV_TEAM').map((o) => o.playerId));
  return new Map(team.roster.filter((p) => p.joinedYear === year).map((p) => [p.id, signed.has(p.id) ? 'signed' : 'walk']));
}

/** This season's seats: everyone on the roster, marked as already here, signed or a walk-on, and any empty spot. */
export function nowSeats(team: Team, position: Position, newcomers: Map<string, 'signed' | 'walk'>): SeatRow {
  const group = depthGroup(team.roster, position);
  const list: Seat[] = group.map((p) => ({ kind: newcomers.get(p.id) ?? 'here', rating: p.overallRating, id: p.id }));
  const empty = Math.max(0, DEPTH_TEMPLATE[position].roster - list.length);
  return seatRow(position, [...list, ...Array.from({ length: empty }, (): Seat => ({ kind: 'open' }))]);
}
