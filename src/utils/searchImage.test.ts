// The picture search engines show beside a result. Left to choose, Google took the page's see-through logo, whose white
// letters vanish on a white result and whose ends a square crop cuts off. Every page names a square picture instead.
import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';

const root = join(__dirname, '..', '..');
const SQUARE = 'https://footballcoachgame.com/og-image-square.jpg';

/** Width and height from a JPEG's frame header. */
function jpegSize(file: string): [number, number] {
  const b = readFileSync(file);
  for (let i = 2; i < b.length; ) {
    const marker = b[i + 1];
    if (marker >= 0xc0 && marker <= 0xc2) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += 2 + b.readUInt16BE(i + 2);
  }
  throw new Error(`${file}: no frame header`);
}

function pages(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return pages(p);
    return name === 'index.html' ? [p] : [];
  });
}

describe('search result picture', () => {
  it('has a square and a 4:3 picture', () => {
    expect(jpegSize(join(root, 'public', 'og-image-square.jpg'))).toEqual([1200, 1200]);
    expect(jpegSize(join(root, 'public', 'og-image-4x3.jpg'))).toEqual([1200, 900]);
  });

  it('names the square picture on the home page, with the game in all three shapes', () => {
    const html = readFileSync(join(root, 'index.html'), 'utf8');
    const ld = JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)![1]);
    const page = ld['@graph'].find((n: { '@type': string }) => n['@type'] === 'WebPage');
    expect(page.primaryImageOfPage.url).toBe(SQUARE);
    const game = ld['@graph'].find((n: { '@type': string }) => n['@type'] === 'VideoGame');
    expect(game.image).toHaveLength(3);
  });

  it('names it on the About page and on every state, class and team page', () => {
    const built = pages(join(root, 'public')).filter((p) => /hub-pages\/hub\.css|team-pages\/team\.css/.test(readFileSync(p, 'utf8')));
    expect(built.length).toBeGreaterThan(0);
    for (const p of [join(root, 'public', 'about.html'), ...built]) expect(readFileSync(p, 'utf8'), p).toContain(`"primaryImageOfPage":{"@type":"ImageObject","url":"${SQUARE}"`);
  });

  it('keeps it in the page generators', () => {
    for (const s of ['hub-pages', 'team-pages']) expect(readFileSync(join(root, 'scripts', s, 'build.mjs'), 'utf8')).toContain('${PRIMARY_IMAGE}');
  });
});
