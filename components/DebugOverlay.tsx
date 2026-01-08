import React, { useEffect, useRef } from 'react';
import { GameEngine } from '../services/GameEngine';
import { InputState } from '../types';

interface DebugOverlayProps {
  inputRef: React.MutableRefObject<InputState>;
  internalInputRef: React.MutableRefObject<{ joyX: number; joyY: number; keyX: number; keyY: number }>;
  engineRef: React.MutableRefObject<GameEngine | null>;
  debugInfoRef: React.MutableRefObject<{ activePointerId: number | null; pointerType: string | null }>;
}

export const DebugOverlay: React.FC<DebugOverlayProps> = ({ inputRef, internalInputRef, engineRef, debugInfoRef }) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let frameId: number;

    const update = () => {
      if (!containerRef.current) return;

      const playerPos = engineRef.current ? (engineRef.current as any).player.position : { x: 0, y: 0 };
      const raw = internalInputRef.current;
      const final = inputRef.current;
      const dbg = debugInfoRef.current;

      containerRef.current.innerHTML = `
        <div style="background:rgba(0,0,0,0.8); color:#00ff00; font-family:monospace; font-size:11px; padding:8px; pointer-events:none; border:1px solid #00ff00; box-shadow:0 0 10px #00ff00;">
          <div style="margin-bottom:4px; border-bottom:1px solid #004400; font-weight:bold;">DEBUG MONITOR</div>
          <div>SHIP POS: X:${playerPos.x.toFixed(2)} Y:${playerPos.y.toFixed(2)}</div>
          <div style="margin-top:4px; color:#ffff00;">--- INPUT PIPELINE ---</div>
          <div>JOY RAW : X:${raw.joyX.toFixed(2)} Y:${raw.joyY.toFixed(2)}</div>
          <div>KEY RAW : X:${raw.keyX.toFixed(2)} Y:${raw.keyY.toFixed(2)}</div>
          <div>FINAL   : X:${final.moveX.toFixed(2)} Y:${final.moveY.toFixed(2)}</div>
          <div style="margin-top:4px; color:#00ffff;">--- POINTER STATUS ---</div>
          <div>ACTIVE ID: ${dbg.activePointerId !== null ? dbg.activePointerId : 'NONE'}</div>
          <div>TYPE     : ${dbg.pointerType || 'N/A'}</div>
          <div>TOUCH PTS: ${navigator.maxTouchPoints}</div>
        </div>
      `;

      frameId = requestAnimationFrame(update);
    };

    update();
    return () => cancelAnimationFrame(frameId);
  }, []);

  return <div ref={containerRef} className="absolute top-16 left-4 z-[100]" />;
};