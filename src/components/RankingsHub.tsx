import { rulesForLeague } from '../sim/leagueRules';
import React from 'react';
import { useGameStore } from '../store/gameStore';
import { calculateDistrictStandings } from '../sim/districtEngine';
import { districtNameOf } from '../sim/league';
import { DistrictStandingsView } from './DistrictStandingsView';
import { AllDistrictsStandingsView } from './AllDistrictsStandingsView';
import { RankingsView } from './RankingsView';
import { PageHeader } from './ui/PageHeader';

import { ScoreboardView } from './ScoreboardView';
import { PlayoffsView } from './PlayoffsView';

export type RankingsSection = 'HOME' | 'DISTRICT' | 'ALL_DISTRICTS' | 'POLLS' | 'PLAYOFFS' | 'SCORES';

const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;

/** Rankings: the district standings (yours or every one), the polls, the playoffs and the scoreboard. */
export const RankingsHub: React.FC<{ section: RankingsSection; onSection: (section: RankingsSection) => void; onGoToGame: () => void }> = ({
  section,
  onSection,
  onGoToGame
}) => {
  const { league, districtTeams, userTeamId, polls, playoffBracket } = useGameStore();
  const active = section === 'HOME' ? 'DISTRICT' : section;
  const label = rulesForLeague(league).districtLabel;
  // "All districts" is the same standings, so it is a switch inside the first button
  const tabs: { id: Exclude<RankingsSection, 'HOME' | 'ALL_DISTRICTS'>; label: string }[] = [
    { id: 'DISTRICT', label },
    { id: 'POLLS', label: 'Polls' },
    { id: 'PLAYOFFS', label: 'Playoffs' },
    { id: 'SCORES', label: 'Scores' }
  ];
  const inStandings = active === 'DISTRICT' || active === 'ALL_DISTRICTS';
  // With a single district there is no other one to show
  const manyDistricts = !!league && league.regions.some((r) => r.districts.length > 1);
  const myRow = calculateDistrictStandings(districtTeams).find((r) => r.teamId === userTeamId);
  const districtName = (league && districtNameOf(league, userTeamId)) ?? 'Your district';
  const subtitles: Record<typeof active, string> = {
    DISTRICT: `${districtName} standings${myRow ? ` · you're ${ordinal(myRow.rank)} (${myRow.districtRecord})` : ''}`,
    POLLS: 'State and national polls',
    PLAYOFFS: playoffBracket ? `${playoffBracket.championshipTitle ?? 'State playoffs'}${playoffBracket.isPlayoffsActive ? '' : ' · complete'}` : 'State playoffs',
    ALL_DISTRICTS: `Standings for every ${label.toLowerCase()} in ${league?.name ?? 'the league'}`,
    SCORES: "Last week's results and this week's games"
  };
  return (
    <div>
      <PageHeader
        title="Rankings"
        subtitle={subtitles[active]}
        even
        tabs={tabs}
        active={inStandings ? 'DISTRICT' : active}
        onTab={onSection}
        sub={
          inStandings && manyDistricts
            ? {
                label: `${label} standings shown`,
                tabs: [
                  { id: 'DISTRICT' as const, label: `My ${label.toLowerCase()}` },
                  { id: 'ALL_DISTRICTS' as const, label: `All ${label.toLowerCase()}s` }
                ],
                active: active as 'DISTRICT' | 'ALL_DISTRICTS',
                onTab: onSection
              }
            : undefined
        }
      />
      {active === 'DISTRICT' && <DistrictStandingsView />}
      {active === 'ALL_DISTRICTS' && <AllDistrictsStandingsView />}
      {active === 'POLLS' && polls && <RankingsView polls={polls} userTeamId={userTeamId} />}
      {active === 'PLAYOFFS' && <PlayoffsView onGoToGame={onGoToGame} onStandings={() => onSection('DISTRICT')} />}
      {active === 'SCORES' && <ScoreboardView />}
    </div>
  );
};
