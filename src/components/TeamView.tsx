import React from 'react';
import { RosterDepthChartView } from './RosterDepthChartView';
import { PracticePlan } from './PracticePlan';
import { CollegeRecruitingView } from './CollegeRecruitingView';
import { PageHeader } from './ui/PageHeader';
import { StaffView } from './StaffView';
import { ScheduleView } from './ScheduleView';
import { InjuryReportView } from './InjuryReportView';
import { GradesView } from './GradesView';
import { CoachCareerView } from './CoachCareerView';
import { ComplianceView } from './ComplianceView';
import { RecordsView } from './RecordsView';
import { useGameStore } from '../store/gameStore';
import { gradesNeedAction } from '../sim/grades';
import { rulesForLeague } from '../sim/leagueRules';

export type TeamSection = 'ROSTER' | 'INJURIES' | 'GRADES' | 'PRACTICE' | 'COLLEGE' | 'STAFF' | 'SCHEDULE' | 'COMPLIANCE' | 'RECORDS' | 'CAREER';

type TeamGroup = 'PLAYERS' | 'SEASON' | 'PROGRAM' | 'COACH';

const GROUPS: { id: TeamGroup; label: string; sections: { id: TeamSection; label: string }[] }[] = [
  {
    id: 'PLAYERS',
    label: 'Players',
    sections: [
      { id: 'ROSTER', label: 'Roster' },
      { id: 'INJURIES', label: 'Health' },
      { id: 'GRADES', label: 'Grades' }
    ]
  },
  {
    id: 'SEASON',
    label: 'Season',
    sections: [
      { id: 'PRACTICE', label: 'Practice' },
      { id: 'SCHEDULE', label: 'Schedule' }
    ]
  },
  {
    id: 'PROGRAM',
    label: 'Program',
    sections: [
      { id: 'STAFF', label: 'Staff' },
      { id: 'COLLEGE', label: 'College' },
      { id: 'COMPLIANCE', label: 'Compliance' }
    ]
  },
  {
    id: 'COACH',
    label: 'Coach',
    sections: [
      { id: 'CAREER', label: 'Career' },
      { id: 'RECORDS', label: 'Records' }
    ]
  }
];

const SUBTITLES: Record<TeamSection, string> = {
  ROSTER: 'Roster and depth chart',
  INJURIES: "Health: the team's fatigue, who needs rest, and who's out",
  GRADES: 'Grades: who could be ineligible at the next report card',
  PRACTICE: 'Practice: how hard the team trains this week',
  COLLEGE: 'College recruiting for your juniors and seniors',
  STAFF: 'Your coaching staff: assistants who give the program an edge',
  SCHEDULE: 'The season week by week',
  COMPLIANCE: "Booster offers and the state's attention",
  RECORDS: 'Team and player records for this school',
  CAREER: 'Your trophies, every school you coached and every season'
};

/** Team, in four groups: Players (roster and depth chart, health, grades), Season (practice, schedule), Program (staff, college recruiting, compliance) and Coach (career, the school's records). */
export const TeamView: React.FC<{ section: TeamSection; onSection: (section: TeamSection) => void; collegeFocusId?: string | null }> = ({
  section,
  onSection,
  collegeFocusId
}) => {
  // Compliance shows once the coach's boosters have been involved (a clean program never sees it)
  const showCompliance = useGameStore((s) => s.compliance.offers.length > 0 || s.compliance.stage !== 'QUIET' || s.compliance.evidence > 0 || !!s.compliance.pendingDecision);
  const { districtTeams, userTeamId, league } = useGameStore();
  const team = districtTeams.find((t) => t.id === userTeamId);
  // A red dot where something needs the coach: a starter hurt, or someone ineligible or close to it with no fix booked
  const needs: Partial<Record<TeamSection, boolean>> = {
    INJURIES: !!team?.roster.some((p) => p.depthChartTier === 1 && p.condition.injuryStatus !== 'HEALTHY'),
    GRADES: !!team && gradesNeedAction(team, rulesForLeague(league))
  };
  const group = GROUPS.find((g) => g.sections.some((t) => t.id === section)) ?? GROUPS[0];
  const sections = group.sections.filter((t) => showCompliance || t.id !== 'COMPLIANCE').map((t) => ({ ...t, dot: needs[t.id] }));
  const tabs = GROUPS.map((g) => ({ id: g.id, label: g.label, dot: g.sections.some((t) => needs[t.id]) }));
  return (
  <div>
    <PageHeader
      title="Team"
      subtitle={SUBTITLES[section]}
      even
      tabs={tabs}
      active={group.id}
      onTab={(id) => {
        if (id !== group.id) onSection(GROUPS.find((g) => g.id === id)!.sections[0].id);
      }}
      sub={{ label: `${group.label} sections`, tabs: sections, active: section, onTab: onSection }}
    />
    {section === 'ROSTER' && <RosterDepthChartView onSection={onSection} />}
    {section === 'INJURIES' && <InjuryReportView />}
    {section === 'GRADES' && <GradesView />}
    {section === 'PRACTICE' && (
      <div className="ui-screen" style={{ maxWidth: '900px' }}>
        <PracticePlan />
      </div>
    )}
    {section === 'COLLEGE' && <CollegeRecruitingView focusPlayerId={collegeFocusId} />}
    {section === 'STAFF' && <StaffView />}
    {section === 'SCHEDULE' && (
      <div className="ui-screen">
        <ScheduleView />
      </div>
    )}
    {section === 'COMPLIANCE' && <ComplianceView />}
    {section === 'RECORDS' && <RecordsView />}
    {section === 'CAREER' && <CoachCareerView />}
  </div>
  );
};
