import { describe, it, expect } from 'vitest';
import { buildTexasLeague } from '../league';
import { buildRecruitingContext, initialFeederProfile } from '../feederCompetition';
import { createProspect } from '../feederEngine';
import { FeederProspect } from '../../types/game';
import {
  MAX_LOG_ENTRIES,
  MAX_PUSHES_PER_WEEK,
  addLogEntry,
  advanceRivalMoves,
  battleStatus,
  battleNews,
  isBattle,
  originLabel,
  recordContact,
  statusLine,
  wordAroundTown
} from '../recruitingBattle';

const world = () => {
  const { league, teams, userTeamId } = buildTexasLeague();
  teams.forEach((t) => (t.feederProfile = initialFeederProfile()));
  const user = teams.find((t) => t.id === userTeamId)!;
  return { user, teams, ctx: buildRecruitingContext(league, teams, userTeamId) };
};

const prospect = (me: number, rival: number | null, teamId = 'rival_a'): FeederProspect => ({
  ...createProspect('MOVE_IN', { prestige: 70 }),
  coachContacts: 1,
  interestScore: me,
  suitors: rival === null ? [] : [{ teamId, teamName: 'Rival', effort: rival, inducement: false }]
});

describe('Battle status words', () => {
  const U = 'me';
  it('Going well when ahead by 6+ and nobody at 80', () => expect(battleStatus(prospect(60, 50), U)).toBe('GOING_WELL'));
  it('Still open within 5', () => {
    expect(battleStatus(prospect(55, 50), U)).toBe('STILL_OPEN');
    expect(battleStatus(prospect(50, 55), U)).toBe('STILL_OPEN');
  });
  it('Slipping when behind by 6 or more', () => expect(battleStatus(prospect(40, 46), U)).toBe('SLIPPING'));
  it('Committed at 80+ on top, At risk when a rival is within 8', () => {
    expect(battleStatus(prospect(85, 60), U)).toBe('COMMITTED');
    expect(battleStatus(prospect(85, 78), U)).toBe('AT_RISK');
    expect(battleStatus(prospect(85, null), U)).toBe('COMMITTED');
  });
  it('At risk when a rival pushed in the last two weeks and sits at 70+', () => {
    expect(battleStatus(prospect(90, 72), U, 10, 9)).toBe('AT_RISK');
    expect(battleStatus(prospect(90, 72), U, 10, 5)).toBe('COMMITTED');
  });
  it('Lost when a rival committed above you', () => expect(battleStatus(prospect(70, 85), U)).toBe('LOST'));
  it('is not a battle more than 30 behind or with a quiet rival', () => {
    expect(isBattle(prospect(10, 50), U)).toBe(false);
    expect(isBattle(prospect(60, 20), U)).toBe(false);
    expect(isBattle(prospect(45, 50), U)).toBe(true);
  });
});

describe('Fog of war and the log', () => {
  it('keeps at most 8 entries and never stores a school', () => {
    let p = prospect(50, 50);
    for (let w = 1; w <= 12; w++) p = addLogEntry(p, { w, k: 'TOUCH', o: 'LOCAL' });
    expect(p.battle!.log).toHaveLength(MAX_LOG_ENTRIES);
    expect(JSON.stringify(p.battle)).not.toMatch(/teamId|teamName/);
  });
  it('words say where a school is from, never which', () => {
    let p = addLogEntry(prospect(50, 50), { w: 3, k: 'PUSH', o: 'DISTRICT' });
    p = recordContact(p, 4, 'VISIT');
    const lines = wordAroundTown(p);
    expect(lines).toHaveLength(1);
    expect(lines[0].text).toBe('Word is a school out of district made a push.');
    expect(p.battle!.lastPushWeek).toBe(3);
  });
  it('never shows a middle school name', () => {
    const p = { ...prospect(50, null), source: 'FEEDER_MIDDLE_SCHOOL' as const, middleSchool: 'Lakeview MS' };
    expect(originLabel(p)).toBe('Your district');
    expect(statusLine(p, 'STILL_OPEN', 5)).not.toMatch(/MS/);
  });
});

describe('Rival moves', () => {
  it('pushes at most twice a week across the board and changes no interest number', () => {
    const { teams, ctx } = world();
    const rival = teams.find((t) => t.id !== ctx.userTeamId)!;
    const pool = Array.from({ length: 80 }, () => prospect(50, 60, rival.id));
    let pushes = 0;
    for (let w = 1; w <= 40; w++) {
      const before = JSON.stringify(pool.map((p) => [p.interestScore, p.suitors[0].effort]));
      const after = advanceRivalMoves(pool, ctx, w);
      expect(JSON.stringify(after.map((p) => [p.interestScore, p.suitors[0].effort]))).toBe(before);
      const n = after.filter((p) => p.battle?.lastPushWeek === w).length;
      expect(n).toBeLessThanOrEqual(MAX_PUSHES_PER_WEEK);
      pushes += n;
    }
    expect(pushes).toBeGreaterThan(0);
  });
  it('news only for top talent, at most two a week', () => {
    const { ctx } = world();
    const make = (potential: 'A' | 'C') => ({ ...prospect(50, 60, 'x'), truePotential: potential });
    const before = [make('A'), make('A'), make('A'), make('C')];
    const after = before.map((p) => addLogEntry(p, { w: 7, k: 'PUSH', o: 'LOCAL' }));
    const news = battleNews(before, after, ctx, 'My School', 7);
    expect(news.length).toBe(2);
    expect(news.every((n) => n.id.startsWith('news_battle_'))).toBe(true);
  });
});
