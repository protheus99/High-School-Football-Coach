import { describe, it, expect, vi } from 'vitest';
import { generateDistrictTeams } from '../../generators/rosterGenerator';
import { generateWeeklyDilemma, executeDilemmaDecision, dilemmaChoiceEffects, dilemmaFitsStaff, DILEMMA_COOLDOWN_WEEKS } from '../dilemmaEngine';
import { COACH_ROLES, CoachRole, HiredCoach } from '../coachingStaff';
import { TEMPLATES } from '../dilemmaTemplates';
import { DEPTH_TEMPLATE } from '../depthChart';
import { teamStarterRating } from '../macroSim';
import { EXPOSURES, exposureNews } from '../dilemmaExposures';
import { DilemmaChoice } from '../../types/game';

vi.mock('../../services/db', () => ({ persistSaveGame: vi.fn(async () => undefined) }));
import { useGameStore } from '../../store/gameStore';

const choice = (impact: Partial<DilemmaChoice['impact']>): DilemmaChoice => ({
  id: 'c',
  label: 'Test',
  description: '',
  tier: 'GOOD',
  impact: { schoolBoardTrustDelta: 0, boosterApprovalDelta: 0, lockerRoomDisciplineDelta: 0, complianceScoreDelta: 0, ...impact }
});

const coach = (role: CoachRole, name = `Pat ${role}`): HiredCoach => ({ role, name, rating: 75, effectIds: [], currency: 'CP' });
const fullStaff = COACH_ROLES.map((r) => coach(r.role));

describe('Dilemmas about assistants', () => {
  const about = TEMPLATES.filter((t) => t.coach);
  const [team] = generateDistrictTeams();
  const player = team.roster.find((p) => p.depthChartTier !== 1)!;

  it('are the six that mention one, and none can occur with nobody hired', () => {
    expect(about.map((t) => t.id).sort()).toEqual(['ASSISTANTS_SON', 'ASSISTANT_CONTACT', 'ASSISTANT_DUI', 'COORDINATOR_POACHED', 'REF_CONNECTION', 'STAFF_STIPEND']);
    about.forEach((t) => expect({ id: t.id, coach: t.coach!([]) }).toEqual({ id: t.id, coach: undefined }));
    for (let i = 0; i < 2000; i++) {
      const id = generateWeeklyDilemma(2 + (i % 16), team, [], [])?.templateId;
      expect(about.map((t) => t.id)).not.toContain(id);
    }
  });

  it('need the coach they are about, and use that coach\'s job and name', () => {
    const line = [coach('OFFENSIVE_LINE', 'Sam Ortiz')];
    const fits = about.filter((t) => t.coach!(line)).map((t) => t.id).sort();
    expect(fits).toEqual(['ASSISTANTS_SON', 'ASSISTANT_CONTACT', 'ASSISTANT_DUI', 'STAFF_STIPEND']); // no coordinator hired
    const dui = TEMPLATES.find((t) => t.id === 'ASSISTANT_DUI')!;
    expect(dui.build(team, 3, undefined, line[0]).scenario).toContain('Your offensive line coach, Sam Ortiz, was arrested');
    const son = TEMPLATES.find((t) => t.id === 'ASSISTANTS_SON')!;
    expect(son.build(team, 10, player, coach('STRENGTH_CONDITIONING', 'Lee Park')).scenario).toContain('Your strength coach, Lee Park,');
    const poached = TEMPLATES.find((t) => t.id === 'COORDINATOR_POACHED')!;
    const oc = coach('OFFENSIVE_COORDINATOR', 'Dana Cole');
    expect(poached.build(team, 5, undefined, oc).scenario).toContain('your offensive coordinator, Dana Cole,');
  });

  it('are dropped from a saved game when the coach they name is not hired', () => {
    const saved = (templateId: string, scenario: string) => ({ id: 'd', templateId, weekTriggered: 2, title: 't', scenario, choices: [] });
    const old = saved('ASSISTANT_DUI', 'Your special teams coordinator was arrested for DUI on Saturday night.');
    expect(dilemmaFitsStaff(old, [])).toBe(false);
    expect(dilemmaFitsStaff(old, [coach('LINEBACKERS', 'Sam Ortiz')])).toBe(false);
    expect(dilemmaFitsStaff(saved('ASSISTANT_DUI', 'Your linebackers coach, Sam Ortiz, was arrested.'), [coach('LINEBACKERS', 'Sam Ortiz')])).toBe(true);
    expect(dilemmaFitsStaff(saved('STAFF_STIPEND', 'Bonuses.'), [])).toBe(false);
    expect(dilemmaFitsStaff(saved('STAFF_STIPEND', 'Bonuses.'), [coach('LINEBACKERS')])).toBe(true);
    expect(dilemmaFitsStaff(saved('REF_CONNECTION_OTHER', 'Anything.'), [])).toBe(true);
  });
});

