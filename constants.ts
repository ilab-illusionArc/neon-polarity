
import { ShipType, EntityType } from './types';

export const COLORS = {
  NEON_CYAN: 0x00ffff,
  NEON_PINK: 0xff00ff,
  NEON_PURPLE: 0xbc13fe,
  NEON_GREEN: 0x00ff00,
  NEON_RED: 0xff0044,
  NEON_YELLOW: 0xffcc00,
  NEON_ORANGE: 0xff8800,
  NEON_BLUE: 0x0088ff,
  DARK_BG: 0x020008, // Darker background
  WHITE: 0xffffff,
};

export const SHIP_STATS = {
  [ShipType.ALPHA]: {
    acceleration: 80.0,
    maxVelocity: 30.0,
    fieldRange: 35,
    energyRate: 0.5,
  },
  [ShipType.STORM]: {
    acceleration: 130.0,
    maxVelocity: 45.0,
    fieldRange: 25,
    energyRate: 0.7,
  },
  [ShipType.TITAN]: {
    acceleration: 45.0,
    maxVelocity: 20.0,
    fieldRange: 55,
    energyRate: 0.3,
  }
};

export const ENTITY_CONFIG = {
  [EntityType.SEEKER]: { 
    color: COLORS.NEON_RED, 
    pullWeight: 0.2, // Hard to pull
    score: 100, 
    radius: 1.0,
    maxHealth: 1
  },
  [EntityType.HUNTER]: { 
    color: COLORS.NEON_ORANGE, 
    pullWeight: 0.15, 
    score: 150, 
    radius: 0.9,
    maxHealth: 2
  },
  [EntityType.SNIPER]: { 
    color: COLORS.NEON_BLUE, 
    pullWeight: 0.1, 
    score: 250, 
    radius: 1.2,
    maxHealth: 3
  },
  [EntityType.MINE]: { 
    color: COLORS.NEON_YELLOW, 
    pullWeight: 0.3, // Easier to push away
    score: 50, 
    radius: 1.2,
    maxHealth: 1
  },
  [EntityType.ORB]: { 
    color: COLORS.NEON_GREEN, 
    pullWeight: 1.5, // Very easy to pull
    score: 10, 
    radius: 0.7,
    maxHealth: 1
  },
  [EntityType.AMMO_PACK]: { 
    color: COLORS.NEON_CYAN, 
    pullWeight: 1.5, 
    score: 0, 
    radius: 0.8,
    maxHealth: 1
  }
};

export const GAME_CONFIG = {
  // Movement Limits
  PLAYABLE_RADIUS: 14.0,
  
  GAME_SPEED_BASE: 0.8,
  BOSS_INTERVAL: 60,
  ENERGY_DRAIN_RATE: 0.5,
  ENERGY_RECHARGE_RATE: 0.2,
  MAX_ENERGY: 100,
  
  // Health & Shield
  MAX_SHIELD: 100,
  SHIELD_REGEN_RATE: 5.0,
  SHIELD_REGEN_DELAY: 4.0,
  
  // Combat
  MAGAZINE_SIZE: 20, // Reduced for tighter loop
  RELOAD_TIME: 2.0, // Seconds to auto-reload
  FIRE_RATE: 0.12, 
  
  // Physics
  POLARITY_RANGE: 35,
  POLARITY_FORCE_BASE: 50.0,
  
  ACCELERATION: 80.0,
  DAMPING: 0.90,
  MAX_VELOCITY: 30.0,
};
