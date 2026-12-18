import { describe, it, expect, vi } from 'vitest';

vi.mock('../../services/db', () => ({ persistSaveGame: vi.fn(async () => undefined) }));
import { useGameStore } from '../../store/gameStore';
import { fatLightLeagues, slimLightLeagues } from '../lightSlim';
import { compressText } from '../../services/saveCodec';

describe('the save diet', () => {
  it('slims the other states\' light players and brings back everything the game reads', async () => {
    useGameStore.getState().newGame('MEDIUM', 'Texas');
    for (let i = 0; i < 6; i++) useGameStore.getState().advanceWeek();
    const leagues = useGameStore.getState().nationalLeagues;
    const slim = slimLightLeagues(leagues);
    const whole = JSON.stringify(leagues);
    const small = JSON.stringify(slim);
    expect(small.length).toBeLessThan(whole.length * 0.6);
    const gz = (await compressText(small)).byteLength / (await compressText(whole)).byteLength;
    expect(gz).toBeLessThan(0.8);

    // the game's own leagues are untouched, and a round trip through JSON keeps every field the screens and rankings use
    expect(leagues[0].teams[0].roster[0].attributes.stamina).toBeDefined();
    const back = fatLightLeagues(JSON.parse(small));
    let light = 0;
    leagues.forEach((l, i) =>
      l.teams.forEach((t, j) => {
        const b = back[i].teams[j];
        expect(b.roster.length).toBe(t.roster.length);
        if (t.lightRating === undefined) {
          expect(b.roster).toEqual(t.roster); // a team with a full roster is kept whole
          return;
        }
        t.roster.forEach((p, k) => {
          light += 1;
          const q = b.roster[k];
          expect([q.id, q.firstName, q.lastName, q.position, q.classYear, q.age, q.overallRating, q.potential, q.depthChartTier, q.recruiting.starRating]).toEqual([p.id, p.firstName, p.lastName, p.position, p.classYear, p.age, p.overallRating, p.potential, p.depthChartTier, p.recruiting.starRating]);
          expect([q.attributes.speed, q.attributes.strength, q.attributes.agility]).toEqual([p.attributes.speed, p.attributes.strength, p.attributes.agility]);
          expect(q.stats).toEqual(p.stats);
        });
      })
    );
    expect(light).toBeGreaterThan(1000);
  }, 120_000);

  it('a save from before the diet loads the same way', () => {
    const leagues = useGameStore.getState().nationalLeagues;
    const back = fatLightLeagues(JSON.parse(JSON.stringify(leagues)));
    expect(back[0].teams[0].roster).toEqual(leagues[0].teams[0].roster);
  });
});
