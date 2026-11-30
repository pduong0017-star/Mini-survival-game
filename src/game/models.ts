import * as THREE from 'three';
import type { EnemyKind, ResourceKind, StructureKind } from './types';
import type { ProceduralTextureSet } from './textures';

export interface SharedMaterials {
  bark: THREE.MeshStandardMaterial;
  timber: THREE.MeshStandardMaterial;
  foliageDark: THREE.MeshStandardMaterial;
  foliageMid: THREE.MeshStandardMaterial;
  foliageLight: THREE.MeshStandardMaterial;
  stone: THREE.MeshStandardMaterial;
  stoneDark: THREE.MeshStandardMaterial;
  mossCap: THREE.MeshStandardMaterial;
  berryRed: THREE.MeshStandardMaterial;
  iron: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  emberCore: THREE.MeshStandardMaterial;
  flameOuter: THREE.MeshBasicMaterial;
  flameInner: THREE.MeshBasicMaterial;
  rangerCloak: THREE.MeshStandardMaterial;
  rangerLeather: THREE.MeshStandardMaterial;
  rangerSkin: THREE.MeshStandardMaterial;
  rangerAccent: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export function createSharedMaterials(tex: ProceduralTextureSet): SharedMaterials {
  const bark = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.barkAlbedo,
    bumpMap: tex.barkBump,
    bumpScale: 0.08,
    roughness: 0.88,
    metalness: 0.02,
  });
  const timber = new THREE.MeshStandardMaterial({
    color: 0x9c6e44,
    bumpMap: tex.barkBump,
    bumpScale: 0.04,
    roughness: 0.76,
    metalness: 0.04,
  });
  const foliageDark = new THREE.MeshStandardMaterial({
    color: 0x22432f,
    roughness: 0.82,
    metalness: 0.02,
  });
  const foliageMid = new THREE.MeshStandardMaterial({
    color: 0x2f5a3c,
    roughness: 0.78,
    metalness: 0.02,
  });
  const foliageLight = new THREE.MeshStandardMaterial({
    color: 0x45744a,
    roughness: 0.72,
    metalness: 0.02,
  });
  const stone = new THREE.MeshStandardMaterial({
    color: 0x7b8287,
    bumpMap: tex.stoneBump,
    bumpScale: 0.07,
    roughness: 0.85,
    metalness: 0.06,
  });
  const stoneDark = new THREE.MeshStandardMaterial({
    color: 0x4f565b,
    bumpMap: tex.stoneBump,
    bumpScale: 0.08,
    roughness: 0.9,
    metalness: 0.08,
  });
  const mossCap = new THREE.MeshStandardMaterial({
    color: 0x567a44,
    roughness: 0.92,
    metalness: 0.0,
  });
  const berryRed = new THREE.MeshStandardMaterial({
    color: 0xd9384a,
    emissive: 0x470b14,
    emissiveIntensity: 0.35,
    roughness: 0.22,
    metalness: 0.05,
  });
  const iron = new THREE.MeshStandardMaterial({
    color: 0x3b4046,
    roughness: 0.42,
    metalness: 0.82,
  });
  const steel = new THREE.MeshStandardMaterial({
    color: 0xcbd4dc,
    roughness: 0.22,
    metalness: 0.92,
  });
  const emberCore = new THREE.MeshStandardMaterial({
    color: 0xff6d1f,
    emissive: 0xff5a14,
    emissiveIntensity: 1.9,
    roughness: 0.4,
    metalness: 0.1,
  });
  const flameOuter = new THREE.MeshBasicMaterial({
    color: 0xff7b24,
    transparent: true,
    opacity: 0.86,
  });
  const flameInner = new THREE.MeshBasicMaterial({
    color: 0xffe07a,
    transparent: true,
    opacity: 0.94,
  });
  const rangerCloak = new THREE.MeshStandardMaterial({
    color: 0x2f5e52,
    roughness: 0.84,
    metalness: 0.04,
  });
  const rangerLeather = new THREE.MeshStandardMaterial({
    color: 0x5c3a24,
    roughness: 0.62,
    metalness: 0.08,
  });
  const rangerSkin = new THREE.MeshStandardMaterial({
    color: 0xe3b895,
    roughness: 0.65,
    metalness: 0.02,
  });
  const rangerAccent = new THREE.MeshStandardMaterial({
    color: 0xd98a36,
    roughness: 0.35,
    metalness: 0.45,
  });
  const contactShadow = new THREE.MeshBasicMaterial({
    map: tex.shadowDisc,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });

  const all = [
    bark,
    timber,
    foliageDark,
    foliageMid,
    foliageLight,
    stone,
    stoneDark,
    mossCap,
    berryRed,
    iron,
    steel,
    emberCore,
    flameOuter,
    flameInner,
    rangerCloak,
    rangerLeather,
    rangerSkin,
    rangerAccent,
    contactShadow,
  ];

  return {
    bark,
    timber,
    foliageDark,
    foliageMid,
    foliageLight,
    stone,
    stoneDark,
    mossCap,
    berryRed,
    iron,
    steel,
    emberCore,
    flameOuter,
    flameInner,
    rangerCloak,
    rangerLeather,
    rangerSkin,
    rangerAccent,
    contactShadow,
    dispose: () => {
      for (const m of all) m.dispose();
    },
  };
}

