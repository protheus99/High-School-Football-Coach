// The title and description test on the state and class pages (docs/SEO-TEST.md, which gives the variants their
// numbers). A page has one level, "plain" or "says game", used by its title, its description and the sentence its
// text opens with, plus one title pattern and one description pattern, all picked from its address alone: a page keeps
// its wording through every rebuild. Don't change any words until the results are read.

/** step: added to a pattern's first number (the numbers in between were the dropped "Coach Mode" level). */
export const LEVELS = [
  { step: 0, title: '', desc: '' },
  { step: 2, title: 'Football Game: ', desc: 'High school football game: ' }
];

const CAN_YOU = { first: 7, text: (name, goal) => `${name} – can you ${goal}?` };
const THINK = { first: 10, text: (name, goal) => `${name} – think you can ${goal}?` };
const TAKE_OVER = { first: 1, lead: (x) => `Take over any ${x} team`, close: 'Can you beat them?' };
const COACH = { first: 4, lead: (x) => `Coach any ${x} team`, close: 'Can you change that?' };

/** 51 state pages can carry little more than the two levels; 314 class pages a few patterns. */
export const TESTS = {
  state: { titles: [CAN_YOU], descriptions: [TAKE_OVER] },
  class: { titles: [CAN_YOU, THINK], descriptions: [TAKE_OVER, COACH] }
};

export function variantOf(kind, pathName) {
  const { titles, descriptions } = TESTS[kind];
  let h = 2166136261;
  for (const ch of pathName) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  const cell = ((h ^ (h >>> 13)) >>> 0) % (LEVELS.length * titles.length * descriptions.length);
  const d = cell % descriptions.length;
  const t = Math.floor(cell / descriptions.length) % titles.length;
  const level = Math.floor(cell / (descriptions.length * titles.length));
  const number = (letter, pattern) => `${letter}${String(pattern.first + LEVELS[level].step).padStart(2, '0')}`;
  return { level, t, d, title: number('T', titles[t]), desc: number('D', descriptions[d]) };
}

/** "1 in 6 seasons" -> "a 1 in 6 shot", "in 8 of 10 seasons" -> "an 8 in 10 shot". */
function shot(chance) {
  const odds = chance.replace(/ seasons$/, '').replace(/^in (\d+) of 10$/, '$1 in 10');
  return `${/^(8|11|18)\b/.test(odds) ? 'an' : 'a'} ${odds} shot`;
}

/**
 * kind "state" or "class"; cls, alt and favClass are class names ("Class 6A", "AAAAAA"); goal "win state" or
 * "win the title"; fav the school the sim favors and chance its odds in words ("1 in 6 seasons").
 */
export function hubWording({ kind, pathName, state, cls, alt, favClass, goal, fav, chance, year }) {
  const v = variantOf(kind, pathName);
  const level = LEVELS[v.level];
  const says = v.level > 0;
  const titlePattern = TESTS[kind].titles[v.t];
  const pattern = TESTS[kind].descriptions[v.d];
  const name = kind === 'state' ? `${state} high school` : `${state} ${cls}`;
  // After "Football Game:" the words don't say "football" again
  const title = `${level.title}${titlePattern.text(says ? name : `${name} football`, goal)}`;

  // "High school football game:" already says "high school", and that it's a game
  const who = kind === 'state' && says ? state : name;
  const lead = (x) => `${level.desc}${pattern.lead(x)}${says ? '' : ' in this game'}.`;
  const fact = `Our ${year} sim gives ${fav} ${shot(chance)} at the ${kind === 'state' ? `${favClass} title` : 'title'}.`;
  const make = (x, sentence = fact) => `${lead(x)} ${sentence} ${pattern.close}`;
  // The class's letter name ("AAAAAA") where there's room for it; the year goes first when there isn't room
  const long = kind === 'class' && alt ? make(`${state} ${cls} (${alt})`) : null;
  const short = make(who).length <= 155 ? make(who) : make(who, fact.replace(`${year} `, ''));
  return { ...v, title, description: long && long.length <= 155 ? long : short, lead: lead(who) };
}
