import { describe, it, expect } from 'vitest';
import { gzipSync } from 'node:zlib';
import { coachPrice, formatPrice, priceOf, seasonCost } from '../staffContracts';
import { COACH_ROLES, coachGrade, staffGameDayEdge, eliteStaff } from '../coachingStaff';
import { buildCoachWorld, candidatesFor, CANDIDATE_BANDS, CoachWorld, hireFromWorld, leaveStaff, ratingChange, retireOld, seededRng, WorldSchool, yearlyUpdate, applyDrift, makeCoach, upgradeStaff } from '../coachWorld';
import { bonusOptions, resolveStay, runMarket, StaffEntry, stayScore, StayInput, staysFor } from '../coachOffers';

const schools = (n: number, rng: () => number): WorldSchool[] =>
  Array.from({ length: n }, (_, i) => ({ id: `t${i}`, name: `School ${i}`, city: `City ${i % 20}`, state: 'Texas', districtId: `d${i % 12}`, prestige: Math.round(20 + rng() * 70), wins: Math.floor(rng() * 11), losses: Math.floor(rng() * 11) }));

const staffEntries = (world: CoachWorld, n: number, currency: 'CP' | 'DUCATS', rng: () => number): StaffEntry[] =>
  Array.from({ length: n }, (_, i) => {
    const c = makeCoach(world, rng, { season: 2030, rating: 55 + Math.floor(rng() * 14), age: 26 + Math.floor(rng() * 25) });
    world.coaches[c.id] = c;
    const role = COACH_ROLES[i % COACH_ROLES.length].role;
    return { coachId: c.id, role, currency, seasonsServed: 1 + Math.floor(rng() * 4), nextPaid: false, underContract: rng() < 0.5, success: [2, 1.5, 1, 0.5][Math.floor(rng() * 4)] };
  });

describe('Coach prices in the hiring currency', () => {
  it('a Coach Point coach who improves stays in Coach Points and costs about 40 more a grade step', () => {
    expect(formatPrice(coachPrice(68, 'CP'))).toBe('₡200');
    expect(formatPrice(coachPrice(72, 'CP'))).toBe('₡240'); // B
    expect(formatPrice(coachPrice(77, 'CP'))).toBe('₡280'); // B+
    expect(formatPrice(coachPrice(82, 'CP'))).toBe('₡320'); // A
    expect(formatPrice(coachPrice(87, 'CP'))).toBe('₡360'); // A+
    expect(formatPrice(coachPrice(92, 'CP'))).toBe('₡400'); // S
    expect(formatPrice(coachPrice(98, 'CP'))).toBe('₡440'); // S+
    for (let r = 50; r <= 99; r++) expect(coachPrice(r, 'CP').currency).toBe('CP');
  });
  it('a ducat coach who slips below B renews in Coach Points, and the currency never moves up', () => {
    expect(formatPrice(coachPrice(62, 'DUCATS'))).toBe('₡150');
    expect(formatPrice(coachPrice(97, 'DUCATS'))).toBe('₾100');
    expect(coachPrice(60)).toEqual(coachPrice(60, 'CP'));
  });
  it('adds up a staff by each coach\'s own currency', () => {
    const cost = seasonCost([{ role: 'QUARTERBACKS', name: 'a', rating: 82, effectIds: [], currency: 'CP' }, { role: 'RUNNING_BACKS', name: 'b', rating: 82, effectIds: [] }]);
    expect(cost).toEqual({ cp: 320, ducats: 25 });
    expect(priceOf({ rating: 50 }).amount).toBe(50);
  });
  it('the staff edge stays capped at +2 for a fully grown staff', () => {
    expect(staffGameDayEdge(eliteStaff())).toBeLessThanOrEqual(2);
  });
});