function addContactShadow(group: THREE.Group, mat: THREE.MeshBasicMaterial, radius: number): void {
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(radius, 18), mat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  shadow.renderOrder = 1;
  group.add(shadow);
}

export interface PlayerRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  axeArm: THREE.Group;
  slashArc: THREE.Mesh;
  materialsToFlash: THREE.MeshStandardMaterial[];
}

export function buildPlayerRig(mats: SharedMaterials): PlayerRig {
  const root = new THREE.Group();
  addContactShadow(root, mats.contactShadow, 0.85);

  // Clone ranger materials so hurt flash doesn't affect other meshes
  const cloakMat = mats.rangerCloak.clone();
  const leatherMat = mats.rangerLeather.clone();
  const skinMat = mats.rangerSkin.clone();
  const accentMat = mats.rangerAccent.clone();

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Legs (articulated walk pivots)
  const legGeo = new THREE.CylinderGeometry(0.11, 0.09, 0.52, 8);
  const bootGeo = new THREE.BoxGeometry(0.22, 0.14, 0.32);

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.18, 0.52, 0);
  const lLegMesh = new THREE.Mesh(legGeo, leatherMat);
  lLegMesh.position.y = -0.24;
  lLegMesh.castShadow = true;
  const lBoot = new THREE.Mesh(bootGeo, mats.stoneDark);
  lBoot.position.set(0, -0.45, 0.05);
  leftLeg.add(lLegMesh, lBoot);
  bodyGroup.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.18, 0.52, 0);
  const rLegMesh = new THREE.Mesh(legGeo, leatherMat);
  rLegMesh.position.y = -0.24;
  rLegMesh.castShadow = true;
  const rBoot = new THREE.Mesh(bootGeo, mats.stoneDark);
  rBoot.position.set(0, -0.45, 0.05);
  rightLeg.add(rLegMesh, rBoot);
  bodyGroup.add(rightLeg);

  // Primary silhouette: Tapered Forester Cloak Torso (LatheGeometry)
  const cloakPts = [
    new THREE.Vector2(0.42, 0.0),
    new THREE.Vector2(0.36, 0.35),
    new THREE.Vector2(0.31, 0.72),
    new THREE.Vector2(0.18, 0.86),
  ];
  const cloakMesh = new THREE.Mesh(new THREE.LatheGeometry(cloakPts, 10), cloakMat);
  cloakMesh.position.y = 0.44;
  cloakMesh.castShadow = true;
  bodyGroup.add(cloakMesh);

  // Secondary: Leather belt + brass buckle + backpack
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.37, 0.12, 10), leatherMat);
  belt.position.y = 0.72;
  bodyGroup.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 0.08), accentMat);
  buckle.position.set(0, 0.72, 0.34);
  bodyGroup.add(buckle);

  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.48, 0.26), leatherMat);
  pack.position.set(0, 0.96, -0.32);
  pack.castShadow = true;
  bodyGroup.add(pack);

  const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.48, 8), accentMat);
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(0, 1.24, -0.32);
  bodyGroup.add(bedroll);

  // Head + Scarf + Forester Hat with brim
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.075, 6, 12), accentMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 1.28;
  bodyGroup.add(scarf);

  const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 1), skinMat);
  head.position.y = 1.48;
  head.castShadow = true;
  bodyGroup.add(head);

  const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.45, 0.06, 10), leatherMat);
  hatBrim.position.set(0, 1.66, 0.02);
  hatBrim.rotation.x = -0.08;
  hatBrim.castShadow = true;
  bodyGroup.add(hatBrim);

  const hatCrown = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.36, 9), cloakMat);
  hatCrown.position.set(0, 1.85, -0.01);
  hatCrown.rotation.x = -0.1;
  bodyGroup.add(hatCrown);

  // Off-hand arm holding a warm belt lantern accent
  const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.42, 7), cloakMat);
  leftArm.position.set(-0.38, 1.02, 0.08);
  leftArm.rotation.z = 0.25;
  leftArm.rotation.x = -0.25;
  bodyGroup.add(leftArm);

  // Right arm + beveled Hatchet (ExtrudeGeometry blade)
  const axeArm = new THREE.Group();
  axeArm.position.set(0.38, 1.12, 0.08);
  bodyGroup.add(axeArm);

  const rArmMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.42, 7), cloakMat);
  rArmMesh.position.set(0, -0.14, 0.14);
  rArmMesh.rotation.x = Math.PI * 0.35;
  axeArm.add(rArmMesh);

  const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.92, 8), mats.timber);
  haft.position.set(0.04, -0.1, 0.54);
  haft.rotation.x = Math.PI * 0.48;
  haft.castShadow = true;
  axeArm.add(haft);

  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, -0.1);
  bladeShape.lineTo(0.34, -0.22);
  bladeShape.quadraticCurveTo(0.42, 0, 0.34, 0.22);
  bladeShape.lineTo(0, 0.1);
  bladeShape.closePath();

  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.04,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.014,
    bevelThickness: 0.014,
  });
  bladeGeo.center();
  const bladeMesh = new THREE.Mesh(bladeGeo, mats.steel);
  bladeMesh.position.set(0.04, 0.04, 0.92);
  bladeMesh.rotation.y = Math.PI / 2;
  bladeMesh.castShadow = true;
  axeArm.add(bladeMesh);

  // Subtle melee slash arc mesh (shown during active swing frames)
  const slashGeo = new THREE.RingGeometry(1.15, 2.35, 18, 1, -Math.PI * 0.38, Math.PI * 0.76);
  const slashMat = new THREE.MeshBasicMaterial({
    color: 0xffd384,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const slashArc = new THREE.Mesh(slashGeo, slashMat);
  slashArc.rotation.x = -Math.PI / 2;
  slashArc.rotation.z = -Math.PI / 2;
  slashArc.position.y = 0.85;
  root.add(slashArc);

  return {
    root,
    bodyGroup,
    leftLeg,
    rightLeg,
    axeArm,
    slashArc,
    materialsToFlash: [cloakMat, leatherMat, skinMat, accentMat],
  };
}

export interface CampfireRig {
  root: THREE.Group;
  flameGroup: THREE.Group;
  warmthRing: THREE.Mesh;
  light: THREE.PointLight;
}

export function buildCampfireRig(mats: SharedMaterials): CampfireRig {
  const root = new THREE.Group();

  // Scorched earth base pad
  const ashPad = new THREE.Mesh(
    new THREE.CylinderGeometry(1.65, 1.85, 0.08, 16),
    mats.stoneDark
  );
  ashPad.position.y = 0.04;
  ashPad.receiveShadow = true;
  root.add(ashPad);

  // Ring of 9 faceted hearth stones
  const rockGeo = new THREE.DodecahedronGeometry(0.38, 0);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const stone = new THREE.Mesh(rockGeo, i % 2 === 0 ? mats.stone : mats.stoneDark);
    stone.position.set(Math.cos(a) * 1.28, 0.24, Math.sin(a) * 1.28);
    stone.scale.set(1.0 + (i % 3) * 0.14, 0.72 + (i % 2) * 0.18, 0.95);
    stone.rotation.set(i * 0.4, a, i * 0.3);
    stone.castShadow = true;
    stone.receiveShadow = true;
    root.add(stone);
  }

  // Stacked crossed logs
  const logGeo = new THREE.CylinderGeometry(0.14, 0.17, 1.65, 8);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI + 0.35;
    const log = new THREE.Mesh(logGeo, mats.bark);
    log.position.set(Math.cos(a) * 0.18, 0.32, Math.sin(a) * 0.18);
    log.rotation.z = Math.PI * 0.38;
    log.rotation.y = a;
    log.castShadow = true;
    root.add(log);
  }

  // Glowing coal bed
  const coals = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 1), mats.emberCore);
  coals.scale.set(1.15, 0.42, 1.15);
  coals.position.y = 0.24;
  root.add(coals);

  // Multi-layer flame assembly
  const flameGroup = new THREE.Group();
  flameGroup.position.y = 0.32;
  root.add(flameGroup);

  const outerFlame = new THREE.Mesh(new THREE.ConeGeometry(0.58, 1.55, 7), mats.flameOuter);
  outerFlame.position.y = 0.72;
  flameGroup.add(outerFlame);

  const innerFlame = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.02, 6), mats.flameInner);
  innerFlame.position.y = 0.52;
  flameGroup.add(innerFlame);

  const tongue1 = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.95, 5), mats.flameOuter);
  tongue1.position.set(0.24, 0.5, 0.12);
  tongue1.rotation.z = -0.22;
  flameGroup.add(tongue1);

  const tongue2 = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.85, 5), mats.flameOuter);
  tongue2.position.set(-0.22, 0.45, -0.14);
  tongue2.rotation.z = 0.24;
  flameGroup.add(tongue2);

  // Subtle ground warmth boundary ring
  const warmthRing = new THREE.Mesh(
    new THREE.RingGeometry(0.96, 1.0, 48),
    new THREE.MeshBasicMaterial({
      color: 0xffa642,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  warmthRing.rotation.x = -Math.PI / 2;
  warmthRing.position.y = 0.04;
  root.add(warmthRing);

  const light = new THREE.PointLight(0xff8b38, 18, 22, 1.5);
  light.position.set(0, 1.9, 0);
  root.add(light);

  return { root, flameGroup, warmthRing, light };
}

export function buildWatchtowerLandmark(mats: SharedMaterials): THREE.Group {
  const group = new THREE.Group();
  addContactShadow(group, mats.contactShadow, 2.7);

  // Stone foundation plinth
  const base = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.45, 3.2), mats.stoneDark);
  base.position.y = 0.225;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  // 4 corner timber pillars
  const postGeo = new THREE.CylinderGeometry(0.16, 0.2, 5.2, 8);
  const corners = [
    [-1.15, -1.15],
    [1.15, -1.15],
    [-1.15, 1.15],
    [1.15, 1.15],
  ];
  for (const [cx, cz] of corners) {
    const post = new THREE.Mesh(postGeo, mats.bark);
    post.position.set(cx, 2.8, cz);
    post.castShadow = true;
    group.add(post);
  }

  // Diagonal cross-braces
  const braceGeo = new THREE.BoxGeometry(2.5, 0.14, 0.14);
  for (let i = 0; i < 4; i++) {
    const brace = new THREE.Mesh(braceGeo, mats.timber);
    const angle = (i * Math.PI) / 2;
    brace.position.set(Math.sin(angle) * 1.15, 2.1, Math.cos(angle) * 1.15);
    brace.rotation.y = angle;
    brace.rotation.z = 0.55;
    group.add(brace);
  }

  // Elevated lookout deck + safety rails
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.24, 3.3), mats.timber);
  deck.position.y = 3.9;
  deck.castShadow = true;
  deck.receiveShadow = true;
  group.add(deck);

  const railGeo = new THREE.BoxGeometry(3.2, 0.14, 0.14);
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2;
    const rail = new THREE.Mesh(railGeo, mats.timber);
    rail.position.set(Math.sin(angle) * 1.48, 4.65, Math.cos(angle) * 1.48);
    rail.rotation.y = angle;
    group.add(rail);
  }

  // Sloped pyramidal roof + finial peak
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.75, 1.85, 4), mats.rangerLeather);
  roof.position.y = 6.25;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  group.add(roof);

  // Hanging lantern beacon
  const lanternBody = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.42, 6), mats.emberCore);
  lanternBody.position.set(1.55, 4.95, 1.55);
  group.add(lanternBody);

  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.22, 6), mats.iron);
  lanternCap.position.set(1.55, 5.26, 1.55);
  group.add(lanternCap);

  return group;
}

