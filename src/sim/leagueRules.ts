import { estimatedClassRounds, leagueClassRules } from './classLeague';
import type { ClassRules } from './classRules';
import { fitRoundNames } from './classSeason';
import { bracketRoundNames, PlayoffRound } from './playoffEngine';
import { rulesForState, StateRules } from './stateRules';

// ---------------------------------------------------------------------------
// What the screens read about the coach's league: its class's own names (governing body, class, what it calls a
// district, the title game) on top of its state's game rules (academics, overtime, mercy rule: the states without
// their own borrow Texas').
// ---------------------------------------------------------------------------

type LeagueLike = { state?: string; className?: string; playoffRounds?: number } | null | undefined;

const GENERIC_ROUND_NOTE = 'Win and advance.';

export function rulesForLeague(league: LeagueLike): StateRules {
  const base = rulesForState(league?.state);
  const rules = leagueClassRules(league as never);
  if (!rules) return base;
  // The class's own round names ('Round of 32' ... 'Substate'), on the rounds its playoffs are expected to have; once the
  // field is set, the bracket carries its own (bracketRoundLabel)
  const count = league?.playoffRounds ?? estimatedClassRounds(rules);
  const names = fitRoundNames(rules.playoffs.rounds, count);
  const roundLabels = { ...base.playoffs.roundLabels };
  bracketRoundNames(count).forEach((round, i) => (roundLabels[round] = names[i]));
  return {
    ...base,
    governingBody: (rules.governingBody || base.governingBody) as StateRules['governingBody'],
    classification: rules.className,
    districtLabel: rules.districtLabel,
    playoffs: {
      ...base.playoffs,
      roundLabels,
      championshipTitle: rules.playoffs.championshipTitle,
      championshipVenue: rules.playoffs.championshipVenue ?? 'the state championship site',
      roundDescriptions: Object.fromEntries(Object.keys(base.playoffs.roundDescriptions).map((k) => [k, GENERIC_ROUND_NOTE])) as Record<PlayoffRound, string>
    }
  };
}

/** Standings places that are a guaranteed playoff spot in a district (the top N, the champion, or none for a ranking). */
export function leaguePlayoffSpots(league: LeagueLike): number {
  const rules = leagueClassRules(league as never);
  if (!rules) return 0;
  const p = rules.playoffs;
  if (p.format === 'DISTRICT_FINISH') return p.qualifiersPerDistrict ?? 2;
  return p.championsSeededFirst || p.format === 'SECTIONAL' ? 1 : 0;
}

function classQualifyText(rules: ClassRules): string {
  const { playoffs: p, districtLabel } = rules;
  const label = districtLabel.toLowerCase();
  const field = p.fieldSize ? ` The field is ${p.fieldSize} teams.` : '';
  const split =
    p.split === 'ENROLLMENT' && p.bracketNames.length > 1
      ? ` The qualifiers are split by enrollment into the ${p.bracketNames.join(' and ')} brackets.`
      : p.split === 'SELECT'
        ? ' Select and non-select schools play separate brackets.'
        : '';
  switch (p.format) {
    case 'DISTRICT_FINISH':
      return `The top ${p.qualifiersPerDistrict ?? 2} in each ${label} make the playoffs.${split}${field}`;
    case 'SECTIONAL':
      return `Each ${label} plays down to a champion, and the champions meet in the state rounds.`;
    case 'REGIONAL_SEEDED':
      return `Playoff regions seed their own brackets (${p.selection === 'DISTRICT_FINISH' ? `by ${label} finish` : 'by the power ranking'}), then the region winners meet statewide.${field}`;
    case 'FALLBACK':
      return `The best teams by rating play a short playoff.${field}`;
    default:
      return p.selection === 'WIN_THRESHOLD'
        ? `${p.winThreshold ?? 3} wins qualify, then wins and playoff points fill the field.${field}`
        : `A statewide ${p.selection === 'POINTS' ? 'points system' : 'power ranking'} picks the field.${p.championsSeededFirst ? ` ${districtLabel} champions take top seeds.` : ''}${field}`;
  }
}

/** One sentence on how a team makes the playoffs (standings, Hub). */
export function leagueQualifyText(league: LeagueLike): string {
  const rules = leagueClassRules(league as never);
  return rules ? classQualifyText(rules) : 'The best teams make the playoffs.';
}

/** What the Hub's playoff race reads: the district places that qualify, or a ranking race for the field. */
export interface PlayoffRace {
  finishSpots: number; // the top N of each district qualify (0: the field isn't picked by district finish)
  ranking: boolean; // a power ranking or point system picks (or seeds) the field
  field: number | null; // the bracket's size, when the rules give one
  opener: string; // the district opener's reminder of what's at stake
}

export function leaguePlayoffRace(league: LeagueLike): PlayoffRace {
  const rules = leagueClassRules(league as never);
  if (!rules) return { finishSpots: 0, ranking: false, field: null, opener: 'every win counts' };
  const p = rules.playoffs;
  const label = rules.districtLabel.toLowerCase();
  if (p.format === 'DISTRICT_FINISH' || p.selection === 'DISTRICT_FINISH') {
    const n = p.qualifiersPerDistrict ?? 2;
    return { finishSpots: n, ranking: false, field: p.fieldSize, opener: `the top ${n} make the playoffs` };
  }
  if (p.selection === 'WIN_THRESHOLD') return { finishSpots: 0, ranking: false, field: p.fieldSize, opener: `${p.winThreshold ?? 3} wins put a team in the playoffs` };
  if (p.format === 'SECTIONAL') return { finishSpots: 0, ranking: false, field: p.fieldSize, opener: `each ${label} plays down to a champion` };
  return {
    finishSpots: 0,
    ranking: true,
    field: p.fieldSize,
    opener: p.championsSeededFirst ? `${label} champions get a top playoff seed` : 'every win counts in the power ranking'
  };
}