describe('The stay check', () => {
  const base: StayInput = { loyalty: 1, fromHere: false, yearsHere: 2, offerType: 'HEAD_JOB', biggerProgram: false, bonus: 0, roll: 0 };
  it('is monotonic in the bonus', () => {
    for (const loyalty of [0, 1, 2] as const)
      for (const offerType of ['HEAD_JOB', 'COORDINATOR', 'BIGGER_JOB'] as const)
        for (let roll = -10; roll <= 10; roll += 5) {
          let was = false;
          for (const bonus of [0, 50, 100, 150, 200]) {
            const stays = staysFor({ ...base, loyalty, offerType, roll, bonus });
            expect(stays || !was).toBe(true); // once he stays, a bigger bonus keeps him
            was = stays;
          }
        }
    expect(stayScore({ ...base, bonus: 200 })).toBeGreaterThan(stayScore(base));
  });
  it('a loyal hometown coach stays at ₡0, a restless one does not', () => {
    expect(staysFor({ ...base, loyalty: 2, fromHere: true, yearsHere: 4, offerType: 'COORDINATOR' })).toBe(true);
    expect(staysFor({ ...base, loyalty: 0 })).toBe(false);
  });
  it('bonus steps are multiples of 50, at most a season of pay, charged only on a stay, and never for a ducat coach', () => {
    expect(bonusOptions(150)).toEqual([0, 50, 100, 150]);
    expect(bonusOptions(50)).toEqual([0, 50]);
    expect(bonusOptions(440)).toEqual([0, 50, 100, 150, 200]);
    const rng = seededRng('bonus');
    for (let i = 0; i < 2000; i++) {
      const input: StayInput = { loyalty: Math.floor(rng() * 3) as 0 | 1 | 2, fromHere: rng() < 0.3, yearsHere: Math.floor(rng() * 8), offerType: (['HEAD_JOB', 'COORDINATOR', 'BIGGER_JOB'] as const)[Math.floor(rng() * 3)], biggerProgram: rng() < 0.5, bonus: Math.floor(rng() * 300) - 20, roll: Math.floor(rng() * 21) - 10 };
      const price = [50, 100, 150, 200][Math.floor(rng() * 4)];
      const out = resolveStay(input, 'CP', price)!;
      expect(out.charged).toBeGreaterThanOrEqual(0);
      expect(out.charged % 50).toBe(0);
      expect(out.charged).toBeLessThanOrEqual(price);
      if (!out.stays) expect(out.charged).toBe(0);
      expect(resolveStay(input, 'DUCATS', 25)).toBeNull();
    }
  });
  it('shares of coaches who stay (reported by the balance run)', () => {
    const rng = seededRng('shares');
    const share = (bonus: number, offerType: StayInput['offerType']) => {
      let stay = 0;
      const n = 10000;
      for (let i = 0; i < n; i++)
        if (staysFor({ loyalty: ([0, 0, 1, 1, 1, 2, 2][Math.floor(rng() * 7)]) as 0 | 1 | 2, fromHere: rng() < 0.25, yearsHere: Math.floor(rng() * 6), offerType, biggerProgram: rng() < 0.5, bonus, roll: Math.floor(rng() * 21) - 10 })) stay++;
      return stay / n;
    };
    const out = { head0: share(0, 'HEAD_JOB'), head200: share(200, 'HEAD_JOB'), coord0: share(0, 'COORDINATOR'), coord200: share(200, 'COORDINATOR') };
    console.log('stay shares', JSON.stringify(out));
    expect(out.head200).toBeGreaterThan(out.head0);
    // measured with HEAD_JOB_PULL 25: head 0.13 / 0.72, coordinator 0.13 / 0.72 (owner target 1 in 4 / 1 in 2 needs a smaller bonus weight, see report)
    expect(out.head0).toBeGreaterThan(0.08);
    expect(out.head0).toBeLessThan(0.2);
    expect(out.head200).toBeGreaterThan(0.62);
    expect(out.head200).toBeLessThan(0.82);
    expect(out.coord0).toBeGreaterThan(0.08);
    expect(out.coord0).toBeLessThan(0.2);
    expect(out.coord200).toBeGreaterThan(0.62);
    expect(out.coord200).toBeLessThan(0.82);
  });
});

describe('The coach market', () => {
  it('never approaches a ducat coach, a paid season, or more than two coaches a year', () => {
    let offersCp = 0;
    const years = 600;
    for (let y = 0; y < years; y++) {
      const rng = seededRng(`w${y}`);
      const list = schools(100, rng);
      const world = buildCoachWorld(list, 2030, rng);
      const cp = staffEntries(world, 17, 'CP', rng);
      const du = staffEntries(world, 17, 'DUCATS', rng);
      const paid = staffEntries(world, 5, 'CP', rng).map((e) => ({ ...e, nextPaid: true }));
      const res = runMarket({ world, schools: list.slice(1), userSchool: list[0], year: 2031, staff: [...cp, ...du, ...paid], seed: `s${y}` });
      expect(res.offers.length).toBeLessThanOrEqual(2);
      res.offers.forEach((o) => {
        expect(du.some((e) => e.coachId === o.coachId)).toBe(false);
        expect(paid.some((e) => e.coachId === o.coachId)).toBe(false);
        expect(['LOCAL', 'OUT_OF_DISTRICT', 'OUT_OF_STATE']).toContain(o.locality);
      });
      offersCp += res.offers.length;
    }
    const perYear = offersCp / years;
    console.log('offers a year for a full Coach Point staff', perYear.toFixed(2));
    expect(perYear).toBeGreaterThan(0.2);
    expect(perYear).toBeLessThan(0.9);
  });
  it('keeps one head coach in every school and moves the best coaches to bigger jobs', () => {
    const rng = seededRng('moves');
    const list = schools(120, rng);
    const world = buildCoachWorld(list, 2030, rng);
    for (let y = 2031; y < 2051; y++) {
      retireOld(world, y, rng, new Set());
      runMarket({ world, schools: list.slice(1), userSchool: list[0], year: y, staff: [], seed: 'x' });
      yearlyUpdate(world, y, rng, new Set(), () => ({ wins: 6, losses: 4 }));
      list.slice(1).forEach((s) => expect(world.headOf[s.id]).toBeTruthy());
    }
    Object.values(world.coaches).forEach((c) => {
      expect(c.rating).toBeGreaterThanOrEqual(50);
      expect(c.rating).toBeLessThanOrEqual(99);
      expect(c.history.length).toBeLessThanOrEqual(8);
    });
    expect(JSON.stringify(world).length).toBeLessThan(450_000);
    console.log('world after 20 years', Object.keys(world.coaches).length, 'records,', JSON.stringify(world).length, 'bytes raw,', gzipSync(JSON.stringify(world)).length, 'gz');
  });
});

