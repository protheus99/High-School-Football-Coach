import { execFileSync } from 'child_process';
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';

// The sitemap, the vendor list and docs/SITEMAP.md are written by scripts/site-map/build.mjs from the pages in public/.
const root = join(__dirname, '..', '..');

describe('site map', () => {
  it('is up to date with the pages in public/ (run node scripts/site-map/build.mjs)', () => {
    expect(() => execFileSync(process.execPath, [join(root, 'scripts', 'site-map', 'build.mjs'), '--check'], { stdio: 'pipe' })).not.toThrow();
  });

  it('lists only open pages: no start steps, test tools or match data', () => {
    const vendors = JSON.parse(readFileSync(join(root, 'public', 'vendor-pages.json'), 'utf8')) as { pages: { url: string; kind: string }[] };
    const urls = vendors.pages.map((p) => p.url);
    expect(urls).toContain('https://footballcoachgame.com/');
    expect(urls).toContain('https://footballcoachgame.com/team_page/?state=georgia&school=valdosta');
    expect(urls.some((u) => /\/start\/|replay-data|playtest|privacy|terms/.test(u))).toBe(false);
    const texas = readFileSync(join(root, 'public', 'sitemaps', 'texas.xml'), 'utf8');
    expect(texas).toContain('<loc>https://footballcoachgame.com/team_page/?state=texas&amp;school=cypress-lakes</loc>');
    expect(texas).not.toContain('/start/');
    expect(texas).not.toContain('/texas/cypress-lakes/'); // its old address
    // The start step tells search engines not to list it; the school page doesn't
    expect(readFileSync(join(root, 'public', 'start', 'index.html'), 'utf8')).toContain('<meta name="robots" content="noindex, follow" />');
    expect(readFileSync(join(root, 'public', 'team_page', 'index.html'), 'utf8')).not.toContain('noindex');
    expect(readFileSync(join(root, 'public', 'robots.txt'), 'utf8')).toContain('Sitemap: https://footballcoachgame.com/sitemap.xml');
  });

  it("lists every school's page once, in its state's sitemap", () => {
    const data = join(root, 'public', 'school-data');
    const states = readdirSync(data, { withFileTypes: true }).filter((d) => d.isDirectory());
    let total = 0;
    for (const st of states) {
      const { schools } = JSON.parse(readFileSync(join(data, st.name, 'index.json'), 'utf8')) as { schools: Record<string, string> };
      const xml = readFileSync(join(root, 'public', 'sitemaps', `${st.name}.xml`), 'utf8');
      const listed = [...xml.matchAll(/<loc>https:\/\/footballcoachgame\.com\/team_page\/\?state=([^&]+)&amp;school=([^<]+)<\/loc>/g)];
      expect(listed.every((m) => m[1] === st.name), st.name).toBe(true);
      expect(listed.map((m) => m[2]).sort(), st.name).toEqual(Object.keys(schools).sort());
      total += listed.length;
    }
    expect(total).toBeGreaterThan(13000);
  });
});
