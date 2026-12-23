import React, { useState } from 'react';
import { useGameStore } from '../store/gameStore';
import { COACH_ROLES, coachGrade, HiredCoach } from '../sim/coachingStaff';
import { ageOf, CoachRecord, fullName, yearsCoaching } from '../sim/coachWorld';
import { CoachOffer, bonusOptions } from '../sim/coachOffers';
import { trendOf } from '../sim/coachWorldGlue';
import { formatPrice, priceOf, staffWindowOpen } from '../sim/staffContracts';
import { formatCP } from '../sim/coachPoints';
import { EffectList, GradeBadge } from './CoachBits';
import { CardHintLine } from './StaffManagementPages';

// ---------------------------------------------------------------------------
// Full pages of the coach world (never pop-ups): a coach's profile, an offer to one of your coaches and the former
// staff. Plain facts only: age, years coaching, years here, hometown, contract, career stops. Ambition and loyalty
// stay hidden; only hints show.
// ---------------------------------------------------------------------------

const roleTitle = (c: HiredCoach) => COACH_ROLES.find((r) => r.role === c.role)?.title ?? c.role;
const initials = (name: string) => name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase();
const card: React.CSSProperties = { background: '#fff', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '12px 14px', marginBottom: '10px', fontSize: '13px' };
const back = (onBack: () => void, label: string) => (
  <button className="ui-btn" onClick={onBack} style={{ marginBottom: '10px' }}>
    ‹ {label}
  </button>
);

const Avatar: React.FC<{ name: string; color?: string }> = ({ name, color = '#4F46E5' }) => (
  <span aria-hidden style={{ flex: '0 0 auto', width: '44px', height: '44px', borderRadius: '50%', background: color, color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900 }}>
    {initials(name)}
  </span>
);

/** The hint line for offers: only what the player has seen. */
function hintsFor(c: CoachRecord | undefined, hired: HiredCoach | undefined, offered: boolean, year: number): string[] {
  const out: string[] = [];
  if (!c) return out;
  if (hired?.currency === 'DUCATS') out.push('Paid in ₾: other schools will not approach this coach.');
  else if (offered) out.push('Has been asking about other jobs.');
  if (c.turnedDown !== undefined && c.turnedDown >= year - 1) out.push(`Turned down an offer in ${c.turnedDown}.`);
  return out;
}

