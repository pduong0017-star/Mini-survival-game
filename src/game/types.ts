export type GameMode = 'title' | 'playing' | 'paused' | 'gameover';
export type GameOutcome = 'none' | 'victory' | 'defeat';
export type TimePhase = 'day' | 'dusk' | 'night';

export type ResourceKind = 'tree' | 'rock' | 'berry';
export type EnemyKind = 'stalker' | 'spitter' | 'brute';
export type StructureKind = 'turret' | 'barricade';
export type CraftActionId = 'stoke' | 'eat' | 'turret' | 'barricade';

export interface Vec2 {
  x: number;
  z: number;
}

export interface Inventory {
  wood: number;
  stone: number;
  berries: number;
}

export interface PlayerState {
  x: number;
  z: number;
  vx: number;
  vz: number;
  facing: number;
  hp: number;
  maxHp: number;
  hunger: number;
  maxHunger: number;
  warmth: number;
  maxWarmth: number;
  swingTimer: number;
  swingDuration: number;
  swingCooldown: number;
  swingHitApplied: boolean;
  dashTimer: number;
  dashCooldown: number;
  dashDirX: number;
  dashDirZ: number;
  hurtFlash: number;
  invulnTimer: number;
  walkCycle: number;
  squashY: number;
  attackBuffer: number;
  dashBuffer: number;
}

export interface ResourceNode {
  id: number;
  kind: ResourceKind;
  x: number;
  z: number;
  radius: number;
  hp: number;
  maxHp: number;
  depleted: boolean;
  respawnTimer: number;
  hitFlash: number;
  wobble: number;
  scale: number;
  rotation: number;
}

export interface PickupItem {
  id: number;
  kind: 'wood' | 'stone' | 'berries';
  x: number;
  z: number;
  y: number;
  vy: number;
  vx: number;
  vz: number;
  age: number;
}

export interface Structure {
  id: number;
  kind: StructureKind;
  x: number;
  z: number;
  radius: number;
  hp: number;
  maxHp: number;
  cooldown: number;
  rotation: number;
  hitFlash: number;
  fireFlash: number;
}

export type EnemyAIState = 'approach' | 'flank' | 'kite' | 'windup' | 'attack' | 'recover' | 'ko';

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  z: number;
  vx: number;
  vz: number;
  facing: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  state: EnemyAIState;
  stateTimer: number;
  windupDuration: number;
  targetX: number;
  targetZ: number;
  hasToken: boolean;
  hitFlash: number;
  walkCycle: number;
  koProgress: number;
  strafeSign: number;
}

export interface Projectile {
  id: number;
  fromPlayer: boolean;
  x: number;
  z: number;
  vx: number;
  vz: number;
  damage: number;
  radius: number;
  life: number;
  maxLife: number;
  color: number;
}

export type SimEventType =
  | 'swing'
  | 'chop'
  | 'mine'
  | 'harvest'
  | 'pickup'
  | 'stoke'
  | 'eat'
  | 'build'
  | 'dash'
  | 'enemy_windup'
  | 'enemy_hit'
  | 'enemy_ko'
  | 'player_hurt'
  | 'turret_fire'
  | 'spitter_fire'
  | 'night_start'
  | 'dawn_start'
  | 'victory'
  | 'defeat';

export interface SimEvent {
  type: SimEventType;
  x: number;
  z: number;
  amount?: number;
  kind?: string;
}

export interface InputSnapshot {
  moveX: number;
  moveZ: number;
  aimX: number | null;
  aimZ: number | null;
  attackJustPressed: boolean;
  dashJustPressed: boolean;
  actionJustPressed: CraftActionId | null;
}

export interface WorldState {
  mode: GameMode;
  outcome: GameOutcome;
  dayNumber: number;
  timeInDay: number;
  phase: TimePhase;
  totalElapsed: number;
  campfireFuel: number;
  maxCampfireFuel: number;
  campfireWarmthRadius: number;
  score: number;
  bestScore: number;
  enemiesDefeated: number;
  resourcesGathered: number;
  structuresBuilt: number;
  damageTaken: number;
  hitstopTimer: number;
  trauma: number;
  defeatDelayTimer: number;
  pendingOutcome: GameOutcome;
  nextEntityId: number;
  spawnTimer: number;
  activeTokens: number;
  maxTokens: number;
  player: PlayerState;
  inventory: Inventory;
  resources: ResourceNode[];
  pickups: PickupItem[];
  structures: Structure[];
  enemies: Enemy[];
  projectiles: Projectile[];
  events: SimEvent[];
  statusMessage: string;
  statusMessageTimer: number;
}

export interface HudSnapshot {
  mode: GameMode;
  outcome: GameOutcome;
  dayNumber: number;
  targetDays: number;
  phase: TimePhase;
  phaseProgress: number;
  hp: number;
  maxHp: number;
  hunger: number;
  maxHunger: number;
  warmth: number;
  maxWarmth: number;
  campfireFuel: number;
  maxCampfireFuel: number;
  nearCampfire: boolean;
  wood: number;
  stone: number;
  berries: number;
  score: number;
  bestScore: number;
  enemiesDefeated: number;
  resourcesGathered: number;
  structuresBuilt: number;
  damageTaken: number;
  activeEnemies: number;
  dashCooldownRatio: number;
  statusMessage: string;
  turretCount: number;
  barricadeCount: number;
}
