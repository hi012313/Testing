import { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Shield, Volume2, VolumeX, Zap } from 'lucide-react';
import { BossPreviewCanvas } from './components/BossPreviewCanvas';
import { JetPreviewCanvas } from './components/JetPreviewCanvas';
import { JET_LIST, JETS, LEVELS } from './game/data';
import { GameEngine } from './game/engine';
import { HudSnapshot, JetId, SavedProgress } from './game/types';

const STORAGE_KEY = 'strike2045_progress_v1';

function loadSavedProgress(): SavedProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { bestScore: 0, clearedLevels: [], selectedJet: 'f22' };
    const parsed = JSON.parse(raw) as Partial<SavedProgress>;
    const validJet =
      parsed.selectedJet && parsed.selectedJet in JETS ? parsed.selectedJet : 'f22';
    return {
      bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : 0,
      clearedLevels: Array.isArray(parsed.clearedLevels) ? parsed.clearedLevels : [],
      selectedJet: validJet,
    };
  } catch {
    return { bestScore: 0, clearedLevels: [], selectedJet: 'f22' };
  }
}

function saveProgress(p: SavedProgress) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
  } catch {
    // Ignore storage quota errors
  }
}

function StatBar({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="w-16 text-slate-400 shrink-0">{label}</span>
      <div className="flex-1 h-1.5 bg-slate-800 overflow-hidden">
        <div
          className="h-full bg-amber-500 transition-[width] duration-200"
          style={{ width: `${(value / 10) * 100}%` }}
        />
      </div>
      <span className="w-5 text-right font-mono-num text-slate-300">{value}</span>
    </div>
  );
}

