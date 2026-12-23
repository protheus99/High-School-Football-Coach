import { rulesForLeague } from '../sim/leagueRules';
import React, { useEffect, useState } from 'react';
import { useGameStore } from '../store/gameStore';
import { track } from '../services/analytics';
import { moment } from '../services/analyticsParams';

import { OffensiveScheme } from '../types/game';
import { PreGameStrategyModal, PregameSpeech } from './PreGameStrategyModal';
import { Sheet } from './ui/Sheet';
import { AgendaTab, WeeklyAgenda } from './WeeklyAgenda';
import { StaffWindowCard } from './StaffWindowCard';
import { CoachWorldHubCard } from './CoachWorldHubCard';
import { HubTeamBanner } from './HubTeamBanner';
import { WeekStarsCards } from './WeekStarsCards';
import { needsSettling } from '../sim/staffContracts';
import { getSeasonPhase, SEASON_PHASE_LABELS } from '../sim/scheduleEngine';
import { getUserMatchup } from '../sim/userMatchup';
import { finalGameState } from '../sim/finalGameState';
import { PostGameFlow } from './PostGameFlow';
import { HighlightReel } from './HighlightReel';
import { PepRallyCard } from './PepRallyCard';
import { rivalryFor } from '../sim/rivalryEngine';
import { liveClockLabel, lockKey } from '../sim/gameLock';
import { gradesNeedReview } from '../sim/advanceGate';
import { benchNote, isCoachBenched } from '../sim/billyMartin';

import type { DefensiveFocus } from '../sim/gamePlan';

