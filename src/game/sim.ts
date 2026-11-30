import {
  ARENA_RADIUS,
  CAMPFIRE_COLLISION_RADIUS,
  CAMPFIRE_INTERACT_RADIUS,
  CAMPFIRE_POS,
  CRAFT_RECIPES,
  ENEMY_STATS,
  FULL_CYCLE_DURATION,
  MAX_BARRICADES,
  MAX_TURRETS,
  PLAYER_DASH_COOLDOWN,
  PLAYER_DASH_DURATION,
  PLAYER_DASH_SPEED,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  PLAYER_SWING_COOLDOWN,
  PLAYER_SWING_DAMAGE,
  PLAYER_SWING_DURATION,
  PLAYER_SWING_RANGE,
  TARGET_SURVIVAL_DAYS,
  WATCHTOWER_POS,
  WATCHTOWER_RADIUS,
  canAffordRecipe,
  clampToArena,
  getCampfireRadius,
  getDifficultyForDay,
  getPhaseFromTime,
  resolveCircleObstacle,
} from './rules';
import type {
  CraftActionId,
  Enemy,
  EnemyKind,
  GameMode,
  HudSnapshot,
  InputSnapshot,
  ResourceKind,
  ResourceNode,
  WorldState,
} from './types';

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function generateInitialResources(seed = 2026): ResourceNode[] {
  const rand = seededRandom(seed);
  const nodes: ResourceNode[] = [];
  let id = 1;

  // Guarantee accessible starter resources right near the clearing paths so the first 10s feel rich & immediate
  const starterSpecs: Array<{ kind: ResourceKind; x: number; z: number; scale: number }> = [
    { kind: 'tree', x: 6.8, z: 3.4, scale: 1.05 },
    { kind: 'tree', x: -6.2, z: 4.5, scale: 0.96 },
    { kind: 'tree', x: 7.4, z: -5.2, scale: 1.12 },
    { kind: 'rock', x: 4.8, z: -6.8, scale: 1.0 },
    { kind: 'rock', x: -8.6, z: 1.2, scale: 0.95 },
    { kind: 'berry', x: 2.2, z: 7.4, scale: 1.0 },
    { kind: 'berry', x: -4.2, z: 7.8, scale: 1.04 },
    { kind: 'berry', x: 8.5, z: -0.5, scale: 0.94 },
  ];

  for (const s of starterSpecs) {
    nodes.push(makeResourceNode(id++, s.kind, s.x, s.z, s.scale, rand() * Math.PI * 2));
  }

  // Distribute remaining pine trees, stone boulders, and berry bushes around the playable clearing
  const ringCounts: Array<{ kind: ResourceKind; count: number; minR: number; maxR: number }> = [
    { kind: 'tree', count: 16, minR: 10.5, maxR: 25.5 },
    { kind: 'rock', count: 9, minR: 9.5, maxR: 24.0 },
    { kind: 'berry', count: 7, minR: 9.0, maxR: 22.0 },
  ];

  for (const spec of ringCounts) {
    let attempts = 0;
    let placed = 0;
    while (placed < spec.count && attempts < 220) {
      attempts++;
      const angle = rand() * Math.PI * 2;
      const r = spec.minR + rand() * (spec.maxR - spec.minR);
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;

      // Keep clear of spawn point (0, 4.5), campfire, and watchtower
      const distSpawn = Math.hypot(x - 0, z - 4.5);
      const distTower = Math.hypot(x - WATCHTOWER_POS.x, z - WATCHTOWER_POS.z);
      if (distSpawn < 4.5 || distTower < 4.4) continue;

      let overlaps = false;
      for (const existing of nodes) {
        if (Math.hypot(x - existing.x, z - existing.z) < 3.4) {
          overlaps = true;
          break;
        }
      }
      if (overlaps) continue;

      const scale = 0.88 + rand() * 0.26;
      nodes.push(makeResourceNode(id++, spec.kind, x, z, scale, rand() * Math.PI * 2));
      placed++;
    }
  }

  return nodes;
}

function makeResourceNode(
  id: number,
  kind: ResourceKind,
  x: number,
  z: number,
  scale: number,
  rotation: number
): ResourceNode {
  const maxHp = kind === 'tree' ? 75 : kind === 'rock' ? 95 : 35;
  const radius = kind === 'tree' ? 0.95 : kind === 'rock' ? 1.15 : 0.85;
  return {
    id,
    kind,
    x,
    z,
    radius,
    hp: maxHp,
    maxHp,
    depleted: false,
    respawnTimer: 0,
    hitFlash: 0,
    wobble: 0,
    scale,
    rotation,
  };
}

export function createInitialWorld(bestScore = 0, initialMode: GameMode = 'title'): WorldState {
  const resources = generateInitialResources(2026);
  const nextId = resources.length + 10;

  return {
    mode: initialMode,
    outcome: 'none',
    dayNumber: 1,
    timeInDay: 2.5, // Start in bright golden morning
    phase: 'day',
    totalElapsed: 0,
    campfireFuel: 78,
    maxCampfireFuel: 100,
    campfireWarmthRadius: getCampfireRadius(78),
    score: 0,
    bestScore,
    enemiesDefeated: 0,
    resourcesGathered: 0,
    structuresBuilt: 0,
    damageTaken: 0,
    hitstopTimer: 0,
    trauma: 0,
    defeatDelayTimer: 0,
    pendingOutcome: 'none',
    nextEntityId: nextId,
    spawnTimer: 1.5,
    activeTokens: 0,
    maxTokens: 2,
    player: {
      // Spawn on open dirt clearing south of campfire, facing north toward the fire & watchtower landmark
      x: 0,
      z: 4.5,
      vx: 0,
      vz: 0,
      facing: Math.PI,
      hp: 100,
      maxHp: 100,
      hunger: 100,
      maxHunger: 100,
      warmth: 100,
      maxWarmth: 100,
      swingTimer: 0,
      swingDuration: PLAYER_SWING_DURATION,
      swingCooldown: 0,
      swingHitApplied: false,
      dashTimer: 0,
      dashCooldown: 0,
      dashDirX: 0,
      dashDirZ: -1,
      hurtFlash: 0,
      invulnTimer: 0,
      walkCycle: 0,
      squashY: 1,
      attackBuffer: 0,
      dashBuffer: 0,
    },
    inventory: {
      wood: 3,
      stone: 2,
      berries: 2,
    },
    resources,
    pickups: [],
    structures: [],
    enemies: [],
    projectiles: [],
    events: [],
    statusMessage: 'Thu thập gỗ, đá, quả mọng trước khi màn đêm buông xuống.',
    statusMessageTimer: 5.5,
  };
}

