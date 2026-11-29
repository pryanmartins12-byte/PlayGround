import * as THREE from 'three';
import { MAT, group, mesh, box, cyl, sphere, tube, shadow, makeMuzzle } from './materials.js';

function glovedHand(parent, x, y, z, rot = 0) {
  const h = group(parent, x, y, z);
  box(h, 0.075, 0.1, 0.13, MAT.black, 0, 0, 0);
  box(h, 0.06, 0.055, 0.09, MAT.oliveDark, 0, 0.055, 0.02);
  const arm = group(parent, x * 1.3, y - 0.16, z + 0.26);
  arm.rotation.x = rot;
  const sleeve = cyl(arm, 0.065, 0.075, 0.36, MAT.olive, 0, -0.15, 0, 8);
  sleeve.rotation.x = Math.PI / 2;
  return h;
}

function m4() {
  const g = new THREE.Group();
  box(g, 0.075, 0.11, 0.46, MAT.gun, 0, 0, 0);
  box(g, 0.082, 0.045, 0.34, MAT.gunLight, 0, 0.075, -0.02);
  box(g, 0.07, 0.07, 0.24, MAT.oliveDark, 0, 0.0, -0.33);
  // rail
  for (let i = 0; i < 6; i++) box(g, 0.075, 0.018, 0.018, MAT.gun, 0, 0.105, -0.1 - i * 0.045);
  // barrel
  const barrel = cyl(g, 0.014, 0.014, 0.42, MAT.gun, 0, 0.015, -0.57, 8);
  barrel.rotation.x = Math.PI / 2;
  cyl(g, 0.026, 0.026, 0.1, MAT.gun, 0, 0.015, -0.78, 8).rotation.x = Math.PI / 2;
  // stock
  box(g, 0.06, 0.1, 0.22, MAT.oliveDark, 0, 0.0, 0.33);
  box(g, 0.07, 0.15, 0.04, MAT.rubber, 0, 0.0, 0.45);
  // grip / mag
  const grip = box(g, 0.06, 0.16, 0.09, MAT.gun, 0, -0.12, 0.12);
  grip.rotation.x = 0.28;
  const mag = box(g, 0.06, 0.19, 0.11, MAT.oliveDark, 0, -0.13, -0.08);
  mag.rotation.x = 0.2;
  // optic
  box(g, 0.05, 0.045, 0.16, MAT.gun, 0, 0.115, -0.02);
  const lens = cyl(g, 0.024, 0.024, 0.02, new THREE.MeshBasicMaterial({ color: 0x171d1c }), 0, 0.135, -0.11, 10);
  lens.rotation.x = Math.PI / 2;
  // flashlight
  const fl = cyl(g, 0.03, 0.03, 0.12, MAT.gun, 0.06, 0.0, -0.48, 8);
  fl.rotation.x = Math.PI / 2;
  // hands
  glovedHand(g, 0.0, -0.1, 0.1, 0.2);
  glovedHand(g, 0.02, -0.06, -0.28, -0.1);
  const muzzle = makeMuzzle(g, 0, 0.015, -0.85);
  return { group: g, muzzle, barrel };
}

function sniper() {
  const g = new THREE.Group();
  box(g, 0.075, 0.12, 0.62, MAT.gun, 0, 0, 0);
  box(g, 0.085, 0.05, 0.42, MAT.gunLight, 0, 0.08, 0);
  box(g, 0.08, 0.08, 0.3, MAT.oliveDark, 0, 0.0, -0.44);
  const barrel = cyl(g, 0.018, 0.018, 0.85, MAT.gun, 0, 0.02, -0.95, 10);
  barrel.rotation.x = Math.PI / 2;
  cyl(g, 0.038, 0.032, 0.18, MAT.gun, 0, 0.02, -1.38, 10).rotation.x = Math.PI / 2;
  box(g, 0.06, 0.1, 0.28, MAT.oliveDark, 0, 0.0, 0.45);
  box(g, 0.08, 0.17, 0.04, MAT.rubber, 0, 0.0, 0.6);
  box(g, 0.06, 0.16, 0.09, MAT.gun, 0, -0.13, 0.2).rotation.x = 0.3;
  box(g, 0.065, 0.16, 0.1, MAT.oliveDark, 0, -0.11, -0.12).rotation.x = 0.16;
  // scope
  const scope = cyl(g, 0.055, 0.055, 0.42, MAT.gun, 0, 0.18, -0.05, 12);
  scope.rotation.x = Math.PI / 2;
  cyl(g, 0.07, 0.07, 0.08, MAT.gun, 0, 0.18, -0.29, 12).rotation.x = Math.PI / 2;
  cyl(g, 0.06, 0.06, 0.07, MAT.gun, 0, 0.18, 0.18, 12).rotation.x = Math.PI / 2;
  const lens = cyl(g, 0.062, 0.062, 0.01, new THREE.MeshBasicMaterial({ color: 0x9fd6e8 }), 0, 0.18, -0.335, 12);
  lens.rotation.x = Math.PI / 2;
  // bolt
  box(g, 0.16, 0.03, 0.03, MAT.steel, 0.12, 0.02, 0.12);
  sphere(g, 0.035, MAT.gun, 0.21, 0.02, 0.12, 8);
  // bipod
  for (const s of [-1, 1]) {
    const leg = cyl(g, 0.012, 0.012, 0.32, MAT.gun, s * 0.06, -0.12, -0.8, 5);
    leg.rotation.z = s * 0.5;
    leg.rotation.x = 0.5;
  }
  glovedHand(g, 0.0, -0.1, 0.13, 0.2);
  glovedHand(g, 0.02, -0.06, -0.36, -0.1);
  const muzzle = makeMuzzle(g, 0, 0.02, -1.48);
  return { group: g, muzzle, barrel };
}

