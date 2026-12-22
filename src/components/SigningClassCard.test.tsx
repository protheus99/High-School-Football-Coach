import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SigningClassCard } from './SigningClassCard';

const colors = { main: '#1E3A8A', accent: '#F59E0B', text: '#FFFFFF' };
const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ key: `r${i}`, lead: 'QB', name: `Player ${i}`, sub: 'Somewhere University', trail: 'P4' }));
const card = (n: number) =>
  renderToStaticMarkup(
    <SigningClassCard colors={colors} kicker="Signing Day" school="Cedar Ridge Bears" sub="Georgia 6A" tiles={[{ value: n, label: 'Signed' }]} rows={rows(n)} foot="Football Coach" reveal={false} />
  );

describe('SigningClassCard', () => {
  it('shows eight rows and a "+N more" line for the rest', () => {
    const html = card(11);
    expect(html.match(/Player \d+/g)?.length).toBe(8);
    expect(html).toContain('+ 3 more');
    expect(html).toContain('Cedar Ridge Bears');
  });
  it('shows no more line when everyone fits, and an empty note with no rows', () => {
    expect(card(5)).not.toContain('more ›');
    expect(card(0)).toContain('Nobody on this list yet');
  });
  it('keeps every row to two lines that crop instead of wrapping', () => {
    expect(card(2)).toContain('text-overflow:ellipsis');
    expect(card(2)).toContain('white-space:nowrap');
  });
});
