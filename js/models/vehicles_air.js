import * as THREE from 'three';
import {
  MAT, group, mesh, box, cyl, sphere, capsule, tube, shadow, makeMuzzle, decal
} from './materials.js';

function blade(parent, len, width, mat) {
  const b = box(parent, width, 0.035, len, mat, 0, 0, -len / 2);
  b.castShadow = true;
  return b;
}

// ------------------------------------------------------------------
export function createGunship() {
  const g = new THREE.Group();
  const body = MAT.olive, dark = MAT.oliveDark;
  // fuselage
  const fus = mesh(new THREE.SphereGeometry(1, 18, 12), body, 0, 0, 0, g);
  fus.scale.set(1.05, 1.15, 2.7);
  const nose = mesh(new THREE.SphereGeometry(0.9, 16, 10), dark, 0, -0.05, -2.1, g);
  nose.scale.set(0.9, 0.9, 1.4);
  // cockpit
  const cockpit = mesh(new THREE.SphereGeometry(0.82, 14, 10), MAT.glassDark, 0, 0.4, -1.9, g);
  cockpit.scale.set(0.95, 0.85, 1.45);
  // tail boom
  const boom = cyl(g, 0.3, 0.55, 4.6, body, 0, 0.25, 3.9, 10);
  boom.rotation.x = Math.PI / 2;
  // tail fin
  const fin = box(g, 0.12, 1.4, 1.1, dark, 0, 0.9, 5.6);
  fin.rotation.x = -0.3;
  box(g, 0.08, 0.5, 0.8, MAT.olive, 0, 1.5, 5.4);
  // engine housing
  box(g, 1.4, 0.5, 2.0, dark, 0, 0.7, 1.3);
  for (const x of [-0.5, 0.5]) {
    const intake = cyl(g, 0.24, 0.24, 0.6, MAT.black, x, 0.55, 0.2, 10);
    intake.rotation.x = Math.PI / 2;
  }
  // stub wings
  for (const side of [-1, 1]) {
    const wing = box(g, 2.2, 0.12, 1.0, body, side * 1.7, 0.0, 0.1);
    wing.rotation.z = side * 0.05;
    box(g, 0.7, 0.35, 0.9, dark, side * 2.3, -0.15, 0.1);
    // rocket pods
    for (let i = 0; i < 2; i++) {
      const pod = cyl(g, 0.18, 0.18, 1.2, MAT.gun, side * 2.4, -0.2 - i * 0.38, -0.1, 10);
      pod.rotation.x = Math.PI / 2;
      for (let j = 0; j < 4; j++) {
        const hole = cyl(g, 0.055, 0.055, 0.06, MAT.black, side * 2.4 + (j % 2 ? 0.09 : -0.09), -0.2 - i * 0.38 + (j > 1 ? 0.08 : -0.08), -0.72, 8);
        hole.rotation.x = Math.PI / 2;
      }
    }
    // missile rail
    box(g, 0.12, 0.1, 0.7, MAT.gun, side * 1.15, -0.25, -0.2);
  }
  // chin turret
  const turret = group(g, 0, -0.7, -1.8);
  sphere(turret, 0.34, dark, 0, 0, 0, 12);
  const barrelPivot = group(turret, 0, -0.05, -0.25);
  const recoilGroup = group(barrelPivot);
  cyl(recoilGroup, 0.045, 0.05, 1.0, MAT.gun, 0, 0, -0.45, 8).rotation.x = Math.PI / 2;
  box(recoilGroup, 0.16, 0.16, 0.3, MAT.gun, 0, 0, -0.92);
  const muzzle = makeMuzzle(recoilGroup, 0, 0, -1.05);
  // skids
  for (const side of [-1, 1]) {
    const skid = cyl(g, 0.07, 0.07, 3.4, MAT.gun, side * 1.05, -1.15, 0.1, 8);
    skid.rotation.x = Math.PI / 2;
    for (const z of [-1.1, 1.2]) {
      const strut = cyl(g, 0.05, 0.05, 0.9, MAT.gun, side * 0.9, -0.7, z, 6);
      strut.rotation.z = side * 0.25;
    }
  }
  // rotor mast and blades
  const mast = cyl(g, 0.18, 0.24, 0.7, MAT.gun, 0, 1.3, 0, 10);
  const mainRotor = group(g, 0, 1.75, 0);
  cyl(mainRotor, 0.3, 0.3, 0.16, MAT.gunLight, 0, 0, 0, 12);
  for (let i = 0; i < 4; i++) {
    const holder = group(mainRotor);
    holder.rotation.y = (i / 4) * Math.PI * 2;
    const b = blade(holder, 4.4, 0.28, MAT.gun);
    b.position.z = 0;
  }
  // tail rotor
  const tailRotor = group(g, 0, 0.9, 5.85);
  for (let i = 0; i < 2; i++) {
    const holder = group(tailRotor);
    holder.rotation.x = (i / 2) * Math.PI;
    const b = box(holder, 0.06, 1.5, 0.16, MAT.gun, 0, 0, 0);
    b.castShadow = true;
  }
  tailRotor.rotation.z = 0.1;
  // exhausts
  for (const x of [-0.35, 0.35]) {
    const ex = cyl(g, 0.12, 0.16, 0.3, MAT.gun, x, 0.55, 2.4, 8);
    ex.rotation.x = Math.PI / 2;
  }
  decal(g, 'ARMY', 0.9, 0.22, 1.06, 0.0, 0.2, Math.PI / 2, '#e8d9b5');
  decal(g, '01', 0.4, 0.24, -1.06, 0.0, 0.4, -Math.PI / 2, '#e8d9b5');
  shadow(g);
  return {
    type: 'gunship', name: 'AH-64 APACHE', group: g, wheels: [], turret, barrelPivot, recoilGroup, muzzle,
    rotors: [mainRotor, tailRotor], health: 1200, maxHealth: 1200, maxSpeed: 42, kind: 'air',
    camHeight: 5, camDist: 13, fireRate: 0.11, caliber: 'chaingun', altitude: 24
  };
}