const INITIAL_HUD: HudSnapshot = {
  phase: 'TITLE_MENU',
  score: 0,
  bestScore: 0,
  combo: 1,
  comboTimer: 0,
  medals: 0,
  enemiesDestroyed: 0,
  bossesDefeated: 0,
  hp: 110,
  maxHp: 110,
  specials: 2,
  maxSpecials: 4,
  specialCharge: 0,
  powerLevel: 1,
  wingmen: 0,
  levelIndex: 0,
  levelProgress: 0,
  bossWarning: false,
  boss: null,
  jetId: 'f22',
  autoFire: true,
  muted: false,
  stageTimeSec: 0,
  damageTakenStage: 0,
  loopCount: 0,
  clearedLevels: [],
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(() => {
    const saved = loadSavedProgress();
    return {
      ...INITIAL_HUD,
      bestScore: saved.bestScore,
      clearedLevels: saved.clearedLevels,
      jetId: saved.selectedJet,
    };
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const saved = loadSavedProgress();
    const engine = new GameEngine(
      canvas,
      (snapshot) => {
        setHud(snapshot);
        saveProgress({
          bestScore: snapshot.bestScore,
          clearedLevels: snapshot.clearedLevels,
          selectedJet: snapshot.jetId,
        });
      },
      saved.bestScore,
      saved.clearedLevels,
      saved.selectedJet
    );
    engineRef.current = engine;
    engine.start();

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const selectedJet = JETS[hud.jetId];
  const currentLevel = LEVELS[hud.levelIndex] || LEVELS[0];
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));

  const handleSelectJet = (id: JetId) => {
    engineRef.current?.setJet(id);
  };

  const handleSelectLevel = (idx: number) => {
    engineRef.current?.setLevel(idx);
  };

  const handleStartGame = () => {
    engineRef.current?.startNewSortie(hud.jetId, hud.levelIndex);
  };

  return (
    <div className="h-[100dvh] w-screen bg-[#09131D] text-slate-100 flex items-center justify-center overflow-hidden">
      <div className="w-full h-full max-w-[1380px] flex items-stretch justify-center lg:gap-8 lg:px-6 lg:py-4">
        {/* Left Tactical Side Rail (Desktop) */}
        <aside className="hidden lg:flex w-64 xl:w-72 flex-col justify-between py-4 border-r border-slate-200/10 pr-6 shrink-0">
          <div className="space-y-6">
            <div>
              <h1 className="font-display text-4xl font-extrabold tracking-tight text-white leading-none">
                Strike 2045
              </h1>
              <p className="mt-2 text-xs text-slate-400">
                Modernized vertical air combat
              </p>
            </div>

            <div className="border-t border-slate-200/10 pt-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="font-display text-xl font-bold text-white leading-tight">
                    {selectedJet.name}
                  </div>
                  <div className="text-xs text-slate-400">{selectedJet.nickname}</div>
                </div>
                <JetPreviewCanvas jetId={hud.jetId} active={hud.phase === 'PLAYING'} width={68} height={60} />
              </div>

              {/* Hull Meter */}
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between text-xs">
                  <span className="text-slate-400 flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5 text-slate-400" />
                    Hull Integrity
                  </span>
                  <span className="font-mono-num text-slate-200">
                    {hud.hp}/{hud.maxHp}
                  </span>
                </div>
                <div className="h-2 bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full transition-[width,background-color] duration-150 ${
                      hpPct > 50 ? 'bg-emerald-500' : hpPct > 25 ? 'bg-amber-500' : 'bg-red-500'
                    }`}
                    style={{ width: `${hpPct}%` }}
                  />
                </div>
                <div className="text-[11px] text-slate-400">
                  {hpPct > 50 ? 'Airframe intact' : hpPct > 25 ? 'Moderate damage' : 'Critical hull'}
                </div>
              </div>

              {/* Loadout & Specials */}
              <div className="grid grid-cols-2 gap-4 pt-2 border-t border-slate-200/10">
                <div>
                  <div className="text-xs text-slate-400">Weapon</div>
                  <div className="font-display text-2xl font-bold text-white font-mono-num">
                    Lv.{hud.powerLevel}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {hud.wingmen} {hud.wingmen === 1 ? 'wingman' : 'wingmen'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-400">Specials</div>
                  <div className="font-display text-2xl font-bold text-amber-400 font-mono-num">
                    {hud.specials}/{hud.maxSpecials}
                  </div>
                  <div className="mt-1 h-1 bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-amber-400 transition-[width] duration-150"
                      style={{ width: `${Math.round(hud.specialCharge * 100)}%` }}
                    />
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => engineRef.current?.triggerSpecial()}
                disabled={hud.phase !== 'PLAYING' || hud.specials <= 0}
                className="w-full py-2.5 px-4 flex items-center justify-center gap-2 text-xs font-semibold bg-amber-500 text-slate-950 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
              >
                <Zap className="w-3.5 h-3.5" />
                {selectedJet.specialName} (Shift)
              </button>
            </div>
          </div>

          {/* Stage Progress */}
          <div className="border-t border-slate-200/10 pt-4 space-y-2">
            <div className="flex items-baseline justify-between text-xs">
              <span className="font-semibold text-white">
                Stage {currentLevel.number}: {currentLevel.title}
              </span>
              <span className="font-mono-num text-slate-400">
                {hud.boss ? 'Boss' : `${Math.round(hud.levelProgress * 100)}%`}
              </span>
            </div>
            <div className="h-1.5 bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-[width] duration-200 ${hud.boss ? 'bg-red-500' : 'bg-sky-400'}`}
                style={{ width: `${hud.boss ? 100 : hud.levelProgress * 100}%` }}
              />
            </div>
            <div className="text-[11px] text-slate-400">
              {currentLevel.theater} · {currentLevel.bossName}
            </div>
          </div>
        </aside>

        {/* Center Combat Viewport */}
        <main className="relative h-full w-full lg:w-auto lg:aspect-[540/760] flex-shrink-0 bg-[#0B1622] lg:border lg:border-slate-200/15 overflow-hidden shadow-2xl">
          <canvas
            ref={canvasRef}
            className="block w-full h-full cursor-crosshair"
            aria-label="Strike 2045 vertical aerial combat playfield"
          />

          {/* Compact Mobile Top Bar during Active Play */}
          {hud.phase === 'PLAYING' && (
            <div className="lg:hidden absolute top-0 inset-x-0 px-3 pt-2.5 pb-6 bg-gradient-to-b from-slate-950/85 via-slate-950/40 to-transparent pointer-events-none flex items-start justify-between gap-2">
              <div className="space-y-1 min-w-0">
                <div className="font-mono-num text-lg font-bold text-white leading-none">
                  {hud.score.toLocaleString()}
                </div>
                <div className="flex items-center gap-2 text-[11px] text-slate-300">
                  <span>Hull {hud.hp}/{hud.maxHp}</span>
                  <span aria-hidden="true">·</span>
                  <span>Lv.{hud.powerLevel}</span>
                  {hud.combo > 1 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-amber-400 font-semibold">{hud.combo}x</span>
                    </>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1.5 pointer-events-auto shrink-0">
                <button
                  type="button"
                  onClick={() => engineRef.current?.toggleMute()}
                  aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
                  className="p-2 bg-slate-950/75 text-slate-200 border border-slate-200/15 active:scale-95"
                >
                  {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.togglePause()}
                  aria-label="Pause game"
                  className="p-2 bg-slate-950/75 text-slate-200 border border-slate-200/15 active:scale-95"
                >
                  <Pause className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Boss HP Bar Overlay */}
          {hud.phase === 'PLAYING' && hud.boss && (
            <div className="absolute top-14 lg:top-3 inset-x-3 pointer-events-none">
              <div className="bg-slate-950/82 border border-red-500/40 px-3 py-2">
                <div className="flex items-baseline justify-between gap-2 text-xs mb-1">
                  <div className="font-display text-base font-bold text-white tracking-wide leading-none truncate">
                    {hud.boss.name}
                  </div>
                  <div className="text-[11px] text-slate-300 font-mono-num whitespace-nowrap shrink-0">
                    Phase {hud.boss.phase}/{hud.boss.maxPhases}
                    {hud.boss.subPartsTotal > 0 ? ` · ${hud.boss.subPartsAlive} engines` : ''}
                  </div>
                </div>
                <div className="h-2 bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-red-600 via-amber-500 to-red-500 transition-[width] duration-75"
                    style={{ width: `${Math.max(0, (hud.boss.hp / hud.boss.maxHp) * 100)}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Boss Warning Alert */}
          {hud.phase === 'PLAYING' && hud.bossWarning && (
            <div className="absolute inset-x-0 top-1/3 pointer-events-none flex items-center justify-center px-4">
              <div className="animate-warning-pulse w-full max-w-sm bg-red-950/90 border-y-2 border-red-500 py-3 px-4 text-center">
                <div className="font-display text-3xl font-extrabold tracking-widest text-red-400 leading-none">
                  WARNING
                </div>
                <div className="mt-1 text-xs text-slate-200">
                  {currentLevel.bossName} approaching
                </div>
              </div>
            </div>
          )}

          {/* Mobile Special Action Button */}
          {hud.phase === 'PLAYING' && (
            <div className="lg:hidden absolute bottom-4 right-4 pointer-events-auto">
              <button
                type="button"
                onClick={() => engineRef.current?.triggerSpecial()}
                disabled={hud.specials <= 0}
                className="h-14 px-4 flex items-center gap-2 bg-amber-500 text-slate-950 font-display text-lg font-bold disabled:bg-slate-900/75 disabled:text-slate-500 border border-amber-300/60 disabled:border-slate-700 shadow-lg active:scale-95 transition-transform"
              >
                <Zap className="w-5 h-5" />
                <span>Special ({hud.specials})</span>
              </button>
            </div>
          )}

          {/* TITLE MENU / HANGAR OVERLAY */}
          {hud.phase === 'TITLE_MENU' && (
            <div className="absolute inset-0 bg-gradient-to-b from-slate-950/78 via-slate-950/66 to-slate-950/92 flex flex-col justify-between p-4 sm:p-6 overflow-y-auto">
              {/* Top Title Header */}
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="text-xs text-amber-400 font-medium">
                    Modern vertical shooter
                  </div>
                  <h2 className="font-display text-5xl sm:text-6xl font-extrabold tracking-tight text-white leading-[0.95] text-balance">
                    Strike 2045
                  </h2>
                  <div className="mt-1.5 text-xs text-slate-300">
                    Best score <span className="font-mono-num text-white font-semibold">{hud.bestScore.toLocaleString()}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => engineRef.current?.toggleMute()}
                  aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
                  className="p-2.5 bg-slate-900/80 border border-slate-200/15 text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                >
                  {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
              </div>

              {/* Jet & Stage Selectors */}
              <div className="space-y-4 my-4">
                {/* 4 Playable Jets */}
                <section aria-label="Select fighter jet" className="space-y-2">
                  <div className="flex items-baseline justify-between">
                    <h3 className="text-xs font-semibold text-slate-200">Select Aircraft</h3>
                    <span className="text-xs text-slate-400">{selectedJet.role}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {JET_LIST.map((jet) => {
                      const active = hud.jetId === jet.id;
                      return (
                        <button
                          key={jet.id}
                          type="button"
                          onClick={() => handleSelectJet(jet.id)}
                          className={`text-left p-2.5 flex items-center gap-2 transition-colors cursor-pointer border ${
                            active
                              ? 'bg-slate-900/95 border-amber-500 text-white'
                              : 'bg-slate-950/65 border-slate-200/15 text-slate-300 hover:border-slate-200/35 hover:bg-slate-900/75'
                          }`}
                        >
                          <JetPreviewCanvas jetId={jet.id} active={active} width={54} height={48} />
                          <div className="min-w-0">
                            <div className="font-display text-lg font-bold leading-tight truncate">
                              {jet.name}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {jet.nickname}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Selected Jet Specs */}
                  <div className="bg-slate-950/70 border border-slate-200/12 p-3 space-y-2">
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
                      <StatBar label="Speed" value={selectedJet.stats.speed} />
                      <StatBar label="Firepower" value={selectedJet.stats.firepower} />
                      <StatBar label="Armor" value={selectedJet.stats.armor} />
                      <StatBar label="Agility" value={selectedJet.stats.agility} />
                    </div>
                    <div className="pt-1.5 border-t border-slate-200/10 text-[11px] text-slate-300 leading-relaxed">
                      <span className="font-semibold text-amber-400">{selectedJet.specialName}:</span>{' '}
                      {selectedJet.specialDesc}
                    </div>
                  </div>
                </section>

                {/* 3 Levels & Strategic Bomber Bosses */}
                <section aria-label="Select stage" className="space-y-2">
                  <div className="flex items-baseline justify-between">
                    <h3 className="text-xs font-semibold text-slate-200">Select Mission</h3>
                    <span className="text-xs text-slate-400">3 theaters</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {LEVELS.map((lvl) => {
                      const active = hud.levelIndex === lvl.index;
                      const cleared = hud.clearedLevels.includes(lvl.index);
                      return (
                        <button
                          key={lvl.bossId}
                          type="button"
                          onClick={() => handleSelectLevel(lvl.index)}
                          className={`p-2 flex flex-col items-center text-center transition-colors cursor-pointer border ${
                            active
                              ? 'bg-slate-900/95 border-amber-500 text-white'
                              : 'bg-slate-950/65 border-slate-200/15 text-slate-300 hover:border-slate-200/35 hover:bg-slate-900/75'
                          }`}
                        >
                          <BossPreviewCanvas bossId={lvl.bossId} width={88} height={40} />
                          <div className="mt-1 font-display text-sm font-bold leading-tight truncate w-full">
                            {lvl.bossName.split(' ')[0]}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate w-full">
                            {lvl.title}{cleared ? ' · Cleared' : ''}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </div>

              {/* Primary CTA & Controls hint */}
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={handleStartGame}
                  className="w-full py-3.5 px-6 bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-2xl font-extrabold tracking-wide flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Play className="w-5 h-5 fill-current" />
                  Start Game
                </button>
                <div className="text-center text-[11px] text-slate-400">
                  Move: WASD / Arrows / Drag · Special: Shift / X · Pause: P
                </div>
              </div>
            </div>
          )}

          {/* PAUSED OVERLAY */}
          {hud.phase === 'PAUSED' && (
            <div className="absolute inset-0 bg-slate-950/82 flex items-center justify-center p-6">
              <div className="w-full max-w-xs bg-[#0F1D2B] border border-slate-200/15 p-6 space-y-4">
                <div className="text-center">
                  <h2 className="font-display text-4xl font-extrabold text-white">Paused</h2>
                  <p className="text-xs text-slate-400 mt-1">
                    Stage {currentLevel.number} · {currentLevel.title}
                  </p>
                </div>
                <div className="space-y-2 pt-2">
                  <button
                    type="button"
                    onClick={() => engineRef.current?.togglePause()}
                    className="w-full py-2.5 px-4 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    Resume
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.restartStage()}
                    className="w-full py-2.5 px-4 bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Restart Stage
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.returnToTitle()}
                    className="w-full py-2.5 px-4 bg-transparent hover:bg-slate-800/60 border border-slate-200/15 text-slate-300 font-medium text-sm cursor-pointer"
                  >
                    Change Aircraft
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* STAGE CLEAR / VICTORY / GAME OVER OVERLAY */}
          {(hud.phase === 'STAGE_CLEAR' || hud.phase === 'VICTORY' || hud.phase === 'GAME_OVER') && (
            <div className="absolute inset-0 bg-slate-950/84 flex items-center justify-center p-6">
              <div className="w-full max-w-sm bg-[#0F1D2B] border border-slate-200/15 p-6 space-y-5">
                <div className="text-center">
                  <div
                    className={`text-xs font-semibold ${
                      hud.phase === 'GAME_OVER' ? 'text-red-400' : 'text-amber-400'
                    }`}
                  >
                    {hud.phase === 'GAME_OVER'
                      ? `Stage ${currentLevel.number} · ${currentLevel.title}`
                      : hud.phase === 'VICTORY'
                      ? 'All 3 strategic bombers neutralized'
                      : `${currentLevel.bossName} destroyed`}
                  </div>
                  <h2 className="font-display text-4xl font-extrabold text-white mt-1">
                    {hud.phase === 'GAME_OVER'
                      ? 'Aircraft Lost'
                      : hud.phase === 'VICTORY'
                      ? 'Campaign Complete'
                      : 'Stage Clear'}
                  </h2>
                </div>

                <div className="border-y border-slate-200/10 py-4 space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Score</span>
                    <span className="font-mono-num font-bold text-white">{hud.score.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Best Score</span>
                    <span className="font-mono-num font-semibold text-amber-400">{hud.bestScore.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Aircraft Destroyed</span>
                    <span className="font-mono-num text-slate-200">{hud.enemiesDestroyed}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Medals Collected</span>
                    <span className="font-mono-num text-slate-200">{hud.medals}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Bosses Defeated</span>
                    <span className="font-mono-num text-slate-200">{hud.bossesDefeated}</span>
                  </div>
                </div>

                <div className="space-y-2">
                  {hud.phase === 'STAGE_CLEAR' && (
                    <button
                      type="button"
                      onClick={() => engineRef.current?.nextStage()}
                      className="w-full py-3 px-4 bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-xl font-bold flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      Next Stage: {LEVELS[Math.min(LEVELS.length - 1, hud.levelIndex + 1)].title}
                    </button>
                  )}

                  {hud.phase === 'VICTORY' && (
                    <button
                      type="button"
                      onClick={() => engineRef.current?.nextStage()}
                      className="w-full py-3 px-4 bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-xl font-bold flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      Play Loop {hud.loopCount + 2}
                    </button>
                  )}

                  {hud.phase === 'GAME_OVER' && (
                    <button
                      type="button"
                      onClick={() => engineRef.current?.restartStage()}
                      className="w-full py-3 px-4 bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-xl font-bold flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      Play Again
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => engineRef.current?.returnToTitle()}
                    className="w-full py-2.5 px-4 bg-transparent hover:bg-slate-800/60 border border-slate-200/15 text-slate-300 font-medium text-sm cursor-pointer"
                  >
                    Return to Hangar
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>

        {/* Right Scoreboard Side Rail (Desktop) */}
        <aside className="hidden lg:flex w-64 xl:w-72 flex-col justify-between py-4 border-l border-slate-200/10 pl-6 shrink-0">
          <div className="space-y-6">
            <div>
              <div className="text-xs text-slate-400">Score</div>
              <div className="font-mono-num text-4xl font-bold text-white leading-tight">
                {hud.score.toLocaleString()}
              </div>
              <div className="mt-1 text-xs text-slate-400">
                Best <span className="font-mono-num text-amber-400 font-semibold">{hud.bestScore.toLocaleString()}</span>
              </div>
            </div>

            <div className="border-t border-slate-200/10 pt-5 space-y-4">
              <div>
                <div className="flex items-baseline justify-between text-xs mb-1">
                  <span className="text-slate-400">Combo Multiplier</span>
                  <span className="font-mono-num text-lg font-bold text-amber-400">{hud.combo}x</span>
                </div>
                <div className="h-1 bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-amber-400 transition-[width] duration-75"
                    style={{ width: `${Math.round(hud.comboTimer * 100)}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-1">
                <div>
                  <div className="text-xs text-slate-400">Medals</div>
                  <div className="font-mono-num text-2xl font-bold text-white">{hud.medals}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-400">Destroyed</div>
                  <div className="font-mono-num text-2xl font-bold text-white">{hud.enemiesDestroyed}</div>
                </div>
              </div>

              <div className="border-t border-slate-200/10 pt-4 space-y-2">
                <div className="text-xs text-slate-400 mb-2">Pickups</div>
                <div className="text-xs text-slate-300 flex justify-between">
                  <span className="font-semibold text-sky-400">P</span>
                  <span>Upgrade weapon</span>
                </div>
                <div className="text-xs text-slate-300 flex justify-between">
                  <span className="font-semibold text-indigo-400">W</span>
                  <span>Add wingman drone</span>
                </div>
                <div className="text-xs text-slate-300 flex justify-between">
                  <span className="font-semibold text-emerald-400">R</span>
                  <span>Repair hull</span>
                </div>
                <div className="text-xs text-slate-300 flex justify-between">
                  <span className="font-semibold text-amber-400">S</span>
                  <span>Special charge</span>
                </div>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-200/10 pt-4 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => engineRef.current?.toggleAutoFire()}
                className={`py-2 px-3 text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                  hud.autoFire
                    ? 'bg-slate-800 border-amber-500/50 text-amber-300'
                    : 'bg-transparent border-slate-200/15 text-slate-400 hover:text-white'
                }`}
              >
                Auto-fire: {hud.autoFire ? 'On' : 'Off'}
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.toggleMute()}
                className="py-2 px-3 text-xs font-medium border border-slate-200/15 text-slate-300 hover:bg-slate-800 flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                {hud.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                {hud.muted ? 'Muted' : 'Sound'}
              </button>
            </div>

            {hud.phase === 'PLAYING' && (
              <button
                type="button"
                onClick={() => engineRef.current?.togglePause()}
                className="w-full py-2 px-3 text-xs font-medium border border-slate-200/15 text-slate-300 hover:bg-slate-800 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Pause className="w-3.5 h-3.5" />
                Pause (P)
              </button>
            )}

            <div className="text-[11px] text-slate-500 leading-relaxed">
              WASD / Arrow keys or mouse drag to fly. Space fires manually. Shift or X activates your special.
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
