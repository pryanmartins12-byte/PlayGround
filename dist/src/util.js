import * as THREE from 'three';

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
export const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
export const randInt = (a, b) => Math.floor(rand(a, b + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(size, h = size) {
  const c = document.createElement('canvas');
  c.width = size; c.height = h;
  return c;
}

function tex(c, repeat = 1, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/* ------------------------------- textures ------------------------------- */

export function makeSandTexture(size = 512) {
  const c = canvas(size); const g = c.getContext('2d');
  const rng = mulberry32(7);
  g.fillStyle = '#a8895f'; g.fillRect(0, 0, size, size);
  // large tonal patches
  for (let i = 0; i < 90; i++) {
    const x = rng() * size, y = rng() * size, r = 20 + rng() * 90;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    const dark = rng() > 0.5;
    grd.addColorStop(0, dark ? 'rgba(110,84,54,.20)' : 'rgba(222,198,156,.16)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  // grain
  const img = g.getImageData(0, 0, size, size); const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rng() - 0.5) * 38;
    d[i] += n; d[i + 1] += n * 0.92; d[i + 2] += n * 0.78;
  }
  g.putImageData(img, 0, 0);
  // pebbles
  for (let i = 0; i < 900; i++) {
    const x = rng() * size, y = rng() * size, r = rng() * 1.6 + 0.3;
    g.fillStyle = rng() > .5 ? 'rgba(70,55,38,.5)' : 'rgba(220,200,165,.4)';
    g.beginPath(); g.ellipse(x, y, r, r * .7, rng() * 3, 0, Math.PI * 2); g.fill();
  }
  return tex(c, 54);
}

export function makeSandNormal(size = 256) {
  const c = canvas(size); const g = c.getContext('2d');
  const img = g.createImageData(size, size); const d = img.data;
  const rng = mulberry32(31);
  const h = new Float32Array(size * size);
  for (let i = 0; i < h.length; i++) h[i] = rng();
  // blur height a bit
  const h2 = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let s = 0;
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) s += h[((y + oy + size) % size) * size + ((x + ox + size) % size)];
    h2[y * size + x] = s / 9;
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4;
    const l = h2[y * size + ((x - 1 + size) % size)], r = h2[y * size + ((x + 1) % size)];
    const u = h2[((y - 1 + size) % size) * size + x], dn = h2[((y + 1) % size) * size + x];
    d[i] = 128 + (l - r) * 70; d[i + 1] = 128 + (u - dn) * 70; d[i + 2] = 255; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = tex(c, 54, false);
  return t;
}

export function makeCamoTexture(base = '#8a7a55', blobs = ['#5c5a3a', '#6e5a3c', '#4a4c34'], size = 256, repeat = 1) {
  const c = canvas(size); const g = c.getContext('2d');
  const rng = mulberry32(base.length * 977 + blobs.length * 31);
  g.fillStyle = base; g.fillRect(0, 0, size, size);
  for (let bi = 0; bi < blobs.length; bi++) {
    g.fillStyle = blobs[bi];
    for (let i = 0; i < 26; i++) {
      const x = rng() * size, y = rng() * size, r = 8 + rng() * 30;
      g.beginPath();
      const n = 7 + Math.floor(rng() * 4);
      for (let k = 0; k <= n; k++) {
        const a = (k / n) * Math.PI * 2;
        const rr = r * (0.55 + rng() * 0.7);
        const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * .8;
        k === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
      }
      g.closePath(); g.fill();
      // wrap blobs across edges
      if (x < 40 || x > size - 40 || y < 40 || y > size - 40) {
        g.save(); g.translate(x > size / 2 ? -size : size, 0); g.beginPath();
        for (let k = 0; k <= n; k++) {
          const a = (k / n) * Math.PI * 2; const rr = r * (0.55 + rng() * 0.7);
          const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * .8;
          k === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
        }
        g.closePath(); g.fill(); g.restore();
      }
    }
  }
  // fabric grain
  const img = g.getImageData(0, 0, size, size); const d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (rng() - 0.5) * 20; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(img, 0, 0);
  return tex(c, repeat);
}

export function makeMetalTexture(size = 256, repeat = 1, base = '#4a4d47') {
  const c = canvas(size); const g = c.getContext('2d');
  const rng = mulberry32(99);
  g.fillStyle = base; g.fillRect(0, 0, size, size);
  for (let i = 0; i < 60; i++) {
    g.strokeStyle = `rgba(${rng() > .5 ? '230,230,220' : '20,20,18'},${.03 + rng() * .07})`;
    g.lineWidth = rng() * 1.5;
    g.beginPath(); const y = rng() * size; g.moveTo(0, y); g.lineTo(size, y + (rng() - .5) * 8); g.stroke();
  }
  for (let i = 0; i < 26; i++) {
    g.fillStyle = `rgba(30,28,22,${.08 + rng() * .12})`;
    g.beginPath(); g.ellipse(rng() * size, rng() * size, 2 + rng() * 14, 1 + rng() * 6, rng() * 3, 0, Math.PI * 2); g.fill();
  }
  const img = g.getImageData(0, 0, size, size); const d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (rng() - 0.5) * 22; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(img, 0, 0);
  return tex(c, repeat);
}

export function makeTreadTexture(size = 128) {
  const c = canvas(size); const g = c.getContext('2d');
  g.fillStyle = '#24251f'; g.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 16) {
    g.fillStyle = '#10110e'; g.fillRect(0, y, size, 9);
    g.fillStyle = '#3a3b31'; g.fillRect(0, y + 9, size, 2);
    g.fillStyle = '#4a4b3e'; g.fillRect(0, y + 12, size, 1);
  }
  return tex(c, 1);
}

export function makeHescoTexture(size = 256) {
  const c = canvas(size); const g = c.getContext('2d');
  const rng = mulberry32(51);
  g.fillStyle = '#9c8a63'; g.fillRect(0, 0, size, size);
  for (let x = 0; x < size; x += 32) {
    g.fillStyle = 'rgba(60,50,34,.25)'; g.fillRect(x, 0, 2, size);
    g.fillStyle = 'rgba(220,205,170,.16)'; g.fillRect(x + 2, 0, 1, size);
  }
  for (let i = 0; i < 400; i++) {
    g.fillStyle = `rgba(${rng() > .5 ? '70,60,42' : '210,195,160'},${.05 + rng() * .1})`;
    g.fillRect(rng() * size, rng() * size, 1 + rng() * 4, 1 + rng() * 2);
  }
  // dirt splash at bottom
  const grd = g.createLinearGradient(0, size * .7, 0, size);
  grd.addColorStop(0, 'rgba(80,65,45,0)'); grd.addColorStop(1, 'rgba(80,65,45,.35)');
  g.fillStyle = grd; g.fillRect(0, size * .7, size, size * .3);
  return tex(c, 1);
}

export function makeGlowTexture(size = 128, inner = 'rgba(255,255,255,1)', mid = 'rgba(255,220,160,.55)') {
  const c = canvas(size); const g = c.getContext('2d');
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grd.addColorStop(0, inner); grd.addColorStop(.25, mid); grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function makeSmokeTexture(size = 128) {
  const c = canvas(size); const g = c.getContext('2d');
  const rng = mulberry32(13);
  for (let i = 0; i < 24; i++) {
    const x = size / 2 + (rng() - .5) * size * .42, y = size / 2 + (rng() - .5) * size * .42, r = size * (.16 + rng() * .22);
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, 'rgba(255,255,255,.5)'); grd.addColorStop(.6, 'rgba(255,255,255,.18)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function makeStripeTexture(size = 128) {
  const c = canvas(size); const g = c.getContext('2d');
  g.fillStyle = '#d8a028'; g.fillRect(0, 0, size, size);
  g.fillStyle = '#181818';
  for (let i = -size; i < size * 2; i += 32) {
    g.save(); g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 16, 0); g.lineTo(i + 16 - size, size); g.lineTo(i - size, size); g.closePath(); g.fill(); g.restore();
  }
  return tex(c, 1);
}

export function makeFlagTexture(text = 'ANVIL', size = 256) {
  const c = canvas(size, size * 0.66); const g = c.getContext('2d');
  g.fillStyle = '#3b3f33'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#c7a24a'; g.fillRect(0, 0, c.width, 10);
  g.fillStyle = '#e8e2d0'; g.font = 'bold 34px Arial Narrow, sans-serif'; g.textAlign = 'center';
  g.fillText(text, c.width / 2, c.height * .52);
  g.strokeStyle = 'rgba(232,226,208,.35)'; g.lineWidth = 2; g.strokeRect(8, 8, c.width - 16, c.height - 16);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function makeDecalTexture(size = 128) {
  const c = canvas(size); const g = c.getContext('2d');
  const rng = mulberry32(77);
  g.clearRect(0, 0, size, size);
  g.fillStyle = 'rgba(255,255,255,.85)';
  g.font = 'bold 52px Arial'; g.textAlign = 'center';
  g.fillText('7', size / 2, size * .68);
  g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 3;
  g.beginPath(); g.arc(size / 2, size / 2, size * .4, 0, Math.PI * 2); g.stroke();
  g.fillStyle = 'rgba(255,255,255,.45)';
  for (let i = 0; i < 4; i++) g.fillRect(10 + i * 6, 10, 3, 18);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* ------------------------------- materials ------------------------------ */

export const MAT = {};
export function initMaterials() {
  if (MAT.ready) return MAT;
  const sand = makeSandTexture();
  const sandN = makeSandNormal();
  MAT.sand = new THREE.MeshStandardMaterial({ map: sand, normalMap: sandN, normalScale: new THREE.Vector2(.85, .85), roughness: .94, metalness: 0, color: 0xffffff });
  MAT.camo = new THREE.MeshStandardMaterial({ map: makeCamoTexture('#8a7b52', ['#645e3f', '#746040', '#505238'], 256, 2.4), roughness: .85, metalness: .05 });
  MAT.camoEnemy = new THREE.MeshStandardMaterial({ map: makeCamoTexture('#646b4c', ['#464c34', '#544b36', '#383f2e'], 256, 2.4), roughness: .9, metalness: .02 });
  MAT.camoDark = new THREE.MeshStandardMaterial({ map: makeCamoTexture('#4f5340', ['#383c2e', '#423e2e', '#2c3228'], 256, 2.2), roughness: .9, metalness: .05 });
  MAT.metal = new THREE.MeshStandardMaterial({ map: makeMetalTexture(256, 1, '#5b5f54'), roughness: .6, metalness: .55 });
  MAT.darkMetal = new THREE.MeshStandardMaterial({ map: makeMetalTexture(256, 1, '#2f332d'), roughness: .55, metalness: .7 });
  MAT.gunmetal = new THREE.MeshStandardMaterial({ color: 0x22251f, roughness: .42, metalness: .85 });
  MAT.rubber = new THREE.MeshStandardMaterial({ color: 0x171815, roughness: .95, metalness: 0 });
  MAT.glass = new THREE.MeshStandardMaterial({ color: 0x1b2a2b, roughness: .08, metalness: .9, transparent: true, opacity: .78 });
  MAT.tread = new THREE.MeshStandardMaterial({ map: makeTreadTexture(), roughness: .95, metalness: .1 });
  MAT.hesco = new THREE.MeshStandardMaterial({ map: makeHescoTexture(), roughness: .95, metalness: 0 });
  MAT.wood = new THREE.MeshStandardMaterial({ color: 0x5b4630, roughness: .9 });
  MAT.skin = new THREE.MeshStandardMaterial({ color: 0x8a5a3d, roughness: .85 });
  MAT.skinDark = new THREE.MeshStandardMaterial({ color: 0x5e3d2a, roughness: .85 });
  MAT.stripe = new THREE.MeshStandardMaterial({ map: makeStripeTexture(), roughness: .7, metalness: .2 });
  MAT.glow = new THREE.MeshBasicMaterial({ color: 0xffd9a0 });
  MAT.red = new THREE.MeshStandardMaterial({ color: 0x7a1f14, roughness: .6, metalness: .2 });
  MAT.white = new THREE.MeshStandardMaterial({ color: 0xd8d2bd, roughness: .8 });
  MAT.olive = new THREE.MeshStandardMaterial({ color: 0x4d5138, roughness: .85 });
  MAT.tan = new THREE.MeshStandardMaterial({ color: 0x9a8a62, roughness: .9 });
  MAT.burnt = new THREE.MeshStandardMaterial({ map: makeMetalTexture(256, 1, '#26241f'), roughness: .95, metalness: .2, color: 0x6b6459 });
  MAT.concrete = new THREE.MeshStandardMaterial({ color: 0x8a8578, roughness: .95 });
  MAT.ready = true;
  return MAT;
}

export function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
export const box = (w, h, d, mat, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
export const cyl = (rt, rb, h, seg, mat, x, y, z) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y, z);

export function markShadows(obj, cast = true, receive = true) {
  obj.traverse(o => { if (o.isMesh) { o.castShadow = cast; o.receiveShadow = receive; } });
  return obj;
}

export function disposeObject(obj) {
  obj.traverse(o => { if (o.isMesh) { o.geometry?.dispose?.(); } });
}
