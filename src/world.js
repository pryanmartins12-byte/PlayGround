import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

export const CITY = {
  blocks: [-144, -72, 0, 72, 144],
  roads: [-180, -108, -36, 36, 108, 180],
  blockHalf: 28,
  roadHalf: 8,
  edge: 194,
  pierX: 36,
  pierHalf: 14,
  pierEnd: 232,
};

const DEG = Math.PI / 180;

function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(0x4c43344);
const pick = (a) => a[Math.floor(rand() * a.length)];
const rrange = (a, b) => a + rand() * (b - a);

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function canvasTexture(canvas, repeatX = 1, repeatY = 1, srgb = true) {
  const t = new THREE.CanvasTexture(canvas);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.anisotropy = 8;
  return t;
}

function noise(ctx, w, h, amount, alpha = 0.12, size = 1) {
  for (let i = 0; i < amount; i++) {
    const v = Math.floor(rand() * 255);
    ctx.fillStyle = `rgba(${v},${v},${v},${rand() * alpha})`;
    ctx.fillRect(rand() * w, rand() * h, 1 + rand() * size, 1 + rand() * size);
  }
}

function line(ctx, x1, y1, x2, y2, color, width = 1) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawClouds() {
  const c = makeCanvas(1024, 1024);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 1024, 1024);
  for (let i = 0; i < 130; i++) {
    const x = rand() * 1024;
    const y = rand() * 1024;
    const r = rrange(24, 130);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const a = rrange(0.025, 0.14);
    g.addColorStop(0, `rgba(228,216,206,${a})`);
    g.addColorStop(0.5, `rgba(168,168,176,${a * 0.7})`);
    g.addColorStop(1, 'rgba(120,128,140,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return c;
}

function drawAsphalt(horizontal = false) {
  const w = horizontal ? 1024 : 512;
  const h = horizontal ? 512 : 1024;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#38393a';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 5000; i++) {
    const v = 38 + Math.floor(rand() * 30);
    ctx.fillStyle = `rgba(${v},${v},${v + 1},${rrange(0.15, 0.6)})`;
    ctx.fillRect(rand() * w, rand() * h, rrange(1, 4), rrange(1, 4));
  }
  for (let i = 0; i < 24; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const rw = rrange(20, 100);
    const rh = rrange(20, 120);
    ctx.fillStyle = `rgba(8,9,10,${rrange(0.03, 0.12)})`;
    ctx.beginPath();
    ctx.ellipse(x, y, rw, rh, rand() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Tire polished tracks
  const track = horizontal ? [h * 0.32, h * 0.68] : [w * 0.32, w * 0.68];
  ctx.fillStyle = 'rgba(10,11,12,.14)';
  for (const t of track) {
    if (horizontal) ctx.fillRect(0, t - 20, w, 40);
    else ctx.fillRect(t - 20, 0, 40, h);
  }
  const edge = 20;
  const mid = horizontal ? h / 2 : w / 2;
  ctx.fillStyle = 'rgba(218,215,201,.6)';
  if (horizontal) {
    ctx.fillRect(0, edge, w, 4);
    ctx.fillRect(0, h - edge - 4, w, 4);
  } else {
    ctx.fillRect(edge, 0, 4, h);
    ctx.fillRect(w - edge - 4, 0, 4, h);
  }
  // Double yellow centreline
  ctx.fillStyle = 'rgba(220,176,76,.72)';
  if (horizontal) {
    ctx.fillRect(0, mid - 6, w, 3);
    ctx.fillRect(0, mid + 3, w, 3);
  } else {
    ctx.fillRect(mid - 6, 0, 3, h);
    ctx.fillRect(mid + 3, 0, 3, h);
  }
  noise(ctx, w, h, 900, 0.09, 2);
  return c;
}

function drawSidewalk() {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#858078';
  ctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 64) {
    for (let x = 0; x < 512; x += 64) {
      const v = 118 + Math.floor(rand() * 26);
      ctx.fillStyle = `rgb(${v},${v - 2},${v - 7})`;
      ctx.fillRect(x + 2, y + 2, 60, 60);
      ctx.fillStyle = 'rgba(30,30,28,.28)';
      ctx.fillRect(x, y, 64, 2);
      ctx.fillRect(x, y, 2, 64);
    }
  }
  for (let i = 0; i < 500; i++) {
    ctx.fillStyle = `rgba(35,32,28,${rrange(0.05, 0.22)})`;
    ctx.fillRect(rand() * 512, rand() * 512, rrange(1, 7), rrange(1, 7));
  }
  noise(ctx, 512, 512, 3000, 0.14, 2);
  return c;
}

function drawBoardwalk() {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#4b3c2f';
  ctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 32) {
    ctx.fillStyle = `rgb(${68 + rand() * 22},${53 + rand() * 18},${39 + rand() * 12})`;
    ctx.fillRect(0, y + 2, 512, 28);
    ctx.fillStyle = 'rgba(16,12,9,.45)';
    ctx.fillRect(0, y, 512, 2);
  }
  for (let i = 0; i < 120; i++) line(ctx, rand() * 512, 0, rand() * 512, 512, 'rgba(30,22,16,.18)', 1);
  noise(ctx, 512, 512, 2200, 0.16, 2);
  return c;
}

function drawRoof() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#3d3e3e';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1200; i++) {
    const v = 40 + rand() * 30;
    ctx.fillStyle = `rgba(${v},${v},${v},${rrange(0.2, 0.6)})`;
    ctx.fillRect(rand() * 256, rand() * 256, rrange(1, 5), rrange(1, 4));
  }
  ctx.strokeStyle = 'rgba(22,22,22,.4)';
  for (let i = 0; i < 20; i++) line(ctx, rand() * 256, rand() * 256, rand() * 256, rand() * 256, 'rgba(30,30,30,.2)', 1);
  return c;
}

function facadePalette() {
  return pick([
    ['#806552', '#5a4638', '#31261f', '#b8946c'],
    ['#907a63', '#665241', '#332b24', '#d0ae82'],
    ['#6b645b', '#4b4640', '#2a2723', '#a6967f'],
    ['#887366', '#614f44', '#312822', '#c49c7c'],
    ['#5f6567', '#42484b', '#23272a', '#9ba3a5'],
    ['#85796a', '#61584c', '#2b2822', '#c1b49c'],
    ['#72504b', '#523a36', '#271d1b', '#b88777'],
    ['#4e5a5d', '#354044', '#1d2426', '#839194'],
  ]);
}

