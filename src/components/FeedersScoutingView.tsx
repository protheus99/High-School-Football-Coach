import { rulesForLeague } from '../sim/leagueRules';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { feederEventsOpen, ProgramResult, useGameStore } from '../store/gameStore';
import { SigningDayBoard } from './SigningDayBoard';
import { ProgramResultSheet, ProspectPrograms } from './ProspectPrograms';
import { weeksUntilRegistrationsClose } from '../sim/scheduleEngine';
import { feederEventCost, formatCP, weeklyCpIncome } from '../sim/coachPoints';
import { FeederProspect, PitchTopic, Player, Position, ProspectSource, Team } from '../types/game';
import { PositionNeed, needLabel, priorityNeeds, seniorsStillHere, teamNeeds } from '../sim/teamNeeds';
import { PageHeader } from './ui/PageHeader';

import {
  FEEDER_EVENTS,
  FeederEventType,
  MAX_POOL_SIZE,
  TryoutSport,
  CONTACT_ACTIONS,
  CONTACT_ORDER,
  ContactAction,
  currentCommitment,
  isEvaluated,
  inUserPipeline,
  scoutProspect,
  topTenLists,
  prospectRankScore,
  userJoinProbability
} from '../sim/feederEngine';
import { buildRecruitingContext, onProbation, restrictedOnProbation } from '../sim/feederCompetition';
import { wideJoinProbability } from '../sim/widePool';
import { BOOSTER_OFFERS, BOOSTER_ORDER, BoosterOffer, boosterCashPaid, offerTerms } from '../sim/compliance';
import { staffBonuses } from '../sim/coachingStaff';
import { pageScrollTop, scrollPageTo } from '../utils/pageScroll';
import { OFFENSE_GROUPS, POSITION_GROUPS } from '../data/positionGroups';
import { CLASS_SHORT } from '../utils/playerFormat';
import { PosChip, PotentialGrade } from './ui/PlayerRow';
import { PitchSheet, ReactionSheet, WhatMatters } from './PitchSheets';
import { CaseStrength, PITCH_TOPICS, PitchReaction, caseScore, caseStrength } from '../sim/recruitingPitch';
import { TargetPage, TopTargetsList } from './RecruitingTargets';
import { recruitingNav } from '../utils/recruitingNav';
import { BATTLE_STATUS_LABELS, BATTLE_STATUS_TONE, BattleStatus, battleStatus, originLabel, topTargets, wordAroundTown } from '../sim/recruitingBattle';
import { PositionSeatsSheet, SeatStrip, SeatsData, SeatsPanel, SeatsView } from './RosterSeats';

function outlook(chance: number): { label: string; color: string; background: string } {
  if (chance >= 0.65) return { label: 'Likely', color: '#166534', background: '#DCFCE7' };
  if (chance >= 0.4) return { label: 'Possible', color: '#1E40AF', background: '#DBEAFE' };
  if (chance >= 0.15) return { label: 'Unlikely', color: '#92400E', background: '#FEF3C7' };
  return { label: 'Long shot', color: '#475569', background: '#F1F5F9' };
}

export type FeederSection = 'STUDENTS' | 'PROGRAMS' | 'NEEDS';
type PoolScope = 'DISTRICT' | 'REGION' | 'STATE' | 'NATIONAL';
type PoolFilter = 'ALL' | 'TARGETS' | 'TOP10' | 'COMMITTED' | 'MY_LIST';
const PAGE_SIZE = 20; // prospect cards shown at a time (the State and National lists run to 100+)

const FEEDER_SUBTITLES: Record<FeederSection, string> = {
  STUDENTS: 'Every student who could join a program next year',
  PROGRAMS: 'Programs that find, scout and win over prospects, all year',
  NEEDS: "Holes in next season's roster by position"
};

const SECTIONS: { id: FeederSection; label: string; short: string }[] = [
  { id: 'STUDENTS', label: '🧑‍🎓 New Students', short: '🧑‍🎓 Students' },
  { id: 'PROGRAMS', label: '🏟️ Programs', short: '🏟️ Programs' },
  { id: 'NEEDS', label: '📋 Team Needs', short: '📋 Needs' }
];

