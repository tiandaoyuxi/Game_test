import React, { useState, useEffect, useRef, useCallback } from 'react';
import { EntityType, Enemy, Tower, Projectile, GameState, TowerLevel, Difficulty } from './types';
import { GRID_W, GRID_H, PATH_COORDINATES, TICK_RATE, INITIAL_LIVES, INITIAL_MONEY, ANIMAL_STATS, TOWER_STATS, WAVES, DIFFICULTY_CONFIG, SKILL_CONFIG } from './constants';
import { createEnemy, moveEnemy, getDistance, upgradeTower } from './services/gameLogic';
import { ControlPanel } from './components/ControlPanel';

// Check if a coordinate is on the path
const isPath = (x: number, y: number) => {
  return PATH_COORDINATES.some(p => p.x === x && p.y === y);
};

// Constants for rendering
const CELL_SIZE = 60; // Pixels

const App: React.FC = () => {
  // --- Game State ---
  const [gameState, setGameState] = useState<GameState>({
    money: INITIAL_MONEY,
    lives: INITIAL_LIVES,
    wave: 0,
    isPlaying: false,
    isGameOver: false,
    gameWon: false,
    difficulty: Difficulty.NORMAL,
    gameStarted: false,
    skills: {
      freeze: { cooldown: 0, maxCooldown: SKILL_CONFIG.FREEZE.cooldown },
      bomb: { cooldown: 0, maxCooldown: SKILL_CONFIG.BOMB.cooldown }
    }
  });

  const [towers, setTowers] = useState<Tower[]>([]);
  const [selectedTile, setSelectedTile] = useState<{ x: number, y: number } | null>(null);
  
  // Mutable refs for game loop performance
  const enemiesRef = useRef<Enemy[]>([]);
  const projectilesRef = useRef<Projectile[]>([]);
  const lastTimeRef = useRef<number>(0);
  const requestRef = useRef<number>(0);
  const waveStateRef = useRef({
    enemiesSpawned: 0,
    lastSpawnTime: 0,
    waveComplete: false,
    activeWaveConfig: null as any,
  });

  // To handle skills effectively in the loop without waiting for state
  const skillsRef = useRef({
    freezeCooldown: 0,
    bombCooldown: 0
  });

  // For rendering enemies/projectiles (synced from Refs)
  const [renderEnemies, setRenderEnemies] = useState<Enemy[]>([]);
  const [renderProjectiles, setRenderProjectiles] = useState<Projectile[]>([]);

  // --- Game Loop ---
  const tick = useCallback((timestamp: number) => {
    if (!lastTimeRef.current) lastTimeRef.current = timestamp;
    const deltaTime = timestamp - lastTimeRef.current;

    if (deltaTime >= TICK_RATE) {
      updateGame(deltaTime, timestamp);
      lastTimeRef.current = timestamp;
    }

    requestRef.current = requestAnimationFrame(tick);
  }, [gameState.isPlaying, gameState.isGameOver, towers]); 

  useEffect(() => {
    if (gameState.isPlaying && !gameState.isGameOver && !gameState.gameWon) {
      requestRef.current = requestAnimationFrame(tick);
    } else {
      cancelAnimationFrame(requestRef.current);
    }
    return () => cancelAnimationFrame(requestRef.current);
  }, [gameState.isPlaying, gameState.isGameOver, gameState.gameWon, tick]);


  const updateGame = (dt: number, now: number) => {
    let currentMoney = gameState.money;
    let currentLives = gameState.lives;
    
    // Update Skill Cooldowns in Ref
    if (skillsRef.current.freezeCooldown > 0) skillsRef.current.freezeCooldown -= dt;
    if (skillsRef.current.bombCooldown > 0) skillsRef.current.bombCooldown -= dt;

    // 1. Spawning Logic
    const diffConfig = DIFFICULTY_CONFIG[gameState.difficulty];
    const currentWaveConfig = WAVES[gameState.wave];
    const totalToSpawn = Math.ceil(currentWaveConfig.count * diffConfig.countMultiplier);

    if (currentWaveConfig && waveStateRef.current.enemiesSpawned < totalToSpawn) {
      if (now - waveStateRef.current.lastSpawnTime > currentWaveConfig.interval) {
        const typeIndex = waveStateRef.current.enemiesSpawned % currentWaveConfig.types.length;
        const type = currentWaveConfig.types[typeIndex];
        // Pass Difficulty to creation
        const newEnemy = createEnemy(type, waveStateRef.current.enemiesSpawned, gameState.difficulty);
        
        enemiesRef.current.push(newEnemy);
        waveStateRef.current.enemiesSpawned++;
        waveStateRef.current.lastSpawnTime = now;
      }
    } else if (enemiesRef.current.length === 0 && waveStateRef.current.enemiesSpawned >= totalToSpawn) {
      handleWaveComplete();
      return;
    }

    // 2. Enemy Movement
    const activeEnemies: Enemy[] = [];
    enemiesRef.current.forEach(enemy => {
      const moved = moveEnemy(enemy);
      if (moved) {
        activeEnemies.push(moved);
      } else {
        // Reached end - lose life (escape score = 8, lose 1 life per enemy)
        currentLives -= 1;
      }
    });
    enemiesRef.current = activeEnemies;

    if (currentLives <= 0) {
        setGameState(prev => ({ ...prev, lives: 0, isGameOver: true, isPlaying: false }));
        return;
    }

    // 3. Tower Logic & Projectiles
    const newProjectiles = [...projectilesRef.current];
    
    // Move existing projectiles
    const survivedProjectiles: Projectile[] = [];
    newProjectiles.forEach(p => {
      const target = enemiesRef.current.find(e => e.id === p.targetId);
      if (target) {
        const dist = getDistance(p, target);
        const moveDist = p.speed * CELL_SIZE; // Scaling speed to pixels somewhat
        
        if (dist * CELL_SIZE <= moveDist) {
          // Hit!
          target.hp -= p.damage;
          
          // Apply slows if applicable
          if (p.isSlowing) {
            // Apply 60 frames (approx 2 seconds) of slow
            target.slowed = 60; 
          }

          if (target.hp <= 0) {
             currentMoney += target.reward;
             enemiesRef.current = enemiesRef.current.filter(e => e.id !== target.id);
          }
        } else {
          // Move towards target
          const dx = target.x - p.x;
          const dy = target.y - p.y;
          const angle = Math.atan2(dy, dx);
          // Normalizing speed to be grid based
          const speedVal = 0.4; 
          p.x += Math.cos(angle) * speedVal;
          p.y += Math.sin(angle) * speedVal;
          survivedProjectiles.push(p);
        }
      }
    });
    projectilesRef.current = survivedProjectiles;

    // Fire new projectiles
    towers.forEach(tower => {
       if (now - tower.lastFired >= tower.cooldown) {
          const target = findTarget(tower, enemiesRef.current);
          if (target) {
             const isSpecial = tower.level >= TowerLevel.LEVEL_2; // Wolf and Tiger slow
             
             // Difficulty modifier for tower damage
             const damageMult = DIFFICULTY_CONFIG[gameState.difficulty].towerDamageMultiplier;

             projectilesRef.current.push({
               id: `proj-${now}-${tower.id}`,
               x: tower.x,
               y: tower.y,
               targetId: target.id,
               speed: 0.5, 
               damage: tower.damage * damageMult,
               color: isSpecial ? '#3b82f6' : 'black', // Blue for ice/slow
               isSlowing: isSpecial
             });
             
             towerLastFiredRef.current.set(tower.id, now);
             tower.lastFired = now; 
          }
       }
    });

    // Sync State for rendering and logic updates
    setRenderEnemies([...enemiesRef.current]);
    setRenderProjectiles([...projectilesRef.current]);
    
    // Update global state periodically (including skill cooldown visuals)
    setGameState(prev => ({ 
      ...prev, 
      money: currentMoney, 
      lives: currentLives,
      skills: {
        freeze: { ...prev.skills.freeze, cooldown: Math.max(0, skillsRef.current.freezeCooldown) },
        bomb: { ...prev.skills.bomb, cooldown: Math.max(0, skillsRef.current.bombCooldown) },
      }
    }));
  };
  
  const towerLastFiredRef = useRef<Map<string, number>>(new Map());

  const findTarget = (tower: Tower, enemies: Enemy[]) => {
    let closest: Enemy | null = null;
    let minD = Infinity;
    
    enemies.forEach(e => {
      const d = getDistance(tower, e);
      if (d <= tower.range && d < minD) {
        minD = d;
        closest = e;
      }
    });
    return closest;
  };

  const handleWaveComplete = () => {
    setGameState(prev => {
        const nextWave = prev.wave + 1;
        if (nextWave >= WAVES.length) {
            return { ...prev, gameWon: true, isPlaying: false };
        }
        return { ...prev, isPlaying: false, wave: nextWave };
    });
    waveStateRef.current = {
        enemiesSpawned: 0,
        lastSpawnTime: 0,
        waveComplete: false,
        activeWaveConfig: null
    };
  };

  // --- Interaction Handlers ---

  const handleStartWave = () => {
    setGameState(prev => ({ ...prev, isPlaying: true }));
    waveStateRef.current.enemiesSpawned = 0;
  };

  const handleStartGame = (difficulty: Difficulty) => {
    setGameState(prev => ({ 
      ...prev, 
      difficulty, 
      gameStarted: true,
      money: Math.floor(INITIAL_MONEY * DIFFICULTY_CONFIG[difficulty].moneyMultiplier) 
    }));
  };

  const handleReset = () => {
    setGameState({
      money: INITIAL_MONEY,
      lives: INITIAL_LIVES,
      wave: 0,
      isPlaying: false,
      isGameOver: false,
      gameWon: false,
      difficulty: Difficulty.NORMAL, // Reset to default logic, but UI will force selection
      gameStarted: false,
      skills: {
        freeze: { cooldown: 0, maxCooldown: SKILL_CONFIG.FREEZE.cooldown },
        bomb: { cooldown: 0, maxCooldown: SKILL_CONFIG.BOMB.cooldown }
      }
    });
    setTowers([]);
    enemiesRef.current = [];
    projectilesRef.current = [];
    setRenderEnemies([]);
    setRenderProjectiles([]);
    waveStateRef.current = { enemiesSpawned: 0, lastSpawnTime: 0, waveComplete: false, activeWaveConfig: null };
    towerLastFiredRef.current.clear();
    skillsRef.current = { freezeCooldown: 0, bombCooldown: 0 };
  };

  const handleTileClick = (x: number, y: number) => {
    if (gameState.isGameOver || !gameState.gameStarted) return;
    setSelectedTile({ x, y });
  };

  const handleBuildTower = () => {
    if (!selectedTile) return;
    const { x, y } = selectedTile;
    if (isPath(x, y)) return; 
    if (towers.some(t => t.x === x && t.y === y)) return;

    const baseStats = TOWER_STATS[TowerLevel.LEVEL_1];
    if (gameState.money >= baseStats.cost) {
      const newTower: Tower = {
        id: `tower-${Date.now()}`,
        x, y,
        level: TowerLevel.LEVEL_1,
        range: baseStats.range,
        damage: baseStats.damage,
        cooldown: baseStats.cooldown,
        lastFired: 0,
        targetId: null
      };
      setTowers([...towers, newTower]);
      setGameState(prev => ({ ...prev, money: prev.money - baseStats.cost }));
    }
  };

  const handleUpgradeTower = () => {
    if (!selectedTile) return;
    const towerIndex = towers.findIndex(t => t.x === selectedTile.x && t.y === selectedTile.y);
    if (towerIndex === -1) return;

    const tower = towers[towerIndex];
    const upgraded = upgradeTower(tower);
    
    if (upgraded) {
       const cost = TOWER_STATS[upgraded.level].cost;
       if (gameState.money >= cost) {
         const newTowers = [...towers];
         newTowers[towerIndex] = upgraded;
         setTowers(newTowers);
         setGameState(prev => ({ ...prev, money: prev.money - cost }));
       }
    }
  };

  const handleDeleteTower = () => {
    if (!selectedTile) return;
    const towerIndex = towers.findIndex(t => t.x === selectedTile.x && t.y === selectedTile.y);
    if (towerIndex === -1) return;
    
    const refund = Math.floor(TOWER_STATS[towers[towerIndex].level].cost * 0.5);
    
    const newTowers = [...towers];
    newTowers.splice(towerIndex, 1);
    setTowers(newTowers);
    setGameState(prev => ({ ...prev, money: prev.money + refund }));
    setSelectedTile(null);
  };

  // Skill Handlers
  const handleUseFreeze = () => {
    if (skillsRef.current.freezeCooldown > 0) return;
    if (gameState.money < SKILL_CONFIG.FREEZE.cost) return;

    // Apply freeze to all current enemies
    enemiesRef.current.forEach(e => {
      e.frozen = 90; // 3 seconds at 30 FPS
    });

    setGameState(prev => ({ ...prev, money: prev.money - SKILL_CONFIG.FREEZE.cost }));
    skillsRef.current.freezeCooldown = SKILL_CONFIG.FREEZE.cooldown;
  };

  const handleUseBomb = () => {
    if (skillsRef.current.bombCooldown > 0) return;
    if (gameState.money < SKILL_CONFIG.BOMB.cost) return;

    // Damage all enemies
    const dmg = SKILL_CONFIG.BOMB.damage;
    const surviving: Enemy[] = [];
    enemiesRef.current.forEach(e => {
       e.hp -= dmg;
       if (e.hp > 0) {
         surviving.push(e);
       } else {
         // Give reward for kill? Yes.
         setGameState(prev => ({ ...prev, money: prev.money + e.reward }));
       }
    });
    enemiesRef.current = surviving;

    setGameState(prev => ({ ...prev, money: prev.money - SKILL_CONFIG.BOMB.cost }));
    skillsRef.current.bombCooldown = SKILL_CONFIG.BOMB.cooldown;
  };

  const existingTower = selectedTile 
    ? towers.find(t => t.x === selectedTile.x && t.y === selectedTile.y) 
    : null;

  return (
    <div className="min-h-screen flex flex-col bg-sky-100 font-sans">
      {/* Start Screen Overlay */}
      {!gameState.gameStarted && (
        <div className="absolute inset-0 z-50 bg-sky-900/90 flex items-center justify-center backdrop-blur-sm">
          <div className="bg-white p-8 rounded-3xl shadow-2xl text-center max-w-2xl border-4 border-amber-400">
            <div className="text-6xl mb-4">🏰</div>
            <h1 className="text-5xl font-black text-amber-600 mb-2">Cute Defense</h1>
            <p className="text-gray-600 mb-8 text-lg">Protect the garden from the hungry animals!</p>
            
            <h3 className="text-xl font-bold text-gray-800 mb-4">Select Difficulty</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {Object.values(Difficulty).map((diff) => (
                <button
                  key={diff}
                  onClick={() => handleStartGame(diff)}
                  className={`p-6 rounded-xl border-4 transition-all transform hover:scale-105
                    ${diff === Difficulty.EASY ? 'border-green-400 bg-green-50 hover:bg-green-100' : ''}
                    ${diff === Difficulty.NORMAL ? 'border-blue-400 bg-blue-50 hover:bg-blue-100' : ''}
                    ${diff === Difficulty.HARD ? 'border-red-400 bg-red-50 hover:bg-red-100' : ''}
                  `}
                >
                  <div className="text-2xl mb-2">
                    {diff === Difficulty.EASY ? '🐥' : diff === Difficulty.NORMAL ? '🦊' : '🦁'}
                  </div>
                  <div className="font-black text-lg">{DIFFICULTY_CONFIG[diff].label}</div>
                  <div className="text-sm text-gray-500 mt-1">{DIFFICULTY_CONFIG[diff].desc}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="bg-amber-500 text-white p-2 md:p-4 shadow-md z-10 relative">
        <div className="max-w-5xl mx-auto flex justify-between items-center">
           <div className="flex items-center gap-3">
              <div className="bg-amber-700 p-2 rounded-lg text-xl md:text-2xl">🛡️</div>
              <div>
                <h1 className="text-lg md:text-2xl font-black tracking-tight">CUTE DEFENSE</h1>
                <div className="hidden md:block text-xs text-amber-100 opacity-90">Difficulty: {DIFFICULTY_CONFIG[gameState.difficulty].label}</div>
              </div>
           </div>
           
           <div className="flex gap-2 md:gap-6 text-sm md:text-lg font-bold">
             <div className="bg-amber-600 px-3 py-1 rounded-full flex items-center gap-2 border-2 border-amber-400">
               <span>❤️</span> {gameState.lives}
             </div>
             <div className="bg-amber-600 px-3 py-1 rounded-full flex items-center gap-2 border-2 border-amber-400">
               <span>💰</span> {gameState.money}
             </div>
             <div className="bg-amber-600 px-3 py-1 rounded-full flex items-center gap-2 border-2 border-amber-400">
               <span>🌊</span> {gameState.wave + 1}
             </div>
           </div>
        </div>
      </header>

      {/* Game Area */}
      <main className="flex-1 flex justify-center items-center p-4 overflow-auto relative bg-slate-100">
        
        {/* Game Over / Win Modal */}
        {(gameState.isGameOver || gameState.gameWon) && (
           <div className="absolute inset-0 z-50 bg-black/60 flex items-center justify-center backdrop-blur-sm">
              <div className="bg-white p-8 rounded-3xl shadow-2xl text-center border-8 border-amber-400 max-w-md animate-bounce-in">
                 <div className="text-6xl mb-4">{gameState.gameWon ? '🏆' : '😭'}</div>
                 <h2 className={`text-4xl font-black mb-2 ${gameState.gameWon ? 'text-green-600' : 'text-red-600'}`}>
                   {gameState.gameWon ? 'VICTORY!' : 'GAME OVER'}
                 </h2>
                 <p className="text-gray-600 mb-6 text-lg">
                   {gameState.gameWon 
                     ? `You defended on ${DIFFICULTY_CONFIG[gameState.difficulty].label} mode!` 
                     : "The animals ate all the veggies."}
                 </p>
                 <button 
                    onClick={handleReset}
                    className="bg-amber-500 hover:bg-amber-600 text-white text-xl font-bold py-4 px-8 rounded-xl shadow-lg transform hover:scale-105 transition-transform"
                 >
                    Main Menu
                 </button>
              </div>
           </div>
        )}

        <div 
          className="relative bg-green-200 rounded-xl shadow-2xl border-4 border-green-600 overflow-hidden select-none"
          style={{ 
            width: GRID_W * CELL_SIZE, 
            height: GRID_H * CELL_SIZE 
          }}
        >
          {/* Grid Background */}
          <div className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${GRID_W}, 1fr)`, gridTemplateRows: `repeat(${GRID_H}, 1fr)` }}>
            {Array.from({ length: GRID_W * GRID_H }).map((_, i) => {
               const x = i % GRID_W;
               const y = Math.floor(i / GRID_W);
               const isPathTile = isPath(x, y);
               const isSelected = selectedTile?.x === x && selectedTile?.y === y;

               return (
                 <div 
                    key={i}
                    onClick={() => handleTileClick(x, y)}
                    className={`
                      relative border border-black/5 transition-colors duration-100
                      ${isPathTile ? 'bg-[#dcb173]' : 'hover:bg-green-300 cursor-pointer'}
                      ${isSelected ? 'ring-4 ring-blue-400 z-10' : ''}
                    `}
                 >
                    {!isPathTile && <div className="absolute inset-0 flex items-center justify-center opacity-10">🌱</div>}
                 </div>
               );
            })}
          </div>

          {/* START / END Markers */}
          <div className="absolute text-xl font-black text-white bg-blue-500 px-2 rounded border-2 border-white shadow-lg z-10" 
               style={{ left: PATH_COORDINATES[0].x * CELL_SIZE, top: (PATH_COORDINATES[0].y * CELL_SIZE) - 25 }}>
            START
          </div>
          <div className="absolute text-xl font-black text-white bg-red-500 px-2 rounded border-2 border-white shadow-lg z-10" 
               style={{ left: PATH_COORDINATES[PATH_COORDINATES.length - 1].x * CELL_SIZE, top: (PATH_COORDINATES[PATH_COORDINATES.length - 1].y * CELL_SIZE) - 25 }}>
            END
          </div>

          {/* Towers */}
          {towers.map(tower => (
            <div
              key={tower.id}
              className="absolute flex items-center justify-center transition-transform duration-200"
              style={{
                left: tower.x * CELL_SIZE,
                top: tower.y * CELL_SIZE,
                width: CELL_SIZE,
                height: CELL_SIZE,
                zIndex: 20,
              }}
            >
               <div className="relative w-full h-full flex items-center justify-center">
                  {/* Range indicator on hover/select */}
                  {(selectedTile?.x === tower.x && selectedTile?.y === tower.y) && (
                    <div 
                      className="absolute rounded-full border-2 border-white/50 bg-white/20 pointer-events-none animate-pulse"
                      style={{
                        width: tower.range * CELL_SIZE * 2,
                        height: tower.range * CELL_SIZE * 2,
                        zIndex: -1
                      }}
                    />
                  )}
                  <span className="text-4xl drop-shadow-md filter hover:brightness-110" title={`Lvl ${tower.level}`}>
                    {TOWER_STATS[tower.level].emoji}
                  </span>
                  <div className="absolute bottom-0 right-0 bg-black text-white text-[10px] font-bold px-1 rounded-tl-md">
                    LVL {tower.level}
                  </div>
                  {/* Ability Indicator for High Level Towers */}
                  {tower.level > 1 && (
                     <div className="absolute -top-1 -right-1 text-xs">❄️</div>
                  )}
               </div>
            </div>
          ))}

          {/* Enemies */}
          {renderEnemies.map(enemy => {
             const stats = ANIMAL_STATS[enemy.type];
             const left = enemy.x * CELL_SIZE;
             const top = enemy.y * CELL_SIZE;
             const hpPercent = (enemy.hp / enemy.maxHp) * 100;
             
             // Visual effects classes
             const isFrozen = enemy.frozen > 0;
             const isSlowed = enemy.slowed > 0;
             const isSprinting = enemy.sprint > 0;

             return (
               <div
                 key={enemy.id}
                 className="absolute flex items-center justify-center pointer-events-none will-change-transform"
                 style={{
                   left: left,
                   top: top,
                   width: CELL_SIZE,
                   height: CELL_SIZE,
                   transform: `translate(0,0) scale(${stats.scale})`,
                   zIndex: 30,
                   filter: isFrozen ? 'hue-rotate(180deg) brightness(1.2)' : 'none'
                 }}
               >
                 <div className={`relative ${isSprinting ? 'animate-bounce' : ''}`}>
                   <div className="text-4xl transform -scale-x-100">{stats.emoji}</div>
                   
                   {/* Status Icons */}
                   <div className="absolute -top-4 left-0 w-full flex justify-center gap-1">
                      {isFrozen && <span className="text-xs">🧊</span>}
                      {isSlowed && !isFrozen && <span className="text-xs">❄️</span>}
                      {isSprinting && <span className="text-xs">⚡</span>}
                   </div>

                   {/* HP Bar */}
                   <div className="absolute -top-2 left-1/2 -translate-x-1/2 w-10 h-1.5 bg-red-800 rounded-full overflow-hidden border border-white">
                     <div className="h-full bg-green-500 transition-all duration-100" style={{ width: `${hpPercent}%` }}></div>
                   </div>
                 </div>
               </div>
             );
          })}

          {/* Projectiles */}
          {renderProjectiles.map(proj => (
             <div
               key={proj.id}
               className="absolute rounded-full shadow-sm z-40"
               style={{
                 left: proj.x * CELL_SIZE + CELL_SIZE / 2 - 4,
                 top: proj.y * CELL_SIZE + CELL_SIZE / 2 - 4,
                 width: 8,
                 height: 8,
                 backgroundColor: proj.color,
                 boxShadow: proj.isSlowing ? '0 0 4px 2px rgba(59, 130, 246, 0.5)' : 'none'
               }}
             />
          ))}

        </div>
      </main>

      {/* Controls */}
      {gameState.gameStarted && (
        <ControlPanel 
          gameState={gameState}
          onStartWave={handleStartWave}
          onReset={handleReset}
          selectedTile={selectedTile}
          existingTower={existingTower ? existingTower.level : null}
          onBuild={handleBuildTower}
          onUpgrade={handleUpgradeTower}
          onDelete={handleDeleteTower}
          onUseFreeze={handleUseFreeze}
          onUseBomb={handleUseBomb}
        />
      )}
    </div>
  );
};

export default App;