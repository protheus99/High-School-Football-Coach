import React, { useEffect, useState } from 'react';
import type { GameSimulationState } from '../types/game';
import { useGameStore } from '../store/gameStore';
import { buildBoxScore } from '../sim/boxScoreWriter';
import type { BoxScore } from '../sim/almanac';
import { GameBallCandidate, gameBallCandidates } from '../sim/postGame';
import { PressAnswer, PressQuestion, buildPressContext, pickPressQuestion } from '../sim/pressConference';
import { gameStakes, pregameSituation } from '../sim/talkPicker';
import { isTrophyName, rivalryFor } from '../sim/rivalryEngine';
import { findUserNode, bracketRoundLabel } from '../sim/playoffEngine';
import { leaguePlayoffRace, rulesForLeague } from '../sim/leagueRules';
import { GameRecap } from './GameRecap';
import { recordFalls } from '../sim/recordFalls';
import { GameBallSheet, PressConferenceSheet } from './PostGameSheets';
import { PostGameBoxScoreModal } from './PostGameBoxScoreModal';
import { HighlightReel } from './HighlightReel';
import { Highlight, pickHighlights } from '../sim/highlights';

interface PostGameFlowProps {
  game: GameSimulationState; // the finished game (a simmed one is made from its final, with no plays)
  userTeamId: string;
  sim?: boolean;
  changedPlanAtHalftime?: boolean;
  viewOnly?: boolean; // the recap alone, reopened from the Hub
  box?: BoxScore; // a saved box score (the reopened recap has no plays to build one from)
  clips?: Highlight[]; // the saved highlights, for a recap with no plays
  shown?: Record<string, string>; // the plays the live field showed, read as the reel plays
  onDone: () => void;
}

