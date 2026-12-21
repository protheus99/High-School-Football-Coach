import type { Player, PlayerClass, Position } from '../types/game';

/**
 * Jersey number, height and weight (Phase 1). All three are cosmetic: nothing in the sim reads them.
 *
 * They come from a hash of the player's id, never from the shared random stream, so seeded sims and the
 * calibration tests are unchanged and an old save gets the same values every time it loads. League players
 * store them (so a number stays his for his whole career); the other states' light players do not, and
 * `playerBio` derives theirs from the id when a card is shown.
 */

// --- Hash ----------------------------------------------------------------------

/** FNV-1a over the id, then a murmur-style finish; `salt` gives independent values from the same id. */
function hash(id: string, salt: number): number {
  let h = 0x811c9dc5 ^ (salt * 0x9e3779b1);
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/** A value in [0, 1) from the id. */
const unit = (id: string, salt: number) => hash(id, salt) / 4294967296;

/** A roughly normal value (mean 0, spread 1) from four uniform draws of the id. */
const normal = (id: string, salt: number) => (unit(id, salt) + unit(id, salt + 1) + unit(id, salt + 2) + unit(id, salt + 3) - 2) / 0.5774;

// --- Height and weight -----------------------------------------------------------

interface BodyShape {
  h: [mean: number, sd: number, lo: number, hi: number]; // a senior's height in inches
  w: [mean: number, sd: number, lo: number, hi: number]; // a senior's weight in pounds
  wFloor: number; // the lightest any class year can be
}

/** What fits each position. No 150 lb linemen: an offensive lineman is 240 lb at the lightest, a freshman. */
export const BODY_SHAPES: Record<Position, BodyShape> = {
  QB: { h: [73.5, 2, 69, 78], w: [200, 12, 180, 225], wFloor: 165 },
  RB: { h: [70, 2, 66, 74], w: [195, 14, 170, 225], wFloor: 150 },
  WR: { h: [71.5, 2.3, 67, 76], w: [185, 13, 160, 215], wFloor: 145 },
  TE: { h: [75, 1.8, 72, 79], w: [235, 14, 210, 265], wFloor: 190 },
  OT: { h: [76, 1.6, 73, 80], w: [298, 14, 268, 330], wFloor: 240 },
  OG: { h: [74.5, 1.6, 72, 78], w: [295, 14, 265, 330], wFloor: 240 },
  C: { h: [74, 1.6, 71, 77], w: [285, 14, 255, 320], wFloor: 235 },
  DE: { h: [74.5, 1.9, 71, 79], w: [240, 13, 215, 270], wFloor: 190 },
  DT: { h: [74, 1.8, 71, 78], w: [280, 18, 245, 320], wFloor: 220 },
  LB: { h: [72, 1.8, 69, 76], w: [218, 12, 195, 245], wFloor: 170 },
  CB: { h: [70, 1.9, 66, 74], w: [180, 10, 160, 205], wFloor: 140 },
  S: { h: [71, 1.9, 67, 75], w: [190, 10, 170, 215], wFloor: 150 },
  K: { h: [70.5, 2.3, 66, 75], w: [175, 13, 150, 205], wFloor: 135 },
  P: { h: [73, 2.3, 68, 77], w: [190, 14, 165, 220], wFloor: 145 }
};

const CLASS_INDEX: Record<PlayerClass, number> = { Freshman: 0, Sophomore: 1, Junior: 2, Senior: 3 };
/** How far short of his senior size a player is in each class year: inches, and a share of his weight. */
const HEIGHT_GROWTH = [2.6, 1.7, 0.8, 0];
const WEIGHT_GROWTH = [0.13, 0.08, 0.04, 0];
const MAX_HEIGHT_GROWTH_INCHES = 3; // the tallest catch-up (a late bloomer's freshman year), for the lower bound

const clampTo = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Height (inches) and weight (pounds) at this class year: a senior's frame, scaled back for the younger classes. */
export function bodyFor(id: string, position: Position, classYear: PlayerClass): { heightIn: number; weightLb: number } {
  const shape = BODY_SHAPES[position];
  const zh = normal(id, 11);
  const zw = 0.6 * zh + 0.8 * normal(id, 21); // heavier players run a little taller
  const seniorH = clampTo(shape.h[0] + shape.h[1] * zh, shape.h[2], shape.h[3]);
  const seniorW = clampTo(shape.w[0] + shape.w[1] * zw, shape.w[2], shape.w[3]);
  const pace = 0.6 + 0.8 * unit(id, 31); // some players are late bloomers
  const c = CLASS_INDEX[classYear];
  return {
    heightIn: Math.round(Math.max(shape.h[2] - MAX_HEIGHT_GROWTH_INCHES, seniorH - pace * HEIGHT_GROWTH[c])),
    weightLb: Math.round(Math.max(shape.wFloor, seniorW * (1 - pace * WEIGHT_GROWTH[c])))
  };
}

/** 6'2" from 74 inches. */
export const formatHeight = (inches: number) => `${Math.floor(inches / 12)}'${inches % 12}"`;

// --- Numbers --------------------------------------------------------------------

type NumberRange = [lo: number, hi: number];

/** The numbers each position wears, in the order they are tried. */
const POSITION_NUMBERS: Record<Position, NumberRange[]> = {
  QB: [[1, 19]],
  K: [[1, 19]],
  P: [[1, 19]],
  RB: [[1, 49]],
  CB: [[1, 49]],
  S: [[1, 49]],
  WR: [[1, 19], [80, 89]],
  TE: [[80, 89], [40, 49], [30, 39]],
  LB: [[40, 59], [30, 39]],
  OT: [[50, 79]],
  OG: [[50, 79]],
  C: [[50, 79]],
  DE: [[50, 79], [90, 99]],
  DT: [[50, 79], [90, 99]]
};

const expand = (ranges: NumberRange[]) => ranges.flatMap(([lo, hi]) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i));
const NUMBER_POOL = Object.fromEntries((Object.keys(POSITION_NUMBERS) as Position[]).map((p) => [p, expand(POSITION_NUMBERS[p])])) as Record<Position, number[]>;
const ANY_NUMBER = expand([[1, 99]]);

