import * as THREE from 'three';
import { MAT, group, mesh, box, cyl, sphere, capsule, tube, shadow, decal, makeTextTexture } from './materials.js';

function hescoTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#a88f63'; ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(70,62,42,.7)'; ctx.lineWidth = 2;
  for (let i = 0; i <= 128; i += 16) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 128); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(128, i); ctx.stroke();
  }
  for (let i = 0; i < 300; i++) {
    ctx.fillStyle = `rgba(${120 + Math.random() * 50},${100 + Math.random() * 40},${60 + Math.random() * 30},.3)`;
    ctx.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 1);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createSandbagWall(length = 4, rows = 3) {
  const g = new THREE.Group();
  const mat = MAT.sand;
  const bagGeo = new THREE.CapsuleGeometry(0.22, 0.5, 4, 8);
  for (let r = 0; r < rows; r++) {
    const count = Math.floor(length / 0.7) + 1;
    for (let i = 0; i < count; i++) {
      const m = mesh(bagGeo, mat, -length / 2 + i * 0.7 + (r % 2) * 0.35, 0.22 + r * 0.38, (Math.random() - 0.5) * 0.12, g);
      m.rotation.z = Math.PI / 2;
      m.rotation.y = (Math.random() - 0.5) * 0.16;
      m.scale.set(1, 1 + Math.random() * 0.08, 1);
    }
  }
  shadow(g);
  return g;
}

export function createHesco(length = 4, height = 1.5) {
  const g = new THREE.Group();
  const tex = hescoTexture();
  const mat = new THREE.MeshStandardMaterial({ map: tex, color: 0xc0a876, roughness: 0.95, metalness: 0.05 });
  const m = box(g, length, height, 0.9, mat, 0, height / 2, 0);
  for (let i = 0; i <= length; i += 1) {
    box(g, 0.06, height, 0.94, MAT.gun, -length / 2 + i, height / 2, 0);
  }
  box(g, length, 0.06, 0.94, MAT.gun, 0, height, 0);
  shadow(g);
  return g;
}

export function createCrate(size = 1) {
  const g = new THREE.Group();
  const w = 0.9 * size, h = 0.7 * size, d = 0.9 * size;
  box(g, w, h, d, MAT.wood, 0, h / 2, 0);
  for (const y of [0.1, h - 0.1]) {
    box(g, w + 0.04, 0.08, d + 0.04, MAT.tanDark, 0, y, 0);
  }
  box(g, w + 0.02, 0.06, d + 0.02, MAT.tanDark, 0, h / 2, 0);
  decal(g, 'AMMO', w * 0.6, h * 0.4, 0, h / 2, d / 2 + 0.01, 0, '#2b2a22');
  shadow(g);
  return g;
}

export function createBarrel(color = 'olive') {
  const g = new THREE.Group();
  const mat = color === 'red' ? MAT.red : color === 'rust' ? MAT.tanDark : MAT.olive;
  const b = cyl(g, 0.32, 0.32, 0.95, mat, 0, 0.48, 0, 16);
  for (const y of [0.2, 0.48, 0.76]) {
    const r = cyl(g, 0.345, 0.345, 0.055, MAT.gun, 0, y, 0, 16);
  }
  cyl(g, 0.3, 0.3, 0.03, MAT.gun, 0, 0.96, 0, 16);
  if (color === 'red') {
    box(g, 0.42, 0.16, 0.02, MAT.tanLight, 0, 0.58, 0.325);
    decal(g, 'FUEL', 0.3, 0.1, 0, 0.58, 0.34, 0, '#22251b');
  }
  shadow(g);
  return g;
}

export function createTent(width = 4, depth = 5, color = 'tan') {
  const g = new THREE.Group();
  const mat = color === 'green' ? MAT.canvasGreen : MAT.canvas;
  const half = width / 2, height = 1.9;
  for (const side of [-1, 1]) {
    const roof = box(g, width / 2 + 0.1, 0.06, depth, mat, side * width / 4, height / 2, 0);
    roof.rotation.z = side * -0.55;
    roof.position.y = height / 2 + 0.25;
  }
  // end walls
  for (const z of [-depth / 2, depth / 2]) {
    const tri = new THREE.Shape();
    tri.moveTo(-half, 0); tri.lineTo(half, 0); tri.lineTo(0, height); tri.closePath();
    const geo = new THREE.ShapeGeometry(tri);
    const m = mesh(geo, mat, 0, 0.02, z, g);
    m.castShadow = true;
    if (z > 0) m.rotation.y = Math.PI;
  }
  box(g, 0.12, height, 0.12, MAT.gun, 0, height / 2, 0);
  // entrance flap
  const flap = box(g, 1.1, 1.25, 0.04, MAT.tanDark, 0, 0.65, -depth / 2 - 0.01);
  flap.rotation.z = 0.05;
  // ropes
  for (const x of [-half, half]) for (const z of [-depth / 2, depth / 2]) {
    const rope = cyl(g, 0.008, 0.008, 1.3, MAT.tanLight, x, 0.65, z, 4);
    rope.rotation.z = x < 0 ? -0.5 : 0.5;
  }
  shadow(g);
  return g;
}

