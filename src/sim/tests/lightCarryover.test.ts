import { describe, it, expect } from 'vitest';
import { buildLightLeague } from '../nationalWorld';
import { LIGHT_STARTERS } from '../../generators/rosterGenerator';
import { slimLightLeagues, fatLightLeagues } from '../lightSlim';
import { Player } from '../../types/game';

describe('Other leagues keep their players', () => {
  it('juniors become seniors with the same id and career, seniors graduate, open spots are filled with freshmen', () => {
    const first = buildLightLeague('Alabama', 2026);
    // Give every player a season to carry into the career
    first.teams.forEach((t) => t.roster.forEach((p) => (p.stats.passYards = 100)));
    const classOf = new Map<string, Player>();
    first.teams.forEach((t) => t.roster.forEach((p) => classOf.set(p.id, { ...p, stats: { ...p.stats } })));
    const graduates: Player[] = [];
    const second = buildLightLeague('Alabama', 2027, first, undefined, undefined, (_, g) => graduates.push(...g));
    const leaders = LIGHT_STARTERS.reduce((n, [, count]) => n + count, 0);
    let kept = 0, fresh = 0;
    second.teams.forEach((t) => {
      expect(t.roster).toHaveLength(leaders);
      t.roster.forEach((p) => {
        const before = classOf.get(p.id);
        if (!before) {
          fresh++;
          expect(p.classYear).toBe('Freshman');
          expect(p.careerStats?.passYards ?? 0).toBe(0);
          return;
        }
        kept++;
        expect(before.classYear).not.toBe('Senior');
        expect(p.careerStats?.passYards).toBe(100); // last season is in the career now
        expect(p.stats.passYards).toBe(0);
      });
      // names do not repeat on a team
      expect(new Set(t.roster.map((p) => `${p.firstName} ${p.lastName}`)).size).toBe(t.roster.length);
    });
    expect(kept).toBeGreaterThan(0);
    expect(fresh).toBeGreaterThan(0);
    expect(graduates.length).toBeGreaterThan(0);
    expect(graduates.every((p) => classOf.get(p.id)?.classYear === 'Senior')).toBe(true);
  });

  it('career totals survive the save diet', () => {
    const first = buildLightLeague('Alabama', 2026);
    first.teams.forEach((t) => t.roster.forEach((p) => (p.stats.rushYards = 50)));
    const second = buildLightLeague('Alabama', 2027, first);
    const back = fatLightLeagues(slimLightLeagues([second]))[0];
    second.teams.forEach((t, i) =>
      t.roster.forEach((p, j) => expect(back.teams[i].roster[j].careerStats?.rushYards ?? 0).toBe(p.careerStats?.rushYards ?? 0))
    );
  });
});
