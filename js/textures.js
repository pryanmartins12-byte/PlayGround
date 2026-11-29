import * as THREE from '../vendor/three.module.js';

const TAU = Math.PI * 2;

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function rgb(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function shade(hex, amt) {
  const { r, g, b } = rgb(hex);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v + 255 * amt)));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}

function rgba(hex, a) {
  const { r, g, b } = rgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

function makeCanvas(w = 512, h = 256) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function vGradient(ctx, w, h, top, bottom) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, top);
  g.addColorStop(0.5, bottom);
  g.addColorStop(1, top);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

function speckle(ctx, w, h, rand, count, light = 0.5) {
  for (let i = 0; i < count; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 0.5 + rand() * 2.4;
    ctx.fillStyle = rand() < light ? `rgba(255,255,255,${0.02 + rand() * 0.05})` : `rgba(0,0,0,${0.02 + rand() * 0.06})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
}

function craters(ctx, w, h, rand, count, color) {
  for (let i = 0; i < count; i++) {
    const x = rand() * w;
    const y = 20 + rand() * (h - 40);
    const r = 2 + rand() * 11;
    const g = ctx.createRadialGradient(x - r * 0.2, y - r * 0.2, r * 0.1, x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,0.24)');
    g.addColorStop(0.72, 'rgba(0,0,0,0.10)');
    g.addColorStop(0.9, 'rgba(255,255,255,0.10)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
}

function bands(ctx, w, h, rand, color, accent, count = 14, strength = 0.32) {
  let y = 0;
  while (y < h) {
    const bh = 6 + rand() * (h / count);
    const mix = (rand() - 0.5) * 2;
    ctx.fillStyle = mix > 0 ? rgba(accent, Math.abs(mix) * strength) : rgba('#ffffff', Math.abs(mix) * strength * 0.5);
    ctx.fillRect(0, y, w, bh + 1);
    y += bh;
  }
  for (let i = 0; i < 260; i++) {
    const x = rand() * w;
    const yy = rand() * h;
    const rx = 8 + rand() * 50;
    const ry = 1 + rand() * 5;
    ctx.fillStyle = rand() < 0.5 ? rgba('#ffffff', 0.025 + rand() * 0.04) : rgba(accent, 0.03 + rand() * 0.05);
    ctx.beginPath();
    ctx.ellipse(x, yy, rx, ry, 0, 0, TAU);
    ctx.fill();
  }
}

function starSurface(ctx, w, h, rand, color, accent, spots = 18) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, shade(color, -0.05));
  g.addColorStop(0.45, shade(color, 0.12));
  g.addColorStop(0.55, shade(color, 0.16));
  g.addColorStop(1, shade(color, -0.08));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 1400; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 1 + rand() * 5;
    ctx.fillStyle = rand() < 0.5 ? rgba('#ffffff', 0.025 + rand() * 0.07) : rgba(accent, 0.03 + rand() * 0.09);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
  for (let i = 0; i < spots; i++) {
    const x = rand() * w;
    const y = 25 + rand() * (h - 50);
    const r = 3 + rand() * 12;
    const sg = ctx.createRadialGradient(x, y, 1, x, y, r);
    sg.addColorStop(0, rgba(accent, 0.5));
    sg.addColorStop(1, rgba(accent, 0));
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
}

function oceanSurface(ctx, w, h, rand, color, accent) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#0b2a56');
  g.addColorStop(0.45, '#15539a');
  g.addColorStop(0.6, '#1a63b0');
  g.addColorStop(1, '#0a2548');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // continents
  for (let c = 0; c < 17; c++) {
    const cx = rand() * w;
    const cy = 25 + rand() * (h - 50);
    const lobes = 5 + Math.floor(rand() * 7);
    for (let l = 0; l < lobes; l++) {
      const x = cx + (rand() - 0.5) * 70;
      const y = cy + (rand() - 0.5) * 34;
      const rx = 7 + rand() * 26;
      const ry = 4 + rand() * 15;
      ctx.fillStyle = rand() < 0.3 ? '#8f8a55' : (rand() < 0.5 ? '#2f6b3a' : '#3f7a45');
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, rand() * TAU, 0, TAU);
      ctx.fill();
    }
  }

  // polar ice
  const north = ctx.createLinearGradient(0, 0, 0, 34);
  north.addColorStop(0, 'rgba(240,250,255,0.95)');
  north.addColorStop(1, 'rgba(240,250,255,0)');
  ctx.fillStyle = north;
  ctx.fillRect(0, 0, w, 34);
  const south = ctx.createLinearGradient(0, h, 0, h - 30);
  south.addColorStop(0, 'rgba(240,250,255,0.95)');
  south.addColorStop(1, 'rgba(240,250,255,0)');
  ctx.fillStyle = south;
  ctx.fillRect(0, h - 30, w, 30);

  // clouds
  for (let i = 0; i < 90; i++) {
    const x = rand() * w;
    const y = 10 + rand() * (h - 20);
    const rx = 10 + rand() * 55;
    const ry = 2 + rand() * 9;
    ctx.fillStyle = `rgba(255,255,255,${0.03 + rand() * 0.10})`;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, (rand() - 0.5) * 0.4, 0, TAU);
    ctx.fill();
  }
  speckle(ctx, w, h, rand, 250, 0.35);
}

function lavaSurface(ctx, w, h, rand, color, accent) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, shade(color, -0.2));
  g.addColorStop(0.5, color);
  g.addColorStop(1, shade(color, -0.28));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 120; i++) {
    const x = rand() * w;
    const y = rand() * h;
    ctx.fillStyle = rgba(accent, 0.1 + rand() * 0.3);
    ctx.beginPath();
    ctx.ellipse(x, y, 4 + rand() * 24, 3 + rand() * 12, rand() * TAU, 0, TAU);
    ctx.fill();
  }
  for (let i = 0; i < 200; i++) {
    const x = rand() * w;
    const y = rand() * h;
    ctx.strokeStyle = `rgba(255,${140 + Math.floor(rand() * 90)},40,${0.15 + rand() * 0.5})`;
    ctx.lineWidth = 0.6 + rand() * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    let px = x;
    let py = y;
    for (let s = 0; s < 3; s++) {
      px += (rand() - 0.5) * 20;
      py += (rand() - 0.5) * 12;
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
}

function cloudsSurface(ctx, w, h, rand, color, accent) {
  vGradient(ctx, w, h, shade(color, 0.1), shade(color, -0.1));
  for (let i = 0; i < 220; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const rx = 18 + rand() * 90;
    const ry = 2 + rand() * 8;
    ctx.fillStyle = rand() < 0.5 ? rgba('#ffffff', 0.05 + rand() * 0.09) : rgba(accent, 0.05 + rand() * 0.10);
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, (rand() - 0.5) * 0.15, 0, TAU);
    ctx.fill();
  }
}

function iceSurface(ctx, w, h, rand, color, accent) {
  vGradient(ctx, w, h, shade(color, 0.14), shade(color, -0.14));
  for (let i = 0; i < 9; i++) {
    const y = rand() * h;
    ctx.fillStyle = rgba(accent, 0.08 + rand() * 0.12);
    ctx.fillRect(0, y, w, 3 + rand() * 9);
  }
  for (let i = 0; i < 90; i++) {
    const x = rand() * w;
    const y = rand() * h;
    ctx.fillStyle = rgba('#ffffff', 0.03 + rand() * 0.08);
    ctx.beginPath();
    ctx.ellipse(x, y, 10 + rand() * 40, 2 + rand() * 5, 0, 0, TAU);
    ctx.fill();
  }
  speckle(ctx, w, h, rand, 320, 0.6);
}

function hazeSurface(ctx, w, h, rand, color, accent) {
  vGradient(ctx, w, h, shade(color, 0.16), shade(color, -0.18));
  for (let i = 0; i < 140; i++) {
    const x = rand() * w;
    const y = rand() * h;
    ctx.fillStyle = rand() < 0.5 ? rgba('#fff2c8', 0.04 + rand() * 0.08) : rgba(accent, 0.05 + rand() * 0.1);
    ctx.beginPath();
    ctx.ellipse(x, y, 20 + rand() * 80, 3 + rand() * 10, 0, 0, TAU);
    ctx.fill();
  }
}

export function bodyTexture(obj) {
  const c = makeCanvas(512, 256);
  const ctx = c.getContext('2d');
  const rand = rng(hash(obj.id));
  const { color, accent, style } = obj;

  if (style === 'rocky') {
    vGradient(ctx, c.width, c.height, shade(color, 0.16), shade(color, -0.22));
    speckle(ctx, c.width, c.height, rand, 1100, 0.45);
    craters(ctx, c.width, c.height, rand, 46, color);
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = rgba(accent, 0.06 + rand() * 0.12);
      ctx.beginPath();
      ctx.ellipse(rand() * c.width, rand() * c.height, 20 + rand() * 70, 10 + rand() * 35, rand() * TAU, 0, TAU);
      ctx.fill();
    }
  } else if (style === 'lava') {
    lavaSurface(ctx, c.width, c.height, rand, color, accent);
  } else if (style === 'ocean') {
    oceanSurface(ctx, c.width, c.height, rand, color, accent);
  } else if (style === 'clouds') {
    cloudsSurface(ctx, c.width, c.height, rand, color, accent);
  } else if (style === 'ice') {
    iceSurface(ctx, c.width, c.height, rand, color, accent);
  } else if (style === 'haze') {
    hazeSurface(ctx, c.width, c.height, rand, color, accent);
  } else if (style === 'gas') {
    vGradient(ctx, c.width, c.height, shade(color, 0.12), shade(color, -0.14));
    bands(ctx, c.width, c.height, rand, color, accent, 16, 0.30);
    if (obj.spot) {
      const g = ctx.createRadialGradient(340, 158, 3, 340, 158, 58);
      g.addColorStop(0, 'rgba(150,58,38,0.85)');
      g.addColorStop(0.6, 'rgba(168,80,52,0.55)');
      g.addColorStop(1, 'rgba(168,80,52,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(340, 158, 58, 26, 0, 0, TAU);
      ctx.fill();
    }
  } else if (style === 'star') {
    starSurface(ctx, c.width, c.height, rand, color, accent, obj.radius < 10000 ? 8 : 20);
  } else if (style === 'quasi') {
    starSurface(ctx, c.width, c.height, rand, color, accent, 34);
    for (let i = 0; i < 40; i++) {
      const x = rand() * c.width;
      const y = rand() * c.height;
      ctx.fillStyle = rgba('#5a1a00', 0.08 + rand() * 0.18);
      ctx.beginPath();
      ctx.ellipse(x, y, 8 + rand() * 34, 4 + rand() * 16, rand() * TAU, 0, TAU);
      ctx.fill();
    }
  } else {
    vGradient(ctx, c.width, c.height, color, shade(color, -0.2));
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

export function glowTexture(color) {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.18, rgba(color, 0.95));
  g.addColorStop(0.42, rgba(color, 0.38));
  g.addColorStop(0.72, rgba(color, 0.08));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function ringTexture() {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);
  const rand = rng(918273);
  const cx = 256;
  const cy = 256;
  for (let r = 118; r < 252; r += 1) {
    const t = (r - 118) / 134;
    let a = 0.25 + 0.5 * Math.abs(Math.sin(t * 34));
    if (t > 0.42 && t < 0.48) a *= 0.15;
    if (t > 0.68 && t < 0.72) a *= 0.3;
    if (t > 0.9) a *= 0.5;
    a *= 0.55 + rand() * 0.45;
    ctx.strokeStyle = `rgba(${226 + Math.floor(rand() * 25)},${205 + Math.floor(rand() * 30)},${164 + Math.floor(rand() * 40)},${a})`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function beamTexture(color) {
  const c = makeCanvas(16, 256);
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, rgba(color, 0));
  g.addColorStop(0.25, rgba(color, 0.55));
  g.addColorStop(0.8, rgba(color, 0.9));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 16, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function softSprite(color, alpha = 0.5) {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, rgba(color, alpha));
  g.addColorStop(0.5, rgba(color, alpha * 0.35));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function dotTexture() {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.85)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 32);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
