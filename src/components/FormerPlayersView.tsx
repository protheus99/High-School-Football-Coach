import React, { useState } from 'react';
import { useGameStore } from '../store/gameStore';
import { Alum } from '../sim/alumni';
import { AlumFilter, byClass, filterAlumni } from '../sim/alumniView';
import { AlumRow } from './AlumRow';
import { AlumPage } from './AlumPage';

const FILTERS: { id: AlumFilter; label: string }[] = [
  { id: 'ALL', label: 'All' },
  { id: 'COLLEGE', label: 'In college' },
  { id: 'PRO', label: 'Pros' },
  { id: 'DONE', label: 'Finished' }
];

const SHOWN = 4;

/** Team › College › Former players: everyone who signed, by class, with filters. The yearly report lives at the banquet. */
export const FormerPlayersView: React.FC = () => {
  const alumni = useGameStore((s) => s.alumni);
  const [filter, setFilter] = useState<AlumFilter>('ALL');
  const [open, setOpen] = useState<Alum | null>(null);
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const list = filterAlumni(alumni, filter);
  const groups = byClass(list);
  if (alumni.length === 0)
    return (
      <div style={{ background: '#fff', borderRadius: 12, padding: 14, boxShadow: '0 1px 2px rgba(15,23,42,.08)' }}>
        <b>Your first class signs at this season&apos;s banquet.</b>
        <div style={{ fontSize: 13, color: '#475569', marginTop: 4 }}>After that, every former player who signed with a college gets one short update a year. Players who graduated before this feature are not included.</div>
      </div>
    );
  return (
    <div>
      {open && <AlumPage alum={open} onClose={() => setOpen(null)} />}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 6, marginBottom: 10 }} role="group" aria-label="Filter former players">
        {FILTERS.map((f) => {
          const n = filterAlumni(alumni, f.id).length;
          const on = f.id === filter;
          return (
            <button key={f.id} type="button" aria-pressed={on} onClick={() => setFilter(f.id)} style={{ minHeight: 40, borderRadius: 10, border: on ? '1px solid #0F172A' : '1px solid #CBD5E1', background: on ? '#0F172A' : '#fff', color: on ? '#fff' : '#334155', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}>
              {f.label} {n}
            </button>
          );
        })}
      </div>
      {groups.length === 0 && <div style={{ color: '#64748B', fontSize: 13 }}>Nobody here yet.</div>}
      {groups.map((g) => {
        const all = expanded.has(g.year);
        const shown = all ? g.list : g.list.slice(0, SHOWN);
        return (
          <div key={g.year} style={{ background: '#fff', borderRadius: 12, boxShadow: '0 1px 2px rgba(15,23,42,.08), 0 2px 8px rgba(15,23,42,.06)', padding: '10px 12px', marginBottom: 10 }}>
            <div style={{ fontWeight: 900, fontSize: 14, marginBottom: 2 }}>
              Class of {g.year} <span style={{ fontWeight: 600, fontSize: 12, color: '#64748B' }}>{g.list.length} signed</span>
            </div>
            {shown.map((a) => (
              <AlumRow key={a.id} alum={a} now onOpen={setOpen} />
            ))}
            {g.list.length > SHOWN && (
              <button type="button" onClick={() => setExpanded((s) => { const n = new Set(s); if (all) n.delete(g.year); else n.add(g.year); return n; })} style={{ display: 'block', width: '100%', textAlign: 'center', background: 'none', border: 'none', borderTop: '1px solid #F1F5F9', color: '#475569', fontWeight: 800, fontSize: 12, padding: '8px 0 2px', cursor: 'pointer' }}>
                {all ? 'Show fewer ‹' : `+ ${g.list.length - SHOWN} more ›`}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
};
