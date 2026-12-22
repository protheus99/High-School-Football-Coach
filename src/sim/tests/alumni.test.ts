import { describe, expect, it, vi } from 'vitest';
import type { CollegeTier, PotentialGrade, Position } from '../../types/game';
import { COLLEGES } from '../../data/colleges';
import { Alum, ALUMNI_CAP, ROLE, alumniReport, collegeRecord, isDraftBound, recordSignees, rollAlumniSeason, seasonLine, seeded, toggleFollow, trimAlumni } from '../alumni';

// A synthetic signing class shaped like the game's real ones (measured on Texas classes): level mix, ratings by level, stars, potential
const MIX: [CollegeTier, number][] = [['POWER_4', 0.07], ['GROUP_OF_5', 0.27], ['FCS', 0.28], ['DIVISION_2', 0.2], ['DIVISION_3', 0.18]];
const BELL: Record<CollegeTier, [number, number]> = { POWER_4: [97, 3], GROUP_OF_5: [81, 7], FCS: [73, 8], DIVISION_2: [64, 3.5], DIVISION_3: [58.5, 3], PWO: [69, 6] };
const POTS: PotentialGrade[] = ['A+', 'A', 'B', 'B', 'B', 'C', 'C', 'D'];
const POSITIONS: Position[] = ['QB', 'RB', 'WR', 'WR', 'TE', 'OT', 'OG', 'C', 'DE', 'DT', 'LB', 'CB', 'S', 'K', 'P'];

function starsFor(tier: CollegeTier, r: () => number): number {
  const x = r();
  if (tier === 'POWER_4') return x < 0.025 ? 5 : x < 0.255 ? 4 : 3;
  if (tier === 'GROUP_OF_5' || tier === 'FCS') return x < 0.01 ? 3 : x < 0.6 ? 2 : 1;
  return x < 0.3 ? 1 : x < 0.6 ? 2 : 0;
}

function makeAlum(id: string, cy: number, tier: CollegeTier, stars: number, r: () => number): Alum {
  const [m, sd] = BELL[tier];
  const gauss = (r() + r() + r() - 1.5) * 2;
  const col = COLLEGES.filter((c) => c.tier === tier || (tier === 'PWO' && c.tier === 'POWER_4'));
  const college = col[Math.floor(r() * col.length)];
  return {
    id, f: 'A', l: id, pos: POSITIONS[Math.floor(r() * POSITIONS.length)], cy, sid: 't1', sn: 'Cedar Ridge',
    ovr: Math.round(Math.max(45, Math.min(99, m + gauss * sd))), pot: POTS[Math.floor(r() * POTS.length)], st: stars,
    cid: college.id, cn: college.name, tier, stat: 'C', seasons: []
  };
}

function aClass(i: number): Alum[] {
  const r = seeded(`class${i}`);
  const n = 3 + Math.floor(r() * 8); // 3 to 10 signees
  return Array.from({ length: n }, (_, k) => {
    let x = r();
    const tier = MIX.find(([, p]) => (x -= p) < 0)?.[0] ?? 'DIVISION_3';
    return makeAlum(`c${i}p${k}`, 2030, tier, starsFor(tier, r), r);
  });
}

/** Rolls a class through every banquet until all its alumni are finished. */
function playOut(alumni: Alum[], first = 2031): Alum[] {
  let list = alumni;
  for (let y = first; y < first + 12; y++) list = rollAlumniSeason(list, y);
  return list;
}