export function createWatchtower() {
  const g = new THREE.Group();
  const H = 5.2;
  for (const x of [-1.2, 1.2]) for (const z of [-1.2, 1.2]) {
    const leg = box(g, 0.16, H, 0.16, MAT.wood, x, H / 2, z);
    leg.rotation.x = z * 0.015;
  }
  // cross braces
  for (const y of [1.2, 2.6, 4.0]) {
    box(g, 2.5, 0.08, 0.08, MAT.wood, 0, y, -1.2);
    box(g, 2.5, 0.08, 0.08, MAT.wood, 0, y, 1.2);
    box(g, 0.08, 0.08, 2.5, MAT.wood, -1.2, y, 0);
    box(g, 0.08, 0.08, 2.5, MAT.wood, 1.2, y, 0);
  }
  // platform
  box(g, 3.1, 0.2, 3.1, MAT.wood, 0, H, 0);
  // railings
  for (const [x, z, w, d] of [[0, -1.5, 3.0, 0.08], [0, 1.5, 3.0, 0.08], [-1.5, 0, 0.08, 3.0], [1.5, 0, 0.08, 3.0]]) {
    box(g, w, 0.1, d, MAT.wood, x, H + 0.95, z);
    box(g, w, 0.1, d, MAT.wood, x, H + 0.5, z);
  }
  // roof
  const roof = box(g, 3.6, 0.08, 3.6, MAT.oliveDark, 0, H + 2.25, 0);
  roof.rotation.z = 0.04;
  for (const x of [-1.6, 1.6]) for (const z of [-1.6, 1.6]) {
    cyl(g, 0.045, 0.045, 1.4, MAT.wood, x, H + 1.55, z, 5);
  }
  // sandbags on platform
  const bags = createSandbagWall(2.6, 2);
  bags.position.set(0, H + 0.1, 1.25);
  g.add(bags);
  // ladder
  for (let i = 0; i < 8; i++) box(g, 0.7, 0.05, 0.05, MAT.wood, 0, 0.6 + i * 0.55, -1.35);
  for (const x of [-0.36, 0.36]) box(g, 0.06, H, 0.06, MAT.wood, x, H / 2, -1.35);
  // searchlight
  const light = cyl(g, 0.2, 0.24, 0.35, MAT.gun, 0.8, H + 1.15, -0.8, 10);
  light.rotation.x = Math.PI / 2;
  const lens = cyl(g, 0.18, 0.18, 0.02, MAT.emissiveAmber, 0.8, H + 1.15, -1.0, 10);
  lens.rotation.x = Math.PI / 2;
  shadow(g);
  return g;
}

export function createTarget() {
  const g = new THREE.Group();
  const standMat = MAT.gun;
  box(g, 0.1, 1.4, 0.1, standMat, -0.45, 0.7, 0);
  box(g, 0.1, 1.4, 0.1, standMat, 0.45, 0.7, 0);
  box(g, 1.1, 0.1, 0.1, standMat, 0, 1.3, 0);
  const plate = box(g, 0.75, 1.0, 0.08, MAT.steel, 0, 1.1, 0);
  const center = cyl(g, 0.15, 0.15, 0.02, MAT.redBright, 0, 1.25, 0.05, 14);
  center.rotation.x = Math.PI / 2;
  const center2 = cyl(g, 0.08, 0.08, 0.02, MAT.tanLight, 0, 1.25, 0.06, 14);
  center2.rotation.x = Math.PI / 2;
  shadow(g);
  return g;
}

