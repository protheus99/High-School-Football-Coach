import React from 'react';
import { useGameStore } from '../store/gameStore';
import type { DevelopmentRow } from '../sim/developmentReport';
import { DevelopmentList } from './DevelopmentReport';

/** Team › Practice: what practice has added this season, one line a player, and the last end-of-year report. */
export const PracticeSeasonCard: React.FC = () => {
  const { practiceSeason, currentYear, districtTeams, userTeamId, openPlayerCard, developmentReport, showDevelopmentReport } = useGameStore();
  const team = districtTeams.find((t) => t.id === userTeamId);
  if (!team) return null;
  const season = practiceSeason?.year === currentYear ? practiceSeason : null;
  const rows: DevelopmentRow[] = team.roster.map((p) => {
    const start = season?.players[p.id]?.start ?? p.overallRating;
    return { id: p.id, name: `${p.firstName} ${p.lastName}`, pos: p.position, classYear: p.classYear, potential: p.potential, start, practice: p.overallRating - start, after: p.overallRating };
  });

  return (
    <div>
      {developmentReport && (
        <button type="button" className="dev-last" onClick={() => showDevelopmentReport(true)}>
          <span>
            📈 Last report: {developmentReport.year - 1} → {developmentReport.year}
          </span>
          <span aria-hidden="true">›</span>
        </button>
      )}
      <h3 className="ui-subsection-title" style={{ margin: '0 0 2px' }}>
        This season so far
      </h3>
      <p className="ui-muted" style={{ margin: '0 0 8px', fontSize: '12.5px' }}>
        Practice gains{season ? `, ${season.weeks} ${season.weeks === 1 ? 'week' : 'weeks'} of practice` : ': they start with the first week of practice'}. Higher potential learns faster.
      </p>
      <DevelopmentList rows={rows} final={false} onOpen={openPlayerCard} />
    </div>
  );
};
