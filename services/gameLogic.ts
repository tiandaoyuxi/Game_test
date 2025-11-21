import { EntityType, Enemy, PathNode, Tower, Projectile, TowerLevel, Difficulty } from '../types';
import { PATH_COORDINATES, ANIMAL_STATS, TOWER_STATS, DIFFICULTY_CONFIG } from '../constants';

// Helper to get distance
export const getDistance = (e1: { x: number, y: number }, e2: { x: number, y: number }) => {
  return Math.sqrt(Math.pow(e1.x - e2.x, 2) + Math.pow(e1.y - e2.y, 2));
};

export const createEnemy = (type: EntityType, idSuffix: number, difficulty: Difficulty): Enemy => {
  const stats = ANIMAL_STATS[type];
  const diffConfig = DIFFICULTY_CONFIG[difficulty];
  const startNode = PATH_COORDINATES[0];
  
  return {
    id: `enemy-${Date.now()}-${idSuffix}`,
    type,
    hp: stats.maxHp * diffConfig.hpMultiplier,
    maxHp: stats.maxHp * diffConfig.hpMultiplier,
    baseSpeed: stats.speed * diffConfig.speedMultiplier,
    speed: stats.speed * diffConfig.speedMultiplier, // Initialize current speed
    pathIndex: 1, 
    progress: 0,
    x: startNode.x,
    y: startNode.y,
    frozen: 0,
    slowed: 0,
    sprint: 0,
    reward: Math.floor(stats.reward * (difficulty === Difficulty.EASY ? 0.8 : 1.0)), // Slightly less money on easy
  };
};

export const moveEnemy = (enemy: Enemy): Enemy | null => {
  // Handle Status Effects
  let currentSpeed = enemy.baseSpeed;
  
  // 1. Frozen (Completely stopped)
  if (enemy.frozen > 0) {
    return { ...enemy, frozen: enemy.frozen - 1 };
  }

  // 2. Slowed (Wolf/Tiger effect) - Reduces speed by 40%
  let newSlowed = enemy.slowed;
  if (enemy.slowed > 0) {
    currentSpeed *= 0.6;
    newSlowed -= 1;
  }

  // 3. Sprint (Rabbit Ability) - Increases speed by 100%
  // Logic for random sprint activation is handled here or in the main loop.
  // Let's handle the DURATION here, but trigger in main loop to keep this function cleaner?
  // Actually, let's allow random trigger here if it's a Rabbit and not frozen/slowed.
  let newSprint = enemy.sprint;
  if (enemy.sprint > 0) {
    currentSpeed *= 2.0;
    newSprint -= 1;
  } else if (enemy.type === EntityType.RABBIT && enemy.slowed === 0 && Math.random() < 0.01) {
    // 1% chance per tick to start sprinting for 30 frames (1 second)
    newSprint = 30;
  }

  enemy.speed = currentSpeed; // Update for UI usage

  const targetNode = PATH_COORDINATES[enemy.pathIndex];
  const prevNode = PATH_COORDINATES[enemy.pathIndex - 1];

  if (!targetNode || !prevNode) return null;

  const dx = targetNode.x - prevNode.x;
  const dy = targetNode.y - prevNode.y;

  let newProgress = enemy.progress + currentSpeed;
  
  if (newProgress >= 1.0) {
    const excess = newProgress - 1.0;
    const nextPathIndex = enemy.pathIndex + 1;

    if (nextPathIndex >= PATH_COORDINATES.length) {
      return null; // Escaped
    }

    return {
      ...enemy,
      pathIndex: nextPathIndex,
      progress: excess,
      x: PATH_COORDINATES[enemy.pathIndex].x,
      y: PATH_COORDINATES[enemy.pathIndex].y,
      slowed: newSlowed,
      sprint: newSprint
    };
  }

  const newX = prevNode.x + dx * newProgress;
  const newY = prevNode.y + dy * newProgress;

  return {
    ...enemy,
    progress: newProgress,
    x: newX,
    y: newY,
    slowed: newSlowed,
    sprint: newSprint
  };
};

export const upgradeTower = (tower: Tower): Tower | null => {
  if (tower.level === TowerLevel.LEVEL_1) {
    const nextStats = TOWER_STATS[TowerLevel.LEVEL_2];
    return { ...tower, level: TowerLevel.LEVEL_2, range: nextStats.range, damage: nextStats.damage, cooldown: nextStats.cooldown };
  }
  if (tower.level === TowerLevel.LEVEL_2) {
    const nextStats = TOWER_STATS[TowerLevel.LEVEL_3];
    return { ...tower, level: TowerLevel.LEVEL_3, range: nextStats.range, damage: nextStats.damage, cooldown: nextStats.cooldown };
  }
  return null; 
};