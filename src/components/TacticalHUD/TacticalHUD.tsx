import React, { useState, useEffect } from 'react';
import { useAppStore } from '../../store/useAppStore';

export const TacticalHUD: React.FC = () => {
  const { status, nightVision, isConnected } = useAppStore();
  const [currentTime, setCurrentTime] = useState(new Date());
  const [displaySignal, setDisplaySignal] = useState(status.signalStrength);

  // Time update
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Signal fluctuation effect
  useEffect(() => {
    const fluctuateSignal = () => {
      const base = status.signalStrength;
      const fluctuation = Math.floor(Math.random() * 10) - 5; // -5 to +5
      const newSignal = Math.max(0, Math.min(100, base + fluctuation));
      setDisplaySignal(newSignal);
      
      // Recover to base after short delay
      setTimeout(() => {
        setDisplaySignal(base);
      }, 300);
    };

    const interval = setInterval(fluctuateSignal, 3000 + Math.random() * 2000);
    return () => clearInterval(interval);
  }, [status.signalStrength]);

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  };

  return (
    <div className="absolute inset-0 pointer-events-none z-20 font-mono">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
        <svg className="w-20 h-20 opacity-30" viewBox="0 0 80 80" fill="none">
          {/* Outer ring */}
          <circle cx="40" cy="40" r="30" stroke="currentColor" strokeWidth="0.5" className="text-primary/50" />
          {/* Inner ring */}
          <circle cx="40" cy="40" r="15" stroke="currentColor" strokeWidth="0.5" className="text-primary/30" />
          {/* Crosshair lines */}
          <line x1="40" y1="5" x2="40" y2="20" stroke="currentColor" strokeWidth="0.5" className="text-primary/40" />
          <line x1="40" y1="60" x2="40" y2="75" stroke="currentColor" strokeWidth="0.5" className="text-primary/40" />
          <line x1="5" y1="40" x2="20" y2="40" stroke="currentColor" strokeWidth="0.5" className="text-primary/40" />
          <line x1="60" y1="40" x2="75" y2="40" stroke="currentColor" strokeWidth="0.5" className="text-primary/40" />
          {/* Center dot */}
          <circle cx="40" cy="40" r="1.5" fill="currentColor" className="text-primary/60" />
          {/* Sweep line */}
          <line 
            x1="40" y1="40" x2="40" y2="10" 
            stroke="currentColor" 
            strokeWidth="1" 
            className="text-primary/40 origin-center"
            style={{ 
              transformOrigin: '40px 40px',
              animation: 'spin 6s linear infinite'
            }} 
          />
        </svg>
      </div>
      
      {nightVision && (
        <div className="absolute top-3 left-16">
          <div className="flex items-center gap-1.5">
            <div className="w-1.5 h-1.5 bg-warning animate-pulse" />
            <span className="text-warning/80 text-[10px] tracking-widest">IR</span>
          </div>
        </div>
      )}

      <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between text-[10px]">
        <div className="flex items-center gap-4">
          <span className="text-primary/60 tabular-nums">{formatTime(currentTime)}</span>
          <span className="text-white/25">640×480</span>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <div className="flex items-end gap-px h-2.5">
              {[...Array(4)].map((_, i) => {
                const active = (displaySignal / 100) * 4 > i;
                return (
                  <div
                    key={i}
                    className={`w-0.5 transition-colors duration-150 ${
                      active ? 'bg-primary/70' : 'bg-white/10'
                    }`}
                    style={{ height: `${(i + 1) * 25}%` }}
                  />
                );
              })}
            </div>
            <span className="text-white/30 tabular-nums w-6">{displaySignal}</span>
          </div>

          <div className="flex items-center gap-1">
            <span className="text-white/25">FPS</span>
            <span className="text-primary/60 tabular-nums">{status.fps}</span>
          </div>

          <span className={`tracking-wider ${
            isConnected ? 'text-primary/60' : 'text-warning/60'
          }`}>
            {isConnected ? 'LINK' : 'WAIT'}
          </span>
        </div>
      </div>
    </div>
  );
};

export default TacticalHUD;
