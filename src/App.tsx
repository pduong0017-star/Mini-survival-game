import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { GameOverModal, PauseModal, TitleOverlay } from './components/GameOverlays';
import { SurvivalEngine } from './game/engine';
import type { CraftActionId, HudSnapshot } from './game/types';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SurvivalEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';

    const engine = new SurvivalEngine(
      el,
      {
        onHudUpdate: (snapshot) => setHud(snapshot),
        onMuteChange: (isMuted) => setMuted(isMuted),
      },
      autostart
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStart = useCallback(() => {
    engineRef.current?.startGame();
  }, []);

  const handleRestart = useCallback(() => {
    engineRef.current?.restartGame();
  }, []);

  const handleTitle = useCallback(() => {
    engineRef.current?.returnToTitle();
  }, []);

  const handleTogglePause = useCallback(() => {
    engineRef.current?.togglePause();
  }, []);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
  }, []);

  const handleCraft = useCallback((id: CraftActionId) => {
    engineRef.current?.triggerCraft(id);
  }, []);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#111715]">
      {/* Isolated WebGL Canvas Mount — never re-renders on HUD state updates */}
      <div
        ref={mountRef}
        data-testid="game-canvas-container"
        className="w-full h-full"
      />

      {hud && hud.mode === 'title' && (
        <TitleOverlay bestScore={hud.bestScore} onStart={handleStart} />
      )}

      {hud && (hud.mode === 'playing' || hud.mode === 'paused') && (
        <GameHud
          hud={hud}
          muted={muted}
          onCraft={handleCraft}
          onTogglePause={handleTogglePause}
          onToggleMute={handleToggleMute}
          onRestart={handleRestart}
        />
      )}

      {hud && hud.mode === 'paused' && (
        <PauseModal
          onResume={handleTogglePause}
          onRestart={handleRestart}
          onTitle={handleTitle}
        />
      )}

      {hud && hud.mode === 'gameover' && (
        <GameOverModal
          hud={hud}
          onRestart={handleRestart}
          onTitle={handleTitle}
        />
      )}
    </main>
  );
}