describe('Alumni: the yearly roll', () => {
  it('10,000 class rolls: role shares are plain, honors rare, draft picks only for the truly great and most years none', () => {
    const roles = new Map<number, number>();
    let seasons = 0;
    let honors = 0;
    let americans = 0;
    let alums = 0;
    let neverPlayed = 0;
    let stopped = 0;
    let injured = 0;
    let classesWithDraft = 0;
    const draft = new Map<number, [number, number]>();
    const starsOf: Alum[] = [];
    for (let i = 0; i < 10000; i++) {
      const done = playOut(aClass(i));
      let drafted = 0;
      done.forEach((a) => {
        alums++;
        const played = a.seasons.filter((s) => !s.pro);
        starsOf.push(a);
        played.forEach((s) => {
          if (s.r === ROLE.REDSHIRT) return;
          seasons++;
          roles.set(s.r, (roles.get(s.r) ?? 0) + 1);
          if (s.h && s.h !== 3) honors++;
          if (s.h === 2) americans++;
        });
        if (!played.some((s) => s.r >= ROLE.RESERVE && s.r <= ROLE.STAR)) neverPlayed++;
        if (played.some((s) => s.r === ROLE.STOPPED)) stopped++;
        if (played.some((s) => s.r === ROLE.INJURED)) injured++;
        const d = draft.get(a.st) ?? [0, 0];
        d[0]++;
        if (a.dr) {
          d[1]++;
          drafted++;
        }
        draft.set(a.st, d);
      });
      if (drafted > 0) classesWithDraft++;
    }
    const share = (...r: number[]) => r.reduce((s, x) => s + (roles.get(x) ?? 0), 0) / seasons;
    const report = {
      didNotPlay: share(ROLE.DID_NOT_PLAY), reserve: share(ROLE.RESERVE), rotation: share(ROLE.ROTATION), starter: share(ROLE.STARTER, ROLE.STAR),
      injured: share(ROLE.INJURED), stopped: share(ROLE.STOPPED), honors: honors / seasons, neverPlayed: neverPlayed / alums, classesWithDraft: classesWithDraft / 10000
    };
    console.log('alumni shares', JSON.stringify(report), 'draft', JSON.stringify([...draft.entries()].map(([s, [n, d]]) => [s, n, +(d / n).toFixed(3)])));
    // Most alums are reserves or rotation; starters about 1 in 5; about a third do not play in a season
    expect(report.reserve + report.rotation).toBeGreaterThan(0.3);
    expect(report.starter).toBeGreaterThan(0.15);
    expect(report.starter).toBeLessThan(0.24);
    expect(report.didNotPlay).toBeGreaterThan(0.25);
    expect(report.didNotPlay).toBeLessThan(0.42);
    expect(report.injured).toBeGreaterThan(0.02);
    expect(report.injured).toBeLessThan(0.1);
    expect(report.neverPlayed).toBeGreaterThan(0.05);
    expect(report.neverPlayed).toBeLessThan(0.3);
    expect(stopped / alums).toBeGreaterThan(0.04);
    expect(stopped / alums).toBeLessThan(0.2);
    expect(injured / alums).toBeGreaterThan(0.1);
    // Honors are rare
    expect(report.honors).toBeGreaterThan(0.005);
    expect(report.honors).toBeLessThan(0.035);
    expect(americans / seasons).toBeLessThan(0.005);
    // Draft: only the truly great, and most years nobody
    expect(draft.get(3)![1] / draft.get(3)![0]).toBeLessThan(0.03);
    ([0, 1, 2] as const).forEach((s) => expect(draft.get(s)?.[1] ?? 0).toBe(0));
    expect(report.classesWithDraft).toBeLessThan(0.1);
  }, 120000);

  it('draft rates by stars: about 25% of 5-star, 6% of 4-star, 1% of 3-star, none below', () => {
    const rate = (stars: number, n: number) => {
      const r = seeded(`stars${stars}`);
      const list = Array.from({ length: n }, (_, i) => makeAlum(`s${stars}_${i}`, 2030, stars >= 4 ? 'POWER_4' : 'GROUP_OF_5', stars, r));
      return playOut(list).filter((a) => a.dr).length / n;
    };
    expect(rate(5, 4000)).toBeGreaterThan(0.21);
    expect(rate(5, 4000)).toBeLessThan(0.29);
    expect(rate(4, 8000)).toBeGreaterThan(0.045);
    expect(rate(4, 8000)).toBeLessThan(0.075);
    expect(rate(3, 20000)).toBeGreaterThan(0.005);
    expect(rate(3, 20000)).toBeLessThan(0.016);
    expect(rate(2, 5000)).toBe(0);
    expect(rate(1, 5000)).toBe(0);
    expect(rate(0, 5000)).toBe(0);
  }, 120000);

  it('is the same every time for the same alum and year, and rolls each year only once', () => {
    const a = playOut(aClass(7));
    expect(JSON.stringify(playOut(aClass(7)))).toBe(JSON.stringify(a));
    const once = rollAlumniSeason(aClass(7), 2031);
    expect(rollAlumniSeason(once, 2031)).toBe(once);
    // The class that signs this year starts next year
    expect(once.every((x) => x.cy === 2030 && x.seasons.length === 1)).toBe(true);
    expect(rollAlumniSeason(aClass(7), 2030).every((x) => x.seasons.length === 0)).toBe(true);
  });

  it('never touches Math.random or its input, so the game is identical with the roll on or off', () => {
    const spy = vi.spyOn(Math, 'random');
    const input = aClass(3);
    const before = JSON.stringify(input);
    playOut(input);
    alumniReport(playOut(input), 2032);
    expect(spy).not.toHaveBeenCalled();
    expect(JSON.stringify(input)).toBe(before);
    spy.mockRestore();
  });

  it('ends college after four seasons of play (five with a redshirt) and drafted players get pro lines for three years', () => {
    const all = Array.from({ length: 300 }, (_, i) => playOut(aClass(i))).flat();
    all.forEach((a) => {
      expect(a.stat === 'C').toBe(false);
      const college = a.seasons.filter((s) => !s.pro);
      expect(college.length).toBeLessThanOrEqual(6);
      if (a.dr) expect(a.seasons.filter((s) => s.pro).length).toBeLessThanOrEqual(3);
    });
  });

  it('shares one college record between alumni at the same college and year', () => {
    expect(collegeRecord(COLLEGES[0].id, 2031)).toEqual(collegeRecord(COLLEGES[0].id, 2031));
    const r = collegeRecord(COLLEGES[0].id, 2031);
    expect(r.w + r.l).toBe(12);
  });
});