describe('Weekly dilemma selection', () => {
  it('offers a variety of scenarios, skips some weeks and honors the cooldown', () => {
    const seen = new Set<string>();
    let weeks = 0;
    let quietWeeks = 0;

    for (let season = 0; season < 40; season++) {
      const [team] = generateDistrictTeams();
      const history: { id: string; week: number }[] = [];
      for (let week = 2; week <= 18; week++) {
        weeks++;
        const recent = history.filter((h) => week - h.week < DILEMMA_COOLDOWN_WEEKS).map((h) => h.id);
        const dilemma = generateWeeklyDilemma(week, team, recent);
        if (!dilemma) {
          quietWeeks++;
          continue;
        }
        expect(recent).not.toContain(dilemma.templateId);
        expect(dilemma.choices.length).toBeGreaterThanOrEqual(3);
        seen.add(dilemma.templateId!);
        history.push({ id: dilemma.templateId!, week });
      }
    }

    expect(seen.size).toBeGreaterThanOrEqual(40);
    // About 3 weeks in 10 bring a dilemma (plus report-card weeks with a failing starter)
    expect(quietWeeks / weeks).toBeGreaterThan(0.55);
    expect(quietWeeks / weeks).toBeLessThan(0.8);
  });
});

describe('Dilemma library', () => {
  it('has 79 distinct scenarios, each well-formed and playable', () => {
    expect(TEMPLATES).toHaveLength(79);
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(79);
    // In-game moments the weekly hub can't ask about during a game
    expect(TEMPLATES.map((t) => t.id)).not.toContain('LIGHTNING_DELAY');
    expect(TEMPLATES.map((t) => t.id)).not.toContain('RUNNING_UP_SCORE');

    const built = new Set<string>();
    // a hired coordinator paid in Coach Points: the poaching scenario only exists for one
    for (let attempt = 0; attempt < 30 && built.size < TEMPLATES.length; attempt++) {
      for (const [i, team] of generateDistrictTeams().entries()) {
        if (i % 2 === 1) Object.assign(team.record, { wins: 1, losses: 4 }); // a losing season, for the sponsors' ultimatum
        for (let week = 1; week <= 20; week++) {
          TEMPLATES.forEach((t) => {
            const subject = t.appliesTo(team, week);
            if (subject === null) return;
            const d = t.build(team, week, subject === true ? undefined : subject, t.coach?.(fullStaff));
            expect(d.title.length).toBeGreaterThan(0);
            expect(d.choices.length).toBeGreaterThanOrEqual(4);
            expect(new Set(d.choices.map((c) => c.id)).size).toBe(d.choices.length);
            expect(d.choices.some((c) => c.tier === 'GOOD')).toBe(true);
            if (d.involvedPlayerId) expect(team.roster.some((p) => p.id === d.involvedPlayerId)).toBe(true);
            built.add(t.id);
          });
        }
      }
    }
    // Built by the pre-season captains step, never rolled weekly
    const manualOnly = ['TEAM_CAPTAIN_VOTE'];
    expect([...TEMPLATES.map((t) => t.id)].filter((id) => !built.has(id) && !manualOnly.includes(id))).toEqual([]);
  });

  it('offers Good, Compromise, Risky and Corrupt options, each with a visible gain and a visible loss', () => {
    const [team] = generateDistrictTeams();
    team.roster.slice(0, 3).forEach((p) => (p.academics.gpa = 2.1)); // the team-grades scenario needs players at risk
    const subject = team.roster.find((p) => p.depthChartTier === 1)!;
    TEMPLATES.forEach((t) => {
      const d = t.build(team, 10, subject, t.coach?.(fullStaff));
      expect({ id: t.id, tiers: [...new Set(d.choices.map((c) => c.tier))].sort() }).toEqual({ id: t.id, tiers: ['COMPROMISE', 'CORRUPT', 'GOOD', 'RISKY'] });
      // What the card shows: the combined Rating, Coach Points, the Friday edge, and player effects (the meters stay hidden)
      d.choices.forEach((c) => {
        const fx = dilemmaChoiceEffects(c, team);
        const gain = fx.rating > 0 || fx.coachPoints > 0 || fx.fridayEdge > 0 || fx.gains.length > 0;
        const loss = fx.rating < 0 || fx.coachPoints < 0 || fx.fridayEdge < 0 || fx.losses.length > 0;
        expect({ option: `${t.id}/${c.id}`, gain, loss }).toEqual({ option: `${t.id}/${c.id}`, gain: true, loss: true });
      });
      // The worst option is tempting: a payoff beyond the Rating, and the most Coach Points on the card
      const worst = dilemmaChoiceEffects(d.choices.find((c) => c.tier === 'CORRUPT')!, team);
      expect({ id: t.id, payoff: worst.coachPoints > 0 || worst.fridayEdge > 0 || worst.gains.length > 0 }).toEqual({ id: t.id, payoff: true });
      const mostPoints = Math.max(...d.choices.map((c) => c.impact.coachPointsDelta ?? 0));
      expect({ id: t.id, points: worst.coachPoints }).toEqual({ id: t.id, points: mostPoints });
    });
  });

  it('pays by tier: corrupt calls ₡150-300, risky ₡60-120, and doing right costs ₡10-30 (balance review 2026-10-14)', () => {
    const [team] = generateDistrictTeams();
    team.roster.slice(0, 3).forEach((p) => (p.academics.gpa = 2.1));
    const subject = team.roster.find((p) => p.depthChartTier === 1)!;
    TEMPLATES.forEach((t) =>
      t.build(team, 10, subject, t.coach?.(fullStaff)).choices.forEach((c) => {
        const cp = c.impact.coachPointsDelta ?? 0;
        const where = `${t.id}/${c.id}`;
        // The boosters' envelope grows with the program: up to ₡600 (₡200 as a loan) at 99 prestige
        const [riskyMax, corruptMax] = t.id === 'BROKE_PROGRAM' ? [200, 600] : [120, 300];
        if (c.tier === 'CORRUPT') expect({ where, ok: cp >= 150 && cp <= corruptMax }).toEqual({ where, ok: true });
        // A risky call pays unless its story spends money (restitution from the team account)
        if (c.tier === 'RISKY') expect({ where, ok: (cp >= 60 && cp <= riskyMax) || cp < 0 }).toEqual({ where, ok: true });
        if (c.tier === 'COMPROMISE') expect({ where, ok: cp >= -30 && cp <= 30 }).toEqual({ where, ok: true });
        if (c.tier === 'GOOD') expect({ where, ok: cp >= -30 && cp <= -10 }).toEqual({ where, ok: true });
      })
    );
  });

  it('every choice applies cleanly to a team', () => {
    TEMPLATES.forEach((t) => {
      const [team] = generateDistrictTeams();
      for (let week = 1; week <= 20; week++) {
        const subject = t.appliesTo(team, week);
        if (subject === null) continue;
        t.build(team, week, subject === true ? undefined : subject, t.coach?.(fullStaff)).choices.forEach((c) => {
          expect(() => executeDilemmaDecision(team, c)).not.toThrow();
        });
        break;
      }
    });
  });
});

