import React, { useState, useEffect } from 'react';
import { useAppStore } from '../../store/useAppStore';

export const Header: React.FC = () => {
  const { status, isConnected, isRecording } = useAppStore();
  const [time, setTime] = useState(new Date());
  const [clockFlicker, setClockFlicker] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  // Occasional clock flicker
  useEffect(() => {
    const flickerInterval = setInterval(() => {
      if (Math.random() > 0.7) { // 30% chance
        setClockFlicker(true);
        setTimeout(() => setClockFlicker(false), 50 + Math.random() * 100);
      }
    }, 8000);
    return () => clearInterval(flickerInterval);
  }, []);

  return (
    <header className="h-12 bg-surface-elevated/90 backdrop-blur-sm border-b border-white/5 flex items-center justify-between px-6 relative z-20">
      {/* Logo & Title */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2.5">
          <div className="relative">
            <div className="w-7 h-7 bg-primary/20 border border-primary/30 flex items-center justify-center">
              <svg className="w-3.5 h-3.5 text-primary/80" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
              </svg>
            </div>
          </div>
          <div className="flex flex-col">
            <h1 className="text-primary/90 font-display font-semibold text-sm tracking-wider">
              SURV
            </h1>
            <span className="text-white/20 text-[9px] tracking-[0.15em] uppercase">
              Command Center
            </span>
          </div>
        </div>
      </div>

      {/* Center - Status Indicators */}
      <div className="hidden md:flex items-center gap-6">
        <div className="flex items-center gap-2">
          <span className="text-white/30 text-[10px] uppercase tracking-wider">Unit</span>
          <span className="text-primary/70 font-mono text-xs">RECON-01</span>
        </div>
        <div className="w-px h-4 bg-white/10" />
        <div className="flex items-center gap-2">
          <span className="text-white/30 text-[10px] uppercase tracking-wider">Signal</span>
          <div className="flex items-end gap-0.5 h-2.5">
            {[...Array(4)].map((_, i) => (
              <div
                key={i}
                className={`w-0.5 transition-all ${
                  (status.signalStrength / 100) * 4 > i ? 'bg-primary/60' : 'bg-white/10'
                }`}
                style={{ height: `${(i + 1) * 25}%` }}
              />
            ))}
          </div>
        </div>
        {isRecording && (
          <>
            <div className="w-px h-4 bg-white/10" />
            <div className="flex items-center gap-1.5 text-warning/70">
              <div className="w-1.5 h-1.5 bg-warning animate-pulse" />
              <span className="text-[10px] tracking-widest">REC</span>
            </div>
          </>
        )}
      </div>

      <div className="flex items-center gap-4">
        <div className={`flex items-center gap-2 px-3 py-1.5 border transition-all ${
          isConnected 
            ? 'bg-primary/5 border-primary/30' 
            : 'bg-warning/5 border-warning/30 text-warning/80'
        } ${isConnected ? 'animate-heartbeat' : ''}`}>
          <div className={`w-1.5 h-1.5 ${isConnected ? 'bg-primary' : 'bg-warning animate-pulse'}`} />
          <span className={`text-[10px] tracking-widest uppercase ${isConnected ? 'text-primary/90' : 'text-warning/80'}`}>
            {isConnected ? 'Online' : 'Offline'}
          </span>
        </div>

        <div className="w-px h-5 bg-white/10" />

        <div className={`flex flex-col items-end transition-opacity duration-75 ${clockFlicker ? 'opacity-40' : 'opacity-100'}`}>
          <span className="text-primary/80 font-mono text-sm tabular-nums">
            {time.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })}
          </span>
          <span className="text-white/30 text-[10px] font-mono tracking-wider">
            {time.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toUpperCase()}
          </span>
        </div>
      </div>
    </header>
  );
};

export default Header;
