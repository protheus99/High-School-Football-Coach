import { NarrativeDilemma, Team, DilemmaChoice, Player } from '../types/game';
import { generateProceduralPlayer } from '../generators/rosterGenerator';
import { addToDepthChart, normalizeDepthChart, promoteToStarter } from './depthChart';
import { fillRosterBios } from './playerBio';
import { TEMPLATES, pick, starters } from './dilemmaTemplates';
import { HiredCoach } from './coachingStaff';
import { rulesForState } from './stateRules';
import { gameBallSkill } from './postGame';
import { playerMention } from '../utils/playerFormat';

// Design spec 12-13: weekly narrative dilemmas with Good / Compromise / Risky / Corrupt choices (library in dilemmaTemplates.ts)
const DILEMMA_CHANCE = 0.3; // not every week brings a crisis: about 3 weeks in 10
/** The boosters' envelope: only for a coach who ends a week nearly out of Coach Points, about one such week in four. */
export const BROKE_COACH_POINTS = 100;
const BROKE_TEMPLATE = 'BROKE_PROGRAM';
const BROKE_CHANCE = 0.25;
export const DILEMMA_COOLDOWN_WEEKS = 28; // with dozens of scenarios, none repeats within a season

/**
 * Picks this week's dilemma (if any): about 30% of weeks, never repeating a scenario used earlier
 * in the season. The academic check (every third week) takes priority when a starter is failing.
 */
export function generateWeeklyDilemma(week: number, userTeam: Team, recentTemplateIds: string[] = [], staff: HiredCoach[] = [], coachPoints = Infinity): NarrativeDilemma | null {
  const broke = coachPoints < BROKE_COACH_POINTS;
  const eligible = TEMPLATES
    .filter((t) => !recentTemplateIds.includes(t.id) && (broke || t.id !== BROKE_TEMPLATE))
    .map((t) => ({ template: t, subject: t.appliesTo(userTeam, week), coach: t.coach?.(staff) }))
    // A scenario about an assistant needs that assistant on the hired staff
    .filter((c) => c.subject !== null && (!c.template.coach || c.coach !== undefined));

  const forced = eligible.find((c) => c.template.id === 'GRADE_CRISIS');
  // The boosters notice an empty budget: their offer comes on its own odds, ahead of the week's ordinary roll
  const envelope = forced ? undefined : eligible.find((c) => c.template.id === BROKE_TEMPLATE);
  const tempted = envelope && Math.random() < BROKE_CHANCE ? envelope : undefined;
  if (!forced && !tempted && Math.random() > DILEMMA_CHANCE) return null;

  const chosen = forced ?? tempted ?? pick(eligible.filter((c) => c !== envelope));
  if (!chosen) return null;

  const player = chosen.subject === true ? undefined : (chosen.subject as Player);
  return {
    id: `dil_${chosen.template.id.toLowerCase()}_${week}`,
    templateId: chosen.template.id,
    weekTriggered: week,
    ...chosen.template.build(userTeam, week, player, chosen.coach)
  };
}

/**
 * Whether a saved dilemma still fits the hired staff. Older saves can hold one about an assistant nobody hired: it
 * stands only while it names one of yours (the bonuses scenario names nobody: any assistant will do).
 */
export function dilemmaFitsStaff(dilemma: NarrativeDilemma, staff: HiredCoach[]): boolean {
  if (!TEMPLATES.find((t) => t.id === dilemma.templateId)?.coach) return true;
  if (dilemma.templateId === 'STAFF_STIPEND') return staff.length > 0;
  return staff.some((c) => dilemma.scenario.includes(c.name));
}

const clampMeter = (value: number) => Math.min(100, Math.max(0, value));

/** A Rating change as stacked chevrons: 1-2 points one, 3-4 two, 5 or more three (negative for a loss). */
export type ChevronLevel = -3 | -2 | -1 | 0 | 1 | 2 | 3;
export function chevronLevel(points: number): ChevronLevel {
  const n = Math.abs(points);
  const level = n === 0 ? 0 : n <= 2 ? 1 : n <= 4 ? 2 : 3;
  return (Math.sign(points) * level) as ChevronLevel;
}

