import * as THREE from 'three';

export interface ProceduralTextureSet {
  groundAlbedo: THREE.CanvasTexture;
  groundBump: THREE.CanvasTexture;
  clearingAlbedo: THREE.CanvasTexture;
  barkAlbedo: THREE.CanvasTexture;
  barkBump: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  shadowDisc: THREE.CanvasTexture;
  dispose: () => void;
}

function createCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function hash2d(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));

  // 1. Forest Moss & Meadow Ground Albedo + Bump (tiled smoothly without blotchy seams)
  const [gCanvas, gCtx] = createCanvas(512);
  const [gbCanvas, gbCtx] = createCanvas(512);

  gCtx.fillStyle = '#365234';
  gCtx.fillRect(0, 0, 512, 512);
  gbCtx.fillStyle = '#808080';
  gbCtx.fillRect(0, 0, 512, 512);

  // Soft low-contrast organic moss gradients
  for (let i = 0; i < 160; i++) {
    const rx = hash2d(i, 1.3) * 512;
    const ry = hash2d(i, 4.7) * 512;
    const r = 24 + hash2d(i, 9.1) * 52;
    const tone = hash2d(i, 2.2);
    const grad = gCtx.createRadialGradient(rx, ry, 2, rx, ry, r);
    const col =
      tone < 0.35
        ? 'rgba(40, 68, 39,'
        : tone < 0.72
          ? 'rgba(68, 97, 52,'
          : 'rgba(84, 82, 48,';
    grad.addColorStop(0, `${col} 0.24)`);
    grad.addColorStop(1, `${col} 0)`);
    gCtx.fillStyle = grad;
    gCtx.beginPath();
    gCtx.arc(rx, ry, r, 0, Math.PI * 2);
    gCtx.fill();

    const bVal = Math.floor(112 + tone * 40);
    gbCtx.fillStyle = `rgba(${bVal},${bVal},${bVal},0.18)`;
    gbCtx.beginPath();
    gbCtx.arc(rx, ry, r * 0.75, 0, Math.PI * 2);
    gbCtx.fill();
  }

  // Fine grass blades & pine needles
  gCtx.lineWidth = 1.3;
  for (let i = 0; i < 1200; i++) {
    const x = hash2d(i, 11.1) * 512;
    const y = hash2d(i, 15.7) * 512;
    const ang = hash2d(i, 19.3) * Math.PI * 2;
    const len = 3.5 + hash2d(i, 23.5) * 6.5;
    gCtx.strokeStyle =
      i % 4 === 0
        ? 'rgba(112, 142, 76, 0.36)'
        : i % 4 === 1
          ? 'rgba(30, 52, 31, 0.38)'
          : 'rgba(72, 99, 54, 0.34)';
    gCtx.beginPath();
    gCtx.moveTo(x, y);
    gCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    gCtx.stroke();

    gbCtx.strokeStyle = i % 2 === 0 ? 'rgba(205,205,205,0.22)' : 'rgba(65,65,65,0.22)';
    gbCtx.beginPath();
    gbCtx.moveTo(x, y);
    gbCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    gbCtx.stroke();
  }

  const groundAlbedo = new THREE.CanvasTexture(gCanvas);
  groundAlbedo.colorSpace = THREE.SRGBColorSpace;
  groundAlbedo.wrapS = groundAlbedo.wrapT = THREE.RepeatWrapping;
  groundAlbedo.repeat.set(14, 14);
  groundAlbedo.anisotropy = aniso;

  const groundBump = new THREE.CanvasTexture(gbCanvas);
  groundBump.wrapS = groundBump.wrapT = THREE.RepeatWrapping;
  groundBump.repeat.set(14, 14);
  groundBump.anisotropy = aniso;

  // 1b. Organic Feathered Dirt Clearing Texture (transparent outer edge blends smoothly into moss)
  const [cCanvas, cCtx] = createCanvas(512);
  cCtx.clearRect(0, 0, 512, 512);
  const cGrad = cCtx.createRadialGradient(256, 256, 36, 256, 256, 244);
  cGrad.addColorStop(0, 'rgba(104, 82, 58, 0.96)');
  cGrad.addColorStop(0.55, 'rgba(122, 98, 69, 0.90)');
  cGrad.addColorStop(0.78, 'rgba(108, 92, 64, 0.52)');
  cGrad.addColorStop(1, 'rgba(84, 82, 54, 0.0)');
  cCtx.fillStyle = cGrad;
  cCtx.beginPath();
  cCtx.arc(256, 256, 246, 0, Math.PI * 2);
  cCtx.fill();

  // Subtle organic edge lobes & scattered trodden earth pebbles
  for (let i = 0; i < 420; i++) {
    const a = hash2d(i, 61.1) * Math.PI * 2;
    const dist = Math.sqrt(hash2d(i, 63.7)) * 226;
    const px = 256 + Math.cos(a) * dist;
    const py = 256 + Math.sin(a) * dist;
    const rad = 2 + hash2d(i, 67.3) * 9;
    const alpha = Math.max(0.05, (1 - dist / 245) * 0.42);
    cCtx.fillStyle =
      i % 3 === 0
        ? `rgba(74, 58, 42, ${alpha})`
        : i % 3 === 1
          ? `rgba(148, 124, 90, ${alpha})`
          : `rgba(116, 118, 108, ${alpha * 0.9})`;
    cCtx.beginPath();
    cCtx.arc(px, py, rad, 0, Math.PI * 2);
    cCtx.fill();
  }
  const clearingAlbedo = new THREE.CanvasTexture(cCanvas);
  clearingAlbedo.colorSpace = THREE.SRGBColorSpace;
  clearingAlbedo.anisotropy = aniso;

  // 2. Bark Wood Albedo + Bump
  const [bCanvas, bCtx] = createCanvas(256);
  const [bbCanvas, bbCtx] = createCanvas(256);
  bCtx.fillStyle = '#5c402c';
  bCtx.fillRect(0, 0, 256, 256);
  bbCtx.fillStyle = '#787878';
  bbCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 120; i++) {
    const x = hash2d(i, 31.1) * 256;
    const w = 2 + hash2d(i, 33.7) * 6;
    bCtx.fillStyle = i % 2 === 0 ? 'rgba(42, 26, 16, 0.48)' : 'rgba(116, 84, 56, 0.35)';
    bCtx.fillRect(x, 0, w, 256);

    bbCtx.fillStyle = i % 2 === 0 ? 'rgba(30,30,30,0.55)' : 'rgba(210,210,210,0.45)';
    bbCtx.fillRect(x, 0, w, 256);
  }
  const barkAlbedo = new THREE.CanvasTexture(bCanvas);
  barkAlbedo.colorSpace = THREE.SRGBColorSpace;
  barkAlbedo.wrapS = barkAlbedo.wrapT = THREE.RepeatWrapping;
  barkAlbedo.anisotropy = aniso;

  const barkBump = new THREE.CanvasTexture(bbCanvas);
  barkBump.wrapS = barkBump.wrapT = THREE.RepeatWrapping;
  barkBump.anisotropy = aniso;

  // 3. Stone Micro-Relief Bump
  const [sCanvas, sCtx] = createCanvas(256);
  sCtx.fillStyle = '#808080';
  sCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 360; i++) {
    const x = hash2d(i, 41.2) * 256;
    const y = hash2d(i, 45.8) * 256;
    const r = 3 + hash2d(i, 49.1) * 14;
    const shade = Math.floor(40 + hash2d(i, 53.7) * 180);
    sCtx.fillStyle = `rgba(${shade},${shade},${shade},0.38)`;
    sCtx.beginPath();
    sCtx.arc(x, y, r, 0, Math.PI * 2);
    sCtx.fill();
  }
  const stoneBump = new THREE.CanvasTexture(sCanvas);
  stoneBump.wrapS = stoneBump.wrapT = THREE.RepeatWrapping;
  stoneBump.anisotropy = aniso;

  // 4. Soft Radial Contact Shadow Disc
  const [shCanvas, shCtx] = createCanvas(128);
  const grad = shCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(8, 12, 10, 0.85)');
  grad.addColorStop(0.55, 'rgba(8, 12, 10, 0.42)');
  grad.addColorStop(1, 'rgba(8, 12, 10, 0.0)');
  shCtx.fillStyle = grad;
  shCtx.fillRect(0, 0, 128, 128);
  const shadowDisc = new THREE.CanvasTexture(shCanvas);
  shadowDisc.colorSpace = THREE.SRGBColorSpace;

  return {
    groundAlbedo,
    groundBump,
    clearingAlbedo,
    barkAlbedo,
    barkBump,
    stoneBump,
    shadowDisc,
    dispose: () => {
      groundAlbedo.dispose();
      groundBump.dispose();
      clearingAlbedo.dispose();
      barkAlbedo.dispose();
      barkBump.dispose();
      stoneBump.dispose();
      shadowDisc.dispose();
    },
  };
}
