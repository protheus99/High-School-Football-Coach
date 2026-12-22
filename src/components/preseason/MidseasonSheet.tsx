import React from 'react';
import { Sheet } from '../ui/Sheet';
import { preseasonWorld, useGameStore } from '../../store/gameStore';
import { goalProgress } from '../../sim/preseason';
import { EASED_REWARD_SHARE, PLEDGE_TIERS } from '../../sim/seasonGoals';
import { formatCP } from '../../sim/coachPoints';
import { GoalProgressList } from './GoalProgressList';
import { card, cardTitle, muted } from './stepStyles';

/** The mid-season check (week 14): where every goal stands, and what to tell the boosters when a request is behind. */
export const MidseasonSheet: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const store = useGameStore();
  const { seasonGoals, currentYear, answerMidseason, leagueTeams, userTeamId } = store;
  const team = leagueTeams.find((t) => t.id === userTeamId)!;
  if (!seasonGoals || seasonGoals.year !== currentYear) return null;
  const progress = goalProgress(preseasonWorld(store), seasonGoals, { suspensions: seasonGoals.suspensions ?? 0, warned: !!seasonGoals.warned });
  const behind = progress.wishes.filter((w) => w.status === 'Behind' || w.status === 'Out of reach');
  const tier = seasonGoals.pledge.tier;
  const answer = (c: 'stand' | 'smaller' | 'continue') => {
    answerMidseason(c);
    onClose();
  };
  return (
    <Sheet title="Mid-season check" subtitle={`The ${team.mascot ?? team.name} are ${team.record.wins}-${team.record.losses}`} onClose={onClose}>
      <div style={card}>
        <h3 style={cardTitle}>School administration</h3>
        <GoalProgressList items={progress.admin} />
        <div style={{ ...muted, marginTop: '8px' }}>The administration only comments. Check Team › Grades if players are near the line.</div>
      </div>
      {progress.wishes.length > 0 && (
        <div style={card}>
          <h3 style={cardTitle}>Booster club</h3>
          <GoalProgressList items={progress.wishes} showRequester />
        </div>
      )}
      {behind.length > 0 && tier !== 'stay' ? (
        <div style={{ ...card, background: '#FFFBEB', outline: '2px solid #F59E0B' }}>
          <h3 style={cardTitle}>The boosters are worried</h3>
          <div style={muted}>A request is behind. Choose how to answer them.</div>
          <button className="ui-btn ui-btn-block" style={{ marginTop: '10px', textAlign: 'left' }} onClick={() => answer('stand')}>
            <b>Stand by the plan</b>
            <span style={{ display: 'block', fontWeight: 400, fontSize: '12.5px' }}>
              The weekly pledge drops to {formatCP(Math.floor(PLEDGE_TIERS[tier].weekly / 2))} for the rest of the year. Full rewards stay.
            </span>
          </button>
          <button className="ui-btn ui-btn-block" style={{ marginTop: '8px', textAlign: 'left' }} onClick={() => answer('smaller')}>
            <b>Ask for a smaller request</b>
            <span style={{ display: 'block', fontWeight: 400, fontSize: '12.5px' }}>A win-count request is eased to one you can still reach, for {Math.round(EASED_REWARD_SHARE * 100)}% of the reward. The weekly pledge stays.</span>
          </button>
        </div>
      ) : (
        <button className="ui-btn ui-btn-primary ui-btn-block" onClick={() => answer('continue')}>
          Continue
        </button>
      )}
    </Sheet>
  );
};
