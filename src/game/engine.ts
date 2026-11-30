import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundSynth } from './audio';
import {
  buildCampfireRig,
  buildEnemyRig,
  buildPlayerRig,
  buildResourceRig,
  buildStructureRig,
  buildWatchtowerLandmark,
  createSharedMaterials,
  type CampfireRig,
  type EnemyRig,
  type PlayerRig,
  type ResourceMeshRig,
  type SharedMaterials,
  type StructureRig,
} from './models';
import {
  ARENA_RADIUS,
  CAMPFIRE_POS,
  WATCHTOWER_POS,
  getNightLightFactor,
} from './rules';
import {
  buildHudSnapshot,
  createInitialWorld,
  stepSimulation,
  tryCraftOrUse,
} from './sim';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';
import type {
  CraftActionId,
  GameMode,
  HudSnapshot,
  InputSnapshot,
  SimEvent,
  WorldState,
} from './types';

const BEST_SCORE_KEY = 'lua_rung_best_score_v1';

// Module-scope pre-allocated scratch math objects (Zero-GC render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _m4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();
const _skyDay = new THREE.Color(0x9ac0cc);
const _skyDusk = new THREE.Color(0xc97442);
const _skyNight = new THREE.Color(0x0f1724);
const _sunDay = new THREE.Color(0xffe0ad);
const _sunDusk = new THREE.Color(0xff8940);
const _sunNight = new THREE.Color(0x638cc9);
const _hemiSkyDay = new THREE.Color(0xa6cde0);
const _hemiSkyNight = new THREE.Color(0x283e61);
const _hemiGndDay = new THREE.Color(0x314026);
const _hemiGndNight = new THREE.Color(0x131a16);
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _rayNdc = new THREE.Vector2();

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
  gravity: number;
  r: number;
  g: number;
  b: number;
}

const MAX_PARTICLES = 220;

export interface SurvivalEngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onMuteChange: (muted: boolean) => void;
}

export class SurvivalEngine {
  private container: HTMLElement;
  private callbacks: SurvivalEngineCallbacks;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private isSoftwareGl = false;
  private destroyed = false;
  private frameId = 0;
  private lastTimestamp = 0;
  private hudEmitAccum = 0;

  private textures!: ProceduralTextureSet;
  private mats!: SharedMaterials;
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private campfireRig!: CampfireRig;
  private playerRig!: PlayerRig;

  private resourceRigs = new Map<number, ResourceMeshRig>();
  private structureRigs = new Map<number, StructureRig>();
  private enemyRigs = new Map<number, EnemyRig>();
  private pickupMeshes = new Map<number, THREE.Mesh>();
  private projectileMeshes = new Map<number, THREE.Mesh>();

  private particleMesh!: THREE.InstancedMesh;
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;
  private emberSpawnAccum = 0;

  private pickupGeoWood!: THREE.CylinderGeometry;
  private pickupGeoStone!: THREE.DodecahedronGeometry;
  private pickupGeoBerry!: THREE.SphereGeometry;
  private projGeo!: THREE.SphereGeometry;

  private world: WorldState;
  private audio = new SoundSynth();
  private raycaster = new THREE.Raycaster();
  private resizeObserver: ResizeObserver | null = null;
  private canvasRect = { left: 0, top: 0, width: 1280, height: 720 };

  // Input state
  private keysHeld = new Set<string>();
  private attackJustPressed = false;
  private dashJustPressed = false;
  private queuedAction: CraftActionId | null = null;
  private pointerAim: { x: number; z: number } | null = null;

  // Camera state
  private camPos = new THREE.Vector3(0, 14, 18);
  private camTarget = new THREE.Vector3(0, 0.8, 0);
  private titleOrbitAngle = 0.4;

  constructor(container: HTMLElement, callbacks: SurvivalEngineCallbacks, autostart: boolean) {
    this.container = container;
    this.callbacks = callbacks;

    const savedBest = this.loadBestScore();
    this.world = createInitialWorld(savedBest, autostart ? 'playing' : 'title');
    this.syncBodyState(this.world.mode);

    this.initRendererAndScene();
    this.buildStaticEnvironment();
    this.syncWorldMeshes(0);
    this.bindEvents();

    // Emit initial HUD snapshot immediately
    this.callbacks.onHudUpdate(buildHudSnapshot(this.world));
    this.callbacks.onMuteChange(this.audio.isMuted());

    this.lastTimestamp = performance.now();
    this.tick(this.lastTimestamp);
  }

  private loadBestScore(): number {
    try {
      const raw = window.localStorage.getItem(BEST_SCORE_KEY);
      const parsed = raw ? Number(raw) : 0;
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    } catch {
      return 0;
    }
  }

  private saveBestScore(score: number): void {
    try {
      window.localStorage.setItem(BEST_SCORE_KEY, String(Math.round(score)));
    } catch {
      // Ignore storage errors
    }
  }

  private syncBodyState(mode: GameMode): void {
    if (typeof document !== 'undefined') {
      document.body.dataset.state = mode;
    }
  }

