import * as THREE from 'three';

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
