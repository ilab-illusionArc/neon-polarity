
import React, { useEffect, useState } from 'react';
import { audioService } from '../services/AudioService';

interface HUDProps {
  score: number;
  energy: number;
  shield: number;
  ammoInClip: number;
  maxAmmo: number;
  isReloading: boolean;
  reloadProgress: number;
  combo: number;
  bossTimer: number;
  isBossActive: boolean;
  bossHealth: number;
  practiceTimer?: number | null;
  onHelpClick?: () => void;
  onInfoClick?: () => void;
}

export const HUD: React.FC<HUDProps> = ({ 
  score, 
  energy,
  shield,
  ammoInClip,
  maxAmmo,
  isReloading, 
  reloadProgress,
  combo, 
  bossTimer, 
  isBossActive, 
  bossHealth, 
  practiceTimer, 
  onHelpClick,
  onInfoClick
}) => {
  const [isMuted, setIsMuted] = useState(audioService.isMuted);

  const toggleMute = () => {
    const muted = audioService.toggleMute();
    setIsMuted(muted);
  };

  return (
    <div className="absolute inset-0 pointer-events-none z-20 font-mono text-white flex flex-col justify-between safe-padding">
      
      {/* Top Bar */}
      <div className="flex justify-between items-start w-full relative pt-2 px-4">
        
        {/* Score Group */}
        <div className="flex flex-col z-10">
          <div className="flex items-baseline gap-2">
              <h1 className="text-4xl md:text-5xl font-black tracking-tighter text-cyan-400 drop-shadow-[0_0_10px_rgba(34,211,238,0.8)] leading-none">
                {score.toString().padStart(6, '0')}
              </h1>
          </div>
          {combo > 1 && (
             <div className="text-pink-500 font-bold text-lg animate-pulse tracking-widest mt-1">
                 COMBO x{combo.toFixed(1)}
             </div>
          )}
        </div>
        
        {/* Center Top Controls */}
        <div className="absolute left-1/2 -translate-x-1/2 top-2 flex gap-3 pointer-events-auto">
             <button onClick={toggleMute} className="w-10 h-10 flex items-center justify-center bg-slate-900/50 border border-white/20 rounded hover:bg-white/10">
                {isMuted ? "🔇" : "🔊"}
             </button>
             <button onClick={onInfoClick} className="w-10 h-10 flex items-center justify-center bg-slate-900/50 border border-white/20 rounded hover:bg-white/10 text-cyan-400 font-bold text-xl">
                i
             </button>
             <button onClick={onHelpClick} className="w-10 h-10 flex items-center justify-center bg-slate-900/50 border border-white/20 rounded hover:bg-white/10 text-white/70">
                ⏸
             </button>
        </div>

        {/* Boss / Timer */}
        <div className="flex flex-col items-end z-10 w-32 md:w-48">
           {practiceTimer ? (
             <div className="text-right">
                <div className="text-[10px] text-purple-300 tracking-widest">PRACTICE</div>
                <div className="text-3xl font-bold text-white">{practiceTimer}s</div>
             </div>
           ) : isBossActive ? (
             <div className="w-full flex flex-col items-end animate-pulse">
                <div className="text-red-500 font-black text-sm tracking-widest mb-1 text-right">BOSS DETECTED</div>
                <div className="w-full h-4 bg-black border border-red-600 relative overflow-hidden">
                  <div className="h-full bg-red-600 transition-all duration-200" style={{ width: `${bossHealth}%` }} />
                </div>
             </div>
           ) : (
             <div className="text-right">
               <div className="text-[10px] text-cyan-300/70 tracking-widest">WAVE INC</div>
               <div className="text-3xl font-bold text-white">{bossTimer.toString().padStart(2, '0')}s</div>
             </div>
           )}
        </div>
      </div>

      {/* Bottom Center Section - Bars */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex flex-col items-center gap-3 w-full max-w-md pointer-events-none px-6">
        
        {/* Shield */}
        <div className="w-full">
           <div className="flex justify-between text-[10px] font-bold text-blue-300 tracking-widest mb-1">
             <span>SHIELD</span>
             <span>{Math.ceil(shield)}%</span>
           </div>
           <div className="w-full h-2 bg-gray-900/80 border border-blue-500/30 overflow-hidden relative">
             <div className={`h-full transition-all duration-300 ${shield < 30 ? 'bg-red-500' : 'bg-blue-500'}`} style={{ width: `${shield}%` }} />
           </div>
        </div>

        {/* Energy (Magnet) */}
        <div className="w-full">
          <div className="flex justify-between text-[10px] font-bold text-yellow-400 tracking-widest mb-1">
            <span>MAGNET FIELD</span>
            <span>{Math.floor(energy)}%</span>
          </div>
          <div className="w-full h-2 bg-gray-900/80 border border-yellow-500/30 overflow-hidden relative">
            <div className={`h-full transition-all duration-100 ${energy < 20 ? 'bg-red-500' : 'bg-yellow-500'}`} style={{ width: `${energy}%` }} />
          </div>
        </div>
        
        {/* Ammo */}
        <div className="w-full mt-1">
           <div className="flex justify-between text-[10px] font-bold text-cyan-300 tracking-widest mb-1">
              <span>WEAPON CHARGE</span>
              <span>{isReloading ? "RECHARGING" : `${ammoInClip}/${maxAmmo}`}</span>
           </div>
           <div className="w-full h-3 bg-gray-900/80 border border-cyan-500/30 overflow-hidden relative">
              {isReloading ? (
                 <div className="h-full bg-red-500 animate-pulse transition-all duration-100" style={{ width: `${reloadProgress * 100}%` }} />
              ) : (
                 <div className="h-full bg-cyan-400 transition-all duration-100" style={{ width: `${(ammoInClip / maxAmmo) * 100}%` }} />
              )}
           </div>
        </div>

      </div>
    </div>
  );
};
