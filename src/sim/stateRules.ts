import type { StateGoverningBody } from '../types/game';
import type { PlayoffRound } from './playoffEngine';

// ---------------------------------------------------------------------------
// Per-state game rules: grades, overtime, the mercy rule, the governing body and its title game. Every class of every
// state plays its own season and playoffs from src/data/stateClassRules.ts (classLeague.ts); the playoff formats here
// are what the screens fall back on before a class's own names apply (leagueRules.ts). A state without rules here uses
// Texas'.
// ---------------------------------------------------------------------------

export interface StateRules {
  state: string;
  governingBody: StateGoverningBody;
  classification: string; // the top class the game models, e.g. "6A"
  districtLabel: string; // what the state calls its districts ("District", "Region", "Section")
  // The state's title game and round names: what a bracket without its own names falls back on (saves from before
  // classes); a class's bracket carries its own names, title and venue (stateClassRules.ts, leagueRules.ts)
  playoffs: {
    roundLabels: Record<PlayoffRound, string>;
    roundDescriptions: Record<PlayoffRound, string>; // one line per round for the schedule
    championshipTitle: string;
    championshipVenue: string;
  };
  academics: {
    ruleName: string;
    minimumGpa: number; // below this a player is ineligible after a report card
    atRiskGpa: number; // close enough to the line to flag
  };
  // A second-half lead of this many points starts a running clock (null: the state has no mercy rule)
  mercyRuleMargin: number | null;
  overtime: {
    startYardsFromGoal: number; // each overtime possession starts this far from the goal line
  };
}

export const TEXAS_RULES: StateRules = {
  state: 'Texas',
  governingBody: 'UIL',
  classification: '6A',
  districtLabel: 'District',
  playoffs: {
    roundLabels: {
      BI_DISTRICT: 'Bi-District',
      AREA: 'Area',
      REGIONAL_SEMIFINAL: 'Regional Semifinal',
      REGIONAL_FINAL: 'Regional Final',
      STATE_SEMIFINAL: 'State Semifinal',
      STATE_FINAL: 'State Championship'
    },
    roundDescriptions: {
      BI_DISTRICT: 'Opening round: the top four in each district face the paired district',
      AREA: 'Bi-District winners meet',
      REGIONAL_SEMIFINAL: 'Final four in each region',
      REGIONAL_FINAL: 'The winner is region champion',
      STATE_SEMIFINAL: 'Region champions meet for a spot in the title game',
      STATE_FINAL: 'The title game at AT&T Stadium in Arlington'
    },
    championshipTitle: 'UIL 6A State Championship',
    championshipVenue: 'AT&T Stadium (Arlington, TX)'
  },
  academics: { ruleName: 'No Pass, No Play', minimumGpa: 2.0, atRiskGpa: 2.3 },
  mercyRuleMargin: 35, // the game's running clock (UIL has no 11-man mercy rule; kept by design)
  overtime: { startYardsFromGoal: 10 }
};

/**
 * Georgia GHSA Class 7A (2026-28): 51 football programs in 8 regions. From 2026-27 a statewide power
 * ranking (win % x opponents' win % x opponents' opponents' win %) seeds a 32-team bracket; region
 * champions are guaranteed a top-16 seed and host in the first round.
 */
export const GEORGIA_RULES: StateRules = {
  state: 'Georgia',
  governingBody: 'GHSA',
  classification: '7A',
  districtLabel: 'Region',
  playoffs: {
    roundLabels: {
      BI_DISTRICT: 'First Round',
      AREA: 'Second Round',
      REGIONAL_SEMIFINAL: 'Quarterfinals',
      REGIONAL_FINAL: 'Semifinals',
      STATE_SEMIFINAL: 'Semifinals',
      STATE_FINAL: 'State Championship'
    },
    roundDescriptions: {
      BI_DISTRICT: 'Opening round: 32 teams seeded by the GHSA power ranking; region champions host',
      AREA: 'Sixteen teams left',
      REGIONAL_SEMIFINAL: 'The final eight',
      REGIONAL_FINAL: 'The final four',
      STATE_SEMIFINAL: 'The final four',
      STATE_FINAL: 'The title game at Mercedes-Benz Stadium in Atlanta'
    },
    championshipTitle: 'GHSA 7A State Championship',
    championshipVenue: 'Mercedes-Benz Stadium (Atlanta, GA)'
  },
  // GHSA: pass five of six classes the previous semester (no GPA line), modeled on the game's GPA scale
  academics: { ruleName: 'Pass 5 of 6 classes', minimumGpa: 1.7, atRiskGpa: 2.0 },
  mercyRuleMargin: 30, // GHSA: a 30-point lead brings a running clock
  overtime: { startYardsFromGoal: 10 }
};

