import { RIVALRIES } from '../data/rivalries';
import { CHASE_LINES, HUNTED_LINES, JOB_LINES, OPENING_LINES, RIVAL_LINES, TOWN_LINES } from '../data/schoolDescriptionLines';
import { Program, programName } from './quickPick';

// ---------------------------------------------------------------------------
// The school card's description, made on the device from the game's own data:
//   story      an opening line (a legend: its history) and one local fact (rivalry, district, another school in town)
//   challenge  what the job asks of the coach and what to expect there
// A player reads many cards in a row, so every slot rotates: no line comes round again until the others that fit have
// been used, and a school keeps the text it was first given.
// ---------------------------------------------------------------------------

export interface SchoolDescription {
  story: string;
  challenge: string;
}

type Facts = Partial<Record<'name' | 'full' | 'mascot' | 'city' | 'state' | 'cls' | 'district' | 'rival' | 'rivalry' | 'leader' | 'runner' | 'peer', string>>;

const WORD = /\{(\w+)\}/g;
const fits = (line: string, f: Facts): boolean => {
  // A school named after its town: no line that says both
  if (line.includes('{city}') && /\{(name|full)\}/.test(line) && !!f.city && !!f.name?.includes(f.city)) return false;
  return (line.match(WORD) ?? []).every((w) => !!f[w.slice(1, -1) as keyof Facts]);
};
const fill = (line: string, f: Facts) => line.replace(WORD, (_, w: keyof Facts) => f[w]!);

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** "14-6A" reads as "District 14-6A"; a district with a name of its own stays as it is. */
export const districtName = (d: string): string => (/^[\d-]+[A-Za-z]{0,3}$/.test(d) ? `District ${d}` : d);

const strongestFirst = (a: Program, b: Program) => b.prestige - a.prestige || a.name.localeCompare(b.name);

/** What the other schools say about this one: who leads or chases its district, who shares its town. */
function factsOf(p: Program, all: readonly Program[]): Facts {
  const district = p.district ? all.filter((x) => x.state === p.state && x.className === p.className && x.district === p.district).sort(strongestFirst) : [];
  const top = district[0]?.key === p.key;
  const peer = p.city ? all.filter((x) => x.state === p.state && x.city === p.city && x.name !== p.name).sort(strongestFirst)[0] : undefined;
  const rivalry = RIVALRIES[p.state]?.[p.name];
  const name = programName(p);
  return {
    name,
    full: p.mascot ? `${name} ${p.mascot}` : undefined,
    mascot: p.mascot,
    city: p.city,
    state: p.state,
    cls: p.className,
    district: p.district ? districtName(p.district) : undefined,
    rival: rivalry?.rival,
    rivalry: rivalry?.name.replace(/^the /i, ''),
    leader: !top && district[0] ? programName(district[0]) : undefined,
    runner: top && district[1] ? programName(district[1]) : undefined,
    peer: peer && programName(peer)
  };
}

/** A describer with its own memory of the lines already shown. */
export function createDescriber(): (p: Program, all: readonly Program[]) => SchoolDescription {
  const shown = new Map<string, Map<number, number>>(); // slot -> line -> times shown
  const factKinds = new Map<string, number>(); // fact kind -> times shown
  const kept = new Map<string, SchoolDescription>(); // school -> its text
  const slotOf = (slot: string) => shown.get(slot) ?? shown.set(slot, new Map()).get(slot)!;

  /** The least shown line the school has the facts for; the school's own number breaks ties. */
  const pick = (slot: string, lines: readonly string[], f: Facts, key: string): string => {
    const seen = slotOf(slot);
    const open = lines.map((line, i) => ({ line, i, times: seen.get(i) ?? 0 })).filter((x) => fits(x.line, f));
    if (!open.length) return '';
    const low = Math.min(...open.map((x) => x.times));
    const best = open.filter((x) => x.times === low);
    const chosen = best[hash(key + slot) % best.length];
    seen.set(chosen.i, low + 1);
    return fill(chosen.line, f);
  };

  return (p, all) => {
    const before = kept.get(p.key);
    if (before) return before;
    const f = factsOf(p, all);
    const opening = p.legend?.legacy ?? pick('opening', OPENING_LINES, f, p.key);
    // One local fact, of the kind shown least so far; it is left out rather than repeated
    const kinds: [string, string[]][] = [
      ['rival', RIVAL_LINES],
      ['chase', CHASE_LINES],
      ['hunted', HUNTED_LINES],
      ['town', TOWN_LINES]
    ];
    const [kind] = kinds
      .filter(([k, lines]) => lines.some((line, i) => fits(line, f) && !slotOf(k).get(i)))
      .sort(([a], [b]) => (factKinds.get(a) ?? 0) - (factKinds.get(b) ?? 0) || (hash(p.key + a) % 97) - (hash(p.key + b) % 97));
    let fact = '';
    if (kind) {
      fact = pick(kind[0], kind[1], f, p.key);
      factKinds.set(kind[0], (factKinds.get(kind[0]) ?? 0) + 1);
    }
    const job = JOB_LINES[p.group];
    const text = {
      story: [opening, fact].filter(Boolean).join(' '),
      challenge: [pick(`${p.group} ask`, job.ask, f, p.key), pick(`${p.group} expect`, job.expect, f, p.key)].join(' ')
    };
    kept.set(p.key, text);
    return text;
  };
}

/** The description New Game shows (one memory for as long as the game is open). */
export const describeSchool = createDescriber();
