import { rulesForLeague, leaguePlayoffSpots, leagueQualifyText } from '../sim/leagueRules';
import React, { useState } from 'react';
import { useGameStore } from '../store/gameStore';

import { calculateDistrictStandings } from '../sim/districtEngine';
import { AllDistrictsStandingsView } from './AllDistrictsStandingsView';
import { StandingsList } from './ui/StandingsList';

export const DistrictStandingsView: React.FC = () => {
  const { districtTeams, league, userTeamId } = useGameStore();
  const [showAll, setShowAll] = useState(false);
  const rules = rulesForLeague(league);
  const standings = calculateDistrictStandings(districtTeams, leaguePlayoffSpots(league));
  const qualifyText = leagueQualifyText(league);

  if (showAll) return <AllDistrictsStandingsView onBack={() => setShowAll(false)} />;

  return (
    <div className="ui-screen" style={{ maxWidth: '900px' }}>
      <p className="ui-muted" style={{ margin: '0 0 12px 0' }}>
        {qualifyText} Tiebreakers cap point differential at &plusmn;17 per game.
      </p>
      <StandingsList rows={standings} highlightTeamId={userTeamId} />
      {league && league.regions.some((r) => r.districts.length > 1) && (
        <button className="ui-btn ui-btn-block" style={{ marginTop: '12px' }} onClick={() => setShowAll(true)}>
          View all {rules.districtLabel.toLowerCase()} standings →
        </button>
      )}
    </div>
  );
};
