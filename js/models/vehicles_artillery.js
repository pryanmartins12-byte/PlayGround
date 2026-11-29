import * as THREE from 'three';
import {
  MAT, group, mesh, box, cyl, sphere, capsule, tube, shadow, makeWheel, decal, makeMuzzle
} from './materials.js';

function truckBase(g, wheels, bodyMat = MAT.olive, dark = MAT.oliveDark) {
  box(g, 2.2, 0.4, 6.2, dark, 0, 0.8, 0);
  box(g, 2.25, 0.55, 2.0, bodyMat, 0, 1.2, -1.9);
  box(g, 2.0, 1.0, 1.9, bodyMat, 0, 1.75, -1.75);
  const ws = box(g, 1.7, 0.6, 0.06, MAT.glassDark, 0, 1.85, -2.72);
  ws.rotation.x = -0.18;
  box(g, 2.1, 0.1, 2.0, dark, 0, 2.28, -1.75);
  box(g, 2.3, 0.16, 0.2, MAT.gun, 0, 0.9, -3.1);
  for (const x of [-0.7, 0.7]) {
    const l = cyl(g, 0.1, 0.1, 0.05, MAT.emissiveAmber, x, 1.22, -3.08, 10);
    l.rotation.x = Math.PI / 2;
  }
  // bed
  box(g, 2.25, 0.18, 3.4, dark, 0, 1.02, 1.3);
  for (const x of [-1.1, 1.1]) box(g, 0.1, 0.5, 3.4, bodyMat, x, 1.25, 1.3);
  box(g, 2.25, 0.5, 0.1, bodyMat, 0, 1.25, 2.95);
  for (const x of [-1.12, 1.12]) for (const z of [-2.1, 1.2, 2.35]) {
    const w = makeWheel(g, x, 0.58, z, 0.55, 0.4);
    w.userData.front = z < -1.5;
    wheels.push(w);
  }
  return { bedY: 1.1 };
}

// ------------------------------------------------------------------
export function createRocketArtillery() {
  const g = new THREE.Group();
  const wheels = [];
  truckBase(g, wheels, MAT.tan, MAT.tanDark);
  // cab armor
  box(g, 2.15, 0.5, 1.2, MAT.tanDark, 0, 2.15, -1.2);
  // launcher turret
  const turret = group(g, 0, 1.25, 1.5);
  const base = cyl(turret, 0.9, 0.95, 0.22, MAT.gun, 0, 0.1, 0, 16);
  const cradle = group(turret, 0, 0.45, 0);
  box(cradle, 0.5, 0.35, 0.6, MAT.gun, -0.9, 0, 0);
  box(cradle, 0.5, 0.35, 0.6, MAT.gun, 0.9, 0, 0);
  const pod = group(cradle, 0, 0.3, 0);
  box(pod, 2.0, 0.9, 2.6, MAT.oliveDark, 0, 0, 0);
  box(pod, 2.08, 0.16, 2.66, MAT.olive, 0, 0.45, 0);
  box(pod, 2.08, 0.16, 2.66, MAT.olive, 0, -0.45, 0);
  // rocket tubes
  const tubeEnds = [];
  for (const y of [-0.25, 0.25]) for (const x of [-0.65, 0, 0.65]) {
    const t = cyl(pod, 0.16, 0.16, 2.6, MAT.gun, x, y, 0, 10);
    t.rotation.x = Math.PI / 2;
    const hole = cyl(pod, 0.13, 0.13, 0.05, MAT.black, x, y, -1.32, 10);
    hole.rotation.x = Math.PI / 2;
    tubeEnds.push(new THREE.Vector3(x, y, -1.35));
  }
  // elevation actuator
  const act = cyl(turret, 0.08, 0.08, 1.4, MAT.steel, 0, 0.7, 1.1, 8);
  act.rotation.x = 0.5;
  const muzzle = makeMuzzle(pod, 0, 0, -1.5);
  const barrelPivot = cradle;
  // cab roof hatch
  box(g, 0.5, 0.1, 0.5, MAT.oliveDark, 0, 2.35, -1.2);
  const ant = cyl(g, 0.01, 0.008, 2.0, MAT.gun, -1.0, 3.2, 0.6, 5);
  ant.rotation.z = -0.08;
  decal(g, 'MLRS', 1.0, 0.25, 1.16, 1.6, 1.6, Math.PI / 2, '#e8d9b5');
  shadow(g);
  return {
    type: 'rocket', name: 'M142 HIMARS', group: g, wheels, turret, barrelPivot, muzzle, tubeEnds,
    health: 800, maxHealth: 800, maxSpeed: 20, wheelRadius: 0.55, width: 2.5, length: 6.8, kind: 'ground',
    camHeight: 4.2, camDist: 11, fireRate: 0.22, caliber: 'rocket', salvo: true
  };
}