/**
 * Tennessee TSSAA Class 6A (2025-27): 56 programs in eight regions. The top four in each region qualify; the
 * first round crosses paired regions (a region's #1 hosts the paired region's #4, #2 hosts #3). The BlueCross
 * Bowl is played at Finley Stadium in Chattanooga.
 */
export const TENNESSEE_RULES: StateRules = {
  state: 'Tennessee',
  governingBody: 'TSSAA',
  classification: '6A',
  districtLabel: 'Region',
  playoffs: {
    ...fiveRounds(
      ['First Round', 'Second Round', 'Quarterfinals', 'Semifinals', 'BlueCross Bowl'],
      [
        'Opening round: the top four in each region; region champions host the paired region\'s fourth seed',
        'Sixteen teams left',
        'The final eight',
        'The final four',
        'The title game at Finley Stadium in Chattanooga'
      ]
    ),
    championshipTitle: 'TSSAA 6A BlueCross Bowl',
    championshipVenue: 'Finley Stadium (Chattanooga, TN)'
  },
  // TSSAA: pass five classes the previous year (no GPA line), modeled on the game's GPA scale
  academics: { ruleName: 'Pass 5 classes', minimumGpa: 1.7, atRiskGpa: 2.0 },
  mercyRuleMargin: 35,
  overtime: { startYardsFromGoal: 10 }
};

/**
 * Ohio OHSAA Division I (2026): 81 programs in four regions. The top twelve in each region by computer
 * ratings (Harbin points) qualify and the top four have a first-round bye; region champions meet in the state
 * semifinals, and every final is played at Tom Benson Hall of Fame Stadium in Canton.
 */
export const OHIO_RULES: StateRules = {
  state: 'Ohio',
  governingBody: 'OHSAA',
  classification: 'Division I',
  districtLabel: 'League',
  playoffs: {
    roundLabels: {
      BI_DISTRICT: 'First Round',
      AREA: 'Regional Quarterfinal',
      REGIONAL_SEMIFINAL: 'Regional Semifinal',
      REGIONAL_FINAL: 'Regional Final',
      STATE_SEMIFINAL: 'State Semifinal',
      STATE_FINAL: 'State Championship'
    },
    roundDescriptions: {
      BI_DISTRICT: 'Opening round: the top twelve in each region by Harbin points; the top four have a bye',
      AREA: 'The top four seeds enter',
      REGIONAL_SEMIFINAL: 'Final four in each region',
      REGIONAL_FINAL: 'The winner is region champion',
      STATE_SEMIFINAL: 'Region champions meet for a spot in the title game',
      STATE_FINAL: 'The title game at Tom Benson Hall of Fame Stadium in Canton'
    },
    championshipTitle: 'OHSAA Division I State Championship',
    championshipVenue: 'Tom Benson Hall of Fame Stadium (Canton, OH)'
  },
  // OHSAA: pass five one-credit courses the previous grading period
  academics: { ruleName: 'Pass 5 courses', minimumGpa: 1.7, atRiskGpa: 2.0 },
  mercyRuleMargin: 30, // OHSAA: running clock with a 30-point lead in the second half
  overtime: { startYardsFromGoal: 10 }
};

/**
 * Pennsylvania PIAA Class 6A (2026-27): 97 programs in PIAA districts (District 1, 3 and 11 split into leagues). Modeled on
 * the Florida format, the closest fit to PIAA's district-champions-first path: four playoff regions of eight,
 * league champions take the top seeds and the ranking fills the rest; region champions meet in the state
 * semifinals.
 */
export const PENNSYLVANIA_RULES: StateRules = {
  state: 'Pennsylvania',
  governingBody: 'PIAA',
  classification: '6A',
  districtLabel: 'League',
  playoffs: {
    ...fiveRounds(
      ['First Round', 'Quarterfinal', 'Region Final', 'State Semifinal', 'State Championship'],
      [
        'Opening round: eight teams per region; league champions take the top seeds',
        'Final four in each region',
        'The winner is region champion',
        'Region champions meet for a spot in the title game',
        'The title game at Cumberland Valley High School in Mechanicsburg'
      ]
    ),
    championshipTitle: 'PIAA 6A State Championship',
    championshipVenue: 'Cumberland Valley High School (Mechanicsburg, PA)'
  },
  // PIAA: pass four full-credit subjects each grading period
  academics: { ruleName: 'Pass 4 full-credit subjects', minimumGpa: 1.7, atRiskGpa: 2.0 },
  mercyRuleMargin: 35, // PIAA: running clock with a 35-point lead in the second half
  overtime: { startYardsFromGoal: 10 }
};

