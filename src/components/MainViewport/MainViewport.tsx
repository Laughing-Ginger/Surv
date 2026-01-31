import React, { useRef, useEffect, useState } from 'react';
import { useAppStore } from '../../store/useAppStore';
import { ESP32_CONFIG } from '../../config/esp32.config';

// Minimal corner brackets with occasional glitch
const PersistentHUD: React.FC<{ isConnected: boolean }> = ({ 
  isConnected
}) => (
  <>
    {/* Corner Brackets - with glitch animation */}
    <div className={`absolute top-2 left-2 w-4 h-4 border-l border-t transition-colors bracket-glitch ${isConnected ? 'border-primary/40' : 'border-white/10'}`} />
    <div className={`absolute top-2 right-2 w-4 h-4 border-r border-t transition-colors bracket-glitch-delay ${isConnected ? 'border-primary/40' : 'border-white/10'}`} />
    <div className={`absolute bottom-2 left-2 w-4 h-4 border-l border-b transition-colors bracket-glitch-delay ${isConnected ? 'border-primary/40' : 'border-white/10'}`} />
    <div className={`absolute bottom-2 right-2 w-4 h-4 border-r border-b transition-colors bracket-glitch ${isConnected ? 'border-primary/40' : 'border-white/10'}`} />
  </>
);

interface MainViewportProps {
  onFrameUpdate?: () => void;
}

