import { ESP32_CONFIG } from '../config/esp32.config';
import { useAppStore } from '../store/useAppStore';
import type { Direction } from '../types';

interface TrickStep {
  direction: Direction;
  duration: number;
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
  private isCarSocketConnecting = false;

  constructor() {
    this.connectCarSocket();
  }

  get isPerformingTrick(): boolean {
    return this._isPerformingTrick;
  }

  private connectCarSocket(): void {
    if (this.isCarSocketConnecting) return;
    if (this.carSocket && this.carSocket.readyState === WebSocket.OPEN) return;
    if (this.carSocket && this.carSocket.readyState === WebSocket.CONNECTING) return;

    this.isCarSocketConnecting = true;
    try {
      this.carSocket = new WebSocket(ESP32_CONFIG.WS.CAR_INPUT);
      this.carSocket.onopen = () => {
        this.isCarSocketConnecting = false;
        useAppStore.getState().addLog({
          type: 'success',
          message: 'Car control connected',
          details: `WS: ${ESP32_CONFIG.WS.CAR_INPUT}`,
        });
      };
      this.carSocket.onclose = () => {
        this.isCarSocketConnecting = false;
        if (this.carSocketReconnectTimer) window.clearTimeout(this.carSocketReconnectTimer);
        this.carSocketReconnectTimer = window.setTimeout(() => this.connectCarSocket(), 2000);
      };
      this.carSocket.onerror = () => {
        this.isCarSocketConnecting = false;
        useAppStore.getState().addLog({
          type: 'error',
          message: 'Car control error',
          details: `WS error: ${ESP32_CONFIG.WS.CAR_INPUT}`,
        });
      };
    } catch (error) {
      this.isCarSocketConnecting = false;
      useAppStore.getState().addLog({
        type: 'error',
        message: 'Car control init failed',
        details: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }

  private sendCarInput(key: string, value: string): boolean {
    if (!this.carSocket || this.carSocket.readyState !== WebSocket.OPEN) {
      this.connectCarSocket();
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

  async performTrick(_name: 'spin'): Promise<boolean> {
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
    } catch (error) {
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