/**
 * New Jersey NJSIAA (2026-27): 70 programs in Non-Public A and Public Group 5 (North and South). Modeled on the Maryland
 * format, the closest fit to NJSIAA's power-point sectional seeding: the top eight in each of four playoff
 * regions by ranking, two sectional rounds, then the two survivors from each region meet other regions in
 * the state quarterfinals. (In reality Non-Public A and Group 5 crown separate champions.)
 */
export const NEW_JERSEY_RULES: StateRules = {
  state: 'New Jersey',
  governingBody: 'NJSIAA',
  classification: 'Group 5',
  districtLabel: 'League',
  playoffs: {
    ...fiveRounds(
      ['Sectional Quarterfinal', 'Sectional Semifinal', 'State Quarterfinal', 'State Semifinal', 'State Championship'],
      [
        'Opening round: the top eight in each section by power points',
        'Two from each section reach the state quarterfinals',
        'The final eight, across sections',
        'The final four',
        'The title game at MetLife Stadium in East Rutherford'
      ]
    ),
    championshipTitle: 'NJSIAA State Championship',
    championshipVenue: 'MetLife Stadium (East Rutherford, NJ)'
  },
  // NJSIAA: pass 30 credits (a quarter of graduation requirements) the previous year
  academics: { ruleName: 'Pass 30 credits a year', minimumGpa: 1.7, atRiskGpa: 2.0 },
  mercyRuleMargin: 35,
  overtime: { startYardsFromGoal: 10 }
};

/**
 * Louisiana LHSAA Class 5A (2026-27): 66 programs in nine districts. Modeled on the Georgia format, the closest fit to
 * LHSAA's power-rating seeding: one 32-team bracket seeded by the statewide power ranking, with district
 * champions guaranteed a top-16 seed. Finals at the Superdome. (In reality select and non-select schools
 * play separate brackets.)
 */
export const LOUISIANA_RULES: StateRules = {
  state: 'Louisiana',
  governingBody: 'LHSAA',
  classification: '5A',
  districtLabel: 'District',
  playoffs: {
    ...fiveRounds(
      ['Bi-District', 'Regional', 'Quarterfinals', 'Semifinals', 'State Championship'],
      [
        'Opening round: 32 teams seeded by the LHSAA power rating; district champions host',
        'Sixteen teams left',
        'The final eight',
        'The final four',
        'The title game at the Caesars Superdome in New Orleans'
      ]
    ),
    championshipTitle: 'LHSAA 5A State Championship',
    championshipVenue: 'Caesars Superdome (New Orleans, LA)'
  },
  // LHSAA: pass six units the previous semester with a passing average
  academics: { ruleName: 'Pass 6 units', minimumGpa: 1.7, atRiskGpa: 2.0 },
  mercyRuleMargin: 35,
  overtime: { startYardsFromGoal: 10 }
};

/**
 * California CIF Open Division: the top tier of the state's biggest sections (86 programs in eleven leagues).
 * Modeled on the regional format: each section group seeds eight teams by ranking (CIF's competitive equity
 * places teams by strength, not size) and crowns a section champion; the two southern sections meet, the two
 * northern ones meet, and the final is North vs South, like the state Open Division bowl at Saddleback College.
 */
export const CALIFORNIA_RULES: StateRules = {
  state: 'California',
  governingBody: 'CIF',
  classification: 'Open Division',
  districtLabel: 'League',
  playoffs: {
    ...fiveRounds(
      ['Section Quarterfinal', 'Section Semifinal', 'Section Final', 'Regional Bowl', 'Open Division State Championship'],
      [
        'Opening round: the top eight in each section by ranking (competitive equity)',
        'Final four in each section',
        'The winner is section champion',
        'Section champions meet: South (Southern Section v San Diego) and North (Bay Area v Central Valley)',
        'North v South for the state title at Saddleback College in Mission Viejo'
      ]
    ),
    championshipTitle: 'CIF Open Division State Championship',
    championshipVenue: 'Saddleback College (Mission Viejo, CA)'
  },
  // CIF: a 2.0 GPA in the most recent grading period
  academics: { ruleName: '2.0 GPA', minimumGpa: 2.0, atRiskGpa: 2.3 },
  mercyRuleMargin: 35, // section rules: running clock with a 35-point lead in the second half
  overtime: { startYardsFromGoal: 10 }
};

