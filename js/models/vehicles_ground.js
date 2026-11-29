import * as THREE from 'three';
import {
  MAT, G, group, mesh, box, cyl, sphere, capsule, tube, shadow, makeWheel, decal, makeTreadTexture, makeMuzzle
} from './materials.js';

function turretBase(parent, y, z, ringR = 0.6) {
  const t = group(parent, 0, y, z);
  const ring = cyl(t, ringR, ringR + 0.06, 0.16, MAT.gunLight, 0, 0, 0, 18);
  ring.castShadow = true;
  return t;
}

function mg(parent, scale = 1) {
  const g = group(parent);
  box(g, 0.13 * scale, 0.14 * scale, 0.6 * scale, MAT.gun, 0, 0, -0.1);
  box(g, 0.1 * scale, 0.08 * scale, 0.22 * scale, MAT.gunLight, 0, 0.12, -0.05);
  box(g, 0.2 * scale, 0.2 * scale, 0.24 * scale, MAT.oliveDark, 0.19 * scale, -0.06, 0.02);
  const pivot = group(g, 0, 0.08, -0.28);
  cyl(pivot, 0.026 * scale, 0.026 * scale, 1.05 * scale, MAT.gun, 0, 0, -0.55 * scale, 8).rotation.x = Math.PI / 2;
  cyl(pivot, 0.045 * scale, 0.035 * scale, 0.12 * scale, MAT.gun, 0, 0, -1.05 * scale, 8).rotation.x = Math.PI / 2;
  const muzzle = makeMuzzle(pivot, 0, 0, -1.12 * scale);
  const shield = box(g, 0.95 * scale, 0.5 * scale, 0.05, MAT.oliveDark, 0, 0.16, 0.18);
  shield.rotation.x = -0.08;
  return { group: g, pivot, muzzle };
}

// ------------------------------------------------------------------
export function createHumvee() {
  const g = new THREE.Group();
  const bodyMat = MAT.tan, dark = MAT.tanDark, accent = MAT.oliveDark;
  box(g, 2.0, 0.35, 4.4, dark, 0, 0.72, 0);
  box(g, 2.05, 0.72, 3.9, bodyMat, 0, 1.18, 0.05);
  box(g, 1.92, 0.46, 1.25, bodyMat, 0, 1.35, -1.7);
  box(g, 1.98, 0.08, 1.3, dark, 0, 1.6, -1.7);
  box(g, 1.9, 0.92, 1.9, bodyMat, 0, 1.83, 0.45);
  box(g, 2.02, 0.09, 2.05, dark, 0, 2.32, 0.42);
  // windshield
  const ws = box(g, 1.68, 0.62, 0.06, MAT.glassDark, 0, 1.95, -0.5);
  ws.rotation.x = -0.24;
  box(g, 0.06, 0.75, 1.75, MAT.glassDark, -0.97, 1.9, 0.42);
  box(g, 0.06, 0.75, 1.75, MAT.glassDark, 0.97, 1.9, 0.42);
  // doors / seams
  box(g, 0.03, 0.62, 1.45, dark, -1.035, 1.2, 0.32);
  box(g, 0.03, 0.62, 1.45, dark, 1.035, 1.2, 0.32);
  box(g, 0.05, 0.5, 0.2, MAT.gun, -1.0, 1.55, -0.2);
  box(g, 0.05, 0.5, 0.2, MAT.gun, 1.0, 1.55, -0.2);
  // hood vents / grille
  for (let i = 0; i < 5; i++) box(g, 0.06, 0.24, 0.02, MAT.black, -0.6 + i * 0.3, 1.25, -2.31);
  box(g, 2.1, 0.18, 0.16, MAT.gun, 0, 0.92, -2.25);
  box(g, 0.7, 0.24, 0.12, MAT.gun, 0, 1.0, -2.3);
  // headlights
  for (const x of [-0.7, 0.7]) {
    const l = cyl(g, 0.11, 0.11, 0.05, MAT.emissiveAmber, x, 1.22, -2.32, 12);
    l.rotation.x = Math.PI / 2;
  }
  // fenders / flares
  for (const x of [-1.05, 1.05]) for (const z of [-1.35, 1.45]) {
    const f = box(g, 0.34, 0.1, 0.95, dark, x, 1.36, z);
    f.rotation.z = x < 0 ? 0.18 : -0.18;
  }
  // roof rack
  for (let i = 0; i < 3; i++) box(g, 1.8, 0.05, 0.05, MAT.gun, 0, 2.4, -0.3 + i * 0.7);
  box(g, 0.05, 0.06, 1.9, MAT.gun, -0.88, 2.4, 0.42);
  box(g, 0.05, 0.06, 1.9, MAT.gun, 0.88, 2.4, 0.42);
  // spare tire
  const spare = makeWheel(g, 0, 1.6, 2.18, 0.48, 0.3, false);
  spare.rotation.y = Math.PI / 2;
  // antenna
  const ant = cyl(g, 0.012, 0.008, 2.1, MAT.gun, 0.92, 3.3, 1.15, 5);
  ant.rotation.z = 0.12;
  // markings
  decal(g, 'MP', 0.55, 0.3, -1.04, 1.25, -0.7, -Math.PI / 2, '#e8d9b5');
  decal(g, '7', 0.3, 0.3, 1.04, 1.3, -1.0, Math.PI / 2, '#e8d9b5');
  decal(g, 'U.S. ARMY', 0.9, 0.18, 1.04, 1.05, 0.7, Math.PI / 2, '#c9b98e');
  // wheels
  const wheels = [];
  for (const x of [-1.12, 1.12]) for (const z of [-1.4, 1.45]) {
    const w = makeWheel(g, x, 0.55, z, 0.5, 0.36);
    w.userData.front = z < 0;
    wheels.push(w);
  }
  // turret
  const turret = turretBase(g, 2.42, 0.35, 0.62);
  box(turret, 0.72, 0.12, 0.72, MAT.oliveDark, 0, 0.1, 0);
  const gun = mg(turret, 1.0);
  gun.group.position.set(0, 0.2, -0.1);
  const ammo = box(turret, 0.32, 0.24, 0.32, MAT.oliveDark, 0.35, 0.22, 0.12);
  const tShield = box(turret, 1.0, 0.5, 0.05, MAT.oliveDark, 0, 0.32, 0.18);
  tShield.rotation.x = -0.1;
  box(turret, 0.06, 0.3, 0.06, MAT.gun, -0.4, 0.24, 0.1);

  shadow(g);
  return {
    type: 'humvee', name: 'M1151 HUMVEE', group: g, wheels, turret, barrelPivot: gun.pivot, muzzle: gun.muzzle,
    health: 520, maxHealth: 520, maxSpeed: 24, wheelRadius: 0.5, width: 2.3, length: 4.8, kind: 'ground',
    camHeight: 3.4, camDist: 8.5, fireRate: 0.09, auto: true, caliber: 'mg'
  };
}

