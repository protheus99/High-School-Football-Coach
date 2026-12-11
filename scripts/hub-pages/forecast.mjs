// The 2027 outlook behind the state and class pages: every class played 10,000 times with a light model built from
// the schools' prestige (not the game engine, which would take an overnight run for every school in the country).
//
// Realism rules the user set (2026-12-11): no team is ever predicted unbeaten, and even the best programs miss the
// playoffs now and then (Grayson made the GHSA playoffs in 20 of 23 seasons, so a top program sits near 85-90%).
// So each season a team's strength is pulled toward its class's middle, gets a random swing, and about 1 season in 5
// is a down year; no single game is more than 93% sure.

export const SEASONS = 10000;
const SCALE = 0.55; // how much of a team's rating gap to the class middle carries into a season
const SD = 6; // the season-to-season swing
const DOWN = 0.22; // the chance of a down year
const DOWN_MIN = 10;
const DOWN_RANGE = 14;
const HOME = 1.5;

export const pWin = (a, b) => Math.min(0.93, Math.max(0.07, 1 / (1 + Math.exp(-(a - b) / 6))));

/** A small seeded random source, so a class's numbers are the same on every build. */
export function rng(seedText) {
  let seed = 2166136261;
  for (const ch of seedText) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619) >>> 0;
  const next = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const gauss = () => {
    const u = next() || 1e-9;
    const v = next();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  return { next, gauss };
}

function seedOrder(n) {
  let o = [1];
  while (o.length < n) {
    const m = o.length * 2 + 1;
    o = o.flatMap((s) => [s, m - s]);
  }
  return o;
}

/** Single elimination over a field listed best seed first; byes go to the top seeds. Returns the champion. */
function bracket(field, s, r) {
  let size = 1;
  while (size < field.length) size *= 2;
  let cur = seedOrder(size).map((k) => (k <= field.length ? field[k - 1] : -1));
  while (cur.length > 1) {
    const nxt = [];
    for (let i = 0; i < cur.length; i += 2) {
      const a = cur[i];
      const b = cur[i + 1];
      if (a < 0) nxt.push(b);
      else if (b < 0) nxt.push(a);
      else nxt.push(r.next() < pWin(s[a], s[b]) ? a : b);
    }
    cur = nxt;
  }
  return cur[0];
}

/**
 * How many teams make the playoffs, from the class's rules. Returns { perDistrict } or { field, winThreshold }.
 * The field never takes more than three in four of the class, so making the playoffs always means something.
 */
function playoffShape(rules, n, nDistricts) {
  const p = rules?.playoffs ?? {};
  const cap = Math.max(2, Math.ceil(n * 0.75));
  if (p.qualifiersPerDistrict && (p.selection === 'DISTRICT_FINISH' || p.format === 'DISTRICT_FINISH') && nDistricts > 1) {
    return { perDistrict: p.qualifiersPerDistrict, champsFirst: !!p.championsSeededFirst };
  }
  if (p.fieldSize) return { field: Math.min(p.fieldSize, cap), champsFirst: !!p.championsSeededFirst, winThreshold: p.winThreshold ?? null };
  let size = 2;
  while (size * 2 <= Math.max(2, Math.floor(n / 2))) size *= 2;
  return { field: Math.min(size, n), champsFirst: false, winThreshold: null };
}

/**
 * Plays one class SEASONS times. teams: [{ id, name, prestige, d }] (d = district index), districts: count,
 * rules: the class's entry in stateClassRules. Returns per-team title, playoff and district-title shares, the median
 * wins, and every district game's home-win share (for the key matchups).
 */
