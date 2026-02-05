import { ESP32_CONFIG } from '../config/esp32.config';
import { useAppStore } from '../store/useAppStore';
import type { Direction } from '../types';

interface TrickStep {
  direction: Direction;
  duration: number;
}

type ConnectionState = 'disconnected' | 'connecting' | 'connected' | 'error';

interface ConnectionStatus {
  state: ConnectionState;
  retryCount: number;
  lastError?: string;
}

const EMERGENCY_SPIN: TrickStep[] = [
  { direction: 'left', duration: 2000 },
  { direction: 'stop', duration: 100 },
];

class ESP32Service {
  private trickAbortController: AbortController | null = null;
  private _isPerformingTrick = false;
  private carSocket: WebSocket | null = null;
  private carSocketReconnectTimer: number | null = null;
  private _isInitialized = false;
  
  // Enhanced connection state
  private connectionStatus: ConnectionStatus = {
    state: 'disconnected',
    retryCount: 0,
  };

  get isPerformingTrick(): boolean {
    return this._isPerformingTrick;
  }

  get isInitialized(): boolean {
    return this._isInitialized;
  }

  get connectionState(): ConnectionState {
    return this.connectionStatus.state;
  }

  /**
   * Initialize the service - call this explicitly when app is ready
   */
  init(): void {
    if (this._isInitialized) return;
    this._isInitialized = true;
    if (ESP32_CONFIG.USE_LOCAL_CAMERA) {
      useAppStore.getState().addLog({ type: 'info', message: 'Local camera mode enabled - skipping car socket' });
      return;
    }
    this.connectCarSocket();
  }

  /**
   * Cleanup all connections and timers
   */
  destroy(): void {
    this.cancelTrick();
    this.clearReconnectTimer();
    
    if (this.carSocket) {
      this.carSocket.onclose = null; 
      this.carSocket.close();
      this.carSocket = null;
    }
    
    this._isInitialized = false;
    this.connectionStatus = { state: 'disconnected', retryCount: 0 };
  }

  private clearReconnectTimer(): void {
    if (this.carSocketReconnectTimer) {
      window.clearTimeout(this.carSocketReconnectTimer);
      this.carSocketReconnectTimer = null;
    }
  }

  /**
   * Calculate exponential backoff delay with jitter
   */
  private getReconnectDelay(): number {
    const { INITIAL_DELAY, MAX_DELAY, BACKOFF_MULTIPLIER } = ESP32_CONFIG.RECONNECT;
    const delay = Math.min(
      INITIAL_DELAY * Math.pow(BACKOFF_MULTIPLIER, this.connectionStatus.retryCount),
      MAX_DELAY
    );
    // Add jitter (±20%)
    const jitter = delay * 0.2 * (Math.random() * 2 - 1);
    return Math.round(delay + jitter);
  }

  private connectCarSocket(): void {
    if (!this._isInitialized) return;
    if (this.carSocket?.readyState === WebSocket.OPEN) return;
    if (this.carSocket?.readyState === WebSocket.CONNECTING) return;

    // Check max retries
    if (this.connectionStatus.retryCount >= ESP32_CONFIG.RECONNECT.MAX_RETRIES) {
      this.connectionStatus.state = 'error';
      this.connectionStatus.lastError = 'Max reconnection attempts reached';
      useAppStore.getState().addLog({
        type: 'error',
        message: 'Car control connection failed',
        details: 'Max retry attempts reached. Call esp32Service.reconnect() to try again.',
      });
      return;
    }

    this.connectionStatus.state = 'connecting';

    try {
      this.carSocket = new WebSocket(ESP32_CONFIG.WS.CAR_INPUT);
      
      this.carSocket.onopen = () => {
        this.connectionStatus = { state: 'connected', retryCount: 0 };
        useAppStore.getState().addLog({
          type: 'success',
          message: 'Car control connected',
          details: `WS: ${ESP32_CONFIG.WS.CAR_INPUT}`,
        });
      };
      
      this.carSocket.onclose = (event) => {
        this.connectionStatus.state = 'disconnected';
        
        if (!event.wasClean && this._isInitialized) {
          this.connectionStatus.retryCount++;
          const delay = this.getReconnectDelay();
          
          useAppStore.getState().addLog({
            type: 'warning',
            message: 'Car control disconnected',
            details: `Reconnecting in ${Math.round(delay / 1000)}s (attempt ${this.connectionStatus.retryCount}/${ESP32_CONFIG.RECONNECT.MAX_RETRIES})`,
          });
          
          this.clearReconnectTimer();
          this.carSocketReconnectTimer = window.setTimeout(() => this.connectCarSocket(), delay);
        }
      };
      
      this.carSocket.onerror = () => {
        this.connectionStatus.state = 'error';
        this.connectionStatus.lastError = 'WebSocket error';
      };
    } catch (error) {
      this.connectionStatus.state = 'error';
      this.connectionStatus.lastError = error instanceof Error ? error.message : 'Unknown error';
      useAppStore.getState().addLog({
        type: 'error',
        message: 'Car control init failed',
        details: this.connectionStatus.lastError,
      });
    }
  }