// ------------------------------------------------------------------
export function createAntiAir() {
  const g = new THREE.Group();
  const wheels = [];
  truckBase(g, wheels, MAT.olive, MAT.oliveDark);
  // turret
  const turret = group(g, 0, 1.3, 1.35);
  cyl(turret, 1.0, 1.05, 0.2, MAT.gun, 0, 0.1, 0, 18);
  box(turret, 1.5, 0.5, 1.6, MAT.oliveDark, 0, 0.42, 0);
  box(turret, 1.2, 0.45, 0.5, MAT.olive, 0, 0.7, 0.4);
  const barrelPivot = group(turret, 0, 0.7, -0.35);
  const recoilGroup = group(barrelPivot);
  for (const x of [-0.2, 0.2]) {
    cyl(recoilGroup, 0.055, 0.07, 2.2, MAT.gun, x, 0, -1.0, 10).rotation.x = Math.PI / 2;
    cyl(recoilGroup, 0.09, 0.09, 0.28, MAT.gun, x, 0, -2.1, 8).rotation.x = Math.PI / 2;
  }
  const muzzle = makeMuzzle(recoilGroup, 0, 0, -2.28);
  // radar dish
  const radar = group(turret, 0, 1.25, 0.3);
  const dish = mesh(new THREE.SphereGeometry(0.48, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.34), MAT.oliveLight, 0, 0, 0, radar);
  dish.scale.set(1, 0.7, 1);
  dish.rotation.x = Math.PI;
  const strut = cyl(radar, 0.035, 0.035, 0.6, MAT.gun, 0, -0.3, 0, 6);
  // side ammo boxes
  for (const x of [-0.8, 0.8]) box(turret, 0.4, 0.35, 0.6, MAT.oliveDark, x, 0.55, 0.1);
  // stabilizer legs
  for (const x of [-1.15, 1.15]) for (const z of [0.2, 2.4]) {
    const leg = cyl(g, 0.06, 0.08, 0.9, MAT.gun, x, 0.5, z, 6);
    leg.rotation.z = x < 0 ? 0.25 : -0.25;
    box(g, 0.3, 0.08, 0.3, MAT.gun, x * 1.15, 0.06, z);
  }
  decal(g, 'AA', 0.55, 0.3, 1.16, 1.7, 1.2, Math.PI / 2, '#e8d9b5');
  shadow(g);
  return {
    type: 'antiair', name: 'SGT YORK ANTI-AIR', group: g, wheels, turret, barrelPivot, recoilGroup, muzzle, radar,
    health: 650, maxHealth: 650, maxSpeed: 18, wheelRadius: 0.55, width: 2.5, length: 6.8, kind: 'ground',
    camHeight: 4.2, camDist: 10, fireRate: 0.09, caliber: 'aa', auto: true
  };
}

