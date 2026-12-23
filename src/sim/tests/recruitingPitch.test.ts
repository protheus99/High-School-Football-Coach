import { describe, it, expect } from 'vitest';
import { buildTexasLeague } from '../league';
import { academicsScore, buildRecruitingContext, initialFeederProfile, rollPriorities } from '../feederCompetition';
import { contactProspect, createProspect } from '../feederEngine';
import { PITCH_CAP, PITCH_TOPICS, pitchContact, pitchOutcome, wantRank } from '../recruitingPitch';
import { LINE_COUNT, pitchText } from '../pitchLines';
import { FeederProspect, PitchTopic } from '../../types/game';

const setup = () => {
  const { league, teams, userTeamId } = buildTexasLeague();
  teams.forEach((t) => (t.feederProfile = initialFeederProfile()));
  const user = teams.find((t) => t.id === userTeamId)!;
  return { user, ctx: buildRecruitingContext(league, teams, userTeamId) };
};

/** A prospect whose wants are known: top and second are given. */
const withWants = (top: PitchTopic, second: PitchTopic): FeederProspect => {
  const p = createProspect('MOVE_IN', { prestige: 70 });
  const w = { PLAYING_TIME: 0.05, WINNING: 0.05, HOME: 0.05, ACADEMICS: 0.05, RELATIONSHIP: 0.01, BOOSTERS: 0.01 };
  return { ...p, interestScore: 20, scope: undefined, suitors: [], priorities: { ...w, [top]: 0.5, [second]: 0.3 } };
};

describe('Pitch engine', () => {
  const { user, ctx } = setup();
  // A strong case on every topic
  const strong = { ...user, prestige: 99, record: { ...user.record, wins: 10, losses: 0 }, roster: user.roster.filter((p) => p.position !== 'QB').map((p) => ({ ...p, academics: { ...p.academics, gpa: 3.9, isEligible: true } })) };

  it('a topic that is not a want never changes interest beyond the contact', () => {
    const p = withWants('HOME', 'WINNING');
    const base = contactProspect(p, 'VISIT').interestScore;
    const r = pitchContact(p, 'VISIT', 'ACADEMICS', strong, ctx, 5);
    expect(r.reaction.outcome).toBe('SHRUGGED');
    expect(r.prospect.interestScore).toBe(base);
    expect(r.prospect.pitch!.learned.ACADEMICS).toBe('NONE');
  });

  it('a strong case on his top want pays, a weak one costs', () => {
    const p = withWants('ACADEMICS', 'HOME');
    const good = pitchContact(p, 'VISIT', 'ACADEMICS', strong, ctx, 5);
    expect(good.reaction.outcome).toBe('LIT_UP');
    expect(good.reaction.pitchGain).toBeGreaterThan(0);
    const weak = { ...strong, roster: strong.roster.map((pl) => ({ ...pl, academics: { ...pl.academics, gpa: 2.0 } })) };
    const bad = pitchContact(p, 'VISIT', 'ACADEMICS', weak, ctx, 5);
    expect(bad.reaction.outcome).toBe('DIDNT_BUY');
    expect(bad.reaction.pitchGain).toBeLessThan(0);
  });

  it('Text pays half the pitch bonus', () => {
    const p = withWants('ACADEMICS', 'HOME');
    const visit = pitchContact(p, 'VISIT', 'ACADEMICS', strong, ctx, 5).reaction.pitchGain;
    const text = pitchContact(p, 'TEXT', 'ACADEMICS', strong, ctx, 5).reaction.pitchGain;
    expect(text).toBe(Math.round(visit / 2));
  });

  it('repeating a topic pays less, and recovers after about three weeks', () => {
    let p = withWants('ACADEMICS', 'HOME');
    const gains: number[] = [];
    for (let w = 1; w <= 4; w++) {
      const r = pitchContact({ ...p, interestScore: 20 }, 'VISIT', 'ACADEMICS', strong, ctx, w);
      gains.push(r.reaction.pitchGain);
      p = { ...r.prospect, pitch: { ...r.prospect.pitch!, bonus: 0 } }; // ignore the cap here
    }
    expect(gains[0]).toBeGreaterThan(gains[1]);
    expect(gains[1]).toBeGreaterThanOrEqual(gains[2]);
    const later = pitchContact({ ...p, interestScore: 20 }, 'VISIT', 'ACADEMICS', strong, ctx, 10).reaction.pitchGain;
    expect(later).toBe(gains[0]);
  });

  it('never pays more than the cap in positive points in a season', () => {
    let p = withWants('ACADEMICS', 'HOME');
    p = { ...p, interestScore: 0 };
    for (let w = 1; w <= 40; w++) {
      const topic = PITCH_TOPICS[w % 4];
      p = pitchContact({ ...p, interestScore: 0 }, 'WINE_AND_DINE', topic, strong, ctx, w * 4).prospect;
    }
    expect(p.pitch!.bonus).toBeLessThanOrEqual(PITCH_CAP);
  });

  it('varying topics beats repeating one', () => {
    const run = (topics: PitchTopic[]) => {
      let p = withWants('ACADEMICS', 'HOME');
      let total = 0;
      topics.forEach((t, i) => {
        const r = pitchContact({ ...p, interestScore: 0 }, 'CALL', t, strong, ctx, i + 1);
        total += r.reaction.pitchGain;
        p = r.prospect;
      });
      return total;
    };
    expect(run(['ACADEMICS', 'HOME', 'ACADEMICS', 'HOME'])).toBeGreaterThan(run(['ACADEMICS', 'ACADEMICS', 'ACADEMICS', 'ACADEMICS']));
  });

  it('the plain contact is unchanged by the engine', () => {
    const p = withWants('HOME', 'WINNING');
    expect(contactProspect(p, 'CALL').interestScore).toBe(26);
  });

  it('outcome table', () => {
    expect(pitchOutcome('TOP', 'STRONG')).toBe('LIT_UP');
    expect(pitchOutcome('SECOND', 'FAIR')).toBe('MIXED');
    expect(pitchOutcome('NONE', 'WEAK')).toBe('SHRUGGED');
    expect(wantRank(withWants('HOME', 'WINNING'), 'WINNING')).toBe('SECOND');
  });
});