/** The position's own numbers, starting from the id's pick; the rest of 1-99 follow in case a roster is full. */
function numberOrder(id: string, position: Position): number[] {
  const pool = NUMBER_POOL[position];
  const start = hash(id, 41) % pool.length;
  return [...pool.slice(start), ...pool.slice(0, start), ...ANY_NUMBER.filter((n) => !pool.includes(n))];
}

/** The number the id would wear on an empty roster (the other states' light players, who have no roster to share). */
export const derivedNumber = (id: string, position: Position): number => numberOrder(id, position)[0];

/**
 * A number nobody on the roster wears and the program has not retired: his position's numbers first. Undefined
 * only if all 99 are taken, in which case the player is shown his derived number.
 */
export function pickNumber(id: string, position: Position, taken: ReadonlySet<number>): number | undefined {
  return numberOrder(id, position).find((n) => !taken.has(n));
}

// --- Changing a number (the coach, own team only) --------------------------------

/** The numbers a position may wear, in counting order (retired ones included: the picker shows them struck). */
export const numbersFor = (position: Position): number[] => [...NUMBER_POOL[position]].sort((a, b) => a - b);

type Numbered = Pick<Player, 'id' | 'position' | 'classYear' | 'num' | 'heightIn' | 'weightLb'>;

export interface NumberChange {
  num: number; // what the player will wear
  mate?: { id: string; num: number; swap: boolean }; // whoever wore it: takes the old number, or the next free one
}

/**
 * What changing a player's number does, or null when it is not allowed: only the position's numbers, never a retired
 * one. A teammate's number swaps the two; if the teammate's position cannot wear the old one, the teammate gets the
 * lowest free number of that position.
 */
export function planNumberChange(roster: Numbered[], playerId: string, num: number, reserved: ReadonlySet<number> = new Set()): NumberChange | null {
  const player = roster.find((p) => p.id === playerId);
  if (!player) return null;
  const old = playerBio(player).num;
  if (num === old || reserved.has(num) || !NUMBER_POOL[player.position].includes(num)) return null;
  const mate = roster.find((p) => p.id !== playerId && playerBio(p).num === num);
  if (!mate) return { num };
  if (!reserved.has(old) && NUMBER_POOL[mate.position].includes(old)) return { num, mate: { id: mate.id, num: old, swap: true } };
  const taken = new Set([...reserved, ...roster.filter((p) => p.id !== playerId && p.id !== mate.id).map((p) => playerBio(p).num), num]);
  const free = numbersFor(mate.position).find((n) => !taken.has(n));
  return free === undefined ? null : { num, mate: { id: mate.id, num: free, swap: false } };
}

// --- Rosters --------------------------------------------------------------------

/**
 * Gives every player on the roster without them a number, height and weight. Numbers are unique on the roster and
 * skip `reserved` (the coach's retired numbers). Players who already have a number keep it: it is his for his career.
 * The positions with the fewest numbers choose first, so a full roster fits every position inside its own numbers.
 */
export function fillRosterBios(roster: Player[], reserved: ReadonlySet<number> = new Set()): void {
  const needNumber = roster.filter((p) => p.num === undefined);
  if (needNumber.length > 0) {
    const taken = new Set([...reserved, ...roster.flatMap((x) => (x.num === undefined ? [] : [x.num]))]);
    needNumber
      .map((p, i) => ({ p, i }))
      .sort((a, b) => NUMBER_POOL[a.p.position].length - NUMBER_POOL[b.p.position].length || a.i - b.i)
      .forEach(({ p }) => {
        const num = pickNumber(p.id, p.position, taken);
        if (num !== undefined) {
          p.num = num;
          taken.add(num);
        }
      });
  }
  roster.forEach((p) => {
    if (p.heightIn === undefined || p.weightLb === undefined) {
      const body = bodyFor(p.id, p.position, p.classYear);
      p.heightIn = body.heightIn;
      p.weightLb = body.weightLb;
    }
  });
}

/** A new class year: the player grows (call after his class year changes). Players without stored values are left alone. */
export function growPlayer(p: Player): void {
  if (p.heightIn === undefined && p.weightLb === undefined) return;
  const body = bodyFor(p.id, p.position, p.classYear);
  p.heightIn = body.heightIn;
  p.weightLb = body.weightLb;
}

/** What to show for a player: his stored values, or (a light player, who stores none) the ones his id gives. */
export function playerBio(p: Pick<Player, 'id' | 'position' | 'classYear' | 'num' | 'heightIn' | 'weightLb'>): { num: number; heightIn: number; weightLb: number } {
  const body = p.heightIn === undefined || p.weightLb === undefined ? bodyFor(p.id, p.position, p.classYear) : { heightIn: p.heightIn, weightLb: p.weightLb };
  return { num: p.num ?? derivedNumber(p.id, p.position), ...body };
}