export const CoachProfilePage: React.FC<{ coachId: string; onBack: () => void; backLabel?: string }> = ({ coachId, onBack, backLabel = 'Staff' }) => {
  const { coachWorld, coachingStaff, coachOffers, currentYear, currentWeek, releaseCoach } = useGameStore();
  const rec = coachWorld?.coaches[coachId];
  const hired = coachingStaff.find((c) => c.coachId === coachId);
  if (!rec) return <div className="ui-screen">{back(onBack, backLabel)}<p>This coach is no longer in the pool.</p></div>;
  const year = currentYear;
  const w = rec.worked?.[rec.worked.length - 1];
  const here = hired && w ? Math.max(1, year - w.from + 1) : undefined;
  const trend = hired ? trendOf(hired, coachWorld) : null;
  const grade = coachGrade(hired ? hired.rating : rec.rating);
  const offered = coachOffers.some((o) => o.coachId === coachId && !o.answer);
  const hints = hintsFor(rec, hired, offered, year);
  return (
    <div className="ui-screen" style={{ maxWidth: '900px' }}>
      {back(onBack, backLabel)}
      <div style={{ ...card, display: 'flex', gap: '12px', alignItems: 'center' }}>
        <Avatar name={fullName(rec)} />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontWeight: 900, fontSize: '16px' }}>{fullName(rec)}</div>
          <div style={{ color: '#475569' }}>{hired ? roleTitle(hired) : rec.retired ? `Retired ${rec.retired}` : 'Looking for work'}</div>
        </div>
        <GradeBadge grade={grade} large />
      </div>
      <div style={card}>
        <div>Age {ageOf(rec, year)} · {yearsCoaching(rec, year)} years coaching{here ? ` · year ${here} here` : ''}{rec.hometown ? ` · from ${rec.hometown}` : ''}</div>
      </div>
      {hired && (
        <div style={card}>
          <strong>Contract</strong>
          <div>{formatPrice(priceOf(hired))} a season{hired.contractEndSeason !== undefined ? ` · through ${hired.contractEndSeason}` : ''}</div>
          <div style={{ color: '#64748B' }}>
            Grade {grade} locked for the contract.{trend ? ` ${trend === 'Rising' ? '▲' : '▼'} ${trend}.` : ''}
          </div>
        </div>
      )}
      {hints.length > 0 && (
        <div style={card}>
          <strong>Offers</strong>
          {hints.map((h) => (
            <div key={h} style={{ color: '#475569' }}>{h}</div>
          ))}
        </div>
      )}
      {hired && (
        <div style={card}>
          <strong>What this coach brings</strong>
          <div style={{ marginTop: '6px' }}><EffectList coach={hired} /></div>
        </div>
      )}
      <div style={card}>
        <strong>Career</strong>
        {[...rec.history].reverse().map((s, i) => (
          <div key={`${s.teamId}-${s.from}-${i}`} style={{ marginTop: '4px' }}>
            {s.from}{s.to !== undefined ? `–${s.to}` : ' to now'} · {s.job === 'HEAD' ? 'Head coach' : COACH_ROLES.find((r) => r.role === s.job)?.title ?? s.job} · {s.teamName}
            {s.wins + s.losses > 0 && <span style={{ color: '#64748B' }}> · {s.wins}-{s.losses}{s.titles > 0 ? `, ${s.titles} ${s.titles === 1 ? 'title' : 'titles'}` : ''}</span>}
          </div>
        ))}
        {rec.history.length === 0 && <div style={{ color: '#64748B' }}>No stops yet.</div>}
      </div>
      {rec.notes.length > 0 && (
        <div style={card}>
          <strong>Story notes</strong>
          {[...rec.notes].reverse().map((n, i) => (
            <div key={i} style={{ color: '#475569' }}>
              {n.year} · {noteText(n.kind, n.teamName)}
            </div>
          ))}
        </div>
      )}
      {hired && staffWindowOpen(currentWeek) && (
        <button className="ui-btn ui-btn-block" onClick={() => { releaseCoach(hired.role); onBack(); }}>
          Release
        </button>
      )}
    </div>
  );
};

const noteText = (kind: CoachRecord['notes'][number]['kind'], team?: string): string =>
  ({ HIRED: `Hired at ${team}`, PROMOTED: `Named to a new job at ${team}`, LEFT: 'Left the staff', FIRED: 'Let go', RETIRED: 'Retired', TITLE: 'Won a title', GREW: 'Grew a grade', FELL: 'Slipped a grade' })[kind];

const localityText = (o: CoachOffer) =>
  o.locality === 'LOCAL' ? 'a local school' : o.locality === 'OUT_OF_DISTRICT' ? 'a school outside your district' : 'a team from another state';

