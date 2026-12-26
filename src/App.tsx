import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { GameCanvas } from './components/GameCanvas';
import { GameplayHud } from './components/HUD';
// Lazy: Three.js + corrida 3D só carregam ao entrar na Fase 7.
const Jetski3DRace = lazy(() =>
  import('./components/Jetski3DRace').then((m) => ({ default: m.Jetski3DRace })),
);
import { IceCreamShopModal, InventoryModal } from './components/ShopAndInventory';
import {
  InstructionsScreen,
  LevelSelectScreen,
  MainMenuScreen,
} from './components/SplashAndMenu';
import {
  FinalVictoryModal,
  GameOverModal,
  PauseModal,
  VictoryModal,
} from './components/StatusModals';
import { StageCelebrationOverlay } from './components/StageCelebrationOverlay';
import { TouchControls } from './components/TouchControls';
import { audioSystem } from './game/systems/audioSystem';
import { gameStore } from './game/systems/store';
import { LevelId, PopsicleId, ScreenId, StageSummary } from './types/game';

export default function App() {
  const [screen, setScreen] = useState<ScreenId>('menu');
  const returnScreenRef = useRef<ScreenId>('menu');
  const screenRef = useRef<ScreenId>('menu');
  screenRef.current = screen;

  const [profile, setProfile] = useState(() => gameStore.getProfile());
  const [hud, setHud] = useState(() => gameStore.getHud());
  const [activeLevel, setActiveLevel] = useState<LevelId | null>(null);
  const [raceRunKey, setRaceRunKey] = useState(0);
  const [lastSummary, setLastSummary] = useState<StageSummary | null>(null);
  const [celebration, setCelebration] = useState<{
    summary: StageSummary;
    key: number;
  } | null>(null);
  const [gameOverInfo, setGameOverInfo] = useState<{
    levelId: LevelId;
    stageScore: number;
    trashCollected: number;
  }>({ levelId: 1, stageScore: 0, trashCollected: 0 });

  // Subscribe to central GameStore
  useEffect(() => {
    const unsub = gameStore.subscribe(() => {
      setProfile(gameStore.getProfile());
      setHud(gameStore.getHud());
    });
    const unsubCmd = gameStore.onCommand((cmd) => {
      if (cmd.type === 'START_LEVEL') {
        setActiveLevel(cmd.levelId);
        if (cmd.levelId === 7) {
          setRaceRunKey((k) => k + 1);
        }
      } else if (cmd.type === 'GO_MENU_BG') {
        setActiveLevel(null);
      }
    });

    gameStore.onAssetsReady = () => {
      if (screenRef.current === 'menu') {
        audioSystem.setTheme('beach');
      }
    };
    gameStore.onOpenShopFromWorld = () => {
      returnScreenRef.current = 'playing';
      gameStore.sendCommand({ type: 'PAUSE' });
      setScreen('shop');
    };
    gameStore.onStageCompleted = (summary) => {
      setLastSummary(summary);
      gameStore.sendCommand({ type: 'PAUSE' });
      setCelebration({ summary, key: Date.now() });
    };
    gameStore.onFinalRescueCompleted = () => {
      setScreen('finalVictory');
    };
    gameStore.onGameOver = (levelId, stageScore, trashCollected) => {
      setGameOverInfo({ levelId, stageScore, trashCollected });
      setScreen('gameover');
    };
    gameStore.onPauseShortcut = () => {
      if (screenRef.current === 'playing') {
        gameStore.sendCommand({ type: 'PAUSE' });
        setScreen('pause');
      } else if (screenRef.current === 'pause') {
        setScreen('playing');
        gameStore.sendCommand({ type: 'RESUME' });
      }
    };
    gameStore.onInventoryShortcut = () => {
      if (screenRef.current === 'playing') {
        returnScreenRef.current = 'playing';
        gameStore.sendCommand({ type: 'PAUSE' });
        setScreen('inventory');
      } else if (screenRef.current === 'inventory' && returnScreenRef.current === 'playing') {
        setScreen('playing');
        gameStore.sendCommand({ type: 'RESUME' });
      }
    };

    return () => {
      unsub();
      unsubCmd();
      gameStore.onAssetsReady = null;
      gameStore.onOpenShopFromWorld = null;
      gameStore.onStageCompleted = null;
      gameStore.onFinalRescueCompleted = null;
      gameStore.onGameOver = null;
      gameStore.onPauseShortcut = null;
      gameStore.onInventoryShortcut = null;
    };
  }, []);

  // Unlock browser audio on first user interaction
  useEffect(() => {
    const unlock = () => {
      audioSystem.unlock();
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  const enterMenu = () => {
    setCelebration(null);
    setScreen('menu');
    gameStore.sendCommand({ type: 'GO_MENU_BG' });
    audioSystem.setTheme('beach');
  };

  const startLevel = (levelId: LevelId) => {
    // Desbloqueio progressivo também aqui (não só no visual da seleção):
    // entra na fase liberada, numa já concluída, ou na seguinte a uma concluída.
    const prof = gameStore.getProfile();
    const allowed =
      levelId <= prof.unlockedLevel ||
      prof.levelRecords[levelId]?.completed ||
      (levelId > 1 && prof.levelRecords[(levelId - 1) as LevelId]?.completed);
    if (!allowed) return;
    setCelebration(null);
    setScreen('playing');
    gameStore.sendCommand({ type: 'START_LEVEL', levelId });
  };

  const openModalFrom = (
    target: 'shop' | 'inventory' | 'instructions' | 'levels',
    from: ScreenId,
  ) => {
    returnScreenRef.current = from;
    if (from === 'playing') {
      gameStore.sendCommand({ type: 'PAUSE' });
    }
    setScreen(target);
  };

  const closeOverlayModal = () => {
    const back = returnScreenRef.current;
    setScreen(back);
    if (back === 'playing') {
      gameStore.sendCommand({ type: 'RESUME' });
    }
  };

  const handleUsePopsicle = (id: PopsicleId) => {
    if (screen === 'inventory' && returnScreenRef.current === 'playing') {
      setScreen('playing');
      gameStore.sendCommand({ type: 'RESUME' });
    }
    gameStore.sendCommand({ type: 'ACTIVATE_POPSICLE', popsicleId: id });
  };

  const totalPopsicles = gameStore.getTotalPopsiclesCount();

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#08203E] select-none">
      {/* Persistent Phaser 3 Canvas */}
      <GameCanvas />

      {/* Stage 7 — 3D Third-Person Behind-the-Rider Jetski Canal Race */}
      {activeLevel === 7 && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-10 flex items-center justify-center bg-[#041830] text-amber-100 font-display font-bold text-lg">
              Preparando o jetski…
            </div>
          }
        >
          <Jetski3DRace key={raceRunKey} paused={screen !== 'playing' || celebration !== null} />
        </Suspense>
      )}

      {/* TELA DE MENU INICIAL */}

      {/* TELA 2 — MENU INICIAL */}
      {screen === 'menu' && (
        <MainMenuScreen
          profile={profile}
          totalPopsicles={totalPopsicles}
          onPlay={() => startLevel(profile.unlockedLevel)}
          onOpenLevels={() => openModalFrom('levels', 'menu')}
          onOpenShop={() => openModalFrom('shop', 'menu')}
          onOpenInventory={() => openModalFrom('inventory', 'menu')}
          onOpenInstructions={() => openModalFrom('instructions', 'menu')}
          onToggleMusic={() =>
            gameStore.updateAudio({ musicEnabled: !profile.audio.musicEnabled })
          }
          onToggleSfx={() =>
            gameStore.updateAudio({ sfxEnabled: !profile.audio.sfxEnabled })
          }
        />
      )}

      {/* TELA 3 — SELEÇÃO DE FASES */}
      {screen === 'levels' && (
        <LevelSelectScreen
          profile={profile}
          onSelectLevel={startLevel}
          onBack={closeOverlayModal}
        />
      )}

      {/* TELA 4 — INSTRUÇÕES */}
      {screen === 'instructions' && <InstructionsScreen onBack={closeOverlayModal} />}

      {/* TELA 5 — HUD DE GAMEPLAY */}
      {screen === 'playing' && (
        <GameplayHud
          hud={hud}
          profile={profile}
          onOpenLevels={() => openModalFrom('levels', 'playing')}
        />
      )}

      {/* Botões de toque (celular/tablet) durante o gameplay */}
      {screen === 'playing' && !celebration && (
        <TouchControls
          levelId={activeLevel ?? hud.levelId}
          onPause={() => {
            gameStore.sendCommand({ type: 'PAUSE' });
            setScreen('pause');
          }}
        />
      )}

      {/* TELA 6 — LOJA DE PICOLÉS */}
      {screen === 'shop' && (
        <IceCreamShopModal
          profile={profile}
          onBuyPopsicle={(id) => gameStore.buyPopsicle(id)}
          onBuyDoubleJump={() => gameStore.buyDoubleJump()}
          onClose={closeOverlayModal}
        />
      )}

      {/* TELA 7 — INVENTÁRIO / MOCHILA */}
      {screen === 'inventory' && (
        <InventoryModal
          profile={profile}
          inGameplay={returnScreenRef.current === 'playing' || returnScreenRef.current === 'pause'}
          onUseNow={(id) => {
            if (returnScreenRef.current === 'pause') {
              setScreen('playing');
              gameStore.sendCommand({ type: 'RESUME' });
              gameStore.sendCommand({ type: 'ACTIVATE_POPSICLE', popsicleId: id });
            } else {
              handleUsePopsicle(id);
            }
          }}
          onEquip={(id) => gameStore.selectPopsicle(id)}
          onOpenShop={() => setScreen('shop')}
          onClose={closeOverlayModal}
        />
      )}

      {/* TELA 8 — PAUSA */}
      {screen === 'pause' && (
        <PauseModal
          profile={profile}
          levelTitle={hud.levelTitle}
          onResume={() => {
            setScreen('playing');
            gameStore.sendCommand({ type: 'RESUME' });
          }}
          onRestart={() => startLevel(hud.levelId)}
          onOpenLevels={() => openModalFrom('levels', 'pause')}
          onOpenInventory={() => openModalFrom('inventory', 'pause')}
          onOpenInstructions={() => openModalFrom('instructions', 'pause')}
          onMenu={enterMenu}
          onUpdateAudio={(patch) => gameStore.updateAudio(patch)}
        />
      )}

      {/* TELA 9 — DERROTA */}
      {screen === 'gameover' && (
        <GameOverModal
          stageScore={gameOverInfo.stageScore}
          trashCollected={gameOverInfo.trashCollected}
          onRetry={() => startLevel(gameOverInfo.levelId)}
          onLevels={() => {
            returnScreenRef.current = 'menu';
            gameStore.sendCommand({ type: 'GO_MENU_BG' });
            setScreen('levels');
          }}
          onMenu={enterMenu}
        />
      )}

      {/* TELA 10A — VITÓRIA DA FASE */}
      {screen === 'victory' && lastSummary && (
        <VictoryModal
          summary={lastSummary}
          onNext={() => {
            if (lastSummary.nextLevelId) {
              startLevel(lastSummary.nextLevelId);
            } else {
              enterMenu();
            }
          }}
          onReplay={() => startLevel(lastSummary.levelId)}
          onOpenShop={() => openModalFrom('shop', 'victory')}
          onMenu={enterMenu}
        />
      )}

      {/* TELA 10B — VITÓRIA FINAL (RESGATE DA SEREIA) */}
      {screen === 'finalVictory' && (
        <FinalVictoryModal
          profile={profile}
          onReplayRescue={() => startLevel(7)}
          onLevels={() => {
            returnScreenRef.current = 'menu';
            gameStore.sendCommand({ type: 'GO_MENU_BG' });
            setScreen('levels');
          }}
          onMenu={enterMenu}
          onResetProgress={() => {
            gameStore.resetProgress();
            enterMenu();
          }}
        />
      )}
      {/* ANIMAÇÃO DE CELEBRAÇÃO COM SERPENTINAS ENTRE FASES */}
      {celebration && (
        <StageCelebrationOverlay
          summary={celebration.summary}
          runKey={celebration.key}
          onDone={() => {
            const doneSummary = celebration.summary;
            setCelebration(null);
            if (doneSummary.nextLevelId) {
              setScreen('playing');
              gameStore.sendCommand({
                type: 'START_LEVEL',
                levelId: doneSummary.nextLevelId,
              });
            } else {
              setScreen('finalVictory');
            }
          }}
        />
      )}
    </div>
  );
}