export function forecastClass(key, teams, districts, rules) {
  const r = rng(key);
  const n = teams.length;
  const games = Math.min(rules?.season?.games ?? 10, 12);
  const byD = Array.from({ length: districts }, (_, di) => teams.map((t, i) => (t.d === di ? i : -1)).filter((i) => i >= 0));
  const sched = [];
  const cnt = new Array(n).fill(0);
  byD.forEach((ids) => {
    for (let i = 0; i < ids.length; i++)
      for (let j = i + 1; j < ids.length; j++) {
        if (cnt[ids[i]] >= games - 1 || cnt[ids[j]] >= games - 1) continue;
        const h = (i + j) % 2 ? ids[j] : ids[i];
        const a = h === ids[i] ? ids[j] : ids[i];
        sched.push({ h, a, dist: true });
        cnt[ids[i]]++;
        cnt[ids[j]]++;
      }
  });
  for (let pass = 0; pass < 40; pass++) {
    const need = teams.map((_, i) => i).filter((i) => cnt[i] < games).sort(() => r.next() - 0.5);
    for (let k = 0; k + 1 < need.length; k += 2) {
      const x = need[k];
      const y = need[k + 1];
      if (teams[x].d === teams[y].d && byD.length > 1) continue;
      sched.push({ h: x, a: y, dist: false });
      cnt[x]++;
      cnt[y]++;
    }
  }
  const shape = playoffShape(rules, n, districts);
  const brackets = Math.max(1, rules?.playoffs?.bracketNames?.length ?? 1);
  const enroll = teams.map(() => r.next()); // a fixed stand-in for enrollment where a class splits its playoffs
  // A split class: each bracket (by size, or Select/Non-Select) fills its own field (fieldSize is per bracket, as in the engine)
  const byEnroll = teams.map((_, i) => i).sort((a, b) => enroll[b] - enroll[a]);
  const per = Math.ceil(n / brackets);
  const groups = brackets > 1 ? Array.from({ length: brackets }, (_, b) => byEnroll.slice(b * per, (b + 1) * per)) : [byEnroll];
  const groupShapes = groups.map((g) => (brackets > 1 ? playoffShape(rules, g.length, districts) : shape));
  const ps = teams.map((t) => t.prestige).sort((x, y) => x - y);
  const mid = ps[Math.floor(ps.length / 2)];
  const acc = teams.map(() => ({ title: 0, po: 0, dt: 0, hist: new Array(16).fill(0) }));
  const gHome = sched.map(() => 0);
  const s = new Array(n);
  const wins = new Array(n);
  const dw = new Array(n);
  for (let season = 0; season < SEASONS; season++) {
    for (let i = 0; i < n; i++) {
      s[i] = mid + (teams[i].prestige - mid) * SCALE + r.gauss() * SD + (r.next() < DOWN ? -(DOWN_MIN + r.next() * DOWN_RANGE) : 0);
      wins[i] = 0;
      dw[i] = 0;
    }
    sched.forEach((g, gi) => {
      const hw = r.next() < pWin(s[g.h] + HOME, s[g.a]);
      const w = hw ? g.h : g.a;
      wins[w]++;
      if (g.dist) dw[w]++;
      if (hw) gHome[gi]++;
    });
    const power = (i) => wins[i] + s[i] / 100;
    const byFinish = byD.map((ids) => ids.slice().sort((a, b) => dw[b] - dw[a] || s[b] - s[a]));
    const champs = byFinish.map((ids) => ids[0]).filter((i) => i !== undefined);
    champs.forEach((i) => acc[i].dt++);
    const fields = [];
    if (shape.perDistrict) {
      // District qualifiers first, then (Texas 6A) split by size into its brackets
      const field = byFinish.flatMap((ids) => ids.slice(0, shape.perDistrict));
      if (brackets > 1) {
        const sorted = field.slice().sort((a, b) => enroll[b] - enroll[a]);
        const half = Math.ceil(sorted.length / brackets);
        for (let b = 0; b < brackets; b++) fields.push(sorted.slice(b * half, (b + 1) * half));
      } else fields.push(field);
    } else {
      groups.forEach((g, gi) => {
        const gs = groupShapes[gi];
        let pool = g;
        if (gs.winThreshold) {
          const over = pool.filter((i) => wins[i] >= gs.winThreshold);
          if (over.length >= 2) pool = over;
        }
        const first = gs.champsFirst ? champs.filter((i) => g.includes(i)) : [];
        const rest = pool.filter((i) => !first.includes(i)).sort((a, b) => power(b) - power(a));
        fields.push(first.concat(rest).slice(0, Math.max(gs.field, Math.min(first.length, gs.field))));
      });
    }
    for (const f of fields) {
      if (!f.length) continue;
      const seeded = shape.champsFirst
        ? f.filter((i) => champs.includes(i)).sort((a, b) => power(b) - power(a)).concat(f.filter((i) => !champs.includes(i)).sort((a, b) => power(b) - power(a)))
        : f.slice().sort((a, b) => power(b) - power(a));
      seeded.forEach((i) => acc[i].po++);
      acc[bracket(seeded, s, r)].title++;
    }
    for (let i = 0; i < n; i++) acc[i].hist[Math.min(15, wins[i])]++;
  }
  const median = (h) => {
    let c = 0;
    for (let w = 0; w < h.length; w++) {
      c += h[w];
      if (c >= SEASONS / 2) return w;
    }
    return 0;
  };
  return {
    teams: teams.map((t, i) => ({
      id: t.id,
      name: t.name,
      d: t.d,
      title: acc[i].title / SEASONS,
      po: acc[i].po / SEASONS,
      dt: acc[i].dt / SEASONS,
      med: Math.min(median(acc[i].hist), cnt[i] - 1),
      games: cnt[i]
    })),
    dgames: sched
      .map((g, gi) => ({ g, gi }))
      .filter((x) => x.g.dist)
      .map(({ g, gi }) => ({ h: teams[g.h].name, a: teams[g.a].name, d: teams[g.h].d, hw: gHome[gi] / SEASONS }))
  };
}
