import React, { useState } from 'react';
import { useGameStore } from '../store/gameStore';
import { arcDecision } from '../sim/coachStories';
import { dilemmaChoiceEffects } from '../sim/dilemmaEngine';
import { hubCoachLines } from '../sim/coachWorld';
import { FIRST_OFF_SEASON_WEEK } from '../sim/staffContracts';
import { OFF_SEASON_WEEKS } from '../sim/scheduleEngine';

/**
 * The Hub's word on the coach world: the open storyline (a decision with a free, safe first choice that applies if
 * skipped) and short lines about former assistants (where they landed, the old boss on the other sideline).
 * Renders nothing when there is nothing to say.
 */
export const CoachWorldHubCard: React.FC<{ opponentId?: string }> = ({ opponentId }) => {
  const { storyArcs, coachWorld, coachingStaff, currentWeek, currentYear, userTeamId, districtTeams, coachPoints } = useGameStore();
  const answerStory = useGameStore((s) => s.answerStory);
  const [error, setError] = useState<string | null>(null);
  const arc = storyArcs.find((a) => a.step === 1);
  const team = districtTeams.find((t) => t.id === userTeamId);
  const offSeason = currentWeek >= FIRST_OFF_SEASON_WEEK && currentWeek < FIRST_OFF_SEASON_WEEK + OFF_SEASON_WEEKS;
  const lines = hubCoachLines(coachWorld, currentYear, userTeamId, opponentId, offSeason);
  if (!arc && lines.length === 0) return null;
  const decision = arc && team ? arcDecision(arc, coachingStaff.some((c) => c.role === 'STRENGTH_CONDITIONING')) : null;
  return (
    <section aria-label="Coach world" style={{ background: '#fff', border: '1px solid #E2E8F0', borderLeft: '6px solid #0EA5E9', borderRadius: '12px', boxShadow: '0 1px 2px rgba(15,23,42,.08), 0 2px 8px rgba(15,23,42,.06)', padding: '12px', margin: '12px 0' }}>
      {arc && decision && team && (
        <div>
          <strong style={{ fontSize: '15px' }}>📖 {decision.title}</strong>
          <div style={{ fontSize: '13px', color: '#334155', marginTop: '4px' }}>{decision.scenario}</div>
          <div style={{ fontSize: '12px', color: '#64748B', marginTop: '2px' }}>Skipping takes the first choice.</div>
          {decision.choices.map((c) => {
            const fx = dilemmaChoiceEffects(c, team);
            const notes = [...fx.gains, ...fx.losses, ...(fx.coachPoints ? [`${fx.coachPoints > 0 ? '+' : ''}₡${fx.coachPoints}`] : [])];
            return (
              <button
                key={c.id}
                className="ui-btn ui-btn-block"
                style={{ marginTop: '8px', textAlign: 'left', display: 'block' }}
                disabled={-(c.impact.coachPointsDelta ?? 0) > coachPoints}
                onClick={() => setError(answerStory(arc.id, c.id))}
              >
                <strong>{c.label}</strong>
                <span style={{ display: 'block', fontSize: '12px', fontWeight: 'normal', color: '#475569' }}>{c.description}</span>
                {notes.length > 0 && <span style={{ display: 'block', fontSize: '12px', fontWeight: 'normal', color: '#0369A1' }}>{notes.join(' · ')}</span>}
              </button>
            );
          })}
          {error && <div role="alert" style={{ color: '#B91C1C', fontSize: '12.5px', marginTop: '6px' }}>{error}</div>}
        </div>
      )}
      {lines.map((l) => (
        <div key={l} style={{ fontSize: '13px', color: '#334155', marginTop: arc ? '10px' : 0 }}>
          🧑‍🏫 {l}
        </div>
      ))}
    </section>
  );
};