export function isNearCampfire(world: WorldState): boolean {
  const dist = Math.hypot(world.player.x - CAMPFIRE_POS.x, world.player.z - CAMPFIRE_POS.z);
  return dist <= CAMPFIRE_INTERACT_RADIUS;
}

function setStatus(world: WorldState, msg: string, duration = 2.6): void {
  world.statusMessage = msg;
  world.statusMessageTimer = duration;
}

export function tryCraftOrUse(world: WorldState, action: CraftActionId): boolean {
  if (world.mode !== 'playing' || world.pendingOutcome !== 'none') return false;

  const recipe = CRAFT_RECIPES[action];
  if (!canAffordRecipe(world.inventory, action)) {
    setStatus(world, `Chưa đủ tài nguyên cho ${recipe.name}.`);
    return false;
  }

  if (action === 'stoke') {
    if (!isNearCampfire(world)) {
      setStatus(world, 'Hãy lại gần Bếp Lửa Trại để tiếp thêm gỗ.');
      return false;
    }
    if (world.campfireFuel >= world.maxCampfireFuel - 1) {
      setStatus(world, 'Lửa trại đang cháy rất mạnh.');
      return false;
    }
    world.inventory.wood -= recipe.wood;
    world.campfireFuel = Math.min(world.maxCampfireFuel, world.campfireFuel + 35);
    world.campfireWarmthRadius = getCampfireRadius(world.campfireFuel);
    world.score += 25;
    world.player.squashY = 1.12;
    world.events.push({ type: 'stoke', x: CAMPFIRE_POS.x, z: CAMPFIRE_POS.z });
    setStatus(world, 'Đã tiếp thêm củi — Lửa trại bùng sáng!');
    return true;
  }

  if (action === 'eat') {
    if (world.player.hunger >= 99 && world.player.hp >= world.player.maxHp) {
      setStatus(world, 'Thể lực và độ no đang đầy.');
      return false;
    }
    world.inventory.berries -= recipe.berries;
    world.player.hunger = Math.min(world.player.maxHunger, world.player.hunger + 28);
    world.player.hp = Math.min(world.player.maxHp, world.player.hp + 14);
    world.player.squashY = 1.1;
    world.events.push({ type: 'eat', x: world.player.x, z: world.player.z });
    setStatus(world, 'Ăn quả mọng: +28 Đói, +14 Máu.');
    return true;
  }

  if (action === 'turret' || action === 'barricade') {
    const existingCount = world.structures.filter((s) => s.kind === action).length;
    const cap = action === 'turret' ? MAX_TURRETS : MAX_BARRICADES;
    if (existingCount >= cap) {
      setStatus(world, `Đã đạt giới hạn ${cap} ${recipe.name}.`);
      return false;
    }

    const placeDist = 2.05;
    let px = world.player.x + Math.sin(world.player.facing) * placeDist;
    let pz = world.player.z + Math.cos(world.player.facing) * placeDist;
    const clamped = clampToArena(px, pz, 2.2);
    px = clamped.x;
    pz = clamped.z;

    if (Math.hypot(px - CAMPFIRE_POS.x, pz - CAMPFIRE_POS.z) < CAMPFIRE_COLLISION_RADIUS + 1.35) {
      setStatus(world, 'Không thể đặt quá sát Bếp Lửa Trại.');
      return false;
    }
    if (Math.hypot(px - WATCHTOWER_POS.x, pz - WATCHTOWER_POS.z) < WATCHTOWER_RADIUS + 1.2) {
      setStatus(world, 'Vị trí bị vướng Chòi Canh.');
      return false;
    }
    for (const s of world.structures) {
      if (Math.hypot(px - s.x, pz - s.z) < 2.0) {
        setStatus(world, 'Quá gần công trình khác.');
        return false;
      }
    }

    world.inventory.wood -= recipe.wood;
    world.inventory.stone -= recipe.stone;
    world.structures.push({
      id: world.nextEntityId++,
      kind: action,
      x: px,
      z: pz,
      radius: action === 'turret' ? 0.82 : 0.95,
      hp: action === 'turret' ? 90 : 140,
      maxHp: action === 'turret' ? 90 : 140,
      cooldown: 0.4,
      rotation: world.player.facing,
      hitFlash: 0,
      fireFlash: 0,
    });
    world.structuresBuilt += 1;
    world.score += action === 'turret' ? 50 : 35;
    world.events.push({ type: 'build', x: px, z: pz, kind: action });
    setStatus(world, `Đã dựng ${recipe.name}!`);
    return true;
  }

  return false;
}

export function spawnEnemy(
  world: WorldState,
  kind: EnemyKind,
  angle?: number,
  randFn: () => number = Math.random
): Enemy {
  const diff = getDifficultyForDay(world.dayNumber);
  const stats = ENEMY_STATS[kind];
  const a = angle ?? randFn() * Math.PI * 2;
  const spawnR = ARENA_RADIUS - 1.4;
  const x = Math.cos(a) * spawnR;
  const z = Math.sin(a) * spawnR;
  const hp = Math.round(stats.hp * diff.hpMultiplier);

  const enemy: Enemy = {
    id: world.nextEntityId++,
    kind,
    x,
    z,
    vx: 0,
    vz: 0,
    facing: Math.atan2(world.player.x - x, world.player.z - z),
    radius: stats.radius,
    hp,
    maxHp: hp,
    speed: stats.speed * diff.speedMultiplier,
    damage: stats.damage,
    state: kind === 'spitter' ? 'kite' : 'approach',
    stateTimer: 0.6 + randFn() * 0.8,
    windupDuration: stats.windupDuration,
    targetX: world.player.x,
    targetZ: world.player.z,
    hasToken: false,
    hitFlash: 0,
    walkCycle: randFn() * Math.PI * 2,
    koProgress: 0,
    strafeSign: randFn() < 0.5 ? -1 : 1,
  };
  world.enemies.push(enemy);
  return enemy;
}