function rocket() {
  const g = new THREE.Group();
  const tube = cyl(g, 0.11, 0.13, 1.25, MAT.oliveDark, 0, 0, -0.2, 14);
  tube.rotation.x = Math.PI / 2;
  const rim = cyl(g, 0.145, 0.145, 0.08, MAT.olive, 0, 0, -0.8, 14);
  rim.rotation.x = Math.PI / 2;
  const back = cyl(g, 0.14, 0.12, 0.16, MAT.olive, 0, 0, 0.42, 14);
  back.rotation.x = Math.PI / 2;
  // warhead
  const tip = mesh(new THREE.ConeGeometry(0.14, 0.34, 14), MAT.oliveLight, 0, 0, -1.1, g);
  tip.rotation.x = -Math.PI / 2;
  // sight / grips
  box(g, 0.08, 0.2, 0.08, MAT.gun, 0, -0.2, -0.2);
  box(g, 0.08, 0.2, 0.08, MAT.gun, 0, -0.18, 0.15);
  box(g, 0.16, 0.08, 0.08, MAT.gun, 0, 0.17, -0.1);
  box(g, 0.06, 0.12, 0.06, MAT.gun, 0.16, 0.1, -0.35);
  const sight = box(g, 0.05, 0.1, 0.16, MAT.gun, 0, 0.26, -0.28);
  const lens = cyl(g, 0.024, 0.024, 0.01, new THREE.MeshBasicMaterial({ color: 0x1c2a1c }), 0, 0.3, -0.36, 8);
  lens.rotation.x = Math.PI / 2;
  // hands
  glovedHand(g, 0.02, -0.24, -0.2, 0.1);
  glovedHand(g, 0.02, -0.22, 0.15, 0.1);
  // shoulder pad
  box(g, 0.2, 0.18, 0.5, MAT.olive, 0, -0.02, 0.35);
  const muzzle = makeMuzzle(g, 0, 0, -1.28);
  return { group: g, muzzle, barrel: tube };
}

function saw() {
  const g = new THREE.Group();
  box(g, 0.09, 0.13, 0.5, MAT.gun, 0, 0, 0);
  box(g, 0.1, 0.05, 0.42, MAT.gunLight, 0, 0.09, 0);
  box(g, 0.1, 0.08, 0.3, MAT.oliveDark, 0, 0.0, -0.4);
  const barrel = cyl(g, 0.018, 0.018, 0.55, MAT.gun, 0, 0.02, -0.68, 8);
  barrel.rotation.x = Math.PI / 2;
  box(g, 0.08, 0.12, 0.25, MAT.oliveDark, 0, 0.0, 0.4);
  box(g, 0.07, 0.19, 0.14, MAT.oliveDark, 0, -0.15, -0.05).rotation.x = 0.1;
  // ammo box
  box(g, 0.2, 0.22, 0.3, MAT.oliveDark, 0.12, -0.14, 0.0);
  // carry handle / sight
  box(g, 0.05, 0.1, 0.25, MAT.gun, 0, 0.13, -0.15);
  // hands
  glovedHand(g, 0.0, -0.11, 0.12, 0.2);
  glovedHand(g, 0.0, -0.08, -0.32, -0.1);
  const muzzle = makeMuzzle(g, 0, 0.02, -0.98);
  return { group: g, muzzle, barrel };
}

export function createWeaponView(type) {
  let w;
  if (type === 'sniper') w = sniper();
  else if (type === 'rocket') w = rocket();
  else if (type === 'saw') w = saw();
  else w = m4();
  shadow(w.group);
  w.group.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  return w;
}

export function createGrenadeMesh() {
  const g = new THREE.Group();
  const s = sphere(g, 0.07, MAT.oliveDark, 0, 0, 0, 10);
  s.scale.y = 1.25;
  box(g, 0.03, 0.05, 0.03, MAT.gun, 0, 0.09, 0);
  return g;
}
