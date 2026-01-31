import { useEffect, useRef, useCallback } from 'react';
import { useAppStore } from '../store/useAppStore';
import { ESP32_CONFIG } from '../config/esp32.config';

export const useSystemMonitor = () => {
  const { setStatus, addLog, isConnected } = useAppStore();
  const frameCountRef = useRef(0);
  const lastFpsUpdateRef = useRef(0);

  // Initialize ref on mount
  useEffect(() => {
    lastFpsUpdateRef.current = Date.now();
  }, []);

  // Simulate signal strength variations
  useEffect(() => {
    const interval = setInterval(() => {
      if (!isConnected) {
        setStatus({ signalStrength: 0 });
        return;
      }

      const baseStrength = 75;
      const variation = Math.random() * 20 - 10;
      const strength = Math.min(100, Math.max(0, baseStrength + variation));
      setStatus({ signalStrength: Math.round(strength) });
    }, 2000);

    return () => clearInterval(interval);
  }, [setStatus, isConnected]);

  // Track FPS
  const updateFPS = useCallback(() => {
    frameCountRef.current++;
    const now = Date.now();
    const elapsed = now - lastFpsUpdateRef.current;
    
    if (elapsed >= 1000) {
      const fps = Math.round((frameCountRef.current * 1000) / elapsed);
      setStatus({ fps });
      frameCountRef.current = 0;
      lastFpsUpdateRef.current = now;
    }
  }, [setStatus]);

  // Initial connection simulation
  useEffect(() => {
    addLog({
      type: 'info',
      message: 'System initializing...',
    });
    addLog({
      type: 'info',
      message: 'Waiting for camera stream',
      details: `Target: ${ESP32_CONFIG.BASE_URL}`,
    });
  }, [addLog]);

  return {
    updateFPS,
  };
};
