export interface LogEntry {
  id: string;
  timestamp: Date;
  type: 'info' | 'warning' | 'error' | 'success' | 'command';
  message: string;
  details?: string;
}

export interface SystemStatus {
  connection: 'online' | 'offline' | 'connecting';
  signalStrength: number;
  recording: boolean;
  nightVision: boolean;
  fps: number;
  latency: number;
}

export type Direction = 'forward' | 'backward' | 'left' | 'right' | 'stop';
