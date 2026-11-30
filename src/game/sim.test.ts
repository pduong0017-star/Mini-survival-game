import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialWorld,
  spawnEnemy,
  stepSimulation,
  tryCraftOrUse,
} from './sim';
import {
  DAY_DURATION,
  DUSK_DURATION,
  FULL_CYCLE_DURATION,
  TARGET_SURVIVAL_DAYS,
  getDifficultyForDay,
  getPhaseFromTime,
} from './rules';
import type { InputSnapshot } from './types';

const IDLE_INPUT: InputSnapshot = {
  moveX: 0,
  moveZ: 0,
  aimX: null,
  aimZ: null,
  attackJustPressed: false,
  dashJustPressed: false,
  actionJustPressed: null,
};

test('initial world spawns player on open path and survives opening 10s without input', () => {
  const world = createInitialWorld(0, 'playing');
  assert.equal(world.mode, 'playing');
  assert.equal(world.dayNumber, 1);
  assert.equal(world.phase, 'day');
  assert.equal(world.enemies.length, 0);

  for (let i = 0; i < 200; i++) {
    stepSimulation(world, 0.05, IDLE_INPUT, () => 0.5);
  }
  assert.equal(world.mode, 'playing');
  assert.ok(world.player.hp > 90, 'Player should remain healthy during opening 10s');
  assert.ok(world.campfireFuel > 50, 'Campfire should still be burning');
});

test('player movement and hatchet swing harvests nearby resource and spawns pickups', () => {
  const world = createInitialWorld(0, 'playing');
  const tree = world.resources.find((r) => r.kind === 'tree')!;
  assert.ok(tree);

  // Position player facing the tree within swing range
  world.player.x = tree.x - 1.7;
  world.player.z = tree.z;
  world.player.facing = Math.atan2(tree.x - world.player.x, tree.z - world.player.z);

  const initialHp = tree.hp;
  // Trigger swing
  stepSimulation(world, 0.04, { ...IDLE_INPUT, attackJustPressed: true }, () => 0.5);
  // Advance past windup into active hit frames
  for (let i = 0; i < 6; i++) {
    stepSimulation(world, 0.04, IDLE_INPUT, () => 0.5);
  }

  assert.ok(tree.hp < initialHp, 'Tree HP should decrease after melee hit');
  assert.ok(world.pickups.length > 0, 'Hitting a tree should drop wood pickup');

  // Collect pickups by stepping slightly
  const woodBefore = world.inventory.wood;
  for (let i = 0; i < 40; i++) {
    stepSimulation(world, 0.05, IDLE_INPUT, () => 0.5);
  }
  assert.ok(world.inventory.wood > woodBefore, 'Wood pickup should magnetically collect into inventory');
});

test('crafting actions enforce resource costs and campfire proximity rules', () => {
  const world = createInitialWorld(0, 'playing');
  world.campfireFuel = 40;
  world.inventory.wood = 6;
  world.inventory.stone = 5;
  world.inventory.berries = 2;
  world.player.hunger = 50;
  world.player.hp = 70;

  // Player starts near campfire -> stoking succeeds
  assert.equal(tryCraftOrUse(world, 'stoke'), true);
  assert.equal(world.inventory.wood, 4);
  assert.equal(world.campfireFuel, 75);

  // Eating berry restores hunger and hp
  assert.equal(tryCraftOrUse(world, 'eat'), true);
  assert.equal(world.inventory.berries, 1);
  assert.equal(world.player.hunger, 78);
  assert.equal(world.player.hp, 84);

  // Move away from campfire and place Torch Turret
  world.player.x = 6;
  world.player.z = 6;
  world.player.facing = 0;
  assert.equal(tryCraftOrUse(world, 'turret'), true);
  assert.equal(world.structures.length, 1);
  assert.equal(world.structures[0].kind, 'turret');
  assert.equal(world.inventory.wood, 0);
  assert.equal(world.inventory.stone, 2);

  // Cannot craft another turret without resources
  assert.equal(tryCraftOrUse(world, 'turret'), false);
});