function applyDamageToPlayer(world: WorldState, amount: number, sourceX: number, sourceZ: number): void {
  const p = world.player;
  if (p.invulnTimer > 0 || p.dashTimer > 0 || world.pendingOutcome !== 'none') return;

  p.hp = Math.max(0, p.hp - amount);
  world.damageTaken += amount;
  p.hurtFlash = 0.25;
  p.invulnTimer = 0.55;
  p.squashY = 0.8;
  world.hitstopTimer = Math.max(world.hitstopTimer, 0.055);
  world.trauma = Math.min(1, world.trauma + 0.55);

  const dx = p.x - sourceX;
  const dz = p.z - sourceZ;
  const dist = Math.hypot(dx, dz) || 1;
  p.vx += (dx / dist) * 8.5;
  p.vz += (dz / dist) * 8.5;

  world.events.push({ type: 'player_hurt', x: p.x, z: p.z, amount });

  if (p.hp <= 0) {
    triggerOutcome(world, 'defeat');
  }
}

function triggerOutcome(world: WorldState, outcome: 'victory' | 'defeat'): void {
  if (world.pendingOutcome !== 'none') return;
  world.pendingOutcome = outcome;
  world.defeatDelayTimer = outcome === 'defeat' ? 0.5 : 0.25;
  if (world.score > world.bestScore) {
    world.bestScore = world.score;
  }
  world.events.push({
    type: outcome,
    x: world.player.x,
    z: world.player.z,
  });
}

function performPlayerSwingHit(world: WorldState, randFn: () => number): void {
  const p = world.player;
  const fx = Math.sin(p.facing);
  const fz = Math.cos(p.facing);
  let heavyHit = false;

  // 1. Check enemies in forward cleave arc (~140 degrees)
  for (const enemy of world.enemies) {
    if (enemy.state === 'ko') continue;
    const dx = enemy.x - p.x;
    const dz = enemy.z - p.z;
    const dist = Math.hypot(dx, dz);
    if (dist > PLAYER_SWING_RANGE + enemy.radius) continue;

    const dirX = dist > 0.001 ? dx / dist : fx;
    const dirZ = dist > 0.001 ? dz / dist : fz;
    const dot = dirX * fx + dirZ * fz;
    if (dot < -0.15 && dist > 1.2) continue;

    enemy.hp -= PLAYER_SWING_DAMAGE;
    enemy.hitFlash = 0.14;
    enemy.vx += dirX * 9.5;
    enemy.vz += dirZ * 9.5;
    heavyHit = true;

    if (enemy.hp <= 0) {
      killEnemy(world, enemy, randFn);
    } else {
      world.events.push({ type: 'enemy_hit', x: enemy.x, z: enemy.z, amount: PLAYER_SWING_DAMAGE });
    }
  }

  // 2. Check resource nodes in forward arc
  for (const res of world.resources) {
    if (res.depleted) continue;
    const dx = res.x - p.x;
    const dz = res.z - p.z;
    const dist = Math.hypot(dx, dz);
    if (dist > PLAYER_SWING_RANGE + res.radius * 0.9) continue;

    const dirX = dist > 0.001 ? dx / dist : fx;
    const dirZ = dist > 0.001 ? dz / dist : fz;
    const dot = dirX * fx + dirZ * fz;
    if (dot < -0.1 && dist > 1.3) continue;

    const hitDamage = res.kind === 'berry' ? 35 : 30;
    res.hp -= hitDamage;
    res.hitFlash = 0.12;
    res.wobble = 1.0;

    const evType = res.kind === 'tree' ? 'chop' : res.kind === 'rock' ? 'mine' : 'harvest';
    world.events.push({ type: evType, x: res.x, z: res.z });

    if (res.hp <= 0) {
      res.depleted = true;
      res.respawnTimer = res.kind === 'berry' ? 24 : 34;
      heavyHit = true;
      const dropKind = res.kind === 'tree' ? 'wood' : res.kind === 'rock' ? 'stone' : 'berries';
      const dropCount = res.kind === 'berry' ? 2 : 3;
      for (let i = 0; i < dropCount; i++) {
        const a = randFn() * Math.PI * 2;
        const spd = 2.2 + randFn() * 2.0;
        world.pickups.push({
          id: world.nextEntityId++,
          kind: dropKind,
          x: res.x,
          z: res.z,
          y: 0.65,
          vy: 4.5 + randFn() * 1.8,
          vx: Math.cos(a) * spd,
          vz: Math.sin(a) * spd,
          age: 0,
        });
      }
      world.score += 15;
    } else {
      // Drop 1 quick chip on strong strike for wood/stone so player gets immediate feedback
      const dropKind = res.kind === 'tree' ? 'wood' : res.kind === 'rock' ? 'stone' : 'berries';
      const a = Math.atan2(p.z - res.z, p.x - res.x) + (randFn() - 0.5) * 0.9;
      world.pickups.push({
        id: world.nextEntityId++,
        kind: dropKind,
        x: res.x,
        z: res.z,
        y: 0.5,
        vy: 3.6,
        vx: Math.cos(a) * 2.2,
        vz: Math.sin(a) * 2.2,
        age: 0,
      });
    }
  }

  if (heavyHit) {
    world.hitstopTimer = Math.max(world.hitstopTimer, 0.042);
    world.trauma = Math.min(1, world.trauma + 0.22);
  }
}