describe('Academics want', () => {
  it('weights still sum to one and academics is a real want', () => {
    const p = rollPriorities('FEEDER_MIDDLE_SCHOOL');
    expect(Object.values(p).reduce((s, w) => s + w, 0)).toBeCloseTo(1);
    expect(p.ACADEMICS).toBeGreaterThan(0);
  });
  it('AI schools get a fixed value; your team follows its GPA', () => {
    const { user, ctx } = setup();
    const other = [...ctx.teamsById.values()].find((t) => t.id !== user.id)!;
    expect(academicsScore(other, user.id)).toBe(academicsScore(other, user.id));
    expect(academicsScore(other, user.id)).toBeGreaterThanOrEqual(35);
    const good = { ...user, roster: user.roster.map((p) => ({ ...p, academics: { ...p.academics, gpa: 3.8, isEligible: true } })) };
    const bad = { ...user, roster: user.roster.map((p) => ({ ...p, academics: { ...p.academics, gpa: 2.2, isEligible: true } })) };
    expect(academicsScore(good, user.id)).toBeGreaterThan(academicsScore(bad, user.id));
  });
});

describe('Reaction wording', () => {
  it('has a good pile of lines and is stable per prospect and week', () => {
    expect(LINE_COUNT).toBeGreaterThanOrEqual(120);
    const a = pitchText('p1', 4, 'HOME', 'LIT_UP', 'CALL', 0);
    expect(pitchText('p1', 4, 'HOME', 'LIT_UP', 'CALL', 0)).toEqual(a);
    expect(a.headline.split(' ').length).toBeLessThanOrEqual(6);
    expect(a.hint).toBeUndefined();
    expect(pitchText('p1', 4, 'HOME', 'LIT_UP', 'CALL', 2).hint).toBeTruthy();
  });
});