export interface ResourceMeshRig {
  root: THREE.Group;
  visualGroup: THREE.Group;
  stumpGroup?: THREE.Group;
  flashMaterials: THREE.MeshStandardMaterial[];
}

export function buildResourceRig(kind: ResourceKind, mats: SharedMaterials): ResourceMeshRig {
  const root = new THREE.Group();
  const visualGroup = new THREE.Group();
  root.add(visualGroup);

  if (kind === 'tree') {
    addContactShadow(root, mats.contactShadow, 1.45);
    const trunkMat = mats.bark.clone();
    const fol1 = mats.foliageDark.clone();
    const fol2 = mats.foliageMid.clone();
    const fol3 = mats.foliageLight.clone();

    // Persistent stump visible when depleted
    const stumpGroup = new THREE.Group();
    const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 0.46, 8), mats.bark);
    stump.position.y = 0.23;
    stump.castShadow = true;
    const stumpTop = new THREE.Mesh(new THREE.CircleGeometry(0.31, 8), mats.timber);
    stumpTop.rotation.x = -Math.PI / 2;
    stumpTop.position.y = 0.47;
    stumpGroup.add(stump, stumpTop);
    stumpGroup.visible = false;
    root.add(stumpGroup);

    // Tapered trunk
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.38, 2.2, 8), trunkMat);
    trunk.position.y = 1.1;
    trunk.castShadow = true;
    visualGroup.add(trunk);

    // 3 tiered pine foliage crowns
    const tier1 = new THREE.Mesh(new THREE.ConeGeometry(1.52, 1.95, 8), fol1);
    tier1.position.y = 2.35;
    tier1.castShadow = true;
    visualGroup.add(tier1);

    const tier2 = new THREE.Mesh(new THREE.ConeGeometry(1.18, 1.75, 8), fol2);
    tier2.position.y = 3.45;
    tier2.rotation.y = 0.4;
    tier2.castShadow = true;
    visualGroup.add(tier2);

    const tier3 = new THREE.Mesh(new THREE.ConeGeometry(0.76, 1.45, 7), fol3);
    tier3.position.y = 4.45;
    tier3.rotation.y = 0.8;
    tier3.castShadow = true;
    visualGroup.add(tier3);

    return { root, visualGroup, stumpGroup, flashMaterials: [trunkMat, fol1, fol2, fol3] };
  }

  if (kind === 'rock') {
    addContactShadow(root, mats.contactShadow, 1.35);
    const sMat = mats.stone.clone();
    const dMat = mats.stoneDark.clone();
    const mMat = mats.mossCap.clone();

    const mainRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.92, 0), sMat);
    mainRock.scale.set(1.15, 0.82, 0.98);
    mainRock.position.set(0, 0.56, 0);
    mainRock.castShadow = true;
    mainRock.receiveShadow = true;
    visualGroup.add(mainRock);

    const sideRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.56, 0), dMat);
    sideRock.scale.set(1.0, 0.74, 1.1);
    sideRock.position.set(0.66, 0.34, 0.38);
    sideRock.rotation.set(0.5, 0.8, 0.2);
    sideRock.castShadow = true;
    visualGroup.add(sideRock);

    const spurRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), sMat);
    spurRock.position.set(-0.62, 0.28, -0.32);
    spurRock.rotation.set(0.3, 1.2, 0.5);
    visualGroup.add(spurRock);

    const moss = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5, 0), mMat);
    moss.scale.set(1.2, 0.35, 1.0);
    moss.position.set(-0.08, 1.12, 0.06);
    visualGroup.add(moss);

    return { root, visualGroup, flashMaterials: [sMat, dMat, mMat] };
  }

  // Wild Berry Bush
  addContactShadow(root, mats.contactShadow, 1.05);
  const bushMat = mats.foliageMid.clone();
  const berryMat = mats.berryRed.clone();

  const lobeCoords = [
    [0, 0.52, 0, 0.65],
    [0.44, 0.4, 0.24, 0.45],
    [-0.42, 0.42, 0.2, 0.46],
    [0.08, 0.44, -0.42, 0.44],
  ];
  for (const [lx, ly, lz, lr] of lobeCoords) {
    const lobe = new THREE.Mesh(new THREE.DodecahedronGeometry(lr, 1), bushMat);
    lobe.position.set(lx, ly, lz);
    lobe.castShadow = true;
    visualGroup.add(lobe);
  }

  const berryGeo = new THREE.SphereGeometry(0.145, 8, 8);
  const berryCoords = [
    [0.24, 1.04, 0.28],
    [-0.22, 1.08, 0.22],
    [0.04, 1.14, -0.18],
    [0.52, 0.78, 0.24],
    [-0.5, 0.8, 0.16],
    [0.36, 0.82, -0.34],
    [-0.3, 0.84, -0.38],
    [0.06, 0.86, 0.54],
    [0.54, 0.68, -0.14],
  ];
  for (const [bx, by, bz] of berryCoords) {
    const b = new THREE.Mesh(berryGeo, berryMat);
    b.position.set(bx, by, bz);
    visualGroup.add(b);
  }

  return { root, visualGroup, flashMaterials: [bushMat, berryMat] };
}

