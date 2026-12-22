import React, { useMemo } from 'react';
import { Player, Team } from '../types/game';
import { useGameStore } from '../store/gameStore';
import { playoffRecord, recordText } from '../sim/seasonRecord';
import { fullName } from '../utils/playerFormat';
import { TIER_CHIP, TIER_SHORT, bestSigning, cardColors, collegeClassTiles, shortCollegeName, signeeRows } from '../sim/signingCard';
import { LevelChip, SigningClassCard, SquarePos } from './SigningClassCard';

const starText = (n: number) => (n > 0 ? `${n}★` : '');

/**
 * The season wrap-up, step 2: College Signing Day, as the school's class card. Rows are the seniors who signed, the
 * best level first. A tap on a row opens the player's card.
 */
export const CollegeSigningDayStep: React.FC<{ team: Team; seniors: Player[]; year: number; onOpen: (p: Player) => void }> = ({ team, seniors, year, onOpen }) => {
  const league = useGameStore((s) => s.league);
  const bracket = useGameStore((s) => s.playoffBracket);
  const rows = useMemo(() => signeeRows(seniors), [seniors]);
  const tiles = collegeClassTiles(rows);
  const best = bestSigning(rows);
  const champ = playoffRecord(team.id, bracket).champion;
  const place = [league?.state, team.className ?? league?.className].filter(Boolean).join(' ');
  const tileList = [
    { value: tiles.signed, label: 'Signed' },
    { value: tiles.divisionOne, label: 'Division I' },
    ...(tiles.power4 > 0 ? [{ value: tiles.power4, label: 'Power 4' }] : [])
  ];
  return (
    <SigningClassCard
      colors={cardColors(team)}
      kicker={`College Signing Day ${year}`}
      school={team.name}
      sub={`${place ? `${place} · ` : ''}${recordText(team, bracket)}${champ ? ', state champions' : ''}`}
      tiles={tileList}
      reveal
      rows={rows.map((r) => ({
        key: r.player.id,
        lead: <SquarePos pos={r.player.position} />,
        name: fullName(r.player),
        sub: shortCollegeName(r.collegeName),
        trail: (
          <>
            <span style={{ fontSize: 11, fontWeight: 800, color: '#B45309' }}>{starText(r.player.recruiting.starRating)}</span>
            <LevelChip label={TIER_SHORT[r.tier]} color={TIER_CHIP[r.tier]} />
          </>
        ),
        onClick: () => onOpen(r.player)
      }))}
      foot={
        <>
          <span>{best ? <>Best signing: <b style={{ color: cardColors(team).accent }}>{fullName(best.player)}, {best.player.position}</b></> : 'No seniors signed this year'}</span>
          <span>Football Coach</span>
        </>
      }
    />
  );
};
