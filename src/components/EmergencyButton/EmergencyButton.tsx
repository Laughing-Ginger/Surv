import React, { useState, useCallback } from 'react';
import { useAppStore } from '../../store/useAppStore';
import { esp32Service } from '../../services/esp32.service';

// TEST MODE disable for normal use
const TEST_MODE = true;

export const EmergencyButton: React.FC = () => {
  const { addLog, pulseSignal, isConnected: realConnection } = useAppStore();
  const isConnected = TEST_MODE || realConnection;
  const [isActive, setIsActive] = useState(false);

  const handleEmergency = useCallback(async () => {
    if (isActive) {
      esp32Service.cancelTrick();
      setIsActive(false);
      addLog({
        type: 'info',
        message: 'EMERGENCY ABORTED',
        details: 'Maneuver cancelled',
      });
      return;
    }

    if (!isConnected) {
      addLog({
        type: 'warning',
        message: 'EMERGENCY FAILED',
        details: 'No vehicle connection',
      });
      return;
    }

    setIsActive(true);
    pulseSignal();
    
    addLog({
      type: 'warning',
      message: 'EMERGENCY PROTOCOL',
      details: 'Evasive maneuver initiated',
    });

    await esp32Service.performTrick('spin');
    setIsActive(false);
  }, [isActive, isConnected, addLog, pulseSignal]);

  const showVideo = isActive && isConnected;

  return (
    <div className="flex flex-col gap-3 mt-auto">
      <div 
        className={`overflow-hidden transition-all duration-300 ease-out ${
          showVideo ? 'h-40 opacity-100' : 'h-0 opacity-0'
        }`}
      >
        <div className="relative h-full border border-danger/40 bg-black overflow-hidden flex items-center justify-center">
          {/* Animated emergency placeholder */}
          <div className="absolute inset-0 bg-gradient-to-br from-danger/5 to-transparent" />
          <div className="relative flex flex-col items-center gap-2">
            <div className="w-12 h-12 border-2 border-danger/60 flex items-center justify-center animate-pulse">
              <svg className="w-6 h-6 text-danger" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <span className="text-xs font-mono text-danger/80 tracking-wider">EVASIVE PROTOCOL</span>
          </div>
          <div className="absolute inset-0 pointer-events-none border border-danger/20" />
          <div className="absolute top-1.5 left-1.5 flex items-center gap-1 bg-black/50 px-1 py-0.5">
            <div className="w-1.5 h-1.5 bg-danger animate-pulse" />
            <span className="text-[8px] font-mono text-danger tracking-wider">EVASIVE</span>
          </div>
          <div className="scanlines opacity-20" />
        </div>
      </div>

      <button
        onClick={handleEmergency}
        className={`
          w-full py-3 flex items-center justify-center gap-3
          border-2 font-display font-bold text-sm uppercase tracking-widest
          transition-all duration-200
          ${isActive 
            ? 'bg-danger/30 border-danger text-danger animate-pulse' 
            : 'bg-danger/10 border-danger/50 text-danger/80 hover:bg-danger/20 hover:border-danger hover:text-danger'
          }
        `}
      >
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
        </svg>
        <span>{isActive ? 'ABORT' : 'EMERGENCY'}</span>
      </button>
    </div>
  );
};

export default EmergencyButton;
