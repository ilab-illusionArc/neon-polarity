
import React from 'react';

interface InfoModalProps {
  onClose: () => void;
}

export const InfoModal: React.FC<InfoModalProps> = ({ onClose }) => {
  return (
    <div className="absolute inset-0 z-[70] bg-black/90 flex items-center justify-center p-6 animate-fade-in backdrop-blur-sm safe-padding">
      <div className="bg-slate-900 border border-cyan-500/30 p-8 rounded-2xl w-full max-w-lg max-h-[85vh] overflow-y-auto custom-scrollbar shadow-2xl">
        <div className="flex justify-between items-center mb-6">
            <h2 className="text-3xl font-black text-cyan-400 italic tracking-widest">SYSTEM MANUAL</h2>
            <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-colors">
                <svg className="w-6 h-6 text-white/70" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
        </div>

        <div className="space-y-8">
            <section>
                <h3 className="text-white font-bold tracking-widest border-b border-white/20 pb-2 mb-4 text-sm">CONTROLS</h3>
                <div className="grid grid-cols-2 gap-4 text-sm">
                    <div className="bg-white/5 p-3 rounded">
                        <div className="text-cyan-300 font-bold mb-1">KEYBOARD</div>
                        <div className="text-white/70 text-xs">WASD / ARROWS : Steer</div>
                        <div className="text-white/70 text-xs">SPACE : Fire</div>
                        <div className="text-white/70 text-xs">Q : Pull (Attract)</div>
                        <div className="text-white/70 text-xs">E : Push (Repel)</div>
                        <div className="text-white/70 text-xs">R : Reload</div>
                    </div>
                    <div className="bg-white/5 p-3 rounded">
                        <div className="text-purple-300 font-bold mb-1">TOUCH</div>
                        <div className="text-white/70 text-xs">LEFT : Joystick</div>
                        <div className="text-white/70 text-xs">RIGHT : Buttons</div>
                        <div className="text-white/70 text-xs">Fire, Pull, Push</div>
                    </div>
                </div>
            </section>

            <section>
                <h3 className="text-white font-bold tracking-widest border-b border-white/20 pb-2 mb-4 text-sm">ENTITIES</h3>
                <div className="space-y-3">
                    <div className="flex items-center gap-4">
                        <div className="w-8 h-8 rounded-full border border-green-500 bg-green-500/20 flex items-center justify-center text-xs font-bold text-green-500">O</div>
                        <div>
                            <div className="text-green-400 font-bold text-xs">ENERGY ORB</div>
                            <div className="text-white/50 text-[10px]">Restores Polarity Energy. Use PULL.</div>
                        </div>
                    </div>
                    <div className="flex items-center gap-4">
                         <div className="w-8 h-8 rotate-45 border border-red-500 bg-red-500/20 flex items-center justify-center text-[10px] font-bold text-red-500">▲</div>
                        <div>
                            <div className="text-red-400 font-bold text-xs">SEEKER</div>
                            <div className="text-white/50 text-[10px]">Standard enemy. Weak armor.</div>
                        </div>
                    </div>
                    <div className="flex items-center gap-4">
                        <div className="w-8 h-8 border border-yellow-500 bg-yellow-500/20 flex items-center justify-center text-[10px] font-bold text-yellow-500">■</div>
                        <div>
                            <div className="text-yellow-400 font-bold text-xs">MINE</div>
                            <div className="text-white/50 text-[10px]">Explosive. Use PUSH to repel.</div>
                        </div>
                    </div>
                    <div className="flex items-center gap-4">
                        <div className="w-8 h-8 rounded-full border border-blue-500 bg-blue-500/20 flex items-center justify-center text-[10px] font-bold text-blue-500">◎</div>
                        <div>
                            <div className="text-blue-400 font-bold text-xs">SNIPER</div>
                            <div className="text-white/50 text-[10px]">Fires projectiles from distance.</div>
                        </div>
                    </div>
                </div>
            </section>

            <section>
                <h3 className="text-white font-bold tracking-widest border-b border-white/20 pb-2 mb-4 text-sm">SYSTEMS</h3>
                <ul className="list-disc list-inside text-xs text-white/70 space-y-2">
                    <li><span className="text-cyan-300">AMMO:</span> Lasers recharge automatically when empty.</li>
                    <li><span className="text-cyan-300">SHIELD:</span> Regenerates if you avoid damage for 4 seconds.</li>
                    <li><span className="text-cyan-300">COMBO:</span> Destroy enemies quickly to increase score multiplier.</li>
                    <li><span className="text-cyan-300">MAGNET:</span> Energy drains while using Pull/Push. Collect Orbs to refill.</li>
                </ul>
            </section>
        </div>

        <button onClick={onClose} className="w-full mt-6 py-3 bg-cyan-600 hover:bg-cyan-500 text-white font-bold rounded transition-colors">ACKNOWLEDGE</button>
      </div>
    </div>
  );
};
