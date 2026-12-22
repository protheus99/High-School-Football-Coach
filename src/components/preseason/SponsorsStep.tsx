import React, { useState } from 'react';
import { useGameStore } from '../../store/gameStore';
import { DEFAULT_SPONSORS, SPONSORS, Sponsor, sponsorById } from '../../sim/sponsors';
import { SPONSOR_FIRST_WEEK, SPONSOR_LAST_WEEK, SPONSOR_WEEKLY_PER_SPOT } from '../../sim/seasonGoals';
import { formatCP } from '../../sim/coachPoints';
import { Sheet } from '../ui/Sheet';
import { SponsorLogo } from './SponsorLogo';
import type { StepProps } from './stepTypes';
import { muted, totalBar } from './stepStyles';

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

/** The four corner spots as the live field paints them: sponsor 1 by the near 25, sponsor 2 by the far 25, both sidelines. */
const FieldPreview: React.FC<{ picks: (Sponsor | undefined)[]; initials: string }> = ({ picks, initials }) => (
  <svg viewBox="0 0 200 200" role="img" aria-label="Where your sponsors show on the field" style={{ display: 'block', width: '100%', maxHeight: '230px', background: '#2E7D32', borderRadius: '12px', marginBottom: '12px' }}>
    {Array.from({ length: 9 }, (_, i) => (
      <line key={i} x1="0" x2="200" y1={20 * i + 20} y2={20 * i + 20} stroke="#fff" opacity=".45" />
    ))}
    <text x="100" y="109" textAnchor="middle" fontSize="24" fontWeight="900" fill="#fff" opacity=".6">
      {initials}
    </text>
    {picks.map((sp, i) =>
      [30, 170].map((x) => (
        <g key={`${i}-${x}`} transform={`translate(${x} ${i === 0 ? 150 : 50}) rotate(${x < 100 ? 90 : -90}) translate(-22 -11)`}>
          {sp ? <SponsorLogo sponsor={sp} width={44} /> : <rect width="44" height="22" rx="3" fill="none" stroke="#fff" strokeDasharray="3 2" />}
        </g>
      ))
    )}
  </svg>
);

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
            <span style={muted}>{sp ? `+${formatCP(SPONSOR_WEEKLY_PER_SPOT)} a week` : 'No pay'}</span>
          </button>
        ))}
      </div>
      <FieldPreview picks={chosen} initials={team.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase()} />
      <div style={totalBar}>
        <span>
          Home weeks, weeks {SPONSOR_FIRST_WEEK}-{SPONSOR_LAST_WEEK}
        </span>
        <b style={{ color: '#FACC15', fontSize: '16px' }}>{formatCP(filled * SPONSOR_WEEKLY_PER_SPOT)} a week</b>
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
