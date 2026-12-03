import * as THREE from 'three';

// ------------------------------------------------------------------
// procedural surface detail (shared between ground, vehicles, gear)
// ------------------------------------------------------------------
function prng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

// tileable value-noise height field, optionally with wind ripples
export function makeNoiseField(size = 256, octaves = 5, seed = 1, ripple = 0) {
  const rand = prng(seed);
  const height = new Float32Array(size * size);
  let amp = 1, total = 0;
  for (let o = 0; o < octaves; o++) {
    const period = 4 << o;
    const grid = new Float32Array(period * period);
    for (let i = 0; i < grid.length; i++) grid[i] = rand();
    for (let y = 0; y < size; y++) {
      const gy = (y / size) * period;
      const y0 = Math.floor(gy) % period, y1 = (y0 + 1) % period;
      const fy = gy - Math.floor(gy);
      const sy = fy * fy * (3 - 2 * fy);
      for (let x = 0; x < size; x++) {
        const gx = (x / size) * period;
        const x0 = Math.floor(gx) % period, x1 = (x0 + 1) % period;
        const fx = gx - Math.floor(gx);
        const sx = fx * fx * (3 - 2 * fx);
        const a = grid[y0 * period + x0], b = grid[y0 * period + x1];
        const c = grid[y1 * period + x0], d = grid[y1 * period + x1];
        const top = a + (b - a) * sx, bot = c + (d - c) * sx;
        height[y * size + x] += (top + (bot - top) * sy) * amp;
      }
    }
    total += amp;
    amp *= 0.55;
  }
  for (let i = 0; i < height.length; i++) height[i] /= total;
  if (ripple) {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = x / size, v = y / size;
        height[y * size + x] += Math.sin((u * 7 + v * 3) * Math.PI * 2) * ripple * 0.55;
        height[y * size + x] += Math.sin((u * 13 - v * 5) * Math.PI * 2) * ripple * 0.28;
      }
    }
  }
  return height;
}

function normalizeField(height) {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < height.length; i++) { if (height[i] < lo) lo = height[i]; if (height[i] > hi) hi = height[i]; }
  const span = Math.max(0.00001, hi - lo);
  for (let i = 0; i < height.length; i++) height[i] = (height[i] - lo) / span;
  return height;
}

