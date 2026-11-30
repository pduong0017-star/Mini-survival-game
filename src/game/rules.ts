import type { CraftActionId, EnemyKind, Inventory, TimePhase } from './types';

export const ARENA_RADIUS = 30;
export const CAMPFIRE_POS = { x: 0, z: 0 };
export const CAMPFIRE_COLLISION_RADIUS = 1.65;
export const CAMPFIRE_INTERACT_RADIUS = 5.4;
export const WATCHTOWER_POS = { x: -7.5, z: -8.5 };
export const WATCHTOWER_RADIUS = 2.1;

export const TARGET_SURVIVAL_DAYS = 3; // Survive 3 full nights -> Dawn of Day 4 wins!
export const DAY_DURATION = 26;
export const DUSK_DURATION = 6;
export const NIGHT_DURATION = 24;
export const FULL_CYCLE_DURATION = DAY_DURATION + DUSK_DURATION + NIGHT_DURATION;

export const PLAYER_RADIUS = 0.65;
export const PLAYER_SPEED = 7.4;
export const PLAYER_DASH_SPEED = 17.5;
export const PLAYER_DASH_DURATION = 0.2;
export const PLAYER_DASH_COOLDOWN = 1.65;
export const PLAYER_SWING_DURATION = 0.28;
export const PLAYER_SWING_COOLDOWN = 0.34;
export const PLAYER_SWING_RANGE = 2.85;
export const PLAYER_SWING_DAMAGE = 28;

export const MAX_TURRETS = 6;
export const MAX_BARRICADES = 10;

export interface CraftRecipe {
  id: CraftActionId;
  keyLabel: string;
  name: string;
  role: string;
  wood: number;
  stone: number;
  berries: number;
  requiresNearFire?: boolean;
}

export const CRAFT_RECIPES: Record<CraftActionId, CraftRecipe> = {
  stoke: {
    id: 'stoke',
    keyLabel: '1',
    name: 'Tiếp lửa',
    role: '+35 Lửa trại',
    wood: 2,
    stone: 0,
    berries: 0,
    requiresNearFire: true,
  },
  eat: {
    id: 'eat',
    keyLabel: '2',
    name: 'Ăn quả',
    role: '+28 Đói · +14 Máu',
    wood: 0,
    stone: 0,
    berries: 1,
  },
  turret: {
    id: 'turret',
    keyLabel: '3',
    name: 'Tháp đuốc',
    role: 'Bắn tên lửa tự động',
    wood: 4,
    stone: 3,
    berries: 0,
  },
  barricade: {
    id: 'barricade',
    keyLabel: '4',
    name: 'Rào gỗ',
    role: 'Chặn & phản sát thương',
    wood: 3,
    stone: 2,
    berries: 0,
  },
};

export function canAffordRecipe(inv: Inventory, id: CraftActionId): boolean {
  const r = CRAFT_RECIPES[id];
  return inv.wood >= r.wood && inv.stone >= r.stone && inv.berries >= r.berries;
}

export function getPhaseFromTime(timeInDay: number): { phase: TimePhase; phaseProgress: number } {
  const t = ((timeInDay % FULL_CYCLE_DURATION) + FULL_CYCLE_DURATION) % FULL_CYCLE_DURATION;
  if (t < DAY_DURATION) {
    return { phase: 'day', phaseProgress: t / DAY_DURATION };
  }
  if (t < DAY_DURATION + DUSK_DURATION) {
    return { phase: 'dusk', phaseProgress: (t - DAY_DURATION) / DUSK_DURATION };
  }
  return {
    phase: 'night',
    phaseProgress: (t - DAY_DURATION - DUSK_DURATION) / NIGHT_DURATION,
  };
}

