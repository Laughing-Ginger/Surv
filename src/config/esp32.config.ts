export const ESP32_CONFIG = {
  BASE_URL: 'http://192.168.4.1',
  // STREAM_URL: 'http://192.168.4.1/',
  WS: {
    CAMERA: 'ws://192.168.4.1/Camera',
    CAR_INPUT: 'ws://192.168.4.1/CarInput',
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