/** Prospects (the feeder pipeline): next year's students, the off-season programs that find and win them, and the roster's needs. */
export const FeedersScoutingView: React.FC<{
  section: FeederSection;
  onSection: (section: FeederSection) => void;
  onOpenPlayer: (player: Player) => void;
  seatsView: SeatsView; // Needs: this season's seats or next season's
  onSeatsView: (view: SeatsView) => void;
}> = ({ section, onSection, onOpenPlayer, seatsView, onSeatsView }) => {
  const {
    scoutingPool,
    coachPoints,
    coachTalents,
    currentWeek,
    districtTeams,
    userTeamId,
    programCooldowns,
    lastFeederResults,
    runFeederEvent,
    contactFeederProspect,
    makeBoosterOffer,
    removeFeederProspect,
    shortlist,
    toggleShortlist,
    widePool,
    coachingStaff,
    league,
    leagueTeams,
    currentYear,
    feederClassYear,
    userProbationUntil,
    compliance
  } = useGameStore();
  const probation = onProbation(userProbationUntil, currentYear);
  const ctx = useMemo(() => (league ? buildRecruitingContext(league, leagueTeams, userTeamId) : undefined), [league, leagueTeams, userTeamId]);
  // The pool scopes in the state's words; a one-region league's "region" pool is the whole state class
  const districtWord = rulesForLeague(league).districtLabel;
  const staff = staffBonuses(coachingStaff);
  const multiRegion = !!league && league.regions.length > 1;
  const regionWord = !multiRegion ? 'State' : districtWord === 'Region' ? 'Area' : 'Region';
  const [scope, setScopeState] = useState<PoolScope>('DISTRICT');
  const [filter, setFilterState] = useState<PoolFilter>(() => (recruitingNav.open ? 'TARGETS' : 'ALL'));
  // A target's own page (opened from the Top targets list or the Hub card)
  const [targetId, setTargetId] = useState<string | null>(() => (recruitingNav.open === 'TARGET' ? (recruitingNav.prospectId ?? null) : null));
  // Cleared after the first render, not inside it: development renders a new screen twice
  useEffect(() => {
    recruitingNav.open = null;
  }, []);
  const [positionGroup, setPositionGroupState] = useState<string>('ALL');
  const [visible, setVisible] = useState(PAGE_SIZE);
  const navRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  // Any change of list starts again at the first page; from further down the page, back to the list's top
  const showListTop = () =>
    requestAnimationFrame(() => {
      const list = listRef.current;
      if (!list) return;
      // The sticky bars above the list: the app's top bar and this page's navigation
      const navHeight = (navRef.current?.offsetHeight ?? 0) + ((document.querySelector('.app-topbar') as HTMLElement | null)?.offsetHeight ?? 0);
      const top = list.getBoundingClientRect().top + pageScrollTop() - navHeight - 8;
      if (pageScrollTop() > top) scrollPageTo(top);
    });
  const setScope = (s: PoolScope) => {
    setScopeState(s);
    setVisible(PAGE_SIZE);
    showListTop();
  };
  const setFilter = (f: PoolFilter) => {
    setFilterState(f);
    setVisible(PAGE_SIZE);
    showListTop();
  };
  const setPositionGroup = (g: string) => {
    setPositionGroupState(g);
    setVisible(PAGE_SIZE);
    showListTop();
  };
  const [feedback, setFeedback] = useState<string | null>(null);
  const [seatPosition, setSeatPosition] = useState<Position | null>(null);
  const [programResult, setProgramResult] = useState<ProgramResult | null>(null);
  const userTeam = districtTeams.find((t) => t.id === userTeamId);
  if (!userTeam) return null;

  const weeklyIncome = weeklyCpIncome(currentWeek, coachTalents, userTeam.programMeters.schoolBoardTrust);
  const eventCost = (type: FeederEventType) => feederEventCost(FEEDER_EVENTS[type].cost, coachTalents, staff.programDiscount);
  const eventsOpen = feederEventsOpen({ currentWeek, league });
  const pipelineCount = scoutingPool.filter((p) => !p.homeTeamId).length;
  const pipelineFull = pipelineCount >= MAX_POOL_SIZE;
  const seniorsLeave = seniorsStillHere(currentYear, feederClassYear, currentWeek);
  const needs = teamNeeds(userTeam, scoutingPool, seniorsLeave, widePool);
  const seats: SeatsData = {
    team: userTeam,
    needs,
    prospects: [...scoutingPool, ...widePool],
    pool: scoutingPool,
    seniorsLeave,
    year: currentYear,
    outcomes: lastFeederResults
  };
  const topNeeds = priorityNeeds(needs).slice(0, 4);
  // The pool is shared by every program in the region: views by district, region, the top 10s and commitments
  const userDistrict = ctx?.districtOf.get(userTeamId);
  const inDistrict = (p: FeederProspect) => !p.homeTeamId || ctx?.districtOf.get(p.homeTeamId) === userDistrict;
  const ranked = (list: FeederProspect[]) => [...list].sort((a, b) => prospectRankScore(b) - prospectRankScore(a));
  const districtPool = scoutingPool.filter(inDistrict);
  // Top 10 in Region: A-level prospects only; Top 10 in District: five A-level and five B-level
  const tops = ctx ? topTenLists(scoutingPool, ctx) : { region: [], district: [] };
  const topDistrict = tops.district;
  const topRegion = tops.region;
  // Scopes widen out: district, region (Texas only), the whole state, the nation. A one-region state's region
  // pool is already the whole state.
  const statePool = multiRegion ? [...scoutingPool, ...widePool.filter((p) => p.scope === 'STATE')] : scoutingPool;
  const scopes: { id: PoolScope; label: string; list: FeederProspect[] }[] = [
    { id: 'DISTRICT', label: districtWord, list: districtPool },
    ...(multiRegion ? [{ id: 'REGION' as const, label: regionWord, list: scoutingPool }] : []),
    { id: 'STATE', label: 'State', list: statePool },
    { id: 'NATIONAL', label: 'National', list: [...scoutingPool, ...widePool] }
  ];
  const scopeList = ranked((scopes.find((s) => s.id === scope) ?? scopes[0]).list);
  const scopeName = (scopes.find((s) => s.id === scope) ?? scopes[0]).label;
  const isA = (p: FeederProspect) => p.truePotential === 'A' || p.truePotential === 'A+';
  // Top 10: the district's five best A-level and five best B-level; wider scopes their ten best A-level
  const top10 = scope === 'DISTRICT' ? topDistrict : scope === 'REGION' ? topRegion : scopeList.filter(isA).slice(0, 10);
  const committedToMe = scopeList.filter((p) => currentCommitment(p, userTeamId)?.teamId === userTeamId);
  // The coach's own list: every prospect he added, from any pool, whatever the scope
  const listed = new Set(shortlist);
  const myList = ranked([...scoutingPool, ...widePool].filter((p) => listed.has(p.id)));
  const filters: { id: PoolFilter; label: string; count?: number }[] = [
    { id: 'ALL', label: 'All', count: scopeList.length },
    { id: 'TARGETS', label: 'Top targets' },
    { id: 'TOP10', label: 'Top 10' },
    { id: 'COMMITTED', label: 'Committed', count: committedToMe.length },
    { id: 'MY_LIST', label: 'My List', count: myList.length }
  ];
  const shown = filter === 'TOP10' ? top10 : filter === 'COMMITTED' ? committedToMe : filter === 'MY_LIST' ? myList : scopeList;
  const groupPositions = POSITION_GROUPS.find((g) => g.id === positionGroup)?.positions;
  const byPosition = groupPositions ? shown.filter((p) => groupPositions.includes(p.projectedPosition)) : shown;
  const page = byPosition.slice(0, visible);
  const rankLabel = (p: FeederProspect) => {
    if (filter === 'TOP10') return `#${top10.indexOf(p) + 1} in ${scopeName}`;
    if (p.scope) return p.scope === 'NATIONAL' ? `${p.homeState} prospect` : 'Elsewhere in the state';
    const r = topRegion.indexOf(p);
    if (r >= 0) return `#${r + 1} in ${regionWord}`;
    const d = topDistrict.indexOf(p);
    return d >= 0 ? `#${d + 1} in ${districtWord}` : undefined;
  };
  // Schools by name: league programs from the context, faraway ones from the prospect's suitor list
  const schoolName = (id: string, p?: FeederProspect) =>
    id === userTeamId ? 'You' : (ctx?.teamsById.get(id)?.name ?? p?.suitors.find((s) => s.teamId === id)?.teamName ?? 'Rival');

  // A program's results show in a pop-up: what it changed, prospect by prospect
  const handleEvent = (type: FeederEventType, sport?: TryoutSport) => {
    const result = runFeederEvent(type, sport);
    if (result) setProgramResult(result);
  };
  const cardFor = (p: FeederProspect, embedded = false) => (
      <ProspectCard
        key={p.id}
        embedded={embedded}
        prospect={p}
        chance={p.scope ? wideJoinProbability(p, userTeamId, userTeam) : userJoinProbability(p, userTeam.prestige, ctx)}
        coachPoints={coachPoints}
        onContact={(action, topic) => contactFeederProspect(p.id, action, topic)}
    cases={Object.fromEntries(PITCH_TOPICS.map((t) => [t, ctx ? caseStrength(caseScore(t, p, userTeam, ctx)) : 'FAIR'])) as Record<PitchTopic, CaseStrength>}
    week={currentWeek}
        onBooster={(offer) => makeBoosterOffer(p.id, offer)}
        boosterCash={(offer) => offerTerms(offer, userTeam.prestige, p.source === 'STAR_RECRUIT', boosterCashPaid(compliance, currentYear)).cash}
        boostersLocked={probation}
        locked={probation && restrictedOnProbation(p)}
        rank={rankLabel(p)}
        status={battleStatus(p, userTeamId, currentWeek, p.battle?.lastPushWeek)}
        commitment={(() => {
          const c = currentCommitment(p, userTeamId);
          return c ? { name: schoolName(c.teamId, p), isYou: c.teamId === userTeamId } : null;
        })()}
        positionFilled={currentCommitment(p, userTeamId)?.teamId !== userTeamId && (needs.find((n) => n.position === p.projectedPosition)?.need ?? 1) === 0}
        onOpenTarget={() => setTargetId(p.id)}
        onList={listed.has(p.id)}
        userTeam={userTeam}
        onToggleList={() => toggleShortlist(p.id)}
        onRemove={() => {
          removeFeederProspect(p.id);
          setFeedback(`${p.name} was dropped from your prospects.`);
        }}
      />
  );
  const closesIn = weeksUntilRegistrationsClose(currentYear, currentWeek, feederClassYear);
  const targets = topTargets([...scoutingPool, ...widePool], userTeamId, shortlist, currentWeek, 8);

  return (
    <>
    <PageHeader title="Prospects" subtitle={FEEDER_SUBTITLES[section]} />
    {/* Sticky navigation: the page is long, so its sections and the Students list controls stay on screen */}
    <div ref={navRef} className="ui-sticky-nav">
      <div style={{ maxWidth: '1000px', margin: '0 auto', padding: '0 16px', display: 'grid', gap: '6px' }}>
        <div className="ui-chip-row ui-chip-row-3" role="tablist" aria-label="Prospects sections">
          {SECTIONS.map((t) => (
            <button key={t.id} role="tab" className="ui-chip" aria-selected={section === t.id} aria-pressed={section === t.id} onClick={() => onSection(t.id)}>
              <span className="hide-sm">{t.label}</span>
              <span className="show-sm">{t.short}</span>
            </button>
          ))}
        </div>
        {section === 'STUDENTS' && !targetId && (
          <>
            {/* Pool and list as two dropdowns: one row on a phone, nothing cut off */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '6px' }}>
              <label className="ui-nav-select">
                <span>Pool</span>
                <select value={scope} onChange={(e) => setScope(e.target.value as PoolScope)}>
                  {scopes.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="ui-nav-select">
                <span>List</span>
                <select value={filter} onChange={(e) => setFilter(e.target.value as PoolFilter)}>
                  {filters.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                      {f.count !== undefined ? ` (${f.count})` : ''}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {[
              { label: 'Offense', groups: POSITION_GROUPS.filter((g) => OFFENSE_GROUPS.includes(g.id)) },
              { label: 'Defense and specialists', groups: POSITION_GROUPS.filter((g) => !OFFENSE_GROUPS.includes(g.id)) }
            ].map((row) => (
              <div key={row.label} className="ui-chip-row ui-chip-row-6" aria-label={`Positions: ${row.label}`}>
                {row.groups.map((g) => {
                  const count = g.positions ? shown.filter((p) => g.positions!.includes(p.projectedPosition)).length : shown.length;
                  return (
                    <button key={g.id} className="ui-chip" aria-pressed={positionGroup === g.id} onClick={() => setPositionGroup(g.id)}>
                      {g.label}
                      <span className="ui-chip-count">{count}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </>
        )}
      </div>
    </div>
    <div className="ui-screen" style={{ maxWidth: '1000px' }}>

      {feedback && <div style={{ background: '#EEF2FF', color: '#3730A3', padding: '8px 12px', borderRadius: '6px', fontSize: '13px', marginBottom: '12px' }}>{feedback}</div>}

      {/* When the class is decided (school registrations close), in one line */}
      <div className="registrations-close">
        📝 Registrations close{' '}
        {closesIn === 0 ? (
          <>
            <b>this week</b>: last chance
          </>
        ) : closesIn === 1 ? (
          <b>next week</b>
        ) : (
          <>
            in <b>{closesIn} weeks</b>
          </>
        )}
      </div>

      {section === 'NEEDS' && <SeatsPanel data={seats} view={seatsView} onView={onSeatsView} onPick={setSeatPosition} />}

      {section === 'PROGRAMS' && (
        <>
          {/* Programs can't add anyone once the user's own pipeline is at its limit */}
          {pipelineFull && (
            <div role="status" style={{ background: '#FFFBEB', border: '1px solid #FCD34D', color: '#92400E', padding: '10px 12px', borderRadius: '8px', fontSize: '13px', marginBottom: '10px' }}>
              <strong>Your pool is full ({MAX_POOL_SIZE}).</strong> Programs can still warm up your prospects, but camps won&apos;t find new ones until you
              remove some.{' '}
              <button onClick={() => onSection('STUDENTS')} style={{ background: 'none', border: 'none', padding: 0, color: '#1D4ED8', fontWeight: 'bold', textDecoration: 'underline', cursor: 'pointer', fontSize: 'inherit' }}>
                New Students →
              </button>
            </div>
          )}
          {topNeeds.length > 0 && (
            <p style={{ margin: '0 0 8px 0', fontSize: '12.5px', color: '#64748B' }}>Your biggest needs: {topNeeds.map((n) => n.position).join(', ')}.</p>
          )}
          {!eventsOpen && (
            <p className="ui-muted" style={{ margin: '0 0 8px 0', fontSize: '13px' }}>
              Post season: programs reopen after the banquet.
            </p>
          )}
          <ProspectPrograms
            coachPoints={coachPoints}
            cost={eventCost}
            cooldowns={programCooldowns}
            open={eventsOpen}
            familyCount={scoutingPool.filter((p) => listed.has(p.id) && inUserPipeline(p) && p.source !== 'STAR_RECRUIT' && p.interestScore < 100).length}
            onRun={handleEvent}
          />
        </>
      )}

      {programResult && (
        <ProgramResultSheet
          result={programResult}
          poolFull={pipelineFull}
          listed={listed}
          onToggleList={toggleShortlist}
          onSeeStudents={() => {
            setProgramResult(null);
            onSection('STUDENTS');
          }}
          onClose={() => setProgramResult(null)}
        />
      )}

      {section === 'STUDENTS' && targetId && (() => {
        const p = [...scoutingPool, ...widePool].find((x) => x.id === targetId);
        if (!p) return null;
        const status = battleStatus(p, userTeamId, currentWeek, p.battle?.lastPushWeek);
        return (
          <TargetPage
            target={{ prospect: p, status }}
            closesIn={closesIn}
            onBack={() => setTargetId(null)}
            contact={cardFor(p, true)}
          />
        );
      })()}

      {section === 'STUDENTS' && !targetId && (
        <>
          {groupPositions ? (
            <SeatStrip data={seats} positions={groupPositions} onPick={setSeatPosition} />
          ) : (
            <NeedsStrip needs={needs} onPick={(position) => setPositionGroup(groupOf(position))} />
          )}

          {/* The last signing day: who joined, who went to rivals */}
          {lastFeederResults && lastFeederResults.length > 0 && (
            <SigningDayBoard
              year={feederClassYear - 1}
              results={lastFeederResults}
              roster={userTeam.roster}
              onOpenPlayer={onOpenPlayer}
              onSeeSeats={() => {
                onSeatsView('NOW');
                onSection('NEEDS');
                scrollPageTo(0);
              }}
            />
          )}

          {probation && (
            <div role="status" style={{ background: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B', borderRadius: '8px', padding: '8px 10px', fontSize: '13px', marginBottom: '8px' }}>
              🚫 Recruiting probation through {userProbationUntil}: no recruiting out-of-area stars, rivals&apos; zoned players or the State and
              National lists, and walk-on freshmen arrive weaker.
            </div>
          )}

          <details style={{ margin: '0 0 8px 0', fontSize: '12.5px', color: '#475569' }}>
            <summary style={{ cursor: 'pointer', fontWeight: 700, color: '#1D4ED8', minHeight: '32px', display: 'flex', alignItems: 'center' }}>How recruiting works</summary>
            <p style={{ margin: '4px 0' }}>
              Every student who could join the team next year. Not everyone will come out: your programs and personal visits decide who does.{' '}
              {weeklyIncome < 100 && 'During the season you earn fewer Coach Points; the off season is the time to build your pool.'}
            </p>
            <p style={{ margin: '4px 0' }}>
              {scope === 'NATIONAL' || (scope === 'STATE' && multiRegion)
                ? `Faraway prospects are long shots: contacts count ${scope === 'NATIONAL' ? 'half' : 'three quarters'} as much, and even with his commitment his family has to agree to move. His zoned school is working him too.`
                : `Every program in the ${(scope === 'DISTRICT' ? regionWord : scopeName).toLowerCase()} recruits this pool. A prospect who is sold on a school tells it he is coming; on Prospect signing day he signs where he is most committed.`}
            </p>
          </details>
          {/* Prospects */}
          {filter === 'TARGETS' && (
            <TopTargetsList targets={targets} week={currentWeek} closesIn={closesIn} onOpen={(p) => setTargetId(p.id)} />
          )}
          <div ref={listRef} hidden={filter === 'TARGETS'} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: '10px' }}>
            {(filter === 'TARGETS' ? [] : page).map((p) => (
              <React.Fragment key={p.id}>{cardFor(p)}</React.Fragment>
            ))}
            {byPosition.length === 0 && (
              <div style={{ color: '#64748B', fontSize: '13px' }}>
                {filter === 'MY_LIST' && myList.length === 0 ? 'Your list is empty. Tap "+ Add to List" on any prospect to follow him here.' : 'No prospects in this group.'}
              </div>
            )}
          </div>
          {byPosition.length > page.length && (
            <button className="ui-btn ui-btn-block" style={{ marginTop: '10px' }} onClick={() => setVisible(visible + PAGE_SIZE)}>
              Show {Math.min(PAGE_SIZE, byPosition.length - page.length)} more ({byPosition.length - page.length} left)
            </button>
          )}

        </>
      )}
    </div>
      {seatPosition && (
        <PositionSeatsSheet
          data={seats}
          position={seatPosition}
          onClose={() => setSeatPosition(null)}
          onOpenPlayer={(p) => {
            setSeatPosition(null);
            onOpenPlayer(p);
          }}
          onSeeProspects={(position) => {
            setSeatPosition(null);
            setPositionGroup(groupOf(position));
            onSection('STUDENTS');
          }}
          onPrograms={() => {
            setSeatPosition(null);
            onSection('PROGRAMS');
          }}
        />
      )}
    </>
  );
};

/** Where a prospect lives, and how much harder that makes him to get. */
function whereFrom(p: FeederProspect, userTeamId: string): { kind: 'HOME' | 'ZONED' | 'STATE' | 'NATIONAL'; text: string } {
  if (p.scope === 'NATIONAL') return { kind: 'NATIONAL', text: `✈️ Out of state (${p.homeState}) · hardest` };
  if (p.scope === 'STATE') return { kind: 'STATE', text: '🚗 Elsewhere in the state · hard' };
  if (p.source === 'STAR_RECRUIT') return { kind: 'STATE', text: '🚗 Out of area · a long shot' };
  if (!p.homeTeamId || p.homeTeamId === userTeamId) return { kind: 'HOME', text: `🏠 ${originLabel(p)}${SOURCE_SHORT[p.source] ? ` · ${SOURCE_SHORT[p.source]}` : ''}` };
  return { kind: 'ZONED', text: '🏫 Zoned to another school · harder' };
}

const WHERE_STYLES: Record<'HOME' | 'ZONED' | 'STATE' | 'NATIONAL', React.CSSProperties> = {
  HOME: { background: '#DCFCE7', color: '#166534' },
  ZONED: { background: '#FEF3C7', color: '#92400E' },
  STATE: { background: '#FFEDD5', color: '#9A3412' },
  NATIONAL: { background: '#E0E7FF', color: '#3730A3' }
};
const WHERE_EDGE: Record<'HOME' | 'ZONED' | 'STATE' | 'NATIONAL', string> = { HOME: '#22C55E', ZONED: '#F59E0B', STATE: '#FB923C', NATIONAL: '#6366F1' };
/** Where a district prospect comes from, when it isn't his middle school. */
const SOURCE_SHORT: Partial<Record<ProspectSource, string>> = { SEVEN_ON_SEVEN: '7-on-7 athlete', MOVE_IN: 'move-in', TRYOUT: 'walk-on' };
const whereTag: React.CSSProperties = { display: 'inline-block', alignSelf: 'flex-start', fontSize: '11.5px', fontWeight: 700, borderRadius: '999px', padding: '2px 9px' };
const STATUS_TONE = { good: { color: '#166534', background: '#DCFCE7' }, fair: { color: '#1E40AF', background: '#DBEAFE' }, poor: { color: '#92400E', background: '#FEF3C7' } };

/** Students, all positions: the biggest needs, each a tap away (a picked group shows its seats instead). */
const NeedsStrip: React.FC<{ needs: PositionNeed[]; onPick: (position: Position) => void }> = ({ needs, onPick }) => {
  const rows = priorityNeeds(needs).slice(0, 4);
  if (rows.length === 0) return null;
  return (
    <div style={{ background: '#fff', border: '1px solid #FCD34D', borderLeft: '5px solid #F59E0B', borderRadius: '10px', padding: '7px 10px', margin: '0 0 10px 0', display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '12.5px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', fontWeight: 800, letterSpacing: '0.05em', color: '#92400E' }}>
        <span>YOUR TOP NEEDS</span>
        <span>NEXT SEASON</span>
      </div>
      {rows.map((n) => (
        <button
          key={n.position}
          onClick={() => onPick(n.position)}
          style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', background: 'none', border: 'none', padding: '2px 0', font: 'inherit', color: '#0F172A', cursor: 'pointer', textAlign: 'left', minHeight: '28px', alignItems: 'center' }}
        >
          <span>
            <b>{n.position}</b> · {needLabel(n)}
            {n.starterHoles > 0 && <span style={{ color: '#B91C1C', fontWeight: 700 }}> ({n.starterHoles} starter{n.starterHoles === 1 ? '' : 's'})</span>}
          </span>
          <span style={{ fontWeight: 800, color: n.pipeline >= n.need ? '#15803D' : '#B45309', whiteSpace: 'nowrap' }}>
            {n.pipeline} {n.pipeline === 1 ? 'prospect' : 'prospects'}
          </span>
        </button>
      ))}
    </div>
  );
};

/** The position-chip group a position belongs to (OT opens OL, S opens DB). */
const groupOf = (position: Position) => POSITION_GROUPS.find((g) => g.positions?.includes(position))?.id ?? 'ALL';

const ProspectCard: React.FC<{
  prospect: FeederProspect;
  chance: number;
  coachPoints: number;
  onContact: (action: ContactAction, topic?: PitchTopic) => PitchReaction | null;
  cases: Record<PitchTopic, CaseStrength>;
  week: number;
  onBooster: (offer: BoosterOffer) => void;
  boosterCash: (offer: BoosterOffer) => number; // the Coach Points the boosters add for a strong program
  boostersLocked?: boolean; // no booster offers at all while on probation
  positionFilled: boolean;
  onRemove: () => void;
  onList: boolean; // on the coach's list
  userTeam: Team; // for how the program measures up on his wants
  status: BattleStatus;
  onOpenTarget: () => void;
  onToggleList: () => void;
  rank?: string;
  commitment: { name: string; isYou: boolean } | null;
  locked?: boolean; // off limits while the program is on recruiting probation
  embedded?: boolean; // inside his own page: no frame, and nothing the page already says (name, status, word)
}> = ({ prospect: p, chance, coachPoints, onContact, onBooster, boosterCash, boostersLocked, positionFilled, onRemove, onList, onToggleList, userTeam, status, onOpenTarget, rank, commitment, locked, cases, week, embedded }) => {
  const [pitchFor, setPitchFor] = useState<ContactAction | null>(null);
  const [shown, setShown] = useState<{ action: ContactAction; reaction: PitchReaction } | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [boosterAsk, setBoosterAsk] = useState<BoosterOffer | null>(null);
  // Evaluated once scouted or at 50+ interest: his potential, speed and strength show
  const scouted = isEvaluated(p);
  const seen = scouted ? scoutProspect(p) : p;
  const look = outlook(chance);
  const where = whereFrom(p, userTeam.id);
  const around = wordAroundTown(p)[0];
  const notes: string[] = [];
  if (p.source === 'SEVEN_ON_SEVEN') notes.push("Doesn't play tackle yet");
  if (p.source === 'TRYOUT') notes.push('General student trying out');
  if (p.source === 'MULTI_SPORT') notes.push('Already at your school: he always signs');
  if (p.isTransferRisk) notes.push('Family may relocate');
  if (positionFilled) notes.push(`${p.projectedPosition} is already filled for next season`);

  return (
    <div
      style={{
        background: '#fff',
        border: embedded ? 'none' : '1px solid #E2E8F0',
        borderLeft: embedded ? 'none' : `4px solid ${WHERE_EDGE[where.kind]}`,
        borderRadius: embedded ? 0 : '12px',
        padding: embedded ? 0 : '12px',
        fontSize: '13px',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        boxShadow: embedded ? 'none' : '0 1px 2px rgba(15,23,42,.05)'
      }}
    >
      {/* The buttons stay on the name's line: a long name or "North Carolina prospect" wraps instead */}
      {!embedded && <div style={{ display: 'flex', flexWrap: 'nowrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
        <div style={{ flex: '1 1 auto', minWidth: 0 }}>
          <div className="pl-line1">
            <PosChip pos={p.projectedPosition} />
            <span className="pl-name">{p.name}</span>
          </div>
          <div className="pl-details" style={{ marginTop: '2px' }}>
            {p.incomingClass !== 'Freshman' && `${CLASS_SHORT[p.incomingClass]} transfer`}
            {rank && (
              <>
                {p.incomingClass !== 'Freshman' && ' · '}
                <b style={{ color: '#334155' }}>{rank}</b>
              </>
            )}
          </div>
        </div>
        <span style={{ display: 'flex', alignItems: 'center', gap: '6px', flex: '0 0 auto' }}>
          <button onClick={onToggleList} aria-pressed={onList} style={listBtn(onList)}>
            {onList ? '✓ On List' : '+ Add to List'}
          </button>
          {!confirmRemove && (
            <button onClick={() => setConfirmRemove(true)} aria-label={`Drop ${p.name} from your prospects`} title="Drop from your prospects" style={removeBtn}>
              ✕
            </button>
          )}
        </span>
      </div>}
      {pitchFor && (
        <PitchSheet
          prospect={p}
          action={pitchFor}
          cases={cases}
          onClose={() => setPitchFor(null)}
          onPick={(topic) => {
            const action = pitchFor;
            setPitchFor(null);
            const reaction = onContact(action, topic);
            if (reaction) setShown({ action, reaction });
          }}
        />
      )}
      {shown && <ReactionSheet prospect={p} action={shown.action} reaction={shown.reaction} week={week} committed={status === 'COMMITTED' && (p.truePotential === 'A' || p.truePotential === 'A+')} onClose={() => setShown(null)} />}
      {confirmRemove && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', margin: '6px 0', padding: '8px', background: '#FEF2F2', border: '1px solid #FCA5A5', borderRadius: '6px', fontSize: '12px' }}>
          <span style={{ flex: '1 1 140px' }}>Drop {p.name} from your prospects? He won&apos;t come back.</span>
          <button onClick={onRemove} style={actionBtn('#B91C1C', false)}>
            Drop
          </button>
          <button onClick={() => setConfirmRemove(false)} style={actionBtn('#64748B', false)}>
            Keep
          </button>
        </div>
      )}
      <span style={{ ...whereTag, ...WHERE_STYLES[where.kind] }}>{where.text}</span>
      <div style={{ fontSize: '12px', color: '#475569' }}>
        {scouted ? (
          <><PotentialGrade grade={seen.revealedPotential} /> · Speed {seen.scoutedSpeed} · Strength {seen.scoutedStrength}</>
        ) : (
          <span style={{ color: '#64748B' }}>Not evaluated yet · win him over and his potential shows</span>
        )}
      </div>
      {!embedded && <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px' }}>
        <span style={{ fontWeight: 800, borderRadius: '999px', padding: '2px 10px', color: STATUS_TONE[BATTLE_STATUS_TONE[status]].color, background: STATUS_TONE[BATTLE_STATUS_TONE[status]].background }}>{BATTLE_STATUS_LABELS[status]}</span>
        <span style={{ color: look.color, background: look.background, fontWeight: 800, fontSize: '11px', borderRadius: '999px', padding: '1px 8px', whiteSpace: 'nowrap' }}>{look.label}</span>
        <button onClick={onOpenTarget} style={{ marginLeft: 'auto', background: 'none', border: 'none', color: '#1D4ED8', fontWeight: 800, fontSize: '12px', cursor: 'pointer', minHeight: '32px' }}>
          His page ›
        </button>
      </div>}
      <WhatMatters prospect={p} />
      {!embedded && <dl style={{ display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', gap: '4px 10px', fontSize: '12px', margin: 0, alignItems: 'baseline' }}>
        <dt style={{ color: '#64748B' }}>Word</dt>
        <dd style={{ margin: 0 }}>
          <div style={{ fontSize: '12px', color: '#334155' }}>{around ? around.text : 'Nothing heard lately.'}</div>
          {p.suitors.some((sc) => sc.inducement) && <div style={{ fontSize: '11.5px', color: '#9F1239', marginTop: '2px' }}>🚩 rumored booster money</div>}
        </dd>
      </dl>}
      {commitment && (
        <div
          style={{
            fontSize: '12px',
            fontWeight: 'bold',
            padding: '4px 8px',
            borderRadius: '8px',
            background: commitment.isYou ? '#DCFCE7' : '#FFF1F2',
            color: commitment.isYou ? '#166534' : '#9F1239'
          }}
        >
          {commitment.isYou ? '✅ Committed to you' : `🔒 Committed to ${commitment.name}`}
        </div>
      )}
      {notes.length > 0 && <div style={{ fontSize: '12px', color: '#92400E' }}>{notes.join(' · ')}</div>}
      {/* The buttons sit at the bottom, so they line up across a row of cards */}
      <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
      {/* Recruiting contacts: each once a week */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '6px' }}>
        {CONTACT_ORDER.map((action) => {
          const { label, cost } = CONTACT_ACTIONS[action];
          const done = p.actionsThisWeek?.includes(action);
          const disabled = done || coachPoints < cost || !!locked;
          return (
            <button key={action} onClick={() => setPitchFor(action)} disabled={disabled} style={{ ...actionBtn('#2563EB', disabled), padding: '6px 4px', lineHeight: 1.2, borderRadius: '8px' }}>
              {done ? `✓ ${label}` : label}
              <span style={{ display: 'block', fontSize: '12px', fontWeight: 'normal' }}>
                {locked ? 'probation' : done ? 'this week' : `₡${cost}`}
              </span>
            </button>
          );
        })}
      </div>
      {/* Boosters: free interest now, evidence for later (each offer once per player; not for tryouts or on probation) */}
      {p.source !== 'TRYOUT' && p.source !== 'MULTI_SPORT' && (
        <div style={{ borderTop: '1px dashed #FDA4AF', paddingTop: '7px' }}>
          <div style={{ fontSize: '11.5px', fontWeight: 'bold', color: '#9F1239' }}>🚩 Boosters</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '6px', marginTop: '6px' }}>
            {BOOSTER_ORDER.map((offer) => {
              const made = p.boosterOffers?.includes(offer);
              const disabled = made || !!boostersLocked;
              const cash = boosterCash(offer);
              return (
                <button
                  key={offer}
                  onClick={() => setBoosterAsk(offer)}
                  disabled={disabled}
                  style={{
                    ...actionBtn('#FFF1F2', disabled),
                    padding: '5px 4px',
                    lineHeight: 1.2,
                    borderRadius: '8px',
                    ...(!disabled && { color: '#9F1239', border: '1px solid #FECDD3' })
                  }}
                >
                  {BOOSTER_OFFERS[offer].label}
                  <span style={{ display: 'block', fontSize: '12px', fontWeight: 'normal' }}>{boostersLocked ? 'probation' : made ? 'done' : cash > 0 ? `+${formatCP(cash)}` : 'Free'}</span>
                </button>
              );
            })}
          </div>
          {boosterAsk && (
            <div role="alert" style={{ marginTop: '8px', padding: '8px', background: '#fff', border: '1px solid #FDA4AF', borderRadius: '6px', fontSize: '12px', lineHeight: 1.5, color: '#7F1D1D' }}>
              <b>
                {BOOSTER_OFFERS[boosterAsk].label} for {p.name}: a big boost with him{boosterCash(boosterAsk) > 0 ? ` and ${formatCP(boosterCash(boosterAsk))} for you` : ''}, {BOOSTER_OFFERS[boosterAsk].risk} evidence.
              </b>
              <br />
              If it comes out, every player signed this way is ruled ineligible, and you get up to 2 seasons of probation.
              <div style={{ display: 'flex', gap: '6px', marginTop: '8px' }}>
                <button
                  onClick={() => {
                    onBooster(boosterAsk);
                    setBoosterAsk(null);
                  }}
                  style={actionBtn('#DC2626', false)}
                >
                  Make the offer
                </button>
                <button onClick={() => setBoosterAsk(null)} style={actionBtn('#64748B', false)}>
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      </div>
    </div>
  );
};

const actionBtn = (color: string, disabled: boolean): React.CSSProperties => ({
  minHeight: '40px', // comfortable tap target
  padding: '8px 12px',
  background: disabled ? '#E2E8F0' : color,
  color: disabled ? '#475569' : '#fff',
  border: 'none',
  borderRadius: '4px',
  cursor: disabled ? 'default' : 'pointer',
  fontSize: '12px',
  fontWeight: 'bold'
});


const listBtn = (on: boolean): React.CSSProperties => ({
  flex: '0 0 auto',
  minHeight: '32px',
  padding: '4px 9px',
  borderRadius: '8px',
  border: '2px solid #2563EB',
  background: on ? '#2563EB' : '#fff',
  color: on ? '#fff' : '#1D4ED8',
  fontWeight: 800,
  fontSize: '12px',
  whiteSpace: 'nowrap',
  cursor: 'pointer'
});

const removeBtn: React.CSSProperties = {
  minWidth: '40px',
  minHeight: '40px',
  border: '1px solid #CBD5E1',
  borderRadius: '6px',
  background: '#fff',
  color: '#64748B',
  fontWeight: 'bold',
  cursor: 'pointer'
};
