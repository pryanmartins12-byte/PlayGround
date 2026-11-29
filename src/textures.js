import * as THREE from 'three';
import { makeCanvas, mulberry32, canvasTexture } from './utils.js';

function noise(ctx, w, h, count, colors, size = 2, alpha = 0.18, rnd = Math.random) {
  for (let i = 0; i < count; i++) {
    ctx.globalAlpha = alpha * rnd();
    ctx.fillStyle = colors[Math.floor(rnd() * colors.length)];
    const s = 1 + rnd() * size;
    ctx.fillRect(rnd() * w, rnd() * h, s, s);
  }
  ctx.globalAlpha = 1;
}

export function makeAsphaltTexture() {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#42464a';
  ctx.fillRect(0, 0, 512, 512);
  noise(ctx, 512, 512, 22000, ['#33373a', '#4c4f51', '#5b5d5d', '#2e3134', '#686a66'], 2.5, 0.25);
  // Tar seams and repairs
  ctx.strokeStyle = 'rgba(20,22,24,.6)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(40, 0);
  ctx.bezierCurveTo(70, 140, 20, 280, 60, 512);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(90,91,88,.16)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 30; i++) {
    ctx.beginPath();
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 35, y + Math.random() * 10);
    ctx.stroke();
  }
  // Patches
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = `rgba(21,23,25,${0.12 + Math.random() * 0.12})`;
    ctx.beginPath();
    ctx.ellipse(Math.random() * 512, Math.random() * 512, 25 + Math.random() * 70, 12 + Math.random() * 30, Math.random() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  return canvasTexture(c, { repeat: [1, 1] });
}

export function makeConcreteTexture() {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#aaa59b';
  ctx.fillRect(0, 0, 512, 512);
  noise(ctx, 512, 512, 14000, ['#8f8b83', '#bcb8ae', '#9d988f', '#c8c4b9'], 2.5, 0.22);
  ctx.strokeStyle = 'rgba(75,72,67,.26)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= 512; x += 128) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 512); ctx.stroke();
  }
  for (let y = 0; y <= 512; y += 128) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,.13)';
  for (let i = 0; i < 20; i++) {
    ctx.beginPath();
    const x = Math.random() * 512;
    ctx.moveTo(x, 0); ctx.lineTo(x + (Math.random() - 0.5) * 8, 512);
    ctx.stroke();
  }
  return canvasTexture(c, { repeat: [1, 1] });
}

export function makeSandTexture() {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#d2b884';
  ctx.fillRect(0, 0, 512, 512);
  noise(ctx, 512, 512, 18000, ['#bea26d', '#e0c894', '#c9ae79', '#f0d9a4'], 2, 0.28);
  for (let i = 0; i < 24; i++) {
    ctx.strokeStyle = `rgba(160,133,86,${0.05 + Math.random() * 0.09})`;
    ctx.lineWidth = 2 + Math.random() * 4;
    ctx.beginPath();
    const y = Math.random() * 512;
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(130, y + 16, 330, y - 18, 512, y + 4);
    ctx.stroke();
  }
  return canvasTexture(c, { repeat: [6, 6] });
}

export function makeGrassTexture() {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#536c37';
  ctx.fillRect(0, 0, 512, 512);
  noise(ctx, 512, 512, 16000, ['#3e5728', '#6b8447', '#4a6330', '#7c9250'], 2.6, 0.3);
  for (let i = 0; i < 900; i++) {
    ctx.strokeStyle = `rgba(${55 + Math.random() * 55},${80 + Math.random() * 45},${30 + Math.random() * 25},.3)`;
    ctx.beginPath();
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 3, y - 2 - Math.random() * 5);
    ctx.stroke();
  }
  return canvasTexture(c, { repeat: [1, 1] });
}

