import { describe, it, expect, vi } from 'vitest';

vi.mock('../../services/db', () => ({ persistSaveGame: vi.fn(async () => undefined) }));
import { useGameStore } from '../../store/gameStore';
import { careerFromRows } from '../almanacWriter';
import { RECORD_FLOORS } from '../recordBook';

const store = useGameStore;

/** Plays the coach's school to the banquet (the board keeps the coach employed). */
function playToBanquet(year = store.getState().currentYear) {
  for (let guard = 0; guard < 80 && !(store.getState().isBanquetActive && store.getState().currentYear === year); guard++) {
    if (store.getState().isBanquetActive) store.getState().finishBanquet();
    const user = store.getState().leagueTeams.find((t) => t.id === store.getState().userTeamId)!;
    user.programMeters.schoolBoardTrust = 90;
    store.getState().advanceWeek();
  }
  return store.getState();
}

describe('the banquet archive', () => {
  it('writes the season, the coach\'s players and every bracket into the almanac before the seniors leave', () => {
    store.getState().newGame('MEDIUM', 'Georgia');
    const s = playToBanquet();
    expect(s.isBanquetActive).toBe(true);
    const a = s.almanac;
    expect(a.seasons).toHaveLength(1);
    const season = a.seasons[0];
    const user = s.leagueTeams.find((t) => t.id === s.userTeamId)!;
    expect(season.y).toBe(s.currentYear);
    expect(season.schoolId).toBe(user.id);
    expect([season.w, season.l]).toEqual([user.record.wins, user.record.losses]);
    expect(season.results.length).toBeGreaterThan(5);
    // the coach's simmed games are in the almanac with names, numbers, totals and a line score that adds up
    expect(a.games.length).toBeGreaterThan(5);
    a.games.forEach((g) => {
      expect(g.sim).toBe(1);
      expect(g.quarters[0].reduce((x, y) => x + y, 0)).toBe(g.score[0]);
      expect(g.quarters[1].reduce((x, y) => x + y, 0)).toBe(g.score[1]);
      g.lines.forEach((l) => expect(l[1].length).toBeGreaterThan(2));
      expect(g.totals[0].yds).toBe(g.totals[0].pass + g.totals[0].rush);
    });
    expect(season.results.every((r) => r.length >= 7)).toBe(true);
    expect(season.top25.length).toBeGreaterThan(0);
    expect(season.awards.length).toBeGreaterThan(0);
    expect(season.champions.length).toBeGreaterThan(0);
    // the record book only holds marks over their floors (a season may have none: a 200-yard game is rare), at every level
    const floor = (stat: string, span: string) => RECORD_FLOORS[stat]?.[span === 'game' ? 0 : span === 'season' ? 1 : 2] ?? 1;
    (['school', 'class', 'state', 'national'] as const).forEach((scope) =>
      Object.entries(a.records[scope] ?? {}).forEach(([stat, spans]) => Object.entries(spans).forEach(([span, list]) => (list ?? []).forEach((e) => expect(e.v, `${scope} ${stat} ${span}`).toBeGreaterThanOrEqual(floor(stat, span)))))
    );
    // a first season is quiet: nobody has 220 tackles in a career yet, and no mark under its floor is in the book
    expect(a.records.school?.tackles?.career ?? []).toEqual([]);
    // every bracket is kept, ids only, with a name table that names every team in them
    expect(season.bracket).toBeTruthy();
    const ids = [season.bracket!, ...(season.otherBrackets ?? [])].flatMap((b) => b.divisions.flatMap((d) => d.rounds.flat().flatMap((n) => [n.team1.id, n.team2.id])));
    expect(ids.length).toBeGreaterThan(0);
    ids.forEach((id) => expect(season.names?.[id], id).toBeTruthy());
    expect(JSON.stringify(season.bracket)).not.toContain('"roster"');
    // every player on the roster has a row, and the seniors are marked as graduating
    expect(Object.keys(a.players).length).toBe(user.roster.length);
    const seniors = user.roster.filter((p) => p.classYear === 'Senior');
    expect(seniors.length).toBeGreaterThan(0);
    seniors.forEach((p) => expect(a.players[p.id].grad).toBe(s.currentYear));
    user.roster.forEach((p) => {
      const h = a.players[p.id];
      expect(h.rows).toHaveLength(1);
      expect(h.rows[0].ovr).toBe(p.overallRating);
      expect(h.num).toBe(p.num);
      expect(careerFromRows(h.rows).rushYards).toBe(p.stats.rushYards);
    });
  }, 300_000);

  it('a second banquet adds a season and a row for each returning player, not a copy of the first', () => {
    const first = store.getState().almanac;
    const s = playToBanquet(first.seasons[0].y + 1);
    expect(s.isBanquetActive).toBe(true);
    expect(s.almanac.seasons.map((x) => x.y)).toEqual([first.seasons[0].y, s.currentYear]);
    const returning = Object.values(s.almanac.players).filter((p) => p.rows.length === 2);
    expect(returning.length).toBeGreaterThan(0);
    returning.forEach((p) => expect(p.rows[1].ovr0).toBe(p.rows[0].ovr));
  }, 400_000);

  it('saves the coach\'s signees as alumni at the banquet and gives last year\'s class its first yearly line at the next one', () => {
    const s = store.getState();
    const year = s.currentYear;
    const signedNow = s.alumni.filter((a) => a.cy === year);
    // the class that signs at this banquet starts next year: no line yet, and the school is kept with the alum
    signedNow.forEach((a) => {
      expect(a.seasons).toEqual([]);
      expect(a.sn).toBe(s.leagueTeams.find((t) => t.id === s.userTeamId)!.name);
    });
    // the first banquet's class has one line, written at this banquet
    const earlier = s.alumni.filter((a) => a.cy === year - 1);
    expect(earlier.length).toBeGreaterThan(0);
    earlier.forEach((a) => expect(a.seasons.map((x) => x.y)).toEqual([year]));
    // every alum is a signee, nobody twice
    expect(new Set(s.alumni.map((a) => a.id)).size).toBe(s.alumni.length);
  }, 60_000);
});
