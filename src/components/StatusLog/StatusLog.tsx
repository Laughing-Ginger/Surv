import React, { useEffect, useRef } from 'react';
import { useAppStore } from '../../store/useAppStore';
import type { LogEntry } from '../../types';

const formatTime = (date: Date) => {
  return date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
};

const LogEntryItem: React.FC<{ entry: LogEntry }> = ({ entry }) => {
  const colorMap = {
    info: 'text-text-secondary',
    warning: 'text-warning',
    error: 'text-danger',
    success: 'text-primary',
    command: 'text-accent',
  };

  const prefixMap = {
    info: '[INFO]',
    warning: '[WARN]',
    error: '[ERR!]',
    success: '[OK]',
    command: '[CMD]',
  };

  return (
    <div className="py-2 px-3 hover:bg-primary/5 transition-colors font-mono text-xs border-l-2 border-transparent hover:border-primary/50">
      <div className="flex items-start gap-2">
        <span className={`${colorMap[entry.type]} font-bold flex-shrink-0`}>
          {prefixMap[entry.type]}
        </span>
        <span className="text-text-secondary flex-1">
          {entry.message}
        </span>
      </div>
      {entry.details && (
        <p className="text-text-muted mt-1 ml-[4.5rem] truncate">
          → {entry.details}
        </p>
      )}
      <span className="text-[9px] text-text-muted/50 ml-[4.5rem] mt-1 block">
        {formatTime(entry.timestamp)}
      </span>
    </div>
  );
};

export const StatusLog: React.FC = () => {
  const { logs, clearLogs, addLog } = useAppStore();
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [logs.length]);

  useEffect(() => {
    addLog({ type: 'info' as const, message: 'System initialized' });
    
    const ambientMessages = [
      { type: 'info' as const, message: 'Telemetry sync', details: 'Buffer OK' },
      { type: 'info' as const, message: 'Frame buffer', details: 'Nominal' },
      { type: 'info' as const, message: 'Signal check', details: 'Stable' },
      { type: 'info' as const, message: 'Memory', details: 'Within limits' },
      { type: 'info' as const, message: 'Heartbeat', details: 'ACK received' },
    ];
    
    const ambientInterval = setInterval(() => {
      const msg = ambientMessages[Math.floor(Math.random() * ambientMessages.length)];
      addLog(msg);
    }, 15000 + Math.random() * 10000);
    
    return () => clearInterval(ambientInterval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto divide-y divide-primary/10"
      >
        {logs.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-text-muted gap-2 p-8">
            <span className="text-primary/30 font-mono text-2xl">_</span>
            <span className="text-xs font-mono uppercase tracking-wider">No activity</span>
          </div>
        ) : (
          logs.map((entry) => (
            <LogEntryItem key={entry.id} entry={entry} />
          ))
        )}
      </div>

      {/* Footer */}
      {logs.length > 0 && (
        <div className="p-3 border-t border-primary/20">
          <button
            onClick={clearLogs}
            className="w-full py-2 bg-danger/10 hover:bg-danger/20 border border-danger/30 hover:border-danger/50 text-danger text-xs font-bold uppercase tracking-wider transition-colors"
          >
            Clear Log
          </button>
        </div>
      )}
    </div>
  );
};

export default StatusLog;