const FACADE_PALETTES = {
  glass: { base: '#526b79', frame: '#36444b', win: '#88aebd', winDark: '#416675', trim: '#a6b8be' },
  office: { base: '#6f655a', frame: '#49433c', win: '#76919a', winDark: '#3c555e', trim: '#b6a993' },
  modern: { base: '#c1b7a5', frame: '#8f877a', win: '#607f8d', winDark: '#314953', trim: '#ded6c7' },
  brick: { base: '#7b4e3d', frame: '#5b392d', win: '#70838a', winDark: '#33464e', trim: '#b6886a' },
  stucco: { base: '#c5a88c', frame: '#9d7e64', win: '#617d86', winDark: '#314a55', trim: '#ead5bb' },
  coral: { base: '#b97a67', frame: '#8b5548', win: '#6c8b93', winDark: '#35515c', trim: '#e6c2a6' },
  teal: { base: '#7e9b96', frame: '#5f7874', win: '#9bbfc4', winDark: '#4a6a71', trim: '#d1ded8' },
  dark: { base: '#3d4147', frame: '#292d31', win: '#7d9ca8', winDark: '#39535d', trim: '#8d9496' },
};

export function makeFacadeTexture(variant = 'modern', seed = 1, floors = 12, cols = 6) {
  const pal = FACADE_PALETTES[variant] || FACADE_PALETTES.modern;
  const rnd = mulberry32(seed * 997 + floors * 13);
  const W = 256;
  const H = 512;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');

  ctx.fillStyle = pal.base;
  ctx.fillRect(0, 0, W, H);

  // Fine grain / stone texture
  noise(ctx, W, H, 4200, [pal.frame, pal.trim, pal.base, '#ffffff'], 2, 0.1, rnd);

  if (variant === 'brick') {
    ctx.strokeStyle = 'rgba(45,27,21,.25)';
    ctx.lineWidth = 1;
    for (let y = 0; y < H; y += 6) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      const off = (y / 6) % 2 ? 8 : 0;
      for (let x = off; x < W; x += 16) {
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 6); ctx.stroke();
      }
    }
  }

  const marginX = 14;
  const top = 22;
  const bottom = 22;
  const cellW = (W - marginX * 2) / cols;
  const cellH = (H - top - bottom) / floors;
  const winW = cellW * (variant === 'glass' ? 0.86 : 0.62);
  const winH = cellH * (variant === 'glass' ? 0.72 : 0.58);

  // Horizontal floor bands
  ctx.fillStyle = 'rgba(20,24,26,.12)';
  for (let f = 0; f < floors; f++) {
    const y = top + f * cellH;
    ctx.fillRect(0, y + cellH - 2, W, 2);
  }
  if (variant === 'glass' || variant === 'office' || variant === 'dark') {
    for (let f = 0; f < floors; f++) {
      const y = top + f * cellH;
      ctx.fillStyle = pal.frame;
      ctx.fillRect(0, y, W, Math.max(2, cellH * 0.12));
      ctx.fillStyle = 'rgba(255,255,255,.08)';
      ctx.fillRect(0, y + 1, W, 1);
    }
  }

  for (let f = 0; f < floors; f++) {
    for (let col = 0; col < cols; col++) {
      const x = marginX + col * cellW + (cellW - winW) / 2;
      const y = top + f * cellH + (cellH - winH) / 2;
      const lit = rnd() > 0.78;
      const gradient = ctx.createLinearGradient(x, y, x + winW, y + winH);
      if (lit) {
        gradient.addColorStop(0, '#e9c889');
        gradient.addColorStop(1, '#8f6b3f');
      } else {
        gradient.addColorStop(0, pal.win);
        gradient.addColorStop(0.55, pal.winDark);
        gradient.addColorStop(1, pal.win);
      }
      ctx.fillStyle = gradient;
      ctx.fillRect(x, y, winW, winH);

      // Sky reflection
      if (!lit && rnd() > 0.35) {
        ctx.globalAlpha = 0.16 + rnd() * 0.18;
        ctx.fillStyle = '#d9f1fa';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + winW * 0.7, y);
        ctx.lineTo(x, y + winH * 0.55);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      // Mullion
      ctx.fillStyle = pal.frame;
      ctx.fillRect(x + winW / 2 - 1, y, 2, winH);
      if (variant === 'glass') ctx.fillRect(x, y + winH * 0.5, winW, 1.5);

      // Window frame / sill
      ctx.strokeStyle = pal.frame;
      ctx.lineWidth = 2;
      ctx.strokeRect(x - 1, y - 1, winW + 2, winH + 2);
      ctx.fillStyle = pal.trim;
      ctx.globalAlpha = 0.55;
      ctx.fillRect(x - 2, y + winH + 2, winW + 4, 2);
      ctx.globalAlpha = 1;
    }
  }

  // Ground-floor storefront glazing
  ctx.fillStyle = 'rgba(20,25,28,.88)';
  ctx.fillRect(0, H - bottom - 10, W, bottom + 10);
  for (let x = 6; x < W; x += 34) {
    const g = ctx.createLinearGradient(0, H - 32, 0, H);
    g.addColorStop(0, '#93b1b7');
    g.addColorStop(1, '#394d51');
    ctx.fillStyle = g;
    ctx.fillRect(x, H - 34, 27, 26);
    ctx.fillStyle = 'rgba(245,200,75,.55)';
    ctx.fillRect(x + 2, H - 38, 23, 3);
  }

  // Weathering near bottom and edges
  const grime = ctx.createLinearGradient(0, H * 0.7, 0, H);
  grime.addColorStop(0, 'rgba(20,20,18,0)');
  grime.addColorStop(1, 'rgba(20,20,18,.22)');
  ctx.fillStyle = grime;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,.1)';
  ctx.fillRect(0, 0, 2, H);
  ctx.fillStyle = 'rgba(0,0,0,.18)';
  ctx.fillRect(W - 3, 0, 3, H);

  const tex = canvasTexture(c);
  tex.anisotropy = 8;
  return tex;
}