function killEnemy(world: WorldState, enemy: Enemy, randFn: () => number): void {
  if (enemy.state === 'ko') return;
  if (enemy.hasToken) {
    enemy.hasToken = false;
    world.activeTokens = Math.max(0, world.activeTokens - 1);
  }
  enemy.hp = 0;
  enemy.state = 'ko';
  enemy.koProgress = 0;
  world.enemiesDefeated += 1;
  world.score += ENEMY_STATS[enemy.kind].scoreValue;
  world.hitstopTimer = Math.max(world.hitstopTimer, 0.06);
  world.trauma = Math.min(1, world.trauma + 0.32);
  world.events.push({ type: 'enemy_ko', x: enemy.x, z: enemy.z, kind: enemy.kind });

  // Enemies drop helpful survival loot (berries or wood/stone)
  const dropKind: 'wood' | 'stone' | 'berries' =
    enemy.kind === 'brute' ? 'stone' : enemy.kind === 'spitter' ? 'berries' : 'wood';
  const a = randFn() * Math.PI * 2;
  world.pickups.push({
    id: world.nextEntityId++,
    kind: dropKind,
    x: enemy.x,
    z: enemy.z,
    y: 0.6,
    vy: 4.2,
    vx: Math.cos(a) * 2.1,
    vz: Math.sin(a) * 2.1,
    age: 0,
  });
}