function createFacade(building) {
  const W = 512;
  const H = 512;
  const c = makeCanvas(W, H);
  const e = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  const ex = e.getContext('2d');
  const pal = facadePalette();
  const floors = Math.max(2, Math.round(building.height / 3.05));
  const cols = Math.max(3, Math.min(14, Math.round(building.width / 2.45)));
  const groundH = Math.min(H * 0.28, Math.max(30, (4.1 / building.height) * H));
  const floorH = (H - groundH) / floors;
  const colW = W / cols;
  const style = building.style;

  ex.fillStyle = '#000';
  ex.fillRect(0, 0, W, H);

  const grad = ctx.createLinearGradient(0, 0, W, 0);
  grad.addColorStop(0, pal[1]);
  grad.addColorStop(0.48, pal[0]);
  grad.addColorStop(1, pal[1]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  if (style === 'brick') {
    for (let y = 0; y < H; y += 6) {
      line(ctx, 0, y, W, y, 'rgba(32,22,18,.18)', 1);
      const off = (y / 6) % 2 === 0 ? 0 : 10;
      for (let x = off; x < W; x += 20) line(ctx, x, y, x, y + 6, 'rgba(32,22,18,.12)', 1);
    }
  } else if (style === 'stone') {
    for (let y = 0; y < H; y += 24) {
      line(ctx, 0, y, W, y, 'rgba(26,24,21,.15)', 1);
      const off = (y / 24) % 2 === 0 ? 0 : 44;
      for (let x = off; x < W; x += 88) line(ctx, x, y, x, y + 24, 'rgba(26,24,21,.09)', 1);
    }
  } else {
    for (let y = 0; y < H; y += 18) line(ctx, 0, y, W, y, 'rgba(25,27,28,.13)', 1);
    for (let x = 0; x < W; x += 42) line(ctx, x, 0, x, H, 'rgba(25,27,28,.08)', 1);
  }

  // Ground floor storefront
  ctx.fillStyle = '#1d1e1e';
  ctx.fillRect(0, H - groundH, W, groundH);
  const storeY = H - groundH + 8;
  ctx.fillStyle = 'rgba(38,49,52,.92)';
  ctx.fillRect(8, storeY + groundH * 0.24, W - 16, groundH * 0.62);
  for (let i = 0; i < cols + 2; i++) {
    const sw = (W - 16) / (cols + 2);
    ctx.fillStyle = i % 2 ? 'rgba(103,127,131,.22)' : 'rgba(48,65,69,.5)';
    ctx.fillRect(8 + i * sw + 2, storeY + groundH * 0.26, sw - 4, groundH * 0.57);
    if (rand() < 0.25) {
      ctx.fillStyle = 'rgba(235,204,146,.55)';
      ctx.fillRect(8 + i * sw + 4, storeY + groundH * 0.28, sw - 8, groundH * 0.2);
      ex.fillStyle = 'rgba(240,196,120,.65)';
      ex.fillRect(8 + i * sw + 4, storeY + groundH * 0.28, sw - 8, groundH * 0.2);
    }
  }
  ctx.fillStyle = 'rgba(210,186,138,.4)';
  ctx.fillRect(0, H - groundH, W, 4);
  ctx.fillStyle = 'rgba(10,10,10,.55)';
  ctx.fillRect(0, H - groundH + groundH * 0.22, W, 3);

  // Windows
  for (let f = 0; f < floors; f++) {
    const rowTop = groundH + f * floorH;
    for (let col = 0; col < cols; col++) {
      const ww = colW * 0.52;
      const wh = floorH * 0.5;
      const x = col * colW + (colW - ww) / 2;
      const y = rowTop + floorH * 0.25;
      const lit = rand() < (building.height > 24 ? 0.19 : 0.13);
      // recess
      ctx.fillStyle = 'rgba(16,15,14,.62)';
      ctx.fillRect(x - 2, y - 2, ww + 4, wh + 4);
      if (lit) {
        const g = ctx.createLinearGradient(x, y, x, y + wh);
        g.addColorStop(0, 'rgba(255,224,167,.95)');
        g.addColorStop(0.65, 'rgba(214,168,103,.82)');
        g.addColorStop(1, 'rgba(119,87,50,.75)');
        ctx.fillStyle = g;
        ctx.fillRect(x, y, ww, wh);
        ex.fillStyle = `rgba(${235 + rand() * 20},${183 + rand() * 25},${118 + rand() * 25},1)`;
        ex.fillRect(x, y, ww, wh);
      } else {
        const g = ctx.createLinearGradient(x, y, x + ww, y + wh);
        g.addColorStop(0, 'rgba(76,93,101,.55)');
        g.addColorStop(0.45, 'rgba(28,35,39,.9)');
        g.addColorStop(1, 'rgba(12,15,17,.95)');
        ctx.fillStyle = g;
        ctx.fillRect(x, y, ww, wh);
        if (rand() < 0.3) {
          ctx.fillStyle = 'rgba(180,190,190,.12)';
          ctx.fillRect(x + 1, y + 1, ww * 0.35, wh * 0.7);
        }
      }
      ctx.strokeStyle = 'rgba(12,11,10,.9)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x - 2, y - 2, ww + 4, wh + 4);
      ctx.fillStyle = 'rgba(214,202,177,.35)';
      ctx.fillRect(x - 3, y + wh + 2, ww + 6, 2);
      // sash
      ctx.fillStyle = 'rgba(17,18,18,.72)';
      ctx.fillRect(x + ww / 2 - 1, y, 2, wh);
      // occasional AC unit / blind
      if (rand() < 0.09) {
        ctx.fillStyle = 'rgba(62,63,59,.9)';
        ctx.fillRect(x + ww * 0.25, y + wh + 1, ww * 0.5, 5);
      }
      if (rand() < 0.12) {
        ctx.fillStyle = 'rgba(218,210,188,.18)';
        ctx.fillRect(x + 2, y + 2, ww - 4, wh * 0.42);
      }
    }
    if (style === 'brick' && f > 0) {
      ctx.strokeStyle = 'rgba(14,14,14,.5)';
      ctx.lineWidth = 2;
      ctx.strokeRect(2, rowTop + floorH - 7, W - 4, 3);
      for (let x = 6; x < W; x += 14) line(ctx, x, rowTop + floorH - 7, x, rowTop + floorH - 2, 'rgba(12,12,12,.45)', 1);
    }
    if (f % 4 === 3) {
      ctx.fillStyle = 'rgba(198,187,163,.2)';
      ctx.fillRect(0, rowTop + floorH - 2, W, 3);
    }
  }

  // Cornice / pilasters
  ctx.fillStyle = 'rgba(20,19,17,.32)';
  ctx.fillRect(0, 0, W, 5);
  ctx.fillStyle = 'rgba(222,211,185,.15)';
  ctx.fillRect(0, 6, W, 2);
  for (const x of [0, W - 8]) {
    ctx.fillStyle = 'rgba(18,17,15,.35)';
    ctx.fillRect(x, 0, 8, H);
  }

  // grime and weathering
  for (let i = 0; i < 80; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const h = rrange(8, 100);
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, `rgba(22,20,16,${rrange(0.03, 0.14)})`);
    g.addColorStop(1, 'rgba(22,20,16,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, rrange(1, 5), h);
  }
  const bottomGrad = ctx.createLinearGradient(0, H - 60, 0, H);
  bottomGrad.addColorStop(0, 'rgba(17,14,10,0)');
  bottomGrad.addColorStop(1, 'rgba(17,14,10,.45)');
  ctx.fillStyle = bottomGrad;
  ctx.fillRect(0, H - 60, W, 60);
  noise(ctx, W, H, 3200, 0.1, 2);

  const map = canvasTexture(c);
  map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
  const emap = canvasTexture(e);
  emap.wrapS = emap.wrapT = THREE.ClampToEdgeWrapping;
  return { map, emap };
}

function shopTexture(name, color) {
  const c = makeCanvas(512, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1d1e1e';
  ctx.fillRect(0, 0, 512, 256);
  const g = ctx.createLinearGradient(0, 40, 0, 240);
  g.addColorStop(0, 'rgba(107,126,130,.45)');
  g.addColorStop(0.4, 'rgba(35,47,50,.8)');
  g.addColorStop(1, 'rgba(11,13,14,.94)');
  ctx.fillStyle = g;
  ctx.fillRect(12, 58, 488, 186);
  for (let x = 20; x < 500; x += 96) {
    ctx.fillStyle = 'rgba(170,186,184,.12)';
    ctx.fillRect(x, 66, 84, 168);
    ctx.fillStyle = 'rgba(225,232,225,.2)';
    ctx.fillRect(x + 7, 74, 9, 120);
  }
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 512, 52);
  ctx.fillStyle = 'rgba(0,0,0,.32)';
  ctx.fillRect(0, 44, 512, 8);
  ctx.fillStyle = '#f1e9d3';
  ctx.font = '800 27px Arial Narrow, Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, 256, 28);
  ctx.fillStyle = 'rgba(255,240,205,.8)';
  ctx.font = '700 13px Arial';
  ctx.fillText('OPEN  ·  DELI  ·  GROCERY  ·  COLD BEER', 256, 47);
  for (let i = 0; i < 80; i++) {
    ctx.fillStyle = `rgba(0,0,0,${rrange(0.03, 0.14)})`;
    ctx.fillRect(rand() * 512, rand() * 256, rrange(2, 16), rrange(1, 4));
  }
  return c;
}

function signTexture(text, sub, bg, fg) {
  const c = makeCanvas(512, 160);
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = 'rgba(255,255,255,.18)';
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, 500, 148);
  ctx.fillStyle = fg;
  ctx.font = '900 62px Arial Narrow, Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 72);
  if (sub) {
    ctx.font = '700 17px Arial';
    ctx.letterSpacing = '4px';
    ctx.fillText(sub, 256, 126);
  }
  return c;
}

function verticalSignTexture(text, bg, fg) {
  const c = makeCanvas(128, 512);
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 128, 512);
  ctx.strokeStyle = 'rgba(255,235,190,.5)';
  ctx.lineWidth = 3;
  ctx.strokeRect(5, 5, 118, 502);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.font = '900 46px Arial Narrow, Arial';
  [...text].forEach((ch, i) => ctx.fillText(ch, 64, 56 + i * 56));
  return c;
}

function graffitiTexture() {
  const c = makeCanvas(512, 256);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 256);
  const colors = ['#d05b42', '#d4b55e', '#6fa2a0', '#d4d0c0', '#8e5f9d'];
  for (let i = 0; i < 9; i++) {
    ctx.strokeStyle = pick(colors);
    ctx.lineWidth = rrange(4, 12);
    ctx.beginPath();
    ctx.moveTo(rand() * 480, rand() * 230);
    for (let j = 0; j < 4; j++) {
      ctx.lineTo(rand() * 480, rand() * 230);
    }
    ctx.stroke();
  }
  ctx.fillStyle = '#ded8c7';
  ctx.font = 'italic 900 44px Arial';
  ctx.textAlign = 'center';
  ctx.fillText(pick(['HOVE', 'BROKER', 'LC', 'NIKO', '187']), 256, 148);
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = `rgba(0,0,0,${rand()})`;
    ctx.fillRect(rand() * 512, rand() * 256, rrange(1, 9), rrange(1, 9));
  }
  return c;
}

