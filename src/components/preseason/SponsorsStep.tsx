import React, { useState } from 'react';
import { useGameStore } from '../../store/gameStore';
import { DEFAULT_SPONSORS, SPONSORS, SPONSOR_FIELD_OPACITY, Sponsor, sponsorById } from '../../sim/sponsors';
import { SPONSOR_FIRST_WEEK, SPONSOR_LAST_WEEK, SPONSOR_WEEKLY_PER_SPOT } from '../../sim/seasonGoals';
import { formatCP } from '../../sim/coachPoints';
import { Sheet } from '../ui/Sheet';
import { SponsorLogo } from './SponsorLogo';
import type { StepProps } from './stepTypes';
import { cardTitle, muted, totalBar } from './stepStyles';

const tile = (on: boolean): React.CSSProperties => ({
  position: 'relative',
  font: 'inherit',
  border: on ? '2px solid #2563EB' : '2px solid #CBD5E1',
  borderRadius: '12px',
  background: on ? '#EFF6FF' : '#fff',
  padding: '8px',
  textAlign: 'center',
  cursor: 'pointer',
  minWidth: 0
});
const grid: React.CSSProperties = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' };

const WIDE = 53.33; // the field's width in yards
const mark = (key: string, x1: number, y1: number, x2: number, y2: number, w: number, o = 0.8) => <line key={key} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#fff" strokeWidth={w} opacity={o} />;
const word = (key: string, x: number, y: number, size: number, text: React.ReactNode, turn = 0, o = 0.9) => (
  <text key={key} transform={`translate(${x} ${y}) rotate(${turn})`} textAnchor="middle" dominantBaseline="central" fontSize={size} fontWeight="900" fill="#fff" opacity={o}>
    {text}
  </text>
);

/** The home field lying on its side, with the logos where the live field paints them: sponsor 1 by one 25, sponsor 2 by the other, both sidelines. */
const FieldPreview: React.FC<{ picks: (Sponsor | undefined)[]; initials: string; name: string; nickname: string }> = ({ picks, initials, name, nickname }) => {
  const yards = Array.from({ length: 99 }, (_, i) => i + 1);
  const endZone = (x: number, text: string, turn: number) => (
    <>
      <rect x={x} width="10" height={WIDE} fill="#1E3A8A" />
      {word(text, x + 5, WIDE / 2, Math.min(5, 70 / Math.max(1, text.length)), text.toUpperCase(), turn)}
    </>
  );
  return (
    <svg viewBox={`-10.5 -.5 121 ${WIDE + 1}`} role="img" aria-label="Your home field with both sponsors" style={{ display: 'block', width: '100%', borderRadius: '10px' }}>
      {yards
        .filter((y) => y % 5 === 0)
        .concat(0)
        .map((y) => (
          <rect key={`g${y}`} x={y} width="5.05" height={WIDE} fill={y < 100 && (y / 5) % 2 ? '#2E7D32' : '#2B7630'} />
        ))}
      {endZone(-10, nickname, -90)}
      {endZone(100, name, 90)}
      {[0, ...yards.filter((y) => y % 5 === 0), 100].map((y) => mark(`l${y}`, y, 0, y, WIDE, y === 0 || y === 100 || y === 50 ? 0.45 : y % 10 === 0 ? 0.3 : 0.18))}
      {yards.filter((y) => y % 5 !== 0).flatMap((y) => [0.3, 17.45, 35.21, 52.36].map((z) => mark(`h${y}-${z}`, y, z, y, z + 0.67, 0.16, 0.7)))}
      {[10, 20, 30, 40, 50, 60, 70, 80, 90].flatMap((y) => [word(`n${y}`, y, WIDE - 4, 3.6, Math.min(y, 100 - y)), word(`f${y}`, y, 4, 3.6, Math.min(y, 100 - y), 180)])}
      {word('mid', 50, WIDE / 2, 11, initials, 0, 0.55)}
      {picks.map((sp, i) =>
        [12.5, WIDE - 12.5].map((z) => (
          <g key={`${i}-${z}`} transform={`translate(${i === 0 ? 25 : 75} ${z}) rotate(${z < WIDE / 2 ? 180 : 0}) translate(-7 -3.5)`} opacity={sp ? SPONSOR_FIELD_OPACITY : 1}>
            {sp ? <SponsorLogo sponsor={sp} width={14} /> : <rect width="14" height="7" rx="1" fill="none" stroke="#fff" strokeWidth=".4" strokeDasharray="1 .8" />}
          </g>
        ))
      )}
      <rect x="-10" width="120" height={WIDE} fill="none" stroke="#fff" strokeWidth=".6" />
    </svg>
  );
};

