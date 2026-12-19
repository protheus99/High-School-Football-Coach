import { describe, it, expect } from 'vitest';
import type { BoxScore, SeasonEntry } from '../almanac';
import { shortLabels } from '../bracketLabels';
import { boxSides } from '../boxScoreView';
import { seasonFinish } from '../roundNames';
import { rulesForState } from '../stateRules';
import type { PlayoffBracketState } from '../playoffEngine';

const team = (id: string) => ({ id }) as never;
const node = (id: string, a: string, b: string, winner: string) => ({ matchupId: id, round: 'BI_DISTRICT', team1: team(a), team2: team(b), team1Score: 21, team2Score: 14, winnerTeamId: winner }) as never;
const season = (extra: Partial<SeasonEntry>): SeasonEntry => ({
  y: 2027, school: 'Buford', schoolId: 'buf', cls: '7A', state: 'Georgia', w: 8, l: 4, pf: 300, pa: 200,
  po: { w: 1, l: 1, roundReached: 'AREA', champion: false }, district: { finish: 1, w: 4, l: 0 }, rank: {}, results: [], champions: [], top25: [], awards: [], leaders: [], coach: { name: 'Coach' },
  ...extra
});

describe('how a season ended', () => {
  const bracket = {
    isPlayoffsActive: false,
    roundNames: ['BI_DISTRICT', 'AREA', 'REGIONAL_SEMIFINAL', 'REGIONAL_FINAL', 'STATE_SEMIFINAL'],
    roundLabels: ['First Round', 'Second Round', 'Quarterfinals', 'Semifinals', 'State Championship'],
    currentRoundIndex: 4,
    divisions: [{ name: 'State', rounds: [[node('a', 'buf', 'x', 'buf')], [node('b', 'buf', 'y', 'buf')], [node('c', 'buf', 'z', 'z')], [], []] }]
  } as unknown as PlayoffBracketState;

  it('uses the state\'s own round names from the bracket, never a placeholder like "regional semifinal"', () => {
    const text = seasonFinish(season({ bracket }));
    expect(text).toBe('Lost in the Quarterfinals');
    expect(text).not.toMatch(/regional|area|bi/i);
  });
  it('without round names in the bracket, uses the state\'s labels for the round codes', () => {
    const plain = { ...bracket, roundLabels: undefined } as unknown as PlayoffBracketState;
    const labels = rulesForState('Georgia').playoffs.roundLabels;
    expect(seasonFinish(season({ bracket: plain }))).toBe(`Lost in the ${labels.REGIONAL_SEMIFINAL}`);
  });
  it('without a bracket (an old save) reads the saved round code in plain words, and handles titles and no playoffs', () => {
    expect(seasonFinish(season({ po: { w: 0, l: 1, roundReached: 'BI_DISTRICT', champion: false } }))).toBe('Lost in the bi-district round');
    expect(seasonFinish(season({ po: { w: 5, l: 0, roundReached: 'STATE_FINAL', champion: true } }))).toBe('State champions');
    expect(seasonFinish(season({ po: { w: 0, l: 0, roundReached: '', champion: false } }))).toBe('No playoffs');
  });
});

describe('bracket short names', () => {
  it('gives Norcross and North Gwinnett different labels of four letters, not a lone initial', () => {
    const labels = shortLabels({ a: 'Norcross', b: 'North Gwinnett', c: 'Buford' });
    expect(labels).toEqual({ a: 'NORC', b: 'NORT', c: 'BUF' });
  });
  it('tells two St. Joseph schools apart by their initials', () => {
    const labels = shortLabels({ a: 'St. Joseph Regional', b: 'St. Joseph (Metuchen)' });
    expect(labels.a).toBe('SJR');
    expect(labels.b).toBe('SJM');
  });
  it('keeps every label unique and never a single letter, for a crowded field', () => {
    const names = ['Camden County', 'Colquitt County', 'Carrollton', 'Cartersville', 'Carver', 'Collins Hill', 'Coffee', 'Columbus', 'Cobb', 'Central Gwinnett', 'Central Gwinnett B'];
    const labels = shortLabels(Object.fromEntries(names.map((n, i) => [`t${i}`, n])));
    const values = Object.values(labels);
    expect(new Set(values).size).toBe(values.length);
    values.forEach((v) => expect(v.length).toBeGreaterThanOrEqual(2));
  });
});

describe('box score teams', () => {
  it('puts each player under his own team, home first, with that team\'s score', () => {
    const box = {
      home: { id: 'h', name: 'Buford', short: 'Buford', color: '#000' },
      away: { id: 'a', name: 'American Heritage', short: 'Am. Heritage', color: '#000' },
      score: [41, 17],
      lines: [
        ['p1', 'Gunner Kelly', 'QB', 7, 'home', {}],
        ['p2', 'Manuel Chavez', 'QB', 17, 'away', {}],
        ['p3', 'Keon Williams', 'RB', 13, 'home', {}]
      ]
    } as unknown as BoxScore;
    const sides = boxSides(box);
    expect(sides.map((s) => s.team.name)).toEqual(['Buford', 'American Heritage']);
    expect(sides.map((s) => s.score)).toEqual([41, 17]);
    expect(sides[0].lines.map((l) => l[1])).toEqual(['Gunner Kelly', 'Keon Williams']);
    expect(sides[1].lines.map((l) => l[1])).toEqual(['Manuel Chavez']);
  });
});
