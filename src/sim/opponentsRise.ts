// ---------------------------------------------------------------------------
// Opponents rise to the occasion. A long winning streak makes the coach's program the game everyone circles, and the
// playoffs bring out the best in whoever is still standing: the opponent plays up to three rating points better. It
// builds with the streak, and with every playoff round for a team that arrives on a run. Against a team of the same
// level those points are a real edge, so that is where most streaks end; a team already better than the coach's gets
// nothing. It works in the background (nothing on screen says so), the same in live and simmed games.
// It is for the coach's own team only: computer powerhouses already drift back toward their history every year.
// ---------------------------------------------------------------------------

export const RISE = {
  /** The most an opponent gains, in team-rating points. */
  maxEdge: 3,
  /** Straight wins (across seasons) before anyone takes notice, and where the streak alone brings the full edge. */
  streakFrom: 5,
  streakFull: 30,
  /** The first playoff round's part of the edge and the title game's, in full for a team on a run of `playoffRun` wins. */
  playoffRun: 10,
  playoffFirst: 0.4,
  playoffFinal: 0.8,
  /** An opponent this much better than the coach's team needs no lift; it fades from an even game down to here. */
  fadeGap: 3
};

/** Where the coach's next game sits in the playoffs: the round (0 for the first) and how many there are. */
export interface PlayoffStage {
  round: number;
  rounds: number;
}

const portion = (x: number) => Math.max(0, Math.min(1, x));

/** How much of the edge the next opponent gets (0 to 1). */
export function riseLevel(winRun: number, playoff: PlayoffStage | null): number {
  const streak = portion((winRun - RISE.streakFrom) / (RISE.streakFull - RISE.streakFrom));
  const progress = playoff && playoff.rounds > 1 ? portion(playoff.round / (playoff.rounds - 1)) : 1;
  const stage = playoff ? (RISE.playoffFirst + (RISE.playoffFinal - RISE.playoffFirst) * progress) * portion(winRun / RISE.playoffRun) : 0;
  return portion(streak + stage);
}

/** The opponent's edge in team-rating points. `gap`: the coach's team rating minus the opponent's. */
export const riseEdge = (level: number | undefined, gap: number) => (level ? RISE.maxEdge * level * portion((gap + RISE.fadeGap) / RISE.fadeGap) : 0);
