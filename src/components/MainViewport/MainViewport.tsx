import React, { useRef, useEffect, useState, useCallback, forwardRef, useImperativeHandle } from 'react';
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

export interface MainViewportHandle {
  getCanvas: () => HTMLCanvasElement | null;
  captureSnapshot: () => Blob | null;
}

export const MainViewport = forwardRef<MainViewportHandle, MainViewportProps>(({ onFrameUpdate }, ref) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const offscreenImgRef = useRef<HTMLImageElement | null>(null);
  const { nightVision, isConnected, setStatus, addLog } = useAppStore();
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [flicker, setFlicker] = useState(false);
  const [canvasDimensions, setCanvasDimensions] = useState({ width: 640, height: 480 });
  const hasConnectedRef = useRef(false);
  const hasErrorRef = useRef(false);
  const cameraSocketRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const previousBlobUrlRef = useRef<string | null>(null);
  
  // Reconnection state for exponential backoff
  const reconnectAttemptRef = useRef(0);
  const maxReconnectAttempts = 10;

  // Expose canvas and snapshot methods via ref
  useImperativeHandle(ref, () => ({
    getCanvas: () => canvasRef.current,
    captureSnapshot: () => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      
      return new Promise<Blob | null>((resolve) => {
        canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.95);
      }) as unknown as Blob | null;
    },
  }), []);

  // Draw frame to canvas
  const drawFrame = useCallback((img: HTMLImageElement) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Update canvas size if image dimensions changed
    if (img.naturalWidth !== canvasDimensions.width || img.naturalHeight !== canvasDimensions.height) {
      setCanvasDimensions({ width: img.naturalWidth || 640, height: img.naturalHeight || 480 });
      canvas.width = img.naturalWidth || 640;
      canvas.height = img.naturalHeight || 480;
    }

    // Apply night vision filter via canvas
    if (nightVision) {
      ctx.filter = 'brightness(1.3) contrast(1.1) saturate(0.8) hue-rotate(40deg)';
    } else {
      ctx.filter = 'none';
    }

    ctx.drawImage(img, 0, 0);
    onFrameUpdate?.();
  }, [nightVision, canvasDimensions.width, canvasDimensions.height, onFrameUpdate]);

  // Calculate exponential backoff delay
  const getReconnectDelay = useCallback(() => {
    const baseDelay = 1000;
    const maxDelay = 30000;
    const delay = Math.min(baseDelay * Math.pow(1.5, reconnectAttemptRef.current), maxDelay);
    return delay + (Math.random() * 500); // Add jitter
  }, []);

  // Micro flicker effect every ~10s
  useEffect(() => {
    const flickerInterval = setInterval(() => {
      setFlicker(true);
      setTimeout(() => setFlicker(false), 100);
    }, 10000 + Math.random() * 5000);
    return () => clearInterval(flickerInterval);
  }, []);

  // Create offscreen image for loading frames
  useEffect(() => {
    offscreenImgRef.current = new Image();
    offscreenImgRef.current.crossOrigin = 'anonymous';
    
    return () => {
      offscreenImgRef.current = null;
    };
  }, []);

  useEffect(() => {
    // Support two modes: live device via WS, or local camera via getUserMedia
    type LocalStarter = (() => Promise<void>) & { _cleanup?: () => void };
    const startLocalCamera: LocalStarter = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        const video = document.createElement('video');
        video.autoplay = true;
        video.playsInline = true;
        video.muted = true;
        video.srcObject = stream;

        let mounted = true;

        const drawLoop = () => {
          if (!mounted) return;
          try {
            const imgEl = video as HTMLVideoElement;
            if (imgEl.videoWidth && imgEl.videoHeight) {
              // create a temporary image-like object to reuse drawFrame
              const canvas = canvasRef.current;
              if (canvas) {
                if (canvas.width !== imgEl.videoWidth || canvas.height !== imgEl.videoHeight) {
                  canvas.width = imgEl.videoWidth;
                  canvas.height = imgEl.videoHeight;
                  setCanvasDimensions({ width: imgEl.videoWidth, height: imgEl.videoHeight });
                }
                const ctx = canvas.getContext('2d');
                if (ctx) {
                  if (nightVision) {
                    ctx.filter = 'brightness(1.3) contrast(1.1) saturate(0.8) hue-rotate(40deg)';
                  } else {
                    ctx.filter = 'none';
                  }
                  ctx.drawImage(imgEl, 0, 0, canvas.width, canvas.height);
                }
                setIsLoading(false);
                setHasError(false);
                setStatus({ connection: 'online' });
                onFrameUpdate?.();
              }
            }
          } catch (err) {
            console.debug('draw error', err);
          }
          requestAnimationFrame(drawLoop);
        };

        requestAnimationFrame(drawLoop);

        // store references for cleanup
        cameraSocketRef.current = null;
        previousBlobUrlRef.current = null;
        hasConnectedRef.current = true;
        addLog({ type: 'success', message: 'Local camera connected' });

        // cleanup function will stop tracks
        (startLocalCamera as LocalStarter)._cleanup = () => {
          mounted = false;
          try {
            stream.getTracks().forEach(t => t.stop());
          } catch (e) {
            console.debug('error stopping tracks', e);
          }
        };
      } catch (err) {
        setHasError(true);
        setIsLoading(false);
        setStatus({ connection: 'offline' });
        addLog({ type: 'error', message: 'Local camera access denied', details: (err instanceof Error) ? err.message : String(err) });
      }
    };

    const connectCameraSocket = () => {
      // If configured to use local camera, start that instead
      if (ESP32_CONFIG.USE_LOCAL_CAMERA) {
        startLocalCamera();
        return;
      }

      // Check max reconnect attempts
      if (reconnectAttemptRef.current >= maxReconnectAttempts) {
        addLog({
          type: 'error',
          message: 'Camera connection failed',
          details: 'Max reconnection attempts reached',
        });
        return;
      }

      try {
        const ws = new WebSocket(ESP32_CONFIG.WS.CAMERA);
        ws.binaryType = 'blob';
        cameraSocketRef.current = ws;

        ws.onopen = () => {
          setIsLoading(true);
          reconnectAttemptRef.current = 0; // Reset on successful connection
          hasErrorRef.current = false;
        };

        ws.onmessage = (event) => {
          const blobUrl = URL.createObjectURL(event.data as Blob);
          const prevUrl = previousBlobUrlRef.current;
          
          const img = offscreenImgRef.current;
          if (img) {
            img.onload = () => {
              drawFrame(img);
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

              // Revoke previous blob URL after new frame is drawn
              if (prevUrl && prevUrl.startsWith('blob:')) {
                try {
                  URL.revokeObjectURL(prevUrl);
                } catch {
                  // ignore
                }
              }
            };
            img.src = blobUrl;
          }

          previousBlobUrlRef.current = blobUrl;
        };

        ws.onclose = (event) => {
          setHasError(true);
          setIsLoading(false);
          setStatus({ connection: 'offline' });
          
          if (!event.wasClean) {
            if (!hasErrorRef.current) {
              hasErrorRef.current = true;
              addLog({
                type: 'error',
                message: 'Stream disconnected',
                details: `WS closed: ${ESP32_CONFIG.WS.CAMERA}`,
              });
            }
            
            reconnectAttemptRef.current++;
            const delay = getReconnectDelay();
            
            if (reconnectAttemptRef.current < maxReconnectAttempts) {
              addLog({
                type: 'warning',
                message: 'Reconnecting camera...',
                details: `Attempt ${reconnectAttemptRef.current}/${maxReconnectAttempts} in ${Math.round(delay / 1000)}s`,
              });
            }
            
            if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
            reconnectTimerRef.current = window.setTimeout(connectCameraSocket, delay);
          }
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
      // Copy ref values to local variables for cleanup
      const reconnectTimer = reconnectTimerRef.current;
      const previousBlobUrl = previousBlobUrlRef.current;
      const cameraSocket = cameraSocketRef.current;

      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      cameraSocket?.close();
      if (previousBlobUrl && previousBlobUrl.startsWith('blob:')) {
        try {
          URL.revokeObjectURL(previousBlobUrl);
        } catch {
          // ignore
        }
      }

      // If local camera was started, call its cleanup if present
      try {
        const starter = startLocalCamera as unknown as { _cleanup?: () => void };
        if (starter && typeof starter._cleanup === 'function') {
          starter._cleanup();
        }
      } catch (e) {
        console.debug('error during local cleanup', e);
      }
    };
  }, [addLog, setStatus, drawFrame, getReconnectDelay, nightVision, onFrameUpdate]);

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

      {/* Canvas-based video stream for recording support */}
      <canvas
        ref={canvasRef}
        width={canvasDimensions.width}
        height={canvasDimensions.height}
        className={`absolute inset-0 w-full h-full object-contain transition-all duration-300 ${
          isLoading || hasError ? 'opacity-0' : 'opacity-100'
        }`}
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
});

MainViewport.displayName = 'MainViewport';

export default MainViewport;
