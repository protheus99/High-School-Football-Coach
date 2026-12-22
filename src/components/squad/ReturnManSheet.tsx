import React, { useState } from 'react';
import type { Player, Team } from '../../types/game';
import { RETURN_POSITIONS, pickedReturner } from '../../sim/returnMan';
import { fullName, outTag } from '../../utils/playerFormat';
import { Sheet } from '../ui/Sheet';
import { RatingBox, SquadColumn, SquadRow, SquadTable } from '../ui/SquadTable';

interface Row extends SquadRow {
  player: Player;
}

const score = (p: Player) => p.attributes.speed * 0.6 + p.attributes.catching * 0.4;

/** Choose the return man from the backs, receivers and tight ends, or no pick. Nothing changes until Confirm. */
export const ReturnManSheet: React.FC<{ team: Team; onPick: (playerId: string | null) => void; onOpen: (playerId: string) => void; onClose: () => void }> = ({ team, onPick, onOpen, onClose }) => {
  const saved = team.returnerId ?? null;
  const [choice, setChoice] = useState<string | null>(saved);
  const chosen = team.roster.find((p) => p.id === choice);
  const rows: Row[] = team.roster
    .filter((p) => RETURN_POSITIONS.includes(p.position))
    .sort((a, b) => Number(b.id === team.returnerId) - Number(a.id === team.returnerId) || score(b) - score(a))
    .map((p) => {
      const out = outTag(p);
      return {
        id: p.id,
        player: p,
        ovr: p.overallRating,
        name: fullName(p),
        tags: (
          <>
            <span className="sq-tag sq-tag-pos">{p.position}</span>
            {out && <span className="sq-tag sq-tag-out">{out}</span>}
          </>
        ),
        tone: p.id === choice ? 'starter' : undefined,
        onOpen: () => onOpen(p.id)
      };
    });
  const columns: SquadColumn<Row>[] = [
    { head: 'SPD', width: 33, cell: (r) => <RatingBox value={r.player.attributes.speed} /> },
    { head: 'CTH', width: 33, cell: (r) => <RatingBox value={r.player.attributes.catching} /> },
    {
      head: <span className="sr-only">Pick</span>,
      width: 62,
      cell: (r) => (
        <button type="button" className="sq-pick" aria-pressed={r.id === choice} aria-label={`Pick ${r.name}`} onClick={() => setChoice(r.id)}>
          {r.id === choice ? '✓' : 'Pick'}
        </button>
      )
    }
  ];
  const set = !!team.returnerId;
  const sitting = set && !pickedReturner(team) && team.roster.some((p) => p.id === team.returnerId);
  return (
    <Sheet
      title="Return man"
      subtitle="Kickoffs and punts · RB, WR or TE"
      onClose={onClose}
      footer={
        <>
          <button
            className="ui-btn ui-btn-primary ui-btn-block"
            onClick={() => {
              if (choice !== saved) onPick(choice);
              onClose();
            }}
          >
            {chosen ? `Confirm ${fullName(chosen)}` : 'Confirm no pick'}
          </button>
          {choice && (
            <button type="button" className="sq-clear" onClick={() => setChoice(null)}>
              Clear pick
            </button>
          )}
          <p className="sq-rule">With no pick, the running back returns kickoffs and a cornerback returns punts.</p>
        </>
      }
    >
      <SquadTable label="Return man choices" rows={rows} columns={columns} />
      <p className="sq-key">SPD speed · CTH catching</p>
      <p className="ui-muted" style={{ margin: 0, fontSize: '12.5px' }}>
        Speed adds kickoff return yards; good hands muff fewer punts. {sitting ? 'Your pick can’t play right now, so the usual returner steps in.' : 'If your pick is hurt or ineligible, the usual returner steps in.'}
      </p>
    </Sheet>
  );
};