function stepEnemyAI(world: WorldState, enemy: Enemy, dt: number, randFn: () => number): void {
  const p = world.player;
  if (enemy.hitFlash > 0) enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);

  if (enemy.state === 'ko') {
    enemy.koProgress += dt / 0.38;
    enemy.x += enemy.vx * dt;
    enemy.z += enemy.vz * dt;
    enemy.vx *= Math.exp(-7 * dt);
    enemy.vz *= Math.exp(-7 * dt);
    return;
  }

  // Decide target: either player or blocking barricade if close
  const dxP = p.x - enemy.x;
  const dzP = p.z - enemy.z;
  const distToPlayer = Math.hypot(dxP, dzP) || 0.001;
  const dirToPlayerX = dxP / distToPlayer;
  const dirToPlayerZ = dzP / distToPlayer;

  if (enemy.state === 'windup') {
    enemy.stateTimer -= dt;
    // Track player slightly during early windup for stalker/spitter, lock lane for brute
    if (enemy.kind !== 'brute' && enemy.stateTimer > enemy.windupDuration * 0.35) {
      enemy.targetX = p.x;
      enemy.targetZ = p.z;
      enemy.facing = Math.atan2(enemy.targetX - enemy.x, enemy.targetZ - enemy.z);
    }
    if (enemy.stateTimer <= 0) {
      enemy.state = 'attack';
      if (enemy.kind === 'stalker') {
        // Fast lunge burst
        const ldx = enemy.targetX - enemy.x;
        const ldz = enemy.targetZ - enemy.z;
        const ld = Math.hypot(ldx, ldz) || 1;
        enemy.vx = (ldx / ld) * 14.5;
        enemy.vz = (ldz / ld) * 14.5;
        enemy.stateTimer = 0.24;
      } else if (enemy.kind === 'spitter') {
        // Launch toxic spore orb
        const sdx = enemy.targetX - enemy.x;
        const sdz = enemy.targetZ - enemy.z;
        const sd = Math.hypot(sdx, sdz) || 1;
        world.projectiles.push({
          id: world.nextEntityId++,
          fromPlayer: false,
          x: enemy.x + (sdx / sd) * 0.7,
          z: enemy.z + (sdz / sd) * 0.7,
          vx: (sdx / sd) * 10.5,
          vz: (sdz / sd) * 10.5,
          damage: enemy.damage,
          radius: 0.42,
          life: 0,
          maxLife: 2.1,
          color: 0x7ef26d,
        });
        world.events.push({ type: 'spitter_fire', x: enemy.x, z: enemy.z });
        enemy.stateTimer = 0.25;
      } else {
        // Bramble Brute straight line-of-sight charge!
        const cdx = enemy.targetX - enemy.x;
        const cdz = enemy.targetZ - enemy.z;
        const cd = Math.hypot(cdx, cdz) || 1;
        enemy.vx = (cdx / cd) * 13.8;
        enemy.vz = (cdz / cd) * 13.8;
        enemy.stateTimer = 0.52;
      }
    }
  } else if (enemy.state === 'attack') {
    enemy.stateTimer -= dt;
    if (enemy.kind === 'stalker' || enemy.kind === 'brute') {
      // Check active hitbox collision against player
      if (distToPlayer < enemy.radius + PLAYER_RADIUS + 0.35) {
        applyDamageToPlayer(world, enemy.damage, enemy.x, enemy.z);
        enemy.state = 'recover';
        enemy.stateTimer = enemy.kind === 'brute' ? 0.95 : 0.65;
        releaseToken(world, enemy);
      }
    }
    if (enemy.stateTimer <= 0) {
      enemy.state = 'recover';
      enemy.stateTimer = enemy.kind === 'brute' ? 1.0 : enemy.kind === 'spitter' ? 1.15 : 0.6;
      releaseToken(world, enemy);
    }
  } else if (enemy.state === 'recover') {
    enemy.stateTimer -= dt;
    enemy.vx *= Math.exp(-8 * dt);
    enemy.vz *= Math.exp(-8 * dt);
    if (enemy.stateTimer <= 0) {
      enemy.state = enemy.kind === 'spitter' ? 'kite' : enemy.kind === 'stalker' ? 'flank' : 'approach';
      enemy.stateTimer = 0.7 + randFn() * 0.6;
    }
  } else {
    // Distinct movement policies per archetype
    if (enemy.kind === 'stalker') {
      // Shadow Stalker: orbits/flanks diagonally until close enough and acquires attack token
      const perpX = -dirToPlayerZ * enemy.strafeSign;
      const perpZ = dirToPlayerX * enemy.strafeSign;
      const flankWeight = distToPlayer < 6.5 ? 0.62 : 0.28;
      const moveX = dirToPlayerX * (1 - flankWeight) + perpX * flankWeight;
      const moveZ = dirToPlayerZ * (1 - flankWeight) + perpZ * flankWeight;
      const ml = Math.hypot(moveX, moveZ) || 1;
      enemy.vx += ((moveX / ml) * enemy.speed - enemy.vx) * Math.min(1, 6 * dt);
      enemy.vz += ((moveZ / ml) * enemy.speed - enemy.vz) * Math.min(1, 6 * dt);
      enemy.facing = Math.atan2(dirToPlayerX, dirToPlayerZ);

      if (distToPlayer < 4.2 && tryAcquireToken(world, enemy)) {
        enemy.state = 'windup';
        enemy.stateTimer = enemy.windupDuration;
        enemy.targetX = p.x;
        enemy.targetZ = p.z;
        enemy.vx *= 0.2;
        enemy.vz *= 0.2;
        world.events.push({ type: 'enemy_windup', x: enemy.x, z: enemy.z, kind: enemy.kind });
      }
    } else if (enemy.kind === 'spitter') {
      // Spore Spitter: maintains 8.0 - 11.5m kiting ring, retreats if player closes in
      let desiredX = 0;
      let desiredZ = 0;
      if (distToPlayer < 7.2) {
        desiredX = -dirToPlayerX;
        desiredZ = -dirToPlayerZ;
      } else if (distToPlayer > 11.5) {
        desiredX = dirToPlayerX;
        desiredZ = dirToPlayerZ;
      } else {
        desiredX = -dirToPlayerZ * enemy.strafeSign;
        desiredZ = dirToPlayerX * enemy.strafeSign;
      }
      const ml = Math.hypot(desiredX, desiredZ) || 1;
      enemy.vx += ((desiredX / ml) * enemy.speed - enemy.vx) * Math.min(1, 5 * dt);
      enemy.vz += ((desiredZ / ml) * enemy.speed - enemy.vz) * Math.min(1, 5 * dt);
      enemy.facing = Math.atan2(dirToPlayerX, dirToPlayerZ);

      enemy.stateTimer -= dt;
      if (distToPlayer >= 5.5 && distToPlayer <= 13.5 && enemy.stateTimer <= 0 && tryAcquireToken(world, enemy)) {
        enemy.state = 'windup';
        enemy.stateTimer = enemy.windupDuration;
        enemy.targetX = p.x + p.vx * 0.22;
        enemy.targetZ = p.z + p.vz * 0.22;
        enemy.vx *= 0.15;
        enemy.vz *= 0.15;
        world.events.push({ type: 'enemy_windup', x: enemy.x, z: enemy.z, kind: enemy.kind });
      }
    } else {
      // Bramble Brute: marches steadily, locks straight line-of-sight charge when within 8.5m
      enemy.vx += (dirToPlayerX * enemy.speed - enemy.vx) * Math.min(1, 4.5 * dt);
      enemy.vz += (dirToPlayerZ * enemy.speed - enemy.vz) * Math.min(1, 4.5 * dt);
      enemy.facing = Math.atan2(dirToPlayerX, dirToPlayerZ);

      enemy.stateTimer -= dt;
      if (distToPlayer < 8.5 && enemy.stateTimer <= 0 && tryAcquireToken(world, enemy)) {
        enemy.state = 'windup';
        enemy.stateTimer = enemy.windupDuration;
        enemy.targetX = p.x;
        enemy.targetZ = p.z;
        enemy.facing = Math.atan2(enemy.targetX - enemy.x, enemy.targetZ - enemy.z);
        enemy.vx = 0;
        enemy.vz = 0;
        world.events.push({ type: 'enemy_windup', x: enemy.x, z: enemy.z, kind: enemy.kind });
      }
    }
  }

  // Integrate enemy movement
  const prevX = enemy.x;
  const prevZ = enemy.z;
  enemy.x += enemy.vx * dt;
  enemy.z += enemy.vz * dt;
  const movedDist = Math.hypot(enemy.x - prevX, enemy.z - prevZ);
  enemy.walkCycle += movedDist * 3.1;

  // Collide with campfire & watchtower
  const cf = resolveCircleObstacle(enemy.x, enemy.z, enemy.radius, CAMPFIRE_POS.x, CAMPFIRE_POS.z, CAMPFIRE_COLLISION_RADIUS);
  enemy.x = cf.x;
  enemy.z = cf.z;
  const wt = resolveCircleObstacle(enemy.x, enemy.z, enemy.radius, WATCHTOWER_POS.x, WATCHTOWER_POS.z, WATCHTOWER_RADIUS);
  enemy.x = wt.x;
  enemy.z = wt.z;

  // Collide with player-built structures (barricades deal thorn damage & stop brute charges!)
  for (const s of world.structures) {
    const res = resolveCircleObstacle(enemy.x, enemy.z, enemy.radius, s.x, s.z, s.radius);
    if (res.collided) {
      enemy.x = res.x;
      enemy.z = res.z;
      s.hp -= enemy.damage * (enemy.state === 'attack' ? 0.9 : 0.35) * dt * 2.5;
      s.hitFlash = 0.12;
      if (s.kind === 'barricade') {
        enemy.hp -= 12 * dt * 2.5;
        enemy.hitFlash = 0.08;
        if (enemy.state === 'attack') {
          enemy.state = 'recover';
          enemy.stateTimer = 0.85;
          enemy.vx *= -0.35;
          enemy.vz *= -0.35;
          releaseToken(world, enemy);
        }
        if (enemy.hp <= 0) {
          killEnemy(world, enemy, randFn);
          return;
        }
      }
    }
  }

  // Soft separation from other enemies
  for (const other of world.enemies) {
    if (other.id === enemy.id || other.state === 'ko') continue;
    const sep = resolveCircleObstacle(enemy.x, enemy.z, enemy.radius * 0.85, other.x, other.z, other.radius * 0.85);
    if (sep.collided) {
      enemy.x = sep.x;
      enemy.z = sep.z;
    }
  }

  const clamped = clampToArena(enemy.x, enemy.z, 0.8);
  enemy.x = clamped.x;
  enemy.z = clamped.z;
}

function tryAcquireToken(world: WorldState, enemy: Enemy): boolean {
  if (enemy.hasToken) return true;
  if (world.activeTokens >= world.maxTokens) return false;
  enemy.hasToken = true;
  world.activeTokens += 1;
  return true;
}

function releaseToken(world: WorldState, enemy: Enemy): void {
  if (!enemy.hasToken) return;
  enemy.hasToken = false;
  world.activeTokens = Math.max(0, world.activeTokens - 1);
}

