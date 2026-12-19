const PREFIX = /^(St\.|Saint|Mt\.|Mount)\s+/i;
const letters = (s: string) => s.replace(/[^A-Za-z0-9]/g, '');
const firstWord = (name: string) => letters(name.replace(PREFIX, '').split(/\s+/)[0] ?? name);
const words = (name: string) => name.replace(/[()]/g, '').split(/\s+/).filter(Boolean);

/** Candidate labels for a team, shortest first: three letters of the first word, four, the initials of a name with two or more words, five and six letters. */
function candidates(name: string): string[] {
  const w = firstWord(name).toUpperCase();
  const list = [w.slice(0, 3), w.slice(0, 4)];
  const parts = words(name);
  if (parts.length >= 2) {
    const ini = letters(parts.map((p) => p[0]).join('')).toUpperCase();
    if (ini.length >= 2) list.push(ini.slice(0, 4));
  }
  list.push(w.slice(0, 5), w.slice(0, 6));
  return list.filter((c) => c.length >= 2);
}

/**
 * The shortest label for each team that is unique in the field: three letters when they are free, four when two names
 * start alike (Norcross and North Gwinnett become NORC and NORT), initials only for names of two or more words, then more
 * letters; a number after the last resort. A one-word team never gets a single letter.
 */
export function shortLabels(names: Record<string, string>): Record<string, string> {
  const ids = Object.keys(names);
  const out: Record<string, string> = {};
  const used = new Set<string>();
  const cands = new Map(ids.map((id) => [id, candidates(names[id])]));
  const levels = Math.max(0, ...[...cands.values()].map((c) => c.length));
  for (let level = 0; level < levels; level++) {
    const open = ids.filter((id) => !out[id] && cands.get(id)![level]);
    const count = new Map<string, number>();
    open.forEach((id) => count.set(cands.get(id)![level], (count.get(cands.get(id)![level]) ?? 0) + 1));
    open.forEach((id) => {
      const label = cands.get(id)![level];
      if (count.get(label) === 1 && !used.has(label)) {
        out[id] = label;
        used.add(label);
      }
    });
  }
  // Anything still sharing a label: the longest letters plus a number
  ids.filter((id) => !out[id]).forEach((id) => {
    const base = (cands.get(id)!.at(-1) ?? firstWord(names[id]).toUpperCase().padEnd(3, 'X')).slice(0, 4);
    let n = 2;
    while (used.has(`${base}${n}`)) n++;
    out[id] = `${base}${n}`;
    used.add(out[id]);
  });
  return out;
}