describe('The pool and candidates', () => {
  it('always lists all four grades for every role, stable for the same seed', () => {
    const rng = seededRng('pool');
    const world = buildCoachWorld(schools(60, rng), 2030, rng);
    for (const info of COACH_ROLES) {
      const a = candidatesFor(world, info.role, 'team:2031:3', 2031);
      const b = candidatesFor(world, info.role, 'team:2031:3', 2031);
      expect(a.map((c) => c.record.id)).toEqual(b.map((c) => c.record.id));
      expect(a.length).toBeGreaterThanOrEqual(4);
      CANDIDATE_BANDS.forEach(([lo, hi], i) => expect(a[i].rating >= Math.min(lo, 50) && a[i].rating <= hi).toBe(true));
      a.forEach((c) => expect(c.effectIds.length).toBeGreaterThan(0));
    }
    // even an empty pool lists four
    const empty = { ...world, coaches: {} } as CoachWorld;
    expect(candidatesFor(empty, 'QUARTERBACKS', 'x:1:1', 2031)).toHaveLength(4);
  });
  it('a hired coach keeps his effects, leaves as a free agent and former staff, and old saves get records', () => {
    const rng = seededRng('hire');
    const list = schools(30, rng);
    const world = buildCoachWorld(list, 2030, rng);
    const cand = candidatesFor(world, 'QUARTERBACKS', 'u:2031:3', 2031)[2];
    const hired = hireFromWorld(world, cand.record, 'QUARTERBACKS', list[0], 2031, rng);
    expect(hired.coachId).toBe(cand.record.id);
    expect(world.formerStaff).toContain(cand.record.id);
    expect(hired.currency).toBe(coachGrade(cand.rating) === 'C' || coachGrade(cand.rating) === 'C+' || coachGrade(cand.rating) === 'D+' || coachGrade(cand.rating) === 'D' ? 'CP' : 'DUCATS');
    leaveStaff(world, cand.record.id, 2032);
    expect(world.coaches[cand.record.id].job.teamId).toBeNull();
    expect(world.coaches[cand.record.id].worked?.[0]).toMatchObject({ from: 2031, to: 2032 });
    const old = upgradeStaff(world, [{ role: 'RUNNING_BACKS', name: 'Pat Moore', rating: 60, effectIds: ['ball_security'] }], list[0], 2031, rng);
    expect(old[0].coachId).toBeTruthy();
    expect(world.coaches[old[0].coachId!].last).toBe('Moore');
  });
});

describe('Growth', () => {
  it('moves ratings -4 to +4, holds your staff in drift, and applies it at renewal', () => {
    expect(ratingChange(25, { wins: 10, losses: 1, title: true }, 1)).toBeLessThanOrEqual(4);
    expect(ratingChange(65, { wins: 0, losses: 10 }, -1)).toBeGreaterThanOrEqual(-4);
    const rng = seededRng('growth');
    const list = schools(20, rng);
    const world = buildCoachWorld(list, 2030, rng);
    const c = world.coaches[world.headOf[list[0].id]];
    const before = c.rating;
    yearlyUpdate(world, 2031, rng, new Set([c.id]), () => ({ wins: 11, losses: 1, title: true }));
    expect(c.rating).toBe(before);
    expect(c.drift).toBeGreaterThan(0);
    applyDrift(world, c.id);
    expect(c.rating).toBeGreaterThanOrEqual(before);
    expect(c.drift).toBe(0);
  });
  it('the pool keeps every band over 30 years', () => {
    const rng = seededRng('bands');
    const list = schools(80, rng);
    const world = buildCoachWorld(list, 2030, rng);
    for (let y = 2031; y < 2061; y++) {
      retireOld(world, y, rng, new Set());
      runMarket({ world, schools: list, userSchool: { ...list[0], id: 'me' }, year: y, staff: [], seed: 'b' });
      yearlyUpdate(world, y, rng, new Set(), () => ({ wins: 5, losses: 5 }));
    }
    const cands = candidatesFor(world, 'LINEBACKERS', 'x:2061:1', 2061);
    expect(cands.length).toBeGreaterThanOrEqual(4);
    Object.values(world.coaches).forEach((c) => expect(c.rating >= 50 && c.rating <= 99).toBe(true));
  });
});