export const MainViewport: React.FC<MainViewportProps> = ({ onFrameUpdate }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const { nightVision, isConnected, setStatus, addLog } = useAppStore();
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [flicker, setFlicker] = useState(false);
  const [streamSrc, setStreamSrc] = useState<string | null>(null);
  const hasConnectedRef = useRef(false);
  const hasErrorRef = useRef(false);
  const cameraSocketRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const previousBlobUrlRef = useRef<string | null>(null);

  // Micro flicker effect every ~10s
  useEffect(() => {
    const flickerInterval = setInterval(() => {
      setFlicker(true);
      setTimeout(() => setFlicker(false), 100);
    }, 10000 + Math.random() * 5000);
    return () => clearInterval(flickerInterval);
  }, []);

  useEffect(() => {
    const img = imgRef.current;
    
    if (!img) return;
    
    const handleLoad = () => {
      setIsLoading(false);
      setHasError(false);
      setStatus({ connection: 'online' });
      if (!hasConnectedRef.current) {
        hasConnectedRef.current = true;
        addLog({
          type: 'success',
          message: 'Stream connected',
          details: `ESP32-CAM online at ${ESP32_CONFIG.BASE_URL}`,
        });
      }
      onFrameUpdate?.();
    };

    const handleError = () => {
      setHasError(true);
      setIsLoading(false);
      setStatus({ connection: 'offline' });
      if (!hasErrorRef.current) {
        hasErrorRef.current = true;
        addLog({
          type: 'error',
          message: 'Stream unavailable',
          details: `Unable to reach ${ESP32_CONFIG.STREAM_URL}`,
        });
      }
    };
    
    img.addEventListener('load', handleLoad);
    img.addEventListener('error', handleError);
    
    return () => {
      img.removeEventListener('load', handleLoad);
      img.removeEventListener('error', handleError);
    };
  }, [onFrameUpdate, setStatus, addLog]);

  useEffect(() => {
    const connectCameraSocket = () => {
      try {
        const ws = new WebSocket(ESP32_CONFIG.WS.CAMERA);
        ws.binaryType = 'blob';
        cameraSocketRef.current = ws;

        ws.onopen = () => {
          setIsLoading(true);
        };

        ws.onmessage = (event) => {
          const blobUrl = URL.createObjectURL(event.data as Blob);
          const prevUrl = previousBlobUrlRef.current;

          setStreamSrc(blobUrl);
          setIsLoading(false);
          setHasError(false);
          setStatus({ connection: 'online' });

          if (!hasConnectedRef.current) {
            hasConnectedRef.current = true;
            addLog({
              type: 'success',
              message: 'Stream connected',
              details: `ESP32-CAM online at ${ESP32_CONFIG.BASE_URL}`,
            });
          }

          if (prevUrl && prevUrl.startsWith('blob:')) {
            try {
              URL.revokeObjectURL(prevUrl);
            } catch {
              // ignore
            }
          }

          previousBlobUrlRef.current = blobUrl;
        };

        ws.onclose = () => {
          setHasError(true);
          setIsLoading(false);
          setStatus({ connection: 'offline' });
          if (!hasErrorRef.current) {
            hasErrorRef.current = true;
            addLog({
              type: 'error',
              message: 'Stream unavailable',
              details: `WS disconnected: ${ESP32_CONFIG.WS.CAMERA}`,
            });
          }
          if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
          reconnectTimerRef.current = window.setTimeout(connectCameraSocket, 2000);
        };

        ws.onerror = () => {
          setHasError(true);
          setIsLoading(false);
          setStatus({ connection: 'offline' });
        };
      } catch {
        setHasError(true);
        setIsLoading(false);
        setStatus({ connection: 'offline' });
      }
    };

    connectCameraSocket();

    return () => {
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      cameraSocketRef.current?.close();
      if (previousBlobUrlRef.current && previousBlobUrlRef.current.startsWith('blob:')) {
        try {
          URL.revokeObjectURL(previousBlobUrlRef.current);
        } catch {
          // ignore
        }
      }
    };
  }, [addLog, setStatus]);

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full bg-black overflow-hidden transition-opacity duration-100 ${flicker ? 'opacity-95' : 'opacity-100'}`}
      style={{
        boxShadow: isConnected 
          ? 'inset 0 0 30px rgba(16, 185, 129, 0.1), inset 0 0 60px rgba(0,0,0,0.5)' 
          : 'inset 0 0 60px rgba(0,0,0,0.8)'
      }}
    >
      {/* Persistent HUD - Always visible */}
      <PersistentHUD isConnected={isConnected && !hasError} />

      {/* Loading State */}
      {isLoading && !hasError && (
        <div className="absolute inset-0 flex items-center justify-center z-30 bg-surface">
          <div className="flex flex-col items-center gap-4">
            <div className="relative">
              {/* Cyberpunk loading spinner */}
              <div className="w-16 h-16 border-2 border-primary/30" />
              <div className="absolute inset-0 w-16 h-16 border-2 border-primary border-t-transparent animate-spin" />
              <div className="absolute inset-2 w-12 h-12 border border-accent/50 border-b-transparent animate-spin" style={{ animationDirection: 'reverse', animationDuration: '1.5s' }} />
            </div>
            <div className="text-center">
              <span className="text-sm text-primary font-display tracking-wider">CONNECTING</span>
              <div className="flex items-center justify-center gap-1 mt-2">
                <span className="w-1 h-1 bg-primary animate-pulse" style={{ animationDelay: '0ms' }} />
                <span className="w-1 h-1 bg-primary animate-pulse" style={{ animationDelay: '200ms' }} />
                <span className="w-1 h-1 bg-primary animate-pulse" style={{ animationDelay: '400ms' }} />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Error / No Signal State - Tactical */}
      {(hasError || !isConnected) && (
        <div className="absolute inset-0 flex items-center justify-center z-25">
          <div className="flex flex-col items-center gap-3 text-center">
            {/* Minimal signal icon */}
            <div className="relative">
              <div className="w-12 h-12 flex items-center justify-center border border-warning/30 bg-black/40">
                <svg className="w-5 h-5 text-warning/70" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M18.364 5.636a9 9 0 010 12.728m-3.536-3.536a4 4 0 010-5.656m-8.486 8.486a9 9 0 010-12.728m3.536 3.536a4 4 0 010 5.656" />
                </svg>
              </div>
            </div>
            <div className="font-mono">
              <p className="text-warning/80 font-medium tracking-[0.2em] text-xs">NO SIGNAL</p>
              <p className="text-white/20 text-[10px] mt-1 tracking-wider">STANDBY</p>
            </div>
          </div>
        </div>
      )}

      {/* MJPEG Stream */}
      <img
        ref={imgRef}
        src={streamSrc ?? ''}
        alt="Live Feed"
        className={`absolute inset-0 w-full h-full object-contain transition-all duration-300 ${
          nightVision ? 'night-vision' : ''
        } ${isLoading || hasError ? 'opacity-0' : 'opacity-100'}`}
        crossOrigin="anonymous"
      />
      
      {/* Scanlines - always visible */}
      <div className="scanlines opacity-30" />
      
      {/* Grid overlay - tech feel */}
      <div className="grid-overlay opacity-40" />
      
      {/* Vignette - stronger */}
      <div className="vignette" />

      {/* Corner wear effect */}
      <div className="absolute top-0 left-0 w-16 h-16 bg-gradient-to-br from-black/50 to-transparent pointer-events-none" />
      <div className="absolute top-0 right-0 w-16 h-16 bg-gradient-to-bl from-black/50 to-transparent pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-16 h-16 bg-gradient-to-tr from-black/50 to-transparent pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-16 h-16 bg-gradient-to-tl from-black/50 to-transparent pointer-events-none" />
    </div>
  );
};

export default MainViewport;
