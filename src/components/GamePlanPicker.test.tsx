import { describe, expect, it, vi } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { generateDistrictTeams } from '../generators/rosterGenerator';

vi.mock('../services/db', () => ({ persistSaveGame: vi.fn(async () => undefined) }));
const { GamePlanPicker } = await import('./GamePlanPicker');

const markup = (coaches?: { offense?: string; defense?: string }) => {
  const [us, them] = generateDistrictTeams();
  return renderToStaticMarkup(
    React.createElement(GamePlanPicker, { offense: us.schemeOffense, onOffense: () => {}, focus: 'BALANCED', onFocus: () => {}, opponent: them, usualOffense: us.schemeOffense, weather: 'CLEAR', bench: 35, onBench: () => {}, showBench: false, recommend: true, coaches })
  );
};

describe('Game plan recommendation bar', () => {
  it('names the OC and the DC once, whether or not the name already carries the role', () => {
    const free = markup({ offense: 'OC Vance', defense: 'DC Mauga' });
    expect(free).toContain('OC Vance recommends');
    expect(free).toContain('DC Mauga recommends');
    expect(free).not.toContain('OC OC');
    expect(free).not.toContain('DC DC');
    const hired = markup({ offense: 'Dana Reyes', defense: 'Tom Boone' });
    expect(hired).toContain('OC Dana Reyes recommends');
    expect(hired).toContain('DC Tom Boone recommends');
  });
  it('gives no advice without a hired coordinator, and only his side with one', () => {
    const none = markup({});
    expect(none).not.toContain('recommends');
    expect(none).not.toContain('>Use<');
    const oc = markup({ offense: 'Dana Reyes' });
    expect(oc).toContain('OC Dana Reyes recommends');
    expect(oc).not.toContain('DC ');
  });
  it('has a Use button and the Coach pick tags', () => {
    const out = markup({ offense: 'OC Vance', defense: 'DC Mauga' });
    expect(out).toContain('>Use<');
    expect(out).toContain('Coach pick');
  });
});
