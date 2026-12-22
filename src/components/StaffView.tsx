import React, { useEffect, useState } from 'react';
import { getSeasonPhase } from '../sim/scheduleEngine';
import { useGameStore } from '../store/gameStore';
import {
  COACH_ROLES,
  coachGameDayEdge,
  coachGrade,
  CoachRole,
  HiredCoach,
  staffBonuses,
  staffGameDayEdge,
  staffGrade
} from '../sim/coachingStaff';
import { candidateToHired, renewalOf, trendOf } from '../sim/coachWorldGlue';
import { ageOf } from '../sim/coachWorld';
import { GradeBadge, EffectList } from './CoachBits';
import { badgeStyle, GRADE_COLORS } from './coachUi';
import { CoachProfilePage, FormerStaffPage, GradeChangeBanner, OfferPage } from './CoachPages';
import { formatCP } from '../sim/coachPoints';
import {
  priceOf,
  CONTRACT_YEARS,
  ContractYears,
  FIRST_OFF_SEASON_WEEK,
  firstContractSeason,
  formatCost,
  formatPrice,
  needsSettling,
  seasonCost,
  settleKind,
  STAFF_LOCK_WEEK,
  staffWindowOpen
} from '../sim/staffContracts';
import { formatDucats } from '../data/ducats';
import { useAccount } from '../services/account';
import { spendDucats, useDucats } from '../services/ducats';
import { CardHintLine, MeetingPage, PromotePage, ReportCardPage, VerdictChip } from './StaffManagementPages';
import { lastCard } from '../sim/coachReport';
import { coordinatorSeatFor, eligiblePromotions } from '../sim/staffManagement';
import { DucatBalanceCard, DucatSheetKind, DucatSheets } from './DucatStore';

/**
 * The coaching staff, in the players' terms: each coach's letter grade (S+ down to D), what their effects do, what
 * they cost a season and how long their contract runs. Hiring and releasing are open in the off-season and
 * pre-season only; in the off-season every coach needs next season paid (renew, pay or let go). The numbers behind
 * the grades show only in development builds. Coaches graded B and up are paid in ducats, from the player's account.
 */