/** After a game, played or simmed: the recap, the game ball, then the press conference. */
export const PostGameFlow: React.FC<PostGameFlowProps> = ({ game, userTeamId, sim = false, changedPlanAtHalftime = false, viewOnly = false, box: saved, clips: savedClips, shown, onDone }) => {
  const [step, setStep] = useState<'RECAP' | 'GAME_BALL' | 'PRESS'>('RECAP');
  const [showBoxScore, setShowBoxScore] = useState(false);
  const [question, setQuestion] = useState<PressQuestion | null>(null);
  const userTeam = useGameStore((s) => s.districtTeams.find((t) => t.id === userTeamId));
  const [box] = useState(() => {
    if (saved) return saved;
    const s = useGameStore.getState();
    return buildBoxScore({
      year: s.currentYear,
      week: s.currentWeek,
      kind: 'N', // the recap doesn't say which kind of game it was
      home: game.homeTeam,
      away: game.awayTeam,
      homeScore: game.homeScore,
      awayScore: game.awayScore,
      lines: game.playerGameStats ?? {},
      events: sim ? undefined : game.eventLog,
      weather: game.weather,
      overtime: game.overtime?.period
    });
  });
  // Records passed in this game. A played game is not in the season totals yet; a simmed or reopened one already is
  const [records] = useState(() => {
    const { almanac, currentYear } = useGameStore.getState();
    const mine = box.home.id === userTeamId ? 'home' : 'away';
    const lines = new Map(box.lines.filter((l) => l[4] === mine).map((l) => [l[0], l[5]]));
    return recordFalls(
      almanac.records,
      currentYear,
      (userTeam?.roster ?? []).map((p) => {
        const line = lines.get(p.id);
        if (!line || !(sim || viewOnly)) return { player: p, now: line };
        const stats = { ...p.stats };
        (Object.keys(line) as (keyof typeof line)[]).forEach((k) => ((stats[k] as number) -= (line[k] as number) ?? 0));
        return { player: { ...p, stats }, now: line };
      })
    );
  });
  // The candidates are read once: the game ball's own +1 must not reorder them
  const [candidates] = useState<GameBallCandidate[]>(() => (userTeam ? gameBallCandidates(game, userTeam) : []));

  // The reel stays put over all three steps and keeps playing
  const [clips] = useState<Highlight[]>(() => savedClips ?? (sim ? [] : pickHighlights(game.eventLog, game.clips)));
  const reel = clips.length > 0;
  useEffect(() => {
    if (!reel) return;
    document.body.classList.add('has-post-reel');
    return () => document.body.classList.remove('has-post-reel');
  }, [reel]);

  const userSide = game.homeTeam.id === userTeamId ? 'home' : 'away';
  const ours = userSide === 'home' ? game.homeScore : game.awayScore;
  const theirs = userSide === 'home' ? game.awayScore : game.homeScore;
  const opponent = userSide === 'home' ? game.awayTeam : game.homeTeam;

  const askPress = (gameBall?: GameBallCandidate) => {
    const s = useGameStore.getState();
    const team = s.districtTeams.find((t) => t.id === userTeamId);
    if (!team) return onDone();
    // The season around the game: the big nights, ranks before kickoff, the rivalry, the playoff round
    const stakes = gameStakes(s);
    const situation = stakes ? pregameSituation(s, stakes, game.weather) : undefined;
    const rivalry = rivalryFor(team, opponent, s.rivalryLog);
    const bracket = s.playoffBracket;
    const node = bracket ? findUserNode(bracket, userTeamId) : undefined;
    const roundLabels = rulesForLeague(s.league ?? undefined).playoffs.roundLabels;
    const context = buildPressContext({
      game,
      team,
      userTeamId,
      week: s.currentWeek,
      season: {
        schedule: [...s.seasonSchedule, ...s.interstateGames],
        teams: s.leagueTeams,
        districtTeams: s.districtTeams,
        finishSpots: leaguePlayoffRace(s.league ?? undefined).finishSpots,
        ourRank: situation?.ourRank ?? null,
        theirRank: situation?.theirRank ?? null,
        favored: situation?.favored ?? 0,
        rivalry: rivalry ? { name: rivalry.name, trophy: isTrophyName(rivalry.name) } : undefined,
        homecoming: !!stakes?.homecoming,
        seniorNight: !!stakes?.seniorNight,
        firstSeasonHere: s.career?.startedYear === s.currentYear,
        playoffRound: bracket && node ? bracketRoundLabel(bracket, bracket.currentRoundIndex, roundLabels) : undefined,
        nextRound: bracket && node ? bracketRoundLabel(bracket, bracket.currentRoundIndex + 1, roundLabels) : undefined,
        titleGame: !!bracket && !!node && bracket.currentRoundIndex === node.division.rounds.length - 1
      },
      gameBall: gameBall && team.roster.find((p) => p.id === gameBall.player.id),
      gameBallLine: gameBall?.line,
      changedPlanAtHalftime
    });
    const next = pickPressQuestion(context, s.pressLog, s.currentYear);
    if (!next) return onDone();
    setQuestion(next);
    setStep('PRESS');
  };
  const awardBall = (c: GameBallCandidate) => {
    useGameStore.getState().awardGameBall(c.player.id, { opponentName: opponent.name, won: ours > theirs, score: `${ours}-${theirs}`, line: c.line });
    askPress(c);
  };
  const answerPress = (answer: PressAnswer | null) => {
    if (question) useGameStore.getState().answerPress(question, answer);
    onDone();
  };
  const toBall = () => (candidates.length > 0 ? setStep('GAME_BALL') : askPress());

  const body = () => {
  if (step === 'GAME_BALL')
      return (
        <GameBallSheet
          candidates={candidates}
          headline={`Final · ${game.awayTeam.name} ${game.awayScore}, ${game.homeTeam.name} ${game.homeScore}${game.overtime ? ' (OT)' : ''}`}
          year={useGameStore.getState().currentYear}
          onAward={awardBall}
        />
      );
    if (step === 'PRESS' && question) return <PressConferenceSheet question={question} onAnswer={answerPress} />;
    return (
      <>
        <GameRecap
          box={box}
          userSide={userSide}
          hurt={game.hurt ?? []}
          steps={!viewOnly}
          nextLabel={viewOnly ? 'Back to the Hub' : 'Award the game ball ›'}
          onNext={viewOnly ? onDone : toBall}
          onBoxScore={sim ? undefined : () => setShowBoxScore(true)}
          records={records}
        />
        {showBoxScore && <PostGameBoxScoreModal gameState={game} closeLabel="Back to the recap" aroundTheState onClose={() => setShowBoxScore(false)} />}
      </>
    );
  };
  return (
    <>
      {reel && (
        <div className="post-reel">
          <HighlightReel clips={clips} home={game.homeTeam} away={game.awayTeam} height={150} shown={shown} loop />
        </div>
      )}
      {body()}
    </>
  );
};