export const DashboardView: React.FC<{
  onLaunchGame: (focus: DefensiveFocus, offensiveScheme: OffensiveScheme, speech?: PregameSpeech) => void;
  onResumeGame: () => void;
  onNavigate: (tab: AgendaTab) => void;
  advanceRequest?: number; // the top bar's Advance, while something blocks the week: this screen takes it from here
  onAdvanceHandled?: () => void;
}> = ({ onLaunchGame, onResumeGame, onNavigate, advanceRequest = 0, onAdvanceHandled }) => {
  const { currentWeek, currentYear, districtTeams, leagueTeams, league, seasonSchedule, playoffBracket, userTeamId, advanceWeek, nationalLeagues, activeDilemma, coachingStaff, careerKey, playedGames, lockNotice } =
    useGameStore();
  const [showPreGameModal, setShowPreGameModal] = useState(false);
  const [showSimWarning, setShowSimWarning] = useState(false);
  // After a game: the recap, game ball and press of a simmed one (or the recap alone, reopened from the card)
  const postGame = useGameStore((s) => s.postGame);
  const simUserGame = useGameStore((s) => s.simUserGame);
  const finishPostGame = useGameStore((s) => s.finishPostGame);
  const boxScores = useGameStore((s) => s.almanac.games);
  const weekReel = useGameStore((s) => s.weekReel);
  const [reelOpen, setReelOpen] = useState(false);
  const pepRally = useGameStore((s) => s.pepRally);
  const holdPepRally = useGameStore((s) => s.holdPepRally);
  const pendingPost = !!postGame && postGame.year === currentYear && postGame.week === currentWeek;
  const [recapOpen, setRecapOpen] = useState(pendingPost);
  // A suspended coach's games are coached by his coordinator: simulated only
  const coachBench = useGameStore((s) => s.coachBench);
  const benched = isCoachBenched(coachBench, currentYear) ? benchNote(coachBench, currentYear) : undefined;
  const gradesBlocked = gradesNeedReview(useGameStore.getState());

  const userTeam = districtTeams.find((t) => t.id === userTeamId);
  const game = getUserMatchup({ currentWeek, seasonSchedule, leagueTeams, userTeamId, playoffBracket, nationalLeagues });
  const isHome = game?.home.id === userTeamId;
  const opponent = game && (isHome ? game.away : game.home);
  const isPlayed = game?.isPlayed ?? false;
  const userScore = isHome ? game?.homeScore : game?.awayScore;
  const opponentScore = isHome ? game?.awayScore : game?.homeScore;
  // A game counts once it kicks off: one in progress (from before a load, or a closed browser) can only be resumed,
  // and one already played in this career has its final put back
  const written = careerKey && opponent ? playedGames[lockKey(careerKey, currentYear, currentWeek, opponent.id)] : undefined;
  const inProgress = !isPlayed && written?.status === 'LIVE' ? written : undefined;
  const resultStands = isPlayed && lockNotice?.year === currentYear && lockNotice.week === currentWeek;

  const myBox = boxScores.find((g) => g.y === currentYear && g.w === currentWeek && (g.home.id === userTeamId || g.away.id === userTeamId));
  const clips = weekReel?.year === currentYear && weekReel.week === currentWeek ? weekReel.clips : [];
  const simGame = () => {
    if (simUserGame()) setRecapOpen(true);
  };

  // No moving on with a decision open: every way forward takes the coach to the dilemma instead (lit up for a moment)
  const goToDecision = () => {
    const card = document.getElementById('agenda-dilemma');
    if (!card) return;
    card.scrollIntoView({ block: 'start' });
    card.classList.remove('agenda-flash');
    void card.offsetWidth; // restart the glow if it's still running
    card.classList.add('agenda-flash');
  };
  // The top bar's Advance on another screen, with something blocking: the same as Advance here. A moment later, so
  // the new screen's jump to the top (checked again at 150 ms) doesn't scroll the decision back out of sight
  useEffect(() => {
    if (!advanceRequest) return;
    const t = setTimeout(() => {
      onAdvanceHandled?.();
      handleAdvanceWeek();
    }, 200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [advanceRequest]);

  if (!userTeam) return <div>Loading Program Dashboard...</div>;
  const staffDue = coachingStaff.some((c) => needsSettling(c, currentWeek, currentYear));

  // Skipping an unplayed game auto-simulates it, so confirm first
  // Starters who could be ineligible: Team › Grades first (opening it is the week's review)
  function handleAdvanceWeek() {
    if (activeDilemma) goToDecision();
    else if (gradesBlocked) onNavigate('GRADES');
    else if (game && opponent && !isPlayed) setShowSimWarning(true);
    else if (pendingPost) setRecapOpen(true); // the game ball and press of a simmed game still count
    else advanceWeek();
  }
  const handleSimGame = () => (activeDilemma ? goToDecision() : gradesBlocked ? onNavigate('GRADES') : simGame());
  // What the coach does with this week's game: play it, sim it, resume it, or not yet
  const gameChoice = (choice: 'play' | 'sim' | 'resume' | 'cancel', from: 'hub' | 'warning' | 'preview') => track('game_choice', { choice, from, ...moment(useGameStore.getState()) });

  return (
    <div className="ui-screen" style={{ maxWidth: '1000px' }}>
      {showSimWarning && opponent && inProgress && (
        <Sheet
          title="Game in progress"
          onClose={() => setShowSimWarning(false)}
          footer={
            <div className="ui-stack">
              <button
                className="ui-btn ui-btn-primary"
                onClick={() => {
                  gameChoice('resume', 'warning');
                  setShowSimWarning(false);
                  onResumeGame();
                }}
              >
                ▶ Resume Game
              </button>
              <button
                className="ui-btn"
                onClick={() => {
                  gameChoice('cancel', 'warning');
                  setShowSimWarning(false);
                }}
              >
                Cancel
              </button>
            </div>
          }
        >
          <p style={{ margin: 0, fontSize: '15px', color: '#475569' }}>
            This week&apos;s game {isHome ? 'vs' : 'at'} <strong>{opponent.name}</strong> already kicked off. A game counts once it kicks off, so finish it
            before moving on.
          </p>
        </Sheet>
      )}
      {showSimWarning && opponent && !inProgress && (
        <Sheet
          title="Game not played yet"
          onClose={() => setShowSimWarning(false)}
          footer={
            <div className="ui-stack">
              {!benched && (
                <button
                  className="ui-btn ui-btn-primary"
                  onClick={() => {
                    gameChoice('play', 'warning');
                    setShowSimWarning(false);
                    setShowPreGameModal(true);
                  }}
                >
                  🏈 Play the Game
                </button>
              )}
              <button
                className="ui-btn ui-btn-dark"
                onClick={() => {
                  gameChoice('sim', 'warning');
                  setShowSimWarning(false);
                  simGame();
                }}
              >
                ⏩ Sim Game
              </button>
              <button
                className="ui-btn"
                onClick={() => {
                  gameChoice('cancel', 'warning');
                  setShowSimWarning(false);
                }}
              >
                Cancel
              </button>
            </div>
          }
        >
          <p style={{ margin: 0, fontSize: '15px', color: '#475569' }}>
            You haven&apos;t played this week&apos;s game {isHome ? 'vs' : 'at'} <strong>{opponent.name}</strong>. Play it, or sim it: the result
            counts, and you still pick the game ball and talk to the press.
          </p>
        </Sheet>
      )}

      {recapOpen && isPlayed && opponent && game && myBox && (
        <PostGameFlow
          game={finalGameState(
            game.gameId,
            game.home,
            game.away,
            game.homeScore!,
            game.awayScore!,
            // from the saved box score: there as soon as the save is, unlike the games written down beside it
            Object.fromEntries(myBox.lines.map((l) => [l[0], l[5]])),
            pendingPost ? postGame.hurt : []
          )}
          box={myBox}
          clips={myBox.sim === 1 ? [] : clips}
          userTeamId={userTeamId}
          sim={myBox.sim === 1}
          viewOnly={!pendingPost}
          onDone={() => {
            finishPostGame();
            setRecapOpen(false);
          }}
        />
      )}

      {reelOpen && game && clips.length > 0 && (
        <Sheet
          title="🎬 Highlights"
          onClose={() => setReelOpen(false)}
          footer={
            <button className="ui-btn ui-btn-primary ui-btn-block" style={{ minHeight: '50px' }} onClick={() => setReelOpen(false)}>
              Return
            </button>
          }
        >
          <HighlightReel clips={clips} home={game.home} away={game.away} height={300} />
          <div style={{ marginTop: '8px' }}>
            {clips.map((c, i) => (
              <div key={c.event.playId} style={{ padding: '4px 0', borderTop: '1px solid #E2E8F0', fontSize: '12.5px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {i + 1}. {c.event.textCommentary}
              </div>
            ))}
          </div>
        </Sheet>
      )}

      {showPreGameModal && opponent && !benched && (
        <PreGameStrategyModal
          userTeam={userTeam}
          opponentTeam={opponent}
          forecast={{ weather: 'CLEAR', temp: 68, wind: 8 }}
          simBlocked={activeDilemma ? 'Answer the decision on the Hub first, then sim.' : gradesBlocked ? 'Review grades on Team › Grades first, then sim.' : undefined}
          onSim={() => {
            gameChoice('sim', 'preview');
            setShowPreGameModal(false);
            handleSimGame();
          }}
          onKickoff={(strategy) => {
            setShowPreGameModal(false);
            onLaunchGame(strategy.focusTarget, strategy.selectedOffScheme, strategy.speech);
          }}
          onCancel={() => setShowPreGameModal(false)}
        />
      )}

      {/* The team: its name, record and national top 25 rank, on its own color (Advance is in the top bar, on every screen) */}
      <HubTeamBanner team={userTeam} />

      {/* Staff contracts waiting on the coach come first; otherwise the staff's status follows the week's to-do list */}
      {staffDue && <StaffWindowCard onOpenStaff={() => onNavigate('STAFF')} />}

      {/* Rivalry week: the pep rally, before the game */}
      {game && opponent && !isPlayed && !inProgress && rivalryFor(userTeam, opponent) && (
        <PepRallyCard
          rivalryName={rivalryFor(userTeam, opponent)!.name}
          done={pepRally?.year === currentYear && pepRally.week === currentWeek ? pepRally.choice : undefined}
          coachPoints={useGameStore.getState().coachPoints}
          onHold={holdPepRally}
        />
      )}

      {/* This week's to-do list: quick decisions and links */}
      <WeeklyAgenda
        game={
          game && opponent
            ? {
                opponent,
                isHome,
                isPlayed,
                isPlayoff: game.isPlayoff,
                label: game.isPlayoff ? game.label : undefined,
                result: isPlayed ? `${userScore! > opponentScore! ? 'Won' : 'Lost'} ${userScore}-${opponentScore} ${isHome ? 'vs' : 'at'} ${opponent.name}` : undefined,
                resultStands,
                onRecap: isPlayed && myBox ? () => setRecapOpen(true) : undefined,
                onHighlights: isPlayed && clips.length > 0 ? () => setReelOpen(true) : undefined,
                benched,
                inProgress: inProgress && {
                  userScore: isHome ? inProgress.homeScore : inProgress.awayScore,
                  opponentScore: isHome ? inProgress.awayScore : inProgress.homeScore,
                  clock: liveClockLabel(inProgress)
                }
              }
            : null
        }
        onPlayGame={() => {
          gameChoice('play', 'hub');
          setShowPreGameModal(true);
        }}
        onResumeGame={() => {
          gameChoice('resume', 'hub');
          onResumeGame();
        }}
        onAutoSim={() => {
          gameChoice('sim', 'hub');
          handleSimGame();
        }}
        onAdvanceWeek={handleAdvanceWeek}
        onNavigate={onNavigate}
        phaseLabel={SEASON_PHASE_LABELS[getSeasonPhase(currentWeek)].replace('District', rulesForLeague(league).districtLabel)}
      />
      {!staffDue && <StaffWindowCard onOpenStaff={() => onNavigate('STAFF')} />}
      <CoachWorldHubCard opponentId={game && opponent && !isPlayed ? opponent.id : undefined} />
      <WeekStarsCards />

    </div>
  );
};

