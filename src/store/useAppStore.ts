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
  activeKeys: Set<string>;
  setActiveKey: (key: string, active: boolean) => void;
  nightVision: boolean;
  toggleNightVision: () => void;
  pulseSignal: () => void;
  recording: boolean;
  toggleRecording: () => void;
}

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

  addLog: (log) =>
    set((state) => ({
      logs: [
        { ...log, id: crypto.randomUUID(), timestamp: new Date() },
        ...state.logs,
      ].slice(0, 100),
    })),

  clearLogs: () => set({ logs: [] }),

  activeKeys: new Set<string>(),

  setActiveKey: (key, active) =>
    set((state) => {
      const newKeys = new Set(state.activeKeys);
      active ? newKeys.add(key) : newKeys.delete(key);
      return { activeKeys: newKeys };
    }),

  nightVision: false,

  toggleNightVision: () =>
    set((state) => {
      const newState = !state.nightVision;
      get().addLog({ type: 'info', message: `NV ${newState ? 'ON' : 'OFF'}` });
      return { nightVision: newState };
    }),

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

  toggleRecording: () =>
    set((state) => {
      const newState = !state.recording;
      get().addLog({
        type: newState ? 'success' : 'info',
        message: newState ? 'Recording STARTED' : 'Recording STOPPED',
      });
      return { recording: newState, isRecording: newState };
    }),
}));
