import { describe, it, expect, vi } from 'vitest';
import { candidateToHired } from '../coachWorldGlue';
import { CoachOffer } from '../coachOffers';
import { priceOf } from '../staffContracts';

vi.mock('../../services/db', () => ({ persistSaveGame: vi.fn(async () => undefined) }));
import { useGameStore } from '../../store/gameStore';

const newGame = () => {
  useGameStore.getState().newScenarioGame('OPEN', 'Maryland', 'Quince Orchard', 'Tester', 5);
  useGameStore.setState({ coachPoints: 5000 });
};

/** Hire the candidate of a role in a currency. */
const hireOf = (role: Parameters<ReturnType<typeof useGameStore.getState>['candidatesForRole']>[0], currency: 'CP' | 'DUCATS', years: 1 | 2 | 3 = 2) => {
  const s = useGameStore.getState();
  const cand = s.candidatesForRole(role).map((c) => candidateToHired(c, role)).find((c) => c.currency === currency)!;
  expect(s.hireCoach(cand, years, currency === 'DUCATS')).toBeNull();
  return useGameStore.getState().coachingStaff.find((c) => c.role === role)!;
};

describe('Coach world through the store', () => {
  it('hires from the seeded list with a record, a currency and a signed grade, stable across calls', () => {
    newGame();
    const a = useGameStore.getState().candidatesForRole('LINEBACKERS').map((c) => c.record.id);
    const b = useGameStore.getState().candidatesForRole('LINEBACKERS').map((c) => c.record.id);
    expect(a).toEqual(b);
    const hired = hireOf('LINEBACKERS', 'CP');
    const st = useGameStore.getState();
    expect(hired).toMatchObject({ currency: 'CP' });
    expect(hired.coachId).toBeTruthy();
    expect(st.coachWorld!.coaches[hired.coachId!].job.job).toBe('LINEBACKERS');
    expect(st.coachWorld!.formerStaff).toContain(hired.coachId);
    st.releaseCoach('LINEBACKERS');
    expect(useGameStore.getState().coachWorld!.coaches[hired.coachId!].job.teamId).toBeNull();
  });

  it('an offer: a blessing lets him go with rewards, nothing charged; holding under contract always works', () => {
    newGame();
    const a = hireOf('LINEBACKERS', 'CP');
    const b = hireOf('CORNERBACKS', 'CP');
    const other = useGameStore.getState().leagueTeams.find((t) => t.id !== useGameStore.getState().userTeamId)!;
    const offers: CoachOffer[] = [
      { id: 'o1', coachId: a.coachId!, role: a.role, type: 'COORDINATOR', fromTeamId: other.id, locality: 'LOCAL', underContract: true },
      { id: 'o2', coachId: b.coachId!, role: b.role, type: 'HEAD_JOB', fromTeamId: other.id, locality: 'OUT_OF_STATE', underContract: true }
    ];
    useGameStore.setState({ coachOffers: offers });
    const cp = useGameStore.getState().coachPoints;
    expect(useGameStore.getState().answerOffer('o1', 0, true)).toBeNull(); // a blessing
    let s = useGameStore.getState();
    expect(s.coachingStaff.find((c) => c.role === 'LINEBACKERS')).toBeUndefined();
    expect(s.coachPoints).toBe(cp + 50);
    expect(s.coachRecommended[0].role).toBe('LINEBACKERS');
    expect(s.coachWorld!.coaches[a.coachId!].job.teamId).toBe(other.id);
    expect(s.candidatesForRole('LINEBACKERS').some((c) => (c as { recommendedBy?: string }).recommendedBy)).toBe(true);
    expect(s.answerOffer('o1', 0, true)).toMatch(/already/);
    expect(s.answerOffer('o2', 200)).toBeNull(); // hold to the contract
    s = useGameStore.getState();
    expect(s.coachingStaff.find((c) => c.role === 'CORNERBACKS')).toBeDefined();
    expect(s.coachPoints).toBe(cp + 50); // free
  });

  it('a retention bonus is only charged when he stays, never above a season, and a ducat coach has no offer flow', () => {
    for (let tries = 0; tries < 12; tries++) {
      newGame();
      const a = hireOf('LINEBACKERS', 'CP', 1);
      const d = hireOf('SAFETIES', 'DUCATS', 1);
      const other = useGameStore.getState().leagueTeams.find((t) => t.id !== useGameStore.getState().userTeamId)!;
      const bonus = Math.min(200, Math.floor(priceOf(a).amount / 50) * 50);
      const mk = (id: string, c: typeof a): CoachOffer => ({ id, coachId: c.coachId!, role: c.role, type: 'BIGGER_JOB', fromTeamId: other.id, locality: 'LOCAL', underContract: false });
      useGameStore.setState({ coachOffers: [mk('x', a), mk('y', d)] });
      expect(useGameStore.getState().answerOffer('y', 200)).toMatch(/not in the offer flow/);
      const cp = useGameStore.getState().coachPoints;
      expect(useGameStore.getState().answerOffer('x', bonus)).toBeNull();
      const s = useGameStore.getState();
      const answer = s.coachOffers.find((o) => o.id === 'x')!.answer!;
      expect(s.coachPoints).toBe(answer.stayed ? cp - answer.bonus : cp + 50);
      expect(answer.bonus % 50).toBe(0);
      expect(answer.bonus).toBeLessThanOrEqual(priceOf(a).amount);
    }
  });

  it('the first off-season week runs the market: no ducat coach is ever offered, at most two offers, autopay skips open offers', () => {
    for (let i = 0; i < 3; i++) {
      newGame();
      ['QUARTERBACKS', 'RUNNING_BACKS', 'WIDE_RECEIVERS', 'LINEBACKERS'].forEach((r) => hireOf(r as Parameters<typeof hireOf>[0], 'CP', 3));
      hireOf('SAFETIES', 'DUCATS', 3);
      useGameStore.setState({ currentWeek: 24, isBanquetActive: true, coachPoints: 5000 });
      useGameStore.getState().finishBanquet();
      const s = useGameStore.getState();
      expect(s.coachOffers.length).toBeLessThanOrEqual(2);
      s.coachOffers.forEach((o) => {
        const c = s.coachingStaff.find((x) => x.coachId === o.coachId)!;
        expect(c.currency).toBe('CP');
        expect(c.paidThroughSeason).toBe(2026); // autopay waited
      });
      expect(Object.keys(s.coachWorld!.headOf).length).toBeGreaterThan(10);
    }
  }, 120_000);
});