/** An offer to one of your coaches: a full page. The bonus is paid only if he stays. */
export const OfferPage: React.FC<{ offerId: string; onBack: () => void }> = ({ offerId, onBack }) => {
  const { coachOffers, coachingStaff, coachWorld, coachPoints, answerOffer, currentYear } = useGameStore();
  const offer = coachOffers.find((o) => o.id === offerId);
  const index = coachOffers.findIndex((o) => o.id === offerId);
  const onStaff = coachingStaff.find((c) => c.coachId === offer?.coachId);
  // Kept from the first look: a coach who leaves is off the staff, and his answer still has to show
  const [asked] = useState(onStaff);
  const hired = onStaff ?? (offer?.answer ? asked : undefined);
  const rec = offer ? coachWorld?.coaches[offer.coachId] : undefined;
  const [bonus, setBonus] = useState(0);
  const [error, setError] = useState<string | null>(null);
  if (!offer || !hired || !rec) return <div className="ui-screen">{back(onBack, 'Your staff')}<p>This offer is closed.</p></div>;
  const price = priceOf(hired).amount;
  const options = bonusOptions(price);
  const surname = rec.last;
  const answered = offer.answer;
  const go = (wishWell: boolean) => {
    const why = answerOffer(offer.id, wishWell ? 0 : bonus, wishWell);
    setError(why);
  };
  return (
    <div className="ui-screen" style={{ maxWidth: '900px' }}>
      {back(onBack, 'Your staff')} <span style={{ color: '#64748B', fontSize: '12px' }}>offer {index + 1} of {coachOffers.length}</span>
      <div style={{ ...card, display: 'flex', gap: '12px', alignItems: 'center' }}>
        <Avatar name={fullName(rec)} />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontWeight: 900, fontSize: '16px' }}>{fullName(rec)} {offer.underContract ? 'asks to go' : 'has an offer'}</div>
          <div style={{ color: '#475569' }}>{roleTitle(hired)} · age {ageOf(rec, currentYear)} · {offer.underContract ? `contract through ${hired.contractEndSeason}` : 'contract is up'}</div>
        </div>
        <GradeBadge grade={coachGrade(hired.rating)} />
      </div>
      {priceOf(hired).currency === 'CP' && (
        <div style={{ marginBottom: '8px' }}>
          <CardHintLine coach={hired} />
        </div>
      )}
      <div style={card}>
        {offer.underContract ? `You heard ${localityText(offer)} asked about ${surname}. ${surname} asks to go. What do you do?` : `You heard ${localityText(offer)} made him an offer. What do you do?`}
      </div>
      {answered ? (
        <div style={{ ...card, borderLeft: `6px solid ${answered.stayed ? '#16A34A' : '#64748B'}` }}>
          {answered.stayed ? `${surname} stays.${answered.bonus > 0 ? ` The ${formatCP(answered.bonus)} bonus is paid.` : ''}` : `${surname} leaves on good terms and joins your former staff.`}
        </div>
      ) : (
        <>
          {!offer.underContract && (
            <div style={card}>
              <strong>Retention bonus</strong> <span style={{ color: '#64748B' }}>paid only if he stays</span>
              <div role="group" aria-label="Retention bonus" style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '6px', marginTop: '8px' }}>
                {options.map((b) => (
                  <button key={b} aria-pressed={bonus === b} disabled={b > coachPoints} onClick={() => setBonus(b)} style={{ minHeight: '40px', borderRadius: '10px', fontWeight: 800, border: `2px solid ${bonus === b ? '#4F46E5' : '#CBD5E1'}`, background: bonus === b ? '#EEF2FF' : '#fff', cursor: 'pointer' }}>
                    {formatCP(b)}
                  </button>
                ))}
              </div>
              <div style={{ color: '#64748B', marginTop: '6px' }}>A bigger bonus helps him decide to stay. Even {formatCP(0)} can work, but it is not a promise. The most you can offer is one season of his pay ({formatCP(price)} for {surname}).</div>
            </div>
          )}
          <button className="ui-btn ui-btn-block" style={{ background: '#4F46E5', borderColor: '#4F46E5', color: '#fff', marginBottom: '6px' }} onClick={() => go(false)}>
            {offer.underContract ? 'Hold to the contract' : `Ask ${surname} to stay`}
          </button>
          <div style={{ color: '#64748B', fontSize: '12px', marginBottom: '10px' }}>
            {offer.underContract ? `${surname} stays. Always works. Free.` : `You see the answer at once. ${bonus > 0 ? `${formatCP(bonus)} is paid only if he stays.` : ''}`}
          </div>
          <button className="ui-btn ui-btn-block" onClick={() => go(true)}>
            {offer.underContract ? 'Give a blessing' : `Wish ${surname} well`}
          </button>
          <div style={{ color: '#64748B', fontSize: '12px', marginTop: '4px' }}>He leaves and joins your former staff. +{formatCP(50)} from alumni donors, a replacement is suggested.</div>
          {error && <p style={{ color: '#B91C1C', fontSize: '12.5px' }}>{error}</p>}
        </>
      )}
    </div>
  );
};

