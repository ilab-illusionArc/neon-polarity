import React from 'react';
import { DeviceCapabilities, ControlMode } from '../types';
import { gyroService } from '../services/GyroService';

interface TutorialOverlayProps {
  step: number;
  onNext: () => void;
  onSkip: () => void;
  onPractice: () => void;
  caps: DeviceCapabilities;
  controlMode: ControlMode;
  gyroEnabled: boolean;
  leftHanded: boolean;
}

export const TutorialOverlay: React.FC<TutorialOverlayProps> = ({ 
  step, onNext, onSkip, onPractice, caps, controlMode, gyroEnabled, leftHanded 
}) => {
  
  // Dynamic Step Generation
  const getSteps = () => {
    const isMouse = controlMode === ControlMode.MOUSE_FOLLOW || controlMode === ControlMode.MOUSE_DRAG;
    const isKeyboard = controlMode === ControlMode.KEYBOARD;
    const isTouch = controlMode === ControlMode.TOUCH;
    const isGyro = controlMode === ControlMode.GYRO;

    const steps = [];

    // 1. Movement
    let moveText = "";
    if (isMouse) moveText = "Move your MOUSE to aim. The ship follows your cursor.";
    else if (isKeyboard) moveText = "Use W A S D or Arrows to steer your ship.";
    else if (isGyro) moveText = "TILT your device to steer.";
    else moveText = "Drag the JOYSTICK to steer through the rift.";

    steps.push({
      title: "PILOT CONTROL",
      text: moveText,
      posClass: (isTouch) 
        ? (leftHanded ? "bottom-32 right-8 text-right items-end" : "bottom-32 left-8 text-left items-start")
        : "bottom-32 left-1/2 -translate-x-1/2 text-center items-center"
    });

    // 2. Weapons
    let fireText = "";
    if (isMouse) fireText = "LEFT CLICK to fire lasers.";
    else if (isKeyboard) fireText = "Press SPACE to fire lasers.";
    else fireText = "Tap FIRE to blast obstacles.";

    steps.push({
      title: "WEAPON SYSTEMS",
      text: fireText,
      posClass: (isTouch)
        ? (leftHanded ? "bottom-32 left-8 text-left items-start" : "bottom-32 right-8 text-right items-end")
        : "bottom-32 left-1/2 -translate-x-1/2 text-center items-center"
    });

    // 3. Polarity
    let pullText = "";
    let pushText = "";

    if (isMouse) {
        pullText = "RIGHT CLICK (or Q) to Attract Orbs.";
        pushText = "Press E to Repel Mines.";
    } else if (isKeyboard) {
        pullText = "Hold Q to Attract Orbs.";
        pushText = "Hold E to Repel Mines.";
    } else {
        pullText = "Hold PULL to grab Green Orbs.";
        pushText = "Hold PUSH to shove Mines away.";
    }

    steps.push({
      title: "ATTRACT (PULL)",
      text: pullText,
      posClass: (isTouch)
        ? (leftHanded ? "bottom-48 left-8 text-left items-start" : "bottom-48 right-8 text-right items-end")
        : "bottom-48 left-1/2 -translate-x-1/2 text-center items-center"
    });

    steps.push({
      title: "REPEL (PUSH)",
      text: pushText,
      posClass: (isTouch)
        ? (leftHanded ? "bottom-48 left-8 text-left items-start" : "bottom-48 right-8 text-right items-end")
        : "bottom-48 left-1/2 -translate-x-1/2 text-center items-center"
    });

    // Optional Gyro
    if (isGyro) {
      steps.push({
        title: "GYRO ASSIST",
        text: "Tilt to aim. Tap CALIBRATE if drifting.",
        posClass: "top-1/3 left-1/2 -translate-x-1/2 text-center items-center",
        isGyro: true
      });
    }

    // Final
    steps.push({
      title: "SURVIVAL TIPS",
      text: "Chain orbs for COMBOS. Watch the Boss Timer. Survive the Rift.",
      posClass: "top-1/3 left-1/2 -translate-x-1/2 text-center items-center"
    });

    return steps;
  };

  const steps = getSteps();
  const current = steps[step];
  const totalSteps = steps.length;
  const isLast = step === totalSteps - 1;

  return (
    <div className="absolute inset-0 z-50 pointer-events-auto flex flex-col safe-padding">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-all duration-500" />

      <div className={`absolute ${current.posClass} flex flex-col gap-4 max-w-[80vw] md:max-w-md animate-fade-in`}>
        {/* Helper Arrow */}
        {!current.isGyro && (
             <div className={`w-0 h-0 border-l-[10px] border-l-transparent border-r-[10px] border-r-transparent border-t-[15px] border-t-cyan-400 drop-shadow-[0_0_10px_rgba(34,211,238,0.8)] animate-bounce mb-2 ${isLast ? 'hidden' : ''}`} />
        )}
        
        <div className="p-6 bg-slate-900/90 border border-cyan-500/50 rounded-xl shadow-[0_0_30px_rgba(6,182,212,0.3)] backdrop-blur-md">
            <div className="flex justify-between items-center mb-2 border-b border-white/10 pb-2">
                <span className="text-cyan-400 font-bold tracking-widest text-sm">TUTORIAL {step + 1}/{totalSteps}</span>
                <button onClick={onSkip} className="text-white/40 hover:text-white text-xs uppercase tracking-wider">Skip</button>
            </div>
            
            <h3 className="text-2xl font-black text-white italic mb-2 tracking-wide">{current.title}</h3>
            <p className="text-cyan-100/80 leading-relaxed text-sm md:text-base mb-4 font-mono">
                {current.text}
            </p>

            {/* Visual Gyro Aid */}
            {current.isGyro && (
                <div className="flex justify-center mb-4">
                    <div className="w-16 h-1 bg-white/20 rounded relative">
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 border-2 border-cyan-400 rounded-lg animate-pulse" style={{ transform: 'translate(-50%, -50%) rotate(15deg)' }}></div>
                    </div>
                </div>
            )}

            <div className="flex gap-3 mt-2">
                {current.isGyro && (
                    <button 
                        onClick={() => gyroService.calibrate()}
                        className="flex-1 py-2 bg-slate-700 hover:bg-slate-600 text-white font-bold text-sm tracking-widest rounded transition-all"
                    >
                        CALIBRATE
                    </button>
                )}
                
                {isLast && (
                    <button 
                        onClick={onPractice}
                        className="flex-1 py-2 bg-purple-600 hover:bg-purple-500 text-white font-bold text-sm tracking-widest rounded border border-purple-400 transition-all"
                    >
                        PRACTICE
                    </button>
                )}
                
                <button 
                    onClick={onNext}
                    className="flex-1 py-2 bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-sm tracking-widest rounded transition-all"
                >
                    {isLast ? "FINISH" : "NEXT"}
                </button>
            </div>
        </div>
      </div>
    </div>
  );
};