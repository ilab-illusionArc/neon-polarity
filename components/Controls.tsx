import React, { useState, useRef, useEffect } from 'react';
import { InputState, GameOptions, DeviceCapabilities, ControlMode } from '../types';

interface ControlsProps {
  inputRef: React.MutableRefObject<InputState>;
  options: GameOptions;
  caps: DeviceCapabilities;
  onPauseToggle: () => void;
  onRestart: () => void;
  onInput: (x: number, y: number, source: 'joystick' | 'mouse') => void;
  debugRef?: React.MutableRefObject<{ activePointerId: number | null; pointerType: string | null }>;
  showTouchUI?: boolean;
}

export const Controls: React.FC<ControlsProps> = ({ inputRef, options, caps, onPauseToggle, onRestart, onInput, debugRef, showTouchUI }) => {
  // Only track origin in state (start/end). Movement updates via Ref for performance.
  const [joystickOrigin, setJoystickOrigin] = useState<{ x: number, y: number } | null>(null);
  const [btnStates, setBtnStates] = useState({ pull: false, push: false, fire: false });
  
  const joystickPointerId = useRef<number | null>(null);
  const buttonPointerMap = useRef<Map<number, string>>(new Map());
  const knobRef = useRef<HTMLDivElement>(null);
  
  const JOYSTICK_MAX_RADIUS = 60;
  const DEADZONE = 0.12;

  // -- BUTTON HANDLERS --
  const handleButtonDown = (e: React.PointerEvent, action: 'fire' | 'pull' | 'push') => {
    e.preventDefault();
    e.stopPropagation();
    // Critical for multi-touch: capture this specific pointer
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    buttonPointerMap.current.set(e.pointerId, action);
    
    inputRef.current.usingTouch = true;
    setBtnStates(p => ({ ...p, [action]: true }));
    
    if (action === 'fire') inputRef.current.firePressed = true;
    if (action === 'pull') inputRef.current.pullHeld = true;
    if (action === 'push') inputRef.current.pushHeld = true;
  };

  const handleButtonUp = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    const action = buttonPointerMap.current.get(e.pointerId);
    if (!action) return;
    
    setBtnStates(p => ({ ...p, [action]: false }));
    if (action === 'fire') inputRef.current.firePressed = false;
    if (action === 'pull') inputRef.current.pullHeld = false;
    if (action === 'push') inputRef.current.pushHeld = false;
    
    buttonPointerMap.current.delete(e.pointerId);
  };

  // -- JOYSTICK HANDLERS --
  const handleJoystickDown = (e: React.PointerEvent) => {
    // Only accept if not already using a pointer for joystick
    if (joystickPointerId.current !== null) return;
    
    e.preventDefault();
    e.stopPropagation();
    
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    joystickPointerId.current = e.pointerId;
    
    if (debugRef) {
        debugRef.current.activePointerId = e.pointerId;
        debugRef.current.pointerType = e.pointerType;
    }

    setJoystickOrigin({ x: e.clientX, y: e.clientY });
    inputRef.current.usingTouch = true;
  };

  const handleJoystickMove = (e: React.PointerEvent) => {
    if (e.pointerId !== joystickPointerId.current || !joystickOrigin) return;
    
    e.preventDefault();
    e.stopPropagation();

    const dx = e.clientX - joystickOrigin.x;
    const dy = e.clientY - joystickOrigin.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const angle = Math.atan2(dy, dx);
    const clampedDist = Math.min(dist, JOYSTICK_MAX_RADIUS);
    
    // Direct DOM update prevents Re-renders of the whole component (and buttons)
    if (knobRef.current) {
        const kx = Math.cos(angle) * clampedDist;
        const ky = Math.sin(angle) * clampedDist;
        knobRef.current.style.transform = `translate(-50%, -50%) translate(${kx}px, ${ky}px)`;
    }

    let nx = dx / JOYSTICK_MAX_RADIUS;
    let ny = -dy / JOYSTICK_MAX_RADIUS; // Invert Y
    
    // Deadzone
    if (Math.abs(nx) < DEADZONE) nx = 0;
    if (Math.abs(ny) < DEADZONE) ny = 0;
    
    nx *= options.touchSensitivity;
    ny *= options.touchSensitivity;

    nx = Math.max(-1, Math.min(1, nx));
    ny = Math.max(-1, Math.min(1, ny));
    
    onInput(nx, ny, 'joystick');
  };

  const handleJoystickUp = (e: React.PointerEvent) => {
    if (e.pointerId !== joystickPointerId.current) return;
    
    e.preventDefault();
    joystickPointerId.current = null;
    
    if (debugRef) {
        debugRef.current.activePointerId = null;
    }

    setJoystickOrigin(null);
    onInput(0, 0, 'joystick');
  };

  const shouldShow = showTouchUI || false;

  return (
    <div className="absolute inset-0 z-30 touch-none pointer-events-none select-none">
      {/* Top Controls (Pause/Restart) - High Z-Index */}
      <div className="absolute top-4 right-4 pointer-events-auto flex gap-3 z-[60]">
        <button 
          onClick={onRestart} 
          className="w-10 h-10 flex items-center justify-center bg-slate-900/50 text-cyan-400 border border-cyan-500/30 rounded-full hover:bg-slate-800/80 transition-colors"
          aria-label="Restart"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
        </button>
        <button 
          onClick={onPauseToggle} 
          className="w-10 h-10 flex items-center justify-center bg-slate-900/50 text-cyan-400 border border-cyan-500/30 rounded-full hover:bg-slate-800/80 transition-colors"
          aria-label="Pause"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 9v6m4-6v6m7-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
        </button>
      </div>

      {shouldShow && (
        <>
            {/* JOYSTICK TOUCH AREA (Z-40) */}
            <div 
                className={`absolute inset-y-0 w-1/2 pointer-events-auto z-40 ${options.leftHanded ? 'right-0' : 'left-0'}`}
                style={{ touchAction: 'none' }}
                onPointerDown={handleJoystickDown}
                onPointerMove={handleJoystickMove}
                onPointerUp={handleJoystickUp}
                onPointerCancel={handleJoystickUp}
                onLostPointerCapture={handleJoystickUp}
            />

            {/* JOYSTICK VISUALS (Z-50) - Rendered once on active, moved via Ref */}
            {joystickOrigin && (
                <div 
                    className="absolute w-24 h-24 rounded-full border-2 border-cyan-500/30 bg-cyan-900/10 -translate-x-1/2 -translate-y-1/2 pointer-events-none z-50" 
                    style={{ left: joystickOrigin.x, top: joystickOrigin.y }}
                >
                    <div 
                        ref={knobRef}
                        className="absolute w-10 h-10 rounded-full bg-cyan-400 top-1/2 left-1/2" 
                        style={{ transform: 'translate(-50%, -50%)' }}
                    />
                </div>
            )}
        </>
      )}

      {shouldShow && (
        /* ACTION BUTTONS (Z-50) - Higher than joystick area to ensure priority */
        <div className={`absolute bottom-8 flex flex-col gap-4 items-end pointer-events-none z-50 ${options.leftHanded ? 'left-8' : 'right-8'}`}>
            <div className="flex gap-4 pointer-events-none">
                <button 
                    className={`pointer-events-auto w-20 h-20 rounded-full border-4 font-bold select-none ${btnStates.pull ? 'bg-green-500 border-green-300' : 'bg-green-900/40 border-green-600 text-green-400'}`} 
                    style={{ touchAction: 'none' }} 
                    onPointerDown={e => handleButtonDown(e, 'pull')} 
                    onPointerUp={handleButtonUp} 
                    onPointerCancel={handleButtonUp} 
                    onLostPointerCapture={handleButtonUp}
                >
                    PULL
                </button>
                <button 
                    className={`pointer-events-auto w-20 h-20 rounded-full border-4 font-bold select-none ${btnStates.push ? 'bg-yellow-500 border-yellow-300' : 'bg-yellow-900/40 border-yellow-600 text-yellow-400'}`} 
                    style={{ touchAction: 'none' }} 
                    onPointerDown={e => handleButtonDown(e, 'push')} 
                    onPointerUp={handleButtonUp} 
                    onPointerCancel={handleButtonUp} 
                    onLostPointerCapture={handleButtonUp}
                >
                    PUSH
                </button>
            </div>
            <button 
                className={`pointer-events-auto w-24 h-24 rounded-full border-4 font-black select-none ${btnStates.fire ? 'bg-pink-500 border-pink-300' : 'bg-pink-900/40 border-pink-600 text-pink-300'}`} 
                style={{ touchAction: 'none' }} 
                onPointerDown={e => handleButtonDown(e, 'fire')} 
                onPointerUp={handleButtonUp} 
                onPointerCancel={handleButtonUp} 
                onLostPointerCapture={handleButtonUp}
            >
                FIRE
            </button>
        </div>
      )}
    </div>
  );
};