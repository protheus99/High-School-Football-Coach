// Names, order and words for the state and class pages. The copy rules (2026-12-08 to 12-11): one word for the
// classification ("class") and the state's own word for its subgroups (Georgia "region", Texas "district"); full class
// names for search ("Class 7A" with "AAAAAAA"); private leagues fold into one card on the state page.

export const slugify = (text) =>
  String(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
const CIF = {
  'CIF-SS': 'CIF Southern Section',
  'CIF-SDS': 'CIF San Diego Section',
  'CIF-LACS': 'CIF Los Angeles City Section',
  'CIF-CS': 'CIF Central Section',
  'CIF-CCS': 'CIF Central Coast Section',
  'CIF-OAK': 'CIF Oakland Section',
  'CIF-SF': 'CIF San Francisco Section',
  'CIF-SJS': 'CIF Sac-Joaquin Section',
  'CIF-NCS': 'CIF North Coast Section',
  'CIF-NS': 'CIF Northern Section'
};

/** { full, alt } for a class: "Class 7A" + "AAAAAAA", "Class 5A Division I" + "AAAAA Division I", "TAPPS Division I". */
export function className(state, key, rules) {
  let m;
  const letters = (n) => (n >= 2 && n <= 7 ? 'A'.repeat(n) : '');
  if (CIF[key]) return { full: CIF[key], alt: '' };
  if (key === 'Private') return { full: 'Private Class', alt: '' }; // Georgia's GHSA Private championship
  if (state === 'Alabama' && (key === 'A' || key === 'AA') && /private/i.test(rules?.playoffs?.championshipTitle ?? '')) return { full: `Private Class ${key}`, alt: '' };
  if ((m = /^(\d)A$/.exec(key))) return { full: `Class ${key}`, alt: state === 'New York' ? '' : letters(+m[1]) };
  if ((m = /^(\d)A-D(\d)$/.exec(key))) return { full: `Class ${m[1]}A Division ${ROMAN[+m[2]]}`, alt: `${letters(+m[1])} Division ${ROMAN[+m[2]]}` };
  if ((m = /^(\d?A)-(\d)$/.exec(key))) return { full: `Class ${m[1]} Division ${ROMAN[+m[2]]}`, alt: '' };
  if ((m = /^(A{2,7})$/.exec(key)) && ['South Carolina', 'West Virginia', 'North Dakota'].includes(state)) return { full: `Class ${key}`, alt: `${m[1].length}A` };
  if ((m = /^D(\d)$/.exec(key))) return { full: state === 'Ohio' ? `Division ${ROMAN[+m[1]]}` : `Division ${m[1]}`, alt: '' };
  if ((m = /^D(I{1,3}|IV)$/.exec(key))) return { full: `Division ${m[1]}`, alt: '' };
  if ((m = /^TAPPS-(.+)$/.exec(key))) return { full: `TAPPS Division ${m[1]}`, alt: '' };
  if ((m = /^SPC-(.+)$/.exec(key))) return { full: `SPC ${m[1]}`, alt: '' };
  if (key === 'IND-PVT' || key === 'IND') return { full: 'Independent private', alt: '' };
  if ((m = /^DII-(A+)$/.exec(key))) return { full: `Division II-${m[1]}`, alt: '' };
  if ((m = /^VISAA-(.+)$/.exec(key))) return { full: `VISAA Division ${m[1]}`, alt: '' };
  if ((m = /^C(\d)$/.exec(key))) return { full: `Class C-${m[1]}`, alt: '' };
  if (key === 'Open') return { full: 'Open Division', alt: '' };
  if (/^(Class|Division|Group|Non-Public|Independent|National|SSAA|MIAA|WCAC|IAC)\b/.test(key)) return { full: key, alt: '' };
  if (/^[0-9]*[A-Z]{1,4}([/-][0-9A-Z]+)?$/.test(key)) return { full: `Class ${key}`, alt: '' };
  return { full: key, alt: '' };
}

const PRIVATE = /TAPPS|SPC|IND|Independent|SSAA|National|WCAC|MIAA|IAC|VISAA|^DII-|Private|Non-Public|Prep|MMAA/i;

/** Private and independent leagues: one card on the state page, not one per league. */
export function isPrivate(state, key, rules) {
  if (state === 'Alabama' && (key === 'A' || key === 'AA')) return /private/i.test(rules?.playoffs?.championshipTitle ?? '');
  return PRIVATE.test(key);
}

/** Biggest schools first: 7A before 6A, Division 1 before Division 2, AAAAA before AAAA; others keep the data order. */
export function classOrder(state, keys) {
  if (state === 'New York' || state === 'California' || state === 'District of Columbia') return keys.slice();
  const rank = (k, i) => {
    let m;
    if ((m = /^(\d+)A/.exec(k))) return [0, -+m[1], i];
    if ((m = /^Class (\d)$/.exec(k))) return [0, -+m[1], i];
    if ((m = /^D(\d)$/.exec(k))) return [0, +m[1], i];
    if ((m = /^D?(I{1,3}|IV)$/.exec(k))) return [0, ROMAN.indexOf(m[1]), i];
    if ((m = /^Division (I{1,3}|IV)$/.exec(k))) return [0, ROMAN.indexOf(m[1]), i];
    if ((m = /^Group (\d)$/.exec(k))) return [0, -+m[1], i];
    if ((m = /^(A+)$/.exec(k))) return [0, -m[1].length, i];
    return [1, 0, i];
  };
  return keys
    .map((k, i) => ({ k, r: rank(k, i) }))
    .sort((a, b) => a.r[0] - b.r[0] || a.r[1] - b.r[1] || a.r[2] - b.r[2])
    .map((x) => x.k);
}

/** The word for a class's subgroups, singular and lower case: "region", "district", "conference". */
export function unitWord(rules) {
  const raw = (rules?.districtLabel ?? 'District').split('/')[0].trim();
  return raw.toLowerCase();
}

/** "GHSA" from "GHSA", "UIL" from "UIL (public); TAPPS, ...". */
export function bodyShort(state, rules) {
  const BODY = { Texas: 'UIL', 'New York': 'NYSPHSAA', 'District of Columbia': 'DCIAA', California: 'CIF' };
  if (BODY[state]) return BODY[state];
  return (rules?.governingBody ?? '').split(/ \(|;| \//)[0].trim() || 'state association';
}

/** Who the fine print says the game is not affiliated with. */
export function bodiesFine(state, rules) {
  const LIST = { Texas: 'UIL, TAPPS, SPC', 'New York': 'NYSPHSAA, PSAL, CHSFL', 'District of Columbia': 'DCIAA, DCSAA, WCAC', Florida: 'FHSAA, SSAA' };
  return LIST[state] ?? bodyShort(state, rules);
}

export const NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
export const ORD = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'];
/** "third", "21st" */
export const ordinal = (n) => ORD[n] ?? `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;

/** "in 3 of 10 seasons", "1 in 9 seasons", "not once in 10,000 seasons". */
export function chance(p, seasons = 10000) {
  if (p >= 0.95) return 'in 9 of 10 seasons';
  if (p >= 0.25) return `in ${Math.round(p * 10)} of 10 seasons`;
  if (p * seasons < 1) return `not once in ${seasons.toLocaleString('en-US')} seasons`;
  const n = 1 / p;
  let step = 1;
  for (const s of [1, 5, 10, 50, 100, 500]) if (n >= s * 10) step = s;
  return `1 in ${Math.round(n / step) * step} seasons`;
}

export const of10k = (p) => `in ${Math.round(p * 10000).toLocaleString('en-US')} of 10,000 seasons`;

export const listWords = (xs) => (xs.length <= 1 ? xs.join('') : xs.length === 2 ? `${xs[0]} and ${xs[1]}` : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

/** Bordering states, for "next door" in the comparisons (DC counts Maryland and Virginia). */
export const NEIGHBORS = {
  Alabama: ['Florida', 'Georgia', 'Mississippi', 'Tennessee'],
  Alaska: [],
  Arizona: ['California', 'Colorado', 'Nevada', 'New Mexico', 'Utah'],
  Arkansas: ['Louisiana', 'Mississippi', 'Missouri', 'Oklahoma', 'Tennessee', 'Texas'],
  California: ['Arizona', 'Nevada', 'Oregon'],
  Colorado: ['Arizona', 'Kansas', 'Nebraska', 'New Mexico', 'Oklahoma', 'Utah', 'Wyoming'],
  Connecticut: ['Massachusetts', 'New York', 'Rhode Island'],
  Delaware: ['Maryland', 'New Jersey', 'Pennsylvania'],
  'District of Columbia': ['Maryland', 'Virginia'],
  Florida: ['Alabama', 'Georgia'],
  Georgia: ['Alabama', 'Florida', 'North Carolina', 'South Carolina', 'Tennessee'],
  Hawaii: [],
  Idaho: ['Montana', 'Nevada', 'Oregon', 'Utah', 'Washington', 'Wyoming'],
  Illinois: ['Indiana', 'Iowa', 'Kentucky', 'Missouri', 'Wisconsin'],
  Indiana: ['Illinois', 'Kentucky', 'Michigan', 'Ohio'],
  Iowa: ['Illinois', 'Minnesota', 'Missouri', 'Nebraska', 'South Dakota', 'Wisconsin'],
  Kansas: ['Colorado', 'Missouri', 'Nebraska', 'Oklahoma'],
  Kentucky: ['Illinois', 'Indiana', 'Missouri', 'Ohio', 'Tennessee', 'Virginia', 'West Virginia'],
  Louisiana: ['Arkansas', 'Mississippi', 'Texas'],
  Maine: ['New Hampshire'],
  Maryland: ['Delaware', 'District of Columbia', 'Pennsylvania', 'Virginia', 'West Virginia'],
  Massachusetts: ['Connecticut', 'New Hampshire', 'New York', 'Rhode Island', 'Vermont'],
  Michigan: ['Indiana', 'Ohio', 'Wisconsin'],
  Minnesota: ['Iowa', 'North Dakota', 'South Dakota', 'Wisconsin'],
  Mississippi: ['Alabama', 'Arkansas', 'Louisiana', 'Tennessee'],
  Missouri: ['Arkansas', 'Illinois', 'Iowa', 'Kansas', 'Kentucky', 'Nebraska', 'Oklahoma', 'Tennessee'],
  Montana: ['Idaho', 'North Dakota', 'South Dakota', 'Wyoming'],
  Nebraska: ['Colorado', 'Iowa', 'Kansas', 'Missouri', 'South Dakota', 'Wyoming'],
  Nevada: ['Arizona', 'California', 'Idaho', 'Oregon', 'Utah'],
  'New Hampshire': ['Maine', 'Massachusetts', 'Vermont'],
  'New Jersey': ['Delaware', 'New York', 'Pennsylvania'],
  'New Mexico': ['Arizona', 'Colorado', 'Oklahoma', 'Texas', 'Utah'],
  'New York': ['Connecticut', 'Massachusetts', 'New Jersey', 'Pennsylvania', 'Vermont'],
  'North Carolina': ['Georgia', 'South Carolina', 'Tennessee', 'Virginia'],
  'North Dakota': ['Minnesota', 'Montana', 'South Dakota'],
  Ohio: ['Indiana', 'Kentucky', 'Michigan', 'Pennsylvania', 'West Virginia'],
  Oklahoma: ['Arkansas', 'Colorado', 'Kansas', 'Missouri', 'New Mexico', 'Texas'],
  Oregon: ['California', 'Idaho', 'Nevada', 'Washington'],
  Pennsylvania: ['Delaware', 'Maryland', 'New Jersey', 'New York', 'Ohio', 'West Virginia'],
  'Rhode Island': ['Connecticut', 'Massachusetts'],
  'South Carolina': ['Georgia', 'North Carolina'],
  'South Dakota': ['Iowa', 'Minnesota', 'Montana', 'Nebraska', 'North Dakota', 'Wyoming'],
  Tennessee: ['Alabama', 'Arkansas', 'Georgia', 'Kentucky', 'Mississippi', 'Missouri', 'North Carolina', 'Virginia'],
  Texas: ['Arkansas', 'Louisiana', 'New Mexico', 'Oklahoma'],
  Utah: ['Arizona', 'Colorado', 'Idaho', 'Nevada', 'New Mexico', 'Wyoming'],
  Vermont: ['Massachusetts', 'New Hampshire', 'New York'],
  Virginia: ['District of Columbia', 'Kentucky', 'Maryland', 'North Carolina', 'Tennessee', 'West Virginia'],
  Washington: ['Idaho', 'Oregon'],
  'West Virginia': ['Kentucky', 'Maryland', 'Ohio', 'Pennsylvania', 'Virginia'],
  Wisconsin: ['Illinois', 'Iowa', 'Michigan', 'Minnesota'],
  Wyoming: ['Colorado', 'Idaho', 'Montana', 'Nebraska', 'South Dakota', 'Utah']
};

/** The big football states a comparison reaches for when a state has few neighbors. */
export const BIG = ['Texas', 'Florida', 'Georgia', 'California', 'Ohio', 'Alabama', 'Louisiana', 'Pennsylvania'];
