import type { Almanac, RecordEntry } from './almanac';
import { COLLEGES_BY_ID } from '../data/colleges';
import { Alum, AlumSeason, EVENT, HONOR, ROLE, roleLabel, seasonLine } from './alumni';
import { RECORD_STATS } from './recordBook';
import { shortCollegeName } from './signingCard';

// What the Former players screens say about an alum: row lines, labels and the "After high school" timeline.

export const collegeShort = (id: string, fallback: string) => shortCollegeName(COLLEGES_BY_ID.get(id)?.name ?? fallback);

/** The label's tone on a row (the colors are the screens'). */
export type LabelTone = 'green' | 'blue' | 'amber' | 'red' | 'gray';

/** The last line written for an alum, or none before his first season. */
export const lastSeasonOf = (a: Alum): AlumSeason | undefined => a.seasons[a.seasons.length - 1];

/** The fixed-width label on a list row. The banquet report passes the season of the year; the list shows where he stands now. */
export function rowLabel(a: Alum, s: AlumSeason | undefined = lastSeasonOf(a), now = false): { text: string; tone: LabelTone } {
  let text = roleLabel(a, s);
  if (now && s && !s.pro && a.stat === 'D' && s.r !== ROLE.STOPPED) text = 'Done';
  const tone: LabelTone =
    text === 'Starter' ? 'green' : text === 'Rotation' ? 'blue' : text === 'Out' ? 'red' : text === 'Pro' || text === 'Drafted' || text.startsWith('All-') ? 'amber' : 'gray';
  return { text, tone };
}

/** Round text: "drafted, round 4" or "signed as a free agent". */
export const draftText = (a: Alum) => (a.dr ? (a.dr.rd === 0 ? 'signed as a free agent' : `drafted, round ${a.dr.rd}`) : '');

/** The row's second line: the college and a short result. */
export function rowSubline(a: Alum, s: AlumSeason | undefined = lastSeasonOf(a)): string {
  if (!s) return `Signed with ${collegeShort(a.cid, a.cn)}`;
  const college = collegeShort(s.c, a.cn);
  if (a.dr && (a.stat === 'P' || s.pro || a.dr.y === s.y)) return `${college} · ${draftText(a)}`;
  return `${college} · ${seasonLine(a.pos, s)}`;
}

const YEAR_NAME = ['Freshman', 'Sophomore', 'Junior', 'Senior', 'Fifth year'];

/** One timeline line: bold lead, then what happened. Newest first when reversed by the caller. */
export function timeline(a: Alum): { key: string; lead: string; text: string }[] {
  const out = a.seasons.map((s, i) => {
    const college = collegeShort(s.c, a.cn);
    if (s.pro) return { key: `${s.y}`, lead: `${s.y} · Pro year ${a.seasons.slice(0, i + 1).filter((x) => x.pro).length}`, text: `${seasonLine(a.pos, s)}.` };
    const parts = [s.r === ROLE.STARTER || s.r === ROLE.STAR ? 'Starter' : roleLabel(a, { ...s, h: undefined })];
    if (![ROLE.REDSHIRT, ROLE.DID_NOT_PLAY, ROLE.INJURED, ROLE.STOPPED].includes(s.r as never)) parts[0] += `, ${seasonLine(a.pos, s)}`;
    else parts[0] = seasonLine(a.pos, s);
    if (s.e === EVENT.TRANSFER) parts.push(`Transferred to ${college}`);
    if (s.e === EVENT.CAPTAIN) parts.push('Named captain');
    if (s.e === EVENT.ACADEMIC) parts.push('Academic honor roll');
    if (s.e === EVENT.COMEBACK) parts.push('Back from injury');
    if (s.r !== ROLE.STOPPED) parts.push(`${college} went ${s.w}-${s.l}`);
    if (s.h === HONOR.ALL_AMERICAN) parts.push('All-American');
    else if (s.h === HONOR.ALL_CONFERENCE) parts.push('All-Conference');
    else if (s.h === HONOR.FRESHMAN) parts.push('Freshman All-Conference');
    if (a.dr && a.dr.y === s.y) parts.push(a.dr.rd === 0 ? 'Signed as a free agent' : `Drafted in round ${a.dr.rd}`);
    const yearNo = a.seasons.slice(0, i + 1).filter((x) => !x.pro).length;
    return { key: `${s.y}`, lead: `${s.y} · ${YEAR_NAME[Math.min(yearNo - 1, 4)]} year`, text: `${parts.join('. ')}.` };
  });
  return out;
}

/** The record book's top-three marks that belong to a player, from saved history. First place is "standing"; second and third are earlier marks. */
export function schoolRecordsOf(almanac: Pick<Almanac, 'records'>, id: string): { label: string; value: string; year: number; standing: boolean }[] {
  const out: { label: string; value: string; year: number; standing: boolean }[] = [];
  const span = { game: 'game', season: 'season', career: 'career' } as const;
  RECORD_STATS.forEach(({ key, label }) =>
    (['game', 'season', 'career'] as const).forEach((sp) => {
      const list: RecordEntry[] = almanac.records.school?.[key]?.[sp] ?? [];
      list.forEach((e, i) => {
        if (e.pid === id) out.push({ label: `${label}, ${span[sp]}`, value: e.v.toLocaleString('en-US'), year: e.y, standing: i === 0 });
      });
    })
  );
  return out;
}

/** His high school honors, from the saved seasons (the award's key and year). */
export function honorsOf(almanac: Pick<Almanac, 'seasons'>, id: string): { y: number; award: string }[] {
  return almanac.seasons.flatMap((s) => s.awards.filter((x) => x.playerId === id).map((x) => ({ y: s.y, award: x.award }))).sort((a, b) => b.y - a.y);
}

/** Groups for the list: by class year, newest class first. */
export function byClass(alumni: Alum[]): { year: number; list: Alum[] }[] {
  const years = [...new Set(alumni.map((a) => a.cy))].sort((x, y) => y - x);
  return years.map((year) => ({ year, list: alumni.filter((a) => a.cy === year).sort((x, y) => (y.fol ? 1 : 0) - (x.fol ? 1 : 0) || y.ovr - x.ovr) }));
}

export type AlumFilter = 'ALL' | 'COLLEGE' | 'PRO' | 'DONE';
export const filterAlumni = (alumni: Alum[], f: AlumFilter) => (f === 'ALL' ? alumni : alumni.filter((a) => (f === 'COLLEGE' ? a.stat === 'C' : f === 'PRO' ? a.stat === 'P' : a.stat === 'D')));
