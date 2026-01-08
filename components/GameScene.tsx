import React, { useEffect, useRef } from 'react';
import { GameEngine } from '../services/GameEngine';
import { InputState, GameState, GameOptions, GameMode } from '../types';

interface GameSceneProps {
  setStats: (stats: any) => void;
  setGameOver: (score: number) => void;
  inputRef: React.MutableRefObject<InputState>;
  resetKey: number;
  gameState: GameState;
  options: GameOptions;
  gameMode?: GameMode; // Optional prop
  exposedEngineRef?: React.MutableRefObject<GameEngine | null>;
}

export const GameScene: React.FC<GameSceneProps> = ({ setStats, setGameOver, inputRef, resetKey, gameState, options, gameMode = GameMode.STANDARD, exposedEngineRef }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GameEngine | null>(null);

  // Initialize Engine once
  useEffect(() => {
    if (!containerRef.current) return;
    
    const engine = new GameEngine(containerRef.current, setStats, setGameOver);
    engineRef.current = engine;
    if (exposedEngineRef) exposedEngineRef.current = engine;
    
    // Initial sync
    engine.updateOptions(options);

    return () => {
      // CRITICAL: Call dispose to stop the loop and clean up resources
      engine.dispose();
      if (exposedEngineRef) exposedEngineRef.current = null;
      if (containerRef.current) containerRef.current.innerHTML = '';
    };
  }, []);

  // Handle Option Updates
  useEffect(() => {
    if (engineRef.current) {
        engineRef.current.updateOptions(options);
    }
  }, [options]);

  // Handle Game State (Menu vs Playing vs Paused)
  useEffect(() => {
    if (engineRef.current) {
        if (gameState === GameState.MENU) {
            engineRef.current.setMenuMode(true);
        } else if (gameState === GameState.PAUSED) {
            engineRef.current.setPaused(true);
        } else if (gameState === GameState.PLAYING) {
            // If we were in menu, start game. If paused, unpause.
            engineRef.current.setMenuMode(false); // Ensures not in menu
            engineRef.current.setPaused(false);   // Ensures not paused
        }
    }
  }, [gameState]);

  // Handle Reset/Start
  useEffect(() => {
    if (engineRef.current && resetKey > 0 && gameState === GameState.PLAYING) {
      engineRef.current.start(gameMode); // Pass game mode
    }
  }, [resetKey, gameState, gameMode]);

  // Input Sync Loop
  useEffect(() => {
    if (engineRef.current) {
        const syncLoop = () => {
             if (engineRef.current && inputRef.current) {
                 engineRef.current.syncInput(inputRef.current);
             }
             requestAnimationFrame(syncLoop);
        };
        const handle = requestAnimationFrame(syncLoop);
        return () => cancelAnimationFrame(handle);
    }
  }, [inputRef]);

  return <div ref={containerRef} className="absolute inset-0 z-0" />;
};