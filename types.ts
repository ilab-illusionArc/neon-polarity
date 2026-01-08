
export enum GameState {
  MENU,
  PLAYING,
  PAUSED,
  GAME_OVER
}

export enum GameMode {
  STANDARD,
  PRACTICE
}

export enum ControlMode {
  MOUSE_FOLLOW,
  MOUSE_DRAG,
  KEYBOARD,
  TOUCH,
  GYRO
}

export type ControlOption = 'auto' | 'keyboard' | 'touch' | 'mouse' | 'gyro';

export enum ShipType {
  ALPHA = 'ALPHA',    // Balanced
  STORM = 'STORM',    // High Speed, Lower Field
  TITAN = 'TITAN'     // Slow, Massive Polarity Field
}

export enum EntityType {
  PLAYER,
  BLOCK,
  ORB,
  MINE,
  SEEKER,
  HUNTER, // Chaser
  SNIPER, // Shoots back
  AMMO_PACK,
  BOSS,
  BOSS_PROJECTILE,
  ENEMY_PROJECTILE
}

export enum Polarity {
  NEUTRAL,
  ATTRACT, // Pulls orbs
  REPEL    // Pushes mines/blocks
}

export interface GameStats {
  score: number;
  energy: number; // 0-100 (Polarity Energy)
  shield: number; // 0-100 (Health)
  ammoInClip: number;
  maxAmmo: number;
  isReloading: boolean;
  reloadProgress: number; // 0-1
  combo: number;
  bossTimer: number;
  health: number; // Boss health for display
  wave: number;
}

export interface InputState {
  moveX: number;
  moveY: number;
  firePressed: boolean;
  pullHeld: boolean;
  pushHeld: boolean;
  reload: boolean; // New input
  usingTouch: boolean;
}

export interface GameOptions {
  bloomStrength: number;
  bloomThreshold: number;
  bloomRadius: number;
  touchSensitivity: number;
  keyboardSensitivity: number;
  isMuted: boolean;
  leftHanded: boolean;
  useOnlineLeaderboard: boolean;
  shipType: ShipType;
  enableGyro: boolean;
  gyroSensitivity: number;
  invertGyroX: boolean;
  invertGyroY: boolean;
  showDebug: boolean;
  controlMode: ControlOption;
  vibrationStrength: number;
}

export const DEFAULT_OPTIONS: GameOptions = {
  bloomStrength: 0.8, // Reduced from 1.2 for clarity
  bloomThreshold: 0.2,
  bloomRadius: 0.4,
  touchSensitivity: 1.8,
  keyboardSensitivity: 1.2,
  isMuted: false,
  leftHanded: false,
  useOnlineLeaderboard: true,
  shipType: ShipType.ALPHA,
  enableGyro: false,
  gyroSensitivity: 1.5,
  invertGyroX: false,
  invertGyroY: false,
  showDebug: false,
  controlMode: 'auto',
  vibrationStrength: 0.8
};

export interface LeaderboardEntry {
  name: string;
  score: number;
  date: string;
}

export interface OnlineScoreEntry {
  id?: string;
  name: string;
  score: number;
  createdAt: any;
  uid: string;
}

export interface DeviceCapabilities {
  hasTouch: boolean;
  hasGyroAPI: boolean;
}
