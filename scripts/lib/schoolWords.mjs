// The words a school page shows for a school, built once in Node into the school data files (scripts/hub-pages/build.mjs)
// so the page's script only fills them in. Rules from docs/DYNAMIC-SCHOOL-PAGES-PLAN.md (§2.4, mockup choices D and E,
// and the titles in §3.4).

import fs from 'node:fs';
import path from 'node:path';

const SCHOOL_WORD = /\b(School|Academy|Prep|Preparatory|Institute|Secondary|High)\b/i;

// The data's shorthand in school names, written out for the pages (the game's lists keep the short form)
const NAMES = {
  'Booker T. Washington - Shr.': 'Booker T. Washington', 'Northwood - Shrev.': 'Northwood', 'Woodlawn - Shrev.': 'Woodlawn',
  'Cobleskill-Richmondv.': 'Cobleskill-Richmondville', 'Ravena-Coeymans-Selk.': 'Ravena-Coeymans-Selkirk', 'Detroit East English Vill.': 'Detroit East English Village',
  'Middleville Thornapple Kel.': 'Middleville Thornapple Kellogg', 'Sebewaing Unionville-Seb.': 'Sebewaing Unionville-Sebewaing', 'Springfield Sacred Heart-Gr.': 'Springfield Sacred Heart-Griffin',
  'Millbury Mem.Jr./Sr.H.S.': 'Millbury Memorial', 'Troy Junior / Senior High School': 'Troy High School', 'Watkins Glen / Odessa-M.': 'Watkins Glen / Odessa-Montour',
  'Mechanicville / Hoosic V.': 'Mechanicville / Hoosic Valley', 'Port Byron / Union Spr.': 'Port Byron / Union Springs', 'Letchworth / Warsaw / Per.': 'Letchworth / Warsaw / Perry',
  'Hornell / Arkport-Can.': 'Hornell / Arkport-Canaseraga', 'Dansville / Wayland-Coh.': 'Dansville / Wayland-Cohocton', 'Marcus Whitman / Bloom.': 'Marcus Whitman / Bloomfield',
  'Chautauqua Lake / Westf.': 'Chautauqua Lake / Westfield', 'Falconer / Cass. Vly / MG': 'Falconer / Cassadaga Valley / Maple Grove', 'Silver Creek / Forestvl.': 'Silver Creek / Forestville',
  'Franklinville / Ellicottv.': 'Franklinville / Ellicottville', 'Spencer-Van Etten / Can.': 'Spencer-Van Etten / Candor', 'Bennett / Middle Early Col.': 'Bennett / Middle Early College',
  'Kohler/Sheboygan Christian/Lth': 'Kohler/Sheboygan Christian/Lutheran'
};
const NAME_WORDS = [
  [/\s*\([^)]*\)/g, ''], // "Freedom (South Riding)", "Malone (Franklin Acad.)": the town goes in the headline when a twin needs it
  [/\s+(Jr\.?[\s/-]+Sr\.?|Sr\.|Middle\/|Mid\/Sr\.?)\s*(?=High|HS|$)/, ' '], [/\bTwp\b\.?/g, 'Township'],
  [/\b(HS|H\.S\.)$/, 'High School'], [/\bVoc\/Tech\b/g, 'Vocational Tech'], [/\bSchl?\.$/, 'School'], [/\bAcad\b\.?/g, 'Academy'], [/\b(Chr|Christ)\./g, 'Christian'], [/\bCath\b\.?/g, 'Catholic'], [/\bLuth\./g, 'Lutheran'],
  [/\bReg\b\.?/g, 'Regional'], [/\bMem\./g, 'Memorial'], [/\bCent\./g, 'Central'], [/\bVoc\b\.?/g, 'Vocational'], [/\bTech\./g, 'Tech'], [/\bVet\./g, 'Veterans'],
  [/\bMetro\./g, 'Metropolitan'], [/\bUniv\./g, 'University'], [/\bSci\./g, 'Science'], [/\bInt\./g, 'International'], [/\bInnov\./g, 'Innovation'], [/\bConsol\./g, 'Consolidated'],
  [/\bSem\./g, 'Seminary'], [/\bMtn\./g, 'Mountain'], [/\bHts\b\.?/g, 'Heights'], [/\bFt\.? /g, 'Fort '], [/\bCo\b\.?(?!-)(?= )/g, 'County'], [/\bw\//g, 'with '], [/\s*\/\s*/g, ' / '], [/\s{2,}/g, ' ']
];
/** The school's name written out: "Nashoba Reg. High School" → "Nashoba Regional High School", "Freedom (South Riding)" → "Freedom". */
export const fullName = (name) => NAME_WORDS.reduce((n, [from, to]) => n.replace(from, to), NAMES[name] ?? name).trim();
/** The name as a sentence says it: no " High School" at the end. */
export const sayName = (name) => fullName(name).replace(/\s+(Senior\s+)?High(\s+School)?$/i, '');
/** The town a name carries in brackets, for a school with no town on file: "Liberty (Wentzville)" → "Wentzville". */
export const bracketTown = (name) => /\(([A-Z][a-z][^)/.]+)\)$/.exec(name)?.[1];