export function getNightLightFactor(timeInDay: number): number {
  const t = ((timeInDay % FULL_CYCLE_DURATION) + FULL_CYCLE_DURATION) % FULL_CYCLE_DURATION;
  if (t < DAY_DURATION) {
    // Dawn smoothly brightens in first 2.5s
    if (t < 2.5) return 0.35 + (t / 2.5) * 0.65;
    return 1.0;
  }
  if (t < DAY_DURATION + DUSK_DURATION) {
    const p = (t - DAY_DURATION) / DUSK_DURATION;
    return 1.0 - p * 0.88;
  }
  // Night stays low light, hinting dawn in last 2s
  const nightT = t - DAY_DURATION - DUSK_DURATION;
  if (nightT > NIGHT_DURATION - 2.0) {
    const p = (nightT - (NIGHT_DURATION - 2.0)) / 2.0;
    return 0.12 + p * 0.23;
  }
  return 0.12;
}

export function getCampfireRadius(fuel: number): number {
  const ratio = Math.max(0, Math.min(1, fuel / 100));
  return 3.5 + ratio * 9.5;
}

export interface DifficultyProfile {
  maxConcurrentEnemies: number;
  spawnInterval: number;
  hpMultiplier: number;
  speedMultiplier: number;
  maxAttackTokens: number;
  allowedArchetypes: EnemyKind[];
}

export function getDifficultyForDay(dayNumber: number): DifficultyProfile {
  if (dayNumber <= 1) {
    return {
      maxConcurrentEnemies: 4,
      spawnInterval: 4.4,
      hpMultiplier: 1.0,
      speedMultiplier: 1.0,
      maxAttackTokens: 2,
      allowedArchetypes: ['stalker', 'stalker', 'spitter'],
    };
  }
  if (dayNumber === 2) {
    return {
      maxConcurrentEnemies: 6,
      spawnInterval: 3.3,
      hpMultiplier: 1.2,
      speedMultiplier: 1.08,
      maxAttackTokens: 3,
      allowedArchetypes: ['stalker', 'spitter', 'brute'],
    };
  }
  return {
    maxConcurrentEnemies: 8,
    spawnInterval: 2.5,
    hpMultiplier: 1.4,
    speedMultiplier: 1.15,
    maxAttackTokens: 4,
    allowedArchetypes: ['stalker', 'spitter', 'brute', 'brute'],
  };
}

export interface EnemyArchetypeStats {
  radius: number;
  hp: number;
  speed: number;
  damage: number;
  windupDuration: number;
  scoreValue: number;
}

export const ENEMY_STATS: Record<EnemyKind, EnemyArchetypeStats> = {
  stalker: {
    radius: 0.65,
    hp: 46,
    speed: 4.9,
    damage: 14,
    windupDuration: 0.42,
    scoreValue: 60,
  },
  spitter: {
    radius: 0.72,
    hp: 38,
    speed: 3.4,
    damage: 13,
    windupDuration: 0.58,
    scoreValue: 85,
  },
  brute: {
    radius: 1.05,
    hp: 96,
    speed: 3.0,
    damage: 24,
    windupDuration: 0.68,
    scoreValue: 130,
  },
};

export function clampToArena(x: number, z: number, margin = 1.2): { x: number; z: number } {
  const maxR = ARENA_RADIUS - margin;
  const distSq = x * x + z * z;
  if (distSq <= maxR * maxR) return { x, z };
  const dist = Math.sqrt(distSq);
  return { x: (x / dist) * maxR, z: (z / dist) * maxR };
}

export function resolveCircleObstacle(
  x: number,
  z: number,
  actorRadius: number,
  obsX: number,
  obsZ: number,
  obsRadius: number
): { x: number; z: number; collided: boolean } {
  const dx = x - obsX;
  const dz = z - obsZ;
  const minDist = actorRadius + obsRadius;
  const distSq = dx * dx + dz * dz;
  if (distSq >= minDist * minDist) {
    return { x, z, collided: false };
  }
  const dist = Math.sqrt(distSq) || 0.0001;
  const push = minDist - dist;
  return {
    x: x + (dx / dist) * push,
    z: z + (dz / dist) * push,
    collided: true,
  };
}
