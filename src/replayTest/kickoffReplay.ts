// The kickoff the match field plays before a snap (the game puts its kickoffs in the scoring play's line, not a snap of
// their own).
import { GameSimulationState, PlayConcept, PlayEvent } from '../types/game';
import { shortName } from '../utils/shortName';

/**
 * PLAYTEST: the kickoff before this snap, if there was one: the game's first snap, the first of the second half, or
 * the snap after a score (the game adds its kickoff to the scoring play's line: "Lewis returns the kickoff 26 yds to
 * the 32", or a touchback). High school overtime has no kickoffs. The kicking team kicks from its 40 (its 20 after a
 * safety); the return ends where the game spotted the ball for this snap. A fumbled return is the kicking team's ball:
 * it has this snap, from where it recovered.
 */
export function kickoffBefore(ev: PlayEvent, prev: PlayEvent | null, state: GameSimulationState): PlayEvent | null {
  if (ev.quarter === 'OT' || ev.snapQuarter === 'OT' || ev.isTry) return null;
  const text = prev?.textCommentary ?? '';
  // (a kickoff's own words: a punt into the end zone is "for a touchback" too, and is never followed by a kickoff)
  const afterScore = prev?.playConcept !== 'PUNT' && /returns the kickoff|Kickoff by \S+ sails into the end zone|FUMBLES the kickoff/.test(text);
  const opening = !prev;
  const secondHalf = !!prev && prev.snapQuarter !== undefined && Number(prev.snapQuarter) <= 2 && Number(ev.snapQuarter ?? ev.quarter) >= 3;
  if (!afterScore && !opening && !secondHalf) return null;
  const [home, away] = [state.homeTeam, state.awayTeam];
  const fumbled = afterScore && /FUMBLES the kickoff/.test(text);
  const snapping = ev.snapTeamId === home.id ? home : away;
  const receiving = fumbled ? (snapping === home ? away : home) : snapping;
  const kicking = receiving === home ? away : home;
  // The free kick after a safety comes from the kicking team's 20 (the halftime kickoff from the 40, as always)
  const kickSpot = afterScore && prev?.scoreType === 'SAFETY' && !/HALFTIME\./.test(text) ? 20 : 40;
  // Where the return ends, from the kicking team's goal line: the receiving team's snap, or the kicking team's after a fumble
  const end = fumbled ? ev.snapYardLine ?? 60 : 100 - (ev.snapYardLine ?? 25);
  const spot = 100 - end; // the receiving team's yard line there
  const k = kicking.roster.find((p) => p.position === 'K');
  const ret = afterScore ? text.match(/ (\S+) (?:returns the kickoff (\d+) yds|FUMBLES the kickoff)/) : null;
  const touchback = afterScore ? /touchback/.test(text) && !fumbled : spot === 20;
  // (the game's kickoff returner is a running back; with no line from the game, its first one)
  const returner = ret ? receiving.roster.find((p) => p.lastName === ret[1]) : receiving.roster.filter((p) => p.position === 'RB').sort((a, b) => a.depthChartTier - b.depthChartTier)[0];
  const who = returner ? `${returner.position} ${returner.lastName}` : 'The returner';
  const words =
    `${k ? `K ${k.lastName}` : 'The kicker'} kicks off.` +
    (touchback ? ' Touchback.' : fumbled ? ` ${who} fumbles it, ${shortName(kicking)} recovers.` : returner ? ` ${who} returns it ${ret?.[2] ? `${ret[2]} yds` : `to the ${spot}`}.` : '');
  return {
    playId: `ko-${ev.playId}`, quarter: ev.quarter, snapQuarter: ev.snapQuarter, clockTimeRemainingSeconds: ev.clockTimeRemainingSeconds,
    snapTeamId: kicking.id, snapYardLine: kickSpot, snapDown: 1, snapDistance: 10, down: 1, distance: 10, yardLine: fumbled ? end : spot,
    possessionTeamId: fumbled ? kicking.id : receiving.id, playConcept: 'KICKOFF' as PlayConcept,
    yardsGained: end - kickSpot, // the return ends this far from the kick spot (the kicking team's view)
    isTurnover: fumbled, ...(fumbled && { turnoverType: 'KICKOFF_FUMBLE' as const }), isScore: false, textCommentary: words, isLeverageMoment: false
  } as PlayEvent;
}
