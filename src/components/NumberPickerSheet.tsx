import React, { useState } from 'react';
import type { Player } from '../types/game';
import { Sheet } from './ui/Sheet';
import { numbersFor, planNumberChange, playerBio } from '../sim/playerBio';
import { retiredNumbers } from '../sim/almanac';
import { useGameStore } from '../store/gameStore';

/**
 * Change number (your own team): the position's numbers, who wears each, retired ones struck. Picking a teammate's
 * number says what happens to the teammate before anything is saved.
 */
export const NumberPickerSheet: React.FC<{ player: Player; onClose: () => void }> = ({ player: p, onClose }) => {
  const roster = useGameStore((s) => s.leagueTeams.find((t) => t.id === s.userTeamId)?.roster) ?? [];
  const retired = retiredNumbers(useGameStore((s) => s.almanac));
  const change = useGameStore((s) => s.changePlayerNumber);
  const current = playerBio(p).num;
  const [picked, setPicked] = useState(current);

  const worn = new Map(roster.filter((x) => x.id !== p.id).map((x) => [playerBio(x).num, x]));
  const plan = picked === current ? null : planNumberChange(roster, p.id, picked, retired);
  const mate = plan?.mate && roster.find((x) => x.id === plan.mate!.id);
  const numbers = numbersFor(p.position);
  // Teammates who share a surname get a first initial (then the first name, if the initial is shared too)
  const everyone = [p, ...roster.filter((x) => x.id !== p.id)];
  const label = (x: Player) => {
    const sameLast = everyone.filter((y) => y.lastName === x.lastName);
    if (sameLast.length < 2) return x.lastName;
    const sameInitial = sameLast.filter((y) => y.firstName[0] === x.firstName[0]);
    return sameInitial.length < 2 ? `${x.firstName[0]}. ${x.lastName}` : `${x.firstName} ${x.lastName}`;
  };

  return (
    <Sheet
      title="Change number"
      subtitle={`${p.firstName} ${p.lastName} · ${p.position} numbers`}
      onClose={onClose}
      footer={
        <>
          {plan?.mate && mate && (
            <p className="num-note">
              {plan.mate.swap ? `${label(mate)} takes #${plan.mate.num}.` : `${label(mate)} (${mate.position}) can't wear #${current} and moves to #${plan.mate.num}.`}
            </p>
          )}
          <button
            className="ui-btn ui-btn-primary ui-btn-block"
            disabled={!plan}
            onClick={() => {
              change(p.id, picked);
              onClose();
            }}
          >
            {plan ? `${plan.mate?.swap ? 'Swap to' : 'Wear'} #${picked}` : `Wearing #${current}`}
          </button>
        </>
      }
    >
      <div className="num-grid">
        {numbers.map((n) => {
          const isRetired = retired.has(n);
          const who = worn.get(n);
          const blocked = isRetired || (n !== current && !planNumberChange(roster, p.id, n, retired));
          return (
            <button key={n} className={`${isRetired ? 'retired' : who ? 'mate' : ''}`} disabled={blocked} aria-pressed={picked === n} onClick={() => setPicked(n)}>
              <b>{n}</b>
              <small>{isRetired ? 'Retired' : who ? label(who) : n === current ? 'Now' : 'Free'}</small>
            </button>
          );
        })}
      </div>
      <p className="num-key">Blue: a teammate&apos;s number · struck: retired</p>
    </Sheet>
  );
};