// Round names and descriptions for a 5-round (32-slot) bracket: the first four region-round slots and the final
function fiveRounds(labels: string[], descriptions: string[]) {
  const [first, second, third, fourth, final] = labels;
  const [d1, d2, d3, d4, d5] = descriptions;
  return {
    roundLabels: { BI_DISTRICT: first, AREA: second, REGIONAL_SEMIFINAL: third, REGIONAL_FINAL: fourth, STATE_SEMIFINAL: fourth, STATE_FINAL: final },
    roundDescriptions: { BI_DISTRICT: d1, AREA: d2, REGIONAL_SEMIFINAL: d3, REGIONAL_FINAL: d4, STATE_SEMIFINAL: d4, STATE_FINAL: d5 }
  };
}

/**
 * Florida FHSAA Class 6A (2026-28: six classes plus Rural): 81 programs in 16 districts. Four regions of eight:
 * district champions take seeds 1-4 in their region by MaxPreps ranking, at-large teams by ranking fill 5-8.
 */
export const FLORIDA_RULES: StateRules = {
  state: 'Florida',
  governingBody: 'FHSAA',
  classification: '6A',
  districtLabel: 'District',
  playoffs: {
    ...fiveRounds(
      ['Regional Quarterfinal', 'Regional Semifinal', 'Regional Final', 'State Semifinal', 'State Championship'],
      [
        'Opening round: eight teams per region; district champions are seeded 1-4',
        'Final four in each region',
        'The winner is region champion',
        'Region champions meet for a spot in the title game',
        'The title game at Pitbull Stadium in Miami'
      ]
    ),
    championshipTitle: 'FHSAA 6A State Championship',
    championshipVenue: 'Pitbull Stadium (Miami, FL)'
  },
  academics: { ruleName: '2.0 GPA every marking period', minimumGpa: 2.0, atRiskGpa: 2.3 },
  mercyRuleMargin: 35, // FHSAA: running clock with a 35-point lead in the second half
  overtime: { startYardsFromGoal: 10 }
};

/**
 * Maryland MPSSAA Class 4A (2025-27): 30 programs in four regions. The top eight in each region by the MPSSAA
 * point system play two region rounds; two per region reach the state quarterfinals.
 */
export const MARYLAND_RULES: StateRules = {
  state: 'Maryland',
  governingBody: 'MPSSAA',
  classification: '4A',
  districtLabel: 'Region',
  playoffs: {
    ...fiveRounds(
      ['Region Quarterfinal', 'Region Semifinal', 'State Quarterfinal', 'State Semifinal', 'State Championship'],
      [
        'Opening round: the top eight in each region by the MPSSAA point system',
        'Two from each region reach the state quarterfinals',
        'The final eight, across regions',
        'The final four',
        'The title game at Navy-Marine Corps Memorial Stadium in Annapolis'
      ]
    ),
    championshipTitle: 'MPSSAA 4A State Championship',
    championshipVenue: 'Navy-Marine Corps Memorial Stadium (Annapolis, MD)'
  },
  // County rules (e.g. Montgomery County): a 2.0 average with no more than one failing grade
  academics: { ruleName: '2.0 average, at most one F', minimumGpa: 2.0, atRiskGpa: 2.3 },
  mercyRuleMargin: 35,
  overtime: { startYardsFromGoal: 10 }
};

/**
 * North Carolina NCHSAA Class 8A (2025-29: eight classes): 32 programs. RPI alone picks a 24-team field, split
 * East and West by location; the top four on each side get a first-round bye.
 */