  /**
   * Force reconnection (resets retry counter)
   */
  reconnect(): void {
    this.clearReconnectTimer();
    if (this.carSocket) {
      this.carSocket.onclose = null;
      this.carSocket.close();
      this.carSocket = null;
    }
    this.connectionStatus = { state: 'disconnected', retryCount: 0 };
    this.connectCarSocket();
  }

  private sendCarInput(key: string, value: string): boolean {
    // In local camera/dev mode, don't attempt network control
    if (ESP32_CONFIG.USE_LOCAL_CAMERA) {
      useAppStore.getState().addLog({ type: 'info', message: 'Local mode: skipped sending car input' });
      return false;
    }
    if (!this.carSocket || this.carSocket.readyState !== WebSocket.OPEN) {
      if (this._isInitialized && this.connectionStatus.state !== 'connecting') {
        this.connectCarSocket();
      }
      return false;
    }

    try {
      this.carSocket.send(`${key},${value}`);
      return true;
    } catch (error) {
      useAppStore.getState().addLog({
        type: 'error',
        message: 'Command failed',
        details: error instanceof Error ? error.message : 'Unknown error',
      });
      return false;
    }
  }

  private sleep(ms: number, signal?: AbortSignal): Promise<void> {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(resolve, ms);
      signal?.addEventListener('abort', () => {
        clearTimeout(timeout);
        reject(new DOMException('Aborted', 'AbortError'));
      });
    });
  }

  async setLED(on: boolean): Promise<boolean> {
    const value = on ? '255' : '0';
    const success = this.sendCarInput(ESP32_CONFIG.CAR_INPUT.LIGHT_KEY, value);
    if (success) {
      useAppStore.getState().addLog({
        type: 'command',
        message: `LED ${on ? 'ON' : 'OFF'}`,
        details: `Sent: ${ESP32_CONFIG.CAR_INPUT.LIGHT_KEY},${value}`,
      });
    }
    return success;
  }

  async move(direction: Direction): Promise<boolean> {
    const valueMap: Record<Direction, string> = {
      forward: ESP32_CONFIG.CAR_INPUT.MOVE_VALUES.FORWARD,
      backward: ESP32_CONFIG.CAR_INPUT.MOVE_VALUES.BACKWARD,
      left: ESP32_CONFIG.CAR_INPUT.MOVE_VALUES.LEFT,
      right: ESP32_CONFIG.CAR_INPUT.MOVE_VALUES.RIGHT,
      stop: ESP32_CONFIG.CAR_INPUT.MOVE_VALUES.STOP,
    };
    const value = valueMap[direction];
    const success = this.sendCarInput(ESP32_CONFIG.CAR_INPUT.MOVE_KEY, value);
    if (success && direction !== 'stop') {
      useAppStore.getState().addLog({
        type: 'command',
        message: `MOVE: ${direction.toUpperCase()}`,
        details: `Sent: ${ESP32_CONFIG.CAR_INPUT.MOVE_KEY},${value}`,
      });
    }
    return success;
  }

  async stop(): Promise<boolean> {
    if (this._isPerformingTrick) this.cancelTrick();
    const value = ESP32_CONFIG.CAR_INPUT.MOVE_VALUES.STOP;
    const success = this.sendCarInput(ESP32_CONFIG.CAR_INPUT.MOVE_KEY, value);
    if (success) {
      useAppStore.getState().addLog({
        type: 'command',
        message: 'STOP',
        details: `Sent: ${ESP32_CONFIG.CAR_INPUT.MOVE_KEY},${value}`,
      });
    }
    return success;
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async performTrick(_type: 'spin'): Promise<boolean> {
    if (this._isPerformingTrick) {
      this.cancelTrick();
      await this.sleep(100);
    }

    this._isPerformingTrick = true;
    this.trickAbortController = new AbortController();
    const { signal } = this.trickAbortController;

    try {
      for (const step of EMERGENCY_SPIN) {
        if (signal.aborted) break;
        await this.move(step.direction);
        await this.sleep(step.duration, signal);
      }
      await this.move('stop');
      return true;
    } catch {
      await this.move('stop');
      return false;
    } finally {
      this._isPerformingTrick = false;
      this.trickAbortController = null;
    }
  }

  cancelTrick(): void {
    this.trickAbortController?.abort();
  }

  getStreamUrl(): string {
    return ESP32_CONFIG.STREAM_URL;
  }
}

export const esp32Service = new ESP32Service();