// ------------------------------------------------------------------
export function createTank() {
  const g = new THREE.Group();
  const body = MAT.tan, dark = MAT.tanDark, acc = MAT.oliveDark;
  // lower hull
  box(g, 2.55, 0.65, 5.1, body, 0, 0.92, 0);
  box(g, 2.8, 0.48, 4.3, body, 0, 1.3, 0.12);
  const glacis = box(g, 2.78, 0.16, 1.4, body, 0, 1.28, -2.32);
  glacis.rotation.x = -0.52;
  box(g, 2.7, 0.14, 1.1, body, 0, 1.15, 2.38).rotation.x = 0.4;
  // side skirts
  for (const x of [-1.4, 1.4]) {
    box(g, 0.1, 0.55, 4.7, dark, x, 0.8, 0);
    box(g, 0.16, 0.14, 4.4, MAT.gun, x * 1.03, 0.46, 0);
  }
  // tracks
  const tex = makeTreadTexture();
  const trackMats = [];
  for (const x of [-1.28, 1.28]) {
    const tm = new THREE.MeshStandardMaterial({ map: tex.clone(), roughness: 0.95, metalness: 0.2 });
    tm.map.needsUpdate = true;
    trackMats.push(tm);
    const tr = box(g, 0.7, 0.82, 5.4, MAT.black, x, 0.55, 0);
    const side = mesh(new THREE.PlaneGeometry(5.15, 0.72), tm, x + (x < 0 ? -0.36 : 0.36), 0.56, 0);
    side.rotation.y = x < 0 ? -Math.PI / 2 : Math.PI / 2;
    for (let i = 0; i < 5; i++) {
      const wheel = makeWheel(g, x, 0.47, -1.95 + i * 0.98, 0.34, 0.24, false);
      wheel.userData.road = true;
    }
    box(g, 0.78, 0.1, 5.45, MAT.gun, x, 0.98, 0);
    box(g, 0.78, 0.1, 5.45, MAT.gun, x, 0.13, 0);
  }
  // fenders and stowage
  for (const x of [-1.28, 1.28]) {
    box(g, 0.8, 0.08, 3.2, body, x, 1.55, 0.2);
    for (let i = 0; i < 3; i++) box(g, 0.24, 0.22, 0.55, MAT.oliveDark, x, 1.68, -0.7 + i * 0.7);
  }
  box(g, 0.8, 0.22, 0.5, MAT.gun, 1.0, 1.62, 1.6);
  // turret
  const turret = turretBase(g, 1.7, 0.18, 1.05);
  box(turret, 2.05, 0.58, 2.55, body, 0, 0.3, 0.05);
  const front = box(turret, 1.85, 0.45, 1.2, body, 0, 0.36, -1.05);
  front.rotation.x = -0.12;
  box(turret, 1.6, 0.2, 1.4, dark, 0, 0.62, 0.1);
  // bustle rack
  box(turret, 1.7, 0.35, 0.55, MAT.gun, 0, 0.32, 1.45);
  for (let i = 0; i < 3; i++) box(turret, 0.35, 0.22, 0.35, MAT.oliveDark, -0.5 + i * 0.5, 0.55, 1.35);
  // barrel
  const barrelPivot = group(turret, 0, 0.34, -1.3);
  const recoilGroup = group(barrelPivot);
  const barrel = cyl(recoilGroup, 0.11, 0.13, 3.5, MAT.gun, 0, 0, -1.75, 14);
  barrel.rotation.x = Math.PI / 2;
  cyl(recoilGroup, 0.16, 0.16, 0.5, MAT.gunLight, 0, 0, -3.35, 12).rotation.x = Math.PI / 2;
  box(recoilGroup, 0.36, 0.3, 0.55, MAT.gun, 0, 0, -3.72);
  box(recoilGroup, 0.1, 0.12, 0.1, MAT.gun, 0, 0, -4.02);
  const muzzle = makeMuzzle(recoilGroup, 0, 0, -4.05);
  // coax / cupola
  box(turret, 0.42, 0.28, 0.5, MAT.oliveDark, 0.68, 0.72, -0.45);
  const coaxPivot = group(turret, 0.68, 0.78, -0.7);
  cyl(coaxPivot, 0.03, 0.03, 0.9, MAT.gun, 0, 0, -0.45, 6).rotation.x = Math.PI / 2;
  const cupola = cyl(turret, 0.3, 0.3, 0.24, MAT.oliveDark, -0.55, 0.72, 0.35, 12);
  box(turret, 0.5, 0.06, 0.5, MAT.gun, -0.55, 0.86, 0.35);
  const hatch = box(turret, 0.4, 0.05, 0.4, MAT.tanDark, -0.55, 0.88, 0.35);
  hatch.rotation.z = 0.1;
  const cupolaGun = mg(turret, 0.7);
  cupolaGun.group.position.set(-0.55, 0.9, 0.1);
  // smoke launchers
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const s = cyl(turret, 0.055, 0.055, 0.24, MAT.gun, side * 0.82, 0.55, -0.6 + i * 0.17, 6);
      s.rotation.x = Math.PI / 2;
      s.rotation.z = side * 0.35;
    }
  }
  // antennas
  for (const x of [-0.7, 0.9]) {
    const a = cyl(turret, 0.012, 0.007, 1.5, MAT.gun, x, 1.25, 0.9, 5);
    a.rotation.z = x * 0.06;
  }
  decal(turret, 'US ARMY', 0.9, 0.22, 1.04, 0.4, 0.2, Math.PI / 2, '#d9c79d');
  decal(g, '7-1', 0.5, 0.3, -1.47, 1.0, -1.7, -Math.PI / 2, '#e8d9b5');
  shadow(g);
  return {
    type: 'tank', name: 'M1A2 ABRAMS', group: g, wheels: [], turret, barrelPivot, recoilGroup, muzzle,
    trackMats, health: 1500, maxHealth: 1500, maxSpeed: 13, wheelRadius: 0.4, width: 3.2, length: 5.6, kind: 'ground',
    camHeight: 5.0, camDist: 11, fireRate: 2.4, caliber: 'cannon'
  };
}

