import { describe, it, expect } from 'vitest';
import { loadStateTeams, TEAM_STATES } from '../../data/teamData';
import { TEAM_MANIFEST } from '../../data/teamManifest';
import { buildLightLeague, simulateLightWeek } from '../nationalWorld';
import { classRulesFor } from '../classRules';
import { LAST_REGULAR_SEASON_WEEK, STATE_FINAL_WEEK } from '../scheduleEngine';
import { rivalryLocks } from '../rivalryEngine';
import { leagueRegionTeams } from '../league';

// Every class of every state from the real team files (the game's own data, hand-tuned schools and class moves
// included), scheduled and played through its title games on the class engine, as the background world plays them.
describe('The class engine on the real team data', () => {
  it('every class: a sound schedule, rivals booked, a champion per bracket', async () => {
    const problems: string[] = [];
    let classes = 0;
    let teams = 0;
    let rivalGames = 0;
    for (const state of TEAM_STATES) {
      const data = (await loadStateTeams(state))!;
      for (const c of data.classes) {
        if (!classRulesFor(state, c.className)) {
          problems.push(`${state} ${c.className}: no rules`);
          continue;
        }
        const where = `${state} ${c.className}`;
        const l = buildLightLeague(state, 2026, undefined, c.className);
        classes++;
        teams += l.teams.length;
        const ids = new Set(l.teams.map((t) => t.id));
        if (ids.size !== l.teams.length) problems.push(`${where}: duplicate team ids`);
        for (let w = 1; w <= LAST_REGULAR_SEASON_WEEK; w++) {
          const playing = l.schedule.filter((g) => g.week === w).flatMap((g) => [g.homeTeamId, g.awayTeamId]);
          if (new Set(playing).size !== playing.length) problems.push(`${where}: a team plays twice in week ${w}`);
        }
        const pairs = l.schedule.map((g) => [g.homeTeamId, g.awayTeamId].sort().join('|'));
        if (new Set(pairs).size !== pairs.length) problems.push(`${where}: a pair meets twice`);
        if (l.schedule.some((g) => g.week === 8)) problems.push(`${where}: a game in the out-of-state week`);
        const locks = rivalryLocks(leagueRegionTeams(l.league, l.teams));
        for (const [a, b] of [...locks.district, ...locks.nonDistrict]) {
          if (!l.schedule.some((g) => (g.homeTeamId === a && g.awayTeamId === b) || (g.homeTeamId === b && g.awayTeamId === a))) problems.push(`${where}: rivals ${a} / ${b} not booked`);
          else rivalGames++;
        }
        for (let w = 1; w <= STATE_FINAL_WEEK; w++) simulateLightWeek(l, w);
        if (!l.bracket) problems.push(`${where}: no playoffs`);
        else {
          if (l.bracket.isPlayoffsActive) problems.push(`${where}: playoffs unfinished`);
          l.bracket.divisions.forEach((d) => d.championTeamId && ids.has(d.championTeamId) ? undefined : problems.push(`${where} ${d.name}: no champion`));
        }
      }
    }
    expect(problems).toEqual([]);
    expect(classes).toBe(TEAM_STATES.reduce((n, st) => n + (TEAM_MANIFEST.find((m) => m.state === st)?.classes.length ?? 0), 0));
    expect(teams).toBe(TEAM_MANIFEST.reduce((n, m) => n + m.schools, 0));
    expect(rivalGames).toBeGreaterThan(250); // the rivalry sheet's pairs that share a class
  }, 600_000);
});