/** "Cypress Lakes" → "Cypress Lakes High School"; "Auburn High" → "Auburn High School"; "Faith Academy" stays. */
export function headlineName(school) {
  const name = fullName(school);
  if (/\bHigh School\b/i.test(name)) return name;
  if (/\bHigh$/i.test(name)) return `${name} School`;
  if (SCHOOL_WORD.test(name)) return name;
  return `${name} High School`;
}

/** Does the headline name already say "high school" (the titles need it somewhere)? */
export const saysHighSchool = (name) => /\bhigh school\b/i.test(headlineName(name));

/** The button's name: the school's name without " High (School)", up to 16 letters; past that the data's short name. */
export function buttonName(name, shortName) {
  const bare = sayName(name);
  if (bare.length <= 16 || !shortName) return bare;
  return shortName;
}

// Towns the data cuts to 13 letters: the odd ones by name, the usual endings by rule
const TOWNS = {
  'American Cyn': 'American Canyon', 'Carpentersvl': 'Carpentersville', 'Central Sq.': 'Central Square', 'Cold Spr Hbr': 'Cold Spring Harbor',
  'Desert Hot Sp': 'Desert Hot Springs', 'East Greenb.': 'East Greenbush', 'Franklin Sq.': 'Franklin Square', 'Hastings-on-H': 'Hastings-on-Hudson',
  'Hoffman Est.': 'Hoffman Estates', 'Holland Pat.': 'Holland Patent', 'Huntington St': 'Huntington Station', 'Lake Arrowhd': 'Lake Arrowhead',
  'Middle Vill.': 'Middle Village', 'Mountain Hse': 'Mountain House', 'North Highlnd': 'North Highlands', 'North Hollywd': 'North Hollywood',
  'Norwood Young Am': 'Norwood Young America', 'Pacific Palis.': 'Pacific Palisades', 'Port Wash.': 'Port Washington', 'Pt Jefferson': 'Port Jefferson', 'Rockville Ctr': 'Rockville Centre', 'Rancho Cord.': 'Rancho Cordova',
  'Rancho Cucam.': 'Rancho Cucamonga', 'Rolling Mdws': 'Rolling Meadows', 'S. San Fran.': 'South San Francisco', 'San Bern.': 'San Bernardino',
  'San Juan Cap.': 'San Juan Capistrano', 'San Luis Ob.': 'San Luis Obispo', 'Sault Ste Mar': 'Sault Ste. Marie', 'SJ Capistrano': 'San Juan Capistrano',
  'St Clair Shrs': 'St. Clair Shores', 'Wappingers Fl': 'Wappingers Falls', 'Washingtnvl': 'Washingtonville', 'Washington C.H.': 'Washington Court House',
  'Bloomfield Hl': 'Bloomfield Hills'
};
const TOWN_WORDS = {
  Bch: 'Beach', Ctr: 'Center', Cty: 'City', Fls: 'Falls', Hgts: 'Heights', Hls: 'Hills', Hts: 'Heights', Jct: 'Junction', Mnr: 'Manor', Pk: 'Park',
  Spr: 'Springs', Sprgs: 'Springs', Sta: 'Station', Twp: 'Township', Vlg: 'Village', Vly: 'Valley', Lk: 'Lake', Pt: 'Point', Ft: 'Fort', Mt: 'Mt.', St: 'St.',
  N: 'North', S: 'South', E: 'East', W: 'West'
};
/** "San Luis Ob." → "San Luis Obispo", "Arlington Hts" → "Arlington Heights", "Houston / Spring" → "Houston". */
export function cityName(city) {
  const one = city.split(/ \/ | \(/)[0].trim();
  return TOWNS[one] ?? one.replace(/\b([A-Z][a-z]*)\b\.?/g, (m, w) => TOWN_WORDS[w] ?? m);
}

/** The scenario legends by "state|school": RECLAIM or POWERHOUSE, read from src/data/scenarios.ts. */
export function readLegends(root) {
  const src = fs.readFileSync(path.join(root, 'src', 'data', 'scenarios.ts'), 'utf8');
  const legends = new Map();
  const blocks = src.split(/\bid: '/).slice(1);
  for (const block of blocks) {
    const id = block.slice(0, block.indexOf("'"));
    if (id !== 'RECLAIM' && id !== 'POWERHOUSE') continue;
    for (const m of block.matchAll(/\{\s*state:\s*(['"])(.*?)\1,\s*school:\s*(['"])(.*?)\3/g)) legends.set(`${m[2]}|${m[4]}`, id);
  }
  return legends;
}

/** Each school's national size level, from New Game's index (src/data/schoolIndex.json), by full id. */
export function readLevels(root) {
  const index = JSON.parse(fs.readFileSync(path.join(root, 'src', 'data', 'schoolIndex.json'), 'utf8'));
  const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  const levels = new Map();
  for (const { state, c } of index)
    for (const cls of c)
      for (const [name, , , , , , id, di] of cls.s) levels.set(id && String(id).startsWith('team_') ? id : `team_${slug(state)}_${id || slug(name)}`, cls.d[di][1]);
  return levels;
}

/** The job New Game opens a school as: the same rule as groupOf() in src/sim/quickPick.ts (checked by a test). */
export function jobGroup({ prestige, level, legend }) {
  if (legend === 'RECLAIM') return 'RECLAIM';
  if (prestige >= 98) return 'POWER';
  if (prestige >= 75) return 'CONTEND';
  if (prestige >= 60 && level <= 2) return 'RECLAIM';
  return 'REBUILD';
}
