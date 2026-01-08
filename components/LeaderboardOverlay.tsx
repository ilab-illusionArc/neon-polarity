import React, { useState, useEffect } from 'react';
import { LeaderboardEntry, OnlineScoreEntry } from '../types';
import { firebaseService, FirebaseDebugInfo } from '../services/FirebaseService';

interface LeaderboardOverlayProps {
  onClose: () => void;
  highlightDate?: string | null;
  onlineEnabled: boolean;
}

export const LeaderboardOverlay: React.FC<LeaderboardOverlayProps> = ({ onClose, highlightDate, onlineEnabled }) => {
  const canShowGlobal = onlineEnabled && firebaseService.debugInfo.isConfigured;
  const [tab, setTab] = useState<'local' | 'global'>('local');
  const [localScores, setLocalScores] = useState<LeaderboardEntry[]>([]);
  const [globalScores, setGlobalScores] = useState<OnlineScoreEntry[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showConfirmClear, setShowConfirmClear] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  
  // Debug State
  const [debugInfo, setDebugInfo] = useState<FirebaseDebugInfo>(firebaseService.debugInfo);

  // Load Local Scores
  useEffect(() => {
    try {
      const data = localStorage.getItem('neon_leaderboard');
      if (data) {
        setLocalScores(JSON.parse(data));
      }
    } catch (e) {
      console.error('Failed to load local leaderboard', e);
    }
  }, []);

  // Poll Debug Info
  useEffect(() => {
      const interval = setInterval(() => {
          setDebugInfo({ ...firebaseService.debugInfo });
      }, 500);

      // Trigger Auth if missing
      if (tab === 'global' && !firebaseService.currentUser) {
          firebaseService.signInAnon();
      }

      return () => clearInterval(interval);
  }, [tab]);

  // Load Global Data
  useEffect(() => {
    if (tab === 'global' && canShowGlobal) {
      setIsLoading(true);
      setErrorMsg(null);
      
      firebaseService.getGlobalScores()
        .then(data => {
            setGlobalScores(data);
            setIsLoading(false);
        })
        .catch((e) => {
            let msg = "Connection Error";
            if (e.message?.includes("offline")) msg = "Network Offline";
            if (e.message?.includes("index")) msg = "Missing Index (Check Console)";
            setErrorMsg(msg);
            setIsLoading(false);
        });
    }
  }, [tab, canShowGlobal]);

  const clearLocalScores = () => {
    localStorage.removeItem('neon_leaderboard');
    setLocalScores([]);
    setShowConfirmClear(false);
  };

  const formatDate = (val: string | number) => {
    try {
      const d = new Date(val);
      return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    } catch {
      return '';
    }
  };

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md safe-padding animate-fade-in pointer-events-auto">
      <div className="relative w-[min(90vw,500px)] h-[min(80vh,600px)] p-6 md:p-8 rounded-2xl bg-slate-900/90 border border-cyan-500/30 shadow-[0_0_50px_rgba(34,211,238,0.2)] flex flex-col gap-4">
        
        {/* Header */}
        <div className="flex justify-between items-center pb-2">
          <h2 className="text-2xl md:text-3xl font-black text-cyan-400 tracking-widest italic">LEADERBOARD</h2>
          <button onClick={onClose} className="text-white/60 hover:text-white transition-colors">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-white/10">
            <button 
                onClick={() => setTab('local')}
                className={`flex-1 py-2 font-bold tracking-widest text-sm transition-colors ${tab === 'local' ? 'text-cyan-400 border-b-2 border-cyan-400 bg-cyan-900/20' : 'text-white/40 hover:text-white/70'}`}
            >
                LOCAL
            </button>
            {canShowGlobal && (
                <button 
                    onClick={() => setTab('global')}
                    className={`flex-1 py-2 font-bold tracking-widest text-sm transition-colors ${tab === 'global' ? 'text-purple-400 border-b-2 border-purple-400 bg-purple-900/20' : 'text-white/40 hover:text-white/70'}`}
                >
                    GLOBAL
                </button>
            )}
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar bg-black/20 rounded p-2 relative flex flex-col">
           
           {/* LOCAL TAB */}
           {tab === 'local' && (
             <div className="flex flex-col gap-2">
               {localScores.length === 0 ? (
                 <div className="text-center text-white/40 py-8 font-mono">NO RECORDS YET</div>
               ) : (
                 localScores.map((entry, idx) => {
                   const isHighlight = highlightDate === entry.date;
                   return (
                     <div key={idx} className={`flex items-center justify-between p-3 rounded border ${isHighlight ? 'bg-cyan-900/40 border-cyan-400/50' : 'bg-white/5 border-transparent'} transition-all`}>
                       <div className="flex items-center gap-4">
                         <span className={`font-mono font-bold text-lg w-6 ${idx < 3 ? 'text-yellow-400' : 'text-white/40'}`}>#{idx + 1}</span>
                         <div className="flex flex-col">
                           <span className="text-white font-bold tracking-wide text-sm md:text-base">{entry.name}</span>
                           <span className="text-xs text-white/30 font-mono">{formatDate(entry.date)}</span>
                         </div>
                       </div>
                       <span className="font-mono text-cyan-300 font-bold text-lg tracking-wider">{entry.score.toLocaleString()}</span>
                     </div>
                   );
                 })
               )}
               {localScores.length > 0 && (
                  <div className="mt-4 pt-4 border-t border-white/10 flex justify-center">
                    {!showConfirmClear ? (
                        <button onClick={() => setShowConfirmClear(true)} className="text-xs text-red-400 hover:text-red-300 underline font-mono">CLEAR LOCAL DATA</button>
                    ) : (
                        <div className="flex gap-4">
                            <span className="text-xs text-white/60">CONFIRM?</span>
                            <button onClick={clearLocalScores} className="text-xs text-red-400 font-bold hover:underline">YES</button>
                            <button onClick={() => setShowConfirmClear(false)} className="text-xs text-white hover:underline">CANCEL</button>
                        </div>
                    )}
                  </div>
               )}
             </div>
           )}

           {/* GLOBAL TAB */}
           {tab === 'global' && canShowGlobal && (
               <div className="flex flex-col h-full">
                  <>
                    {(errorMsg || debugInfo.dbError) && (
                        <div className="bg-red-900/20 border border-red-500/30 text-red-200 p-2 text-xs mb-2 text-center rounded">
                            {errorMsg || debugInfo.dbError}
                        </div>
                    )}
                    
                    {debugInfo.authError && (
                        <div className="bg-orange-900/20 border border-orange-500/30 text-orange-200 p-2 text-xs mb-2 text-center rounded font-mono">
                            AUTH ERROR: {debugInfo.authError}
                        </div>
                    )}

                    {isLoading ? (
                        <div className="flex-1 flex items-center justify-center">
                            <div className="w-8 h-8 border-4 border-purple-500 border-t-transparent rounded-full animate-spin"></div>
                        </div>
                    ) : (
                        <div className="flex flex-col gap-2">
                            {globalScores.length === 0 && !errorMsg ? (
                                <div className="text-center text-white/40 py-8 font-mono">NO GLOBAL RECORDS FOUND</div>
                            ) : (
                                globalScores.map((entry, idx) => (
                                    <div key={entry.id || idx} className={`flex items-center justify-between p-3 rounded border ${entry.uid === debugInfo.authUid ? 'bg-purple-900/40 border-purple-400/50' : 'bg-white/5 border-transparent'}`}>
                                        <div className="flex items-center gap-4">
                                            <span className={`font-mono font-bold text-lg w-6 ${idx < 3 ? 'text-yellow-400' : 'text-white/40'}`}>#{idx + 1}</span>
                                            <div className="flex flex-col">
                                                <span className="text-white font-bold tracking-wide text-sm md:text-base">{entry.name}</span>
                                                {entry.uid === debugInfo.authUid && <span className="text-[10px] text-purple-300 tracking-wider">YOU</span>}
                                            </div>
                                        </div>
                                        <span className="font-mono text-purple-300 font-bold text-lg tracking-wider">{entry.score.toLocaleString()}</span>
                                    </div>
                                ))
                            )}
                        </div>
                    )}

                    {/* FIREBASE DEBUG STATUS PANEL */}
                    <div className="mt-auto pt-2 border-t border-white/10">
                        <div className="bg-black/40 rounded p-2 text-[10px] font-mono text-white/40 flex flex-col gap-1">
                            <div className="flex justify-between items-center text-xs font-bold text-white/60 mb-1">
                                <span>FIREBASE STATUS</span>
                                <span className={debugInfo.authUid ? "text-green-400" : "text-red-400"}>
                                    {debugInfo.authUid ? "● ONLINE" : "● OFFLINE"}
                                </span>
                            </div>
                            <div className="flex justify-between">
                                <span>CONFIGURED:</span>
                                <span>{debugInfo.isConfigured ? "YES" : "NO"}</span>
                            </div>
                            <div className="flex justify-between">
                                <span>AUTH UID:</span>
                                <span title={debugInfo.authUid || ""}>{debugInfo.authUid ? debugInfo.authUid.slice(0,6)+"..." : "NONE"}</span>
                            </div>
                            <div className="flex justify-between">
                                <span>LAST ERROR:</span>
                                <span className="text-red-300 max-w-[120px] truncate">{debugInfo.authError || debugInfo.dbError || "NONE"}</span>
                            </div>
                            <div className="flex justify-between">
                                <span>LAST SAVE:</span>
                                <span className={debugInfo.lastWriteStatus?.includes("Success") ? "text-green-300" : "text-white/40"}>
                                    {debugInfo.lastWriteTime ? new Date(debugInfo.lastWriteTime).toLocaleTimeString() : "NEVER"}
                                </span>
                            </div>
                        </div>
                    </div>
                  </>
               </div>
           )}

        </div>

        <button 
            onClick={onClose}
            className="w-full py-3 bg-white/10 hover:bg-white/20 text-white font-bold rounded border border-white/20 text-sm tracking-widest transition-all"
        >
            CLOSE
        </button>

      </div>
    </div>
  );
};