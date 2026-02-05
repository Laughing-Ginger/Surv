import React from 'react';
import { useAppStore } from '../../store/useAppStore';
import { esp32Service } from '../../services/esp32.service';

interface QuickActionsProps {
  onToggleRecording: () => void;
  onSnapshot: () => void;
  onDownloadRecording: () => void;
  hasRecording: boolean;
}

export const QuickActions: React.FC<QuickActionsProps> = ({
  onToggleRecording,
  onSnapshot,
  onDownloadRecording,
  hasRecording,
}) => {
  const { nightVision, toggleNightVision, recording } = useAppStore();

  const handleNightVision = async () => {
    const newState = !nightVision;
    await esp32Service.setLED(newState);
    toggleNightVision();
  };

  return (
    <div className="flex items-center justify-center gap-3">
      {/* Night Vision / IR LED */}
      <button
        onClick={handleNightVision}
        className={`group flex items-center gap-3 px-5 py-3 transition-all duration-200 border ${
          nightVision
            ? 'bg-warning/20 border-warning/60 text-warning glow-green'
            : 'bg-surface-elevated/80 border-primary/30 text-text-secondary hover:border-primary/60 hover:text-primary'
        }`}
      >
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          {nightVision ? (
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
          ) : (
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
          )}
        </svg>
        <span className="text-sm font-semibold tracking-wide uppercase">
          {nightVision ? 'IR ON' : 'IR OFF'}
        </span>
      </button>

      {/* Recording */}
      <button
        onClick={onToggleRecording}
        className={`group flex items-center gap-3 px-5 py-3 transition-all duration-200 border ${
          recording
            ? 'bg-danger/20 border-danger/60 text-danger glow-red'
            : 'bg-surface-elevated/80 border-primary/30 text-text-secondary hover:border-primary/60 hover:text-primary'
        }`}
      >
        {recording ? (
          <>
            <div className="relative">
              <div className="w-4 h-4 bg-danger rounded-sm" />
              <div className="absolute inset-0 bg-danger rounded-sm animate-ping opacity-50" />
            </div>
            <span className="text-sm font-semibold tracking-wide uppercase">STOP</span>
          </>
        ) : (
          <>
            <div className="w-4 h-4 rounded-full border-2 border-current flex items-center justify-center">
              <div className="w-2 h-2 rounded-full bg-current" />
            </div>
            <span className="text-sm font-semibold tracking-wide uppercase">REC</span>
          </>
        )}
      </button>

      {/* Download Recording - only show if there's a recording */}
      {hasRecording && !recording && (
        <button
          onClick={onDownloadRecording}
          className="flex items-center gap-3 px-5 py-3 bg-surface-elevated/80 border border-accent/30 text-text-secondary hover:border-accent/60 hover:text-accent transition-all duration-200 active:scale-95"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
          </svg>
          <span className="text-sm font-semibold tracking-wide uppercase">SAVE</span>
        </button>
      )}

      {/* Snapshot */}
      <button
        onClick={onSnapshot}
        className="flex items-center gap-3 px-5 py-3 bg-surface-elevated/80 border border-primary/30 text-text-secondary hover:border-accent/60 hover:text-accent transition-all duration-200 active:scale-95"
      >
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
        <span className="text-sm font-semibold tracking-wide uppercase">CAPTURE</span>
      </button>
    </div>
  );
};

export default QuickActions;