describe('Dilemma consequences', () => {
  it('removes a player who leaves the program', () => {
    const [team] = generateDistrictTeams();
    const leaving = team.roster.find((p) => p.depthChartTier === 1 && p.position === 'RB')!;
    executeDilemmaDecision(team, choice({ removePlayerId: leaving.id }));
    expect(team.roster.some((p) => p.id === leaving.id)).toBe(false);
    expect(team.roster.filter((p) => p.position === 'RB' && p.depthChartTier === 1).length).toBeGreaterThan(0);
  });

  it('sidelines a player for the protocol period', () => {
    const [team] = generateDistrictTeams();
    const player = team.roster[0];
    executeDilemmaDecision(team, choice({ sidelinePlayer: { playerId: player.id, weeks: 2 } }));
    expect(player.condition.injuryStatus).not.toBe('HEALTHY');
    expect(player.condition.injuryWeeksRemaining).toBe(2);
  });

  it('promotes a backup and demotes the weakest starter at his position', () => {
    const [team] = generateDistrictTeams();
    const backup = team.roster.find((p) => p.position === 'WR' && p.depthChartTier === 2)!;
    executeDilemmaDecision(team, choice({ promoteToStarterPlayerId: backup.id }));
    const starters = team.roster.filter((p) => p.position === 'WR' && p.depthChartTier === 1);
    expect(backup.depthChartTier).toBe(1);
    expect(starters).toHaveLength(DEPTH_TEMPLATE.WR.starters);
  });

  it('adds a transfer near the advertised rating and keeps the depth chart sorted', () => {
    const [team] = generateDistrictTeams();
    const before = team.roster.length;
    const existingIds = new Set(team.roster.map((p) => p.id));
    executeDilemmaDecision(team, choice({ addTransfer: { position: 'QB', overallRating: 82, name: 'Trey Hayes' } }));
    // Find the new player by id: a generated roster can already include someone named Hayes
    const transfer = team.roster.find((p) => !existingIds.has(p.id))!;
    expect(transfer.lastName).toBe('Hayes');
    expect(team.roster).toHaveLength(before + 1);
    expect(Math.abs(transfer.overallRating - 82)).toBeLessThanOrEqual(2);
    const qbs = team.roster.filter((p) => p.position === 'QB').sort((a, b) => b.overallRating - a.overallRating);
    expect(qbs[0].depthChartTier).toBe(1);
  });

  it('clamps program meters to 0-100', () => {
    const [team] = generateDistrictTeams();
    executeDilemmaDecision(team, choice({ complianceScoreDelta: -500, boosterApprovalDelta: 500 }));
    expect(team.programMeters.complianceScore).toBe(0);
    expect(team.programMeters.boosterApproval).toBe(100);
  });
});

