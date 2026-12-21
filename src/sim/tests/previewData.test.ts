import { describe, expect, it } from 'vitest';
import { generateDistrictTeams } from '../../generators/rosterGenerator';
import { gameDayLineup, teamStarterRating } from '../macroSim';
import { outReason, playersOut, unitRatings, watchList, watchRows } from '../previewData';
import type { Team } from '../../types/game';

const team = (): Team => generateDistrictTeams()[0];
const bestStarter = (t: Team, positions: string[]) =>
  t.roster.filter((p) => p.depthChartTier === 1 && positions.includes(p.position)).sort((a, b) => b.overallRating - a.overallRating)[0];

describe('Match preview data', () => {
  it('rates the team as it will play: a hurt starter lowers OVR and his unit, not the other', () => {
    const t = team();
    const before = unitRatings(t);
    expect(before.overall).toBeGreaterThan(30);
    const qb = bestStarter(t, ['QB']);
    qb.condition.injuryStatus = 'MODERATE';
    qb.condition.injuryWeeksRemaining = 2;
    const after = unitRatings(t);
    expect(after.offense).toBeLessThanOrEqual(before.offense);
    expect(after.defense).toBe(before.defense);
    expect(after.overall).toBeLessThanOrEqual(before.overall);
    // the same lineup the simulation plays (the base team rating adds the staff's edge on top)
    const lineup = gameDayLineup(t);
    expect(Math.abs(after.overall - (teamStarterRating(t) - ((t.gameDayEdge ?? 0) + (t.fridayEdge ?? 0))))).toBeLessThanOrEqual(1);
    expect(lineup.length).toBeGreaterThan(0);
  });

  it('never lists a player who is out as a starter to watch; the man replacing him can be', () => {
    const t = team();
    const star = bestStarter(t, ['QB']);
    const watchedBefore = watchList(t).QB;
    expect(watchedBefore?.id).toBe(star.id);
    star.academics.isEligible = false;
    const watched = watchList(t);
    expect(watched.QB?.id).not.toBe(star.id);
    const everyone = Object.values(watched).filter(Boolean).map((p) => p!.id);
    expect(everyone).not.toContain(star.id);
  });

  it('lists each starter who is out once, with the reason and the replacement', () => {
    const t = team();
    const [a, b, c, d] = t.roster.filter((p) => p.depthChartTier === 1 && p.position !== 'K' && p.position !== 'P').sort((x, y) => y.overallRating - x.overallRating);
    a.condition.injuryStatus = 'MODERATE';
    a.condition.injuryWeeksRemaining = 3;
    b.academics.isEligible = false;
    c.condition.injuryStatus = 'DINGED';
    c.condition.injuryWeeksRemaining = 1;
    c.condition.isSuspended = true;
    d.condition.injuryStatus = 'SEASON_ENDING';
    d.condition.injuryWeeksRemaining = 20;
    const out = playersOut(t);
    expect(out.map((r) => r.player.id).sort()).toEqual([a.id, b.id, c.id, d.id].sort());
    const reason = (id: string) => out.find((r) => r.player.id === id)!;
    expect(reason(a.id)).toMatchObject({ reason: 'INJURY', pill: 'Injury · 3' });
    expect(reason(b.id)).toMatchObject({ reason: 'GRADES', pill: 'Grades' });
    expect(reason(c.id)).toMatchObject({ reason: 'SUSPENDED', pill: 'Suspended' });
    expect(reason(d.id)).toMatchObject({ reason: 'SEASON', pill: 'Season' });
    // best player out first
    expect(out.map((r) => r.player.overall)).toEqual([...out.map((r) => r.player.overall)].sort((x, y) => y - x));
    // a replacement is a healthy, eligible player who is not the starter
    out.forEach((r) => {
      if (!r.replacement) return;
      const sub = t.roster.find((p) => p.id === r.replacement!.id)!;
      expect(sub.id).not.toBe(r.player.id);
      expect(sub.academics.isEligible && sub.condition.injuryStatus === 'HEALTHY').toBe(true);
    });
  });

  it('shows nobody out for a healthy team, and nobody is out for a second-stringer', () => {
    const t = team();
    expect(playersOut(t)).toEqual([]);
    const backup = t.roster.find((p) => p.depthChartTier === 2)!;
    backup.condition.injuryStatus = 'MODERATE';
    backup.condition.injuryWeeksRemaining = 2;
    expect(playersOut(t)).toEqual([]);
    expect(outReason(backup)).toMatchObject({ reason: 'INJURY' });
  });

  it('puts the two teams side by side, one row per group', () => {
    const [us, them] = generateDistrictTeams();
    const rows = watchRows(them, us);
    expect(rows.map((r) => r.slot)).toEqual(['QB', 'RUSH', 'REC', 'DEF']);
    rows.forEach((r) => {
      expect(r.us?.position ?? '').not.toBe('');
      expect(r.us?.name).toMatch(/^[A-Z]\. /);
    });
  });
});
