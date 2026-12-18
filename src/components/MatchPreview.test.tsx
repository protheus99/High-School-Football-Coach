import { describe, expect, it, vi } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { generateDistrictTeams } from '../generators/rosterGenerator';

vi.mock('../services/db', () => ({ persistSaveGame: vi.fn(async () => undefined) }));
const { MatchPreview } = await import('./MatchPreview');

const html = () => {
  const [us, them] = generateDistrictTeams();
  return { us, them, markup: (hurt = false) => {
    if (hurt) {
      const qb = us.roster.filter((p) => p.depthChartTier === 1 && p.position === 'QB')[0];
      qb.condition.injuryStatus = 'MODERATE';
      qb.condition.injuryWeeksRemaining = 2;
    }
    return renderToStaticMarkup(React.createElement(MatchPreview, { userTeam: us, opponentTeam: them }));
  } };
};

describe('Match preview screen', () => {
  it('shows both teams with OVR, OFF and DEF, the watch list and the film', () => {
    const { them, markup } = html();
    const out = markup();
    expect(out).toContain('OVR');
    expect(out).toContain('OFF');
    expect(out).toContain('DEF');
    expect(out).toContain('Starters to watch');
    expect(out).toContain('Players out');
    expect(out).not.toContain('Home');
    expect(out).not.toContain('Away');
    expect(out.split('data-testid="preview-watch"').length - 1).toBe(4); // QB, RB, WR, defender: one line each
    expect(out).not.toContain(them.mascot); // school names only, no mascot
    expect(out).toContain('Everyone is healthy and eligible');
    expect(out).toContain('On film');
    expect(out).not.toMatch(/\bALL\b/); // the tile says OVR
    expect(out).not.toContain('Form'); // no form or series section
    expect(out).not.toContain('Series');
  });

  it('lists a hurt starter only under Players out, with the replacement in brackets', () => {
    const { us, markup } = html();
    const out = markup(true);
    const qb = us.roster.filter((p) => p.depthChartTier === 1 && p.position === 'QB')[0];
    const name = `${qb.firstName.charAt(0)}. ${qb.lastName}`;
    expect(out).toContain('data-testid="preview-out"');
    expect(out).toContain('Injury · 2');
    expect(out).toContain(name);
    expect(out.split(name).length - 1).toBe(1); // only once: not in the watch list too
    expect(out).toMatch(/\([A-Za-z.' -]+ \d+\)/);
  });
});