describe('Coach Points from dilemmas', () => {
  it('adds a booster thank-you and spends what an option costs, never below zero', () => {
    useGameStore.getState().startNewSeason();
    const resolve = (coachPointsDelta: number) => {
      useGameStore.setState({ activeDilemma: { id: 'd', title: 'Test', scenario: '', weekTriggered: 1, choices: [] } });
      useGameStore.getState().resolveDilemma(choice({ coachPointsDelta }));
    };
    useGameStore.setState({ coachPoints: 100 });
    resolve(40);
    expect(useGameStore.getState().coachPoints).toBe(140);
    resolve(-25);
    expect(useGameStore.getState().coachPoints).toBe(115);
    resolve(-500);
    expect(useGameStore.getState().coachPoints).toBe(0);
  });
});

describe('Friday edge from dilemmas', () => {
  it('adds to the next game’s rating and is used up when the coach plays', () => {
    useGameStore.getState().startNewSeason();
    const { userTeamId, seasonSchedule } = useGameStore.getState();
    const team = () => useGameStore.getState().districtTeams.find((t) => t.id === userTeamId)!;
    const before = teamStarterRating(team());
    executeDilemmaDecision(team(), choice({ fridayEdgeDelta: 2 }));
    expect(teamStarterRating(team())).toBeCloseTo(before + 2, 5);
    // Camp weeks keep it; the coach's first game uses it up
    const firstGame = Math.min(...seasonSchedule.filter((g) => g.homeTeamId === userTeamId || g.awayTeamId === userTeamId).map((g) => g.week));
    useGameStore.setState({ currentWeek: firstGame - 1 });
    useGameStore.getState().advanceWeek();
    expect(team().fridayEdge).toBe(2);
    useGameStore.getState().advanceWeek();
    expect(team().fridayEdge ?? 0).toBe(0);
  });
});

