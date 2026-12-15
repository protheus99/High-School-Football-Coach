import { describe, it, expect } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'fs';
import { join, resolve } from 'path';
import { loadProgramIndex } from '../programIndex';
import { schoolAddress, stateAddress } from '../schoolAddress';
import { buttonName, cityName, headlineName, sayName, saysHighSchool } from '../../../scripts/lib/schoolWords.mjs';

// The school data files scripts/hub-pages/build.mjs writes for the school pages (docs/DYNAMIC-SCHOOL-PAGES-PLAN.md §2.2)

interface DataSchool {
  a: string;
  id: string;
  name: string;
  say?: string; // the name a sentence uses, where it differs
  head: string;
  btn: string;
  city?: string;
  mascot?: string;
  colors?: [string, string];
  group: string;
  legend?: string;
  d: number;
  label: string;
  rank: number;
  po: number;
  dt: number;
  title: number;
  record?: string; // none when the school has no games scheduled
}
interface DataClass {
  state: string;
  cls: string;
  clsHref: string | null;
  n: number;
  districts: { name: string; phrase: string | null }[];
  schools: DataSchool[];
}

const dataDir = resolve(__dirname, '../../../public/school-data');
const read = <T,>(...parts: string[]): T => JSON.parse(readFileSync(join(dataDir, ...parts), 'utf8'));

describe('School page words', () => {
  it('names every school as a high school, and fits the button', () => {
    expect(headlineName('Cypress Lakes')).toBe('Cypress Lakes High School');
    expect(headlineName('Auburn High')).toBe('Auburn High School');
    expect(headlineName('Dunbar High School')).toBe('Dunbar High School');
    expect(headlineName('Faith Academy')).toBe('Faith Academy');
    expect(saysHighSchool('Faith Academy')).toBe(false);
    expect(buttonName('Forney')).toBe('Forney');
    expect(buttonName('Central Tuscarawas Catholic', 'Cent. Tusc.')).toBe('Cent. Tusc.');
    expect(buttonName('Hewitt-Trussville High School', 'Hewitt-T')).toBe('Hewitt-T');
    expect(buttonName('Cypress Lakes High School', 'C. Lakes')).toBe('Cypress Lakes');
  });

  it("writes out the data's shorthand", () => {
    expect(headlineName('Nashoba Reg. High School')).toBe('Nashoba Regional High School');
    expect(headlineName('Malone (Franklin Acad.)')).toBe('Malone High School');
    expect(headlineName('Mathews Jr/Sr High')).toBe('Mathews High School');
    expect(sayName('Auburn High')).toBe('Auburn');
    expect(cityName('San Luis Ob.')).toBe('San Luis Obispo');
    expect(cityName('Arlington Hts')).toBe('Arlington Heights');
    expect(cityName('St. Louis')).toBe('St. Louis');
    expect(cityName('Houston (Aldine)')).toBe('Houston');
  });
});

describe.runIf(existsSync(dataDir))('The school data files in public/school-data/', () => {
  it("hold every one of the country's schools once, at its address, with the job New Game opens it as", async () => {
    const { programs } = await loadProgramIndex();
    const byId = new Map(programs.map((p) => [`${p.state}|${p.id}`, p]));
    const seen = new Set<string>();
    const states = readdirSync(dataDir, { withFileTypes: true }).filter((d) => d.isDirectory());
    expect(states).toHaveLength(51);
    for (const st of states) {
      const index = read<{ state: string; classes: Record<string, string>; schools: Record<string, string>; closed: string[] }>(st.name, 'index.json');
      expect(stateAddress(index.state)).toBe(st.name);
      expect(index.closed).toEqual([]);
      const files = readdirSync(join(dataDir, st.name)).filter((f) => f !== 'index.json');
      expect(files.map((f) => f.replace(/\.json$/, '')).sort()).toEqual(Object.keys(index.classes).sort());
      for (const file of files) {
        const cls = read<DataClass>(st.name, file);
        expect(cls.state).toBe(index.state);
        expect(cls.n).toBe(cls.schools.length);
        // Each school has its own place in the class, also when two share a name
        expect(cls.schools.map((s) => s.rank).sort((a, b) => a - b), `${cls.state} ${file}`).toEqual(cls.schools.map((_, i) => i + 1));
        for (const s of cls.schools) {
          const key = `${cls.state}|${s.id}`;
          expect(seen.has(key), key).toBe(false);
          seen.add(key);
          const p = byId.get(key);
          expect(p, key).toBeDefined();
          expect(s.a, key).toBe(schoolAddress(cls.state, s.id, s.name));
          expect(index.schools[s.a], key).toBe(file.replace(/\.json$/, ''));
          expect(s.group, `${key} job`).toBe(p!.group);
          expect(s.say ?? s.name, key).toBe(sayName(s.name));
          // No shorthand from the data on a page
          expect(`${s.say ?? s.name} ${s.city ?? ''}`, key).not.toMatch(/[()]|\b(HS|Reg|Acad|Cath|Hts|Twp|Pk|Bch|Vly)\b/);
          expect(s.btn.length, `${key} button "${s.btn}"`).toBeLessThanOrEqual(16);
          expect(s.head.toLowerCase(), key).toContain(sayName(s.name).toLowerCase());
          expect(cls.districts[s.d], key).toBeDefined();
          expect(['Favorite', 'Contender', 'Dark horse', 'Long shot']).toContain(s.label);
          for (const x of [s.po, s.dt, s.title]) expect(x >= 0 && x <= 1, key).toBe(true);
          if (s.record !== undefined) expect(s.record, key).toMatch(/^\d+-\d+$/);
          expect(JSON.stringify(s), key).not.toMatch(/undefined|null/);
        }
        for (const d of cls.districts) if (d.phrase) expect(d.phrase, `${cls.cls} ${d.name}`).not.toMatch(/^the (Region|District|Section|Area|League) /);
      }
    }
    expect(seen.size).toBe(programs.length);
  });

  it('a clashing name carries its town in the headline', () => {
    const file = read<{ schools: Record<string, string> }>('florida', 'index.json').schools['seminole-sanford'];
    const seminole = read<DataClass>('florida', `${file}.json`).schools.find((s) => s.a === 'seminole-sanford')!;
    expect(seminole.head).toBe('Seminole High School in Sanford');
  });

  it('carries the build day', () => {
    const meta = read<{ built: string }>('meta.json');
    expect(meta.built).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
