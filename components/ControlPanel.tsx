import React from 'react';
import { TowerLevel, GameState } from '../types';
import { TOWER_STATS, SKILL_CONFIG } from '../constants';

interface ControlPanelProps {
  gameState: GameState;
  onStartWave: () => void;
  onReset: () => void;
  selectedTile: { x: number, y: number } | null;
  existingTower: TowerLevel | null;
  onBuild: () => void;
  onUpgrade: () => void;
  onDelete: () => void;
  onUseFreeze: () => void;
  onUseBomb: () => void;
}

export const ControlPanel: React.FC<ControlPanelProps> = ({
  gameState,
  onStartWave,
  onReset,
  selectedTile,
  existingTower,
  onBuild,
  onUpgrade,
  onDelete,
  onUseFreeze,
  onUseBomb
}) => {
  const baseTower = TOWER_STATS[TowerLevel.LEVEL_1];
  const nextTower = existingTower ? (existingTower < 3 ? TOWER_STATS[(existingTower + 1) as TowerLevel] : null) : null;
  
  const canAffordBuild = gameState.money >= baseTower.cost;
  const canAffordUpgrade = nextTower && gameState.money >= nextTower.cost;

  const freezeReady = gameState.skills.freeze.cooldown <= 0;
  const bombReady = gameState.skills.bomb.cooldown <= 0;
  const canAffordFreeze = gameState.money >= SKILL_CONFIG.FREEZE.cost;
  const canAffordBomb = gameState.money >= SKILL_CONFIG.BOMB.cost;

  return (
    <div className="bg-white border-t-4 border-amber-700 p-2 md:p-4 flex flex-col md:flex-row items-center justify-between gap-4 shadow-xl">
      
      {/* Game Status Controls */}
      <div className="flex flex-col gap-2 items-start">
        {!gameState.isPlaying && !gameState.isGameOver && !gameState.gameWon && (
          <button 
            onClick={onStartWave}
            className="bg-green-500 hover:bg-green-600 text-white font-bold py-2 px-4 rounded-xl border-b-4 border-green-700 active:border-b-0 active:mt-1 transition-all w-full md:w-auto text-sm md:text-base"
          >
             Start Wave {gameState.wave + 1} ⚔️
          </button>
        )}
        {(gameState.isGameOver || gameState.gameWon) && (
          <button 
            onClick={onReset}
            className="bg-blue-500 hover:bg-blue-600 text-white font-bold py-2 px-4 rounded-xl border-b-4 border-blue-700 active:border-b-0 active:mt-1 transition-all w-full md:w-auto"
          >
            Reset 🔄
          </button>
        )}
        <div className="text-xs text-gray-500 font-semibold bg-gray-100 px-2 py-1 rounded">
          Diff: {gameState.difficulty}
        </div>
      </div>

      {/* Skills Section */}
      <div className="flex gap-3 items-center bg-slate-100 p-2 rounded-xl border border-slate-300">
         <div className="flex flex-col items-center relative">
            <button
              onClick={onUseFreeze}
              disabled={!freezeReady || !canAffordFreeze}
              className={`relative w-12 h-12 md:w-14 md:h-14 rounded-full text-2xl flex items-center justify-center border-2 shadow-sm transition-all
                ${freezeReady && canAffordFreeze ? 'bg-cyan-100 border-cyan-500 hover:bg-cyan-200 hover:scale-110' : 'bg-gray-200 border-gray-400 grayscale opacity-70'}
              `}
              title={`${SKILL_CONFIG.FREEZE.desc} ($${SKILL_CONFIG.FREEZE.cost})`}
            >
              {SKILL_CONFIG.FREEZE.icon}
              {!freezeReady && (
                 <div className="absolute inset-0 rounded-full bg-black/40 flex items-center justify-center text-white text-xs font-bold">
                   {Math.ceil(gameState.skills.freeze.cooldown / 1000)}
                 </div>
              )}
            </button>
            <span className="text-[10px] font-bold text-cyan-800 mt-1">${SKILL_CONFIG.FREEZE.cost}</span>
         </div>

         <div className="flex flex-col items-center relative">
            <button
              onClick={onUseBomb}
              disabled={!bombReady || !canAffordBomb}
              className={`relative w-12 h-12 md:w-14 md:h-14 rounded-full text-2xl flex items-center justify-center border-2 shadow-sm transition-all
                ${bombReady && canAffordBomb ? 'bg-orange-100 border-orange-500 hover:bg-orange-200 hover:scale-110' : 'bg-gray-200 border-gray-400 grayscale opacity-70'}
              `}
              title={`${SKILL_CONFIG.BOMB.desc} ($${SKILL_CONFIG.BOMB.cost})`}
            >
              {SKILL_CONFIG.BOMB.icon}
              {!bombReady && (
                 <div className="absolute inset-0 rounded-full bg-black/40 flex items-center justify-center text-white text-xs font-bold">
                   {Math.ceil(gameState.skills.bomb.cooldown / 1000)}
                 </div>
              )}
            </button>
            <span className="text-[10px] font-bold text-orange-800 mt-1">${SKILL_CONFIG.BOMB.cost}</span>
         </div>
      </div>

      {/* Selection Actions */}
      <div className="flex-1 flex justify-center items-center min-h-[60px]">
        {selectedTile ? (
          <div className="flex items-center gap-2 md:gap-4">
            {!existingTower ? (
              <div className="flex flex-col items-center">
                <span className="text-[10px] font-bold text-gray-500 mb-1">BUILD</span>
                <button 
                  onClick={onBuild}
                  disabled={!canAffordBuild}
                  className={`flex items-center gap-2 px-2 md:px-4 py-2 rounded-lg border-2 ${canAffordBuild ? 'bg-amber-100 border-amber-500 hover:bg-amber-200 cursor-pointer' : 'bg-gray-100 border-gray-300 cursor-not-allowed opacity-60'}`}
                >
                  <span className="text-xl md:text-2xl">{baseTower.emoji}</span>
                  <div className="text-left hidden md:block">
                    <div className="text-sm font-bold">{baseTower.name}</div>
                    <div className="text-xs text-amber-700">${baseTower.cost}</div>
                  </div>
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                {nextTower ? (
                  <div className="flex flex-col items-center">
                    <span className="text-[10px] font-bold text-gray-500 mb-1">UPGRADE</span>
                    <button 
                      onClick={onUpgrade}
                      disabled={!canAffordUpgrade}
                      className={`flex items-center gap-2 px-2 md:px-4 py-2 rounded-lg border-2 ${canAffordUpgrade ? 'bg-purple-100 border-purple-500 hover:bg-purple-200 cursor-pointer' : 'bg-gray-100 border-gray-300 cursor-not-allowed opacity-60'}`}
                    >
                      <span className="text-xl md:text-2xl">{nextTower.emoji}</span>
                      <div className="text-left hidden md:block">
                        <div className="text-sm font-bold">{nextTower.name}</div>
                        <div className="text-xs text-purple-700">${nextTower.cost}</div>
                      </div>
                    </button>
                  </div>
                ) : (
                  <div className="px-4 py-2 bg-yellow-100 text-yellow-800 rounded-lg border border-yellow-400 font-bold flex flex-col items-center justify-center h-full">
                    <span className="text-[10px]">MAX</span>
                    <span className="text-xl">👑</span>
                  </div>
                )}
                
                <div className="flex flex-col items-center">
                   <span className="text-[10px] font-bold text-red-500 mb-1">SELL</span>
                   <button 
                    onClick={onDelete}
                    className="bg-red-100 hover:bg-red-200 border-2 border-red-400 text-red-600 p-2 rounded-lg h-full flex items-center justify-center"
                    title="Remove Tower"
                   >
                     🗑️
                   </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <p className="text-gray-400 italic font-medium text-sm text-center">Select a grid tile <br/> to build or upgrade</p>
        )}
      </div>
    </div>
  );
};