describe('Whistleblower exposure', () => {
  // How a risky or corrupt call comes back now: src/sim/tests/billyMartin.test.ts (the Billy Martin rule)
  it('gives every dilemma its own story, naming the player only when there is one', () => {
    const [team] = generateDistrictTeams();
    team.roster.slice(0, 3).forEach((p) => (p.academics.gpa = 2.1));
    const subject = team.roster.find((p) => p.depthChartTier === 1)!;
    TEMPLATES.forEach((t) => {
      const text = EXPOSURES[t.id];
      expect({ id: t.id, hasStory: !!text }).toEqual({ id: t.id, hasStory: true });
      const aboutPlayer = !!t.build(team, 12, subject, t.coach?.(fullStaff)).involvedPlayerId;
      const namesPlayer = `${text.headline} ${text.story}`.includes('{player}');
      expect({ id: t.id, namesPlayer: namesPlayer && !aboutPlayer }).toEqual({ id: t.id, namesPlayer: false });
    });
    const filled = exposureNews({ templateId: 'GRADE_CRISIS', title: 'Midterm Grade Crisis', year: 2026, week: 9, tier: 'CORRUPT', playerName: 'Jordan Hill' }, 'Westlake');
    expect(filled.headline).toBe('Grade Changes Questioned at Westlake');
    expect(filled.content).toContain("Jordan Hill's grades");
    // A retired dilemma from an older save still gets a story
    expect(exposureNews({ templateId: 'LIGHTNING_DELAY', title: 'Lightning on Game Night', year: 2026, week: 9, tier: 'RISKY' }, 'Westlake').headline).toBe(
      'State Association Opens Inquiry Into Westlake Football'
    );
  });

  it('records the call and the player when a decision is made', () => {
    useGameStore.getState().startNewSeason();
    const { userTeamId } = useGameStore.getState();
    const player = useGameStore.getState().districtTeams.find((t) => t.id === userTeamId)!.roster[0];
    useGameStore.setState({ activeDilemma: { id: 'd', templateId: 'GRADE_CRISIS', title: 'Midterm Grade Crisis', scenario: '', weekTriggered: 1, involvedPlayerId: player.id, choices: [] } });
    useGameStore.getState().resolveDilemma({ ...choice({}), label: 'Assign Emergency Study Hall' });
    const record = useGameStore.getState().dilemmaLog.at(-1)!;
    expect(record.choiceLabel).toBe('Assign Emergency Study Hall');
    expect(record.playerName).toBe(`${player.firstName} ${player.lastName}`);
  });
});

describe('Study hall through dilemmas', () => {
  it('raises GPAs and restores eligibility at 2.0', () => {
    const [team] = generateDistrictTeams();
    const [a, b] = team.roster;
    a.academics.gpa = 1.8;
    a.academics.isEligible = false;
    b.academics.gpa = 2.2;
    executeDilemmaDecision(team, choice({ gpaChanges: [{ playerId: a.id, amount: 0.4 }, { playerId: b.id, amount: 0.4 }] }));
    expect(a.academics.gpa).toBe(2.2);
    expect(a.academics.isEligible).toBe(true);
    expect(b.academics.gpa).toBe(2.6);
  });

  it('flags the roster when several players are close to failing, between report cards', () => {
    const [team] = generateDistrictTeams();
    const template = TEMPLATES.find((t) => t.id === 'TEAM_GRADES')!;
    team.roster.forEach((p) => (p.academics.gpa = 3.0));
    expect(template.appliesTo(team, 10)).toBeNull();
    team.roster.slice(0, 3).forEach((p) => (p.academics.gpa = 2.1));
    expect(template.appliesTo(team, 9)).toBeNull(); // report card week itself
    expect(template.appliesTo(team, 10)).toBe(true);
    expect(template.appliesTo(team, 4)).toBeNull(); // no midterms in pre season
    const studyHall = template.build(team, 10).choices.find((c) => c.id === 'opt_study_hall')!;
    expect(studyHall.impact.gpaChanges).toHaveLength(3);
  });
});

describe('Dilemma timing', () => {
  // Summer (weeks 1-4) and the off season have no games: a suspension, a benching or a playing-time promise means nothing
  const noGameWeeks = [1, 2, 3, 4, 25, 26, 27, 28];
  // Pre-season paperwork is about being cleared before the opener: its hold is served in the first games
  const allowedBeforeCamp = ['ELIGIBILITY_PAPERWORK'];
  const aboutGames = (impact: DilemmaChoice['impact'], text: string) =>
    !!impact.sidelinePlayer || !!impact.playerAvailabilityOverride || !!impact.promoteToStarterPlayerId || /playing time|starting (job|unit|spot|lineup)|on the bench/i.test(text);

  it('never offers choices about games, playing time or suspensions when no games are coming', () => {
    const offenders = new Set<string>();
    for (let round = 0; round < 25; round++) {
      const team = generateDistrictTeams()[0];
      team.roster.forEach((p, i) => {
        if (i % 7 === 0) p.parent.archetype = 'HELICOPTER';
        if (i % 7 === 1) p.parent.archetype = 'DEMANDING_BOOSTER';
      });
      for (const week of noGameWeeks) {
        for (const t of TEMPLATES) {
          if (allowedBeforeCamp.includes(t.id)) continue;
          const who = t.appliesTo(team, week);
          if (!who) continue;
          const d = t.build(team, week, who === true ? undefined : who, t.coach?.(fullStaff));
          if (d.choices.some((c) => aboutGames(c.impact, `${c.label} ${c.description}`))) offenders.add(`${t.id} (week ${week})`);
        }
      }
    }
    expect([...offenders]).toEqual([]);
  });
});