export function stepSimulation(
  world: WorldState,
  rawDt: number,
  input: InputSnapshot,
  randFn: () => number = Math.random
): void {
  world.events.length = 0;
  const dt = Math.min(Math.max(rawDt, 0), 0.05);

  // Decay trauma even during hitstop/title
  world.trauma = Math.max(0, world.trauma - dt * 1.9);

  if (world.mode !== 'playing') {
    return;
  }

  // Handle pending victory/defeat beat so player sees final hit/flash before modal
  if (world.pendingOutcome !== 'none') {
    world.defeatDelayTimer -= dt;
    if (world.defeatDelayTimer <= 0) {
      world.outcome = world.pendingOutcome;
      world.mode = 'gameover';
      if (world.score > world.bestScore) {
        world.bestScore = world.score;
      }
    }
    return;
  }

  // Hitstop freezes simulation physics while visual flashes/camera shake still tick
  if (world.hitstopTimer > 0) {
    world.hitstopTimer = Math.max(0, world.hitstopTimer - dt);
    return;
  }

  world.totalElapsed += dt;
  if (world.statusMessageTimer > 0) {
    world.statusMessageTimer = Math.max(0, world.statusMessageTimer - dt);
    if (world.statusMessageTimer === 0) {
      world.statusMessage = '';
    }
  }

  // 1. Day / Dusk / Night progression
  const prevPhase = world.phase;
  world.timeInDay += dt;
  if (world.timeInDay >= FULL_CYCLE_DURATION) {
    world.timeInDay -= FULL_CYCLE_DURATION;
    world.dayNumber += 1;
    world.score += 180;
    world.events.push({ type: 'dawn_start', x: world.player.x, z: world.player.z });

    if (world.dayNumber > TARGET_SURVIVAL_DAYS) {
      setStatus(world, 'Bình minh rạng rỡ! Bạn đã sống sót qua 3 đêm rừng thẳm!', 5);
      triggerOutcome(world, 'victory');
      return;
    }
    setStatus(world, `Bình minh Ngày ${world.dayNumber} — Quái vật đã rút lui!`, 4.0);
  }

  const { phase } = getPhaseFromTime(world.timeInDay);
  world.phase = phase;
  if (prevPhase !== 'night' && phase === 'night') {
    world.events.push({ type: 'night_start', x: CAMPFIRE_POS.x, z: CAMPFIRE_POS.z });
    setStatus(world, `Đêm ${world.dayNumber} buông xuống! Giữ lửa và phòng thủ!`, 4.2);
  } else if (prevPhase === 'day' && phase === 'dusk') {
    setStatus(world, 'Hoàng hôn sắp tắt — Hãy về gần lửa trại!', 3.2);
  }

  // 2. Campfire fuel & Survival Vitals (Hunger, Warmth, Passive Heal)
  const fuelDrain = phase === 'night' ? 1.55 : phase === 'dusk' ? 1.0 : 0.65;
  world.campfireFuel = Math.max(0, world.campfireFuel - fuelDrain * dt);
  world.campfireWarmthRadius = getCampfireRadius(world.campfireFuel);

  const p = world.player;
  const distToFire = Math.hypot(p.x - CAMPFIRE_POS.x, p.z - CAMPFIRE_POS.z);
  const inFireWarmth = world.campfireFuel > 1 && distToFire <= world.campfireWarmthRadius;

  // Check if near an active Torch Turret for secondary warmth
  let nearTurret = false;
  for (const s of world.structures) {
    if (s.kind === 'turret' && Math.hypot(p.x - s.x, p.z - s.z) <= 5.5) {
      nearTurret = true;
      break;
    }
  }

  // Hunger drains gently (~0.95/s -> ~105s full-to-empty, plenty of time to survive opening)
  p.hunger = Math.max(0, p.hunger - 0.92 * dt);

  if (inFireWarmth || nearTurret) {
    p.warmth = Math.min(p.maxWarmth, p.warmth + 18 * dt);
    if (p.hunger > 35 && p.hp < p.maxHp) {
      p.hp = Math.min(p.maxHp, p.hp + 2.2 * dt);
    }
  } else if (phase === 'night') {
    const chillRate = world.campfireFuel <= 1 ? 6.5 : 4.2;
    p.warmth = Math.max(0, p.warmth - chillRate * dt);
  } else {
    p.warmth = Math.min(p.maxWarmth, p.warmth + 7 * dt);
  }

  // Freezing or Starving slowly saps HP
  if (p.hunger <= 0) {
    p.hp = Math.max(0, p.hp - 3.8 * dt);
    world.damageTaken += 3.8 * dt;
  }
  if (p.warmth <= 0) {
    p.hp = Math.max(0, p.hp - 4.5 * dt);
    world.damageTaken += 4.5 * dt;
  }
  if (p.hp <= 0) {
    triggerOutcome(world, 'defeat');
    return;
  }

  // 3. Player Craft / Use Action
  if (input.actionJustPressed) {
    tryCraftOrUse(world, input.actionJustPressed);
  }

  // 4. Player Input Buffers, Dash, Swing & Movement
  if (input.attackJustPressed) p.attackBuffer = 0.14;
  else p.attackBuffer = Math.max(0, p.attackBuffer - dt);

  if (input.dashJustPressed) p.dashBuffer = 0.14;
  else p.dashBuffer = Math.max(0, p.dashBuffer - dt);

  p.swingCooldown = Math.max(0, p.swingCooldown - dt);
  p.dashCooldown = Math.max(0, p.dashCooldown - dt);
  p.hurtFlash = Math.max(0, p.hurtFlash - dt);
  p.invulnTimer = Math.max(0, p.invulnTimer - dt);
  p.squashY += (1 - p.squashY) * (1 - Math.exp(-14 * dt));

  const moveLen = Math.hypot(input.moveX, input.moveZ);
  const normMoveX = moveLen > 0.01 ? input.moveX / moveLen : 0;
  const normMoveZ = moveLen > 0.01 ? input.moveZ / moveLen : 0;

  // Trigger buffered dash
  if (p.dashBuffer > 0 && p.dashCooldown <= 0 && p.dashTimer <= 0) {
    p.dashBuffer = 0;
    p.dashTimer = PLAYER_DASH_DURATION;
    p.dashCooldown = PLAYER_DASH_COOLDOWN;
    p.dashDirX = moveLen > 0.01 ? normMoveX : Math.sin(p.facing);
    p.dashDirZ = moveLen > 0.01 ? normMoveZ : Math.cos(p.facing);
    p.facing = Math.atan2(p.dashDirX, p.dashDirZ);
    p.squashY = 0.84;
    world.events.push({ type: 'dash', x: p.x, z: p.z });
  }

  // Trigger buffered melee swing
  if (p.attackBuffer > 0 && p.swingCooldown <= 0 && p.swingTimer <= 0) {
    p.attackBuffer = 0;
    p.swingTimer = p.swingDuration;
    p.swingCooldown = PLAYER_SWING_COOLDOWN;
    p.swingHitApplied = false;
    if (input.aimX !== null && input.aimZ !== null) {
      const adx = input.aimX - p.x;
      const adz = input.aimZ - p.z;
      if (Math.hypot(adx, adz) > 0.2) {
        p.facing = Math.atan2(adx, adz);
      }
    }
    p.squashY = 1.12;
    world.events.push({ type: 'swing', x: p.x, z: p.z });
  }

  // Advance swing curve: windup (first 32%) -> active hit -> recovery
  if (p.swingTimer > 0) {
    p.swingTimer = Math.max(0, p.swingTimer - dt);
    const progress = 1 - p.swingTimer / p.swingDuration;
    if (!p.swingHitApplied && progress >= 0.34) {
      p.swingHitApplied = true;
      performPlayerSwingHit(world, randFn);
    }
  }

  // Velocity & movement integration
  if (p.dashTimer > 0) {
    p.dashTimer = Math.max(0, p.dashTimer - dt);
    p.vx = p.dashDirX * PLAYER_DASH_SPEED;
    p.vz = p.dashDirZ * PLAYER_DASH_SPEED;
  } else {
    const swingSlow = p.swingTimer > 0 ? 0.72 : 1.0;
    const targetVx = normMoveX * PLAYER_SPEED * swingSlow;
    const targetVz = normMoveZ * PLAYER_SPEED * swingSlow;
    const accel = moveLen > 0.01 ? 14 : 11;
    p.vx += (targetVx - p.vx) * (1 - Math.exp(-accel * dt));
    p.vz += (targetVz - p.vz) * (1 - Math.exp(-accel * dt));

    if (moveLen > 0.01 && p.swingTimer <= 0) {
      const targetFacing = Math.atan2(normMoveX, normMoveZ);
      let diff = targetFacing - p.facing;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      p.facing += diff * (1 - Math.exp(-16 * dt));
    }
  }

  const prevPx = p.x;
  const prevPz = p.z;
  p.x += p.vx * dt;
  p.z += p.vz * dt;

  // Player collisions with campfire, watchtower, resources, structures, and arena rim
  let c = resolveCircleObstacle(p.x, p.z, PLAYER_RADIUS, CAMPFIRE_POS.x, CAMPFIRE_POS.z, CAMPFIRE_COLLISION_RADIUS);
  p.x = c.x;
  p.z = c.z;
  c = resolveCircleObstacle(p.x, p.z, PLAYER_RADIUS, WATCHTOWER_POS.x, WATCHTOWER_POS.z, WATCHTOWER_RADIUS);
  p.x = c.x;
  p.z = c.z;

  for (const res of world.resources) {
    if (res.depleted) continue;
    c = resolveCircleObstacle(p.x, p.z, PLAYER_RADIUS, res.x, res.z, res.radius * 0.82);
    p.x = c.x;
    p.z = c.z;
  }
  for (const s of world.structures) {
    c = resolveCircleObstacle(p.x, p.z, PLAYER_RADIUS, s.x, s.z, s.radius * 0.85);
    p.x = c.x;
    p.z = c.z;
  }
  const clampedP = clampToArena(p.x, p.z, 1.3);
  p.x = clampedP.x;
  p.z = clampedP.z;

  const movedP = Math.hypot(p.x - prevPx, p.z - prevPz);
  p.walkCycle += movedP * 2.85;

  // 5. Resource node hit flash, wobble & regeneration
  for (const res of world.resources) {
    if (res.hitFlash > 0) res.hitFlash = Math.max(0, res.hitFlash - dt);
    if (res.wobble > 0) res.wobble = Math.max(0, res.wobble - dt * 3.8);
    if (res.depleted) {
      res.respawnTimer -= dt;
      if (res.respawnTimer <= 0) {
        res.depleted = false;
        res.hp = res.maxHp;
      }
    }
  }

  // 6. Pickups physics & magnetic collection
  for (let i = world.pickups.length - 1; i >= 0; i--) {
    const item = world.pickups[i];
    item.age += dt;
    item.vy -= 14 * dt;
    item.y += item.vy * dt;
    if (item.y < 0.25) {
      item.y = 0.25;
      item.vy = 0;
      item.vx *= Math.exp(-9 * dt);
      item.vz *= Math.exp(-9 * dt);
    }
    item.x += item.vx * dt;
    item.z += item.vz * dt;

    const dx = p.x - item.x;
    const dz = p.z - item.z;
    const dist = Math.hypot(dx, dz);
    if (item.age > 0.16 && dist < 4.4) {
      const pull = (1 - dist / 4.4) * 16 + 4;
      item.x += (dx / (dist || 1)) * pull * dt;
      item.z += (dz / (dist || 1)) * pull * dt;
    }
    if (item.age > 0.12 && dist < 1.05) {
      world.inventory[item.kind] += 1;
      world.resourcesGathered += 1;
      world.score += 10;
      world.events.push({ type: 'pickup', x: item.x, z: item.z, kind: item.kind });
      world.pickups.splice(i, 1);
    } else if (item.age > 45) {
      world.pickups.splice(i, 1);
    }
  }

  // 7. Structures (Torch Turret auto-fire + cleanup destroyed structures)
  for (let i = world.structures.length - 1; i >= 0; i--) {
    const s = world.structures[i];
    if (s.hitFlash > 0) s.hitFlash = Math.max(0, s.hitFlash - dt);
    if (s.fireFlash > 0) s.fireFlash = Math.max(0, s.fireFlash - dt);
    if (s.hp <= 0) {
      world.structures.splice(i, 1);
      continue;
    }
    if (s.kind === 'turret') {
      s.cooldown = Math.max(0, s.cooldown - dt);
      if (s.cooldown <= 0) {
        let bestTarget: Enemy | null = null;
        let bestDist = 13.5;
        for (const e of world.enemies) {
          if (e.state === 'ko') continue;
          const d = Math.hypot(e.x - s.x, e.z - s.z);
          if (d < bestDist) {
            bestDist = d;
            bestTarget = e;
          }
        }
        if (bestTarget) {
          const dx = bestTarget.x - s.x;
          const dz = bestTarget.z - s.z;
          const d = Math.hypot(dx, dz) || 1;
          s.rotation = Math.atan2(dx, dz);
          s.cooldown = 1.05;
          s.fireFlash = 0.16;
          world.projectiles.push({
            id: world.nextEntityId++,
            fromPlayer: true,
            x: s.x + (dx / d) * 0.7,
            z: s.z + (dz / d) * 0.7,
            vx: (dx / d) * 16.5,
            vz: (dz / d) * 16.5,
            damage: 20,
            radius: 0.35,
            life: 0,
            maxLife: 1.2,
            color: 0xffa73b,
          });
          world.events.push({ type: 'turret_fire', x: s.x, z: s.z });
        }
      }
    }
  }

  // 8. Night Enemy Spawning & Dawn Retreat
  const diff = getDifficultyForDay(world.dayNumber);
  world.maxTokens = diff.maxAttackTokens;

  if (phase === 'night') {
    const aliveCount = world.enemies.filter((e) => e.state !== 'ko').length;
    world.spawnTimer -= dt;
    if (world.spawnTimer <= 0 && aliveCount < diff.maxConcurrentEnemies) {
      const pickIdx = Math.floor(randFn() * diff.allowedArchetypes.length);
      const kind = diff.allowedArchetypes[Math.min(pickIdx, diff.allowedArchetypes.length - 1)];
      spawnEnemy(world, kind, undefined, randFn);
      world.spawnTimer = diff.spawnInterval * (0.85 + randFn() * 0.3);
    }
  } else if (phase === 'day') {
    // At dawn, surviving night creatures dissolve in the sunlight
    for (const e of world.enemies) {
      if (e.state !== 'ko') {
        releaseToken(world, e);
        e.state = 'ko';
        e.koProgress = 0;
      }
    }
    world.spawnTimer = 1.2;
  }

  // 9. Update Enemies
  for (let i = world.enemies.length - 1; i >= 0; i--) {
    const enemy = world.enemies[i];
    stepEnemyAI(world, enemy, dt, randFn);
    if (enemy.state === 'ko' && enemy.koProgress >= 1) {
      world.enemies.splice(i, 1);
    }
  }

  // 10. Update Projectiles
  for (let i = world.projectiles.length - 1; i >= 0; i--) {
    const proj = world.projectiles[i];
    proj.life += dt;
    proj.x += proj.vx * dt;
    proj.z += proj.vz * dt;

    if (proj.life >= proj.maxLife || Math.hypot(proj.x, proj.z) > ARENA_RADIUS + 2) {
      world.projectiles.splice(i, 1);
      continue;
    }

    if (proj.fromPlayer) {
      let hit = false;
      for (const e of world.enemies) {
        if (e.state === 'ko') continue;
        if (Math.hypot(e.x - proj.x, e.z - proj.z) < e.radius + proj.radius) {
          e.hp -= proj.damage;
          e.hitFlash = 0.12;
          if (e.hp <= 0) {
            killEnemy(world, e, randFn);
          } else {
            world.events.push({ type: 'enemy_hit', x: e.x, z: e.z, amount: proj.damage });
          }
          hit = true;
          break;
        }
      }
      if (hit) {
        world.projectiles.splice(i, 1);
      }
    } else {
      // Enemy spore projectile checks barricades and player
      let blocked = false;
      for (const s of world.structures) {
        if (Math.hypot(s.x - proj.x, s.z - proj.z) < s.radius + proj.radius) {
          s.hp -= proj.damage;
          s.hitFlash = 0.12;
          blocked = true;
          break;
        }
      }
      if (blocked) {
        world.projectiles.splice(i, 1);
        continue;
      }
      if (Math.hypot(p.x - proj.x, p.z - proj.z) < PLAYER_RADIUS + proj.radius) {
        applyDamageToPlayer(world, proj.damage, proj.x, proj.z);
        world.projectiles.splice(i, 1);
      }
    }
  }
}