  private detectSoftwareGl(): boolean {
    try {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  }

  private initRendererAndScene(): void {
    this.isSoftwareGl = this.detectSoftwareGl();

    const width = Math.max(320, this.container.clientWidth || window.innerWidth);
    const height = Math.max(240, this.container.clientHeight || window.innerHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.tabIndex = 0;
    this.container.appendChild(canvas);

    this.scene = new THREE.Scene();
    this.scene.background = _skyDay.clone();
    this.scene.fog = new THREE.FogExp2(_skyDay.getHex(), 0.0155);

    // Mandatory studio PBR environment reflections (works on both GPU and software WebGL)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(46, width / height, 0.2, 180);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);

    // Lighting rig: warm directional key + cool HemisphereLight fill
    this.hemiLight = new THREE.HemisphereLight(0x9bc7e0, 0x3b492e, 0.78);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffe7c2, 1.85);
    this.sunLight.position.set(22, 34, 18);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 90;
    const d = 34;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.mats = createSharedMaterials(this.textures);

    // Shared pickup & projectile geometries
    this.pickupGeoWood = new THREE.CylinderGeometry(0.14, 0.16, 0.56, 7);
    this.pickupGeoWood.rotateZ(Math.PI / 2);
    this.pickupGeoStone = new THREE.DodecahedronGeometry(0.24, 0);
    this.pickupGeoBerry = new THREE.SphereGeometry(0.2, 8, 8);
    this.projGeo = new THREE.SphereGeometry(0.26, 8, 8);

    // Pooled InstancedMesh Particle System (zero GC inside render loop)
    const partGeo = new THREE.DodecahedronGeometry(0.16, 0);
    const partMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(partGeo, partMat, MAX_PARTICLES);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        life: 1,
        size: 0,
        gravity: 9.8,
        r: 1,
        g: 1,
        b: 1,
      });
      _m4.makeScale(0, 0, 0);
      this.particleMesh.setMatrixAt(i, _m4);
      this.particleMesh.setColorAt(i, _color.setRGB(1, 1, 1));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.particleMesh);
  }

  private buildStaticEnvironment(): void {
    // 1. Extended alpine forest floor disc (radius 90m so no rectangular edges float in void)
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.groundAlbedo,
      bumpMap: this.textures.groundBump,
      bumpScale: 0.08,
      roughness: 0.92,
      metalness: 0.02,
    });
    const ground = new THREE.Mesh(new THREE.CircleGeometry(92, 48), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // 2. Organic feathered central campsite dirt clearing + stone stepping path to watchtower
    const clearingMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.clearingAlbedo,
      transparent: true,
      roughness: 0.94,
      metalness: 0.02,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const centerClearing = new THREE.Mesh(new THREE.PlaneGeometry(16.8, 16.8), clearingMat);
    centerClearing.rotation.x = -Math.PI / 2;
    centerClearing.position.y = 0.026;
    centerClearing.receiveShadow = true;
    this.scene.add(centerClearing);

    // Stepping stones leading smoothly from campfire clearing up to the Watchtower base
    const stepGeo = new THREE.CylinderGeometry(0.62, 0.72, 0.09, 7);
    for (let i = 1; i <= 5; i++) {
      const f = i / 6;
      const sx = WATCHTOWER_POS.x * f + Math.sin(i * 2.1) * 0.35;
      const sz = WATCHTOWER_POS.z * f + Math.cos(i * 1.7) * 0.25;
      const slab = new THREE.Mesh(stepGeo, i % 2 === 0 ? this.mats.stone : this.mats.stoneDark);
      slab.position.set(sx, 0.035, sz);
      slab.scale.set(0.9 + (i % 3) * 0.16, 1, 0.78 + (i % 2) * 0.2);
      slab.rotation.y = i * 0.8;
      slab.receiveShadow = true;
      this.scene.add(slab);
    }

    // Subtle playable-clearing perimeter stone markers
    const rimRing = new THREE.Mesh(
      new THREE.RingGeometry(ARENA_RADIUS - 0.35, ARENA_RADIUS, 64),
      new THREE.MeshBasicMaterial({
        color: 0xd9b372,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    rimRing.rotation.x = -Math.PI / 2;
    rimRing.position.y = 0.03;
    this.scene.add(rimRing);

    // 3. Natural Forest Perimeter using InstancedMesh (>20 repeated trees & cliff rocks outside arena)
    const outerTreeCount = 72;
    const trunkGeo = new THREE.CylinderGeometry(0.28, 0.52, 3.2, 7);
    trunkGeo.translate(0, 1.6, 0);
    const crownGeo = new THREE.ConeGeometry(2.1, 6.2, 7);
    crownGeo.translate(0, 5.2, 0);

    const trunkInst = new THREE.InstancedMesh(trunkGeo, this.mats.bark, outerTreeCount);
    const crownInst = new THREE.InstancedMesh(crownGeo, this.mats.foliageDark, outerTreeCount);
    trunkInst.receiveShadow = true;
    crownInst.castShadow = false;

    for (let i = 0; i < outerTreeCount; i++) {
      const ring = i < 36 ? 0 : 1;
      const idx = i % 36;
      const angle = (idx / 36) * Math.PI * 2 + (ring * 0.09) + Math.sin(i * 4.3) * 0.05;
      const radius = (ring === 0 ? ARENA_RADIUS + 3.2 : ARENA_RADIUS + 11.5) + Math.cos(i * 2.7) * 2.8;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const sc = 0.9 + ((i * 37) % 100) / 240;

      _v1.set(x, 0, z);
      _quat.setFromAxisAngle(_v2.set(0, 1, 0), (i * 1.7) % (Math.PI * 2));
      _scale.set(sc, sc * (0.95 + (i % 3) * 0.12), sc);
      _m4.compose(_v1, _quat, _scale);
      trunkInst.setMatrixAt(i, _m4);
      crownInst.setMatrixAt(i, _m4);

      const shade = 0.85 + ((i * 19) % 10) * 0.035;
      _color.setRGB(0.14 * shade, 0.28 * shade, 0.19 * shade);
      crownInst.setColorAt(i, _color);
    }
    trunkInst.instanceMatrix.needsUpdate = true;
    crownInst.instanceMatrix.needsUpdate = true;
    if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
    trunkInst.computeBoundingSphere();
    crownInst.computeBoundingSphere();
    this.scene.add(trunkInst, crownInst);

    // Outer perimeter cliff boulders
    const cliffCount = 34;
    const cliffGeo = new THREE.DodecahedronGeometry(2.4, 0);
    const cliffInst = new THREE.InstancedMesh(cliffGeo, this.mats.stoneDark, cliffCount);
    for (let i = 0; i < cliffCount; i++) {
      const a = (i / cliffCount) * Math.PI * 2 + 0.14;
      const r = ARENA_RADIUS + 4.8 + (i % 3) * 3.1;
      const scX = 0.9 + (i % 4) * 0.28;
      const scY = 0.75 + (i % 3) * 0.42;
      _v1.set(Math.cos(a) * r, scY * 1.1, Math.sin(a) * r);
      _quat.setFromEuler(new THREE.Euler(i * 0.3, a, i * 0.5));
      _scale.set(scX, scY, scX * 0.92);
      _m4.compose(_v1, _quat, _scale);
      cliffInst.setMatrixAt(i, _m4);
    }
    cliffInst.instanceMatrix.needsUpdate = true;
    cliffInst.computeBoundingSphere();
    this.scene.add(cliffInst);

    // 4. Campfire Hearth at center
    this.campfireRig = buildCampfireRig(this.mats);
    this.campfireRig.root.position.set(CAMPFIRE_POS.x, 0, CAMPFIRE_POS.z);
    this.scene.add(this.campfireRig.root);

    // 5. Tall Watchtower Landmark visible from initial spawn & title pan
    const tower = buildWatchtowerLandmark(this.mats);
    tower.position.set(WATCHTOWER_POS.x, 0, WATCHTOWER_POS.z);
    tower.rotation.y = 0.45;
    this.scene.add(tower);

    // 6. Player Ranger Rig
    this.playerRig = buildPlayerRig(this.mats);
    this.scene.add(this.playerRig.root);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private spawnBurst(
    x: number,
    y: number,
    z: number,
    count: number,
    colorHex: number,
    speed: number,
    size = 0.75,
    gravity = 11
  ): void {
    _color.setHex(colorHex);
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
      const a = Math.random() * Math.PI * 2;
      const spd = speed * (0.45 + Math.random() * 0.85);
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 0.35;
      p.y = y + Math.random() * 0.35;
      p.z = z + (Math.random() - 0.5) * 0.35;
      p.vx = Math.cos(a) * spd;
      p.vy = speed * (0.55 + Math.random() * 0.7);
      p.vz = Math.sin(a) * spd;
      p.age = 0;
      p.life = 0.32 + Math.random() * 0.35;
      p.size = size * (0.65 + Math.random() * 0.65);
      p.gravity = gravity;
      p.r = _color.r;
      p.g = _color.g;
      p.b = _color.b;
    }
  }

  private handleSimEvents(events: SimEvent[]): void {
    for (const ev of events) {
      this.audio.playEvent(ev);
      switch (ev.type) {
        case 'chop':
          this.spawnBurst(ev.x, 1.1, ev.z, 9, 0x9c6e44, 4.2, 0.8);
          this.spawnBurst(ev.x, 2.0, ev.z, 5, 0x3b6e44, 3.4, 0.65);
          break;
        case 'mine':
          this.spawnBurst(ev.x, 0.8, ev.z, 10, 0xb8c2cc, 5.2, 0.72);
          this.spawnBurst(ev.x, 0.8, ev.z, 5, 0xffd27d, 5.8, 0.45);
          break;
        case 'harvest':
          this.spawnBurst(ev.x, 0.7, ev.z, 8, 0xd9384a, 3.6, 0.6);
          this.spawnBurst(ev.x, 0.7, ev.z, 6, 0x45744a, 3.2, 0.65);
          break;
        case 'pickup':
          this.spawnBurst(ev.x, 0.6, ev.z, 5, 0xffe28a, 2.6, 0.45, 3);
          break;
        case 'stoke':
          this.spawnBurst(ev.x, 0.8, ev.z, 20, 0xff9b38, 4.8, 0.85, -3.5);
          break;
        case 'eat':
          this.spawnBurst(ev.x, 1.1, ev.z, 10, 0x6ce384, 3.0, 0.55, -2.0);
          break;
        case 'build':
          this.spawnBurst(ev.x, 0.6, ev.z, 14, 0xd4a46a, 4.4, 0.8);
          break;
        case 'dash':
          this.spawnBurst(ev.x, 0.25, ev.z, 8, 0xc9b99b, 2.8, 0.65, 2.5);
          break;
        case 'enemy_hit':
          this.spawnBurst(ev.x, 0.9, ev.z, 12, 0xffb35c, 5.4, 0.75);
          break;
        case 'enemy_ko':
          this.spawnBurst(ev.x, 0.9, ev.z, 22, 0xff6d24, 6.2, 0.95);
          this.spawnBurst(ev.x, 0.9, ev.z, 10, 0x3b3d4c, 4.6, 0.85);
          break;
        case 'player_hurt':
          this.spawnBurst(ev.x, 1.0, ev.z, 16, 0xe84343, 5.5, 0.8);
          break;
        case 'turret_fire':
          this.spawnBurst(ev.x, 1.8, ev.z, 6, 0xffb84d, 3.4, 0.5, 1);
          break;
      }
    }
  }

  private updateParticles(dt: number): void {
    // Rising ambient campfire embers
    const fuelRatio = this.world.campfireFuel / this.world.maxCampfireFuel;
    if (fuelRatio > 0.04) {
      this.emberSpawnAccum += dt * (4 + fuelRatio * 10);
      while (this.emberSpawnAccum >= 1) {
        this.emberSpawnAccum -= 1;
        const p = this.particles[this.particleCursor];
        this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
        p.active = true;
        p.x = CAMPFIRE_POS.x + (Math.random() - 0.5) * 0.75;
        p.y = 0.75 + Math.random() * 0.4;
        p.z = CAMPFIRE_POS.z + (Math.random() - 0.5) * 0.75;
        p.vx = (Math.random() - 0.5) * 0.9;
        p.vy = 1.8 + Math.random() * 2.1;
        p.vz = (Math.random() - 0.5) * 0.9;
        p.age = 0;
        p.life = 0.9 + Math.random() * 0.7;
        p.size = 0.35 + Math.random() * 0.35;
        p.gravity = -0.6;
        p.r = 1.0;
        p.g = 0.48 + Math.random() * 0.35;
        p.b = 0.12;
      }
    }

    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        _m4.makeScale(0, 0, 0);
        this.particleMesh.setMatrixAt(i, _m4);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.08 && p.gravity > 0) {
        p.y = 0.08;
        p.vy *= -0.25;
        p.vx *= 0.6;
        p.vz *= 0.6;
      }
      const s = p.size * (1 - p.age / p.life);
      _v1.set(p.x, p.y, p.z);
      _quat.identity();
      _scale.set(s, s, s);
      _m4.compose(_v1, _quat, _scale);
      this.particleMesh.setMatrixAt(i, _m4);
      _color.setRGB(p.r, p.g, p.b);
      this.particleMesh.setColorAt(i, _color);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
  }

  private syncWorldMeshes(dt: number): void {
    const t = this.world.totalElapsed + performance.now() * 0.0005;

    // 1. Dynamic Day/Dusk/Night Sky, Fog & Lighting
    const dayFactor = getNightLightFactor(this.world.timeInDay);
    const isDusk = this.world.phase === 'dusk';

    if (isDusk) {
      const duskBlend = 1 - Math.abs(dayFactor - 0.55) * 1.8;
      _color.copy(_skyNight).lerp(_skyDay, dayFactor).lerp(_skyDusk, Math.max(0, duskBlend * 0.72));
    } else {
      _color.copy(_skyNight).lerp(_skyDay, dayFactor);
    }
    (this.scene.background as THREE.Color).copy(_color);
    (this.scene.fog as THREE.FogExp2).color.copy(_color);
    (this.scene.fog as THREE.FogExp2).density = 0.0145 + (1 - dayFactor) * 0.011;

    this.sunLight.color.copy(_sunNight).lerp(isDusk ? _sunDusk : _sunDay, dayFactor);
    this.sunLight.intensity = 0.45 + dayFactor * 1.55;
    this.hemiLight.color.copy(_hemiSkyNight).lerp(_hemiSkyDay, dayFactor);
    this.hemiLight.groundColor.copy(_hemiGndNight).lerp(_hemiGndDay, dayFactor);
    this.hemiLight.intensity = 0.34 + dayFactor * 0.52;

    // 2. Campfire flames & dynamic warmth glow
    const fuelRatio = Math.max(0, this.world.campfireFuel / this.world.maxCampfireFuel);
    const flicker = 0.92 + Math.sin(t * 14) * 0.07 + Math.cos(t * 23) * 0.05;
    const flameScale = fuelRatio > 0.02 ? (0.35 + fuelRatio * 0.92) * flicker : 0.001;
    this.campfireRig.flameGroup.scale.set(
      flameScale * 0.95,
      flameScale * 1.08,
      flameScale * 0.95
    );
    this.campfireRig.flameGroup.rotation.y = Math.sin(t * 5) * 0.2;
    this.campfireRig.light.intensity = fuelRatio > 0.02 ? (6 + fuelRatio * 24) * flicker : 0;
    this.campfireRig.light.distance = 8 + this.world.campfireWarmthRadius * 1.55;
    this.campfireRig.warmthRing.scale.setScalar(this.world.campfireWarmthRadius);
    (this.campfireRig.warmthRing.material as THREE.MeshBasicMaterial).opacity =
      fuelRatio > 0.02 ? 0.14 + (1 - dayFactor) * 0.18 : 0.0;

    // 3. Player Ranger Mesh Sync (walk gait, squash-and-stretch, swing curve, hurt flash)
    const p = this.world.player;
    this.playerRig.root.position.set(p.x, 0, p.z);
    this.playerRig.root.rotation.y = p.facing;

    const invSq = 1 / Math.sqrt(Math.max(0.5, p.squashY));
    this.playerRig.bodyGroup.scale.set(invSq, p.squashY, invSq);

    const speed = Math.hypot(p.vx, p.vz);
    const gaitAmp = Math.min(1, speed / 6.5) * 0.58;
    this.playerRig.leftLeg.rotation.x = Math.sin(p.walkCycle) * gaitAmp;
    this.playerRig.rightLeg.rotation.x = -Math.sin(p.walkCycle) * gaitAmp;
    this.playerRig.bodyGroup.position.y = Math.abs(Math.sin(p.walkCycle)) * gaitAmp * 0.14;

    if (p.swingTimer > 0) {
      const prog = 1 - p.swingTimer / p.swingDuration;
      // Windup pull-back -> fast cleave -> follow-through
      if (prog < 0.32) {
        const k = prog / 0.32;
        this.playerRig.axeArm.rotation.y = -0.9 * k;
        this.playerRig.axeArm.rotation.x = -0.35 * k;
      } else {
        const k = (prog - 0.32) / 0.68;
        this.playerRig.axeArm.rotation.y = -0.9 + 2.45 * Math.sin(k * Math.PI * 0.65);
        this.playerRig.axeArm.rotation.x = -0.35 + 0.55 * k;
      }
      const slashMat = this.playerRig.slashArc.material as THREE.MeshBasicMaterial;
      slashMat.opacity = prog >= 0.28 && prog <= 0.78 ? (1 - (prog - 0.28) / 0.5) * 0.72 : 0;
      this.playerRig.slashArc.rotation.z = -Math.PI / 2 - 0.5 + prog * 1.1;
    } else {
      this.playerRig.axeArm.rotation.y += (0 - this.playerRig.axeArm.rotation.y) * Math.min(1, 14 * dt);
      this.playerRig.axeArm.rotation.x += (0 - this.playerRig.axeArm.rotation.x) * Math.min(1, 14 * dt);
      (this.playerRig.slashArc.material as THREE.MeshBasicMaterial).opacity = 0;
    }

    const hurtEmissive = p.hurtFlash > 0 ? 0.85 : 0;
    for (const m of this.playerRig.materialsToFlash) {
      m.emissive.setHex(hurtEmissive > 0 ? 0xff4040 : 0x000000);
      m.emissiveIntensity = hurtEmissive;
    }

    // 4. Sync Resource Nodes
    for (const res of this.world.resources) {
      let rig = this.resourceRigs.get(res.id);
      if (!rig) {
        rig = buildResourceRig(res.kind, this.mats);
        rig.root.position.set(res.x, 0, res.z);
        rig.root.rotation.y = res.rotation;
        rig.root.scale.setScalar(res.scale);
        this.scene.add(rig.root);
        this.resourceRigs.set(res.id, rig);
      }
      rig.visualGroup.visible = !res.depleted;
      if (rig.stumpGroup) rig.stumpGroup.visible = res.depleted;

      if (!res.depleted) {
        const sway =
          res.kind === 'tree'
            ? Math.sin(t * 1.8 + res.id * 1.3) * 0.025
            : 0;
        const wob = res.wobble > 0 ? Math.sin(res.wobble * Math.PI * 5) * res.wobble * 0.16 : 0;
        rig.visualGroup.rotation.z = sway + wob;
        rig.visualGroup.rotation.x = wob * 0.6;
        const flash = res.hitFlash > 0 ? 0.65 : 0;
        for (const m of rig.flashMaterials) {
          m.emissive.setHex(flash > 0 ? 0xfff0d4 : res.kind === 'berry' && m === rig.flashMaterials[1] ? 0x470b14 : 0x000000);
          m.emissiveIntensity = flash > 0 ? flash : res.kind === 'berry' && m === rig.flashMaterials[1] ? 0.35 : 0;
        }
      }
    }

    // 5. Sync Player-Built Structures
    const activeStructureIds = new Set<number>();
    for (const s of this.world.structures) {
      activeStructureIds.add(s.id);
      let rig = this.structureRigs.get(s.id);
      if (!rig) {
        rig = buildStructureRig(s.kind, this.mats);
        rig.root.position.set(s.x, 0, s.z);
        rig.root.rotation.y = s.rotation;
        this.scene.add(rig.root);
        this.structureRigs.set(s.id, rig);
      }
      if (rig.turretHead) {
        rig.turretHead.rotation.y = s.rotation - rig.root.rotation.y;
        const recoil = s.fireFlash > 0 ? 1.1 : 1.0;
        rig.turretHead.scale.setScalar(recoil);
      }
      const flash = s.hitFlash > 0 ? 0.8 : 0;
      for (const m of rig.flashMaterials) {
        m.emissive.setHex(flash > 0 ? 0xff5a4a : 0x000000);
        m.emissiveIntensity = flash;
      }
    }
    for (const [id, rig] of this.structureRigs) {
      if (!activeStructureIds.has(id)) {
        this.scene.remove(rig.root);
        this.structureRigs.delete(id);
      }
    }

    // 6. Sync Enemies + Attack Telegraphs + KO Topple
    const activeEnemyIds = new Set<number>();
    for (const e of this.world.enemies) {
      activeEnemyIds.add(e.id);
      let rig = this.enemyRigs.get(e.id);
      if (!rig) {
        rig = buildEnemyRig(e.kind, this.mats);
        this.scene.add(rig.root);
        this.enemyRigs.set(e.id, rig);
      }
      rig.root.position.set(e.x, 0, e.z);
      rig.root.rotation.y = e.facing;

      if (e.state === 'ko') {
        const k = Math.min(1, e.koProgress);
        rig.bodyGroup.rotation.x = k * Math.PI * 0.48;
        rig.bodyGroup.scale.setScalar(Math.max(0.05, 1 - k * 0.85));
        (rig.telegraphMesh.material as THREE.MeshBasicMaterial).opacity = 0;
      } else {
        rig.bodyGroup.rotation.x = 0;
        const bob = Math.abs(Math.sin(e.walkCycle)) * 0.12;
        rig.bodyGroup.position.y = bob;

        if (e.state === 'windup') {
          const pWind = 1 - Math.max(0, e.stateTimer / e.windupDuration);
          rig.bodyGroup.scale.set(1 + pWind * 0.16, 1 - pWind * 0.18, 1 + pWind * 0.16);
          (rig.telegraphMesh.material as THREE.MeshBasicMaterial).opacity = 0.28 + pWind * 0.56;
          if (e.kind !== 'brute') {
            rig.telegraphMesh.scale.setScalar(0.85 + pWind * 0.45);
          }
        } else {
          rig.bodyGroup.scale.set(1, 1, 1);
          (rig.telegraphMesh.material as THREE.MeshBasicMaterial).opacity = 0;
        }
      }

      const flashColor =
        e.hitFlash > 0 ? 0xffffff : e.state === 'windup' ? 0xff7a2e : 0x000000;
      const flashInt = e.hitFlash > 0 ? 0.95 : e.state === 'windup' ? 0.45 : 0;
      for (const m of rig.flashMaterials) {
        m.emissive.setHex(flashColor);
        m.emissiveIntensity = flashInt;
      }
    }
    for (const [id, rig] of this.enemyRigs) {
      if (!activeEnemyIds.has(id)) {
        this.scene.remove(rig.root);
        this.enemyRigs.delete(id);
      }
    }

    // 7. Sync Pickups
    const activePickupIds = new Set<number>();
    for (const item of this.world.pickups) {
      activePickupIds.add(item.id);
      let mesh = this.pickupMeshes.get(item.id);
      if (!mesh) {
        const geo =
          item.kind === 'wood'
            ? this.pickupGeoWood
            : item.kind === 'stone'
              ? this.pickupGeoStone
              : this.pickupGeoBerry;
        const mat =
          item.kind === 'wood'
            ? this.mats.timber
            : item.kind === 'stone'
              ? this.mats.stone
              : this.mats.berryRed;
        mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = true;
        this.scene.add(mesh);
        this.pickupMeshes.set(item.id, mesh);
      }
      mesh.position.set(item.x, item.y + Math.sin(t * 4 + item.id) * 0.08, item.z);
      mesh.rotation.y = t * 2.2 + item.id;
    }
    for (const [id, mesh] of this.pickupMeshes) {
      if (!activePickupIds.has(id)) {
        this.scene.remove(mesh);
        this.pickupMeshes.delete(id);
      }
    }

    // 8. Sync Projectiles
    const activeProjIds = new Set<number>();
    for (const proj of this.world.projectiles) {
      activeProjIds.add(proj.id);
      let mesh = this.projectileMeshes.get(proj.id);
      if (!mesh) {
        const mat = new THREE.MeshBasicMaterial({ color: proj.color });
        mesh = new THREE.Mesh(this.projGeo, mat);
        this.scene.add(mesh);
        this.projectileMeshes.set(proj.id, mesh);
      }
      mesh.position.set(proj.x, 1.05, proj.z);
      mesh.scale.setScalar(proj.fromPlayer ? 0.9 : 1.25);
    }
    for (const [id, mesh] of this.projectileMeshes) {
      if (!activeProjIds.has(id)) {
        (mesh.material as THREE.Material).dispose();
        this.scene.remove(mesh);
        this.projectileMeshes.delete(id);
      }
    }
  }

  private updateCamera(dt: number): void {
    if (this.world.mode === 'title') {
      // Live World Camera Tour: frames both full Watchtower silhouette & campfire in right-center, leaving left negative space for title lockup
      this.titleOrbitAngle += dt * 0.12;
      const r = 20.5;
      const desiredX = Math.cos(this.titleOrbitAngle) * r;
      const desiredZ = Math.sin(this.titleOrbitAngle) * r;
      _v1.set(desiredX, 10.8 + Math.sin(this.titleOrbitAngle * 2) * 0.65, desiredZ);
      _v2.set(-2.8, 2.3, -2.2);

      const damp = 1 - Math.exp(-3.5 * dt);
      this.camPos.lerp(_v1, damp);
      this.camTarget.lerp(_v2, damp);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camTarget);
      return;
    }

    // Gameplay damped third-person angled survival camera
    const p = this.world.player;
    _v1.set(p.x, 15.2, p.z + 13.8);
    _v2.set(p.x, 0.75, p.z - 0.6);

    const damp = 1 - Math.exp(-7.5 * dt);
    this.camPos.lerp(_v1, damp);
    this.camTarget.lerp(_v2, damp);

    // Trauma-squared camera shake on heavy hits
    const shake = this.world.trauma * this.world.trauma;
    const shakeX = (Math.random() - 0.5) * 1.15 * shake;
    const shakeY = (Math.random() - 0.5) * 0.85 * shake;
    const shakeZ = (Math.random() - 0.5) * 0.85 * shake;

    this.camera.position.set(
      this.camPos.x + shakeX,
      this.camPos.y + shakeY,
      this.camPos.z + shakeZ
    );
    this.camera.lookAt(this.camTarget);
  }

  private readInputSnapshot(): InputSnapshot {
    let moveX = 0;
    let moveZ = 0;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) moveZ -= 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) moveZ += 1;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) moveX -= 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) moveX += 1;

    const snap: InputSnapshot = {
      moveX,
      moveZ,
      aimX: this.pointerAim ? this.pointerAim.x : null,
      aimZ: this.pointerAim ? this.pointerAim.z : null,
      attackJustPressed: this.attackJustPressed,
      dashJustPressed: this.dashJustPressed,
      actionJustPressed: this.queuedAction,
    };

    // Consume edge-triggered one-shots
    this.attackJustPressed = false;
    this.dashJustPressed = false;
    this.queuedAction = null;
    return snap;
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    gl.flush();
    const poll = () => {
      if (this.destroyed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (now = performance.now()): void => {
    if (this.destroyed) return;
    const rawDt = Math.max(0.001, (now - this.lastTimestamp) / 1000);
    this.lastTimestamp = now;
    const dt = Math.min(rawDt, 0.05);

    const prevMode = this.world.mode;
    const input = this.readInputSnapshot();
    stepSimulation(this.world, dt, input);

    if (this.world.events.length > 0) {
      this.handleSimEvents(this.world.events);
    }

    if (this.world.mode !== prevMode) {
      this.syncBodyState(this.world.mode);
      if (this.world.mode === 'gameover') {
        this.saveBestScore(this.world.bestScore);
      }
      this.callbacks.onHudUpdate(buildHudSnapshot(this.world));
    }

    this.updateParticles(dt);
    this.syncWorldMeshes(dt);
    this.updateCamera(dt);

    this.renderer.render(this.scene, this.camera);

    // Throttle React HUD updates to <= 10Hz so 60fps loop stays decoupled
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.1) {
      this.hudEmitAccum = 0;
      this.callbacks.onHudUpdate(buildHudSnapshot(this.world));
    }

    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick(performance.now()));
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  // --- Public UI Controls ---

  public startGame(): void {
    this.audio.unlock();
    this.clearHeldInputs();
    if (this.world.mode === 'title') {
      this.world.mode = 'playing';
      this.syncBodyState('playing');
      this.camPos.set(this.world.player.x, 15.2, this.world.player.z + 13.8);
      this.camTarget.set(this.world.player.x, 0.75, this.world.player.z - 0.6);
      this.renderer.domElement.focus();
      this.callbacks.onHudUpdate(buildHudSnapshot(this.world));
    } else {
      this.restartGame();
    }
  }

  public restartGame(): void {
    this.audio.unlock();
    this.clearHeldInputs();
    this.clearDynamicMeshes();
    const best = Math.max(this.world.bestScore, this.loadBestScore());
    this.world = createInitialWorld(best, 'playing');
    this.syncBodyState('playing');
    this.camPos.set(this.world.player.x, 15.2, this.world.player.z + 13.8);
    this.camTarget.set(this.world.player.x, 0.75, this.world.player.z - 0.6);
    this.syncWorldMeshes(0);
    this.renderer.domElement.focus();
    this.callbacks.onHudUpdate(buildHudSnapshot(this.world));
  }

  public returnToTitle(): void {
    this.clearHeldInputs();
    this.clearDynamicMeshes();
    const best = Math.max(this.world.bestScore, this.loadBestScore());
    this.world = createInitialWorld(best, 'title');
    this.syncBodyState('title');
    this.syncWorldMeshes(0);
    this.callbacks.onHudUpdate(buildHudSnapshot(this.world));
  }

  public togglePause(): void {
    if (this.world.mode === 'playing') {
      this.clearHeldInputs();
      this.world.mode = 'paused';
      this.syncBodyState('paused');
      this.callbacks.onHudUpdate(buildHudSnapshot(this.world));
    } else if (this.world.mode === 'paused') {
      this.clearHeldInputs();
      this.world.mode = 'playing';
      this.syncBodyState('playing');
      this.renderer.domElement.focus();
      this.callbacks.onHudUpdate(buildHudSnapshot(this.world));
    }
  }

  public triggerCraft(action: CraftActionId): void {
    if (this.world.mode !== 'playing') return;
    this.audio.unlock();
    tryCraftOrUse(this.world, action);
    if (this.world.events.length > 0) {
      this.handleSimEvents(this.world.events);
      this.world.events.length = 0;
    }
    this.callbacks.onHudUpdate(buildHudSnapshot(this.world));
  }

  public toggleMute(): void {
    const muted = this.audio.toggleMute();
    this.callbacks.onMuteChange(muted);
  }

  private clearDynamicMeshes(): void {
    for (const rig of this.resourceRigs.values()) this.scene.remove(rig.root);
    this.resourceRigs.clear();
    for (const rig of this.structureRigs.values()) this.scene.remove(rig.root);
    this.structureRigs.clear();
    for (const rig of this.enemyRigs.values()) this.scene.remove(rig.root);
    this.enemyRigs.clear();
    for (const m of this.pickupMeshes.values()) this.scene.remove(m);
    this.pickupMeshes.clear();
    for (const m of this.projectileMeshes.values()) {
      (m.material as THREE.Material).dispose();
      this.scene.remove(m);
    }
    this.projectileMeshes.clear();
  }

  private clearHeldInputs(): void {
    this.keysHeld.clear();
    this.attackJustPressed = false;
    this.dashJustPressed = false;
    this.queuedAction = null;
  }

  private screenToGround(clientX: number, clientY: number): { x: number; z: number } | null {
    const rect = this.canvasRect;
    if (rect.width <= 0 || rect.height <= 0) return null;
    _rayNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _rayNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(_rayNdc, this.camera);
    const hit = this.raycaster.ray.intersectPlane(_groundPlane, _v3);
    if (!hit) return null;
    return { x: hit.x, z: hit.z };
  }

  // --- Event Listeners ---

  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    if (this.world.mode === 'title') {
      if (code === 'Enter' || code === 'Space') {
        this.startGame();
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (!e.repeat && (this.world.mode === 'playing' || this.world.mode === 'paused')) {
        this.togglePause();
      }
      return;
    }

    if (code === 'KeyM' && !e.repeat) {
      this.toggleMute();
      return;
    }

    if (code === 'KeyR' && !e.repeat && (this.world.mode === 'paused' || this.world.mode === 'gameover')) {
      this.restartGame();
      return;
    }

    if (this.world.mode !== 'playing') return;

    const wasHeld = this.keysHeld.has(code);
    this.keysHeld.add(code);

    if (!wasHeld) {
      if (code === 'Space') this.attackJustPressed = true;
      else if (code === 'ShiftLeft' || code === 'ShiftRight') this.dashJustPressed = true;
      else if (code === 'Digit1' || code === 'KeyF') this.queuedAction = 'stoke';
      else if (code === 'Digit2' || code === 'KeyE') this.queuedAction = 'eat';
      else if (code === 'Digit3') this.queuedAction = 'turret';
      else if (code === 'Digit4') this.queuedAction = 'barricade';
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.world.mode !== 'playing') return;
    this.pointerAim = this.screenToGround(e.clientX, e.clientY);
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (this.world.mode !== 'playing' || e.button !== 0) return;
    this.audio.unlock();
    this.pointerAim = this.screenToGround(e.clientX, e.clientY);
    this.attackJustPressed = true;
  };

  private onWindowBlur = (): void => {
    this.clearHeldInputs();
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearHeldInputs();
    }
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private updateViewportSize = (): void => {
    const rect = this.container.getBoundingClientRect();
    const width = Math.max(320, Math.round(rect.width || window.innerWidth));
    const height = Math.max(240, Math.round(rect.height || window.innerHeight));
    this.canvasRect = { left: rect.left, top: rect.top, width, height };
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.renderer.render(this.scene, this.camera);
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('webglcontextlost', this.onContextLost);

    this.updateViewportSize();
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(this.updateViewportSize);
      this.resizeObserver.observe(this.container);
    }
    window.addEventListener('resize', this.updateViewportSize);
  }

  public dispose(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('resize', this.updateViewportSize);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.resizeObserver?.disconnect();

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointermove', this.onPointerMove);
    canvas.removeEventListener('pointerdown', this.onPointerDown);
    canvas.removeEventListener('webglcontextlost', this.onContextLost);

    this.clearDynamicMeshes();
    this.pickupGeoWood.dispose();
    this.pickupGeoStone.dispose();
    this.pickupGeoBerry.dispose();
    this.projGeo.dispose();
    this.mats.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
