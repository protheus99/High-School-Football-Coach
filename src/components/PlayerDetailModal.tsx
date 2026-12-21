import React, { useState } from 'react';
import { Player, Team } from '../types/game';
import { Sheet } from './ui/Sheet';
import { formatPercent } from '../utils/format';
import { TIER_LABELS, recruitingStatus, sortedOffers } from '../sim/collegeRecruitingEngine';
import { careerTotals } from '../sim/playerStats';
import { awardsOf, progression, seasonCells, seasonLines, tableColumns } from '../sim/playerCard';
import { formatHeight, playerBio } from '../sim/playerBio';
import { trophiesFor } from '../sim/trophies';
import { rulesForState } from '../sim/stateRules';
import { useGameStore } from '../store/gameStore';
import { DESKTOP_QUERY, useMediaQuery } from '../hooks/useMediaQuery';
import { heroBackground } from '../utils/teamColors';
import { CLASS_SHORT, PlayerTrouble, playerTrouble } from '../utils/playerFormat';
import { awardLabel, recordsHeldBy, schoolRecordsHeldBy } from './historyStyles';
import { FatigueNote, PotChip } from './ui/PlayerRow';
import { NumberPickerSheet } from './NumberPickerSheet';

interface PlayerDetailModalProps {
  player: Player;
  team: Team; // the player's school
  isOwnPlayer: boolean; // ratings, growth, condition and grades show only for your own players
  onClose: () => void;
  canChangeNumber?: boolean; // your own player, still on the roster
  onOpenRecruiting?: () => void; // your own junior or senior: that page in College recruiting
}

/** The trouble banner: what it means for Friday. */
const troubleBanner = (p: Player, t: PlayerTrouble) => {
  const weeks = p.condition.injuryWeeksRemaining;
  const games = `${weeks} ${weeks === 1 ? 'game' : 'games'}`;
  switch (t.kind) {
    case 'INELIGIBLE':
      return `${t.icon} Ineligible: GPA ${p.academics.gpa.toFixed(2)}. He sits until his grades recover.`;
    case 'SUSPENDED':
      return `${t.icon} Suspended for ${games}. The next man up plays.`;
    case 'SEASON_ENDING':
      return `${t.icon} Out for the season.`;
    case 'INJURED':
      return `${t.icon} Injured: out ${weeks} ${weeks === 1 ? 'week' : 'weeks'}. The next man up plays.`;
    case 'GPA_RISK':
      return `${t.icon} GPA ${p.academics.gpa.toFixed(2)}: close to the line. Still eligible.`;
  }
};

type Tab = 'OVERVIEW' | 'STATS' | 'HONORS';
const TABS: { id: Tab; label: string }[] = [
  { id: 'OVERVIEW', label: 'Overview' },
  { id: 'STATS', label: 'Stats' },
  { id: 'HONORS', label: 'Honors' }
];

/**
 * The player card, the same from every screen: number, name and size on top, then (your own players) three tabs:
 * Overview (progression by class year, this week, ratings, college recruiting), Stats (this season and season by
 * season) and Honors (trophies, awards, records). Another school's player shows only what is public. Wide screens
 * show the three tabs' content in two columns.
 */
