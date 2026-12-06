import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import type {
  AppScreen,
  AppTheme,
  CalibrationProfile,
  CareerStageId,
  Difficulty,
  GestureNumber,
  HandStyleId,
  MatchRulesConfig,
  MatchState,
  PersistedAppData,
  PlayerProfile,
  PlayerSettings,
} from './types';
import {
  applyCompletedMatchToData,
  createDefaultPersistedData,
  loadAppDataWithReport,
  recoverAppDataFromIndexedDbIfNeeded,
  saveAppData,
} from './storage/localStore';
import { clearIndexedDbData } from './storage/indexedDbStore';
import { claimDailyChallengeReward } from './challenges/dailyChallenges';
import { unlockHandStyle } from './career/progression';
import { restartTournament } from './career/careerData';
import { soundService } from './services/soundService';
import { speechService } from './services/speechService';
import { hapticsService } from './services/hapticsService';
import { analyticsService } from './services/analyticsService';
import { usePwaInstall } from './pwa/usePwaInstall';
import {
  exitAndroidApp,
  subscribeAndroidBackButton,
} from './platform/androidPlatform';
import { AppErrorBoundary } from './components/common/AppErrorBoundary';
import { AppHeader } from './components/common/AppHeader';
import { ConfirmDialog } from './components/common/ConfirmDialog';
import { PwaStatusBanner } from './components/common/PwaStatusBanner';
import { OnboardingModal } from './components/onboarding/OnboardingModal';
import { HomeScreen } from './components/home/HomeScreen';
import { MatchSetupScreen } from './components/match/MatchSetupScreen';
import { MatchScreen } from './components/match/MatchScreen';
import { MatchResultScreen } from './components/results/MatchResultScreen';

const PracticeScreen = lazy(() =>
  import('./components/practice/PracticeScreen').then((m) => ({ default: m.PracticeScreen }))
);
const StatisticsScreen = lazy(() =>
  import('./components/statistics/StatisticsScreen').then((m) => ({ default: m.StatisticsScreen }))
);
const SettingsScreen = lazy(() =>
  import('./components/settings/SettingsScreen').then((m) => ({ default: m.SettingsScreen }))
);
const DailyChallengesScreen = lazy(() =>
  import('./components/challenges/DailyChallengesScreen').then((m) => ({
    default: m.DailyChallengesScreen,
  }))
);
const CareerScreen = lazy(() =>
  import('./components/career/CareerScreen').then((m) => ({ default: m.CareerScreen }))
);
const MultiplayerRoomScreen = lazy(
  () => import('./components/multiplayer/MultiplayerRoomScreen')
);