export const NORTH_CAROLINA_RULES: StateRules = {
  state: 'North Carolina',
  governingBody: 'NCHSAA',
  classification: '8A',
  districtLabel: 'Conference',
  playoffs: {
    ...fiveRounds(
      ['First Round', 'Second Round', 'Third Round', 'Regional Final', 'State Championship'],
      [
        'Opening round: 24 teams by RPI, split East and West; the top four on each side have a bye',
        'Sixteen teams left',
        'Eight teams left',
        'The East and West finals',
        'The title game at Kenan Stadium in Chapel Hill'
      ]
    ),
    championshipTitle: 'NCHSAA 8A State Championship',
    championshipVenue: 'Kenan Stadium (Chapel Hill, NC)'
  },
  // NCHSAA: pass a minimum load (three of four block classes) the previous semester
  academics: { ruleName: 'Pass 3 of 4 classes', minimumGpa: 1.5, atRiskGpa: 1.8 },
  mercyRuleMargin: 42, // NCHSAA: running clock with a 42-point lead in the second half
  overtime: { startYardsFromGoal: 10 }
};

/**
 * Alabama AHSAA Class 6A (2026-28, after 7A was folded in): 32 programs in four regions of eight. The top six in
 * each region qualify; the region champion and runner-up have a bye. The Super 7 moves to Mobile in 2026.
 */
export const ALABAMA_RULES: StateRules = {
  state: 'Alabama',
  governingBody: 'AHSAA',
  classification: '6A',
  districtLabel: 'Region',
  playoffs: {
    ...fiveRounds(
      ['First Round', 'Second Round', 'Quarterfinals', 'Semifinals', 'Super 7 Championship'],
      [
        'Opening round: the top six in each region; the top two have a bye',
        'Region champions and runners-up enter',
        'The final eight',
        'The final four',
        'The title game at Hancock Whitney Stadium in Mobile'
      ]
    ),
    championshipTitle: 'AHSAA 6A Super 7 Championship',
    championshipVenue: 'Hancock Whitney Stadium (Mobile, AL)'
  },
  // AHSAA: pass six subjects with a 70 average the previous year
  academics: { ruleName: 'Pass 6 subjects, 70 average', minimumGpa: 1.7, atRiskGpa: 2.0 },
  mercyRuleMargin: null, // AHSAA: a running clock only when both coaches agree
  overtime: { startYardsFromGoal: 10 }
};

/**
 * How strong a state's football is on a national scale, in player-rating points added to every roster it
 * generates (programs' prestige only ranks schools within their own state). Tier 1: the national powers;
 * tier 2: strong football states; tier 3: average; tier 4: below average. States not listed: 0.
 */
export const STATE_TALENT: Record<string, number> = {
  Texas: 3,
  Florida: 3,
  California: 1.5, // a national power; set when its top class was the elite Open Division tier (now the Southern Section)
  Georgia: 3,
  Alabama: 1.5,
  Ohio: 1.5,
  Louisiana: 1.5,
  Pennsylvania: 0,
  'New Jersey': 0,
  Tennessee: 0,
  'North Carolina': 0,
  Maryland: -1.5
};
export const stateTalent = (state?: string) => (state ? STATE_TALENT[state] ?? 0 : 0);

/**
 * Each state's share of the nation's rated recruits in a class (roughly its share of four- and five-star
 * prospects in recent classes). Star ratings are handed out by these shares, so a state's class gets about
 * as many five-, four- and three-stars as the real state does.
 */
export const STATE_RECRUIT_SHARE: Record<string, number> = {
  Texas: 0.11,
  Florida: 0.11,
  California: 0.09,
  Georgia: 0.08,
  Ohio: 0.04,
  Louisiana: 0.04,
  Alabama: 0.035,
  'North Carolina': 0.035,
  Tennessee: 0.03,
  Pennsylvania: 0.03,
  'New Jersey': 0.025,
  Maryland: 0.025
};
export const recruitShare = (state?: string) => (state ? STATE_RECRUIT_SHARE[state] ?? 0.03 : 0.03);

/** The states with their own game rules (the rest use Texas'). */
export const STATE_RULES: Record<string, StateRules> = {
  Texas: TEXAS_RULES,
  Georgia: GEORGIA_RULES,
  Florida: FLORIDA_RULES,
  Maryland: MARYLAND_RULES,
  'North Carolina': NORTH_CAROLINA_RULES,
  Alabama: ALABAMA_RULES,
  Tennessee: TENNESSEE_RULES,
  Ohio: OHIO_RULES,
  Pennsylvania: PENNSYLVANIA_RULES,
  'New Jersey': NEW_JERSEY_RULES,
  Louisiana: LOUISIANA_RULES,
  California: CALIFORNIA_RULES
};

/** The rules for a state (Texas' for a state without its own). */
export function rulesForState(state?: string): StateRules {
  return (state && STATE_RULES[state]) || TEXAS_RULES;
}
