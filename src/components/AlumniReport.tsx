import React from 'react';
import { Alum, alumniReport, seasonOf } from '../sim/alumni';
import { AlumRow } from './AlumRow';

const ROWS_SHOWN = 7;

const tile: React.CSSProperties = { background: '#fff', borderRadius: 10, boxShadow: '0 1px 2px rgba(15,23,42,.08)', textAlign: 'center', padding: '8px 2px' };
const card: React.CSSProperties = { background: '#fff', borderRadius: 12, boxShadow: '0 1px 2px rgba(15,23,42,.08), 0 2px 8px rgba(15,23,42,.06)', padding: 12, marginBottom: 10 };

/**
 * Season wrap-up, step 3: Where are they now. Four tiles, up to three headlines, then a short row for each alum with
 * something to say. Nothing is played: it is one yearly roll made when the banquet opened.
 */
export const AlumniReport: React.FC<{ alumni: Alum[]; year: number; onOpen: (a: Alum) => void }> = ({ alumni, year, onOpen }) => {
  const report = alumniReport(alumni, year);
  const empty = alumni.length === 0;
  const tiles = [
    { n: report.inCollege, label: 'In college' },
    { n: report.starters, label: 'Starters' },
    { n: report.honors, label: 'Honors' },
    { n: report.drafted, label: 'Drafted' }
  ];
  return (
    <div style={{ marginBottom: 16 }}>
      <h2 style={{ fontSize: 16, fontWeight: 900, margin: '0 2px 8px' }}>Where are they now</h2>
      {empty || report.rows.length === 0 ? (
        <div style={card}>
          <b>{empty ? 'Your first class signs at this banquet.' : 'No news from your former players this year.'}</b>
          <div style={{ fontSize: 13, color: '#475569', marginTop: 2 }}>Each year after they sign, one short update about every former player appears here.</div>
        </div>
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 6, marginBottom: 10 }}>
            {tiles.map((t) => (
              <div key={t.label} style={tile}>
                <b style={{ display: 'block', fontSize: 20, fontWeight: 900 }}>{t.n}</b>
                <span style={{ fontSize: 10, fontWeight: 800, color: '#64748B', textTransform: 'uppercase', letterSpacing: '.04em' }}>{t.label}</span>
              </div>
            ))}
          </div>
          {report.headlines.map((h) => (
            <button key={h.alum.id} type="button" onClick={() => onOpen(h.alum)} style={{ ...card, display: 'block', width: '100%', textAlign: 'left', border: 'none', borderLeft: '5px solid #F59E0B', cursor: 'pointer', font: 'inherit' }}>
              <div style={{ fontWeight: 800 }}>{h.title}</div>
              <div style={{ fontSize: 12.5, color: '#475569', marginTop: 2 }}>{h.text}</div>
            </button>
          ))}
          <div style={card}>
            {report.rows.slice(0, ROWS_SHOWN).map((a) => (
              <AlumRow key={a.id} alum={a} season={seasonOf(a, year)} onOpen={onOpen} />
            ))}
            {report.rows.length > ROWS_SHOWN && (
              <div style={{ textAlign: 'center', fontSize: 12, color: '#64748B', paddingTop: 8 }}>+ {report.rows.length - ROWS_SHOWN} more in Team › College › Former players</div>
            )}
          </div>
        </>
      )}
      <details style={card}>
        <summary style={{ fontWeight: 800, cursor: 'pointer' }}>How is this tracked?</summary>
        <p style={{ margin: '8px 0 0', fontSize: 13, color: '#334155' }}>
          No college games are played. When a player signs, the game saves a small record for him. Each banquet after that, one yearly calculation gives him a role (redshirt, reserve, starter), a stat line, a college record and at most one event (an injury, a transfer, an honor). The result is saved as one short line a year, so it never changes. Better players at better colleges get better lines, but most former players are reserves or rotation players, some never play, some stop or are hurt, and a draft pick is rare. It never changes your prestige, Coach Points or any rating. Players who graduated before this feature are not included.
        </p>
      </details>
    </div>
  );
};