export function makeRoofTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#76736d';
  ctx.fillRect(0, 0, 256, 256);
  noise(ctx, 256, 256, 5000, ['#5d5a55', '#8b8881', '#6c6963'], 2, 0.3);
  ctx.strokeStyle = 'rgba(45,44,41,.3)';
  ctx.lineWidth = 2;
  for (let x = 0; x < 256; x += 64) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke(); }
  for (let y = 0; y < 256; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke(); }
  return canvasTexture(c, { repeat: [2, 2] });
}

export function makeBillboardTexture(text, sub = 'LOS SANTOS', accent = '#f5c84b') {
  const c = makeCanvas(1024, 512);
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 1024, 512);
  g.addColorStop(0, '#111519');
  g.addColorStop(1, '#272d30');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 512);
  ctx.strokeStyle = 'rgba(255,255,255,.2)';
  ctx.lineWidth = 8;
  ctx.strokeRect(12, 12, 1000, 488);
  ctx.fillStyle = accent;
  ctx.fillRect(40, 40, 12, 432);
  ctx.fillStyle = '#f4efe3';
  ctx.font = '170px "Bebas Neue", Impact, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(text, 86, 250);
  ctx.fillStyle = accent;
  ctx.font = '44px "Bebas Neue", Impact, sans-serif';
  ctx.fillText(sub, 90, 318);
  ctx.fillStyle = 'rgba(255,255,255,.32)';
  ctx.font = '700 20px Inter, sans-serif';
  ctx.fillText('STREET HEAT  •  ONLY IN LOS SANTOS', 90, 388);
  ctx.fillStyle = 'rgba(255,255,255,.06)';
  for (let y = 0; y < 512; y += 4) ctx.fillRect(0, y, 1024, 1);
  return canvasTexture(c);
}

export function makeStoreSignTexture(text, bg = '#b53a32', fg = '#fff4d6') {
  const c = makeCanvas(512, 128);
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = 'rgba(0,0,0,.28)';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 504, 120);
  ctx.fillStyle = fg;
  ctx.font = '76px "Bebas Neue", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 68);
  return canvasTexture(c);
}

export function makeCloudTexture() {
  const c = makeCanvas(256, 128);
  const ctx = c.getContext('2d');
  for (let i = 0; i < 20; i++) {
    const x = 30 + Math.random() * 196;
    const y = 44 + Math.random() * 38;
    const r = 15 + Math.random() * 35;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,250,240,.28)');
    g.addColorStop(0.55, 'rgba(255,246,232,.12)');
    g.addColorStop(1, 'rgba(255,245,230,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return canvasTexture(c);
}

export function makeGlowTexture() {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.15, 'rgba(255,225,140,.8)');
  g.addColorStop(0.5, 'rgba(255,170,40,.18)');
  g.addColorStop(1, 'rgba(255,150,20,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return canvasTexture(c);
}

export function makeLensDustTexture() {
  const c = makeCanvas(64, 64);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,.8)');
  g.addColorStop(0.4, 'rgba(255,255,255,.18)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return canvasTexture(c);
}
