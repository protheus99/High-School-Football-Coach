// Each school page's story card (heading, the line under it, the closing question) and its title line, made in Node for
// the school data files (scripts/hub-pages/build.mjs). The words are New Game's own (src/data/schoolDescriptionLines.ts),
// so a school reads the same on its page and its card; the rules are the mockup's choices A, B and F
// (docs/DYNAMIC-SCHOOL-PAGES-PLAN.md §2.4):
//   heading   by the school's label in the 2027 forecast, so it never argues with the preview card
//   line      an opening (a legend: its history) and one local fact: the rivalry, the district, another school in town
//   question  by the job New Game opens the school as
// Neighbors don't read alike: inside a class the lines go round district by district, and none comes back before the
// others that fit have had their turn. What a school gets depends on its data, not on the week's forecast (only the
// heading and the title line follow the forecast), so the weekly build leaves most stories as they are.
import fs from 'node:fs';
import path from 'node:path';
import { CHASE_LINES, HEADING_LINES, HUNTED_LINES, JOB_LINES, OPENING_LINES, RIVAL_LINES, TOWN_LINES } from '../../src/data/schoolDescriptionLines.ts';
import { RIVALRIES } from '../../src/data/rivalries.ts';
import { SCENARIOS } from '../../src/data/scenarios.ts';
import { sayName } from './schoolWords.mjs';

const WORD = /\{(\w+)\}/g;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// A web page must never read like a real coaching job, so the lines that speak of an opening or a job stay in the game
const NOT_ON_A_PAGE = /\b(opening|job)\b/i;
const onPage = (lines) => lines.filter((l) => !NOT_ON_A_PAGE.test(l));
const OPEN = onPage(OPENING_LINES);
const ASK = Object.fromEntries(Object.entries(JOB_LINES).map(([group, lines]) => [group, onPage(lines.ask)]));
const FACTS = { rival: RIVAL_LINES, chase: CHASE_LINES, hunted: HUNTED_LINES, town: TOWN_LINES };
// "Nobody is expecting much yet" under a 2027 Favorite or Contender
const DOUBT = /nobody is expecting|first winning streak|one winning season|underdog|first taste|turnaround|long climb|starting small/i;

function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

const fits = (line, f) => {
  // A school named after its town: no line that says both
  if (line.includes('{city}') && /\{(name|full)\}/.test(line) && f.city && f.name.includes(f.city)) return false;
  return (line.match(WORD) ?? []).every((w) => !!f[w.slice(1, -1)]);
};
const fill = (line, f) =>
  cap(line.replace(WORD, (_, w) => f[w]))
    .replaceAll(`${f.cls} class`, f.cls) // "in Texas’s Class 6A class"
    .replace(/\b(the) the\b/gi, '$1') // "The the FCIAC conference race"
    .replace(/\.\.(?= |$)/g, '.'); // a name that ends in a period

/** The least used line that fits; the school's own number breaks ties. */
function rotation() {
  const used = new Map();
  return (slot, lines, f, key) => {
    const seen = used.get(slot) ?? used.set(slot, new Map()).get(slot);
    const open = lines.map((line, i) => ({ line, i, times: seen.get(i) ?? 0 })).filter((x) => fits(x.line, f));
    if (!open.length) return '';
    const low = Math.min(...open.map((x) => x.times));
    const best = open.filter((x) => x.times === low);
    const chosen = best[hash(key + slot) % best.length];
    seen.set(chosen.i, low + 1);
    return chosen.line;
  };
}

/** The hand-written stories, keyed "state|address". */
export const readStories = (root) => JSON.parse(fs.readFileSync(path.join(root, 'scripts', 'data', 'school-stories.json'), 'utf8')).stories;

const LEGACIES = new Map(SCENARIOS.flatMap((s) => s.programs.map((p) => [`${p.state}|${p.school}`, p.legacy])));

/**
 * The stories of one class's schools, as [{ h, l, p }] in the order given.
 * schools: a (address), id, name, sameName (another school in the state has it), city, mascot, prestige, group, label, rank, district ({ key, phrase }).
 * peers: the state's strongest other school in a town: (city, name) → name or undefined.
 */
export function classStories({ state, cls, schools, peers, stories }) {
  const pick = rotation();
  const seen = new Set();
  const strongest = (a, b) => b.prestige - a.prestige || a.name.localeCompare(b.name);
  const districts = new Map();
  for (const s of schools) if (s.district.phrase) (districts.get(s.district.key) ?? districts.set(s.district.key, []).get(s.district.key)).push(s);
  for (const list of districts.values()) list.sort(strongest);

  return schools.map((s, at) => {
    const district = districts.get(s.district.key) ?? [];
    const top = district[0] === s;
    const peer = s.city && peers(s.city, s.name);
    // The rivalries are kept by name: a name two schools share could bring the other one's
    const rivalry = s.sameName ? undefined : RIVALRIES[state]?.[s.name];
    const name = sayName(s.name);
    const f = {
      name, state, cls, city: s.city, mascot: s.mascot,
      full: s.mascot && `${name} ${s.mascot}`,
      district: s.district.phrase,
      rival: rivalry && sayName(rivalry.rival),
      rivalry: rivalry?.name.replace(/^the /i, ''),
      leader: !top && district[0] && sayName(district[0].name),
      runner: top && district[1] && sayName(district[1].name),
      peer: peer && sayName(peer)
    };
    const legacy = LEGACIES.get(`${state}|${s.name}`);
    const opening = legacy ?? pick('open', OPEN, f, s.id);
    // One local fact, of a kind the school's own number picks
    const [kind] = Object.keys(FACTS)
      .filter((k) => FACTS[k].some((line) => fits(line, f)))
      .sort((a, b) => (hash(s.id + a) % 97) - (hash(s.id + b) % 97));
    let fact = kind ? pick(kind, FACTS[kind], f, s.id) : '';
    // The forecast may see the district the other way round: then no line about who leads it
    if (kind === 'chase' && s.rank < district[0].rank) fact = '';
    if (kind === 'hunted' && district.some((x) => x.rank < s.rank)) fact = '';
    let ask = pick(s.group, ASK[s.group], f, s.id);
    if (/^(Favorite|Contender)$/.test(s.label) && DOUBT.test(ask)) {
      const sure = ASK[s.group].filter((line) => !DOUBT.test(line));
      ask = sure[hash(s.id) % sure.length];
    }

    const written = stories[`${state}|${s.a}`];
    if (written) return { h: written.h, l: written.l, p: written.p };
    const l = [opening, fact].filter(Boolean).map((line) => fill(line, f)).join(' ');
    const p = fill(ask, f);
    // The heading: the label's lines in turn, by the school's place in the class
    const heads = HEADING_LINES[s.label].filter((line) => fits(line, f));
    for (let n = 0; n < heads.length; n++) {
      const h = fill(heads[(at + n) % heads.length], f);
      if (n < heads.length - 1 && seen.has(h + l)) continue;
      seen.add(h + l);
      return { h, l, p };
    }
  });
}
