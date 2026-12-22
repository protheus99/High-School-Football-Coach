import React, { useState } from 'react';
import { useGameStore } from '../../store/gameStore';
import { DEFAULT_SPONSORS, SPONSORS, sponsorById } from '../../sim/sponsors';
import { SPONSOR_FIRST_WEEK, SPONSOR_LAST_WEEK, SPONSOR_SPOTS, SPONSOR_WEEKLY_PER_SPOT } from '../../sim/seasonGoals';
import { formatCP } from '../../sim/coachPoints';
import { SponsorLogo } from './SponsorLogo';
import type { StepProps } from './stepTypes';
import { card, cardTitle, muted, totalBar } from './stepStyles';

/** Step 5: pick two sponsors. Each shows on both sides of the field and pays the same on every home game. */
export const SponsorsStep: React.FC<StepProps> = ({ continueRef }) => {
  const { preseason, currentYear, leagueTeams, userTeamId, setSponsors } = useGameStore();
  const team = leagueTeams.find((t) => t.id === userTeamId)!;
  const saved = preseason?.year === currentYear ? preseason.sponsors : undefined;
  const [picks, setPicks] = useState<(string | null)[]>(saved ?? DEFAULT_SPONSORS);
  continueRef.current = () => setSponsors(picks);
  const filled = picks.filter(Boolean).length;
  return (
    <div>
      <p style={{ ...muted, margin: '0 0 10px' }}>
        Pick two sponsors. Each one is shown on both sides of the field, at the four corner spots near the 25-yard lines, turned to face the sideline. Each sponsor pays {formatCP(SPONSOR_WEEKLY_PER_SPOT)} a week, whichever you pick, so pick
        the ones you like. An empty spot pays nothing.
      </p>
      <div style={card}>
        <div style={muted}>All the businesses are made up. Pay never depends on views or taps. You can pick the same sponsor for both spots.</div>
        {picks.map((pick, i) => {
          const sp = sponsorById(pick);
          return (
            <div key={i} style={{ marginTop: '12px' }}>
              <label style={{ fontWeight: 800, fontSize: '13px', display: 'block', marginBottom: '4px' }} htmlFor={`sponsor-${i}`}>
                Sponsor {i + 1}
              </label>
              <select
                id={`sponsor-${i}`}
                value={pick ?? ''}
                onChange={(e) => setPicks(picks.map((p, j) => (j === i ? e.target.value || null : p)))}
                style={{ width: '100%', minHeight: '44px', font: 'inherit', border: '1px solid #CBD5E1', borderRadius: '10px', padding: '8px 10px', background: '#fff' }}
              >
                <option value="">None</option>
                {SPONSORS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginTop: '8px' }}>
                {sp ? <SponsorLogo sponsor={sp} /> : <div style={{ width: 76, height: 38, border: '1px dashed #CBD5E1', borderRadius: '5px' }} />}
                <span style={muted}>{sp ? `+${formatCP(SPONSOR_WEEKLY_PER_SPOT)} a week` : 'Empty spot: no pay'}</span>
              </div>
            </div>
          );
        })}
      </div>
      <div style={card}>
        <h3 style={cardTitle}>Your stadium</h3>
        <div style={muted}>
          Your stadium keeps the school&apos;s name, and the school&apos;s initials stay at midfield ({team.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase()}).
        </div>
      </div>
      <div style={totalBar}>
        <span>
          Sponsors paid each home week, weeks {SPONSOR_FIRST_WEEK}-{SPONSOR_LAST_WEEK}
        </span>
        <b style={{ color: '#FACC15', fontSize: '16px' }}>{formatCP(filled * SPONSOR_WEEKLY_PER_SPOT)} a week</b>
      </div>
      <p style={{ ...muted, margin: '8px 2px' }}>
        That is up to {formatCP(SPONSOR_SPOTS * SPONSOR_WEEKLY_PER_SPOT)} a week, about {formatCP(SPONSOR_SPOTS * SPONSOR_WEEKLY_PER_SPOT * 8)} over the home games. At away games the host&apos;s own sponsors show and you are not paid.
      </p>
    </div>
  );
};
