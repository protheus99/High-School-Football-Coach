import React, { useState } from 'react';
import type { Player, Team } from '../types/game';
import { DevelopmentReport, DevelopmentSide, SIDE_POSITIONS, isBreakout } from '../sim/developmentReport';
import { useGameStore } from '../store/gameStore';
import { DevelopmentList, DevelopmentTiles } from './DevelopmentReport';
import { PlayerDetailModal } from './PlayerDetailModal';

/** The first screen of a new season (and "Last report" on Team › Practice): who got better over the year. */
export const DevelopmentReportScreen: React.FC<{ report: DevelopmentReport; team: Team }> = ({ report, team }) => {
  const currentWeek = useGameStore((s) => s.currentWeek);
  const close = useGameStore((s) => s.showDevelopmentReport);
  const [side, setSide] = useState<DevelopmentSide>('ALL');
  // The report replaces the app's screens, so it opens the shared player card itself
  const [viewed, setViewed] = useState<Player | null>(null);
  const breakouts = report.rows.filter(isBreakout).length;
  const shown = report.rows.filter((r) => SIDE_POSITIONS[side].includes(r.pos));

  return (
    <div className="ui-screen dev-screen">
      {viewed && <PlayerDetailModal player={viewed} isOwnPlayer canChangeNumber team={team} onClose={() => setViewed(null)} />}
      <h1 className="ui-page-title">Development</h1>
      <p className="ui-muted" style={{ margin: '2px 0 10px' }}>
        {team.name} · {report.year - 1} → {report.year}
        <br />
        {report.rows.length} returning players, {breakouts} {breakouts === 1 ? 'breakout' : 'breakouts'}
      </p>
      <DevelopmentTiles rows={report.rows} side={side} onSide={setSide} />
      <DevelopmentList rows={shown} final onOpen={(id) => setViewed(team.roster.find((p) => p.id === id) ?? null)} />
      <div className="dev-foot">
        <button className="ui-btn ui-btn-primary ui-btn-block" onClick={() => close(false)}>
          {currentWeek === 1 ? 'Continue to Pre Season ➜' : 'Back'}
        </button>
      </div>
    </div>
  );
};