export function normalFromField(height, size, strength = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const k = strength * 12;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const xl = (x - 1 + size) % size, xr = (x + 1) % size;
      const yu = (y - 1 + size) % size, yd = (y + 1) % size;
      const hx = (height[y * size + xr] - height[y * size + xl]) * k;
      const hy = (height[yd * size + x] - height[yu * size + x]) * k;
      const inv = 1 / Math.sqrt(hx * hx + hy * hy + 1);
      const nx = -hx * inv, ny = -hy * inv, nz = inv;
      const i = (y * size + x) * 4;
      d[i] = (nx * 0.5 + 0.5) * 255;
      d[i + 1] = (ny * 0.5 + 0.5) * 255;
      d[i + 2] = (nz * 0.5 + 0.5) * 255;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

export function makeNormalTexture(size = 256, strength = 1, seed = 1, ripple = 0) {
  return normalFromField(normalizeField(makeNoiseField(size, 5, seed, ripple)), size, strength);
}

export function makeRoughnessTexture(size = 256, seed = 2, lo = 0.62, hi = 1.0) {  const field = normalizeField(makeNoiseField(size, 4, seed, 0));
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let i = 0; i < field.length; i++) {
    const v = (lo + (hi - lo) * field[i]) * 255;
    d[i * 4] = v; d[i * 4 + 1] = v; d[i * 4 + 2] = v; d[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

const DETAIL_NORMAL = makeNormalTexture(256, 1, 17);
const DETAIL_ROUGH = makeRoughnessTexture(256, 23, 0.58, 1.0);

// high frequency albedo breakup for large surfaces (ground, pads)
export function makeDetailTexture(size = 512, seed = 9) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c8c0ae';
  ctx.fillRect(0, 0, size, size);
  const rand = prng(seed);
  for (let i = 0; i < 14000; i++) {
    const x = rand() * size, y = rand() * size;
    const s = 0.7 + rand() * 2.4;
    const light = rand() > 0.5;
    ctx.fillStyle = light ? `rgba(255,248,230,${0.05 + rand() * 0.16})` : `rgba(74,64,48,${0.04 + rand() * 0.14})`;
    ctx.fillRect(x, y, s, s);
  }
  for (let i = 0; i < 900; i++) {
    const x = rand() * size, y = rand() * size;
    const r = 0.8 + rand() * 2.6;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (0.5 + rand() * 0.5), rand() * 6.28, 0, 6.28);
    ctx.fillStyle = rand() > 0.45 ? 'rgba(238,226,200,.5)' : 'rgba(96,82,60,.42)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x - r * 0.25, y - r * 0.25, r * 0.35, 0, 6.28);
    ctx.fillStyle = 'rgba(255,252,240,.35)';
    ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function addSurfaceDetail(mat, repeat = 3, strength = 0.3, env = 1.0) {
  const n = DETAIL_NORMAL.clone();
  n.wrapS = n.wrapT = THREE.RepeatWrapping;
  n.repeat.set(repeat, repeat);
  n.needsUpdate = true;
  mat.normalMap = n;
  mat.normalScale = new THREE.Vector2(strength, strength);
  const r = DETAIL_ROUGH.clone();
  r.wrapS = r.wrapT = THREE.RepeatWrapping;
  r.repeat.set(repeat * 0.5, repeat * 0.5);
  r.needsUpdate = true;
  mat.roughnessMap = r;
  mat.envMapIntensity = env;
  return mat;
}

// soft contact shadow used to ground characters and vehicles
let _blobTex = null;
export function blobShadowTexture() {
  if (_blobTex) return _blobTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(0,0,0,0.75)');
  g.addColorStop(0.45, 'rgba(0,0,0,0.42)');
  g.addColorStop(0.78, 'rgba(0,0,0,0.14)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  _blobTex = new THREE.CanvasTexture(c);
  _blobTex.colorSpace = THREE.SRGBColorSpace;
  return _blobTex;
}

export function blobShadow(width = 1, depth = 1, opacity = 0.34) {
  const mat = new THREE.MeshBasicMaterial({
    map: blobShadowTexture(), color: 0x000000, transparent: true,
    opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.016;
  m.renderOrder = 1;
  return m;
}

export const MAT = {
  tan: new THREE.MeshStandardMaterial({ color: 0xb5a276, roughness: 0.82, metalness: 0.18 }),
  tanDark: new THREE.MeshStandardMaterial({ color: 0x8d7b54, roughness: 0.88, metalness: 0.14 }),
  tanLight: new THREE.MeshStandardMaterial({ color: 0xcbb78a, roughness: 0.8, metalness: 0.1 }),
  olive: new THREE.MeshStandardMaterial({ color: 0x596044, roughness: 0.84, metalness: 0.2 }),
  oliveDark: new THREE.MeshStandardMaterial({ color: 0x3c4130, roughness: 0.9, metalness: 0.18 }),
  oliveLight: new THREE.MeshStandardMaterial({ color: 0x77805a, roughness: 0.78, metalness: 0.18 }),
  gun: new THREE.MeshStandardMaterial({ color: 0x242723, roughness: 0.52, metalness: 0.78 }),
  gunLight: new THREE.MeshStandardMaterial({ color: 0x3a3d38, roughness: 0.46, metalness: 0.8 }),
  steel: new THREE.MeshStandardMaterial({ color: 0x777c75, roughness: 0.38, metalness: 0.9 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x171814, roughness: 0.97, metalness: 0.02 }),
  glass: new THREE.MeshStandardMaterial({ color: 0x3b5b63, roughness: 0.12, metalness: 0.55, transparent: true, opacity: 0.62 }),
  glassDark: new THREE.MeshStandardMaterial({ color: 0x1d2c31, roughness: 0.2, metalness: 0.5, transparent: true, opacity: 0.78 }),
  skin: new THREE.MeshStandardMaterial({ color: 0x9b7354, roughness: 0.82, metalness: 0 }),
  skinDark: new THREE.MeshStandardMaterial({ color: 0x76553e, roughness: 0.86, metalness: 0 }),
  red: new THREE.MeshStandardMaterial({ color: 0x8f2418, roughness: 0.7, metalness: 0.2 }),
  redBright: new THREE.MeshStandardMaterial({ color: 0xd4402a, roughness: 0.6, metalness: 0.1 }),
  sand: new THREE.MeshStandardMaterial({ color: 0xb69b6b, roughness: 0.96, metalness: 0 }),
  sandLight: new THREE.MeshStandardMaterial({ color: 0xd2b986, roughness: 0.95, metalness: 0 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x6d5535, roughness: 0.92, metalness: 0 }),
  black: new THREE.MeshStandardMaterial({ color: 0x0d0f0c, roughness: 0.7, metalness: 0.3 }),
  white: new THREE.MeshStandardMaterial({ color: 0xd9d6c4, roughness: 0.7, metalness: 0.1 }),
  canvas: new THREE.MeshStandardMaterial({ color: 0x8b7c58, roughness: 0.97, metalness: 0, side: THREE.DoubleSide }),
  canvasGreen: new THREE.MeshStandardMaterial({ color: 0x5b5c3f, roughness: 0.97, metalness: 0, side: THREE.DoubleSide }),
  emissiveRed: new THREE.MeshStandardMaterial({ color: 0x5a1208, emissive: 0xff2a0c, emissiveIntensity: 2.2, roughness: 0.4 }),
  emissiveGreen: new THREE.MeshStandardMaterial({ color: 0x0a2a10, emissive: 0x48ff5a, emissiveIntensity: 1.5, roughness: 0.4 }),
  emissiveAmber: new THREE.MeshStandardMaterial({ color: 0x3a2405, emissive: 0xffa020, emissiveIntensity: 1.8, roughness: 0.4 }),
  decal: new THREE.MeshStandardMaterial({ color: 0xe8d9b5, roughness: 0.85, metalness: 0.05, transparent: true }),
  track: null
};

// micro-detail + image based specular response on the shared materials
for (const key of ['tan', 'tanDark', 'tanLight', 'olive', 'oliveDark', 'oliveLight', 'sand', 'sandLight', 'canvas', 'canvasGreen', 'red', 'redBright']) {
  addSurfaceDetail(MAT[key], 4, 0.32, 0.75);
}
for (const key of ['gun', 'gunLight', 'steel', 'black']) {
  addSurfaceDetail(MAT[key], 6, 0.16, 1.25);
}
addSurfaceDetail(MAT.rubber, 8, 0.5, 0.3);
addSurfaceDetail(MAT.wood, 5, 0.42, 0.35);
addSurfaceDetail(MAT.white, 4, 0.26, 0.7);

export function shadow(obj) {
  obj.traverse((o) => {
    if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
  });
  return obj;
}

export function mesh(geo, mat, x = 0, y = 0, z = 0, parent = null) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  if (parent) parent.add(m);
  return m;
}

export function box(parent, w, h, d, mat, x = 0, y = 0, z = 0) {
  return mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent);
}

export function cyl(parent, rTop, rBot, h, mat, x = 0, y = 0, z = 0, seg = 16) {
  return mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), mat, x, y, z, parent);
}

export function sphere(parent, r, mat, x = 0, y = 0, z = 0, seg = 16) {
  return mesh(new THREE.SphereGeometry(r, seg, Math.max(8, seg / 2)), mat, x, y, z, parent);
}

export function capsule(parent, r, len, mat, x = 0, y = 0, z = 0) {
  return mesh(new THREE.CapsuleGeometry(r, len, 4, 10), mat, x, y, z, parent);
}

export function tube(parent, a, b, radius, mat, seg = 8) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const m = mesh(new THREE.CylinderGeometry(radius, radius, len, seg), mat, 0, 0, 0, parent);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return m;
}

export function plane(parent, w, h, mat, x = 0, y = 0, z = 0) {
  const m = mesh(new THREE.PlaneGeometry(w, h), mat, x, y, z, parent);
  m.castShadow = false;
  return m;
}

export function group(parent = null, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  if (parent) parent.add(g);
  return g;
}

export function makeTextTexture(lines, { w = 256, h = 128, bg = 'rgba(0,0,0,0)', color = '#e8d9b5', font = 'bold 44px monospace', align = 'center' } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  if (bg !== 'transparent') { ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h); }
  ctx.fillStyle = color;
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  const arr = Array.isArray(lines) ? lines : [lines];
  arr.forEach((line, i) => {
    ctx.fillText(line, align === 'center' ? w / 2 : 12, h / 2 + (i - (arr.length - 1) / 2) * (h / (arr.length + 0.4)));
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function decal(parent, text, w, h, x, y, z, rotY = 0, color = '#e8d9b5', bg = 'rgba(0,0,0,0)') {
  const tex = makeTextTexture(text, { w: 256, h: 128, bg, color });
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, y, z);
  m.rotation.y = rotY;
  parent.add(m);
  return m;
}

// ---------- shared geometries ----------
export const G = {
  unitBox: new THREE.BoxGeometry(1, 1, 1),
  unitCyl: new THREE.CylinderGeometry(1, 1, 1, 10),
  unitSphere: new THREE.SphereGeometry(1, 12, 8),
  wheel: new THREE.CylinderGeometry(1, 1, 1, 18)
};

export function makeWheel(parent, x, y, z, radius = 0.48, width = 0.34, treads = true) {
  const g = group(parent, x, y, z);
  const tire = mesh(G.wheel, MAT.rubber, 0, 0, 0, g);
  tire.scale.set(radius, width, radius);
  tire.rotation.z = Math.PI / 2;
  const hub = mesh(G.wheel, MAT.gunLight, 0, 0, 0, g);
  hub.scale.set(radius * 0.55, width * 1.03, radius * 0.55);
  hub.rotation.z = Math.PI / 2;
  const cap = mesh(new THREE.CylinderGeometry(radius * 0.18, radius * 0.18, width * 1.12, 8), MAT.steel, 0, 0, 0, g);
  cap.rotation.z = Math.PI / 2;
  if (treads) {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const t = box(g, width * 0.94, 0.05, radius * 0.2, MAT.black, 0, Math.cos(a) * radius, Math.sin(a) * radius);
      t.rotation.x = -a;
    }
  }
  return g;
}

export function makeTreadTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1a1b17'; ctx.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 ? '#30322a' : '#24261f';
    ctx.fillRect(0, i * 8, 64, 5);
    ctx.fillStyle = '#0c0d0a';
    ctx.fillRect(0, i * 8 + 5, 64, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 7);
  return tex;
}

export function makeMuzzle(parent, x, y, z, size = 1) {
  const m = new THREE.Object3D();
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
