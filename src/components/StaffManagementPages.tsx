import React, { useState } from 'react';
import { useGameStore } from '../store/gameStore';
import { coachGrade, CoachRole, effectSlots, HiredCoach } from '../sim/coachingStaff';
import { cardHint, factLabels, isCoordinatorCard, lastCard, Signal, VERDICT_WORD, Verdict } from '../sim/coachReport';
import { coordinatorEffects, effectsGivenUp, eligiblePromotions, promotionProblem, roleTitle } from '../sim/staffManagement';
import { MeetingOutcome } from '../sim/staffMeeting';
import { formatPrice, priceOf } from '../sim/staffContracts';
import { trendOf } from '../sim/coachWorldGlue';
import { GradeBadge } from './CoachBits';

// ---------------------------------------------------------------------------
// Assistant management pages (Phase 6): the promote page, the season report cards and the staff meeting. Full pages,
// never pop-ups. The promote page and the cards show no internal math: no staff edge, loyalty or story effects.
// ---------------------------------------------------------------------------

const card: React.CSSProperties = { background: '#fff', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '12px 14px', marginBottom: '10px', fontSize: '13px' };
const Back: React.FC<{ onBack: () => void; label: string }> = ({ onBack, label }) => (
  <button className="ui-btn" onClick={onBack} style={{ marginBottom: '10px' }}>
    ‹ {label}
  </button>
);

const VERDICT_STYLE: Record<Verdict, { bg: string; fg: string; edge: string }> = {
  ABOVE: { bg: '#F0FDF4', fg: '#166534', edge: '#16A34A' },
  EVEN: { bg: '#F1F5F9', fg: '#334155', edge: '#94A3B8' },
  BELOW: { bg: '#FFFBEB', fg: '#92400E', edge: '#F59E0B' }
};

export const VerdictChip: React.FC<{ verdict: Verdict }> = ({ verdict }) => (
  <span style={{ background: VERDICT_STYLE[verdict].bg, color: VERDICT_STYLE[verdict].fg, border: `1px solid ${VERDICT_STYLE[verdict].edge}`, borderRadius: '999px', padding: '1px 8px', fontSize: '11.5px', fontWeight: 800, whiteSpace: 'nowrap' }}>
    {VERDICT_WORD[verdict]}
  </span>
);

/** The last report card as a one-line hint (information only). Renders nothing before the coach has a card. */
export const CardHintLine: React.FC<{ coach: { role: HiredCoach['role']; reportCards?: HiredCoach['reportCards'] } }> = ({ coach }) => {
  const hint = cardHint(coach.reportCards, coach.role);
  if (!hint) return null;
  return (
    <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap', marginTop: '3px', fontSize: '12px', color: '#475569' }}>
      <VerdictChip verdict={hint.verdict} />
      <span>{hint.text} Information only.</span>
    </div>
  );
};

// ---- promote ----------------------------------------------------------------------------------------------------------

