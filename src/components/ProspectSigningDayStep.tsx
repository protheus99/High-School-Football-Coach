import React, { useMemo } from 'react';
import { FeederOutcome, Player, Team } from '../types/game';
import { fullName, ratingColor } from '../utils/playerFormat';
import { POT_COLOR, POT_LETTER, SOURCE_LABEL, cardColors, newcomersOf } from '../sim/signingCard';
import { SigningClassCard, SquareBox, SquarePos } from './SigningClassCard';

/**
 * Prospect Signing Day as the school's class card (the same card as College Signing Day): a rating square, a position
 * square, the name with where he came from, potential as an amber square letter and stars. A green "Beat <school>"
 * shows when he chose us over a rival that was after him.
 */
export const ProspectSigningDayStep: React.FC<{ team: Team; year: number; results: FeederOutcome[]; onOpen: (p: Player) => void }> = ({ team, year, results, onOpen }) => {
  const list = useMemo(() => newcomersOf(results, team.roster), [results, team.roster]);
  const beaten = list.filter((n) => n.outcome.beat).length;
  const toRivals = results.filter((r) => r.outcome === 'OTHER_SCHOOL').length;
  const away = results.filter((r) => r.outcome === 'LEFT_AREA').length;
  const colors = cardColors(team);
  return (
    <SigningClassCard
      colors={colors}
      kicker={`Signing Day ${year} · Newcomers`}
      school={team.name}
      sub="Welcome to the program"
      tiles={[
        { value: list.length, label: 'Joined' },
        { value: list.filter((n) => (n.player?.recruiting.starRating ?? 0) >= 3).length, label: '3★ and up' },
        { value: beaten, label: 'Won from rivals' }
      ]}
      rows={list.map((n) => {
        const potential = n.player?.potential ?? n.outcome.potential;
        const letter = potential ? POT_LETTER(potential) : null;
        const stars = n.player?.recruiting.starRating ?? 0;
        return {
          key: n.outcome.prospectId,
          lead: (
            <>
              <SquareBox bg={ratingColor(n.ovr)} label={`Overall ${n.ovr}`}>{n.ovr}</SquareBox>
              <SquarePos pos={n.outcome.position} />
            </>
          ),
          name: n.player ? fullName(n.player) : n.outcome.prospectName,
          sub: (
            <>
              {SOURCE_LABEL[n.outcome.source]}
              {n.outcome.outcome === 'JV_TEAM' ? ' · JV' : ''}
              {n.outcome.beat && (
                <>
                  {' · '}
                  <em style={{ color: '#15803D', fontWeight: 800, fontStyle: 'normal' }}>Beat {n.outcome.beat}</em>
                </>
              )}
            </>
          ),
          trail: (
            <>
              {letter && <SquareBox bg={POT_COLOR[letter] ?? '#94A3B8'} label={`Potential ${potential}`}>{letter}</SquareBox>}
              <span style={{ fontSize: 11, fontWeight: 800, color: '#B45309', minWidth: 20, textAlign: 'right' }}>{stars > 0 ? `${stars}★` : ''}</span>
            </>
          ),
          onClick: n.player ? () => onOpen(n.player!) : undefined
        };
      })}
      foot={
        <>
          <span>
            Lost to rivals: <b style={{ color: colors.accent }}>{toRivals}</b> · moved away: {away}
          </span>
          <span>Football Coach</span>
        </>
      }
    />
  );
};