// ------------------------------------------------------------------
export function createAntiTankGun() {
  const g = new THREE.Group();
  const turret = group(g, 0, 0, 0);
  // carriage / axle
  box(turret, 1.6, 0.35, 1.0, MAT.oliveDark, 0, 0.75, 0);
  // split trails
  for (const side of [-1, 1]) {
    const trail = box(turret, 0.2, 0.18, 2.8, MAT.olive, side * 0.42, 0.5, 1.45);
    trail.rotation.y = side * 0.2;
    trail.rotation.x = -0.08;
    box(turret, 0.22, 0.16, 0.5, MAT.gun, side * 0.55, 0.1, 2.75);
  }
  // wheels
  const wheels = [];
  for (const x of [-0.95, 0.95]) {
    const w = makeWheel(turret, x, 0.55, 0.1, 0.55, 0.24);
    wheels.push(w);
  }
  // shield
  const shield = box(turret, 1.7, 1.0, 0.08, MAT.olive, 0, 1.2, -0.55);
  shield.rotation.x = -0.08;
  box(turret, 1.5, 0.1, 0.2, MAT.oliveDark, 0, 1.68, -0.6);
  // mount
  const barrelPivot = group(turret, 0, 1.15, -0.35);
  const recoilGroup = group(barrelPivot);
  box(recoilGroup, 0.3, 0.3, 0.7, MAT.gun, 0, 0, -0.2);
  const barrel = cyl(recoilGroup, 0.075, 0.1, 3.1, MAT.gun, 0, 0, -2.0, 12);
  barrel.rotation.x = Math.PI / 2;
  box(recoilGroup, 0.25, 0.2, 0.35, MAT.gun, 0, 0, -3.45);
  const muzzle = makeMuzzle(recoilGroup, 0, 0, -3.65);
  // sight
  box(turret, 0.18, 0.25, 0.2, MAT.gun, 0.65, 1.4, -0.35);
  // ammo crate
  box(turret, 0.6, 0.35, 0.45, MAT.oliveDark, -0.95, 0.55, 0.8);
  decal(turret, 'AT', 0.45, 0.3, 0.86, 1.3, -0.54, 0, '#e8d9b5');
  shadow(g);
  return {
    type: 'antitank', name: 'M777 ANTI-TANK GUN', group: g, wheels, turret, barrelPivot, recoilGroup, muzzle,
    health: 300, maxHealth: 300, maxSpeed: 0, wheelRadius: 0.55, width: 2.2, length: 4.6, kind: 'static',
    camHeight: 2.5, camDist: 7, fireRate: 2.2, caliber: 'antitank'
  };
}

// ------------------------------------------------------------------
export function createArtillery() {
  const g = new THREE.Group();
  const turret = group(g, 0, 0, 0);
  box(turret, 2.0, 0.4, 1.3, MAT.oliveDark, 0, 0.8, 0);
  // trails
  for (const side of [-1, 1]) {
    const trail = box(turret, 0.28, 0.24, 4.2, MAT.olive, side * 0.55, 0.45, 2.2);
    trail.rotation.y = side * 0.16;
    trail.rotation.x = -0.05;
    box(turret, 0.5, 0.12, 0.7, MAT.gun, side * 0.8, 0.08, 4.1);
    box(turret, 0.18, 0.2, 0.18, MAT.gun, side * 0.8, 0.5, 4.1);
  }
  // wheels
  const wheels = [];
  for (const x of [-1.15, 1.15]) {
    const w = makeWheel(turret, x, 0.7, -0.2, 0.7, 0.32);
    wheels.push(w);
  }
  // carriage / recoil sled
  box(turret, 1.3, 0.55, 1.6, MAT.oliveDark, 0, 1.15, 0);
  const shield = box(turret, 2.0, 1.25, 0.1, MAT.olive, 0, 1.65, -0.85);
  shield.rotation.x = -0.12;
  box(turret, 1.7, 0.12, 0.3, MAT.oliveDark, 0, 2.3, -0.95);
  // barrel
  const barrelPivot = group(turret, 0, 1.65, -0.5);
  const recoilGroup = group(barrelPivot);
  box(recoilGroup, 0.55, 0.55, 1.4, MAT.gun, 0, 0, -0.3);
  const barrel = cyl(recoilGroup, 0.12, 0.16, 4.4, MAT.gun, 0, 0.05, -3.0, 14);
  barrel.rotation.x = Math.PI / 2;
  cyl(recoilGroup, 0.2, 0.2, 0.6, MAT.gunLight, 0, 0.05, -4.7, 12).rotation.x = Math.PI / 2;
  const brake = box(recoilGroup, 0.45, 0.4, 0.7, MAT.gun, 0, 0.05, -5.2);
  for (let i = 0; i < 3; i++) box(recoilGroup, 0.48, 0.08, 0.12, MAT.black, 0, 0.05, -5.0 - i * 0.16);
  const muzzle = makeMuzzle(recoilGroup, 0, 0.05, -5.55);
  // gunner seats / details
  box(turret, 0.35, 0.15, 0.35, MAT.oliveDark, -0.8, 1.15, 0.7);
  box(turret, 0.35, 0.15, 0.35, MAT.oliveDark, 0.8, 1.15, 0.7);
  box(turret, 0.5, 0.4, 0.5, MAT.oliveDark, 1.0, 0.9, 0.8);
  decal(turret, 'FIRE', 0.6, 0.25, 0.95, 1.7, -0.84, 0, '#e8d9b5');
  shadow(g);
  return {
    type: 'artillery', name: 'M777 HOWITZER', group: g, wheels, turret, barrelPivot, recoilGroup, muzzle,
    health: 360, maxHealth: 360, maxSpeed: 0, wheelRadius: 0.7, width: 2.6, length: 6.5, kind: 'static',
    camHeight: 2.8, camDist: 8, fireRate: 3.2, caliber: 'artillery'
  };
}