/** Everyone who worked on your staff. */
export const FormerStaffPage: React.FC<{ onOpen: (coachId: string) => void }> = ({ onOpen }) => {
  const { coachWorld, coachingStaff, currentYear, userTeamId, leagueTeams } = useGameStore();
  const school = leagueTeams.find((t) => t.id === userTeamId)?.name ?? 'your school';
  const current = new Set(coachingStaff.map((c) => c.coachId));
  const former = (coachWorld?.formerStaff ?? []).map((id) => coachWorld!.coaches[id]).filter((c): c is CoachRecord => !!c && !current.has(c.id));
  const heads = former.filter((c) => c.job.job === 'HEAD');
  const elsewhere = former.filter((c) => c.job.job && c.job.job !== 'HEAD');
  const looking = former.filter((c) => !c.job.job && c.retired === undefined);
  const retired = former.filter((c) => c.retired !== undefined);
  const titles = former.reduce((s, c) => s + c.history.reduce((t, h) => t + h.titles, 0), 0);
  const section = (title: string, list: CoachRecord[], line: (c: CoachRecord) => string) =>
    list.length > 0 && (
      <div style={card}>
        <strong>{title}</strong> <span style={{ color: '#64748B' }}>{list.length}</span>
        {list.map((c) => (
          <button key={c.id} onClick={() => onOpen(c.id)} style={{ display: 'flex', gap: '10px', alignItems: 'center', width: '100%', textAlign: 'left', background: 'none', border: 'none', borderTop: '1px solid #F1F5F9', padding: '8px 0', cursor: 'pointer' }}>
            <Avatar name={fullName(c)} color="#64748B" />
            <span style={{ minWidth: 0, flex: 1 }}>
              <strong>{fullName(c)}</strong>
              <div style={{ color: '#64748B', fontSize: '12px' }}>{line(c)}</div>
            </span>
            <GradeBadge grade={coachGrade(c.rating)} />
          </button>
        ))}
      </div>
    );
  const withYou = (c: CoachRecord) => {
    const w = c.worked?.[c.worked.length - 1];
    return w ? `With you: ${COACH_ROLES.find((r) => r.role === w.role)?.title ?? ''} ${w.from === w.to ? w.from : `${w.from}-${w.to}`}` : '';
  };
  return (
    <div style={{ maxWidth: '900px' }}>
      <div style={card}>
        <strong>Former staff</strong>
        <div style={{ color: '#64748B' }}>Everyone who worked on your staff at {school}.</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', marginTop: '8px', textAlign: 'center' }}>
          {[[former.length, 'Coaches'], [heads.length, 'Head coaches'], [titles, 'Titles']].map(([n, l]) => (
            <div key={String(l)} style={{ background: '#F8FAFC', borderRadius: '8px', padding: '6px' }}>
              <div style={{ fontWeight: 900, fontSize: '18px' }}>{n}</div>
              <div style={{ color: '#64748B', fontSize: '11px' }}>{l}</div>
            </div>
          ))}
        </div>
      </div>
      {former.length === 0 && <div style={card}>Nobody has left your staff yet. Coaches who leave on good terms, or are released, appear here.</div>}
      {section('Head coaches', heads, (c) => `${c.history[c.history.length - 1]?.teamName ?? ''} · head coach since ${c.job.since} · ${withYou(c)}`)}
      {section('Coaching elsewhere', elsewhere, (c) => `${COACH_ROLES.find((r) => r.role === c.job.job)?.title ?? ''} at ${c.history[c.history.length - 1]?.teamName ?? ''} · ${withYou(c)}`)}
      {section('Looking for work', looking, (c) => `${ageOf(c, currentYear)} · ${withYou(c)} · can be hired back`)}
      {section('Retired', retired, (c) => `Retired ${c.retired} · ${withYou(c)}`)}
    </div>
  );
};

/** The grade-change notice on the staff screen: a coach grew or fell and stays in his currency. */
export const GradeChangeBanner: React.FC<{ staff: HiredCoach[] }> = ({ staff }) => {
  const { coachWorld } = useGameStore();
  const changed = staff.map((c) => ({ c, t: trendOf(c, coachWorld) })).filter((x) => x.t);
  if (changed.length === 0) return null;
  return (
    <div style={{ ...card, background: '#FFFBEB', borderColor: '#FCD34D' }}>
      <strong>{changed.length} {changed.length === 1 ? 'coach' : 'coaches'} changed grade.</strong>
      {changed.map(({ c, t }) => (
        <div key={c.role} style={{ color: '#475569' }}>
          {c.name} is {t === 'Rising' ? 'rising' : 'slipping'}: renews at a new price. Nothing is charged until you renew.
          <CardHintLine coach={c} />
        </div>
      ))}
    </div>
  );
};