// ------------------------------------------------------------------
export function createArmoredCar() {
  const g = new THREE.Group();
  const body = MAT.olive, dark = MAT.oliveDark;
  box(g, 2.0, 0.5, 4.5, dark, 0, 0.7, 0);
  const hull = box(g, 2.1, 0.75, 4.2, body, 0, 1.2, 0);
  const nose = box(g, 1.9, 0.4, 1.4, body, 0, 1.0, -2.1);
  nose.rotation.x = -0.42;
  box(g, 1.8, 0.55, 1.2, body, 0, 1.62, 0.4);
  const ws = box(g, 1.45, 0.5, 0.05, MAT.glassDark, 0, 1.68, -0.2);
  ws.rotation.x = -0.35;
  // side windows
  for (const x of [-0.91, 0.91]) box(g, 0.05, 0.35, 0.8, MAT.glassDark, x, 1.72, 0.45);
  box(g, 2.15, 0.1, 1.3, dark, 0, 1.93, 0.4);
  // wheels
  const wheels = [];
  for (const x of [-1.1, 1.1]) for (const z of [-1.45, 1.5]) {
    const w = makeWheel(g, x, 0.56, z, 0.55, 0.38);
    w.userData.front = z < 0;
    wheels.push(w);
  }
  // armor panels and details
  for (const x of [-1.08, 1.08]) {
    box(g, 0.12, 0.5, 3.3, dark, x, 1.12, 0);
    box(g, 0.05, 0.06, 1.4, MAT.gun, x * 1.04, 1.3, 0);
    for (let i = 0; i < 4; i++) box(g, 0.07, 0.15, 0.35, MAT.oliveDark, x * 1.05, 0.95, -1.3 + i * 0.8);
  }
  box(g, 2.1, 0.18, 0.2, MAT.gun, 0, 0.78, -2.3);
  box(g, 0.6, 0.3, 0.2, MAT.gun, 0, 1.0, -2.3);
  // headlights
  for (const x of [-0.7, 0.7]) {
    const l = cyl(g, 0.1, 0.1, 0.05, MAT.emissiveAmber, x, 1.18, -2.2, 12);
    l.rotation.x = Math.PI / 2;
  }
  // small turret
  const turret = turretBase(g, 1.95, 0.15, 0.7);
  box(turret, 1.05, 0.42, 1.1, body, 0, 0.18, 0);
  box(turret, 0.9, 0.28, 0.5, body, 0, 0.24, -0.68);
  const barrelPivot = group(turret, 0, 0.32, -0.8);
  const recoilGroup = group(barrelPivot);
  cyl(recoilGroup, 0.045, 0.055, 1.7, MAT.gun, 0, 0, -0.85, 10).rotation.x = Math.PI / 2;
  box(recoilGroup, 0.15, 0.15, 0.3, MAT.gun, 0, 0, -1.72);
  const muzzle = makeMuzzle(recoilGroup, 0, 0, -1.85);
  // missile pod
  box(turret, 0.35, 0.35, 0.9, MAT.oliveDark, 0.62, 0.3, 0.1);
  for (let i = 0; i < 2; i++) {
    const tubeM = cyl(turret, 0.08, 0.08, 0.95, MAT.gun, 0.62, 0.38, -0.32 - i * 0.001, 8);
    tubeM.rotation.x = Math.PI / 2;
  }
  // radar / antenna
  const ant = cyl(g, 0.01, 0.008, 1.8, MAT.gun, -0.9, 2.9, 1.6, 5);
  ant.rotation.z = -0.1;
  decal(g, 'RECON', 0.9, 0.2, 1.06, 1.3, 0.7, Math.PI / 2, '#cfc09a');
  shadow(g);
  return {
    type: 'armored', name: 'M1117 ARMORED CAR', group: g, wheels, turret, barrelPivot, recoilGroup, muzzle,
    health: 900, maxHealth: 900, maxSpeed: 22, wheelRadius: 0.55, width: 2.4, length: 4.8, kind: 'ground',
    camHeight: 3.8, camDist: 9, fireRate: 0.16, caliber: 'autocannon'
  };
}

