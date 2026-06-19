import type { CarConstants } from './types';

export const CAR_CONSTANTS: CarConstants = {
  MAX_SPEED: 320,
  ACCELERATION: 220,
  BRAKE_FORCE: 350,
  FRICTION: 0.6,
  DRAG: 0.0005,
  STEER_ACCEL: 3.0,
  MAX_STEER: 1.8,
  STEER_RETURN: 8,
  DRIFT_FACTOR: 0.35,
  DRIFT_THRESHOLD: 0.4,
  MASS: 80,
  COLLISION_RADIUS: 18,
};

export const GAME_CONSTANTS = {
  TICK_RATE: 60,
  STATE_SYNC_RATE: 20,
  INPUT_SEND_RATE: 30,
  PING_INTERVAL: 1000,
  MAX_LAPS: 3,
  COUNTDOWN_TIME: 3,
  INTERPOLATION_DELAY: 100,
  MAX_RECONCILE_ERROR: 30,
  CORRECTION_SMOOTHING: 0.15,
} as const;

export const COLORS = {
  PRIMARY: '#00f0ff',
  SECONDARY: '#ff00ff',
  SUCCESS: '#00ff88',
  WARNING: '#ffcc00',
  DANGER: '#ff3366',
  BACKGROUND: '#0a0a0f',
  SURFACE: '#12121a',
  SURFACE_LIGHT: '#1a1a2e',
  TRACK: '#2a2a3a',
  TRACK_EDGE: '#3a3a4a',
  GRASS: '#1a3a1a',
  KERB_RED: '#cc2222',
  KERB_WHITE: '#ffffff',
} as const;

export const PLAYER_COLORS = [
  '#00f0ff',
  '#ff3366',
  '#00ff88',
  '#ffcc00',
  '#ff6600',
  '#9966ff',
  '#ff00ff',
  '#66ccff',
];