export const App: React.FC = () => {
  const [initialLoadReport] = useState(() => loadAppDataWithReport());
  const [appData, setAppData] = useState<PersistedAppData>(initialLoadReport.data);
  const [persistenceNotice, setPersistenceNotice] = useState<string | null>(() => {
    if (initialLoadReport.futureSchemaDetected) {
      return 'Newer save data version detected on this device. Local saving is paused so newer progress is never overwritten.';
    }
    return null;
  });
  const [showOnboarding, setShowOnboarding] = useState<boolean>(
    () => !initialLoadReport.data.onboardingCompleted
  );
  const [pendingLeaveTarget, setPendingLeaveTarget] = useState<AppScreen | 'EXIT_APP' | null>(null);
  const [initialInviteRoom] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const code = new URLSearchParams(window.location.search).get('room');
    return code ? code.trim().toUpperCase() : null;
  });
  const [screen, setScreen] = useState<AppScreen>(() =>
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('room')
      ? 'MULTIPLAYER'
      : 'HOME'
  );
  const pwa = usePwaInstall();

  const [activeMatchConfig, setActiveMatchConfig] = useState<{
    key: number;
    difficulty: Difficulty;
    config: MatchRulesConfig;
    useManualMode: boolean;
    careerStageId?: CareerStageId | null;
    tournamentId?: string | null;
  }>({
    key: 1,
    difficulty: appData.settings.defaultDifficulty,
    config: appData.settings.defaultRules,
    useManualMode: appData.settings.manualFallbackEnabled,
    careerStageId: null,
    tournamentId: null,
  });

  const [lastCompletedMatch, setLastCompletedMatch] = useState<MatchState | null>(null);

  useEffect(() => {
    analyticsService.track('app_opened');
  }, []);

  useEffect(() => {
    if (initialLoadReport.futureSchemaDetected) return;
    let active = true;
    void recoverAppDataFromIndexedDbIfNeeded(appData).then((recovered) => {
      if (!active || !recovered) return;
      setAppData(recovered);
      setShowOnboarding(!recovered.onboardingCompleted);
      setPersistenceNotice('Restored your saved career and match history from local IndexedDB backup.');
    });
    return () => {
      active = false;
    };
    // Run recovery check once on mount against initial state
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    saveAppData(appData, undefined, {
      skipIfFutureSchemaLocked: initialLoadReport.futureSchemaDetected,
    });
  }, [appData, initialLoadReport.futureSchemaDetected]);

  const navigateSafe = useCallback(
    (next: AppScreen) => {
      if (next === screen) return;
      if (screen === 'MATCH' || screen === 'MULTIPLAYER') {
        setPendingLeaveTarget(next);
        return;
      }
      setScreen(next);
    },
    [screen]
  );

  // Android hardware / gesture back button handler
  useEffect(() => {
    return subscribeAndroidBackButton(() => {
      if (showOnboarding) {
        setShowOnboarding(false);
        setAppData((prev) => ({ ...prev, onboardingCompleted: true }));
        return;
      }
      if (pendingLeaveTarget !== null) {
        setPendingLeaveTarget(null);
        return;
      }
      if (screen === 'MATCH' || screen === 'MULTIPLAYER') {
        setPendingLeaveTarget('HOME');
        return;
      }
      if (screen === 'MATCH_SETUP') {
        setScreen('HOME');
        return;
      }
      if (screen !== 'HOME') {
        setScreen('HOME');
        return;
      }
      void exitAndroidApp();
    });
  }, [pendingLeaveTarget, screen, showOnboarding]);

  const completeOnboarding = useCallback((destination?: AppScreen) => {
    setShowOnboarding(false);
    setAppData((prev) => ({ ...prev, onboardingCompleted: true }));
    if (destination) {
      setScreen(destination);
    }
  }, []);

  useEffect(() => {
    soundService.configure(appData.settings.soundEnabled, appData.settings.soundVolume);
  }, [appData.settings.soundEnabled, appData.settings.soundVolume]);

  useEffect(() => {
    speechService.configure({
      spokenCountdown: appData.settings.spokenCountdown,
      voiceCommentary: appData.settings.voiceCommentary,
    });
  }, [appData.settings.spokenCountdown, appData.settings.voiceCommentary]);

  useEffect(() => {
    hapticsService.configure({
      hapticsEnabled: appData.settings.hapticsEnabled,
      reducedMotion: appData.settings.reducedMotion,
    });
  }, [appData.settings.hapticsEnabled, appData.settings.reducedMotion]);

  useEffect(() => {
    document.documentElement.dataset.theme = appData.settings.theme ?? 'NIGHT_STADIUM';
  }, [appData.settings.theme]);

  useEffect(() => {
    document.documentElement.dataset.highContrast = appData.settings.highContrast
      ? 'true'
      : 'false';
  }, [appData.settings.highContrast]);

  const handleSelectTheme = useCallback((theme: AppTheme) => {
    analyticsService.track('settings_changed', { theme });
    setAppData((prev) => ({
      ...prev,
      settings: { ...prev.settings, theme },
    }));
  }, []);

  const updateProfile = useCallback((profile: PlayerProfile) => {
    setAppData((prev) => ({ ...prev, profile }));
  }, []);

  const updateSettings = useCallback((settings: PlayerSettings) => {
    analyticsService.track('settings_changed');
    setAppData((prev) => ({ ...prev, settings }));
  }, []);

  const updateCalibration = useCallback((calibration: CalibrationProfile) => {
    setAppData((prev) => ({ ...prev, calibration }));
  }, []);

  const handleToggleSound = useCallback(() => {
    setAppData((prev) => ({
      ...prev,
      settings: { ...prev.settings, soundEnabled: !prev.settings.soundEnabled },
    }));
  }, []);

  const handleStartMatch = useCallback(
    (params: {
      difficulty: Difficulty;
      config: MatchRulesConfig;
      useManualMode: boolean;
      careerStageId?: CareerStageId | null;
      tournamentId?: string | null;
    }) => {
      setActiveMatchConfig((prev) => ({
        key: prev.key + 1,
        difficulty: params.difficulty,
        config: params.config,
        useManualMode: params.useManualMode,
        careerStageId: params.careerStageId ?? null,
        tournamentId: params.tournamentId ?? null,
      }));
      setScreen('MATCH');
    },
    []
  );

  const handleMatchFinished = useCallback(
    (params: {
      match: MatchState;
      gestureAttempts: number;
      gestureSuccesses: number;
    }) => {
      const { match, gestureAttempts, gestureSuccesses } = params;
      setLastCompletedMatch(match);

      if (match.result) {
        const numberCounts: Partial<Record<GestureNumber, number>> = {};
        for (const inn of match.innings) {
          if (inn.battingSide === 'PLAYER') {
            for (const b of inn.balls) {
              if (b.outcome === 'RUNS' && b.batterChoice !== null) {
                numberCounts[b.batterChoice] = (numberCounts[b.batterChoice] ?? 0) + 1;
              }
            }
          }
        }

        const firstRole =
          match.innings[0]?.battingSide === 'PLAYER' ? 'BAT' : 'BOWL';

        setAppData((prev) =>
          applyCompletedMatchToData(prev, {
            matchId: match.matchId,
            difficulty: match.difficulty,
            config: match.config,
            result: match.result!,
            playerFirstRole: firstRole,
            playerScoringNumberCounts: numberCounts,
            gestureAttempts,
            gestureSuccesses,
            careerStageId: activeMatchConfig.careerStageId,
            tournamentId: activeMatchConfig.tournamentId,
          })
        );
      }

      setScreen('RESULTS');
    },
    [activeMatchConfig.careerStageId, activeMatchConfig.tournamentId]
  );

  const handlePlayAgain = useCallback(() => {
    analyticsService.track('rematch_started');
    setActiveMatchConfig((prev) => ({ ...prev, key: prev.key + 1 }));
    setScreen('MATCH');
  }, []);

  const handleClaimChallenge = useCallback((challengeId: string) => {
    setAppData((prev) => {
      const res = claimDailyChallengeReward({
        challenges: prev.dailyChallenges,
        progression: prev.progression,
        challengeId,
      });
      if (!res.claimed) return prev;
      return {
        ...prev,
        dailyChallenges: res.challenges,
        progression: res.progression,
      };
    });
  }, []);

  const handleUnlockHandStyle = useCallback((styleId: HandStyleId) => {
    setAppData((prev) => {
      const res = unlockHandStyle(prev.progression, styleId);
      if (!res.ok) return prev;
      return {
        ...prev,
        progression: res.progression,
        settings: { ...prev.settings, handStyle: styleId },
      };
    });
  }, []);

  const handleEquipHandStyle = useCallback((styleId: HandStyleId) => {
    setAppData((prev) => {
      if (!prev.progression.unlockedHandStyles.includes(styleId)) return prev;
      return {
        ...prev,
        settings: { ...prev.settings, handStyle: styleId },
      };
    });
  }, []);

  const handleRestartTournament = useCallback((tournamentId: string) => {
    setAppData((prev) => ({
      ...prev,
      career: restartTournament(prev.career, tournamentId),
    }));
  }, []);

  const handleResetStats = useCallback(() => {
    void clearIndexedDbData();
    setAppData((prev) => {
      const fresh = createDefaultPersistedData();
      return {
        ...prev,
        statistics: fresh.statistics,
        matchHistory: [],
        calibration: fresh.calibration,
        dailyChallenges: fresh.dailyChallenges,
        progression: fresh.progression,
        career: fresh.career,
      };
    });
  }, []);

  const rootClasses = [
    'min-h-dvh flex flex-col',
    appData.settings.reducedMotion ? 'reduced-motion' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <AppErrorBoundary onReturnHome={() => setScreen('HOME')}>
      <div className={rootClasses}>
        <AppHeader
          currentScreen={screen}
          soundEnabled={appData.settings.soundEnabled}
          onNavigate={navigateSafe}
          onToggleSound={handleToggleSound}
        />

        <PwaStatusBanner pwa={pwa} />

        {persistenceNotice && (
          <div className="bg-amber-500/15 border-b border-amber-400/30 px-4 py-2 text-xs text-amber-200 flex items-center justify-between gap-3">
            <span>{persistenceNotice}</span>
            <button
              type="button"
              onClick={() => setPersistenceNotice(null)}
              className="rounded px-2 py-0.5 font-semibold text-amber-100 hover:bg-white/10"
            >
              Dismiss
            </button>
          </div>
        )}

        <main className="flex-1">
        <Suspense
          fallback={
            <div className="mx-auto max-w-4xl px-4 py-12 text-center text-sm text-slate-300">
              Loading Arena...
            </div>
          }
        >
        {screen === 'HOME' && (
          <HomeScreen
            data={appData}
            pwa={pwa}
            onNavigate={setScreen}
            onQuickStart={() => setScreen('MATCH_SETUP')}
            onSelectTheme={handleSelectTheme}
          />
        )}

        {screen === 'PRACTICE' && (
          <PracticeScreen
            settings={appData.settings}
            calibration={appData.calibration}
            onUpdateCalibration={updateCalibration}
            onStartMatch={() => setScreen('MATCH_SETUP')}
          />
        )}

        {screen === 'MATCH_SETUP' && (
          <MatchSetupScreen
            settings={appData.settings}
            onStartMatch={handleStartMatch}
            onOpenPractice={() => setScreen('PRACTICE')}
          />
        )}

        {screen === 'MATCH' && (
          <MatchScreen
            key={activeMatchConfig.key}
            difficulty={activeMatchConfig.difficulty}
            config={activeMatchConfig.config}
            initialManualMode={activeMatchConfig.useManualMode}
            playerName={appData.profile.displayName}
            settings={appData.settings}
            calibration={appData.calibration}
            onMatchFinished={handleMatchFinished}
          />
        )}

        {screen === 'MULTIPLAYER' && (
          <Suspense
            fallback={
              <div className="mx-auto max-w-4xl px-4 py-12 text-center text-sm text-slate-300">
                Loading Online Multiplayer Arena...
              </div>
            }
          >
            <MultiplayerRoomScreen
              playerName={appData.profile.displayName}
              settings={appData.settings}
              calibration={appData.calibration}
              isOnline={pwa.isOnline}
              initialRoomCode={initialInviteRoom}
              onExit={() => setScreen('HOME')}
            />
          </Suspense>
        )}

        {screen === 'CHALLENGES' && (
          <DailyChallengesScreen
            challenges={appData.dailyChallenges}
            progression={appData.progression}
            equippedHandStyle={appData.settings.handStyle}
            onClaimChallenge={handleClaimChallenge}
            onUnlockHandStyle={handleUnlockHandStyle}
            onEquipHandStyle={handleEquipHandStyle}
            onPlayNow={() => setScreen('MATCH_SETUP')}
          />
        )}

        {screen === 'CAREER' && (
          <CareerScreen
            career={appData.career}
            progression={appData.progression}
            onStartCareerMatch={({ stageId, difficulty, config }) =>
              handleStartMatch({
                difficulty,
                config,
                useManualMode: appData.settings.manualFallbackEnabled,
                careerStageId: stageId,
              })
            }
            onStartTournamentMatch={({ tournamentId, difficulty, config }) =>
              handleStartMatch({
                difficulty,
                config,
                useManualMode: appData.settings.manualFallbackEnabled,
                tournamentId,
              })
            }
            onRestartTournament={handleRestartTournament}
          />
        )}

        {screen === 'RESULTS' && lastCompletedMatch && (
          <MatchResultScreen
            match={lastCompletedMatch}
            playerName={appData.profile.displayName}
            onPlayAgain={handlePlayAgain}
            onChangeDifficulty={() => setScreen('MATCH_SETUP')}
            onViewStats={() => setScreen('STATISTICS')}
            onReturnHome={() => setScreen('HOME')}
          />
        )}

        {screen === 'STATISTICS' && (
          <StatisticsScreen
            statistics={appData.statistics}
            matchHistory={appData.matchHistory}
            onPlayNow={() => setScreen('MATCH_SETUP')}
          />
        )}

        {screen === 'SETTINGS' && (
          <SettingsScreen
            profile={appData.profile}
            settings={appData.settings}
            onUpdateProfile={updateProfile}
            onUpdateSettings={updateSettings}
            onResetStats={handleResetStats}
            onReplayOnboarding={() => setShowOnboarding(true)}
          />
        )}
        </Suspense>
        </main>

        <OnboardingModal
          open={showOnboarding && screen !== 'MULTIPLAYER'}
          onCalibrateNow={() => completeOnboarding('PRACTICE')}
          onQuickMatch={() => completeOnboarding('MATCH_SETUP')}
          onDismiss={() => completeOnboarding()}
        />

        <ConfirmDialog
          open={pendingLeaveTarget !== null}
          title={screen === 'MULTIPLAYER' ? 'Leave Multiplayer Room?' : 'Leave Active Match?'}
          description={
            screen === 'MULTIPLAYER'
              ? 'You will disconnect from the current online room.'
              : 'Current innings progress in this match will not be saved if you leave now.'
          }
          confirmLabel={screen === 'MULTIPLAYER' ? 'Leave Room' : 'Abandon Match'}
          cancelLabel="Keep Playing"
          onCancel={() => setPendingLeaveTarget(null)}
          onConfirm={() => {
            const target = pendingLeaveTarget;
            setPendingLeaveTarget(null);
            if (target === 'EXIT_APP') {
              void exitAndroidApp();
            } else if (target) {
              setScreen(target);
            }
          }}
        />
      </div>
    </AppErrorBoundary>
  );
};

export default App;
