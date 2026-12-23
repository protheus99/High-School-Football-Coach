import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'fs';

// The small script in index.html that recovers when a saved page asks for a game file an update has removed
const code = /<script id="stale-load">([\s\S]*?)<\/script>/.exec(readFileSync('index.html', 'utf8'))![1];

const OLD_GAME = 'https://footballcoachgame.com/assets/index-old.js';

/** Runs the script against stand-ins, then reports a script that failed to load. */
function run({ src = OLD_GAME, last = null as string | null, onLine = true, storage = true } = {}) {
  let listener: (e: unknown) => void = () => {};
  const note = { textContent: 'Loading the game…', appendChild: vi.fn() };
  const location = { reload: vi.fn() };
  const stored = new Map(last ? [['fc.staleReload', last]] : []);
  const sessionStorage = {
    getItem: (k: string) => {
      if (!storage) throw new Error('blocked');
      return stored.get(k) ?? null;
    },
    setItem: (k: string, v: string) => stored.set(k, v)
  };
  const window = { addEventListener: (_: string, fn: typeof listener) => (listener = fn) };
  const document = { getElementById: () => note, createElement: () => ({ style: {} }), addEventListener: vi.fn() };
  new Function('window', 'document', 'location', 'navigator', 'sessionStorage', code)(window, document, location, { onLine }, sessionStorage);
  listener({ target: { tagName: 'SCRIPT', src } });
  return { reload: location.reload, note, stored };
}

describe('a game file that fails to load', () => {
  it('reloads the page once', () => {
    const { reload, note, stored } = run();
    expect(reload).toHaveBeenCalledTimes(1);
    expect(stored.get('fc.staleReload')).toBeTruthy();
    expect(note.appendChild).not.toHaveBeenCalled();
  });

  it('shows a message and a button when it fails again, instead of reloading for good', () => {
    const { reload, note } = run({ last: String(Date.now() - 2000) });
    expect(reload).not.toHaveBeenCalled();
    expect(note.textContent).toContain('didn’t load');
    expect(note.appendChild).toHaveBeenCalledTimes(1);
  });

  it('tries again after a later update', () => {
    expect(run({ last: String(Date.now() - 3_600_000) }).reload).toHaveBeenCalledTimes(1);
  });

  it('does not reload by itself when offline or when storage is blocked', () => {
    [run({ onLine: false }), run({ storage: false })].forEach(({ reload, note }) => {
      expect(reload).not.toHaveBeenCalled();
      expect(note.appendChild).toHaveBeenCalledTimes(1);
    });
  });

  it('ignores scripts that are not the game', () => {
    const { reload, note } = run({ src: 'https://www.googletagmanager.com/gtag/js' });
    expect(reload).not.toHaveBeenCalled();
    expect(note.textContent).toBe('Loading the game…');
  });

  it('comes before the game’s own script', () => {
    const html = readFileSync('index.html', 'utf8');
    expect(html.indexOf('id="stale-load"')).toBeLessThan(html.indexOf('type="module"'));
  });
});