export interface StructureRig {
  root: THREE.Group;
  turretHead?: THREE.Group;
  light?: THREE.PointLight;
  flashMaterials: THREE.MeshStandardMaterial[];
}

export function buildStructureRig(kind: StructureKind, mats: SharedMaterials): StructureRig {
  const root = new THREE.Group();
  const woodMat = mats.timber.clone();
  const ironMat = mats.iron.clone();

  if (kind === 'turret') {
    addContactShadow(root, mats.contactShadow, 1.05);

    // Stone collar base
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.78, 0.34, 8), mats.stoneDark);
    base.position.y = 0.17;
    base.castShadow = true;
    root.add(base);

    // Tripod timber legs
    const legGeo = new THREE.CylinderGeometry(0.08, 0.11, 1.55, 7);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const leg = new THREE.Mesh(legGeo, woodMat);
      leg.position.set(Math.cos(a) * 0.34, 0.88, Math.sin(a) * 0.34);
      leg.rotation.z = Math.cos(a) * 0.22;
      leg.rotation.x = -Math.sin(a) * 0.22;
      leg.castShadow = true;
      root.add(leg);
    }

    // Rotating crossbow / brazier head
    const turretHead = new THREE.Group();
    turretHead.position.y = 1.65;
    root.add(turretHead);

    // Lathe iron brazier bowl
    const bowlPts = [
      new THREE.Vector2(0.14, 0),
      new THREE.Vector2(0.42, 0.18),
      new THREE.Vector2(0.48, 0.36),
      new THREE.Vector2(0.38, 0.38),
    ];
    const bowl = new THREE.Mesh(new THREE.LatheGeometry(bowlPts, 10), ironMat);
    bowl.castShadow = true;
    turretHead.add(bowl);

    const coal = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), mats.emberCore);
    coal.position.y = 0.32;
    turretHead.add(coal);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.58, 6), mats.flameOuter);
    flame.position.y = 0.62;
    turretHead.add(flame);

    // Bolt launcher rail + bow arms
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.92), woodMat);
    stock.position.set(0, 0.12, 0.24);
    turretHead.add(stock);

    const bow = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 0.1), mats.steel);
    bow.position.set(0, 0.14, 0.54);
    turretHead.add(bow);

    const light = new THREE.PointLight(0xff9238, 8.5, 11, 1.6);
    light.position.set(0, 2.3, 0);
    root.add(light);

    return { root, turretHead, light, flashMaterials: [woodMat, ironMat] };
  }

  // Spiked Log Barricade
  addContactShadow(root, mats.contactShadow, 1.15);
  const stakeGeo = new THREE.ConeGeometry(0.13, 1.55, 7);
  for (let i = -1; i <= 1; i++) {
    const stake = new THREE.Mesh(stakeGeo, woodMat);
    stake.position.set(i * 0.42, 0.62, 0);
    stake.rotation.x = 0.36;
    stake.castShadow = true;
    root.add(stake);

    const backStake = new THREE.Mesh(stakeGeo, mats.bark);
    backStake.position.set(i * 0.42, 0.52, -0.18);
    backStake.rotation.x = -0.45;
    root.add(backStake);
  }
  const crossBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 1.55, 8), woodMat);
  crossBeam.rotation.z = Math.PI / 2;
  crossBeam.position.set(0, 0.52, -0.02);
  crossBeam.castShadow = true;
  root.add(crossBeam);

  const anchorL = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), mats.stoneDark);
  anchorL.position.set(-0.62, 0.18, 0.15);
  const anchorR = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), mats.stoneDark);
  anchorR.position.set(0.62, 0.18, 0.15);
  root.add(anchorL, anchorR);

  return { root, flashMaterials: [woodMat, ironMat] };
}

