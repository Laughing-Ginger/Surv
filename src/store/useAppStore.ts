import { create } from 'zustand';
import type { LogEntry, SystemStatus } from '../types';

interface AppState {
  status: SystemStatus;
  setStatus: (status: Partial<SystemStatus>) => void;
  isConnected: boolean;
  isRecording: boolean;
  logs: LogEntry[];
  addLog: (log: Omit<LogEntry, 'id' | 'timestamp'>) => void;
  clearLogs: () => void;
  // Changed from Set to string[] for serializability
  activeKeys: string[];
  setActiveKey: (key: string, active: boolean) => void;
  nightVision: boolean;
  toggleNightVision: () => void;
  pulseSignal: () => void;
  recording: boolean;
  toggleRecording: () => void;
  // Video recording state
  recordedChunks: Blob[];
  addRecordedChunk: (chunk: Blob) => void;
  clearRecordedChunks: () => void;
  lastRecordingUrl: string | null;
  setLastRecordingUrl: (url: string | null) => void;
}

// Helper to generate unique IDs without crypto.randomUUID() in reducers
let logIdCounter = 0;
const generateLogId = () => `log_${Date.now()}_${++logIdCounter}`;

export const useAppStore = create<AppState>((set, get) => ({
  status: {
    connection: 'connecting',
    signalStrength: 0,
    recording: false,
    nightVision: false,
    fps: 0,
    latency: 0,
  },
  
  isConnected: false,
  isRecording: false,

  setStatus: (newStatus) =>
    set((state) => {
      const updatedStatus = { ...state.status, ...newStatus };
      return {
        status: updatedStatus,
        isConnected: updatedStatus.connection === 'online',
      };
    }),

  logs: [],

  addLog: (log) => {
    const timestamp = new Date();
    const id = generateLogId();
    set((state) => ({
      logs: [{ ...log, id, timestamp }, ...state.logs].slice(0, 100),
    }));
  },

  clearLogs: () => set({ logs: [] }),

  // Changed from Set to array
  activeKeys: [],

  setActiveKey: (key, active) =>
    set((state) => {
      if (active && !state.activeKeys.includes(key)) {
        return { activeKeys: [...state.activeKeys, key] };
      }
      if (!active && state.activeKeys.includes(key)) {
        return { activeKeys: state.activeKeys.filter((k) => k !== key) };
      }
      return state;
    }),

  nightVision: false,

  toggleNightVision: () => {
    const newState = !get().nightVision;
    get().addLog({ type: 'info', message: `NV ${newState ? 'ON' : 'OFF'}` });
    set({ nightVision: newState });
  },

  pulseSignal: () => {
    const currentSignal = get().status.signalStrength;
    const drop = Math.floor(Math.random() * 15) + 8;
    const droppedSignal = Math.max(0, currentSignal - drop);
    
    set((state) => ({
      status: { ...state.status, signalStrength: droppedSignal }
    }));
    
    setTimeout(() => {
      set((state) => ({
        status: { ...state.status, signalStrength: currentSignal }
      }));
    }, 250 + Math.random() * 150);
  },

  recording: false,

  toggleRecording: () => {
    const newState = !get().recording;
    get().addLog({
      type: newState ? 'success' : 'info',
      message: newState ? 'Recording STARTED' : 'Recording STOPPED',
    });
    set({ recording: newState, isRecording: newState });
  },

  // Video recording
  recordedChunks: [],
  
  addRecordedChunk: (chunk) =>
    set((state) => ({
      recordedChunks: [...state.recordedChunks, chunk],
    })),

  clearRecordedChunks: () => set({ recordedChunks: [] }),

  lastRecordingUrl: null,
  
  setLastRecordingUrl: (url) => {
    // Revoke previous URL to prevent memory leaks
    const prevUrl = get().lastRecordingUrl;
    if (prevUrl) {
      try {
        URL.revokeObjectURL(prevUrl);
      } catch {
        // ignore
      }
    }
    set({ lastRecordingUrl: url });
  },
}));