describe('Alumni: the list', () => {
  const senior = (id: string, signed: boolean) =>
    ({ id, firstName: 'A', lastName: id, position: 'QB', overallRating: 80, potential: 'B', recruiting: { starRating: 3, offers: [], isNationalLetterOfIntentSigned: signed, signedTier: signed ? 'GROUP_OF_5' : undefined, committedCollege: COLLEGES[10].name, committedCollegeId: COLLEGES[10].id } }) as never;
  it('records only signees, once, and keeps the school name', () => {
    const list = recordSignees([], [senior('a', true), senior('b', false)], { id: 't1', name: 'Cedar Ridge' }, 2030);
    expect(list.map((x) => x.id)).toEqual(['a']);
    expect(list[0].sn).toBe('Cedar Ridge');
    expect(recordSignees(list, [senior('a', true)], { id: 't2', name: 'Other' }, 2030)).toBe(list);
  });
  it('caps the list, dropping the oldest finished ones first and never a followed alum', () => {
    const r = seeded('cap');
    const many = Array.from({ length: ALUMNI_CAP + 20 }, (_, i) => ({ ...makeAlum(`m${i}`, 2000 + (i % 30), 'FCS', 2, r), stat: 'D' as const }));
    many[0].fol = 1;
    const kept = trimAlumni(many);
    expect(kept.length).toBe(ALUMNI_CAP);
    expect(kept.some((a) => a.id === 'm0')).toBe(true);
  });
  it('follows at most five', () => {
    const r = seeded('fol');
    let list = Array.from({ length: 8 }, (_, i) => makeAlum(`f${i}`, 2030 + i, 'FCS', 2, r));
    for (let i = 0; i < 7; i++) list = toggleFollow(list, `f${i}`);
    expect(list.filter((a) => a.fol).length).toBe(5);
    expect(toggleFollow(list, 'f6').filter((a) => a.fol).length).toBe(4);
  });
  it('writes a report with tiles, up to three headlines and one short line per season', () => {
    const list = playOut(aClass(11));
    const rep = alumniReport(list, 2031);
    expect(rep.headlines.length).toBeLessThanOrEqual(3);
    expect(rep.rows.length).toBe(list.length);
    list.forEach((a) => expect(seasonLine(a.pos, a.seasons[0]).length).toBeLessThan(34));
    expect(isDraftBound({ id: 'x', st: 2 })).toBe(false);
  });
});