// ------------------------------------------------------------------
function wingShape(points) {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) shape.lineTo(points[i][0], points[i][1]);
  shape.closePath();
  return new THREE.ShapeGeometry(shape);
}

export function createFighterJet() {
  const g = new THREE.Group();
  const body = MAT.olive, dark = MAT.oliveDark;
  // fuselage
  const fus = mesh(new THREE.CapsuleGeometry(0.62, 5.2, 6, 14), body, 0, 0, 0, g);
  fus.rotation.x = Math.PI / 2;
  fus.scale.set(1, 1, 0.86);
  const nose = mesh(new THREE.ConeGeometry(0.62, 2.6, 14), body, 0, 0, -4.4, g);
  nose.rotation.x = -Math.PI / 2;
  // canopy
  const canopy = mesh(new THREE.SphereGeometry(0.55, 14, 10), MAT.glassDark, 0, 0.42, -1.6, g);
  canopy.scale.set(0.8, 0.7, 2.1);
  box(g, 0.5, 0.2, 1.6, dark, 0, 0.65, -0.6);
  // wings
  const pts = [[0, 0], [4.2, 1.5], [4.7, 2.1], [1.4, 2.0], [0, 1.4]];
  const wingGeo = wingShape(pts);
  wingGeo.rotateX(-Math.PI / 2);
  for (const side of [-1, 1]) {
    const wing = mesh(wingGeo, body, 0, -0.05, 0.1, g);
    wing.scale.x = side;
    wing.castShadow = true;
    // wingtip missile
    box(g, 0.12, 0.12, 1.4, MAT.gun, side * 4.3, -0.02, 0.7);
    const tip = mesh(new THREE.ConeGeometry(0.09, 0.35, 8), MAT.gunLight, side * 4.3, -0.02, 1.45, g);
    tip.rotation.x = Math.PI / 2;
    // pylon
    box(g, 0.2, 0.25, 1.0, dark, side * 2.2, -0.15, 0.5);
  }
  // tail stabilizers
  const finShape = wingShape([[0, 0], [0.9, 1.6], [1.5, 1.7], [1.4, 0.2]]);
  for (const side of [-1, 1]) {
    const fin = mesh(finShape, body, 0, 0.2, 2.0, g);
    fin.scale.x = side;
    fin.rotation.y = side * 0.18;
    fin.castShadow = true;
  }
  // horizontal stabs
  const stab = wingShape([[0, 0], [1.8, 0.6], [1.9, 0.9], [0, 0.8]]);
  stab.rotateX(-Math.PI / 2);
  for (const side of [-1, 1]) {
    const s = mesh(stab, body, 0, 0.05, 2.4, g);
    s.scale.x = side;
  }
  // engines
  for (const x of [-0.42, 0.42]) {
    const nac = cyl(g, 0.32, 0.38, 2.2, dark, x, -0.1, 2.0, 10);
    nac.rotation.x = Math.PI / 2;
    const noz = cyl(g, 0.34, 0.3, 0.4, MAT.gun, x, -0.1, 3.2, 10);
    noz.rotation.x = Math.PI / 2;
    const flame = mesh(new THREE.ConeGeometry(0.26, 1.6, 10), MAT.emissiveAmber, x, -0.1, 3.8, g);
    flame.rotation.x = -Math.PI / 2;
    flame.material = new THREE.MeshBasicMaterial({ color: 0xffb050, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
    flame.userData.afterburner = true;
    flame.scale.set(1, 0.2, 1);
  }
  // intake / details
  box(g, 0.7, 0.2, 1.4, MAT.gun, 0, -0.35, -1.3);
  box(g, 0.15, 0.5, 0.6, MAT.gun, 0, 0.5, 1.2);
  // pylons / rockets
  for (const side of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      const r = cyl(g, 0.07, 0.07, 0.9, MAT.gunLight, side * (1.2 + i * 0.5), -0.2, 0.1, 8);
      r.rotation.x = Math.PI / 2;
    }
  }
  const muzzle = makeMuzzle(g, 0, -0.2, -1.5);
  // lights
  const glow = mesh(new THREE.SphereGeometry(0.08, 8, 6), MAT.emissiveRed, 0, 0, -4.8, g);
  decal(g, 'USAF', 0.8, 0.2, 0.63, 0.1, 1.4, Math.PI / 2, '#e8d9b5');
  decal(g, 'F-22', 0.5, 0.2, -0.63, 0.1, 1.0, -Math.PI / 2, '#e8d9b5');
  shadow(g);
  const flames = g.children.filter(c => c.userData.afterburner);
  return {
    type: 'jet', name: 'F-22 RAPTOR', group: g, wheels: [], turret: null, barrelPivot: null, muzzle,
    rotors: [], afterburners: flames, health: 1600, maxHealth: 1600, maxSpeed: 95, kind: 'air',
    camHeight: 4, camDist: 16, fireRate: 1.8, caliber: 'jet', altitude: 48
  };
}
