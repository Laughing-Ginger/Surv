// Environment-driven configuration with fallbacks
const ESP32_HOST = import.meta.env.VITE_ESP32_HOST || '192.168.4.1';
const WS_CAMERA_PATH = import.meta.env.VITE_ESP32_WS_CAMERA_PATH || '/Camera';
const WS_CAR_INPUT_PATH = import.meta.env.VITE_ESP32_WS_CAR_INPUT_PATH || '/CarInput';
const STREAM_PATH = import.meta.env.VITE_ESP32_STREAM_PATH || '/';

// 1 to enable (reove this part)
const USE_LOCAL_CAMERA = (import.meta.env.VITE_USE_LOCAL_CAMERA === '1' || import.meta.env.VITE_USE_LOCAL_CAMERA === 'true') || false;

export const ESP32_CONFIG = {
  HOST: ESP32_HOST,
  BASE_URL: `http://${ESP32_HOST}`,
  STREAM_URL: `http://${ESP32_HOST}${STREAM_PATH}`,
  WS: {
    CAMERA: `ws://${ESP32_HOST}${WS_CAMERA_PATH}`,
    CAR_INPUT: `ws://${ESP32_HOST}${WS_CAR_INPUT_PATH}`,
  },
  CAR_INPUT: {
    MOVE_KEY: 'MoveCar',
    LIGHT_KEY: 'Light',
    MOVE_VALUES: {
      FORWARD: '1',
      BACKWARD: '2',
      LEFT: '3',
      RIGHT: '4',
      STOP: '0',
    },
  },
  // Reconnection settings
  RECONNECT: {
    INITIAL_DELAY: 1000,
    MAX_DELAY: 30000,
    MAX_RETRIES: 10,
    BACKOFF_MULTIPLIER: 1.5,
  },
  // Development flags
  USE_LOCAL_CAMERA,
} as const;

export const MOVEMENT_COMMANDS = {
  W: 'FORWARD',
  A: 'LEFT',
  S: 'BACKWARD',
  D: 'RIGHT',
  ARROWUP: 'FORWARD',
  ARROWLEFT: 'LEFT',
  ARROWDOWN: 'BACKWARD',
  ARROWRIGHT: 'RIGHT',
} as const;

export type MovementKey = keyof typeof MOVEMENT_COMMANDS;
