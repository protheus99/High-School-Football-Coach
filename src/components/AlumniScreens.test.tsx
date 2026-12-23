import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import type { ReactElement } from 'react';
import { COLLEGES } from '../data/colleges';
import { Alum, rollAlumniSeason } from '../sim/alumni';
import { byClass, filterAlumni, rowSubline, timeline } from '../sim/alumniView';

vi.mock('../services/db', () => ({ persistSaveGame: vi.fn(async () => undefined) }));
const { useGameStore } = await import('../store/gameStore');
const { AlumniReport } = await import('./AlumniReport');
const { AlumPage } = await import('./AlumPage');
const { FormerPlayersView } = await import('./FormerPlayersView');

// The store is read on the client (the static renderer only sees the store's initial state)
function mount(el: ReactElement): string {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement('div');
  const root = createRoot(host);
  act(() => root.render(el));
  const html = host.innerHTML;
  act(() => root.unmount());
  return html;
}

const mk = (i: number, cy: number): Alum => ({
  id: `p${i}`, f: 'Marcus', l: `Ellery${i}`, pos: (['QB', 'RB', 'WR', 'DE', 'CB', 'OT'] as const)[i % 6], cy, sid: 't1', sn: 'Cedar Ridge Bears',
  ovr: 70 + (i % 20), pot: 'B', st: 3, cid: COLLEGES[i * 7 % COLLEGES.length].id, cn: COLLEGES[i * 7 % COLLEGES.length].name, tier: COLLEGES[i * 7 % COLLEGES.length].tier, stat: 'C', seasons: []
});
const alumni = rollAlumniSeason(Array.from({ length: 12 }, (_, i) => mk(i, 2030)), 2031);

describe('Former players screens', () => {
  it('the banquet report shows tiles and rows with a label each, and cropping styles (no wrapping)', () => {
    const html = renderToStaticMarkup(<AlumniReport alumni={alumni} year={2031} onOpen={() => undefined} />);
    expect(html).toContain('In college');
    expect(html).toContain('Where are they now');
    expect(html).toContain('How is this tracked?');
    expect(html).toContain('text-overflow:ellipsis');
    expect(html).toContain('more in Team');
  });
  it('says so when there is nobody yet', () => {
    expect(renderToStaticMarkup(<AlumniReport alumni={[]} year={2031} onOpen={() => undefined} />)).toContain('first class signs');
    useGameStore.setState({ alumni: [] });
    expect(mount(<FormerPlayersView />)).toContain('first class signs');
  });
  it('lists by class with filters, and an alum page without saved history says so instead of inventing any', () => {
    useGameStore.setState({ alumni });
    const html = mount(<FormerPlayersView />);
    expect(html).toContain('Class of 2030');
    expect(html).toContain('In college');
    const page = mount(<AlumPage alum={alumni[0]} onClose={() => undefined} />);
    expect(page).toContain('After high school');
    expect(page).toContain('No high school history was saved');
    expect(page).toContain('Follow');
    expect(timeline(alumni[0]).length).toBe(1);
    expect(byClass(alumni)).toHaveLength(1);
    expect(filterAlumni(alumni, 'DONE')).toHaveLength(alumni.filter((a) => a.stat === 'D').length);
    expect(rowSubline(alumni[0]).length).toBeGreaterThan(5);
  });
});