export const StaffView: React.FC = () => {
  const { coachingStaff, currentWeek, currentYear, coachPoints, hireCoach, releaseCoach, candidatesForRole, coachOffers, coachWorld, staffPage, openStaffPage, currentMeeting } = useGameStore();
  const [openRole, setOpenRole] = useState<CoachRole | null>(null);
  // Which page: the staff list, the former staff, a coach's profile or an offer (full pages, never pop-ups)
  const [page, setPage] = useState<{ kind: 'LIST' | 'FORMER' | 'PROMOTE' | 'MEETING' } | { kind: 'CARD'; role: CoachRole | null } | { kind: 'PROFILE' | 'OFFER'; id: string; from: 'LIST' | 'FORMER' }>({ kind: 'LIST' });
  // A Hub card asked for a page: open it once
  useEffect(() => {
    if (!staffPage) return;
    setPage(staffPage === 'CARDS' ? { kind: 'CARD', role: null } : { kind: staffPage });
    openStaffPage(null);
  }, [staffPage, openStaffPage]);
  const [picked, setPicked] = useState<{ name: string; years: ContractYears } | null>(null);
  const [sheet, setSheet] = useState<DucatSheetKind>(null);
  const [paying, setPaying] = useState(false);
  const [hireError, setHireError] = useState<string | null>(null);
  const facts = (c: HiredCoach) => {
    const rec = c.coachId ? coachWorld?.coaches[c.coachId] : undefined;
    if (!rec) return '';
    const w = rec.worked?.[rec.worked.length - 1];
    const trend = trendOf(c, coachWorld);
    return [`Age ${ageOf(rec, currentYear)}`, w ? `year ${Math.max(1, currentYear - w.from + 1)} here` : '', rec.hometown ? `from ${rec.hometown}` : '', trend ? `${trend === 'Rising' ? '▲' : '▼'} ${trend}` : ''].filter(Boolean).join(' · ');
  };
  const bonus = staffBonuses(coachingStaff);
  const grade = staffGrade(coachingStaff);
  const open = staffWindowOpen(currentWeek);
  const due = coachingStaff.filter((c) => needsSettling(c, currentWeek, currentYear));

  const browse = (role: CoachRole) => {
    if (openRole === role) return setOpenRole(null);
    setPicked(null);
    setHireError(null);
    setOpenRole(role);
  };
  const hire = async (coach: HiredCoach, years: ContractYears) => {
    const ducats = priceOf(coach).currency === 'DUCATS';
    if (ducats) {
      // The first season comes off the account's ducats before the coach joins
      setPaying(true);
      setHireError(null);
      const problem = await spendDucats([coachGrade(coach.rating)], 'coach_hire');
      setPaying(false);
      if (problem) return setHireError(problem);
    }
    if (hireCoach(coach, years, ducats)) return;
    setOpenRole(null);
    setPicked(null);
  };

  // What the staff brings, in words
  const benefits = [
    staffGameDayEdge(coachingStaff) > 0 && 'Sharper on game day',
    bonus.weeklyCoachPoints > 0 && 'More Coach Points every week',
    (Object.values(bonus.developmentByPosition).some((v) => (v ?? 0) > 0) || bonus.allPlayersDevelopment > 0 || bonus.freshmanDevelopment > 0) && 'Faster player development',
    bonus.injuryReduction > 0 && 'Fewer injuries',
    bonus.boosterDrift > 0 && 'Happier boosters',
    bonus.complianceDrift > 0 && 'A cleaner program',
    bonus.feederInterest > 0 && 'Stronger recruiting contacts'
  ].filter((b): b is string => !!b);

  const toList = () => setPage({ kind: 'LIST' });
  if (page.kind === 'PROMOTE') return <PromotePage onBack={toList} />;
  if (page.kind === 'MEETING') return <MeetingPage onBack={toList} onPromote={() => setPage({ kind: 'PROMOTE' })} />;
  if (page.kind === 'CARD') return <ReportCardPage role={page.role} onBack={() => (page.role ? setPage({ kind: 'CARD', role: null }) : toList())} onOpen={(role) => setPage({ kind: 'CARD', role })} />;
  if (page.kind === 'PROFILE') return <CoachProfilePage coachId={page.id} onBack={() => setPage({ kind: page.from })} backLabel={page.from === 'FORMER' ? 'Former staff' : 'Staff'} />;
  if (page.kind === 'OFFER') return <OfferPage offerId={page.id} onBack={() => setPage({ kind: 'LIST' })} />;
  const openOffers = coachOffers.filter((o) => !o.answer);
  const chip = (kind: 'LIST' | 'FORMER', label: string) => (
    <button key={kind} aria-pressed={page.kind === kind} onClick={() => setPage({ kind })} className="ui-btn" style={{ flex: 1, fontWeight: 800, ...(page.kind === kind ? { background: '#EEF2FF', borderColor: '#4F46E5', color: '#3730A3' } : {}) }}>
      {label}
    </button>
  );
  const tabs = <div style={{ display: 'flex', gap: '6px', marginBottom: '10px' }}>{chip('LIST', 'Current')}{chip('FORMER', 'Former staff')}</div>;
  if (page.kind === 'FORMER')
    return (
      <div className="ui-screen" style={{ maxWidth: '900px' }}>
        {tabs}
        <FormerStaffPage onOpen={(id) => setPage({ kind: 'PROFILE', id, from: 'FORMER' })} />
      </div>
    );
  return (
    <div className="ui-screen" style={{ maxWidth: '900px' }}>
      <DucatSheets sheet={sheet} onChange={setSheet} />
      {tabs}
      <GradeChangeBanner staff={coachingStaff.filter((c) => needsSettling(c, currentWeek, currentYear))} />
      {openOffers.length > 0 && (
        <section aria-label="Offers" style={{ background: '#EEF2FF', border: '1px solid #C7D2FE', borderLeft: '6px solid #4F46E5', borderRadius: '10px', padding: '12px', marginBottom: '12px' }}>
          <div style={{ fontWeight: 900 }}>{openOffers.length === 1 ? 'A coach has an offer' : `${openOffers.length} coaches have offers`}</div>
          {openOffers.map((o) => {
            const c = coachingStaff.find((x) => x.coachId === o.coachId);
            return c ? (
              <button key={o.id} className="ui-btn ui-btn-block" style={{ marginTop: '6px' }} onClick={() => setPage({ kind: 'OFFER', id: o.id, from: 'LIST' })}>
                {c.name} · {o.underContract ? 'asks to go' : 'has an offer'} · Answer
              </button>
            ) : null;
          })}
        </section>
      )}
      {/* The staff at a glance */}
      <div style={{ background: '#fff', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '12px 14px', marginBottom: '12px', display: 'flex', gap: '12px', alignItems: 'center' }}>
        {grade ? <GradeBadge grade={grade} large /> : <span style={badgeStyle('#CBD5E1', true)}>–</span>}
        <div style={{ minWidth: 0, fontSize: '13px' }}>
          <div style={{ fontWeight: 'bold' }}>
            Staff grade · {coachingStaff.length} of {COACH_ROLES.length} roles filled
          </div>
          <div style={{ color: '#475569', marginTop: '2px' }}>{benefits.length > 0 ? benefits.join(' · ') : 'Hire assistants to give the program an edge.'}</div>
        </div>
      </div>
      <DucatBalanceCard onOpen={setSheet} />
      <StaffWindowBanner week={currentWeek} />
      {due.length > 0 && <SettlePanel due={due} onOpen={setSheet} />}
      {import.meta.env.DEV && <DebugPanel staff={coachingStaff} />}

      {(currentMeeting() || coachingStaff.some((c) => (c.reportCards ?? []).length > 0)) && (
        <div style={{ display: 'flex', gap: '6px', marginBottom: '12px' }}>
          {currentMeeting() && (
            <button className="ui-btn" style={{ flex: 1, fontWeight: 800 }} onClick={() => setPage({ kind: 'MEETING' })}>
              💬 Staff meeting
            </button>
          )}
          {coachingStaff.some((c) => (c.reportCards ?? []).length > 0) && (
            <button className="ui-btn" style={{ flex: 1, fontWeight: 800 }} onClick={() => setPage({ kind: 'CARD', role: null })}>
              📋 Report cards
            </button>
          )}
        </div>
      )}
      {/* Every role, in three groups */}
      {SECTIONS.map((section) => (
      <div key={section.title}>
      <h3 style={{ fontSize: '14px', margin: '4px 0 8px', color: '#334155' }}>{section.title}</h3>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '10px', marginBottom: '14px' }}>
        {COACH_ROLES.filter((r) => section.roles.includes(r.role)).map((info) => {
          const coach = coachingStaff.find((c) => c.role === info.role);
          const browsing = open && openRole === info.role;
          return (
            <div key={info.role} style={{ background: '#F9FAFB', border: '1px solid #E5E7EB', borderRadius: '8px', padding: '12px', fontSize: '13px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'nowrap' }}>
                <strong style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{info.title}</strong>
                {coach ? <GradeBadge grade={coachGrade(coach.rating)} /> : <span style={{ color: '#64748B', fontSize: '12px' }}>Vacant</span>}
              </div>
              {coach && (
                <>
                  <button
                    onClick={() => coach.coachId && setPage({ kind: 'PROFILE', id: coach.coachId, from: 'LIST' })}
                    style={{ background: 'none', border: 'none', padding: 0, margin: '2px 0 2px', color: '#1D4ED8', fontWeight: 700, cursor: 'pointer', textAlign: 'left' }}
                  >
                    {coach.name}
                  </button>
                  <div style={{ color: '#475569', fontSize: '12px' }}>{facts(coach)}</div>
                  {lastCard(coach.reportCards, coach.role) && (
                    <button onClick={() => setPage({ kind: 'CARD', role: coach.role })} style={{ background: 'none', border: 'none', padding: '4px 0', cursor: 'pointer', display: 'flex', gap: '6px', alignItems: 'center' }}>
                      <VerdictChip verdict={lastCard(coach.reportCards, coach.role)!.verdict} />
                      <span style={{ color: '#1D4ED8', fontSize: '12px', fontWeight: 700 }}>Last season ›</span>
                    </button>
                  )}
                  <div style={{ color: '#64748B', fontSize: '12px', marginBottom: '6px' }}>
                    {formatPrice(priceOf(coach))} a season{coach.contractEndSeason !== undefined ? ` · signed through ${coach.contractEndSeason}` : ''}
                  </div>
                  <EffectList coach={coach} />
                </>
              )}
              {open ? (
                <div style={{ display: 'flex', gap: '6px', marginTop: '8px', flexWrap: 'wrap' }}>
                  <button className="ui-btn" style={{ flex: '1 1 120px' }} aria-expanded={browsing} onClick={() => browse(info.role)}>
                    {browsing ? 'Close' : coach ? 'Find a replacement' : 'Find candidates'}
                  </button>
                  {!coach && ['OFFENSIVE_COORDINATOR', 'DEFENSIVE_COORDINATOR'].includes(info.role) && eligiblePromotions(coachingStaff, currentYear, currentWeek).some((o) => o.to === info.role) && (
                    <button className="ui-btn" style={{ flex: '0 0 auto', fontWeight: 800 }} onClick={() => setPage({ kind: 'PROMOTE' })}>
                      Promote
                    </button>
                  )}
                  {coach && coordinatorSeatFor(coach.role) && eligiblePromotions(coachingStaff, currentYear, currentWeek).some((o) => o.from === coach.role) && (
                    <button className="ui-btn" style={{ flex: '0 0 auto' }} onClick={() => setPage({ kind: 'PROMOTE' })}>
                      Promote
                    </button>
                  )}
                  {coach && (
                    <button className="ui-btn" style={{ flex: '0 0 auto' }} onClick={() => releaseCoach(info.role)}>
                      Release
                    </button>
                  )}
                </div>
              ) : (
                <div style={{ marginTop: '8px', fontSize: '12px', color: '#64748B' }}>🔒 Locked until the off-season</div>
              )}
              {browsing && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '10px' }}>
                  {candidatesForRole(info.role).map((cand) => candidateToHired(cand, info.role)).map((c) => (
                    <CandidateCard
                      key={c.coachId}
                      coach={c}
                      selected={picked?.name === c.name}
                      years={picked?.name === c.name ? picked.years : 1}
                      coachPoints={coachPoints}
                      startSeason={firstContractSeason(currentWeek, currentYear)}
                      paying={paying}
                      error={picked?.name === c.name ? hireError : null}
                      onSelect={() => {
                        if (picked?.name !== c.name) setHireError(null);
                        setPicked({ name: c.name, years: picked?.name === c.name ? picked.years : 1 });
                      }}
                      onYears={(years) => setPicked({ name: c.name, years })}
                      onHire={(years) => hire(c, years)}
                      onOpen={setSheet}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
      </div>
      ))}
    </div>
  );
};

const SECTIONS: { title: string; roles: CoachRole[] }[] = [
  { title: 'Coordinators', roles: ['OFFENSIVE_COORDINATOR', 'DEFENSIVE_COORDINATOR', 'SPECIAL_TEAMS'] },
  { title: 'Position coaches', roles: ['QUARTERBACKS', 'RUNNING_BACKS', 'WIDE_RECEIVERS', 'TIGHT_ENDS', 'OFFENSIVE_LINE', 'DEFENSIVE_LINE', 'LINEBACKERS', 'CORNERBACKS', 'SAFETIES'] },
  { title: 'Support', roles: ['STRENGTH_CONDITIONING', 'FOOTBALL_OPERATIONS', 'JV_HEAD_COACH', 'JV_OFFENSIVE_COORDINATOR', 'JV_DEFENSIVE_COORDINATOR'] }
];

/** One candidate: grade, price a season, effects; tap to pick a contract length and hire. */
const CandidateCard: React.FC<{
  coach: HiredCoach;
  selected: boolean;
  years: ContractYears;
  coachPoints: number;
  startSeason: number;
  paying: boolean;
  error: string | null;
  onSelect: () => void;
  onYears: (years: ContractYears) => void;
  onHire: (years: ContractYears) => void;
  onOpen: (sheet: DucatSheetKind) => void;
}> = ({ coach, selected, years, coachPoints, startSeason, paying, error, onSelect, onYears, onHire, onOpen }) => {
  const price = priceOf(coach);
  const g = coachGrade(coach.rating);
  const ducats = price.currency === 'DUCATS';
  const { user } = useAccount();
  const { balance } = useDucats();
  const surname = coach.name.split(' ')[1] ?? coach.name;
  const stop = (fn: () => void) => (e: React.MouseEvent) => {
    e.stopPropagation();
    fn();
  };
  // What the hire button does: pay in Coach Points or ducats, or what's missing first
  const action = (() => {
    if (!ducats)
      return coachPoints < price.amount ? (
        <button className="ui-btn ui-btn-block" disabled style={{ marginTop: '8px' }}>
          Needs {formatCP(price.amount - coachPoints)} more
        </button>
      ) : (
        <button className="ui-btn ui-btn-block" style={{ marginTop: '8px', background: '#4F46E5', borderColor: '#4F46E5', color: '#fff' }} onClick={stop(() => onHire(years))}>
          Hire {surname} · pay {formatPrice(price)} now
        </button>
      );
    if (!user)
      return (
        <button className="ui-btn ui-btn-block" style={{ marginTop: '8px', background: '#2563EB', borderColor: '#2563EB', color: '#fff' }} onClick={stop(() => onOpen('SIGN_IN'))}>
          Sign in to hire
        </button>
      );
    if (balance === null)
      return (
        <button className="ui-btn ui-btn-block" disabled style={{ marginTop: '8px' }}>
          Checking your ducats…
        </button>
      );
    if (balance < price.amount)
      return (
        <>
          <div style={{ background: '#FFFBEB', border: '1px solid #FCD34D', borderRadius: '10px', padding: '8px 10px', marginTop: '8px', fontSize: '13px' }}>
            You have {formatDucats(balance)}: <strong>{formatDucats(price.amount - balance)} short</strong> for the first season.
          </div>
          <button className="ui-btn ui-btn-block" style={{ marginTop: '8px', background: '#F59E0B', borderColor: '#F59E0B', color: '#451A03', fontWeight: 800 }} onClick={stop(() => onOpen('STORE'))}>
            Get ducats
          </button>
        </>
      );
    return (
      <>
        <button className="ui-btn ui-btn-block" disabled={paying} style={{ marginTop: '8px', background: '#4F46E5', borderColor: '#4F46E5', color: '#fff' }} onClick={stop(() => onHire(years))}>
          {paying ? 'Paying…' : `Hire ${surname} · pay ${formatPrice(price)} now`}
        </button>
        <div style={{ textAlign: 'center', fontSize: '12px', color: '#64748B', marginTop: '4px' }}>Leaves you {formatDucats(balance - price.amount)}</div>
      </>
    );
  })();
  return (
    <div
      onClick={onSelect}
      style={{ background: '#fff', border: selected ? '2px solid #4F46E5' : `1px solid ${GRADE_COLORS[g]}`, borderRadius: '8px', padding: '10px', cursor: 'pointer' }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
        <span style={{ fontWeight: 'bold', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{coach.name}</span>
        <GradeBadge grade={g} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', margin: '2px 0 6px' }}>
        <span style={{ color: '#64748B' }}>A season</span>
        <strong style={{ color: ducats ? '#B45309' : '#1D4ED8' }}>{formatPrice(price)}</strong>
      </div>
      <EffectList coach={coach} />
      {selected && (
        <>
          <div role="group" aria-label="Contract length" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', marginTop: '8px' }}>
            {CONTRACT_YEARS.map((n) => (
              <button
                key={n}
                aria-pressed={years === n}
                onClick={stop(() => onYears(n))}
                style={{
                  minHeight: '40px',
                  borderRadius: '10px',
                  fontWeight: 800,
                  fontSize: '12.5px',
                  cursor: 'pointer',
                  border: `2px solid ${years === n ? '#4F46E5' : '#CBD5E1'}`,
                  background: years === n ? '#EEF2FF' : '#fff',
                  color: years === n ? '#3730A3' : '#0F172A'
                }}
              >
                {n} {n === 1 ? 'season' : 'seasons'}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', marginTop: '6px' }}>
            <span style={{ color: '#64748B' }}>
              {startSeason}
              {years > 1 ? `–${startSeason + years - 1}` : ''} · {formatPrice({ ...price, amount: price.amount * years })} in all, a season at a time
            </span>
          </div>
          {action}
          {error && <p style={{ color: '#B91C1C', fontSize: '12.5px', margin: '6px 0 0' }}>{error}</p>}
        </>
      )}
    </div>
  );
};

/** When the staff can change: open in the off-season and pre-season, locked from the season opener. */
const StaffWindowBanner: React.FC<{ week: number }> = ({ week }) => {
  const open = staffWindowOpen(week);
  const offSeason = getSeasonPhase(week) === 'OFF_SEASON';
  const weeksLeft = STAFF_LOCK_WEEK - week;
  return (
    <div
      style={{
        borderRadius: '10px',
        padding: '10px 12px',
        marginBottom: '12px',
        fontSize: '13px',
        ...(open ? { background: '#F0FDF4', border: '1px solid #86EFAC', borderLeft: '6px solid #16A34A' } : { background: '#F1F5F9', border: '1px dashed #94A3B8' })
      }}
    >
      <strong>{open ? '🧑‍🏫 Staff hiring is open' : '🔒 The staff is locked for the season'}</strong>
      <div style={{ color: '#475569', marginTop: '2px' }}>
        {open
          ? offSeason
            ? `Hire and release through the off-season and pre-season. The staff locks at the season opener (Week ${STAFF_LOCK_WEEK}).`
            : `The staff locks at the season opener (Week ${STAFF_LOCK_WEEK}): ${weeksLeft} ${weeksLeft === 1 ? 'week' : 'weeks'} left.`
          : `No hires or releases until the off-season (Week ${FIRST_OFF_SEASON_WEEK}), when next season's contracts come up.`}
      </div>
    </div>
  );
};

/** The off-season: coaches whose next season isn't paid yet. Renew or pay to keep them; the rest leave when the off-season ends. */
const SettlePanel: React.FC<{ due: HiredCoach[]; onOpen: (sheet: DucatSheetKind) => void }> = ({ due, onOpen }) => {
  const { currentYear, coachPoints, settleStaff, coachWorld } = useGameStore();
  const { user } = useAccount();
  const { balance } = useDucats();
  const [letGo, setLetGo] = useState<Set<string>>(new Set());
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const keep = due.filter((c) => !letGo.has(c.role)).map((c) => (settleKind(c, currentYear) === 'RENEWAL' ? renewalOf(c, coachWorld) : c));
  const cost = seasonCost(keep);
  const short = cost.cp - coachPoints;
  const ducatsShort = cost.ducats > 0 && balance !== null ? cost.ducats - balance : 0;
  const confirm = async () => {
    setError(null);
    if (cost.ducats > 0) {
      setPaying(true);
      const problem = await spendDucats(keep.filter((c) => priceOf(c).currency === 'DUCATS').map((c) => coachGrade(c.rating)), 'staff_renewal');
      setPaying(false);
      if (problem) return setError(problem);
    }
    settleStaff(
      keep.map((c) => c.role),
      [...letGo] as CoachRole[],
      cost.ducats > 0
    );
  };
  const toggle = (role: string, go: boolean) => setLetGo((s) => {
    const next = new Set(s);
    if (go) next.add(role);
    else next.delete(role);
    return next;
  });
  return (
    <section aria-label="Contracts due" style={{ background: '#FFFBEB', border: '1px solid #FCD34D', borderLeft: '6px solid #F59E0B', borderRadius: '10px', padding: '12px', marginBottom: '12px' }}>
      <div style={{ fontWeight: 900, fontSize: '15px' }}>⏳ Next season: {due.length} {due.length === 1 ? 'coach needs' : 'coaches need'} signing</div>
      <div style={{ fontSize: '12.5px', color: '#475569', margin: '2px 0 8px' }}>
        Renew or pay to keep them, or let them go. Anyone not signed when the off-season ends (after Week {FIRST_OFF_SEASON_WEEK + 3}) leaves.
      </div>
      {due.map((c) => {
        const renewal = settleKind(c, currentYear) === 'RENEWAL';
        const next = renewal ? renewalOf(c, coachWorld) : c;
        const price = priceOf(next);
        const trend = renewal ? trendOf(c, coachWorld) : null;
        const going = letGo.has(c.role);
        return (
          <div key={c.role} style={{ background: '#fff', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '8px 10px', marginBottom: '6px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
              <div style={{ minWidth: 0 }}>
                <strong>{c.name}</strong> <GradeBadge grade={coachGrade(next.rating)} />{trend && <span style={{ marginLeft: '6px', fontSize: '12px', fontWeight: 800, color: trend === 'Rising' ? '#16A34A' : '#B45309' }}>{trend === 'Rising' ? '▲' : '▼'} {trend}</span>}
                <div style={{ fontSize: '12px', color: '#64748B' }}>
                  {COACH_ROLES.find((r) => r.role === c.role)?.title} · {renewal ? 'contract is up' : `signed through ${c.contractEndSeason}`}
                </div>
                <CardHintLine coach={c} />
              </div>
              <strong style={{ color: price.currency === 'DUCATS' ? '#B45309' : '#1D4ED8', whiteSpace: 'nowrap' }}>
                {formatPrice(price)}
              </strong>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', marginTop: '6px' }}>
              {[false, true].map((go) => (
                <button
                  key={String(go)}
                  aria-pressed={going === go}
                  onClick={() => toggle(c.role, go)}
                  style={{
                    minHeight: '38px',
                    borderRadius: '8px',
                    fontWeight: 800,
                    fontSize: '12.5px',
                    cursor: 'pointer',
                    border: `2px solid ${going === go ? (go ? '#DC2626' : '#16A34A') : '#CBD5E1'}`,
                    background: going === go ? (go ? '#FEF2F2' : '#F0FDF4') : '#fff',
                    color: '#0F172A'
                  }}
                >
                  {go ? 'Let go' : renewal ? 'Renew 1 season' : 'Pay next season'}
                </button>
              ))}
            </div>
          </div>
        );
      })}
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginTop: '6px' }}>
        <span>Total</span>
        <strong>{formatCost(cost)}</strong>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
        <span>You have</span>
        <strong>
          {formatCP(coachPoints)}
          {cost.ducats > 0 && ` · ${user && balance !== null ? formatDucats(balance) : '₾ –'}`}
        </strong>
      </div>
      {short > 0 ? (
        <p style={{ color: '#B91C1C', fontSize: '12.5px', margin: '6px 0 0' }}>
          {formatCP(short)} short. You earn Coach Points every week: sign them before the off-season ends, or let some go.
        </p>
      ) : cost.ducats > 0 && !user ? (
        <button className="ui-btn ui-btn-block" style={{ marginTop: '8px', background: '#2563EB', borderColor: '#2563EB', color: '#fff' }} onClick={() => onOpen('SIGN_IN')}>
          Sign in to pay in ducats
        </button>
      ) : ducatsShort > 0 ? (
        <>
          <p style={{ color: '#B45309', fontSize: '12.5px', margin: '6px 0 0' }}>{formatDucats(ducatsShort)} short. Get ducats, or let some coaches go.</p>
          <button className="ui-btn ui-btn-block" style={{ marginTop: '8px', background: '#F59E0B', borderColor: '#F59E0B', color: '#451A03', fontWeight: 800 }} onClick={() => onOpen('STORE')}>
            Get ducats
          </button>
        </>
      ) : (
        <button
          className="ui-btn ui-btn-block"
          disabled={paying || (cost.ducats > 0 && balance === null)}
          style={{ marginTop: '8px', background: '#16A34A', borderColor: '#16A34A', color: '#fff' }}
          onClick={confirm}
        >
          {paying ? 'Paying…' : keep.length === 0 ? 'Let them go' : cost.cp + cost.ducats === 0 ? 'Confirm' : `Confirm · pay ${formatCost(cost)}`}
        </button>
      )}
      {error && <p style={{ color: '#B91C1C', fontSize: '12.5px', margin: '6px 0 0' }}>{error}</p>}
    </section>
  );
};

/** Development builds only: the numbers behind the grades (game-day edge out of the +2.0 cap, every bonus). */
const DebugPanel: React.FC<{ staff: HiredCoach[] }> = ({ staff }) => {
  const edge = staffGameDayEdge(staff);
  const bonus = staffBonuses(staff);
  return (
    <details style={{ background: '#FEFCE8', border: '1px dashed #CA8A04', borderRadius: '8px', padding: '8px 12px', marginBottom: '12px', fontSize: '12px' }}>
      <summary style={{ cursor: 'pointer', fontWeight: 'bold' }}>Debug: staff numbers</summary>
      <div>
        Game-day edge +{edge.toFixed(2)} of +2.00 · CP +{bonus.weeklyCoachPoints}/week ×{bonus.coachPointMultiplier.toFixed(2)} · injuries −{Math.round(bonus.injuryReduction * 100)}% ·
        boosters +{bonus.boosterDrift.toFixed(2)}/wk · compliance +{bonus.complianceDrift.toFixed(2)}/wk · contacts +{Math.round(bonus.feederInterest * 100)}%
      </div>
      <div style={{ marginTop: '4px' }}>{staff.map((c) => `${c.role.toLowerCase().replace(/_/g, ' ')} ${c.rating} (+${coachGameDayEdge(c).toFixed(2)})`).join(' · ') || 'No coaches hired'}</div>
    </details>
  );
};