export const PromotePage: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { coachingStaff, currentYear, currentWeek, promoteStaffCoach } = useGameStore();
  const options = eligiblePromotions(coachingStaff, currentYear, currentWeek);
  const [from, setFrom] = useState<CoachRole | null>(options[0]?.from ?? null);
  const [picked, setPicked] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  if (done)
    return (
      <div className="ui-screen" style={{ maxWidth: '900px' }}>
        <div style={{ ...card, borderLeft: '6px solid #16A34A', background: '#F0FDF4' }}>
          <strong style={{ fontSize: '15px' }}>✅ {done}</strong>
        </div>
        <button className="ui-btn ui-btn-block" onClick={onBack}>Back to the staff</button>
      </div>
    );
  const option = options.find((o) => o.from === from) ?? options[0];
  if (!option)
    return (
      <div className="ui-screen" style={{ maxWidth: '900px' }}>
        <Back onBack={onBack} label="Staff" />
        <div style={card}>
          <strong>No one can move up right now.</strong>
          <p style={{ color: '#475569', margin: '4px 0 0' }}>A position coach moves up only into an empty coordinator seat, after a season with you, while the staff is open (off-season through camp).</p>
        </div>
      </div>
    );
  const coach = option.coach;
  const slots = effectSlots(coach.rating);
  const price = priceOf(coach);
  const choose = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= slots ? p : [...p, id]));
  const problem = promotionProblem(coach, option.to, picked);
  const confirm = () => {
    const err = promoteStaffCoach(coach.role, picked);
    if (err) return setError(err);
    setDone(`${coach.name} is your new ${roleTitle(option.to)}.`);
  };
  return (
    <div className="ui-screen" style={{ maxWidth: '900px' }}>
      <Back onBack={onBack} label="Staff" />
      <h2 style={{ margin: '0 0 8px', fontSize: '18px' }}>Promote to {roleTitle(option.to)}</h2>
      {options.length > 1 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '10px' }}>
          {options.map((o) => (
            <button key={o.from} className="ui-btn" aria-pressed={o.from === option.from} onClick={() => { setFrom(o.from); setPicked([]); }} style={o.from === option.from ? { background: '#EEF2FF', borderColor: '#4F46E5', fontWeight: 800 } : undefined}>
              {o.coach.name} · {roleTitle(o.from)} → {roleTitle(o.to)}
            </button>
          ))}
        </div>
      )}
      <div style={{ ...card, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
        <div style={{ minWidth: 0 }}>
          <strong>{coach.name}</strong>
          <div style={{ color: '#64748B', fontSize: '12px' }}>{roleTitle(coach.role)} → {roleTitle(option.to)}</div>
        </div>
        <GradeBadge grade={coachGrade(coach.rating)} />
      </div>
      <div style={{ ...card, borderLeft: '6px solid #16A34A' }}>
        <strong>No charge.</strong>
        <div style={{ color: '#475569', marginTop: '2px' }}>
          The season you paid carries over. His price stays {formatPrice(price)} a season, and his contract does not change.
        </div>
      </div>
      <div style={card}>
        <strong>Choose his new effects</strong>
        <div style={{ color: '#64748B', fontSize: '12px', margin: '2px 0 8px' }}>
          Pick {slots}: {picked.length} of {slots} chosen
        </div>
        {coordinatorEffects(option.to).map((e) => {
          const on = picked.includes(e.id);
          return (
            <button key={e.id} role="checkbox" aria-checked={on} onClick={() => choose(e.id)} style={{ display: 'block', width: '100%', textAlign: 'left', minHeight: '44px', marginBottom: '6px', padding: '8px 10px', borderRadius: '8px', cursor: 'pointer', border: `2px solid ${on ? '#4F46E5' : '#CBD5E1'}`, background: on ? '#EEF2FF' : '#fff' }}>
              <strong>{on ? '✓ ' : ''}{e.name}</strong>
              <div style={{ fontSize: '12px', color: '#475569' }}>{e.description}</div>
            </button>
          );
        })}
      </div>
      <div style={card}>
        <strong>He gives up</strong>
        <ul style={{ margin: '4px 0 0', paddingLeft: '18px', color: '#475569' }}>
          {effectsGivenUp(coach).map((e) => (
            <li key={e.id}>{e.name}: {e.description}</li>
          ))}
        </ul>
      </div>
      {error && <p style={{ color: '#B91C1C' }}>{error}</p>}
      <button className="ui-btn ui-btn-block" disabled={!!problem} onClick={confirm} style={{ background: problem ? undefined : '#16A34A', borderColor: problem ? undefined : '#16A34A', color: problem ? undefined : '#fff', fontWeight: 800 }}>
        {problem ?? `Promote ${coach.name.split(' ')[0]}`}
      </button>
    </div>
  );
};

// ---- report cards -----------------------------------------------------------------------------------------------------

const signalWord = (s: Signal) => (s > 0 ? 'Above' : s < 0 ? 'Below' : 'Even');