export const PlayerDetailModal: React.FC<PlayerDetailModalProps> = ({ player: p, team, isOwnPlayer, onClose, canChangeNumber, onOpenRecruiting }) => {
  const almanac = useGameStore((s) => s.almanac);
  const year = useGameStore((s) => s.currentYear);
  const userState = useGameStore((s) => s.districtTeams.find((t) => t.id === s.userTeamId)?.state);
  const wide = useMediaQuery(DESKTOP_QUERY);
  const [tab, setTab] = useState<Tab>('OVERVIEW');
  const [picking, setPicking] = useState(false);

  const trouble = isOwnPlayer ? playerTrouble(p, rulesForState(userState).academics.atRiskGpa) : null;
  const bio = playerBio(p);
  const career = careerTotals(p);
  const history = almanac.players[p.id];
  const rows = isOwnPlayer ? (history?.rows ?? []) : [];

  const header = (
    <span className="pc-head">
      {canChangeNumber ? (
        <button type="button" className="pc-num" aria-label={`Number ${bio.num}, change number`} onClick={() => setPicking(true)}>
          {bio.num}
          <i aria-hidden="true">✎</i>
        </button>
      ) : (
        <span className="pc-num" aria-label={`Number ${bio.num}`}>
          {bio.num}
        </span>
      )}
      <span className="pc-who">
        <span className="pc-first">{p.firstName}</span>
        <span className="pc-last">{p.lastName}</span>
        <span className="pc-meta">
          <b>{isOwnPlayer ? `${p.position}${p.depthChartTier}` : p.position}</b> · {CLASS_SHORT[p.classYear].toUpperCase()} · {formatHeight(bio.heightIn)} · {bio.weightLb} lb
        </span>
        {!isOwnPlayer && <span className="pc-meta">{team.name}</span>}
      </span>
    </span>
  );

  const facts = (
    <div className="pc-facts">
      <div>
        <span>OVERALL</span>
        <b>{isOwnPlayer ? p.overallRating : '🔒'}</b>
      </div>
      <div>
        <span>POTENTIAL</span>
        <b>{isOwnPlayer ? <PotChip grade={p.potential} /> : '🔒'}</b>
      </div>
      <div>
        <span>STARS</span>
        <b>{p.recruiting.starRating > 0 ? `${p.recruiting.starRating}★` : '–'}</b>
      </div>
      <div>
        <span>GAMES</span>
        <b>{career.gamesPlayed}</b>
      </div>
    </div>
  );

  // --- the sections ---

  const columns = progression(p, rows);
  const missing = columns.some((c) => c.state === 'past' && c.ovr === undefined);
  const growth = (
    <Card title="Player Progression" note="overall by season's end">
      <div className="pc-years">
        {columns.map((c) => (
          <div key={c.cls} className={`pc-${c.state}`}>
            <span className="pc-gain">{c.gain !== undefined && <span className={c.gain < 0 ? 'down' : undefined}>{c.gain > 0 ? `+${c.gain}` : c.gain}</span>}</span>
            <b className="pc-ovr">{c.ovr ?? '–'}</b>
            <span className="pc-cls">{c.cls}</span>
            <span className="pc-size">{c.heightIn && c.weightLb ? `${formatHeight(c.heightIn)} · ${c.weightLb}` : ' '}</span>
          </div>
        ))}
      </div>
      {missing && <div className="pc-empty" style={{ paddingTop: 0 }}>Seasons before the record started ({almanac.since}) show a dash.</div>}
    </Card>
  );

  const week = (
    <Card title="This week">
      <div className="pc-card-body">
        <div className="pc-mini" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
          <div>
            <span>Energy</span>
            <b>{formatPercent(p.condition.inGameStamina)}</b>
          </div>
          <div>
            <span>Fatigue</span>
            <b>
              <FatigueNote fatigue={p.condition.seasonWear} />
            </b>
          </div>
          <div>
            <span>GPA</span>
            <b>{p.academics.gpa.toFixed(2)}</b>
          </div>
        </div>
      </div>
    </Card>
  );

  const ratings = (
    <Card title="Ratings">
      <div className="pc-card-body">
        <div className="pc-mini" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
          {(
            [
              ['Speed', p.attributes.speed],
              ['Strength', p.attributes.strength],
              ['Agility', p.attributes.agility],
              ['Stamina', p.attributes.stamina],
              ['IQ', p.attributes.footballIQ],
              ['Discipline', p.attributes.discipline],
              ['Leadership', p.attributes.leadership],
              ['Clutch', p.attributes.clutch]
            ] as [string, number][]
          ).map(([label, val]) => (
            <div key={label}>
              <span>{label}</span>
              <b style={{ color: val >= 80 ? '#15803D' : val >= 65 ? '#2563EB' : '#475569' }}>{val}</b>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );

  const status = recruitingStatus(p);
  const offers = sortedOffers(p);
  const college = (
    <Card title="College recruiting" note={<span style={{ color: status.color }}>{status.label}</span>}>
      <div className="pc-card-body">
        {offers.length > 0 ? (
          <>
            {offers.length} {offers.length === 1 ? 'offer' : 'offers'}:{' '}
            {offers
              .slice(0, 3)
              .map((o) => `${o.collegeName} (${TIER_LABELS[o.tier]})`)
              .join(', ')}
            {offers.length > 3 && `, +${offers.length - 3} more`}
          </>
        ) : (
          'No scholarship offers yet.'
        )}
        {(p.recruiting.decommitCount ?? 0) > 0 && <div style={{ fontSize: '12px', color: '#92400E', marginTop: '4px' }}>Flipped his commitment {p.recruiting.decommitCount}×</div>}
        {onOpenRecruiting && (
          <button className="ui-btn ui-btn-block" style={{ marginTop: '8px' }} onClick={onOpenRecruiting}>
            Recruiting details →
          </button>
        )}
      </div>
    </Card>
  );

  const cells = seasonCells(p.position, p.stats);
  const season = (
    <Card title={`${year} season`} note={`${p.stats.gamesPlayed} ${p.stats.gamesPlayed === 1 ? 'game' : 'games'}`}>
      <div className="pc-cells">
        {cells.map(([label, value]) => (
          <div key={label}>
            <span>{label}</span>
            <b>{value}</b>
          </div>
        ))}
      </div>
    </Card>
  );

  const statColumns = tableColumns(p.position);
  const bySeason = (
    <Card title="Season by season">
      <table className="pc-table">
        <thead>
          <tr>
            <th scope="col">Season</th>
            {statColumns.map((c, i) => (
              <th scope="col" key={i} className={c.sep ? 'sep' : undefined}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {seasonLines(p, rows, year).map((line) => (
            <tr key={line.label} className={line.total ? 'total' : undefined}>
              <td>{line.label}</td>
              {statColumns.map((c, i) => (
                <td key={i} className={c.sep ? 'sep' : undefined}>
                  {c.value(line.stats)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );

  const awards = awardsOf(almanac, p.id);
  const awardCard = (
    <Card title="Awards">
      {awards.map((a) => (
        <div className="pc-line" key={a.award}>
          <span>{awardLabel(a.award)}</span>
          <em>{a.years.join(', ')}</em>
        </div>
      ))}
      {isOwnPlayer && (p.gameBalls ?? 0) > 0 && (
        <div className="pc-line">
          <span>Game balls</span>
          <em>×{p.gameBalls}</em>
        </div>
      )}
      {awards.length === 0 && !(isOwnPlayer && p.gameBalls) && <div className="pc-empty">None yet. All-State and the state&apos;s top honors come at the end of a season.</div>}
    </Card>
  );

  return (
    <>
    <Sheet
      title={header}
      className={isOwnPlayer && !wide ? 'pc-sheet pc-tabbed' : 'pc-sheet'}
      width={isOwnPlayer && wide ? 'wide' : 'normal'}
      onClose={onClose}
      dismissible={!picking} // Escape closes the number picker first
      footer={
        <button className="ui-btn ui-btn-primary ui-btn-block" onClick={onClose}>
          Done
        </button>
      }
      pinned={
        <div style={{ flex: '0 0 auto' }}>
          {facts}
          {isOwnPlayer && !wide && (
            <div className="ui-chip-row pc-tabs" role="tablist" aria-label="Player card">
              {TABS.map((t) => (
                <button key={t.id} role="tab" className="ui-chip" aria-selected={tab === t.id} aria-pressed={tab === t.id} onClick={() => setTab(t.id)}>
                  {t.label}
                </button>
              ))}
            </div>
          )}
        </div>
      }
    >
      <style>{`.pc-sheet { --pc-hero: ${heroBackground([team.primaryColor, team.secondaryColor])}; }`}</style>
      {/* Trouble in plain words: what it means for Friday */}
      {trouble && <div className={`pl-banner ${trouble.tone === 'out' ? 'pl-chip-out' : 'pl-chip-warn'}`}>{troubleBanner(p, trouble)}</div>}

      {!isOwnPlayer ? (
        <>
          <div className="pc-lock">🔒 Ratings, growth, condition and grades show only for your own players.</div>
          {season}
          {awardCard}
          {college}
        </>
      ) : wide ? (
        <div className="pc-cols">
          <div>
            {growth}
            {season}
            {bySeason}
          </div>
          <div>
            <Honors player={p} awards={awardCard} />
            {week}
            {ratings}
            {college}
          </div>
        </div>
      ) : tab === 'OVERVIEW' ? (
        <>
          {growth}
          {week}
          {ratings}
          {college}
        </>
      ) : tab === 'STATS' ? (
        <>
          {season}
          {bySeason}
        </>
      ) : (
        <Honors player={p} awards={awardCard} />
      )}
    </Sheet>
    {picking && <NumberPickerSheet player={p} onClose={() => setPicking(false)} />}
    </>
  );
};

/** Trophies the team won while the player was on the roster, awards and records. */
const Honors: React.FC<{ player: Player; awards: React.ReactNode }> = ({ player: p, awards }) => {
  const almanac = useGameStore((s) => s.almanac);
  const rivalryLog = useGameStore((s) => s.rivalryLog);
  const userTeamId = useGameStore((s) => s.userTeamId);
  const years = new Set((almanac.players[p.id]?.rows ?? []).map((r) => r.y));
  const trophies = trophiesFor(
    almanac.seasons.filter((s) => years.has(s.y) && s.schoolId === userTeamId),
    rivalryLog.filter((g) => years.has(g.year))
  );
  const shelf = [
    ...trophies.national.map((y) => ({ icon: '🌎', label: 'National champions', detail: `${y}` })),
    ...trophies.state.map((t) => ({ icon: '🏆', label: t.label, detail: t.years.join(', ') })),
    ...trophies.region.map((t) => ({ icon: '🥈', label: t.label, detail: t.years.join(', ') })),
    ...trophies.rivalries.map((r) => ({ icon: '⚔️', label: r.name, detail: `${r.wins} ${r.wins === 1 ? 'win' : 'wins'}` }))
  ];
  const held = recordsHeldBy(almanac, p.id);
  const schoolRecords = schoolRecordsHeldBy(almanac, p.id);
  return (
    <>
      <Card title="Trophies" note="won with the team">
        {shelf.map((t) => (
          <div className="pc-line" key={`${t.icon}-${t.label}`}>
            <span>
              {t.icon} {t.label}
            </span>
            <em>{t.detail}</em>
          </div>
        ))}
        {shelf.length === 0 && <div className="pc-empty">None yet. Region, state and rivalry wins land here.</div>}
      </Card>
      {awards}
      <Card title="Records held">
        {held.named.map((name) => (
          <div className="pc-line" key={name}>
            <span>{name}</span>
          </div>
        ))}
        {schoolRecords.map((r) => (
          <div className="pc-line" key={r.label}>
            <span>School record: {r.label.toLowerCase()}</span>
            <em>{r.value}</em>
          </div>
        ))}
        {held.named.length === 0 && schoolRecords.length === 0 && <div className="pc-empty">None yet. Set a school or state record in a game, a season or a career.</div>}
      </Card>
    </>
  );
};

const Card: React.FC<{ title: string; note?: React.ReactNode; children: React.ReactNode }> = ({ title, note, children }) => (
  <div className="pc-card">
    <div className="pc-card-head">
      {title} {note && <small>{note}</small>}
    </div>
    {children}
  </div>
);