test('day/dusk/night phase math and 3-knob difficulty scaling across nights', () => {
  assert.equal(getPhaseFromTime(0).phase, 'day');
  assert.equal(getPhaseFromTime(DAY_DURATION + 1).phase, 'dusk');
  assert.equal(getPhaseFromTime(DAY_DURATION + DUSK_DURATION + 1).phase, 'night');

  const d1 = getDifficultyForDay(1);
  const d2 = getDifficultyForDay(2);
  const d3 = getDifficultyForDay(3);
  assert.ok(d2.maxConcurrentEnemies > d1.maxConcurrentEnemies);
  assert.ok(d3.hpMultiplier > d2.hpMultiplier);
  assert.ok(d3.speedMultiplier > d1.speedMultiplier);
  assert.ok(d3.allowedArchetypes.includes('brute'));
});

test('enemy archetypes display windup telegraphs, respect attack token cap, and can defeat player', () => {
  const world = createInitialWorld(0, 'playing');
  world.timeInDay = DAY_DURATION + DUSK_DURATION + 2; // Night 1
  world.phase = 'night';
  world.maxTokens = 2;

  // Spawn 4 stalkers near player to verify token limit
  const e1 = spawnEnemy(world, 'stalker', 0, () => 0.5);
  const e2 = spawnEnemy(world, 'stalker', 1.5, () => 0.5);
  const e3 = spawnEnemy(world, 'stalker', 3.0, () => 0.5);
  const e4 = spawnEnemy(world, 'stalker', 4.5, () => 0.5);
  e1.x = 2.5; e1.z = 4.5;
  e2.x = -2.5; e2.z = 4.5;
  e3.x = 0; e3.z = 7.0;
  e4.x = 0; e4.z = 2.2;

  stepSimulation(world, 0.05, IDLE_INPUT, () => 0.5);
  const windupCount = world.enemies.filter((e) => e.state === 'windup').length;
  assert.ok(windupCount <= world.maxTokens, 'Concurrent windup attackers must not exceed token pool');
  assert.ok(windupCount >= 1, 'Close stalkers should enter visible windup state before hitting');

  // Verify defeat is reachable when taking lethal damage
  world.player.hp = 10;
  for (let i = 0; i < 60 && world.mode === 'playing'; i++) {
    stepSimulation(world, 0.05, IDLE_INPUT, () => 0.5);
  }
  assert.equal(world.mode, 'gameover');
  assert.equal(world.outcome, 'defeat');
});

test('spitter kites at range and launches projectile while brute locks straight charge', () => {
  const world = createInitialWorld(0, 'playing');
  world.timeInDay = DAY_DURATION + DUSK_DURATION + 3;
  world.phase = 'night';
  world.dayNumber = 2;

  const spitter = spawnEnemy(world, 'spitter', 0, () => 0.5);
  spitter.x = 9.0;
  spitter.z = 4.5;
  spitter.stateTimer = 0.01;

  for (let i = 0; i < 20; i++) {
    stepSimulation(world, 0.05, IDLE_INPUT, () => 0.5);
  }
  assert.ok(world.projectiles.some((p) => !p.fromPlayer), 'Spitter should launch an enemy spore projectile after windup');

  const brute = spawnEnemy(world, 'brute', 0, () => 0.5);
  brute.x = -6.0;
  brute.z = 4.5;
  brute.stateTimer = 0.01;
  stepSimulation(world, 0.05, IDLE_INPUT, () => 0.5);
  assert.equal(brute.state, 'windup', 'Brute within 8.5m should enter charge windup telegraph');
});

test('surviving through target days triggers victory outcome', () => {
  const world = createInitialWorld(0, 'playing');
  world.dayNumber = TARGET_SURVIVAL_DAYS;
  world.timeInDay = FULL_CYCLE_DURATION - 0.02;

  for (let i = 0; i < 15; i++) {
    stepSimulation(world, 0.05, IDLE_INPUT, () => 0.5);
  }
  assert.equal(world.mode, 'gameover');
  assert.equal(world.outcome, 'victory');
});