export const ReportCardPage: React.FC<{ role: CoachRole | null; onBack: () => void; onOpen: (role: CoachRole) => void }> = ({ role, onBack, onOpen }) => {
  const { coachingStaff, coachWorld } = useGameStore();
  if (!role) {
    const rows = coachingStaff.flatMap((c) => {
      const line = lastCard(c.reportCards, c.role);
      return line ? [{ c, line }] : [];
    });
    return (
      <div className="ui-screen" style={{ maxWidth: '900px' }}>
        <Back onBack={onBack} label="Staff" />
        <h2 style={{ margin: '0 0 4px', fontSize: '18px' }}>Staff report cards</h2>
        <p style={{ color: '#64748B', margin: '0 0 10px', fontSize: '12.5px' }}>Information only: nothing here changes a grade, a price or a contract.</p>
        {rows.length === 0 && <div style={card}>No cards yet. They come after a season.</div>}
        {rows.map(({ c, line }) => (
          <button key={c.role} className="ui-btn ui-btn-block" onClick={() => onOpen(c.role)} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '6px', textAlign: 'left' }}>
            <span style={{ minWidth: 0 }}>
              <strong>{c.name}</strong>
              <span style={{ display: 'block', fontSize: '12px', color: '#64748B' }}>{roleTitle(c.role)} · {line.year}</span>
            </span>
            <VerdictChip verdict={line.verdict} />
          </button>
        ))}
      </div>
    );
  }
  const coach = coachingStaff.find((c) => c.role === role);
  const line = coach && lastCard(coach.reportCards, role);
  if (!coach || !line)
    return (
      <div className="ui-screen" style={{ maxWidth: '900px' }}>
        <Back onBack={onBack} label="Report cards" />
        <div style={card}>No card yet.</div>
      </div>
    );
  const labels = factLabels(role);
  const trend = trendOf(coach, coachWorld);
  const style = VERDICT_STYLE[line.verdict];
  return (
    <div className="ui-screen" style={{ maxWidth: '900px' }}>
      <Back onBack={onBack} label="Report cards" />
      <div style={{ ...card, background: style.bg, borderLeft: `6px solid ${style.edge}` }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
          <div style={{ minWidth: 0 }}>
            <strong style={{ fontSize: '16px' }}>{coach.name}</strong>
            <div style={{ color: '#475569', fontSize: '12px' }}>{roleTitle(role)} · {line.year} season</div>
          </div>
          <GradeBadge grade={coachGrade(coach.rating)} />
        </div>
        <div style={{ marginTop: '8px', fontWeight: 900, fontSize: '17px', color: style.fg }}>{VERDICT_WORD[line.verdict]}</div>
        {line.early && <div style={{ color: '#475569', fontSize: '12.5px', marginTop: '2px' }}>One season is a small sample.</div>}
      </div>
      <div style={card}>
        {labels.map((label, k) => (
          <div key={label} style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', padding: '6px 0', borderTop: k ? '1px solid #F1F5F9' : undefined }}>
            <span style={{ minWidth: 0 }}>{label}</span>
            <span style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
              {line.a[k] === null ? <span style={{ color: '#94A3B8' }}>Not enough data yet</span> : (
                <>
                  <strong>{line.a[k]}</strong> <span style={{ color: '#64748B' }}>(expected {line.e[k]})</span> <b style={{ marginLeft: '4px', color: line.s[k] > 0 ? '#16A34A' : line.s[k] < 0 ? '#B45309' : '#64748B' }}>{signalWord(line.s[k])}</b>
                </>
              )}
            </span>
          </div>
        ))}
        {!isCoordinatorCard(role) && <div style={{ color: '#64748B', fontSize: '12px', marginTop: '4px' }}>Compared with the team's other starters.</div>}
      </div>
      <div style={card}>
        <strong>What it means for you</strong>
        <ul style={{ margin: '4px 0 0', paddingLeft: '18px', color: '#475569' }}>
          <li>Renewal: {formatPrice(priceOf(coach))} a season{trend ? `, ${trend === 'Rising' ? 'grade rising' : 'grade slipping'}` : ''}.</li>
          <li>{line.verdict === 'ABOVE' ? 'A good year: worth keeping.' : line.verdict === 'BELOW' ? 'Fell short, but this is a card, not a verdict on the coach: your call.' : 'Delivered what the grade promises.'}</li>
        </ul>
      </div>
    </div>
  );
};

// ---- the staff meeting --------------------------------------------------------------------------------------------------

export const MeetingPage: React.FC<{ onBack: () => void; onPromote: () => void }> = ({ onBack, onPromote }) => {
  const { currentMeeting, answerStaffMeeting, staffMeetings } = useGameStore();
  const [result, setResult] = useState<MeetingOutcome | null>(null);
  const q = result ? null : currentMeeting();
  if (result)
    return (
      <div className="ui-screen" style={{ maxWidth: '900px' }}>
        <div style={{ ...card, borderLeft: '6px solid #4F46E5', background: '#EEF2FF' }}>
          <strong style={{ fontSize: '15px' }}>Staff meeting: done</strong>
          <div style={{ color: '#475569', marginTop: '2px' }}>You chose: {result.log.choice}</div>
          <ul style={{ margin: '6px 0 0', paddingLeft: '18px' }}>
            {result.log.result.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </div>
        {result.openPromote ? (
          <button className="ui-btn ui-btn-block" onClick={onPromote}>Open the promote page ›</button>
        ) : (
          <button className="ui-btn ui-btn-block" onClick={onBack}>Back to the staff</button>
        )}
      </div>
    );
  if (!q)
    return (
      <div className="ui-screen" style={{ maxWidth: '900px' }}>
        <Back onBack={onBack} label="Staff" />
        <div style={card}>
          <strong>Nothing needs a decision.</strong>
          <p style={{ color: '#475569', margin: '4px 0 0' }}>The staff meets a few times a year, when something matters.{staffMeetings.length > 0 ? ` Last time: ${staffMeetings[staffMeetings.length - 1].choice}.` : ''}</p>
        </div>
      </div>
    );
  return (
    <div className="ui-screen" style={{ maxWidth: '900px' }}>
      <Back onBack={onBack} label="Staff" />
      <div style={{ ...card, borderLeft: '6px solid #4F46E5' }}>
        <div style={{ color: '#64748B', fontSize: '12px', fontWeight: 800 }}>STAFF MEETING · ONE QUESTION</div>
        <p style={{ margin: '6px 0 2px', fontSize: '15px', fontWeight: 700 }}>“{q.quote}”</p>
        <div style={{ color: '#64748B', fontSize: '12.5px' }}>{q.voice}</div>
      </div>
      {q.choices.map((c, k) => (
        <button key={c.id} className="ui-btn ui-btn-block" onClick={() => { const out = answerStaffMeeting(c.id); if (out) setResult(out); }} style={{ display: 'block', textAlign: 'left', marginBottom: '8px', minHeight: '52px' }}>
          <strong>{c.label}</strong>
          <span style={{ float: 'right', color: '#16A34A', fontWeight: 800, fontSize: '12px' }}>{k === 0 ? 'No change' : 'Free'}</span>
          <div style={{ fontSize: '12.5px', color: '#475569', fontWeight: 400 }}>{c.detail}</div>
        </button>
      ))}
      <div style={{ textAlign: 'center', color: '#64748B', fontSize: '12px' }}>Every choice is free. Nothing here is required.</div>
    </div>
  );
};