export interface EnemyRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  telegraphMesh: THREE.Mesh;
  flashMaterials: THREE.MeshStandardMaterial[];
}

export function buildEnemyRig(kind: EnemyKind, mats: SharedMaterials): EnemyRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  if (kind === 'stalker') {
    // Shadow Stalker: sleek obsidian forest wolf with glowing amber eyes & jagged spine
    addContactShadow(root, mats.contactShadow, 0.85);
    const hideMat = new THREE.MeshStandardMaterial({ color: 0x262834, roughness: 0.78, metalness: 0.12 });
    const maneMat = new THREE.MeshStandardMaterial({ color: 0x3f3c4e, roughness: 0.86, metalness: 0.05 });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0xffb338,
      emissive: 0xff8c1a,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.48, 1.18), hideMat);
    torso.position.y = 0.68;
    torso.castShadow = true;
    bodyGroup.add(torso);

    const shoulders = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 0), maneMat);
    shoulders.position.set(0, 0.82, 0.34);
    bodyGroup.add(shoulders);

    const head = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.56, 6), hideMat);
    head.rotation.x = Math.PI / 2;
    head.position.set(0, 0.86, 0.82);
    head.castShadow = true;
    bodyGroup.add(head);

    const earL = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.24, 5), maneMat);
    earL.position.set(-0.14, 1.08, 0.62);
    const earR = earL.clone();
    earR.position.x = 0.14;
    bodyGroup.add(earL, earR);

    const eyeGeo = new THREE.SphereGeometry(0.055, 6, 6);
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(-0.11, 0.92, 0.86);
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeR.position.set(0.11, 0.92, 0.86);
    bodyGroup.add(eyeL, eyeR);

    const legGeo = new THREE.CylinderGeometry(0.08, 0.055, 0.56, 6);
    const legCoords = [
      [-0.22, 0.28, 0.42],
      [0.22, 0.28, 0.42],
      [-0.22, 0.28, -0.42],
      [0.22, 0.28, -0.42],
    ];
    for (const [lx, ly, lz] of legCoords) {
      const leg = new THREE.Mesh(legGeo, hideMat);
      leg.position.set(lx, ly, lz);
      bodyGroup.add(leg);
    }

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.55, 5), maneMat);
    tail.position.set(0, 0.78, -0.78);
    tail.rotation.x = -Math.PI * 0.35;
    bodyGroup.add(tail);

    const telegraphMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.75, 1.12, 24),
      new THREE.MeshBasicMaterial({
        color: 0xff6b2b,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    telegraphMesh.rotation.x = -Math.PI / 2;
    telegraphMesh.position.y = 0.05;
    root.add(telegraphMesh);

    return { root, bodyGroup, telegraphMesh, flashMaterials: [hideMat, maneMat] };
  }

  if (kind === 'spitter') {
    // Spore Spitter: hunched glowing mushroom crawler with LatheGeometry cap
    addContactShadow(root, mats.contactShadow, 0.9);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x3b4d3f, roughness: 0.74, metalness: 0.06 });
    const capMat = new THREE.MeshStandardMaterial({
      color: 0x52c468,
      emissive: 0x267536,
      emissiveIntensity: 0.95,
      roughness: 0.34,
      metalness: 0.08,
    });
    const sacMat = new THREE.MeshStandardMaterial({
      color: 0xa6ff7a,
      emissive: 0x62d945,
      emissiveIntensity: 1.5,
      roughness: 0.22,
    });

    const abdomen = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 1), bodyMat);
    abdomen.scale.set(1.0, 0.78, 1.15);
    abdomen.position.y = 0.58;
    abdomen.castShadow = true;
    bodyGroup.add(abdomen);

    const capPts = [
      new THREE.Vector2(0.05, 0.52),
      new THREE.Vector2(0.42, 0.44),
      new THREE.Vector2(0.68, 0.16),
      new THREE.Vector2(0.58, 0.0),
    ];
    const cap = new THREE.Mesh(new THREE.LatheGeometry(capPts, 10), capMat);
    cap.position.set(0, 0.82, -0.05);
    cap.castShadow = true;
    bodyGroup.add(cap);

    const sac = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), sacMat);
    sac.position.set(0, 0.66, 0.46);
    bodyGroup.add(sac);

    // 4 splayed crawler legs
    const legGeo = new THREE.CylinderGeometry(0.065, 0.045, 0.6, 6);
    for (let i = 0; i < 4; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const zOff = i < 2 ? 0.25 : -0.25;
      const leg = new THREE.Mesh(legGeo, bodyMat);
      leg.position.set(side * 0.46, 0.3, zOff);
      leg.rotation.z = side * 0.55;
      bodyGroup.add(leg);
    }

    const telegraphMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.6, 1.05, 24),
      new THREE.MeshBasicMaterial({
        color: 0x7ef26d,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    telegraphMesh.rotation.x = -Math.PI / 2;
    telegraphMesh.position.y = 0.05;
    root.add(telegraphMesh);

    return { root, bodyGroup, telegraphMesh, flashMaterials: [bodyMat, capMat] };
  }

  // Bramble Brute: heavy horned stump-golem with curved TubeGeometry horns & straight charge lane telegraph
  addContactShadow(root, mats.contactShadow, 1.35);
  const barkArmor = new THREE.MeshStandardMaterial({ color: 0x453024, roughness: 0.88, metalness: 0.06 });
  const coreGlow = new THREE.MeshStandardMaterial({
    color: 0xff6d24,
    emissive: 0xff4514,
    emissiveIntensity: 1.8,
    roughness: 0.3,
  });
  const hornMat = new THREE.MeshStandardMaterial({ color: 0x8f7960, roughness: 0.52, metalness: 0.14 });

  const trunkBody = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.88, 1.55, 8), barkArmor);
  trunkBody.position.y = 1.05;
  trunkBody.castShadow = true;
  bodyGroup.add(trunkBody);

  const chestFissure = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.68, 0.25), coreGlow);
  chestFissure.position.set(0, 1.15, 0.68);
  bodyGroup.add(chestFissure);

  const headRidge = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 0), barkArmor);
  headRidge.position.set(0, 1.92, 0.16);
  headRidge.castShadow = true;
  bodyGroup.add(headRidge);

  // Curved horns using TubeGeometry
  const curveL = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.32, 1.98, 0.18),
    new THREE.Vector3(-0.78, 2.26, 0.34),
    new THREE.Vector3(-0.92, 2.02, 0.78),
  ]);
  const hornL = new THREE.Mesh(new THREE.TubeGeometry(curveL, 8, 0.1, 6, false), hornMat);
  hornL.castShadow = true;
  bodyGroup.add(hornL);

  const curveR = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.32, 1.98, 0.18),
    new THREE.Vector3(0.78, 2.26, 0.34),
    new THREE.Vector3(0.92, 2.02, 0.78),
  ]);
  const hornR = new THREE.Mesh(new THREE.TubeGeometry(curveR, 8, 0.1, 6, false), hornMat);
  hornR.castShadow = true;
  bodyGroup.add(hornR);

  // Heavy club arms & stubby legs
  const armGeo = new THREE.CylinderGeometry(0.24, 0.32, 1.15, 7);
  const armL = new THREE.Mesh(armGeo, barkArmor);
  armL.position.set(-0.95, 1.12, 0.22);
  armL.rotation.z = 0.2;
  armL.rotation.x = -0.3;
  armL.castShadow = true;
  const armR = armL.clone();
  armR.position.x = 0.95;
  armR.rotation.z = -0.2;
  bodyGroup.add(armL, armR);

  const legGeo = new THREE.CylinderGeometry(0.26, 0.3, 0.56, 7);
  const legL = new THREE.Mesh(legGeo, barkArmor);
  legL.position.set(-0.44, 0.28, 0);
  const legR = legL.clone();
  legR.position.x = 0.44;
  bodyGroup.add(legL, legR);

  // Straight forward charge lane telegraph strip
  const laneGeo = new THREE.PlaneGeometry(1.5, 6.8);
  laneGeo.translate(0, 3.4, 0);
  const telegraphMesh = new THREE.Mesh(
    laneGeo,
    new THREE.MeshBasicMaterial({
      color: 0xff5a24,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  telegraphMesh.rotation.x = Math.PI / 2;
  telegraphMesh.position.y = 0.06;
  root.add(telegraphMesh);

  return { root, bodyGroup, telegraphMesh, flashMaterials: [barkArmor, hornMat] };
}
