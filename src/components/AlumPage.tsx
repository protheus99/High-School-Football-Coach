import React, { useState } from 'react';
import { useGameStore } from '../store/gameStore';
import { Alum, ROLE } from '../sim/alumni';
import { collegeShort, draftText, honorsOf, lastSeasonOf, rowLabel, schoolRecordsOf, timeline } from '../sim/alumniView';
import { cardColors } from '../sim/signingCard';
import { TIER_LABELS } from '../sim/collegeRecruitingEngine';
import { careerFromRows } from '../sim/almanacWriter';
import { awardShort, historyCard, historyMuted, historyRow, historyTitle, lineText } from './historyStyles';
import { PlayerHistoryCard } from './PlayerHistoryCard';

/**
 * One former player: where he stands now, one line a year since graduation ("After high school"), and his high school
 * career, school records and honors from the saved history. Nothing is invented: when history was not saved for him,
 * the page says so.
 */
export const AlumPage: React.FC<{ alum: Alum; onClose: () => void }> = ({ alum, onClose }) => {
  const almanac = useGameStore((s) => s.almanac);
  const leagueTeams = useGameStore((s) => s.leagueTeams);
  const followAlum = useGameStore((s) => s.followAlum);
  const live = useGameStore((s) => s.alumni.find((a) => a.id === alum.id)) ?? alum;
  const [showCareer, setShowCareer] = useState(false);
  const school = leagueTeams.find((t) => t.id === live.sid);
  const colors = school ? cardColors(school) : cardColors({ primaryColor: '', secondaryColor: '' });
  const history = almanac.players[live.id];
  const last = lastSeasonOf(live);
  const label = rowLabel(live, last, true);
  const records = schoolRecordsOf(almanac, live.id);
  const honors = honorsOf(almanac, live.id);
  const career = history ? careerFromRows(history.rows) : null;
  const lines = timeline(live).reverse();
  const headline = live.dr ? `Drafted${live.dr.rd ? `, round ${live.dr.rd}` : ' as a free agent'}` : !last ? 'Signed, starts next year' : live.stat === 'D' ? (last.r === ROLE.STOPPED ? 'Stopped playing football' : 'Finished college') : label.text;
  const where = last ? collegeShort(last.c, live.cn) : collegeShort(live.cid, live.cn);

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 70, overflowY: 'auto', background: '#F1F5F9' }}>
      <div style={{ background: colors.main, color: colors.text, padding: '12px 14px 14px', borderBottom: `4px solid ${colors.accent}` }}>
        <button type="button" onClick={onClose} style={{ background: 'none', border: 'none', color: 'inherit', fontWeight: 800, fontSize: 14, padding: '4px 0', cursor: 'pointer' }}>
          ‹ Back
        </button>
        <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '.1em', color: colors.accent }}>FORMER PLAYER · CLASS OF {live.cy}</div>
        <h1 style={{ margin: '2px 0 0', fontSize: 22, color: 'inherit' }}>
          {history ? `#${history.num} ` : ''}
          {live.f} {live.l}
        </h1>
        <div style={{ fontSize: 12.5, opacity: 0.9 }}>
          {live.pos} · {live.sn}
        </div>
      </div>
      <div style={{ maxWidth: 560, margin: '0 auto', padding: '12px 12px 40px' }}>
        <div style={{ ...historyCard, borderLeft: '5px solid #F59E0B' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 900, fontSize: 16 }}>{headline}</div>
              <div style={historyMuted}>
                {where} · {TIER_LABELS[live.tier]}
                {live.dr ? ` · ${draftText(live)} (${live.dr.y})` : ''}
              </div>
            </div>
            <button type="button" className="ui-btn" onClick={() => followAlum(live.id)} aria-pressed={!!live.fol}>
              {live.fol ? '★ Following' : '☆ Follow'}
            </button>
          </div>
        </div>

        <h2 style={{ fontSize: 15, fontWeight: 900, margin: '14px 2px 6px' }}>After high school</h2>
        <div style={historyCard}>
          {lines.map((l) => (
            <div key={l.key + l.lead} style={{ padding: '0 0 10px', fontSize: 13, color: '#475569' }}>
              <b style={{ color: '#0F172A', fontSize: 14 }}>{l.lead}</b>
              <br />
              {l.text}
            </div>
          ))}
          <div style={{ fontSize: 13, color: '#475569' }}>
            <b style={{ color: '#0F172A', fontSize: 14 }}>{live.cy} · Signing day</b>
            <br />
            Signed with {collegeShort(live.cid, live.cn)} at the banquet ({TIER_LABELS[live.tier]}{live.st > 0 ? `, ${live.st}★` : ''}).
          </div>
          <div style={{ ...historyMuted, marginTop: 8 }}>No college games are played: each year is one saved line, made up from his rating, potential and the college.</div>
        </div>

        <h2 style={{ fontSize: 15, fontWeight: 900, margin: '14px 2px 6px' }}>At {live.sn}</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 6, marginBottom: 8 }}>
          {[
            { v: String(live.ovr), l: 'Rating at graduation' },
            { v: live.pot, l: 'Potential' },
            { v: live.st > 0 ? `${live.st}★` : '—', l: 'Recruit rating' }
          ].map((t) => (
            <div key={t.l} style={{ ...historyCard, textAlign: 'center', marginBottom: 0, padding: '8px 4px' }}>
              <b style={{ fontSize: 20 }}>{t.v}</b>
              <div style={{ fontSize: 10.5, color: '#64748B', fontWeight: 700 }}>{t.l}</div>
            </div>
          ))}
        </div>
        {history && career ? (
          <div style={historyCard}>
            <div style={historyTitle}>Career</div>
            <div style={historyMuted}>
              {history.rows.reduce((n, r) => n + (r.gp ?? 0), 0) || '—'} games · {lineText({ ...career }) || 'no stats kept'}
            </div>
            <button type="button" onClick={() => setShowCareer(!showCareer)} style={{ background: 'none', border: 'none', color: '#1D4ED8', fontWeight: 700, padding: '6px 0 0', cursor: 'pointer' }}>
              {showCareer ? 'Hide season by season' : 'Season by season ›'}
            </button>
            {showCareer && <PlayerHistoryCard id={live.id} />}
          </div>
        ) : (
          <div style={historyCard}>
            <div style={historyMuted}>No high school history was saved for him: the game keeps history from {almanac.since} on.</div>
          </div>
        )}
        {records.length > 0 && (
          <div style={{ ...historyCard, borderLeft: '5px solid #F59E0B' }}>
            <div style={historyTitle}>School records</div>
            {records.map((r, i) => (
              <div key={r.label + i} style={{ ...historyRow, ...(i === 0 ? { borderTop: 'none' } : {}) }}>
                <span>
                  {r.label} · {r.year}
                </span>
                <span style={{ fontWeight: 800 }}>
                  {r.value} <span style={{ ...historyMuted, fontWeight: 600 }}>{r.standing ? 'standing' : 'past'}</span>
                </span>
              </div>
            ))}
          </div>
        )}
        {honors.length > 0 && (
          <div style={historyCard}>
            <div style={historyTitle}>Honors</div>
            {honors.map((h, i) => (
              <div key={`${h.y}-${h.award}`} style={{ ...historyRow, ...(i === 0 ? { borderTop: 'none' } : {}) }}>
                <span>{awardShort(h.award)}</span>
                <span style={historyMuted}>{h.y}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
