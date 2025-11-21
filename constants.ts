import { EntityType, PathNode, TowerLevel, WaveConfig, Difficulty } from './types';

export const GRID_W = 12;
export const GRID_H = 8;
export const FPS = 30;
export const TICK_RATE = 1000 / FPS;

// A winding path from top-left to bottom-right
export const PATH_COORDINATES: PathNode[] = [
  { x: 0, y: 1 },
  { x: 2, y: 1 },
  { x: 2, y: 6 },
  { x: 5, y: 6 },
  { x: 5, y: 2 },
  { x: 8, y: 2 },
  { x: 8, y: 5 },
  { x: 10, y: 5 },
  { x: 10, y: 1 },
  { x: 11, y: 1 }, // Exit point
];

export const INITIAL_LIVES = 8;
export const INITIAL_MONEY = 250;

export const DIFFICULTY_CONFIG = {
  [Difficulty.EASY]: { 
    hpMultiplier: 0.7, 
    speedMultiplier: 0.8, 
    countMultiplier: 0.8, 
    towerDamageMultiplier: 1.0,
    moneyMultiplier: 1.2,
    label: "Easy",
    desc: "Slower enemies, less HP."
  },
  [Difficulty.NORMAL]: { 
    hpMultiplier: 1.0, 
    speedMultiplier: 1.0, 
    countMultiplier: 1.0, 
    towerDamageMultiplier: 1.0,
    moneyMultiplier: 1.0,
    label: "Normal",
    desc: "Standard challenge."
  },
  [Difficulty.HARD]: { 
    hpMultiplier: 1.4, 
    speedMultiplier: 1.3, 
    countMultiplier: 1.3, 
    towerDamageMultiplier: 0.8, // Towers are weaker initially
    moneyMultiplier: 0.9,
    label: "Hard",
    desc: "Fast tanky enemies, weak towers."
  }
};

export const SKILL_CONFIG = {
  FREEZE: {
    name: "Ice Blast",
    cost: 50,
    cooldown: 30000, // 30s
    duration: 3000, // 3s freeze
    icon: "❄️",
    desc: "Freeze all enemies for 3s"
  },
  BOMB: {
    name: "Meteor",
    cost: 100,
    cooldown: 60000, // 60s
    damage: 150,
    icon: "☄️",
    desc: "150 DMG to all enemies"
  }
};

export const ANIMAL_STATS = {
  [EntityType.MOUSE]: { maxHp: 30, speed: 0.08, reward: 10, emoji: '🐭', scale: 0.8 },
  [EntityType.RABBIT]: { maxHp: 80, speed: 0.06, reward: 20, emoji: '🐰', scale: 1.0 }, // Rabbits will have special sprint
  [EntityType.PIG]: { maxHp: 250, speed: 0.04, reward: 50, emoji: '🐷', scale: 1.3 },
  [EntityType.ELEPHANT]: { maxHp: 1200, speed: 0.02, reward: 150, emoji: '🐘', scale: 1.8 },
};

export const TOWER_STATS = {
  [TowerLevel.LEVEL_1]: { 
    name: 'Kitty', 
    cost: 100, 
    range: 2.5, 
    damage: 10, 
    cooldown: 800, 
    emoji: '🐱',
    desc: 'Basic hunter' 
  },
  [TowerLevel.LEVEL_2]: { 
    name: 'Wolf', 
    cost: 200, // Upgrade cost
    range: 3.5, 
    damage: 35, 
    cooldown: 700, 
    emoji: '🐺',
    desc: 'Slows enemies' // Added special ability
  },
  [TowerLevel.LEVEL_3]: { 
    name: 'Tiger', 
    cost: 400, // Upgrade cost
    range: 4.5, 
    damage: 120, 
    cooldown: 500, 
    emoji: '🐯',
    desc: 'High DMG + Slow' 
  },
};

export const WAVES: WaveConfig[] = [
  { count: 5, interval: 2000, types: [EntityType.MOUSE] },
  { count: 8, interval: 1800, types: [EntityType.MOUSE, EntityType.MOUSE, EntityType.RABBIT] },
  { count: 10, interval: 1500, types: [EntityType.RABBIT, EntityType.MOUSE] },
  { count: 6, interval: 2000, types: [EntityType.PIG] },
  { count: 15, interval: 1000, types: [EntityType.MOUSE, EntityType.RABBIT, EntityType.PIG] },
  { count: 3, interval: 3000, types: [EntityType.ELEPHANT] },
  { count: 20, interval: 800, types: [EntityType.MOUSE, EntityType.RABBIT, EntityType.PIG, EntityType.ELEPHANT] },
];