function makeWaterNormal() {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 800; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = rrange(4, 28);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(210,210,210,${rrange(0.04, 0.12)})`);
    g.addColorStop(1, 'rgba(128,128,128,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return c;
}

function districtFor(x, z) {
  if (z > 108) return { name: 'HOVE BEACH', borough: 'BROKER' };
  if (z > 36) return { name: 'SOUTH BROKER', borough: 'BROKER' };
  if (z > -36) return { name: 'ALGONQUIN', borough: 'ALGONQUIN' };
  if (z > -108) return { name: 'NORTHWOOD', borough: 'ALGONQUIN' };
  return { name: 'BOHAN', borough: 'BOHAN' };
}

export function createCity(scene, renderer, lowPower = false) {
  const city = {
    lowPower,
    colliders: [],
    lampLights: [],
    paths: [],
    pedPaths: [],
    carSpawns: [],
    parkedCars: [],
    mapCanvas: null,
    update: null,
    isPark: new Set(),
    getGroundHeight: null,
    resolveCollision: null,
    isWater: null,
    landmarks: {},
    bounds: CITY.edge,
    districts: [],
  };

  const env = makeEnvironment(renderer);
  scene.environment = env;
  scene.fog = new THREE.FogExp2(0x8b8174, 0.0021);

  const sky = new Sky();
  sky.scale.setScalar(6000);
  scene.add(sky);
  const skyU = sky.material.uniforms;
  skyU.turbidity.value = 6.4;
  skyU.rayleigh.value = 1.75;
  skyU.mieCoefficient.value = 0.006;
  skyU.mieDirectionalG.value = 0.82;
  const sunDir = new THREE.Vector3();
  const elevation = 17.5;
  const azimuth = 238;
  sunDir.setFromSphericalCoords(1, (90 - elevation) * DEG, azimuth * DEG);
  skyU.sunPosition.value.copy(sunDir);

  const hemi = new THREE.HemisphereLight(0xa9c0d8, 0x6a5543, 2.9);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffb06a, 3.55);
  sun.position.copy(sunDir).multiplyScalar(210);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 440;
  sun.shadow.camera.left = -105;
  sun.shadow.camera.right = 105;
  sun.shadow.camera.top = 105;
  sun.shadow.camera.bottom = -105;
  sun.shadow.bias = -0.00045;
  sun.shadow.normalBias = 0.04;
  scene.add(sun);
  scene.add(sun.target);
  city.sun = sun;
  const fill = new THREE.DirectionalLight(0x8aa3ba, 1.0);
  fill.position.set(-80, 45, -110);
  scene.add(fill);
  scene.add(new THREE.AmbientLight(0x627084, 0.55));

  const cloudTex = canvasTexture(drawClouds(), 2, 2);
  const cloudMat = new THREE.MeshBasicMaterial({
    map: cloudTex,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    side: THREE.DoubleSide,
    color: 0xd7c3ae,
    fog: false,
  });
  const clouds = new THREE.Mesh(new THREE.PlaneGeometry(2200, 2200), cloudMat);
  clouds.rotation.x = -Math.PI / 2;
  clouds.position.y = 205;
  scene.add(clouds);

  // Distant silhouette skyline
  const skylineMat = new THREE.MeshStandardMaterial({ color: 0x4f555c, roughness: 0.9, metalness: 0.1 });
  const skylineWin = windowStripTexture();
  const skylineWinMat = new THREE.MeshBasicMaterial({ map: skylineWin, color: 0x8b8e8c, transparent: true, opacity: 0.7 });
  const skylineCount = lowPower ? 16 : 42;
  for (let i = 0; i < skylineCount; i++) {
    const ang = rand() * Math.PI * 2;
    const radius = rrange(245, 430);
    const x = Math.cos(ang) * radius;
    const z = Math.sin(ang) * radius;
    const w = rrange(18, 42);
    const h = rrange(25, 110) * (z < -80 ? 1.2 : 0.8);
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, rrange(18, 40)), skylineMat);
    b.position.set(x, h / 2 - 1, z);
    b.rotation.y = rand() * 0.4;
    scene.add(b);
    if (!lowPower && rand() < 0.5) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.82, h * 0.85), skylineWinMat);
      win.position.set(x, h / 2, z + 0.3);
      win.lookAt(0, h / 2, 0);
      scene.add(win);
    }
  }

  // Water and land
  const waterNormal = canvasTexture(makeWaterNormal(), 26, 26, false);
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x1b3034,
    roughness: 0.12,
    metalness: 0.55,
    bumpMap: waterNormal,
    bumpScale: 0.08,
    envMapIntensity: 1.4,
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800, 1, 1), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.y = -0.62;
  water.receiveShadow = true;
  scene.add(water);

  const groundMat = new THREE.MeshStandardMaterial({ color: 0x3b3b38, roughness: 0.95 });
  const cityGround = new THREE.Mesh(new THREE.BoxGeometry(396, 0.3, 396), groundMat);
  cityGround.position.y = -0.13;
  cityGround.receiveShadow = true;
  scene.add(cityGround);

  const asphaltV = canvasTexture(drawAsphalt(false), 1, 27);
  const asphaltH = canvasTexture(drawAsphalt(true), 27, 1);
  const roadMatV = new THREE.MeshStandardMaterial({
    map: asphaltV,
    roughness: 0.28,
    metalness: 0.16,
    envMapIntensity: 0.72,
    color: 0xd4d2cb,
  });
  const roadMatH = new THREE.MeshStandardMaterial({
    map: asphaltH,
    roughness: 0.28,
    metalness: 0.16,
    envMapIntensity: 0.72,
    color: 0xd4d2cb,
  });

  for (const x of CITY.roads) {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(16, 388), roadMatV);
    r.rotation.x = -Math.PI / 2;
    r.position.set(x, 0.01, 0);
    r.receiveShadow = true;
    scene.add(r);
  }
  for (const z of CITY.roads) {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(388, 16), roadMatH);
    r.rotation.x = -Math.PI / 2;
    r.position.set(0, 0.015, z);
    r.receiveShadow = true;
    scene.add(r);
  }

  const plainCanvas = makeCanvas(512, 512);
  {
    const x = plainCanvas.getContext('2d');
    x.fillStyle = '#38393a';
    x.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 5000; i++) {
      const v = 38 + Math.floor(rand() * 30);
      x.fillStyle = `rgba(${v},${v},${v + 1},${rrange(0.15, 0.6)})`;
      x.fillRect(rand() * 512, rand() * 512, rrange(1, 4), rrange(1, 4));
    }
    noise(x, 512, 512, 1800, 0.12, 2);
  }
  const plainAsphalt = canvasTexture(plainCanvas, 4, 4);
  const plainMat = new THREE.MeshStandardMaterial({ map: plainAsphalt, roughness: 0.32, metalness: 0.13, envMapIntensity: 0.6 });
  for (const x of CITY.roads) {
    for (const z of CITY.roads) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(16.2, 16.2), plainMat);
      p.rotation.x = -Math.PI / 2;
      p.position.set(x, 0.025, z);
      p.receiveShadow = true;
      scene.add(p);
    }
  }

  // Crosswalks
  const cwGeo = new THREE.BoxGeometry(0.55, 0.012, 2.6);
  const cwMat = new THREE.MeshStandardMaterial({ color: 0xd7d3c4, roughness: 0.75, transparent: true, opacity: 0.66 });
  const cwCount = CITY.roads.length * CITY.roads.length * 4 * 7;
  const crosswalks = new THREE.InstancedMesh(cwGeo, cwMat, cwCount);
  const dummy = new THREE.Object3D();
  let ci = 0;
  for (const x of CITY.roads) {
    for (const z of CITY.roads) {
      for (let side = 0; side < 4; side++) {
        for (let s = 0; s < 7; s++) {
          const off = -6 + s * 2;
          if (side === 0) dummy.position.set(x + off, 0.04, z - 9.4);
          if (side === 1) dummy.position.set(x + off, 0.04, z + 9.4);
          if (side === 2) dummy.position.set(x - 9.4, 0.04, z + off);
          if (side === 3) dummy.position.set(x + 9.4, 0.04, z + off);
          dummy.rotation.y = side < 2 ? 0 : Math.PI / 2;
          dummy.updateMatrix();
          crosswalks.setMatrixAt(ci++, dummy.matrix);
        }
      }
    }
  }
  crosswalks.instanceMatrix.needsUpdate = true;
  crosswalks.receiveShadow = true;
  scene.add(crosswalks);

  // Blocks / sidewalks
  const sidewalkTex = canvasTexture(drawSidewalk(), 8, 8);
  const sidewalkMat = new THREE.MeshStandardMaterial({ map: sidewalkTex, color: 0xbcb9b0, roughness: 0.86, metalness: 0.02 });
  const blockGeo = new THREE.BoxGeometry(56, 0.3, 56);
  const blockMesh = new THREE.InstancedMesh(blockGeo, sidewalkMat, 25);
  let bi = 0;
  for (const bx of CITY.blocks) {
    for (const bz of CITY.blocks) {
      dummy.position.set(bx, 0.07, bz);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      blockMesh.setMatrixAt(bi++, dummy.matrix);
      if (bx === 72 && bz === -72) city.isPark.add(`${bx},${bz}`);
    }
  }
  blockMesh.receiveShadow = true;
  blockMesh.castShadow = false;
  scene.add(blockMesh);

  // Park
  makePark(scene, city, 72, -72);

  // Buildings
  const roofTex = canvasTexture(drawRoof(), 2, 2);
  const roofMat = new THREE.MeshStandardMaterial({ map: roofTex, color: 0x8b8982, roughness: 0.92 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x5b554b, roughness: 0.8 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x2b2d2d, roughness: 0.55, metalness: 0.55 });
  const shopNames = ['HOVE DELI', 'BROKER MARKET', 'LIQUOR', 'PIZZA', 'CAB CO.', 'LAUNDROMAT', 'SMOKE SHOP', 'GUN SHOP', 'BEER & WINE', 'CAFE 76', 'PAWN', 'BAKERY'];
  const neonWords = ['HOTEL', 'BAR', 'DELI', 'CAB', 'PIZZA', 'LIQUOR', 'ROOMS', 'DINER'];
  const neonColors = ['#e8b45b', '#d44f42', '#4f9fb2', '#d8d6c4', '#8a5f9c'];
  let buildingCount = 0;

  for (const bx of CITY.blocks) {
    for (const bz of CITY.blocks) {
      if (city.isPark.has(`${bx},${bz}`)) continue;
      const industrial = bx > 100 && bz > 100;
      const south = bz > 100;
      const center = Math.abs(bz) < 80 && Math.abs(bx) < 90;
      if (lowPower) {
        const width = rrange(35, 42);
        const depth = rrange(35, 42);
        let height;
        if (industrial) height = rrange(8, 15);
        else if (center) height = rrange(26, 52);
        else if (south) height = rrange(14, 28);
        else height = rrange(18, 38);
        if (rand() < 0.16) height *= 1.3;
        const style = industrial ? 'concrete' : pick(['brick', 'brick', 'stone', 'concrete']);
        addBuilding(scene, city, {
          width, depth, height, style,
          x: bx + rrange(-0.8, 0.8),
          z: bz + rrange(-0.8, 0.8),
        }, {
          roofMat, trimMat, metalMat, shopNames, neonWords, neonColors,
          south, industrial, index: buildingCount++, lowPower,
        });
        continue;
      }
      for (const ox of [-12, 12]) {
        for (const oz of [-12, 12]) {
          if (industrial && rand() < 0.22) continue;
          const width = rrange(15.5, 20.5);
          const depth = rrange(15.5, 20.5);
          let height;
          if (industrial) height = rrange(7, 15);
          else if (center) height = rrange(22, 50);
          else if (south) height = rrange(11, 25);
          else height = rrange(14, 35);
          if (rand() < 0.1) height *= 1.35;
          const style = industrial ? 'concrete' : pick(['brick', 'brick', 'stone', 'concrete']);
          const building = {
            width,
            depth,
            height,
            style,
            x: bx + ox + rrange(-0.6, 0.6),
            z: bz + oz + rrange(-0.6, 0.6),
          };
          addBuilding(scene, city, building, {
            roofMat,
            trimMat,
            metalMat,
            shopNames,
            neonWords,
            neonColors,
            south,
            industrial,
            index: buildingCount++,
            lowPower,
          });
        }
      }
    }
  }

  // Distant elevated track silhouette at the north edge
  makeElevatedTrack(scene, city, metalMat);

  // Streetlights
  makeLamps(scene, city, metalMat);

  // Street props
  makeStreetProps(scene, city);
  makeSpawnDetails(scene, city);
  makeLampGlows(scene, city);

  // Waterfront, pier, containers
  makeWaterfront(scene, city, plainMat, metalMat);

  // Puddles
  const puddleMat = new THREE.MeshPhysicalMaterial({
    color: 0x0c1518,
    roughness: 0.045,
    metalness: 0.72,
    transparent: true,
    opacity: 0.72,
    envMapIntensity: 1.8,
    depthWrite: false,
  });
  for (let i = 0; i < (lowPower ? 10 : 28); i++) {
    const alongV = rand() < 0.5;
    const road = pick(CITY.roads);
    const p = new THREE.Mesh(new THREE.CircleGeometry(rrange(1.1, 3.4), 18), puddleMat);
    p.rotation.x = -Math.PI / 2;
    p.scale.y = rrange(0.3, 0.85);
    if (alongV) p.position.set(road + rrange(-5, 5), 0.035, rrange(-185, 185));
    else p.position.set(rrange(-185, 185), 0.035, road + rrange(-5, 5));
    scene.add(p);
  }

  // Manholes
  const manholeMat = new THREE.MeshStandardMaterial({ color: 0x232322, roughness: 0.55, metalness: 0.65 });
  for (let i = 0; i < (lowPower ? 0 : 32); i++) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(0.55, 16), manholeMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(pick(CITY.roads) + rrange(-4, 4), 0.042, rrange(-185, 185));
    scene.add(m);
  }

  // Traffic lights
  makeTrafficLights(scene, city, metalMat);

  // Steam vents
  const steamTex = canvasTexture(drawClouds(), 1, 1);
  const steamMat = new THREE.SpriteMaterial({ map: steamTex, color: 0xcfc9c0, transparent: true, opacity: 0.16, depthWrite: false });
  city.steam = [];
  for (let i = 0; i < (lowPower ? 5 : 16); i++) {
    const s = new THREE.Sprite(steamMat.clone());
    const x = rrange(-170, 170);
    const z = rrange(-170, 170);
    s.position.set(x, 0.6, z);
    s.scale.setScalar(rrange(2.5, 5));
    s.userData = { base: s.position.clone(), phase: rand() * 6, speed: rrange(0.25, 0.6) };
    scene.add(s);
    city.steam.push(s);
  }

  // Parked cars / spawn points
  for (const bx of CITY.blocks) {
    for (const bz of CITY.blocks) {
      if (rand() < (lowPower ? 0.12 : 0.35)) {
        const side = pick(['n', 's', 'e', 'w']);
        const t = rrange(-18, 18);
        let x = bx + t;
        let z = bz;
        let rot = 0;
        if (side === 'n') { z = bz - 31; rot = Math.PI / 2; }
        if (side === 's') { z = bz + 31; rot = -Math.PI / 2; }
        if (side === 'e') { x = bx + 31; rot = Math.PI; }
        if (side === 'w') { x = bx - 31; rot = 0; }
        city.parkedCars.push({ x, z, rot, side });
      }
    }
  }

  // Traffic and pedestrian routes
  for (const bx of CITY.blocks) {
    for (const bz of CITY.blocks) {
      if (rand() < (lowPower ? 0.2 : 0.34)) city.paths.push(makeRoadLoop(bx, bz));
      city.pedPaths.push(makeSidewalkLoop(bx, bz));
    }
  }

  city.getGroundHeight = (x, z) => {
    if (x > CITY.pierX - CITY.pierHalf && x < CITY.pierX + CITY.pierHalf && z > 185 && z < CITY.pierEnd) return 0.09;
    if (z > 186 && z < 203 && Math.abs(x) < 195) return 0.11;
    for (const bx of CITY.blocks) {
      for (const bz of CITY.blocks) {
        if (Math.abs(x - bx) < 28 && Math.abs(z - bz) < 28) return 0.22;
      }
    }
    return 0.03;
  };

  city.isWater = (x, z) => {
    if (z > 203) {
      const onPier = x > CITY.pierX - CITY.pierHalf && x < CITY.pierX + CITY.pierHalf && z < CITY.pierEnd;
      return !onPier;
    }
    return Math.abs(x) > 197 || z < -197;
  };

  city.resolveCollision = (x, z, radius) => {
    let nx = x;
    let nz = z;
    for (const c of city.colliders) {
      if (nx + radius > c.minX && nx - radius < c.maxX && nz + radius > c.minZ && nz - radius < c.maxZ) {
        const left = nx + radius - c.minX;
        const right = c.maxX - (nx - radius);
        const top = nz + radius - c.minZ;
        const bottom = c.maxZ - (nz - radius);
        const m = Math.min(left, right, top, bottom);
        if (m === left) nx = c.minX - radius;
        else if (m === right) nx = c.maxX + radius;
        else if (m === top) nz = c.minZ - radius;
        else nz = c.maxZ + radius;
      }
    }
    const onPier = nx > CITY.pierX - CITY.pierHalf + radius && nx < CITY.pierX + CITY.pierHalf - radius && nz > 188;
    if (onPier) {
      nx = THREE.MathUtils.clamp(nx, CITY.pierX - CITY.pierHalf + radius, CITY.pierX + CITY.pierHalf - radius);
      nz = THREE.MathUtils.clamp(nz, 186, CITY.pierEnd - radius);
    } else {
      nx = THREE.MathUtils.clamp(nx, -CITY.edge + radius, CITY.edge - radius);
      nz = THREE.MathUtils.clamp(nz, -CITY.edge + radius, 198 - radius);
    }
    return { x: nx, z: nz };
  };

  city.getDistrict = (x, z) => districtFor(x, z);

  city.landmarks = {
    spawn: { x: -45, z: 145.5, yaw: Math.PI },
    starterCar: { x: -40.5, z: 140.5, rot: Math.PI },
    cabDepot: { x: -144, z: 111 },
    docks: { x: CITY.pierX, z: 218 },
  };

  // Minimap
  city.mapCanvas = makeMapCanvas();
  city.map = makeMapBase(city.mapCanvas);

  city.scene = scene;
  city._lampTimer = 0;
  city.update = (dt, elapsed, cameraPos) => {
    waterNormal.offset.x += dt * 0.006;
    waterNormal.offset.y += dt * 0.003;
    cloudTex.offset.x += dt * 0.00045;
    cloudTex.offset.y -= dt * 0.00018;
    for (const s of city.steam) {
      const u = s.userData;
      s.position.y = 0.5 + ((elapsed * u.speed + u.phase) % 5);
      s.position.x = u.base.x + Math.sin(elapsed * 0.3 + u.phase) * 0.4;
      s.material.opacity = Math.sin(((elapsed * u.speed + u.phase) % 5) / 5 * Math.PI) * 0.14;
    }
    // Keep the shadow camera near the player for crisp shadows
    if (cameraPos) {
      sun.target.position.set(cameraPos.x, 0, cameraPos.z);
      sun.position.set(cameraPos.x + sunDir.x * 190, sunDir.y * 190, cameraPos.z + sunDir.z * 190);
      sun.target.updateMatrixWorld();
    }
    city._lampTimer -= dt;
    if (cameraPos && city._lampTimer <= 0) {
      city._lampTimer = 0.4;
      updateLampLights(city, cameraPos);
    }
  };

  city.districtFor = districtFor;
  city.districts = [
    { name: 'HOVE BEACH', x: -72, z: 150 },
    { name: 'BROKER', x: 60, z: 150 },
    { name: 'ALGONQUIN', x: 0, z: 0 },
    { name: 'NORTHWOOD', x: 0, z: -110 },
    { name: 'BOHAN', x: 110, z: -160 },
  ];
  return city;
}

function makeEnvironment(renderer) {
  const c = makeCanvas(1024, 512);
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#48627e');
  g.addColorStop(0.42, '#8fa4b1');
  g.addColorStop(0.58, '#d7b090');
  g.addColorStop(0.64, '#e9a56c');
  g.addColorStop(0.72, '#5d554d');
  g.addColorStop(1, '#191a1b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 512);
  const sun = ctx.createRadialGradient(240, 300, 0, 240, 300, 80);
  sun.addColorStop(0, 'rgba(255,238,194,1)');
  sun.addColorStop(0.25, 'rgba(255,200,128,.6)');
  sun.addColorStop(1, 'rgba(255,180,100,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(120, 180, 240, 240);
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const rt = pmrem.fromEquirectangular(tex);
  tex.dispose();
  pmrem.dispose();
  return rt.texture;
}

function windowStripTexture() {
  const c = makeCanvas(64, 128);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#121416';
  ctx.fillRect(0, 0, 64, 128);
  for (let y = 4; y < 128; y += 9) {
    for (let x = 4; x < 64; x += 9) {
      if (rand() < 0.25) {
        ctx.fillStyle = `rgba(${220 + rand() * 30},${190 + rand() * 30},${140 + rand() * 40},${rrange(0.2, 0.7)})`;
        ctx.fillRect(x, y, 4, 3);
      }
    }
  }
  return canvasTexture(c, 2, 3);
}

function addBuilding(scene, city, b, assets) {
  const { map, emap } = createFacade(b);
  const facadeMat = new THREE.MeshStandardMaterial({
    map,
    emissiveMap: emap,
    emissive: 0xffc47c,
    emissiveIntensity: b.height > 24 ? 1.15 : 0.72,
    roughness: 0.78,
    metalness: 0.04,
    color: 0xf6f2e9,
  });
  const roofMat = assets.roofMat.clone();
  roofMat.map = assets.roofMat.map.clone();
  roofMat.map.repeat.set(Math.max(1, b.width / 12), Math.max(1, b.depth / 12));
  roofMat.map.needsUpdate = true;
  const bottomMat = new THREE.MeshStandardMaterial({ color: 0x1c1c1b, roughness: 0.9 });
  const mats = [facadeMat, facadeMat, roofMat, bottomMat, facadeMat, facadeMat];
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.width, b.height, b.depth), mats);
  const baseY = 0.22;
  mesh.position.set(b.x, baseY + b.height / 2, b.z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);

  city.colliders.push({
    minX: b.x - b.width / 2,
    maxX: b.x + b.width / 2,
    minZ: b.z - b.depth / 2,
    maxZ: b.z + b.depth / 2,
  });

  // parapet
  const p = 0.4;
  const topY = baseY + b.height;
  if (!assets.lowPower) for (const [w, d, dx, dz] of [
    [b.width + 0.5, p, 0, -b.depth / 2],
    [b.width + 0.5, p, 0, b.depth / 2],
    [p, b.depth, -b.width / 2, 0],
    [p, b.depth, b.width / 2, 0],
  ]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.75, d), assets.trimMat);
    m.position.set(b.x + dx, topY + 0.37, b.z + dz);
    m.castShadow = true;
    scene.add(m);
  }

  // Rooftop details
  if (!assets.lowPower && rand() < 0.4) {
    const ac = new THREE.Mesh(new THREE.BoxGeometry(rrange(1.4, 2.8), rrange(0.6, 1.2), rrange(1.4, 2.8)), assets.metalMat);
    ac.position.set(b.x + rrange(-b.width * 0.25, b.width * 0.25), topY + 0.6, b.z + rrange(-b.depth * 0.25, b.depth * 0.25));
    ac.castShadow = true;
    scene.add(ac);
  }
  if (!assets.lowPower && rand() < 0.3 && b.height < 34) {
    const g = new THREE.Group();
    const tankMat = new THREE.MeshStandardMaterial({ color: 0x4a4034, roughness: 0.8, metalness: 0.15 });
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.5, 2.6, 10), tankMat);
    tank.position.y = 3.1;
    tank.castShadow = true;
    g.add(tank);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.6, 0.7, 10), tankMat);
    cone.position.y = 4.7;
    g.add(cone);
    for (let i = 0; i < 4; i++) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.3, 5), assets.metalMat);
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      leg.position.set(Math.cos(a) * 1.1, 1.15, Math.sin(a) * 1.1);
      g.add(leg);
    }
    g.position.set(b.x + rrange(-b.width * 0.28, b.width * 0.28), topY, b.z + rrange(-b.depth * 0.28, b.depth * 0.28));
    scene.add(g);
  }
  if (!assets.lowPower && b.height > 28 && rand() < 0.55) {
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, rrange(2, 7), 5), assets.metalMat);
    antenna.position.set(b.x, topY + 2.5, b.z);
    scene.add(antenna);
    if (rand() < 0.5) {
      const light = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 6), new THREE.MeshBasicMaterial({ color: 0xff3b2f }));
      light.position.set(b.x, topY + 5.4, b.z);
      scene.add(light);
    }
  }

  // Street-facing shop / neon / graffiti
  const face = pick(['x', 'z']);
  let yaw = 0;
  let fx = b.x;
  let fz = b.z;
  if (face === 'x') {
    // use local lot offset by comparing to block center
    const blockX = CITY.blocks.reduce((a, v) => Math.abs(v - b.x) < Math.abs(a - b.x) ? v : a, CITY.blocks[0]);
    const dir = b.x > blockX ? 1 : -1;
    fx = b.x + dir * (b.width / 2 + 0.02);
    fz = b.z;
    yaw = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
  } else {
    const blockZ = CITY.blocks.reduce((a, v) => Math.abs(v - b.z) < Math.abs(a - b.z) ? v : a, CITY.blocks[0]);
    const dir = b.z > blockZ ? 1 : -1;
    fz = b.z + dir * (b.depth / 2 + 0.02);
    fx = b.x;
    yaw = dir > 0 ? 0 : Math.PI;
  }
  if (b.height < 40 && rand() < (assets.lowPower ? 0.42 : 0.75)) {
    const group = new THREE.Group();
    group.position.set(fx, 0.22, fz);
    group.rotation.y = yaw;
    const shopName = pick(assets.shopNames);
    const shopCol = pick(['#7c332d', '#2e5963', '#6c5b32', '#3d4f3e', '#5d3d6a', '#6a4c32']);
    const tex = canvasTexture(shopTexture(shopName, shopCol));
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    const shop = new THREE.Mesh(new THREE.PlaneGeometry(b.width * 0.78, 3.6), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42, metalness: 0.1 }));
    shop.position.set(0, 2.05, 0.06);
    group.add(shop);
    if (!assets.lowPower) {
      const awning = new THREE.Mesh(new THREE.BoxGeometry(b.width * 0.8, 0.12, 1.5), new THREE.MeshStandardMaterial({ color: shopCol, roughness: 0.7 }));
      awning.position.set(0, 3.55, 0.75);
      awning.rotation.x = 0.12;
      awning.castShadow = true;
      group.add(awning);
    }
    if (!assets.lowPower && rand() < 0.5) {
      const word = pick(assets.neonWords);
      const col = pick(assets.neonColors);
      const vt = canvasTexture(verticalSignTexture(word, '#151515', col));
      vt.wrapS = vt.wrapT = THREE.ClampToEdgeWrapping;
      const vmat = new THREE.MeshBasicMaterial({ map: vt, transparent: true, side: THREE.DoubleSide, toneMapped: false });
      const vs = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 3.4), vmat);
      vs.position.set(b.width * 0.37, 5.4, 0.22);
      group.add(vs);
    }
    if (!assets.lowPower && rand() < 0.35) {
      const gt = canvasTexture(graffitiTexture());
      gt.wrapS = gt.wrapT = THREE.ClampToEdgeWrapping;
      const gm = new THREE.MeshBasicMaterial({ map: gt, transparent: true, depthWrite: false });
      const gp = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 2.5), gm);
      gp.position.set(-b.width * 0.18, 1.5, 0.035);
      group.add(gp);
    }
    scene.add(group);
  }

  if (!assets.lowPower && rand() < 0.2 && b.height > 16) {
    const word = pick(['LIBERTY', 'BROKER', 'ALGONQUIN', 'SPRUNK', 'RADIO', 'CAB CO.']);
    const tex = canvasTexture(signTexture(word, 'LIBERTY CITY', '#262523', '#e7d9b5'));
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(6, 2.2), new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: 0xffffff,
      emissiveIntensity: 0.4,
      roughness: 0.5,
    }));
    const sz = b.z > 0 ? -1 : 1;
    sign.position.set(b.x, baseY + b.height - 3.2, b.z + sz * (b.depth / 2 + 0.1));
    sign.rotation.y = sz > 0 ? 0 : Math.PI;
    scene.add(sign);
  }
}

function makePark(scene, city, bx, bz) {
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x3d5135, roughness: 0.95 });
  const grass = new THREE.Mesh(new THREE.BoxGeometry(46, 0.08, 46), grassMat);
  grass.position.set(bx, 0.26, bz);
  grass.receiveShadow = true;
  scene.add(grass);
  const pathMat = new THREE.MeshStandardMaterial({ color: 0x726b5d, roughness: 0.9 });
  for (const rot of [0, Math.PI / 2]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(46, 0.035, 4.2), pathMat);
    p.position.set(bx, 0.31, bz);
    p.rotation.y = rot;
    scene.add(p);
  }
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.6, 0.75, 24), new THREE.MeshStandardMaterial({ color: 0x777268, roughness: 0.85 }));
  basin.position.set(bx, 0.65, bz);
  basin.castShadow = true;
  basin.receiveShadow = true;
  scene.add(basin);
  const water = new THREE.Mesh(new THREE.CircleGeometry(3.8, 24), new THREE.MeshPhysicalMaterial({ color: 0x22393c, roughness: 0.08, metalness: 0.65, envMapIntensity: 1.4 }));
  water.rotation.x = -Math.PI / 2;
  water.position.set(bx, 1.04, bz);
  scene.add(water);
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.8, 2.2, 10), new THREE.MeshStandardMaterial({ color: 0x8b8478, roughness: 0.8 }));
  column.position.set(bx, 1.9, bz);
  column.castShadow = true;
  scene.add(column);
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 0.5, 0.35, 12), new THREE.MeshStandardMaterial({ color: 0x817b70, roughness: 0.8 }));
  bowl.position.set(bx, 2.9, bz);
  scene.add(bowl);

  const benchMat = new THREE.MeshStandardMaterial({ color: 0x4b3424, roughness: 0.8 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x222322, roughness: 0.5, metalness: 0.6 });
  for (let i = 0; i < (city.lowPower ? 4 : 8); i++) {
    const a = (i / (city.lowPower ? 4 : 8)) * Math.PI * 2;
    const g = new THREE.Group();
    g.position.set(bx + Math.cos(a) * 10, 0.22, bz + Math.sin(a) * 10);
    g.rotation.y = -a + Math.PI / 2;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 0.6), benchMat);
    seat.position.y = 0.55;
    g.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.6, 0.1), benchMat);
    back.position.set(0, 0.9, -0.28);
    g.add(back);
    for (const x of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.55, 0.55), metal);
      leg.position.set(x, 0.28, 0);
      g.add(leg);
    }
    scene.add(g);
  }

  for (let i = 0; i < (city.lowPower ? 5 : 12); i++) {
    const x = bx + rrange(-19, 19);
    const z = bz + rrange(-19, 19);
    if (Math.abs(x - bx) < 3.6 || Math.abs(z - bz) < 3.6) continue;
    addTree(scene, x, z, rrange(0.8, 1.4));
  }
  // park lamps
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4;
    addParkLamp(scene, city, bx + Math.cos(a) * 8.2, bz + Math.sin(a) * 8.2);
  }
}

function addTree(scene, x, z, scale = 1) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * scale, 0.28 * scale, 2.8 * scale, 7), new THREE.MeshStandardMaterial({ color: 0x3a2b20, roughness: 0.95 }));
  trunk.position.y = 1.4 * scale;
  trunk.castShadow = true;
  g.add(trunk);
  const greens = [0x354a2c, 0x3f5833, 0x2e4328, 0x4a5e37];
  for (let i = 0; i < 4; i++) {
    const r = rrange(1.2, 2.2) * scale;
    const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), new THREE.MeshStandardMaterial({ color: pick(greens), roughness: 0.94, flatShading: true }));
    leaf.position.set(rrange(-0.8, 0.8) * scale, (3.2 + rrange(0, 1.6)) * scale, rrange(-0.8, 0.8) * scale);
    leaf.castShadow = true;
    g.add(leaf);
  }
  g.position.set(x, 0.2, z);
  scene.add(g);
}

function addParkLamp(scene, city, x, z) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x1c1d1d, roughness: 0.5, metalness: 0.6 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 3.2, 6), mat);
  pole.position.y = 1.6;
  g.add(pole);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffd08a }));
  head.position.y = 3.3;
  g.add(head);
  g.position.set(x, 0.2, z);
  scene.add(g);
  city.lampLights.push({ x, z, y: 3.3 });
}


function makeSpawnDetails(scene, city) {
  const metal = new THREE.MeshStandardMaterial({ color: 0x242626, roughness: 0.45, metalness: 0.65 });
  const red = new THREE.MeshStandardMaterial({ color: 0x8c2e24, roughness: 0.7, metalness: 0.2 });
  const black = new THREE.MeshStandardMaterial({ color: 0x151616, roughness: 0.9 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x4b3525, roughness: 0.9 });
  const hydrant = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.22, 0.62, 8), red);
  body.position.y = 0.36;
  hydrant.add(body);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), red);
  cap.position.y = 0.68;
  hydrant.add(cap);
  for (const x of [-0.22, 0.22]) {
    const n = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.22, 6), red);
    n.rotation.z = Math.PI / 2;
    n.position.set(x, 0.42, 0);
    hydrant.add(n);
  }
  hydrant.position.set(-46.4, 0.22, 151.8);
  scene.add(hydrant);

  const trash = new THREE.Group();
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.28, 0.95, 8), new THREE.MeshStandardMaterial({ color: 0x2f4638, roughness: 0.8 }));
  can.position.y = 0.48;
  trash.add(can);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.07, 8), black);
  lid.position.y = 0.97;
  trash.add(lid);
  trash.position.set(-48.4, 0.22, 137.8);
  scene.add(trash);

  for (let i = 0; i < 3; i++) {
    const bag = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3 + Math.random() * 0.12, 1), new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.55 }));
    bag.scale.y = 0.7;
    bag.position.set(-48.2 + i * 0.42, 0.45, 143.5 + (i % 2) * 0.4);
    bag.castShadow = true;
    scene.add(bag);
  }

  const news = new THREE.Group();
  const nb = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.72, 0.42), new THREE.MeshStandardMaterial({ color: 0x2c4b6e, roughness: 0.65 }));
  nb.position.y = 0.52;
  news.add(nb);
  const np = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.01), new THREE.MeshBasicMaterial({ color: 0xd8d2be }));
  np.position.set(0, 0.72, 0.215);
  news.add(np);
  news.position.set(-47.4, 0.22, 157.2);
  news.rotation.y = 0.3;
  scene.add(news);

  const bench = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, 0.5), wood);
  seat.position.y = 0.5;
  bench.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.5, 0.08), wood);
  back.position.set(0, 0.8, -0.22);
  bench.add(back);
  for (const x of [-0.8, 0.8]) {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.45), metal);
    l.position.set(x, 0.25, 0);
    bench.add(l);
  }
  bench.position.set(-47.8, 0.22, 161.5);
  bench.rotation.y = Math.PI / 2;
  scene.add(bench);

  addTree(scene, -48.1, 166.5, 0.7);

  const puddle = new THREE.Mesh(new THREE.CircleGeometry(2.6, 20), new THREE.MeshPhysicalMaterial({
    color: 0x0b1316, roughness: 0.04, metalness: 0.75, transparent: true, opacity: 0.7, envMapIntensity: 1.8, depthWrite: false,
  }));
  puddle.rotation.x = -Math.PI / 2;
  puddle.scale.y = 0.45;
  puddle.position.set(-38.2, 0.04, 146.5);
  scene.add(puddle);
}

function makeLamps(scene, city, metalMat) {
  const poleGeo = new THREE.CylinderGeometry(0.065, 0.1, 6.8, 6);
  poleGeo.translate(0, 3.4, 0);
  const armGeo = new THREE.BoxGeometry(0.07, 0.07, 1.5);
  armGeo.translate(0, 6.55, 0.72);
  const headGeo = new THREE.BoxGeometry(0.46, 0.15, 0.64);
  headGeo.translate(0, 6.46, 1.38);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x1d2021, roughness: 0.5, metalness: 0.7 });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xffcf91 });
  const positions = [];
  for (const bx of CITY.blocks) {
    for (const bz of CITY.blocks) {
      for (let side = 0; side < 4; side++) {
        for (let k = 0; k < 2; k++) {
          const t = k === 0 ? -12 : 12;
          let x = bx, z = bz, yaw = 0;
          if (side === 0) { x = bx + t; z = bz + 27.2; yaw = 0; }
          if (side === 1) { x = bx + t; z = bz - 27.2; yaw = Math.PI; }
          if (side === 2) { x = bx + 27.2; z = bz + t; yaw = Math.PI / 2; }
          if (side === 3) { x = bx - 27.2; z = bz + t; yaw = -Math.PI / 2; }
          positions.push({ x, z, yaw });
        }
      }
    }
  }
  const count = positions.length;
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, count);
  const arms = new THREE.InstancedMesh(armGeo, poleMat, count);
  const heads = new THREE.InstancedMesh(headGeo, headMat, count);
  const d = new THREE.Object3D();
  positions.forEach((p, i) => {
    d.position.set(p.x, 0.2, p.z);
    d.rotation.set(0, p.yaw, 0);
    d.updateMatrix();
    poles.setMatrixAt(i, d.matrix);
    arms.setMatrixAt(i, d.matrix);
    heads.setMatrixAt(i, d.matrix);
    const ox = Math.sin(p.yaw) * 1.4;
    const oz = Math.cos(p.yaw) * 1.4;
    city.lampLights.push({ x: p.x + ox, z: p.z + oz, y: 6.35 });
  });
  poles.castShadow = false;
  scene.add(poles, arms, heads);
}

function makeLampGlows(scene, city) {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,226,175,1)');
  g.addColorStop(0.18, 'rgba(255,195,110,.8)');
  g.addColorStop(0.5, 'rgba(255,170,80,.18)');
  g.addColorStop(1, 'rgba(255,160,70,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(city.lampLights.length * 3);
  city.lampLights.forEach((l, i) => {
    pos[i * 3] = l.x;
    pos[i * 3 + 1] = l.y + 0.15;
    pos[i * 3 + 2] = l.z;
  });
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    map: tex,
    color: 0xffc987,
    size: 2.6,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const p = new THREE.Points(geo, mat);
  p.frustumCulled = false;
  scene.add(p);
}

function updateLampLights(city, cameraPos) {
  if (!city._lampPool) {
    city._lampPool = [];
    for (let i = 0; i < 8; i++) {
      const l = new THREE.PointLight(0xffb56d, 18, 28, 2);
      l.position.set(0, -50, 0);
      city.scene.add(l);
      city._lampPool.push(l);
    }
  }
  const near = city.lampLights
    .map((l) => ({ l, d: (l.x - cameraPos.x) ** 2 + (l.z - cameraPos.z) ** 2 }))
    .sort((a, b) => a.d - b.d)
    .slice(0, city._lampPool.length);
  city._lampPool.forEach((light, i) => {
    const n = near[i];
    if (!n) { light.intensity = 0; return; }
    light.position.set(n.l.x, n.l.y, n.l.z);
    light.intensity = 16;
  });
}

function makeStreetProps(scene, city) {
  const mat = {
    red: new THREE.MeshStandardMaterial({ color: 0x8c2e24, roughness: 0.72, metalness: 0.2 }),
    green: new THREE.MeshStandardMaterial({ color: 0x2d4637, roughness: 0.8 }),
    blue: new THREE.MeshStandardMaterial({ color: 0x2c4b6e, roughness: 0.7 }),
    metal: new THREE.MeshStandardMaterial({ color: 0x2a2b2b, roughness: 0.5, metalness: 0.6 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x4b3525, roughness: 0.9 }),
    black: new THREE.MeshStandardMaterial({ color: 0x151616, roughness: 0.8 }),
    yellow: new THREE.MeshStandardMaterial({ color: 0x9c7a2b, roughness: 0.7 }),
  };

  const hydrant = () => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.21, 0.6, 8), mat.red);
    body.position.y = 0.35;
    g.add(body);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), mat.red);
    cap.position.y = 0.66;
    g.add(cap);
    for (const x of [-0.22, 0.22]) {
      const n = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.22, 6), mat.red);
      n.rotation.z = Math.PI / 2;
      n.position.set(x, 0.4, 0);
      g.add(n);
    }
    return g;
  };
  const trash = () => {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.26, 0.9, 8), mat.green);
    b.position.y = 0.45;
    g.add(b);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.07, 8), mat.black);
    lid.position.y = 0.92;
    g.add(lid);
    return g;
  };
  const bench = () => {
    const g = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, 0.5), mat.wood);
    seat.position.y = 0.48;
    g.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.5, 0.08), mat.wood);
    back.position.set(0, 0.78, -0.22);
    g.add(back);
    for (const x of [-0.8, 0.8]) {
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.45), mat.metal);
      l.position.set(x, 0.24, 0);
      g.add(l);
    }
    return g;
  };
  const mailbox = () => {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.8, 0.45), mat.blue);
    b.position.y = 0.65;
    g.add(b);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 0.1), mat.metal);
    leg.position.set(0, 0.25, 0);
    g.add(leg);
    return g;
  };
  const newspaper = () => {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.7, 0.4), pick([mat.red, mat.blue, mat.yellow]));
    b.position.y = 0.5;
    g.add(b);
    return g;
  };
  const cone = () => {
    const g = new THREE.Group();
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.55, 8), new THREE.MeshStandardMaterial({ color: 0xc26a25, roughness: 0.8 }));
    c.position.y = 0.3;
    g.add(c);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.06, 0.44), mat.black);
    base.position.y = 0.03;
    g.add(base);
    return g;
  };
  const sign = (text) => {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.7, 5), mat.metal);
    pole.position.y = 1.35;
    g.add(pole);
    const c = makeCanvas(256, 80);
    const x = c.getContext('2d');
    x.fillStyle = '#1d5b42';
    x.fillRect(0, 0, 256, 80);
    x.strokeStyle = '#e7e3d2';
    x.lineWidth = 4;
    x.strokeRect(4, 4, 248, 72);
    x.fillStyle = '#eee9d6';
    x.font = '700 28px Arial Narrow, Arial';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(text, 128, 42);
    const t = canvasTexture(c);
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    const p = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.38), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide }));
    p.position.y = 2.5;
    p.rotation.y = rand() * Math.PI;
    g.add(p);
    return g;
  };

  const props = [hydrant, trash, bench, mailbox, newspaper, cone];
  for (const bx of CITY.blocks) {
    for (const bz of CITY.blocks) {
      for (let side = 0; side < 4; side++) {
        for (let k = 0; k < 2; k++) {
          if (rand() > (city.lowPower ? 0.055 : 0.6)) continue;
          const t = rrange(-22, 22);
          let x = bx, z = bz, yaw = 0;
          if (side === 0) { x = bx + t; z = bz + 26.4; yaw = 0; }
          if (side === 1) { x = bx + t; z = bz - 26.4; yaw = Math.PI; }
          if (side === 2) { x = bx + 26.4; z = bz + t; yaw = Math.PI / 2; }
          if (side === 3) { x = bx - 26.4; z = bz + t; yaw = -Math.PI / 2; }
          if (Math.abs(t) < 6) continue;
          const fn = pick(props);
          const g = fn();
          g.position.set(x, 0.22, z);
          g.rotation.y = yaw + rrange(-0.2, 0.2);
          scene.add(g);
        }
      }
      if (rand() < 0.32) {
        const s = sign(pick(['HOVE BEACH', 'BROKER', 'ALGONQUIN', 'BOHAN', 'LIBERTY AVE']));
        s.position.set(bx + rrange(-24, 24), 0.22, bz + 26.2);
        scene.add(s);
      }
    }
  }

  // Trees along some sidewalks
  for (let i = 0; i < (city.lowPower ? 8 : 46); i++) {
    const bx = pick(CITY.blocks);
    const bz = pick(CITY.blocks);
    if (city.isPark.has(`${bx},${bz}`)) continue;
    const side = pick([0, 1, 2, 3]);
    const t = rrange(-20, 20);
    let x = bx, z = bz;
    if (side === 0) { x += t; z += 26.6; }
    if (side === 1) { x += t; z -= 26.6; }
    if (side === 2) { x += 26.6; z += t; }
    if (side === 3) { x -= 26.6; z += t; }
    addTree(scene, x, z, rrange(0.55, 0.95));
  }

  // Bus stop near Hove Beach
  const stop = new THREE.Group();
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x9fb4b5, transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0.2, side: THREE.DoubleSide });
  for (const x of [-2.6, 2.6]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.8, 0.1), mat.metal);
    post.position.set(x, 1.4, 0);
    stop.add(post);
  }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.12, 1.8), mat.metal);
  roof.position.y = 2.8;
  stop.add(roof);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 2.2), glass);
  back.position.set(0, 1.5, -0.8);
  stop.add(back);
  const ad = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.9), new THREE.MeshBasicMaterial({ color: 0xded6be }));
  ad.position.set(-1.9, 1.5, -0.78);
  stop.add(ad);
  stop.position.set(-60, 0.22, 174);
  stop.rotation.y = 0;
  scene.add(stop);
}

function makeTrafficLights(scene, city, metalMat) {
  const lens = [
    new THREE.MeshBasicMaterial({ color: 0xff3a2d }),
    new THREE.MeshBasicMaterial({ color: 0xffb62e }),
    new THREE.MeshBasicMaterial({ color: 0x4ad16b }),
  ];
  const tlCoords = city.lowPower ? [-36, 36] : [-108, -36, 36, 108];
  for (const x of tlCoords) {
    for (const z of tlCoords) {
      const g = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 5.2, 6), metalMat);
      pole.position.y = 2.6;
      g.add(pole);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 3.8), metalMat);
      arm.position.set(0, 5.1, 1.9);
      g.add(arm);
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.0, 0.34), new THREE.MeshStandardMaterial({ color: 0x23251f, roughness: 0.7 }));
      box.position.set(0, 4.55, 3.7);
      g.add(box);
      for (let i = 0; i < 3; i++) {
        const l = new THREE.Mesh(new THREE.CircleGeometry(0.1, 8), lens[i]);
        l.position.set(0, 4.85 - i * 0.3, 3.885);
        g.add(l);
      }
      g.position.set(x + 8.5, 0.2, z + 8.5);
      g.rotation.y = Math.PI;
      scene.add(g);
    }
  }
}

function makeElevatedTrack(scene, city, metalMat) {
  const z = -190;
  const beam = new THREE.Mesh(new THREE.BoxGeometry(380, 1.2, 6), metalMat);
  beam.position.set(0, 9.6, z);
  beam.castShadow = true;
  scene.add(beam);
  const railMat = new THREE.MeshStandardMaterial({ color: 0x242525, roughness: 0.4, metalness: 0.75 });
  for (const off of [-2.2, 2.2]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(380, 0.18, 0.18), railMat);
    r.position.set(0, 10.4, z + off);
    scene.add(r);
  }
  for (let x = -180; x <= 180; x += 24) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(1.2, 9.2, 1.2), metalMat);
    col.position.set(x, 4.6, z);
    col.castShadow = true;
    scene.add(col);
    const cross = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.4, 1.2), metalMat);
    cross.position.set(x, 8.9, z);
    scene.add(cross);
  }
}

function makeWaterfront(scene, city, asphaltMat, metalMat) {
  const boardTex = canvasTexture(drawBoardwalk(), 16, 3);
  const boardMat = new THREE.MeshStandardMaterial({ map: boardTex, color: 0xa59a86, roughness: 0.84 });
  const board = new THREE.Mesh(new THREE.BoxGeometry(390, 0.22, 17), boardMat);
  board.position.set(0, 0.06, 194.5);
  board.receiveShadow = true;
  scene.add(board);

  // Railing
  const railMat = new THREE.MeshStandardMaterial({ color: 0x232727, roughness: 0.4, metalness: 0.7 });
  const postXs = [];
  for (let x = -190; x <= 190; x += 3.2) {
    if (x > 20 && x < 52) continue;
    postXs.push(x);
  }
  const postGeo = new THREE.CylinderGeometry(0.035, 0.045, 1.1, 5);
  const posts = new THREE.InstancedMesh(postGeo, railMat, postXs.length);
  const rd = new THREE.Object3D();
  postXs.forEach((x, i) => {
    rd.position.set(x, 0.75, 202.4);
    rd.updateMatrix();
    posts.setMatrixAt(i, rd.matrix);
  });
  scene.add(posts);
  const railXs = [];
  for (let x = -190; x <= 190; x += 12.8) {
    if (x > 18 && x < 54) continue;
    railXs.push(x);
  }
  const railGeo = new THREE.BoxGeometry(12.8, 0.055, 0.055);
  const rails = new THREE.InstancedMesh(railGeo, railMat, railXs.length);
  railXs.forEach((x, i) => {
    rd.position.set(x + 6.4, 1.22, 202.4);
    rd.updateMatrix();
    rails.setMatrixAt(i, rd.matrix);
  });
  scene.add(rails);

  // Pier
  const pierMat = new THREE.MeshStandardMaterial({ map: asphaltMat.map, color: 0x9f9c94, roughness: 0.5, metalness: 0.12 });
  const pier = new THREE.Mesh(new THREE.BoxGeometry(28, 0.2, 46), pierMat);
  pier.position.set(CITY.pierX, 0.04, 210);
  pier.receiveShadow = true;
  scene.add(pier);
  for (let z = 188; z < 232; z += 4.5) {
    for (const x of [CITY.pierX - 13.7, CITY.pierX + 13.7]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.8, 6), metalMat);
      b.position.set(x, 0.42, z);
      scene.add(b);
    }
  }

  // Containers
  const containerColors = [0x77392f, 0x2f5361, 0x4c5a35, 0x6e5a2d];
  for (let i = 0; i < (city.lowPower ? 4 : 9); i++) {
    const w = 6.2;
    const h = 2.5;
    const d = 2.5;
    const c = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: pick(containerColors), roughness: 0.72, metalness: 0.22 }));
    const side = i % 2 === 0 ? -1 : 1;
    c.position.set(CITY.pierX + side * rrange(8.5, 11.5), 1.4 + (i > 5 ? 2.5 : 0), 220 + (i % 3) * 4.2);
    c.rotation.y = Math.PI / 2;
    c.castShadow = true;
    c.receiveShadow = true;
    scene.add(c);
    if (!city.lowPower) for (let r = 0; r < 5; r++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.1, h + 0.03, d + 0.03), new THREE.MeshStandardMaterial({ color: 0x242424, roughness: 0.5, metalness: 0.4 }));
      rib.position.set(c.position.x + rrange(-2.8, 2.8), c.position.y, c.position.z);
      scene.add(rib);
    }
  }

  // Cranes
  for (const cx of [CITY.pierX + 42, CITY.pierX - 52]) {
    const g = new THREE.Group();
    const m = new THREE.MeshStandardMaterial({ color: 0x8f5c28, roughness: 0.62, metalness: 0.4 });
    for (const [x, z] of [[-2.5, -2.5], [2.5, -2.5], [-2.5, 2.5], [2.5, 2.5]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.3, 17, 0.3), m);
      leg.position.set(x, 8.5, z);
      g.add(leg);
    }
    const top = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.4, 3.2), m);
    top.position.y = 17;
    g.add(top);
    const boom = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 26), m);
    boom.position.set(0, 17.3, 6);
    boom.rotation.x = 0.28;
    g.add(boom);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2, 1.8, 2.2), new THREE.MeshStandardMaterial({ color: 0x2a2b2a, roughness: 0.6 }));
    cab.position.set(0, 16.2, -0.8);
    g.add(cab);
    g.position.set(cx, 0.1, 238);
    scene.add(g);
  }

  // Cargo ship silhouette
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x2b3337, roughness: 0.7, metalness: 0.3 });
  const hull = new THREE.Mesh(new THREE.BoxGeometry(34, 8, 100), hullMat);
  hull.position.set(92, 3.2, 270);
  hull.rotation.y = 0.12;
  scene.add(hull);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(30, 1, 80), new THREE.MeshStandardMaterial({ color: 0x3b3f3d, roughness: 0.8 }));
  deck.position.set(92, 7.5, 270);
  deck.rotation.y = 0.12;
  scene.add(deck);
  for (let i = 0; i < 8; i++) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(8, 2.5, 7), new THREE.MeshStandardMaterial({ color: pick(containerColors), roughness: 0.7 }));
    c.position.set(92 + rrange(-8, 8), 9.4 + (i % 3) * 2.5, 240 + i * 6.5);
    c.rotation.y = 0.12;
    scene.add(c);
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(12, 8, 12), new THREE.MeshStandardMaterial({ color: 0xb6ad99, roughness: 0.8 }));
  bridge.position.set(92, 12, 312);
  bridge.rotation.y = 0.12;
  scene.add(bridge);

  // Warehouse on the east waterfront
  const wh = new THREE.Mesh(new THREE.BoxGeometry(34, 9, 22), new THREE.MeshStandardMaterial({ color: 0x5b5548, roughness: 0.88 }));
  wh.position.set(158, 4.5, 194);
  wh.castShadow = true;
  scene.add(wh);
  city.colliders.push({ minX: 141, maxX: 175, minZ: 183, maxZ: 205 });
  const roof = new THREE.Mesh(new THREE.BoxGeometry(35, 0.5, 23), new THREE.MeshStandardMaterial({ color: 0x34322e, roughness: 0.7, metalness: 0.25 }));
  roof.position.set(158, 9.2, 194);
  scene.add(roof);

  // Warehouse sign
  const c = makeCanvas(512, 128);
  const x = c.getContext('2d');
  x.fillStyle = '#24231f';
  x.fillRect(0, 0, 512, 128);
  x.fillStyle = '#cfc7b4';
  x.font = '900 52px Arial Narrow, Arial';
  x.textAlign = 'center';
  x.fillText('LIBERTY DOCKS', 256, 72);
  x.font = '600 18px Arial';
  x.fillStyle = '#a58b55';
  x.fillText('PIER 4  ·  AUTHORIZED PERSONNEL ONLY', 256, 106);
  const t = canvasTexture(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  const s = new THREE.Mesh(new THREE.PlaneGeometry(18, 4.5), new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.25 }));
  s.position.set(158, 7.2, 182.8);
  scene.add(s);
}

function makeRoadLoop(bx, bz) {
  const pts = [
    new THREE.Vector3(bx - 32, 0, bz - 36),
    new THREE.Vector3(bx + 32, 0, bz - 36),
    new THREE.Vector3(bx + 36, 0, bz - 32),
    new THREE.Vector3(bx + 36, 0, bz + 32),
    new THREE.Vector3(bx + 32, 0, bz + 36),
    new THREE.Vector3(bx - 32, 0, bz + 36),
    new THREE.Vector3(bx - 36, 0, bz + 32),
    new THREE.Vector3(bx - 36, 0, bz - 32),
  ];
  return new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.15);
}

function makeSidewalkLoop(bx, bz) {
  const r = 25.5;
  const pts = [
    new THREE.Vector3(bx - r, 0, bz - r),
    new THREE.Vector3(bx + r, 0, bz - r),
    new THREE.Vector3(bx + r, 0, bz + r),
    new THREE.Vector3(bx - r, 0, bz + r),
  ];
  return new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.04);
}

function makeMapCanvas() {
  const c = makeCanvas(640, 640);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#172124';
  ctx.fillRect(0, 0, 640, 640);
  const toMap = (v) => (v + 210) / 420 * 640;
  const scale = 640 / 420;
  // land
  ctx.fillStyle = '#30302d';
  ctx.fillRect(toMap(-196), toMap(-196), 392 * scale, 392 * scale);
  // blocks
  for (const bx of CITY.blocks) {
    for (const bz of CITY.blocks) {
      ctx.fillStyle = bx === 72 && bz === -72 ? '#334633' : '#474540';
      ctx.fillRect(toMap(bx - 28), toMap(bz - 28), 56 * scale, 56 * scale);
      ctx.strokeStyle = 'rgba(18,18,18,.55)';
      ctx.lineWidth = 2;
      ctx.strokeRect(toMap(bx - 28), toMap(bz - 28), 56 * scale, 56 * scale);
    }
  }
  // roads
  ctx.fillStyle = '#1d1f20';
  for (const x of CITY.roads) ctx.fillRect(toMap(x - 8), toMap(-194), 16 * scale, 388 * scale);
  for (const z of CITY.roads) ctx.fillRect(toMap(-194), toMap(z - 8), 388 * scale, 16 * scale);
  // waterfront
  ctx.fillStyle = '#253235';
  ctx.fillRect(toMap(-196), toMap(203), 392 * scale, 640 - toMap(203));
  // pier
  ctx.fillStyle = '#3b3a36';
  ctx.fillRect(toMap(CITY.pierX - 14), toMap(188), 28 * scale, 44 * scale);
  // labels
  ctx.fillStyle = 'rgba(210,205,190,.5)';
  ctx.font = '700 15px Arial Narrow, Arial';
  ctx.textAlign = 'center';
  ctx.fillText('HOVE BEACH', toMap(-90), toMap(158));
  ctx.fillText('BROKER', toMap(70), toMap(158));
  ctx.fillText('ALGONQUIN', toMap(0), toMap(8));
  ctx.fillText('NORTHWOOD', toMap(0), toMap(-120));
  ctx.fillText('BOHAN', toMap(130), toMap(-164));
  ctx.fillText('LIBERTY DOCKS', toMap(36), toMap(224));
  return c;
}

function makeMapBase(mapCanvas) {
  return mapCanvas;
}
