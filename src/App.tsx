import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import {
  Header,
  MainViewport,
  TacticalHUD,
  ControlPanel,
  StatusLog,
  QuickActions,
  BootSequence,
  EmergencyButton,
} from './components';
import type { MainViewportHandle } from './components/MainViewport/MainViewport';
import { useKeyboardControls, useSystemMonitor, useStaggeredTypewriter, useVideoRecorder } from './hooks';
import { useAppStore } from './store/useAppStore';
import { ESP32_CONFIG } from './config/esp32.config';
import { esp32Service } from './services/esp32.service';

const App: React.FC = () => {
  const [booted, setBooted] = useState(false);
  const viewportRef = useRef<MainViewportHandle>(null);
  
  useKeyboardControls();
  const { updateFPS } = useSystemMonitor();
  const { startRecording, stopRecording, downloadRecording, isRecording: isRecordingVideo } = useVideoRecorder();
  const [showLogs, setShowLogs] = useState(false);
  const { isConnected, isRecording, status, addLog, lastRecordingUrl } = useAppStore();

  // Initialize ESP32 service after boot, cleanup on unmount
  useEffect(() => {
    if (booted) {
      esp32Service.init();
    }
    return () => {
      esp32Service.destroy();
    };
  }, [booted]);

  const handleBootComplete = useCallback(() => {
    setBooted(true);
  }, []);

  const streamHost = useMemo(() => ESP32_CONFIG.HOST, []);

  // Video recording handlers
  const handleToggleRecording = useCallback(() => {
    const canvas = viewportRef.current?.getCanvas();
    if (!canvas) {
      addLog({ type: 'error', message: 'Cannot start recording', details: 'Viewport not ready' });
      return;
    }

    if (isRecordingVideo) {
      stopRecording();
    } else {
      startRecording(canvas);
    }
  }, [isRecordingVideo, startRecording, stopRecording, addLog]);

  const handleSnapshot = useCallback(() => {
    const canvas = viewportRef.current?.getCanvas();
    if (!canvas) {
      addLog({ type: 'error', message: 'Cannot capture', details: 'Viewport not ready' });
      return;
    }

    canvas.toBlob((blob) => {
      if (!blob) {
        addLog({ type: 'error', message: 'Snapshot failed' });
        return;
      }

      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const filename = `surv_snapshot_${timestamp}.jpg`;
      
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      addLog({
        type: 'success',
        message: 'Snapshot captured',
        details: filename,
      });
    }, 'image/jpeg', 0.95);
  }, [addLog]);

  const telemetryFields = useMemo(() => [
    { key: 'stream', value: streamHost },
    { key: 'protocol', value: 'WebSocket' },
    { key: 'resolution', value: '640×480' },
  ], [streamHost]);

  const { displayValues, activeField } = useStaggeredTypewriter(
    telemetryFields,
    isConnected,
    25,
    80
  );

  return (
    <>
      {!booted && <BootSequence onComplete={handleBootComplete} />}
      
      <div className={`h-screen w-screen bg-surface flex flex-col overflow-hidden transition-opacity duration-500 ${
        booted ? 'opacity-100' : 'opacity-0'
      }`}>
        <div className="ambient-noise" />
        <div className="scan-line z-50" />
        
        <div className="fixed inset-0 pointer-events-none overflow-hidden">
          <div className="absolute -top-40 -left-40 w-80 h-80 bg-primary/5 rounded-full blur-[120px]" />
          <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-accent/4 rounded-full blur-[150px]" />
        </div>

        <Header />

      <div className="flex-1 flex overflow-hidden relative z-10">
        <aside className="w-64 p-4 flex flex-col gap-4 border-r border-primary/10 relative overflow-hidden">
          <div className="data-rain">
            {`A7 F3 2B 9E\n00 1A C4 D8\nFF 92 4E 7B\n3C 8A F1 05\n6D 2E B9 44\nC1 7F 3A E6\n58 D4 0B 9C\nA2 6E F8 1D\n4B 83 C7 50\n9F 2A 65 DB\n07 E1 8C 3F\n7A B5 42 C9\nD6 1E 93 58\n2C A4 F0 7D\n8E 35 CB 6A\nE7 4C 19 B2\n`}
          </div>
          
          {/* Connection Status Card */}
          <div className="glass p-4 border border-primary/20">
            <div className="flex items-center gap-3 mb-4">
              <div className={`w-2.5 h-2.5 ${isConnected ? 'bg-primary' : 'bg-warning'} ${isConnected ? 'animate-heartbeat' : 'animate-pulse'}`} />
              <span className={`text-xs font-semibold uppercase tracking-wider ${isConnected ? 'text-primary' : 'text-warning'}`}>
                {isConnected ? 'Connected' : 'Disconnected'}
              </span>
            </div>
            <div className="space-y-2 text-xs font-mono">
              <div className="flex justify-between">
                <span className="text-text-muted">Stream</span>
                <span className={`text-text-secondary transition-opacity ${activeField === 0 ? 'opacity-100' : ''}`}>
                  {displayValues.stream || (isConnected ? '' : '—')}
                  {activeField === 0 && <span className="inline-block w-px h-3 bg-primary/60 ml-0.5 animate-pulse" />}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Protocol</span>
                <span className={`text-accent transition-opacity ${activeField === 1 ? 'opacity-100' : ''}`}>
                  {displayValues.protocol || (isConnected ? '' : '—')}
                  {activeField === 1 && <span className="inline-block w-px h-3 bg-accent/60 ml-0.5 animate-pulse" />}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Resolution</span>
                <span className={`text-text-secondary transition-opacity ${activeField === 2 ? 'opacity-100' : ''}`}>
                  {displayValues.resolution || (isConnected ? '' : '—')}
                  {activeField === 2 && <span className="inline-block w-px h-3 bg-primary/60 ml-0.5 animate-pulse" />}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">FPS</span>
                <span className="text-primary tabular-nums">{isConnected ? status.fps : '—'}</span>
              </div>
            </div>
          </div>

          <div className="glass p-4 border border-primary/20 flex-1">
            <h3 className="text-xs font-semibold text-primary uppercase tracking-wider mb-4">Controls</h3>
            <ControlPanel />
          </div>

          <EmergencyButton />
        </aside>

        <main className="flex-1 p-4 flex flex-col gap-4">
          <div className="flex-1 relative video-frame overflow-hidden border border-primary/30">
            <MainViewport ref={viewportRef} onFrameUpdate={updateFPS} />
            <TacticalHUD />
            {isRecording && (
              <div className="absolute top-3 left-3 z-30 flex items-center gap-2 animate-rec-blink">
                <div className="w-2 h-2 bg-red-500" />
                <span className="text-[11px] font-mono font-bold text-red-500 tracking-widest">REC</span>
              </div>
            )}
          </div>

          <div className="glass p-3 border border-primary/20">
            <QuickActions 
              onToggleRecording={handleToggleRecording}
              onSnapshot={handleSnapshot}
              onDownloadRecording={downloadRecording}
              hasRecording={!!lastRecordingUrl}
            />
          </div>
        </main>

        <aside className={`transition-all duration-300 ease-out border-l border-primary/10 ${showLogs ? 'w-80' : 'w-12'}`}>
          <div className="h-full p-2 flex flex-col">
            <button
              onClick={() => setShowLogs(!showLogs)}
              className={`w-full mb-2 p-2 border transition-all duration-200 ${
                showLogs 
                  ? 'bg-primary/10 border-primary/40 text-primary' 
                  : 'bg-surface-elevated border-primary/20 text-text-muted hover:text-primary hover:border-primary/40'
              }`}
            >
              <svg 
                className={`w-4 h-4 mx-auto transition-transform duration-300 ${showLogs ? 'rotate-180' : ''}`} 
                fill="none" viewBox="0 0 24 24" stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>

            <div className={`flex-1 glass border border-primary/20 overflow-hidden transition-opacity duration-200 ${showLogs ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
              <div className="p-3 border-b border-primary/20">
                <h3 className="text-xs font-semibold text-primary uppercase tracking-wider">Activity Log</h3>
              </div>
              <div className="h-[calc(100%-3rem)] overflow-hidden">
                <StatusLog />
              </div>
            </div>
          </div>
        </aside>
      </div>

      <footer className="h-10 bg-surface-elevated/80 border-t border-white/5 flex items-center justify-between px-6 z-10">
        <div className="flex items-center gap-4">
          <span className="text-xs text-primary/50 font-display tracking-wider">SURV COMMAND</span>
          <span className="text-[10px] text-text-muted/50 font-mono">v1.0.0</span>
        </div>
        <div className="flex items-center gap-2">
          <div className={`w-1.5 h-1.5 transition-colors ${isConnected ? 'bg-primary/70 animate-heartbeat' : 'bg-warning/50 animate-pulse'}`} />
          <span className={`text-[10px] font-mono tracking-wider ${isConnected ? 'text-primary/50' : 'text-warning/50'}`}>
            {isConnected ? 'STREAM ACTIVE' : 'NO SIGNAL'}
          </span>
        </div>
      </footer>
      </div>
    </>
  );
};

export default App;
