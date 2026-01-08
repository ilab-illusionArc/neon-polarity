
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { GameScene } from './components/GameScene';
import { HUD } from './components/HUD';
import { Controls } from './components/Controls';
import { TutorialOverlay } from './components/TutorialOverlay';
import { LeaderboardOverlay } from './components/LeaderboardOverlay';
import { DebugOverlay } from './components/DebugOverlay';
import { InfoModal } from './components/InfoModal';
import { GameState, InputState, GameOptions, DEFAULT_OPTIONS, GameMode, LeaderboardEntry, DeviceCapabilities, ShipType, ControlMode, ControlOption } from './types';
import { audioService } from './services/AudioService';
import { gyroService } from './services/GyroService';
import { GameEngine } from './services/GameEngine';

function App() {
  const [gameState, setGameState] = useState<GameState>(GameState.MENU);
  const [gameMode, setGameMode] = useState<GameMode>(GameMode.STANDARD);
  const [showOptions, setShowOptions] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showRestartConfirm, setShowRestartConfirm] = useState(false);
  
  const [caps, setCaps] = useState<DeviceCapabilities>({
      hasTouch: false, hasGyroAPI: false
  });
  const [showTutorial, setShowTutorial] = useState(false);
  const [activeControlMode, setActiveControlMode] = useState<ControlMode>(ControlMode.KEYBOARD);

  const [playerName, setPlayerName] = useState(() => localStorage.getItem('neon_player_name') || "Pilot");
  const [lastScoreDate, setLastScoreDate] = useState<string | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const hasSavedRun = useRef(false);

  const [stats, setStats] = useState({
    score: 0,
    energy: 100,
    shield: 100,
    ammoInClip: 20,
    maxAmmo: 20,
    isReloading: false,
    reloadProgress: 1,
    combo: 1,
    bossTimer: 60,
    isBossActive: false,
    bossHealth: 100,
    practiceTimer: null
  });

  const [options, setOptions] = useState<GameOptions>(() => {
    try {
        const saved = localStorage.getItem('neon_options');
        return saved ? { ...DEFAULT_OPTIONS, ...JSON.parse(saved) } : DEFAULT_OPTIONS;
    } catch {
        return DEFAULT_OPTIONS;
    }
  });

  useEffect(() => {
    const hasTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
    const hasGyro = typeof DeviceOrientationEvent !== 'undefined';
    setCaps({ hasTouch, hasGyroAPI: hasGyro });
  }, []);

  useEffect(() => {
    let mode = ControlMode.KEYBOARD;
    
    if (options.controlMode === 'gyro') {
        mode = ControlMode.GYRO;
    } else if (options.controlMode === 'mouse') {
        mode = ControlMode.MOUSE_FOLLOW;
    } else if (options.controlMode === 'touch') {
        mode = ControlMode.TOUCH;
    } else if (options.controlMode === 'keyboard') {
        mode = ControlMode.KEYBOARD;
    } else {
        if (options.enableGyro && caps.hasGyroAPI) {
            mode = ControlMode.GYRO;
        } else if (caps.hasTouch) {
            mode = ControlMode.TOUCH;
        } else {
            mode = ControlMode.KEYBOARD;
        }
    }
    
    if (options.controlMode === 'auto' && options.enableGyro && caps.hasGyroAPI) {
        mode = ControlMode.GYRO;
    }

    setActiveControlMode(mode);
    
    if (mode === ControlMode.GYRO) {
        gyroService.start();
    } else {
        gyroService.stop();
    }

  }, [options.controlMode, options.enableGyro, caps]);

  useEffect(() => {
    localStorage.setItem('neon_options', JSON.stringify(options));
    if (options.isMuted !== audioService.isMuted) {
        audioService.toggleMute(); 
    }
  }, [options]);

  const updateOption = (key: keyof GameOptions, value: any) => {
    setOptions(prev => ({ ...prev, [key]: value }));
  };

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const name = e.target.value.slice(0, 12);
    setPlayerName(name);
    localStorage.setItem('neon_player_name', name);
  };

  const inputRef = useRef<InputState>({
    moveX: 0, moveY: 0,
    firePressed: false, pullHeld: false, pushHeld: false,
    reload: false,
    usingTouch: false
  });
  
  const internalInput = useRef({
      keyX: 0, keyY: 0,
      joyX: 0, joyY: 0,
      mouseX: 0, mouseY: 0,
      isTouchingJoystick: false
  });

  const engineRef = useRef<GameEngine | null>(null);
  const debugInfoRef = useRef<{ activePointerId: number | null; pointerType: string | null }>({ activePointerId: null, pointerType: null });

  const updateMovement = useCallback(() => {
      const { keyX, keyY, joyX, joyY, mouseX, mouseY, isTouchingJoystick } = internalInput.current;
      
      let mx = 0, my = 0;

      if (activeControlMode === ControlMode.GYRO) {
          const g = gyroService.getValue({ 
              sensitivity: options.gyroSensitivity, 
              invertX: options.invertGyroX, 
              invertY: options.invertGyroY 
          });
          mx += g.x;
          my += g.y;
      }

      if (activeControlMode === ControlMode.MOUSE_FOLLOW) {
          mx = mouseX;
          my = mouseY;
      } else {
          if (isTouchingJoystick) {
             mx += joyX;
             my += joyY;
          } else {
             mx += keyX + joyX;
             my += keyY + joyY;
          }
      }

      inputRef.current.moveX = Math.max(-1, Math.min(1, mx));
      inputRef.current.moveY = Math.max(-1, Math.min(1, my));
      inputRef.current.usingTouch = isTouchingJoystick || activeControlMode === ControlMode.GYRO;
      
  }, [activeControlMode, options]);

  useEffect(() => {
      let frameId: number;
      const loop = () => {
          updateMovement();
          frameId = requestAnimationFrame(loop);
      };
      loop();
      return () => cancelAnimationFrame(frameId);
  }, [updateMovement]);

  const handleJoystickInput = (x: number, y: number, source: 'joystick' | 'mouse') => {
      internalInput.current.joyX = x;
      internalInput.current.joyY = y;
      if (source === 'joystick') {
          internalInput.current.isTouchingJoystick = (x !== 0 || y !== 0);
      }
  };

  useEffect(() => {
      if (activeControlMode !== ControlMode.MOUSE_FOLLOW) return;

      const handleMouseMove = (e: MouseEvent) => {
          const cx = window.innerWidth / 2;
          const cy = window.innerHeight / 2;
          const maxDist = Math.min(window.innerWidth, window.innerHeight) * 0.35; 
          
          let dx = (e.clientX - cx) / maxDist;
          let dy = -(e.clientY - cy) / maxDist; 

          const len = Math.sqrt(dx*dx + dy*dy);
          if (len > 1) {
              dx /= len;
              dy /= len;
          }
          if (len < 0.05) { dx = 0; dy = 0; }

          internalInput.current.mouseX = dx;
          internalInput.current.mouseY = dy;
      };

      const handleMouseDown = (e: MouseEvent) => {
          if (e.button === 0) inputRef.current.firePressed = true;
          if (e.button === 2) inputRef.current.pullHeld = true;
      };
      
      const handleMouseUp = (e: MouseEvent) => {
          if (e.button === 0) inputRef.current.firePressed = false;
          if (e.button === 2) inputRef.current.pullHeld = false;
      };

      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mousedown', handleMouseDown);
      window.addEventListener('mouseup', handleMouseUp);
      
      return () => {
          window.removeEventListener('mousemove', handleMouseMove);
          window.removeEventListener('mousedown', handleMouseDown);
          window.removeEventListener('mouseup', handleMouseUp);
          internalInput.current.mouseX = 0;
          internalInput.current.mouseY = 0;
          inputRef.current.firePressed = false;
          inputRef.current.pullHeld = false;
      };
  }, [activeControlMode, gameState]);

  const handleGameOver = useCallback((finalScore: number) => {
      if (gameState === GameState.GAME_OVER) return;
      if (hasSavedRun.current) return;

      hasSavedRun.current = true;
      setStats(prev => ({...prev, score: finalScore}));
      setGameState(GameState.GAME_OVER);

      if (finalScore > 0) {
          if (isEmbedded()) {
            sendScoreToHost({
              type: "SCORE",                 // keep same contract as Blink Maze
              score: finalScore,
              gameSlug: "neon-polarity",
              meta: {
                mode: gameMode,
                shipType: options.shipType,
              }
            })
            return;
          }

      }
  }, [gameState, playerName, options.useOnlineLeaderboard]);

  const startRun = (mode: GameMode) => {
    audioService.resume();
    hasSavedRun.current = false;
    setResetKey(prev => prev + 1);
    setGameMode(mode);
    setGameState(GameState.PLAYING);
    setShowTutorial(false);
    setShowRestartConfirm(false);
  };

  const handleRestartRequest = useCallback(() => {
    if (gameState === GameState.PLAYING) {
      setShowRestartConfirm(true);
      setGameState(GameState.PAUSED); 
    } else {
      startRun(gameMode);
    }
  }, [gameState, gameMode]);

  const confirmRestart = () => {
    startRun(gameMode);
  };

  const cancelRestart = () => {
    setShowRestartConfirm(false);
    if (gameState === GameState.PAUSED) {
        setGameState(GameState.PLAYING);
    }
  };

  const handleInfoToggle = () => {
    const wasPlaying = gameState === GameState.PLAYING;
    if (showInfo) {
        setShowInfo(false);
        if (wasPlaying || gameState === GameState.PAUSED) setGameState(GameState.PLAYING);
    } else {
        setShowInfo(true);
        if (wasPlaying) setGameState(GameState.PAUSED);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === '`' || e.key === '~') {
          setOptions(prev => ({ ...prev, showDebug: !prev.showDebug }));
          return;
      }
      if (gameState !== GameState.PLAYING) {
          if (e.key.toLowerCase() === 'r' && !inputRef.current.reload) {
             if (gameState === GameState.PAUSED || gameState === GameState.GAME_OVER) {
               startRun(gameMode);
             }
          }
          return;
      }

      if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') internalInput.current.keyY = 1;
      if (e.key === 'ArrowDown' || e.key.toLowerCase() === 's') internalInput.current.keyY = -1;
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') internalInput.current.keyX = -1;
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') internalInput.current.keyX = 1;

      if (e.code === 'Space') inputRef.current.firePressed = true;
      if (e.key.toLowerCase() === 'q') inputRef.current.pullHeld = true;
      if (e.key.toLowerCase() === 'e') inputRef.current.pushHeld = true;
      if (e.key.toLowerCase() === 'r') inputRef.current.reload = true;
      
      if (e.key === 'Escape' || e.key.toLowerCase() === 'p') {
          setGameState(GameState.PAUSED);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
        if ((e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') && internalInput.current.keyY === 1) internalInput.current.keyY = 0;
        if ((e.key === 'ArrowDown' || e.key.toLowerCase() === 's') && internalInput.current.keyY === -1) internalInput.current.keyY = 0;
        if ((e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') && internalInput.current.keyX === -1) internalInput.current.keyX = 0;
        if ((e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') && internalInput.current.keyX === 1) internalInput.current.keyX = 0;

        if (e.code === 'Space') inputRef.current.firePressed = false;
        if (e.key.toLowerCase() === 'q') inputRef.current.pullHeld = false;
        if (e.key.toLowerCase() === 'e') inputRef.current.pushHeld = false;
        if (e.key.toLowerCase() === 'r') inputRef.current.reload = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
        window.removeEventListener('keydown', handleKeyDown);
        window.removeEventListener('keyup', handleKeyUp);
    };
  }, [gameState, gameMode]);

  function isEmbedded() {
  try { return window.self !== window.top } catch { return true }
  }

  function sendScoreToHost(payload: any) {
    // sends to wrapper (parent)
    window.parent.postMessage(payload, "*")
  }


  return (
    <div className="relative w-full h-[100dvh] bg-black overflow-hidden font-sans touch-none" onContextMenu={e => e.preventDefault()}>
      <div className="scanlines" />
      <div className="vignette" />

      {options.showDebug && (
          <DebugOverlay 
            inputRef={inputRef}
            internalInputRef={internalInput}
            engineRef={engineRef}
            debugInfoRef={debugInfoRef}
          />
      )}

      <GameScene 
        setStats={setStats} 
        setGameOver={handleGameOver} 
        inputRef={inputRef}
        resetKey={resetKey}
        gameState={gameState} 
        options={options}
        exposedEngineRef={engineRef}
      />
      
      {(gameState === GameState.PLAYING || gameState === GameState.PAUSED) && (
        <>
          <HUD 
            {...stats} 
            onHelpClick={() => setGameState(GameState.PAUSED)} 
            onInfoClick={() => setShowInfo(true)}
          />
          <Controls 
            inputRef={inputRef} 
            options={options} 
            caps={caps}
            onPauseToggle={() => setGameState(gameState === GameState.PAUSED ? GameState.PLAYING : GameState.PAUSED)} 
            onRestart={handleRestartRequest}
            onInput={handleJoystickInput}
            debugRef={debugInfoRef}
            showTouchUI={caps.hasTouch}
          />
        </>
      )}

      {/* OVERLAYS */}
      
      {showInfo && <InfoModal onClose={() => setShowInfo(false)} />}
      
      {showRestartConfirm && (
        <div className="absolute inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-sm safe-padding">
          <div className="bg-slate-900 border border-red-500/50 p-8 rounded-2xl shadow-2xl max-w-sm w-full text-center animate-float">
            <h3 className="text-2xl font-black text-red-500 mb-4 tracking-widest uppercase">ABORT MISSION?</h3>
            <p className="text-white/70 mb-8">Current progress will be lost.</p>
            <div className="flex gap-4">
               <button onClick={confirmRestart} className="flex-1 py-3 bg-red-600 hover:bg-red-500 text-white font-bold rounded">CONFIRM</button>
               <button onClick={cancelRestart} className="flex-1 py-3 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded">CANCEL</button>
            </div>
          </div>
        </div>
      )}

      {gameState === GameState.MENU && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 safe-padding">
           <div className="bg-slate-900/90 p-8 rounded-[2rem] border border-white/20 shadow-2xl flex flex-col items-center animate-float max-w-md w-full">
                <h1 className="text-5xl font-black text-transparent bg-clip-text bg-gradient-to-b from-cyan-300 to-purple-600 drop-shadow-lg text-center mb-6 italic">NEON POLARITY</h1>
                

                <div className="mb-6 grid grid-cols-3 gap-2 w-full">
                    {[ShipType.ALPHA, ShipType.STORM, ShipType.TITAN].map(type => (
                        <button 
                            key={type}
                            onClick={() => updateOption('shipType', type)}
                            className={`py-2 text-[10px] font-black rounded border transition-all ${options.shipType === type ? 'bg-cyan-600 border-white text-white' : 'bg-slate-800 border-cyan-900 text-cyan-700'}`}
                        >
                            {type}
                        </button>
                    ))}
                </div>

                <button onClick={() => startRun(GameMode.STANDARD)} className="w-full py-4 bg-cyan-600 text-white font-black text-2xl rounded-xl shadow-xl hover:scale-105 active:scale-95 transition-all mb-4">LAUNCH</button>
                <div className="flex justify-center gap-6 w-full">
                    <button onClick={() => setShowInfo(true)} className="text-white/40 text-xs tracking-widest uppercase hover:text-white transition-colors">Manual</button>
                    <button onClick={() => setShowOptions(true)} className="text-white/40 text-xs tracking-widest uppercase hover:text-white transition-colors">Config</button>
                </div>
           </div>
        </div>
      )}

      {gameState === GameState.GAME_OVER && (
          <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-red-900/40 backdrop-blur-md safe-padding text-center">
              <h2 className="text-6xl font-black text-red-500 mb-4 glitch-effect">TERMINATED</h2>
              <p className="text-white text-2xl mb-8">FINAL SCORE: {stats.score}</p>
              <div className="flex flex-col gap-4">
                  <button onClick={() => startRun(GameMode.STANDARD)} className="px-12 py-4 bg-white text-black font-black text-xl rounded hover:scale-105 transition-all">RETRY</button>
                  <button onClick={() => { setGameState(GameState.MENU); }} className="text-white/60 hover:text-white uppercase tracking-widest font-bold">Return to Base</button>
              </div>
          </div>
      )}

      {gameState === GameState.PAUSED && !showOptions && !showRestartConfirm && !showInfo && (
            <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-black/60 backdrop-blur safe-padding pointer-events-auto">
                <h2 className="text-4xl font-black text-cyan-400 mb-8 tracking-widest">PAUSED</h2>
                <button onClick={() => setGameState(GameState.PLAYING)} className="w-64 py-3 bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xl rounded mb-4 shadow-[0_0_15px_rgba(6,182,212,0.4)]">RESUME</button>
                <button onClick={() => startRun(gameMode)} className="w-64 py-3 bg-red-600/20 border border-red-500/50 text-red-200 hover:bg-red-600 hover:text-white font-bold text-xl rounded mb-4 transition-colors">RESTART</button>
                <button onClick={() => setShowOptions(true)} className="w-64 py-3 border border-cyan-500 text-cyan-200 font-bold rounded mb-4 hover:bg-cyan-900/20">OPTIONS</button>
                <button onClick={() => setGameState(GameState.MENU)} className="w-64 py-3 text-white/50 font-bold hover:text-white transition-colors">QUIT</button>
            </div>
      )}

      {showLeaderboard && (
          <LeaderboardOverlay 
            onClose={() => setShowLeaderboard(false)} 
            highlightDate={lastScoreDate} 
            onlineEnabled={options.useOnlineLeaderboard}
          />
      )}

      {showOptions && (
          <div className="absolute inset-0 z-[60] bg-black/90 flex items-center justify-center p-6">
              <div className="bg-slate-900 p-8 rounded-2xl border border-cyan-500/30 w-full max-w-sm max-h-[80vh] overflow-y-auto custom-scrollbar">
                  <h2 className="text-2xl font-black text-white mb-6 uppercase">System Config</h2>
                  {/* Options content kept same, concise for brevity in this output block */}
                   <div className="flex flex-col gap-4">
                      <div className="flex flex-col gap-2">
                          <label className="text-cyan-300 text-sm font-bold">Control Mode</label>
                          <select value={options.controlMode} onChange={(e) => updateOption('controlMode', e.target.value)} className="bg-slate-800 text-white p-2 rounded border border-white/20 text-sm">
                            <option value="auto">AUTO</option>
                            <option value="keyboard">KEYBOARD</option>
                            <option value="touch">TOUCH</option>
                            <option value="mouse">MOUSE</option>
                          </select>
                      </div>
                      <div className="flex justify-between items-center"><span className="text-cyan-300 text-sm font-bold">Audio</span><input type="checkbox" checked={!options.isMuted} onChange={e => updateOption('isMuted', !e.target.checked)} /></div>
                      <div className="flex justify-between items-center"><span className="text-cyan-300 text-sm font-bold">Haptics</span><input type="range" min="0" max="1" step="0.1" value={options.vibrationStrength} onChange={e => updateOption('vibrationStrength', parseFloat(e.target.value))} className="w-24" /></div>
                   </div>
                  <button onClick={() => setShowOptions(false)} className="w-full mt-8 py-3 bg-cyan-600 text-white font-bold rounded">Close</button>
              </div>
          </div>
      )}
    </div>
  );
}

export default App;