// ------------------------------------------------------------------
export function createMortar() {
  const g = new THREE.Group();
  const turret = group(g, 0, 0, 0);
  // baseplate
  const base = cyl(turret, 0.75, 0.8, 0.14, MAT.oliveDark, 0, 0.08, 0, 18);
  base.scale.z = 1.2;
  // bipod
  for (const side of [-1, 1]) {
    const leg = cyl(turret, 0.035, 0.045, 1.2, MAT.gun, side * 0.32, 0.65, 0.2, 6);
    leg.rotation.z = side * 0.3;
    leg.rotation.x = 0.18;
  }
  // tube
  const barrelPivot = group(turret, 0, 0.8, 0);
  const recoilGroup = group(barrelPivot);
  const tubeMesh = cyl(recoilGroup, 0.11, 0.13, 1.6, MAT.gun, 0, 0.7, 0, 12);
  tubeMesh.rotation.x = -0.28;
  const collar = cyl(recoilGroup, 0.15, 0.15, 0.14, MAT.gunLight, 0, 1.48, -0.42, 12);
  collar.rotation.x = -0.28;
  const muzzle = makeMuzzle(recoilGroup, 0, 1.52, -0.46);
  // sight / traverse
  box(turret, 0.16, 0.25, 0.2, MAT.gun, 0.3, 0.95, -0.1);
  cyl(turret, 0.05, 0.05, 0.5, MAT.gun, 0, 0.4, 0.15, 6).rotation.z = 0.5;
  // ammo crate and shells
  box(turret, 0.7, 0.4, 0.5, MAT.oliveDark, 0.85, 0.25, 0.4);
  for (let i = 0; i < 3; i++) {
    const s = cyl(turret, 0.04, 0.05, 0.45, MAT.oliveLight, 0.7 + i * 0.16, 0.5, 0.35, 8);
    s.rotation.z = 0.15;
  }
  decal(turret, '60MM', 0.4, 0.2, 0.85, 0.3, 0.16, 0, '#e8d9b5');
  shadow(g);
  return {
    type: 'mortar', name: 'M224 60MM MORTAR', group: g, wheels: [], turret, barrelPivot, recoilGroup, muzzle,
    health: 220, maxHealth: 220, maxSpeed: 0, wheelRadius: 0.3, width: 1.8, length: 1.8, kind: 'static',
    camHeight: 2.2, camDist: 6, fireRate: 1.1, caliber: 'mortar'
  };
}
