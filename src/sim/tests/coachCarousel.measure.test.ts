import { describe, it } from 'vitest';
import { loadStateTeams } from '../../data/teamData';
import { buildLightLeague, simulateLightWeek, LightLeague } from '../nationalWorld';
import { STATE_FINAL_WEEK } from '../scheduleEngine';
import { buildCoachWorld, retireOld, yearlyUpdate, seededRng } from '../coachWorld';
import { runMarket } from '../coachOffers';
import { schoolOf } from '../coachWorldGlue';
import { classRulesFor } from '../classRules';

// Carousel balance run (Phase 6 coach world). Skipped unless HSFC_MEASURE=1:
//   HSFC_MEASURE=1 HSFC_SEEDS=20 HSFC_YEARS=30 HSFC_CLASS=<class name> npx vitest run src/sim/tests/coachCarousel.measure.test.ts
// One class of one state as a light league for 30 years. Modes: OFF = the old rule (a head coach changes 8% a year,
// no effect on prestige), ON = the coach market runs on the real schools every off-season (no prestige effect: the
// market never writes prestige), NUDGE = ON plus the plan's what-if (the school that loses a coach whose team won >= 12
// games -1, the school that hires a proven head coach +1), only here in the harness, not in the game.
// Reports: title turnover (distinct champions per year, share of champions new in the last 5 seasons), top-25 staying
// top-25 after 5 years, prestige spread (stdev) at the end.

const stdev = (xs: number[]) => {
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length);
};

type Mode = 'OFF' | 'ON' | 'NUDGE';

function run(mode: Mode, seed: number, years: number, state: string, cls: string) {
  let league: LightLeague = buildLightLeague(state, 2026, undefined, cls);
  const rng = seededRng(`carousel:${mode}:${seed}`);
  const world = buildCoachWorld(league.teams.map((t) => ({ ...schoolOf(t), headCoachName: t.staff.headCoachName })), 2026, rng);
  const champions: string[] = [];
  let top0: string[] = [];
  let top5Kept = 0;
  for (let y = 0; y < years; y++) {
    const year = 2026 + y;
    for (let w = 1; w <= STATE_FINAL_WEEK + 1; w++) simulateLightWeek(league, w);
    const champs = (league.bracket?.divisions ?? []).map((d) => d.championTeamId).filter(Boolean) as string[];
    champions.push(...champs);
    if (y === 0) top0 = [...league.teams].sort((a, b) => b.prestige - a.prestige).slice(0, 25).map((t) => t.id);
    if (y === 5) {
      const top5 = new Set([...league.teams].sort((a, b) => b.prestige - a.prestige).slice(0, 25).map((t) => t.id));
      top5Kept = top0.filter((id) => top5.has(id)).length;
    }
    if (mode !== 'OFF') {
      const byId = new Map(league.teams.map((t) => [t.id, t]));
      const before = { ...world.headOf };
      yearlyUpdate(world, year, rng, new Set(), (id) => {
        const t = byId.get(id);
        return t ? { wins: t.record.wins, losses: t.record.losses } : undefined;
      });
      retireOld(world, year, rng, new Set());
      const schools = league.teams.map(schoolOf);
      runMarket({ world, schools, userSchool: { ...schools[0], id: '__nobody__' }, year, staff: [], seed: `s${seed}` });
      if (mode === 'NUDGE')
        Object.keys(world.headOf).forEach((id) => {
          const t = byId.get(id);
          if (!t || world.headOf[id] === before[id]) return;
          t.prestige = Math.min(99, t.prestige + 1); // proven winner hired
          const lost = before[id] && champs.includes(id);
          if (lost) t.prestige = Math.max(40, t.prestige - 2);
        });
    }
    league = buildLightLeague(state, year + 1, league, cls);
  }
  const distinctLast10 = new Set(champions.slice(-10 * Math.max(1, champions.length / years))).size;
  return { champions, top5Kept, spread: stdev(league.teams.map((t) => t.prestige)), distinctLast10, per: champions.length / years };
}

describe.skipIf(!process.env.HSFC_MEASURE)('Coach carousel balance', () => {
  it('measures title turnover and prestige spread, carousel on vs off', async () => {
    const state = process.env.HSFC_STATE ?? 'Texas';
    await loadStateTeams(state);
    const data = await loadStateTeams(state);
    const cls = process.env.HSFC_CLASS ?? data!.classes.find((c) => classRulesFor(state, c.className))!.className;
    const seeds = Number(process.env.HSFC_SEEDS ?? 20);
    const years = Number(process.env.HSFC_YEARS ?? 30);
    const modes: Mode[] = (process.env.HSFC_MODES ?? 'OFF,ON,NUDGE').split(',') as Mode[];
    for (const mode of modes) {
      const rows = Array.from({ length: seeds }, (_, s) => run(mode, s, years, state, cls));
      const avg = (f: (r: (typeof rows)[0]) => number) => +(rows.reduce((a, r) => a + f(r), 0) / rows.length).toFixed(2);
      // title turnover: a champion who had not won in the previous 5 seasons (share of all titles)
      const fresh = rows.map((r) => {
        const per = Math.round(r.per) || 1;
        let n = 0;
        for (let y = 5; y < years; y++) {
          const recent = new Set(r.champions.slice((y - 5) * per, y * per));
          r.champions.slice(y * per, (y + 1) * per).forEach((c) => !recent.has(c) && n++);
        }
        return n / (per * (years - 5));
      });
      console.log('CAROUSEL', mode, JSON.stringify({ class: cls, seeds, years, titlesPerYear: avg((r) => r.per), freshChampShare: +(fresh.reduce((a, b) => a + b, 0) / fresh.length).toFixed(3), top25StillTop25After5: avg((r) => r.top5Kept), prestigeStdevEnd: avg((r) => r.spread) }));
    }
  }, 6 * 3600_000);
});
