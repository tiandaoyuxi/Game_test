export enum EntityType {
  MOUSE = 'MOUSE',
  RABBIT = 'RABBIT',
  PIG = 'PIG',
  ELEPHANT = 'ELEPHANT'
}

export enum TowerLevel {
  LEVEL_1 = 1,
  LEVEL_2 = 2,
  LEVEL_3 = 3
}

export enum Difficulty {
  EASY = 'EASY',
  NORMAL = 'NORMAL',
  HARD = 'HARD'
}

export interface PathNode {
  x: number;
  y: number;
}

export interface Enemy {
  id: string;
  type: EntityType;
  hp: number;
  maxHp: number;
  baseSpeed: number; // The original speed before modifiers
  speed: number;     // Current effective speed
  pathIndex: number;
  progress: number;
  x: number;
  y: number;
  frozen: number; // Frames remaining frozen (0 = moving)
  slowed: number; // Frames remaining slowed (0 = normal speed)
  sprint: number; // Frames remaining sprinting
  reward: number;
}

export interface Tower {
  id: string;
  x: number;
  y: number;
  level: TowerLevel;
  lastFired: number;
  range: number;
  damage: number;
  cooldown: number;
  targetId: string | null;
}

export interface Projectile {
  id: string;
  x: number;
  y: number;
  targetId: string;
  speed: number;
  damage: number;
  color: string;
  isSlowing?: boolean; // Special property for Wolf/Tiger attacks
}

export interface WaveConfig {
  count: number;
  interval: number;
  types: EntityType[];
}

export interface SkillState {
  cooldown: number; // Current cooldown remaining (ms)
  maxCooldown: number; // Total cooldown (ms)
}

export interface GameState {
  money: number;
  lives: number;
  wave: number;
  isPlaying: boolean;
  isGameOver: boolean;
  gameWon: boolean;
  difficulty: Difficulty;
  gameStarted: boolean; // To show difficulty selector
  skills: {
    freeze: SkillState;
    bomb: SkillState;
  };
}