// ------------------------------------------------------------------
export function createScoutCar() {
  const g = new THREE.Group();
  const body = MAT.tan, dark = MAT.tanDark;
  box(g, 1.9, 0.32, 4.0, dark, 0, 0.68, 0);
  box(g, 1.9, 0.55, 2.0, body, 0, 1.0, 0.5);
  box(g, 1.7, 0.4, 1.0, body, 0, 1.0, -1.3);
  const hood = box(g, 1.85, 0.22, 1.2, body, 0, 1.05, -1.6);
  // roll cage
  const cageMat = MAT.gun;
  tube(g, new THREE.Vector3(-0.88, 1.3, -0.4), new THREE.Vector3(-0.88, 2.1, -0.4), 0.045, cageMat);
  tube(g, new THREE.Vector3(0.88, 1.3, -0.4), new THREE.Vector3(0.88, 2.1, -0.4), 0.045, cageMat);
  tube(g, new THREE.Vector3(-0.88, 2.1, -0.4), new THREE.Vector3(0.88, 2.1, -0.4), 0.045, cageMat);
  tube(g, new THREE.Vector3(-0.88, 2.1, -0.4), new THREE.Vector3(-0.88, 2.0, 1.2), 0.045, cageMat);
  tube(g, new THREE.Vector3(0.88, 2.1, -0.4), new THREE.Vector3(0.88, 2.0, 1.2), 0.045, cageMat);
  tube(g, new THREE.Vector3(-0.88, 2.0, 1.2), new THREE.Vector3(0.88, 2.0, 1.2), 0.045, cageMat);
  tube(g, new THREE.Vector3(-0.88, 1.3, 1.2), new THREE.Vector3(-0.88, 2.0, 1.2), 0.045, cageMat);
  tube(g, new THREE.Vector3(0.88, 1.3, 1.2), new THREE.Vector3(0.88, 2.0, 1.2), 0.045, cageMat);
  // windshield frame
  box(g, 1.7, 0.06, 0.06, MAT.gun, 0, 1.95, -0.42);
  const ws = box(g, 1.55, 0.55, 0.04, MAT.glassDark, 0, 1.65, -0.5);
  ws.rotation.x = -0.2;
  // seats
  box(g, 0.55, 0.14, 0.55, MAT.oliveDark, -0.42, 1.18, 0.15);
  box(g, 0.55, 0.5, 0.12, MAT.oliveDark, -0.42, 1.45, 0.42);
  box(g, 0.55, 0.14, 0.55, MAT.oliveDark, 0.42, 1.18, 0.15);
  box(g, 0.55, 0.5, 0.12, MAT.oliveDark, 0.42, 1.45, 0.42);
  // dashboard / steering
  box(g, 1.5, 0.25, 0.25, MAT.gun, 0, 1.25, -0.6);
  const sw = mesh(new THREE.TorusGeometry(0.15, 0.025, 6, 12), MAT.gun, -0.42, 1.35, -0.4);
  sw.rotation.x = -0.5;
  // spare tire
  const spare = makeWheel(g, 0, 1.45, 1.95, 0.45, 0.26, false);
  spare.rotation.y = Math.PI / 2;
  // wheels
  const wheels = [];
  for (const x of [-1.02, 1.02]) for (const z of [-1.3, 1.35]) {
    const w = makeWheel(g, x, 0.53, z, 0.5, 0.34);
    w.userData.front = z < 0;
    wheels.push(w);
  }
  for (const x of [-1.04, 1.04]) {
    const f = box(g, 0.3, 0.08, 0.8, dark, x, 1.12, -1.3);
    f.rotation.z = x < 0 ? 0.2 : -0.2;
  }
  // mounted MG
  const turret = turretBase(g, 1.3, 1.15, 0.35);
  const mount = box(turret, 0.14, 0.9, 0.14, MAT.gun, 0, 0.4, 0);
  const gun = mg(turret, 0.85);
  gun.group.position.set(0, 0.95, 0);
  // headlights
  for (const x of [-0.68, 0.68]) {
    const l = cyl(g, 0.1, 0.1, 0.05, MAT.emissiveAmber, x, 1.02, -2.2, 12);
    l.rotation.x = Math.PI / 2;
  }
  decal(g, 'SCOUT', 0.8, 0.18, 1.0, 1.1, 0.9, Math.PI / 2, '#d9c79d');
  shadow(g);
  return {
    type: 'scout', name: 'M1165 SCOUT CAR', group: g, wheels, turret, barrelPivot: gun.pivot, muzzle: gun.muzzle,
    health: 380, maxHealth: 380, maxSpeed: 27, wheelRadius: 0.5, width: 2.1, length: 4.4, kind: 'ground',
    camHeight: 3.2, camDist: 8, fireRate: 0.1, caliber: 'mg'
  };
}