export function createFlag(text = 'INFINITY', color = '#c9a25a') {
  const g = new THREE.Group();
  const pole = cyl(g, 0.035, 0.045, 5.5, MAT.gun, 0, 2.75, 0, 8);
  const c = document.createElement('canvas');
  c.width = 256; c.height = 160;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1d2118'; ctx.fillRect(0, 0, 256, 160);
  ctx.fillStyle = color; ctx.fillRect(0, 0, 256, 12);
  ctx.fillRect(0, 148, 256, 12);
  ctx.fillStyle = '#e8d9b5';
  ctx.font = 'bold 38px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(text, 128, 82);
  ctx.font = 'bold 16px monospace';
  ctx.fillStyle = '#9a8a63';
  ctx.fillText('SECTOR 7', 128, 110);
  ctx.beginPath();
  ctx.arc(128, 62, 42, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(201,162,90,.4)'; ctx.lineWidth = 2; ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.95 });
  const flag = mesh(new THREE.PlaneGeometry(1.8, 1.1, 10, 4), mat, 0.92, 4.7, 0, g);
  flag.castShadow = true;
  flag.userData.wave = true;
  // base
  cyl(g, 0.4, 0.5, 0.2, MAT.gun, 0, 0.1, 0, 10);
  shadow(g);
  return g;
}

export function createRock(scale = 1) {
  const g = new THREE.Group();
  const geo = new THREE.DodecahedronGeometry(0.6 * scale, 0);
  const m = mesh(geo, MAT.sand, 0, 0.3 * scale, 0, g);
  m.scale.set(1.4, 0.7, 1.1);
  m.rotation.set(Math.random(), Math.random(), Math.random());
  const m2 = mesh(geo, MAT.tanDark, 0.4 * scale, 0.15 * scale, 0.2 * scale, g);
  m2.scale.set(0.6, 0.5, 0.5);
  shadow(g);
  return g;
}

export function createShrub(scale = 1) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x4d4a2c, roughness: 1, metalness: 0 });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const stem = cyl(g, 0.01, 0.025, 0.6 * scale, mat, Math.cos(a) * 0.12 * scale, 0.3 * scale, Math.sin(a) * 0.12 * scale, 4);
    stem.rotation.z = Math.cos(a) * 0.45;
    stem.rotation.x = Math.sin(a) * 0.45;
  }
  sphere(g, 0.22 * scale, mat, 0, 0.36 * scale, 0, 6).scale.y = 0.6;
  shadow(g);
  return g;
}

export function createFuelTank() {
  const g = new THREE.Group();
  const tank = cyl(g, 0.75, 0.75, 3.2, MAT.olive, 0, 0.95, 0, 16);
  tank.rotation.z = Math.PI / 2;
  for (const x of [-1.0, 1.0]) {
    const saddle = box(g, 0.25, 0.55, 1.4, MAT.gun, x, 0.42, 0);
  }
  for (const x of [-1.6, 1.6]) {
    cyl(g, 0.76, 0.76, 0.08, MAT.gun, x, 0.95, 0, 16).rotation.z = Math.PI / 2;
  }
  decal(g, 'FUEL', 0.9, 0.28, 0, 1.1, 0.76, 0, '#e8d9b5');
  cyl(g, 0.06, 0.06, 0.3, MAT.gun, 0.6, 1.65, 0, 6);
  shadow(g);
  return g;
}

export function createTireStack() {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const t = mesh(new THREE.TorusGeometry(0.45, 0.17, 8, 16), MAT.rubber, (Math.random() - 0.5) * 0.1, 0.2 + i * 0.32, (Math.random() - 0.5) * 0.1, g);
    t.rotation.x = Math.PI / 2;
    t.rotation.z = Math.random() * 0.2;
  }
  shadow(g);
  return g;
}

export function createJerseyBarrier() {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(-0.4, 0); shape.lineTo(0.4, 0); shape.lineTo(0.28, 0.35); shape.lineTo(0.16, 0.95); shape.lineTo(-0.16, 0.95); shape.lineTo(-0.28, 0.35); shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 2.4, bevelEnabled: false });
  const m = mesh(geo, MAT.sandLight, 0, 0, -1.2, g);
  decal(g, '7', 0.5, 0.4, 0.41, 0.55, 0, Math.PI / 2, '#7a6b4a');
  shadow(g);
  return g;
}

export function createAmmoBox() {
  const g = new THREE.Group();
  box(g, 0.6, 0.28, 0.32, MAT.oliveDark, 0, 0.14, 0);
  box(g, 0.64, 0.05, 0.36, MAT.olive, 0, 0.3, 0);
  box(g, 0.1, 0.06, 0.1, MAT.gun, 0, 0.34, 0);
  decal(g, '5.56', 0.28, 0.12, 0.31, 0.16, 0, Math.PI / 2, '#d6c79e');
  shadow(g);
  return g;
}

export function createConcertina(length = 6) {
  const g = new THREE.Group();
  const mat = MAT.steel;
  for (let i = 0; i < length * 3; i++) {
    const t = mesh(new THREE.TorusGeometry(0.35, 0.012, 4, 10), mat, 0, 0.35, -length / 2 + i * 0.34, g);
    t.rotation.y = Math.PI / 2;
    t.rotation.x = i % 2 ? 0.3 : -0.3;
  }
  for (const z of [-length / 2, length / 2]) box(g, 0.05, 0.7, 0.05, mat, 0, 0.35, z);
  shadow(g);
  return g;
}