export function buildHudSnapshot(world: WorldState): HudSnapshot {
  const { phase, phaseProgress } = getPhaseFromTime(world.timeInDay);
  let turretCount = 0;
  let barricadeCount = 0;
  for (const s of world.structures) {
    if (s.kind === 'turret') turretCount++;
    else barricadeCount++;
  }
  const activeEnemies = world.enemies.filter((e) => e.state !== 'ko').length;

  return {
    mode: world.mode,
    outcome: world.outcome,
    dayNumber: Math.min(world.dayNumber, TARGET_SURVIVAL_DAYS),
    targetDays: TARGET_SURVIVAL_DAYS,
    phase,
    phaseProgress,
    hp: Math.round(world.player.hp),
    maxHp: world.player.maxHp,
    hunger: Math.round(world.player.hunger),
    maxHunger: world.player.maxHunger,
    warmth: Math.round(world.player.warmth),
    maxWarmth: world.player.maxWarmth,
    campfireFuel: Math.round(world.campfireFuel),
    maxCampfireFuel: world.maxCampfireFuel,
    nearCampfire: isNearCampfire(world),
    wood: world.inventory.wood,
    stone: world.inventory.stone,
    berries: world.inventory.berries,
    score: Math.round(world.score),
    bestScore: Math.round(Math.max(world.bestScore, world.score)),
    enemiesDefeated: world.enemiesDefeated,
    resourcesGathered: world.resourcesGathered,
    structuresBuilt: world.structuresBuilt,
    damageTaken: Math.round(world.damageTaken),
    activeEnemies,
    dashCooldownRatio: Math.max(0, Math.min(1, world.player.dashCooldown / PLAYER_DASH_COOLDOWN)),
    statusMessage: world.statusMessage,
    turretCount,
    barricadeCount,
  };
}