// ------------------------------------------------------------------
export function createBuggy() {
  const g = new THREE.Group();
  const tubeMat = MAT.gun;
  const frame = [
    [[-0.75, 0.9, -1.9], [-0.75, 0.9, 1.8]],
    [[0.75, 0.9, -1.9], [0.75, 0.9, 1.8]],
    [[-0.75, 0.9, -1.9], [0.75, 0.9, -1.9]],
    [[-0.75, 0.9, 1.8], [0.75, 0.9, 1.8]],
    [[-0.75, 0.9, -1.9], [-0.55, 1.55, -1.1]],
    [[0.75, 0.9, -1.9], [0.55, 1.55, -1.1]],
    [[-0.55, 1.55, -1.1], [0.55, 1.55, -1.1]],
    [[-0.75, 0.9, 0.4], [-0.6, 1.7, 0.7]],
    [[0.75, 0.9, 0.4], [0.6, 1.7, 0.7]],
    [[-0.6, 1.7, 0.7], [0.6, 1.7, 0.7]],
    [[-0.55, 1.55, -1.1], [-0.6, 1.7, 0.7]],
    [[0.55, 1.55, -1.1], [0.6, 1.7, 0.7]],
    [[-0.75, 0.9, 1.8], [-0.6, 1.7, 0.7]],
    [[0.75, 0.9, 1.8], [0.6, 1.7, 0.7]],
    [[-0.75, 0.9, 0.8], [0.75, 0.9, 0.8]]
  ];
  for (const [a, b] of frame) tube(g, new THREE.Vector3(...a), new THREE.Vector3(...b), 0.045, tubeMat, 8);
  // floor and panels
  box(g, 1.4, 0.08, 2.7, MAT.oliveDark, 0, 0.86, 0);
  box(g, 1.3, 0.3, 1.1, MAT.oliveDark, 0, 0.9, 1.1);
  box(g, 1.0, 0.28, 0.5, MAT.olive, 0, 0.92, -1.5);
  // engine
  box(g, 0.9, 0.5, 0.7, MAT.gun, 0, 1.15, 1.35);
  box(g, 0.7, 0.16, 0.5, MAT.gunLight, 0, 1.46, 1.35);
  for (let i = 0; i < 4; i++) cyl(g, 0.05, 0.05, 0.45, MAT.steel, -0.3 + i * 0.2, 1.55, 1.1, 6);
  // exhaust
  cyl(g, 0.07, 0.07, 0.7, MAT.gun, 0.55, 1.05, 1.8, 8).rotation.x = Math.PI / 2;
  // seats
  box(g, 0.5, 0.12, 0.5, MAT.black, -0.35, 1.08, 0.1);
  box(g, 0.5, 0.5, 0.12, MAT.black, -0.35, 1.32, 0.38);
  box(g, 0.5, 0.12, 0.5, MAT.black, 0.35, 1.08, 0.1);
  box(g, 0.5, 0.5, 0.12, MAT.black, 0.35, 1.32, 0.38);
  // steering
  const sw = mesh(new THREE.TorusGeometry(0.16, 0.025, 6, 12), MAT.gun, -0.35, 1.32, -0.28);
  sw.rotation.x = -0.6;
  // big wheels
  const wheels = [];
  for (const x of [-0.92, 0.92]) for (const z of [-1.45, 1.35]) {
    const w = makeWheel(g, x, 0.62, z, z > 0 ? 0.62 : 0.52, 0.4);
    w.userData.front = z < 0;
    wheels.push(w);
  }
  // suspension
  for (const x of [-0.8, 0.8]) for (const z of [-1.45, 1.35]) {
    tube(g, new THREE.Vector3(x * 0.8, 0.75, z), new THREE.Vector3(x, 0.62, z), 0.04, MAT.steel);
  }
  // mounted gun
  const turret = turretBase(g, 1.9, 0.3, 0.3);
  box(turret, 0.1, 0.7, 0.1, MAT.gun, 0, 0.3, 0);
  const gun = mg(turret, 0.75);
  gun.group.position.set(0, 0.7, 0);
  // headlights
  for (const x of [-0.4, 0.4]) {
    const l = cyl(g, 0.08, 0.08, 0.05, MAT.emissiveAmber, x, 1.0, -2.0, 10);
    l.rotation.x = Math.PI / 2;
  }
  shadow(g);
  return {
    type: 'buggy', name: 'MILITARY DUNE BUGGY', group: g, wheels, turret, barrelPivot: gun.pivot, muzzle: gun.muzzle,
    health: 260, maxHealth: 260, maxSpeed: 34, wheelRadius: 0.58, width: 2.1, length: 4.0, kind: 'ground',
    camHeight: 2.7, camDist: 7, fireRate: 0.1, caliber: 'mg'
  };
}