export interface ChoiceEffects {
  rating: number; // the combined Rating change, in whole points
  ratingLevel: ChevronLevel;
  coachPoints: number; // ₡ gained (+) or spent (-)
  fridayEdge: number; // the next game's edge (+) or handicap (-), in team-rating points
  gains: string[];
  losses: string[];
  investigationRisk: boolean;
}

/**
 * What a choice does, as the player sees it: the combined Rating change (the four background meters stay hidden),
 * Coach Points, and the visible gains and losses for players, with any investigation risk flagged. The choice's
 * tier is never shown.
 */
export function dilemmaChoiceEffects(choice: DilemmaChoice, userTeam: Team): ChoiceEffects {
  const { impact } = choice;
  const name = (id: string) => {
    const p = userTeam.roster.find((pl) => pl.id === id);
    return p ? playerMention(p) : 'A player';
  };
  // Rating is the average of the four background meters
  const rating = Math.round((impact.schoolBoardTrustDelta + impact.boosterApprovalDelta + impact.lockerRoomDisciplineDelta + impact.complianceScoreDelta) / 4);
  const gains: string[] = [];
  const losses: string[] = [];
  const availability = impact.playerAvailabilityOverride;
  if (availability) (availability.isEligible ? gains : losses).push(`${name(availability.playerId)} ${availability.isEligible ? 'stays eligible' : 'ruled ineligible'}`);
  if (impact.promoteToStarterPlayerId) gains.push(`${name(impact.promoteToStarterPlayerId)} starts`);
  if (impact.addTransfer) gains.push(`Transfer ${impact.addTransfer.position} (${impact.addTransfer.overallRating}) joins`);
  const grades = impact.gpaChanges ?? [];
  if (grades.length > 0) {
    const up = grades[0].amount > 0;
    const who = grades.length === 1 ? `${name(grades[0].playerId)} grades` : `Grades for ${grades.length} players`;
    (up ? gains : losses).push(`${who} ${up ? 'up' : 'down'}`);
  }
  impact.exposurePlayerIds?.forEach((id) => gains.push(`${name(id)} college exposure +1`));
  if (impact.skillBoostPlayerIds?.length) gains.push(impact.skillBoostPlayerIds.length === 1 ? `${name(impact.skillBoostPlayerIds[0])} +1 skill` : `${impact.skillBoostPlayerIds.length} young starters +1 skill`);
  if (impact.sidelinePlayer) {
    const w = impact.sidelinePlayer.weeks;
    losses.push(`${name(impact.sidelinePlayer.playerId)} out ${w} ${w === 1 ? 'game' : 'games'}`);
  }
  if (impact.removePlayerId) losses.push(`${name(impact.removePlayerId)} leaves the program`);
  if (impact.injuryRisk) losses.push(`${Math.round(impact.injuryRisk.chance * 100)}% chance a starter is hurt ${impact.injuryRisk.weeks} wk`);
  if (impact.coachGamesOut) losses.push(`You miss ${impact.coachGamesOut} ${impact.coachGamesOut === 1 ? 'game' : 'games'}`);
  losses.push(...(impact.plainLosses ?? []));
  const investigationRisk = impact.complianceScoreDelta <= -10;
  if (investigationRisk) losses.push('⚠ Investigation risk');
  return { rating, ratingLevel: chevronLevel(rating), coachPoints: impact.coachPointsDelta ?? 0, fridayEdge: impact.fridayEdgeDelta ?? 0, gains, losses, investigationRisk };
}

