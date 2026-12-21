import { leaguePlayoffSpots, leagueQualifyText } from '../sim/leagueRules';
import React from 'react';
import { useGameStore } from '../store/gameStore';

import { calculateDistrictStandings } from '../sim/districtEngine';
import { StandingsList } from './ui/StandingsList';

export const DistrictStandingsView: React.FC = () => {
  const { districtTeams, league, userTeamId } = useGameStore();
  const standings = calculateDistrictStandings(districtTeams, leaguePlayoffSpots(league));
  const qualifyText = leagueQualifyText(league);

  return (
    <div className="ui-screen" style={{ maxWidth: '900px' }}>
      <p className="ui-muted" style={{ margin: '0 0 12px 0' }}>
        {qualifyText} Tiebreakers cap point differential at &plusmn;17 per game.
      </p>
      <StandingsList rows={standings} highlightTeamId={userTeamId} />
    </div>
  );
};