/** Step 5: pick two sponsors. Each shows on both sides of the field and pays the same on every home game. */
export const SponsorsStep: React.FC<StepProps> = ({ continueRef }) => {
  const { preseason, currentYear, leagueTeams, userTeamId, setSponsors } = useGameStore();
  const team = leagueTeams.find((t) => t.id === userTeamId)!;
  const saved = preseason?.year === currentYear ? preseason.sponsors : undefined;
  const [picks, setPicks] = useState<(string | null)[]>(saved ?? DEFAULT_SPONSORS);
  const [open, setOpen] = useState<number | null>(null);
  continueRef.current = () => setSponsors(picks);
  const filled = picks.filter(Boolean).length;
  const chosen = picks.map(sponsorById);
  const choose = (id: string | null) => {
    setPicks(picks.map((p, j) => (j === open ? id : p)));
    setOpen(null);
  };
  return (
    <div>
      <p style={{ ...muted, margin: '0 0 10px' }}>Pick 2 sponsors.</p>
      <div style={{ ...grid, marginBottom: '12px' }}>
        {chosen.map((sp, i) => (
          <button key={i} type="button" onClick={() => setOpen(i)} style={{ ...tile(false), borderStyle: sp ? 'solid' : 'dashed' }}>
            <b style={{ ...muted, display: 'block' }}>Sponsor {i + 1}</b>
            <span style={{ display: 'flex', justifyContent: 'center', margin: '6px 0', minHeight: '64px', alignItems: 'center' }}>
              {sp ? <SponsorLogo sponsor={sp} width={128} /> : <span style={muted}>Tap to pick</span>}
            </span>
            <span style={muted}>{sp ? `+${formatCP(SPONSOR_WEEKLY_PER_SPOT)} a home game` : 'No pay'}</span>
          </button>
        ))}
      </div>
      <h2 style={{ ...cardTitle, fontSize: '16px', marginTop: '16px' }}>Preview</h2>
      <FieldPreview picks={chosen} initials={team.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase()} name={team.name} nickname={team.mascot ?? team.name} />
      <div style={{ ...totalBar, alignItems: 'center' }}>
        <span>
          Paid only when you play at home, weeks {SPONSOR_FIRST_WEEK}-{SPONSOR_LAST_WEEK}
        </span>
        <b style={{ color: '#FACC15', fontSize: '18px', whiteSpace: 'nowrap' }}>{formatCP(filled * SPONSOR_WEEKLY_PER_SPOT)} a game</b>
      </div>
      {open !== null && (
        <Sheet title={`Sponsor ${open + 1}`} onClose={() => setOpen(null)}>
          <div style={grid}>
            {SPONSORS.map((s) => (
              <button key={s.id} type="button" onClick={() => choose(s.id)} aria-pressed={picks[open] === s.id} style={tile(picks[open] === s.id)}>
                <SponsorLogo sponsor={s} width={128} />
              </button>
            ))}
          </div>
          <button type="button" className="ui-btn" style={{ width: '100%', marginTop: '10px' }} onClick={() => choose(null)}>
            Leave empty
          </button>
        </Sheet>
      )}
    </div>
  );
};