export function executeDilemmaDecision(userTeam: Team, choice: DilemmaChoice, retiredNumbers: ReadonlySet<number> = new Set()): void {
  const meters = userTeam.programMeters;
  meters.schoolBoardTrust = clampMeter(meters.schoolBoardTrust + choice.impact.schoolBoardTrustDelta);
  meters.boosterApproval = clampMeter(meters.boosterApproval + choice.impact.boosterApprovalDelta);
  meters.lockerRoomDiscipline = clampMeter(meters.lockerRoomDiscipline + choice.impact.lockerRoomDisciplineDelta);
  meters.complianceScore = clampMeter(meters.complianceScore + choice.impact.complianceScoreDelta);

  const { playerAvailabilityOverride, sidelinePlayer, promoteToStarterPlayerId, addTransfer, injuryRisk, removePlayerId, gpaChanges, fridayEdgeDelta } = choice.impact;
  // An edge (or handicap) for the next game, used up when it is played
  if (fridayEdgeDelta) userTeam.fridayEdge = Math.max(-3, Math.min(3, (userTeam.fridayEdge ?? 0) + fridayEdgeDelta));
  const findPlayer = (id: string) => userTeam.roster.find((p) => p.id === id);

  if (playerAvailabilityOverride) {
    const ply = findPlayer(playerAvailabilityOverride.playerId);
    if (ply) ply.academics.isEligible = playerAvailabilityOverride.isEligible;
  }

  // Study hall and tutoring raise grades; 2.0 is the "No Pass, No Play" line
  gpaChanges?.forEach(({ playerId, amount }) => {
    const ply = findPlayer(playerId);
    if (!ply) return;
    ply.academics.gpa = Math.min(4, Math.max(1.2, Number((ply.academics.gpa + amount).toFixed(2))));
    ply.academics.isEligible = ply.academics.gpa >= rulesForState(userTeam.state).academics.minimumGpa;
  });

  if (sidelinePlayer) {
    const ply = findPlayer(sidelinePlayer.playerId);
    if (ply) {
      ply.condition.injuryStatus = 'DINGED';
      ply.condition.injuryWeeksRemaining = Math.max(ply.condition.injuryWeeksRemaining, sidelinePlayer.weeks);
      // A suspension counts games, not weeks: it only runs down in weeks the team plays (a medical hold heals with time)
      if (!sidelinePlayer.medical) ply.condition.isSuspended = true;
    }
  }

  if (promoteToStarterPlayerId) promoteToStarter(userTeam.roster, promoteToStarterPlayerId);

  if (addTransfer) {
    const classYear = Math.random() < 0.5 ? 'Junior' : 'Sophomore';
    // Roll until the transfer lands near the advertised rating (3-4 star rolls are common enough)
    let transfer = generateProceduralPlayer(addTransfer.position, classYear, 1);
    for (let tries = 0; tries < 200 && Math.abs(transfer.overallRating - addTransfer.overallRating) > 2; tries++) {
      transfer = generateProceduralPlayer(addTransfer.position, classYear, 1);
    }
    const [firstName, ...rest] = addTransfer.name.split(' ');
    transfer.firstName = firstName;
    transfer.lastName = rest.join(' ');
    userTeam.roster.push(transfer);
    fillRosterBios(userTeam.roster, retiredNumbers); // his number: unique on the roster, never a retired one
    addToDepthChart(userTeam.roster, transfer); // joins without reshuffling the coach's order
  }

  // The coach talks a player up (college exposure), or credits young players' growth (+1 to a key skill)
  choice.impact.exposurePlayerIds?.forEach((id) => {
    const ply = findPlayer(id);
    if (ply) ply.recruiting.exposure = (ply.recruiting.exposure ?? 0) + 1;
  });
  choice.impact.skillBoostPlayerIds?.forEach((id) => {
    const ply = findPlayer(id);
    if (!ply) return;
    const skill = gameBallSkill(ply);
    ply.attributes[skill] = Math.min(99, ply.attributes[skill] + 1);
  });

  if (removePlayerId && userTeam.roster.some((p) => p.id === removePlayerId)) {
    userTeam.roster = userTeam.roster.filter((p) => p.id !== removePlayerId);
    normalizeDepthChart(userTeam.roster); // the next player in the coach's order fills his slot
  }

  if (injuryRisk && Math.random() < injuryRisk.chance) {
    const victim = pick(starters(userTeam));
    if (victim) {
      victim.condition.injuryStatus = 'MODERATE';
      victim.condition.injuryWeeksRemaining = Math.max(victim.condition.injuryWeeksRemaining, injuryRisk.weeks);
    }
  }
}
