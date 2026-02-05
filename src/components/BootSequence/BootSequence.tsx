import React, { useState, useEffect, useCallback, useMemo } from 'react';

interface BootSequenceProps {
  onComplete: () => void;
}

const generateHexStrings = (count: number): string[] => 
  Array.from({ length: count }, () => 
    Math.random().toString(16).slice(2, 10).toUpperCase()
  );

const bootMessages = [
  { text: 'INITIALIZING SURV MODULES', delay: 0 },
  { text: 'LOADING KERNEL DRIVERS', delay: 150 },
  { text: 'MOUNTING SECURE FILESYSTEM', delay: 300 },
  { text: 'LINKING CAMERA NODE', delay: 450 },
  { text: 'ESTABLISHING MJPEG STREAM', delay: 600 },
  { text: 'AUTHENTICATING CONTROL BUS', delay: 750 },
  { text: 'CALIBRATING MOTOR INTERFACE', delay: 900 },
  { text: 'VERIFYING ENCRYPTION KEYS', delay: 1050 },
  { text: 'SYSTEM READY', delay: 1200 },
];

export const BootSequence: React.FC<BootSequenceProps> = ({ onComplete }) => {
  const [visibleMessages, setVisibleMessages] = useState<number>(0);
  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState<'boot' | 'ready' | 'fade'>('boot');
  const [glitchActive, setGlitchActive] = useState(false);
  const [showFlash, setShowFlash] = useState(false);

  const leftDataRain = useMemo(() => generateHexStrings(50), []);
  const rightDataRain = useMemo(() => generateHexStrings(50), []);
  const triggerGlitch = useCallback(() => {
    setGlitchActive(true);
    setTimeout(() => setGlitchActive(false), 50);
  }, []);

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    
    bootMessages.forEach((msg, index) => {
      const timer = setTimeout(() => {
        setVisibleMessages(index + 1);
        setProgress(Math.min(((index + 1) / bootMessages.length) * 100, 100));
        // Trigger glitch 
        if (index % 3 === 0) triggerGlitch();
      }, msg.delay);
      timers.push(timer);
    });

    // Flash effect before ready
    const flashTimer = setTimeout(() => setShowFlash(true), 1250);
    timers.push(flashTimer);
    const flashOffTimer = setTimeout(() => setShowFlash(false), 1350);
    timers.push(flashOffTimer);

    const readyTimer = setTimeout(() => setPhase('ready'), 1400);
    timers.push(readyTimer);

    const fadeTimer = setTimeout(() => setPhase('fade'), 1900);
    timers.push(fadeTimer);

    const completeTimer = setTimeout(() => onComplete(), 2400);
    timers.push(completeTimer);

    // Random micro-glitches during boot
    const glitchInterval = setInterval(() => {
      if (Math.random() > 0.7) triggerGlitch();
    }, 200);

    return () => {
      timers.forEach(t => clearTimeout(t));
      clearInterval(glitchInterval);
    };
  }, [onComplete, triggerGlitch]);

  return (
    <div 
      className={`fixed inset-0 z-50 bg-[#040806] flex items-center justify-center transition-opacity duration-500 ${
        phase === 'fade' ? 'opacity-0' : 'opacity-100'
      } ${glitchActive ? 'boot-glitch' : ''}`}
    >
      {/* Flash and other efecr */}
      {showFlash && (
        <div className="absolute inset-0 bg-primary/20 z-50 pointer-events-none" />
      )}

      <div className="ambient-noise" />
      <div className="absolute inset-0 grid-overlay opacity-15" />
      <div className="scan-line" />
      
      <div className="absolute left-4 top-0 bottom-0 w-16 overflow-hidden opacity-20 pointer-events-none">
        <div className="data-rain font-mono text-[8px] text-primary">
          {leftDataRain.map((hex, i) => (
            <div key={i} style={{ animationDelay: `${i * 0.1}s` }}>
              {hex}
            </div>
          ))}
        </div>
      </div>
      <div className="absolute right-4 top-0 bottom-0 w-16 overflow-hidden opacity-20 pointer-events-none">
        <div className="data-rain font-mono text-[8px] text-primary" style={{ animationDelay: '0.5s' }}>
          {rightDataRain.map((hex, i) => (
            <div key={i} style={{ animationDelay: `${i * 0.1}s` }}>
              {hex}
            </div>
          ))}
        </div>
      </div>
      
      {/* MOOOOARE EFFECT */}
      {/* Vignette */}
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_center,transparent_0%,transparent_50%,rgba(0,0,0,0.6)_100%)]" />

      {/* Main terminal container */}
      <div className="relative z-10 w-full max-w-lg mx-8">
        {/* Outer glow */}
        <div className="absolute -inset-8 bg-primary/5 blur-3xl rounded-lg" />
        
        {/* Terminal box */}
        <div className="relative bg-[#050908]/95 border border-primary/25 p-8 backdrop-blur-sm">
          {/* Corner brackets */}
          <div className="absolute -top-px -left-px w-5 h-5 border-l-2 border-t-2 border-primary/50" />
          <div className="absolute -top-px -right-px w-5 h-5 border-r-2 border-t-2 border-primary/50" />
          <div className="absolute -bottom-px -left-px w-5 h-5 border-l-2 border-b-2 border-primary/50" />
          <div className="absolute -bottom-px -right-px w-5 h-5 border-r-2 border-b-2 border-primary/50" />
          
          {/* Header */}
          <div className="flex items-center gap-3 mb-6 pb-3 border-b border-primary/20">
            <div className={`w-2 h-2 rounded-full ${phase === 'ready' ? 'bg-primary animate-ping' : 'bg-primary/50 animate-pulse'}`} />
            <h1 className="text-primary font-display text-lg tracking-[0.2em] font-bold">
              SURV COMMAND CENTER
            </h1>
            <span className="text-primary/30 font-mono text-[10px] ml-auto">v1.0.0</span>
          </div>
          
          {/* Boot messages */}
          <div className="font-mono text-[11px] space-y-1.5 mb-6">
            {bootMessages.slice(0, visibleMessages).map((msg, index) => {
              const isCurrentLine = index === visibleMessages - 1 && phase === 'boot';
              const isSystemReady = msg.text === 'SYSTEM READY';
              const isComplete = index < visibleMessages - 1 || phase !== 'boot';
              
              return (
                <div 
                  key={index}
                  className={`flex items-center gap-2 transition-all duration-100 ${
                    isCurrentLine
                      ? 'text-primary translate-x-1' 
                      : isSystemReady && phase !== 'boot'
                        ? 'text-primary font-semibold'
                        : 'text-primary/40'
                  }`}
                >
                  <span className={`w-1 h-1 flex-shrink-0 ${
                    isCurrentLine 
                      ? 'bg-primary animate-pulse scale-150' 
                      : isComplete 
                        ? 'bg-primary/50' 
                        : 'bg-primary/20'
                  }`} />
                  <span className="tracking-wider flex-1">
                    {msg.text}
                    {isCurrentLine && (
                      <span className="inline-block w-1.5 h-3 ml-1 bg-primary animate-pulse align-middle" />
                    )}
                  </span>
                  <span className={`min-w-[28px] text-right flex-shrink-0 text-[10px] ${
                    isComplete ? 'text-primary/60' : ''
                  }`}>
                    {isComplete ? '[OK]' : ''}
                  </span>
                </div>
              );
            })}
          </div>
          
          {/* Progress bar */}
          <div className="mb-4">
            <div className="flex justify-between text-[9px] font-mono mb-1">
              <span className="text-primary/30 tracking-wider">SYSTEM LOAD</span>
              <span className="text-primary/70 tabular-nums">{Math.round(progress)}%</span>
            </div>
            <div className="h-1 bg-black/40 border border-primary/15 overflow-hidden relative">
              <div 
                className="h-full bg-gradient-to-r from-primary/50 via-primary to-primary/50 transition-all duration-150"
                style={{ width: `${progress}%` }}
              />
              {/* Scanline on progress bar */}
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent animate-pulse" />
            </div>
          </div>
          
          {/* Online indicator */}
          <div className={`flex items-center gap-2 transition-all duration-300 ${
            phase === 'ready' || phase === 'fade' ? 'opacity-100 scale-100' : 'opacity-0 scale-95'
          }`}>
            <div className="relative">
              <div className="w-2 h-2 bg-primary animate-heartbeat" />
              <div className="absolute inset-0 w-2 h-2 bg-primary animate-ping opacity-40" />
            </div>
            <span className="text-primary text-xs font-mono tracking-[0.15em] font-bold uppercase">
              System Online
            </span>
            <div className="flex-1" />
            <span className="text-primary/40 text-[9px] font-mono">READY</span>
          </div>
        </div>
      </div>
      
      {/* Decorative lines */}
      <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-primary/30 to-transparent" />
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-primary/15 to-transparent" />
      
      {/* Corner markers with animations */}
      <div className={`absolute top-4 left-4 w-8 h-8 border-l-2 border-t-2 transition-all duration-300 ${phase === 'ready' ? 'border-primary/50' : 'border-primary/20'}`} />
      <div className={`absolute top-4 right-4 w-8 h-8 border-r-2 border-t-2 transition-all duration-300 ${phase === 'ready' ? 'border-primary/50' : 'border-primary/20'}`} />
      <div className={`absolute bottom-4 left-4 w-8 h-8 border-l-2 border-b-2 transition-all duration-300 ${phase === 'ready' ? 'border-primary/50' : 'border-primary/20'}`} />
      <div className={`absolute bottom-4 right-4 w-8 h-8 border-r-2 border-b-2 transition-all duration-300 ${phase === 'ready' ? 'border-primary/50' : 'border-primary/20'}`} />
      
      {/* HUD elements */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 text-primary/30 text-[8px] font-mono tracking-widest">
        ◆ SURV BOOT SEQUENCE ◆
      </div>
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 text-primary/20 text-[8px] font-mono">
        {phase === 'boot' ? 'LOADING...' : phase === 'ready' ? '[ PRESS ANY KEY ]' : ''}
      </div>
    </div>
  );
};

export default BootSequence;
