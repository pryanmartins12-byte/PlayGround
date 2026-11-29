import * as THREE from 'three';
import { MAT, box, cyl, mesh, makeDecalTexture, makeFlagTexture, rand } from './util.js';

const group = () => new THREE.Group();
const decalMat = () => new THREE.MeshBasicMaterial({ map: makeDecalTexture(), transparent: true, opacity: .55, depthWrite: false, color: 0x2a2a24 });
const flagMat = () => new THREE.MeshStandardMaterial({ map: makeFlagTexture('ANVIL'), roughness: .9, side: THREE.DoubleSide, emissive: 0x3a3428, emissiveIntensity: .35 });

/* ================================ SOLDIER ================================ */

export function createSoldier({ enemy = false, player = false } = {}) {
  const root = group();
  const body = group(); root.add(body);
  const cloth = enemy ? MAT.camoEnemy : MAT.camo;
  const vest = new THREE.MeshStandardMaterial({ color: enemy ? 0x343a2b : 0x6f6448, roughness: .92 });
  const gear = new THREE.MeshStandardMaterial({ color: enemy ? 0x2a2e22 : 0x554d37, roughness: .9 });
  const helmetMat = new THREE.MeshStandardMaterial({
    map: (enemy ? MAT.camoEnemy : MAT.camo).map,
    color: enemy ? 0x7d8064 : 0xb3a67e, roughness: .88
  });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x2b241b, roughness: .95 });
  const skinMat = enemy ? MAT.skinDark : MAT.skin;
  const accent = new THREE.MeshStandardMaterial({ color: enemy ? 0x8e1f14 : 0x9a8a62, roughness: .7, emissive: enemy ? 0x3a0805 : 0x000000, emissiveIntensity: 1 });

  // legs
  const legs = [];
  for (const side of [-1, 1]) {
    const hip = group(); hip.position.set(side * .12, .94, 0); body.add(hip);
    hip.add(box(.17, .44, .2, cloth, 0, -.21, 0));
    const knee = group(); knee.position.set(0, -.44, 0); hip.add(knee);
    knee.add(box(.155, .42, .18, cloth, 0, -.2, 0));
    knee.add(box(.17, .1, .2, gear, 0, -.02, .04));
    knee.add(box(.175, .13, .3, bootMat, 0, -.43, .05));
    knee.add(box(.17, .05, .14, bootMat, 0, -.38, -.04));
    legs.push({ hip, knee });
  }
  // pelvis / torso
  body.add(box(.36, .22, .26, cloth, 0, .98, 0));
  body.add(box(.4, .1, .29, gear, 0, 1.06, 0));
  const torso = group(); torso.position.set(0, 1.26, 0); body.add(torso);
  torso.add(box(.46, .5, .27, cloth, 0, 0, 0));
  torso.add(box(.5, .38, .33, vest, 0, .02, .02));
  // chest pouches + radio
  for (let i = -1; i <= 1; i++) torso.add(box(.11, .13, .06, gear, i * .13, -.03, .19));
  torso.add(box(.09, .16, .07, gear, .19, .11, .17));
  torso.add(box(.03, .22, .03, gear, .18, .2, .1));
  // back pack + shoulder straps
  torso.add(box(.36, .38, .2, gear, 0, .02, -.23));
  torso.add(box(.3, .13, .07, gear, 0, -.1, -.31));
  torso.add(box(.33, .1, .1, gear, 0, .19, -.25));
  torso.add(cyl(.075, .075, .42, 8, gear, -.02, .25, -.27).rotateZ(Math.PI / 2));
  for (const side of [-1, 1]) {
    torso.add(box(.065, .42, .045, gear, side * .15, .08, .16));
    torso.add(box(.07, .06, .05, MAT.darkMetal, side * .15, -.11, .17));
  }
  // radio antenna
  torso.add(cyl(.012, .012, .55, 5, MAT.darkMetal, -.2, .3, -.2));
  // shoulder pads
  torso.add(box(.17, .13, .3, gear, -.27, .2, 0));
  torso.add(box(.17, .13, .3, gear, .27, .2, 0));
  // unit patches
  torso.add(box(.07, .09, .02, MAT.tan, -.2, .1, .175));
  torso.add(box(.07, .09, .02, MAT.tan, .2, .1, .175));
  // enemy armband
  if (enemy) torso.add(box(.08, .12, .04, accent, -.29, .06, .1));
  // head
  const head = group(); head.position.set(0, 1.59, 0); body.add(head);
  head.add(cyl(.06, .07, .08, 8, skinMat, 0, -.03, 0));
  const face = mesh(new THREE.SphereGeometry(.115, 16, 12), skinMat, 0, .08, .01);
  face.scale.set(.95, 1.12, 1.02); head.add(face);
  head.add(box(.17, .06, .06, new THREE.MeshStandardMaterial({ color: 0x14140f, roughness: .6 }), 0, .1, .09));
  const helmet = mesh(new THREE.SphereGeometry(.155, 18, 12, 0, Math.PI * 2, 0, Math.PI * .62), helmetMat, 0, .12, -.01);
  helmet.scale.set(1, .95, 1.08); head.add(helmet);
  // helmet rim, rear neck flap and cover band
  head.add(box(.305, .045, .315, helmetMat, 0, .075, -.005));
  head.add(box(.24, .09, .055, cloth, 0, .035, -.14));
  head.add(box(.29, .035, .29, gear, 0, .095, -.005));
  head.add(box(.05, .045, .09, gear, 0, .16, .1));
  head.add(box(.06, .03, .04, new THREE.MeshBasicMaterial({ color: enemy ? 0xff2a1a : 0x1b1b16 }), 0, .1, .14));
  // goggles + chin strap
  head.add(box(.15, .05, .05, new THREE.MeshStandardMaterial({ color: 0x20241e, roughness: .3, metalness: .6 }), 0, .12, .12));
  head.add(box(.03, .12, .03, gear, -.09, .01, .02));
  head.add(box(.03, .12, .03, gear, .09, .01, .02));
  if (enemy) head.add(box(.13, .02, .01, accent, 0, .12, .15));

  // arms
  const arms = [];
  for (const side of [-1, 1]) {
    const shoulder = group(); shoulder.position.set(side * .28, 1.4, 0); body.add(shoulder);
    shoulder.add(box(.13, .34, .16, cloth, 0, -.16, 0));
    shoulder.add(box(.145, .1, .18, gear, 0, -.33, 0));
    const elbow = group(); elbow.position.set(0, -.34, 0); shoulder.add(elbow);
    elbow.add(box(.12, .32, .14, cloth, 0, -.15, 0));
    const hand = box(.1, .12, .12, skinMat, 0, -.33, .01);
    elbow.add(hand);
    arms.push({ shoulder, elbow, hand });
  }

  // rifle — carried at the right side so the barrel clears the body silhouette
  const rifle = makeRifle();
  rifle.position.set(.2, -.08, .34);
  rifle.rotation.set(.03, .06, 0);
  torso.add(rifle);
  // gloved hands locked to the weapon so the grip always reads correctly
  rifle.add(box(.105, .1, .12, gear, .015, -.065, -.04));
  rifle.add(box(.1, .09, .13, gear, -.005, -.055, .27));
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0, .86); rifle.add(muzzle);
  // launcher (hidden by default)
  const launcher = makeLauncher();
  launcher.position.set(.16, .08, .22);
  launcher.rotation.y = -.06;
  torso.add(launcher);
  launcher.visible = false;
  const launcherMuzzle = new THREE.Object3D(); launcherMuzzle.position.set(0, 0, 1.25); launcher.add(launcherMuzzle);

  const parts = { body, torso, head, legs, arms, rifle, muzzle, launcher, launcherMuzzle, helmet, face, enemy, player };
  root.userData.parts = parts;
  return root;
}

function makeRifle() {
  const g = group();
  const dark = MAT.gunmetal;
  g.add(box(.062, .1, .4, dark, 0, 0, 0));
  g.add(box(.075, .07, .3, MAT.darkMetal, 0, .005, .3));
  g.add(box(.078, .022, .26, dark, 0, .048, .3));
  g.add(cyl(.017, .017, .4, 8, dark, 0, .01, .58).rotateX(Math.PI / 2));
  g.add(cyl(.026, .026, .07, 8, dark, 0, .01, .78).rotateX(Math.PI / 2));
  g.add(box(.05, .16, .09, dark, 0, -.11, .02));
  g.add(box(.045, .12, .055, dark, 0, -.1, -.1));
  g.add(box(.06, .1, .19, dark, 0, .0, -.28));
  g.add(box(.055, .055, .12, dark, 0, .085, .02));
  g.add(box(.04, .04, .035, new THREE.MeshBasicMaterial({ color: 0x2a4a44 }), 0, .085, .085));
  g.add(box(.03, .03, .16, MAT.darkMetal, .045, .02, .26));
  g.add(box(.02, .05, .03, dark, 0, -.04, .43));
  return g;
}

function makeLauncher() {
  const g = group();
  g.add(cyl(.075, .085, 1.15, 10, MAT.olive, 0, 0, .35).rotateX(Math.PI / 2));
  g.add(cyl(.1, .1, .09, 10, MAT.darkMetal, 0, 0, .94).rotateX(Math.PI / 2));
  g.add(cyl(.105, .06, .18, 10, MAT.darkMetal, 0, 0, 1.05).rotateX(Math.PI / 2));
  g.add(box(.05, .12, .05, MAT.darkMetal, 0, -.12, -.02));
  g.add(box(.06, .08, .2, MAT.darkMetal, 0, .1, .2));
  g.add(box(.04, .04, .04, new THREE.MeshBasicMaterial({ color: 0x315246 }), 0, .15, .22));
  g.add(box(.08, .03, .5, MAT.stripe, 0, .08, .5));
  return g;
}

export function poseSoldier(parts, { phase = 0, speed = 0, aiming = false, recoil = 0, dead = 0, time = 0, firing = false } = {}) {
  const walk = Math.min(1, speed / 5.5);
  const s = Math.sin(phase), c = Math.cos(phase);
  const [legL, legR] = parts.legs;
  const [armL, armR] = parts.arms;

  if (dead > 0) {
    const t = Math.min(1, dead / .6);
    parts.body.rotation.z = 1.5 * t;
    parts.body.position.y = -.55 * t;
    parts.body.rotation.x = .15 * t;
    legL.hip.rotation.x = -.2; legR.hip.rotation.x = .3;
    armL.shoulder.rotation.x = -.3; armR.shoulder.rotation.x = .5;
    return;
  }

  const bob = Math.abs(s) * .035 * walk;
  parts.body.position.y = bob + (aiming ? -.01 : 0);
  parts.torso.rotation.y = -s * .06 * walk;
  parts.torso.rotation.x = walk * .06 + (aiming ? -.04 : 0) + recoil * .02;
  parts.head.rotation.x = -walk * .04 + (aiming ? .06 : 0);

  legL.hip.rotation.x = s * .62 * walk;
  legR.hip.rotation.x = -s * .62 * walk;
  legL.knee.rotation.x = Math.max(0, -s) * .55 * walk;
  legR.knee.rotation.x = Math.max(0, s) * .55 * walk;

  // Both hands stay on the weapon: right hand at the grip, left hand on the
  // fore-end. Elbows flare out so the silhouette reads as a rifle carry.
  if (aiming) {
    armR.shoulder.rotation.x = -0.62 + recoil * .05;
    armR.shoulder.rotation.z = -.22;
    armR.elbow.rotation.x = -1.24;
    armL.shoulder.rotation.x = -0.7 + recoil * .04;
    armL.shoulder.rotation.z = .46;
    armL.elbow.rotation.x = -1.28;
    parts.rifle.rotation.set(.02, .04, 0);
    parts.rifle.position.set(.17, .02, .38);
  } else {
    armR.shoulder.rotation.x = -0.3 - s * .12 * walk;
    armR.shoulder.rotation.z = -.2;
    armR.elbow.rotation.x = -1.18;
    armL.shoulder.rotation.x = -0.38 + s * .12 * walk;
    armL.shoulder.rotation.z = .42;
    armL.elbow.rotation.x = -1.24;
    parts.rifle.rotation.set(.06, .08, 0);
    parts.rifle.position.set(.2, -.08, .34);
  }
  // idle breathing
  parts.torso.position.y = Math.sin(time * 1.7) * .008;
  parts.rifle.position.y += Math.sin(time * 1.7) * .006;
  if (firing) parts.rifle.position.z -= recoil * .035;
}

/* ================================= TANK ================================= */

export function createTank({ enemy = true, burnt = false } = {}) {
  const root = group();
  const hull = group(); root.add(hull);
  const camo = burnt ? MAT.burnt : (enemy ? MAT.camoDark : MAT.camo);
  const dark = burnt ? MAT.burnt : MAT.camoDark;

  // tracks
  for (const side of [-1, 1]) {
    const track = box(.66, .78, 5.7, MAT.tread, side * 1.3, .56, 0);
    root.add(track);
    root.add(box(.7, .12, 5.9, MAT.darkMetal, side * 1.3, .98, 0));
    root.add(box(.7, .1, 5.9, MAT.darkMetal, side * 1.3, .17, 0));
    for (let i = 0; i < 6; i++) {
      const w = cyl(.33, .33, .16, 12, MAT.darkMetal, side * 1.64, .52, -2.1 + i * .84);
      w.rotation.z = Math.PI / 2; root.add(w);
      const hub = cyl(.15, .15, .18, 8, MAT.gunmetal, side * 1.65, .52, -2.1 + i * .84);
      hub.rotation.z = Math.PI / 2; root.add(hub);
    }
    const spr = cyl(.42, .42, .2, 12, MAT.darkMetal, side * 1.64, .6, 2.5);
    spr.rotation.z = Math.PI / 2; root.add(spr);
    const spr2 = cyl(.42, .42, .2, 12, MAT.darkMetal, side * 1.64, .6, -2.5);
    spr2.rotation.z = Math.PI / 2; root.add(spr2);
    // side skirt
    root.add(box(.12, .55, 4.7, dark, side * 1.62, .84, 0));
    root.add(box(.06, .16, 1.6, MAT.stripe, side * 1.69, .68, -1.4));
    // stowage / tools
    root.add(box(.16, .18, 1.1, dark, side * 1.7, 1.12, -1.2));
    root.add(cyl(.03, .03, 1.5, 6, MAT.gunmetal, side * 1.7, 1.1, .9).rotateX(Math.PI / 2));
  }

  // hull
  root.add(box(2.2, .5, 5.3, camo, 0, .92, -.1));
  root.add(box(2.34, .2, 5.4, dark, 0, 1.18, -.1));
  // sloped front glacis
  const glacis = box(2.2, .22, 2.5, camo, 0, 1.32, 1.5);
  glacis.rotation.x = -.42; root.add(glacis);
  // lower front
  root.add(box(2.2, .45, .5, dark, 0, .9, 2.55));
  root.add(box(2.3, .16, .35, MAT.darkMetal, 0, .7, 2.72));
  // rear plate
  root.add(box(2.2, .6, .3, dark, 0, 1.05, -2.75));
  root.add(box(.8, .3, .12, MAT.darkMetal, -.55, .8, -2.9));
  root.add(box(.8, .3, .12, MAT.darkMetal, .55, .8, -2.9));
  // engine deck
  root.add(box(1.9, .16, 1.3, dark, 0, 1.35, -1.7));
  for (let i = 0; i < 5; i++) root.add(box(1.7, .04, .06, MAT.darkMetal, 0, 1.44, -2.2 + i * .22));
  // ERA blocks on glacis
  for (let row = 0; row < 2; row++) for (let i = 0; i < 6; i++) {
    const b = box(.3, .13, .34, dark, -0.9 + i * .36, 1.22 + row * .2, 2.1 - row * .28);
    b.rotation.x = -.42; root.add(b);
  }
  // side ERA
  for (const side of [-1, 1]) for (let i = 0; i < 5; i++) {
    root.add(box(.1, .24, .6, dark, side * 1.2, 1.2, -1.2 + i * .72));
  }
  // headlights
  root.add(box(.18, .12, .05, new THREE.MeshBasicMaterial({ color: 0xffe0a0 }), -.85, 1.18, 2.73));
  root.add(box(.18, .12, .05, new THREE.MeshBasicMaterial({ color: 0xffe0a0 }), .85, 1.18, 2.73));
  // tow hooks
  root.add(box(.18, .16, .3, MAT.darkMetal, -.8, .72, 2.85));
  root.add(box(.18, .16, .3, MAT.darkMetal, .8, .72, 2.85));

  // turret
  const turret = group(); turret.position.set(0, 1.62, -.3); root.add(turret);
  turret.add(cyl(1.1, 1.25, .34, 10, camo, 0, 0, 0));
  turret.add(box(1.85, .5, 2.3, camo, 0, .3, -.05));
  const front = box(1.7, .34, 1.1, camo, 0, .36, 1.05); front.rotation.x = -.12; turret.add(front);
  turret.add(box(1.95, .12, 2.4, dark, 0, .56, -.1));
  // mantlet + barrel
  turret.add(box(.8, .44, .5, dark, 0, .28, 1.42));
  const barrel = group(); barrel.position.set(0, .3, 1.45); turret.add(barrel);
  barrel.add(cyl(.085, .1, 3.3, 10, MAT.gunmetal, 0, 0, 1.65).rotateX(Math.PI / 2));
  barrel.add(cyl(.14, .14, 1.5, 10, dark, 0, 0, 1.05).rotateX(Math.PI / 2));
  barrel.add(cyl(.14, .15, .34, 10, MAT.gunmetal, 0, 0, 3.34).rotateX(Math.PI / 2));
  barrel.add(cyl(.16, .16, .07, 10, MAT.gunmetal, 0, 0, 3.5).rotateX(Math.PI / 2));
  barrel.add(box(.09, .09, .2, MAT.gunmetal, 0, .13, 2.1));
  // bore evacuator
  barrel.add(cyl(.16, .16, .45, 10, dark, 0, 0, 2.3).rotateX(Math.PI / 2));
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0, 3.55); barrel.add(muzzle);

  // cupola + MG
  const cupola = group(); cupola.position.set(.5, .55, -.2); turret.add(cupola);
  cupola.add(cyl(.36, .38, .26, 10, dark, 0, 0, 0));
  cupola.add(cyl(.3, .3, .06, 10, MAT.darkMetal, 0, .16, 0));
  cupola.add(box(.3, .09, .3, MAT.gunmetal, .05, .2, 0));
  cupola.add(cyl(.035, .035, .9, 8, MAT.gunmetal, .1, .28, .45).rotateX(Math.PI / 2));
  cupola.add(box(.16, .14, .2, dark, .12, .18, -.02));
  // loader hatch
  turret.add(cyl(.3, .32, .12, 10, dark, -.5, .58, -.35));
  turret.add(box(.3, .08, .16, MAT.gunmetal, -.5, .66, -.2));
  // smoke launchers
  for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
    const t = cyl(.055, .055, .28, 6, MAT.darkMetal, side * .95, .42, .8 - i * .19);
    t.rotation.x = -.5; t.rotation.z = side * .15; turret.add(t);
  }
  // sensors / optics
  turret.add(box(.26, .2, .22, dark, -.55, .58, .65));
  turret.add(box(.16, .08, .04, new THREE.MeshBasicMaterial({ color: 0x2d4a44 }), -.55, .6, .77));
  turret.add(box(.18, .18, .18, dark, .72, .58, .4));
  // antennas
  for (const x of [-.85, .9]) {
    const ant = cyl(.012, .02, 2.1, 5, MAT.gunmetal, x, 1.3, -.85);
    ant.rotation.z = x * .05; turret.add(ant);
  }
  // stowage baskets
  turret.add(box(1.7, .35, .35, dark, 0, .3, -1.25));
  turret.add(box(.5, .22, .3, dark, -.6, .62, -1.2));
  turret.add(box(.4, .2, .25, MAT.olive, .65, .62, -1.2));
  // turret number
  const num = new THREE.Mesh(new THREE.PlaneGeometry(.5, .5), decalMat());
  num.position.set(1.02, .32, -.2); num.rotation.y = Math.PI / 2; turret.add(num);
  const num2 = num.clone(); num2.position.x = -1.02; num2.rotation.y = -Math.PI / 2; turret.add(num2);

  if (burnt) {
    turret.rotation.y = .7; turret.rotation.z = .05;
    barrel.rotation.x = -.25;
    root.add(box(1.2, .3, .8, MAT.burnt, .9, 1.2, 1.8));
  }

  root.userData.parts = { turret, barrel, muzzle, cupola };
  return root;
}

/* ================================ HUMVEE ================================ */

export function createHumvee({ enemy = false } = {}) {
  const root = group();
  const camo = enemy ? MAT.camoDark : MAT.camo;
  const dark = MAT.camoDark;
  const wheels = [];

  root.add(box(1.72, .26, 4.25, MAT.darkMetal, 0, .76, 0));
  root.add(box(1.92, .72, 4.3, camo, 0, 1.12, 0));
  root.add(box(1.84, .34, 1.3, camo, 0, 1.42, 1.42));
  root.add(box(1.9, .18, .3, dark, 0, 1.28, 2.12));
  // hood vents
  for (let i = 0; i < 4; i++) root.add(box(1.3, .03, .1, MAT.darkMetal, 0, 1.6, 1.1 + i * .18));
  // cab
  root.add(box(1.9, .8, 1.75, camo, 0, 1.62, .32));
  root.add(box(1.92, .1, 1.9, dark, 0, 2.05, .3));
  // windshield
  const ws = box(1.68, .62, .05, MAT.glass, 0, 1.72, 1.2); ws.rotation.x = -.16; root.add(ws);
  root.add(box(.07, .7, .07, dark, -.86, 1.72, 1.2));
  root.add(box(.07, .7, .07, dark, .86, 1.72, 1.2));
  root.add(box(1.72, .06, .08, dark, 0, 2.02, 1.22));
  // side windows
  root.add(box(.04, .55, 1.1, MAT.glass, -.96, 1.72, .25));
  root.add(box(.04, .55, 1.1, MAT.glass, .96, 1.72, .25));
  // doors + handles
  for (const side of [-1, 1]) {
    root.add(box(.06, .72, 1.3, camo, side * .97, 1.35, .3));
    root.add(box(.08, .05, .22, MAT.darkMetal, side * 1.01, 1.28, .55));
    root.add(box(.07, .6, .05, dark, side * .98, 1.3, -.36));
    root.add(box(.12, .12, .12, MAT.gunmetal, side * 1.02, 1.55, -.25));
  }
  // fenders
  for (const side of [-1, 1]) for (const z of [-1.45, 1.45]) {
    root.add(box(.28, .14, 1.1, dark, side * .98, 1.06, z));
  }
  // wheels
  for (const side of [-1, 1]) for (const z of [-1.45, 1.45]) {
    const w = group(); w.position.set(side * .98, .52, z);
    w.add(cyl(.46, .46, .34, 14, MAT.rubber, 0, 0, 0).rotateZ(Math.PI / 2));
    w.add(cyl(.24, .24, .36, 10, MAT.darkMetal, 0, 0, 0).rotateZ(Math.PI / 2));
    w.add(cyl(.1, .1, .38, 8, MAT.gunmetal, 0, 0, 0).rotateZ(Math.PI / 2));
    root.add(w); wheels.push(w);
  }
  // grille / bumper
  root.add(box(1.6, .4, .08, MAT.darkMetal, 0, 1.15, 2.24));
  for (let i = 0; i < 7; i++) root.add(box(.06, .34, .03, MAT.gunmetal, -.7 + i * .23, 1.15, 2.29));
  root.add(box(2.0, .24, .22, MAT.darkMetal, 0, .86, 2.3));
  root.add(cyl(.12, .12, .4, 10, MAT.gunmetal, 0, .9, 2.42).rotateZ(Math.PI / 2));
  root.add(box(.22, .14, .06, new THREE.MeshBasicMaterial({ color: 0xffe6b0 }), -.75, 1.12, 2.29));
  root.add(box(.22, .14, .06, new THREE.MeshBasicMaterial({ color: 0xffe6b0 }), .75, 1.12, 2.29));
  // mirrors
  for (const side of [-1, 1]) {
    root.add(box(.05, .3, .16, MAT.darkMetal, side * 1.08, 1.95, 1.3));
    root.add(box(.03, .04, .14, MAT.gunmetal, side * 1.05, 1.88, 1.32));
  }
  // rear
  root.add(box(1.8, .6, .08, camo, 0, 1.2, -2.16));
  const spare = cyl(.44, .44, .28, 14, MAT.rubber, 0, 1.3, -2.3); spare.rotation.x = Math.PI / 2; root.add(spare);
  const spareHub = cyl(.2, .2, .3, 8, MAT.darkMetal, 0, 1.3, -2.32); spareHub.rotation.x = Math.PI / 2; root.add(spareHub);
  root.add(box(.5, .4, .28, MAT.olive, -.6, .78, -2.2));
  root.add(box(.3, .5, .25, MAT.olive, .62, .84, -2.2));
  root.add(box(2.0, .2, .16, MAT.darkMetal, 0, .8, -2.28));
  // antenna
  const ant = cyl(.01, .02, 2.4, 5, MAT.gunmetal, -.85, 2.6, -1.5);
  ant.rotation.z = .1; root.add(ant);
  // star decal
  const dec = new THREE.Mesh(new THREE.PlaneGeometry(.7, .7), decalMat());
  dec.position.set(.99, 1.42, .3); dec.rotation.y = Math.PI / 2; root.add(dec);

  // turret ring + gunner + M2
  const turret = group(); turret.position.set(0, 2.1, .15); root.add(turret);
  turret.add(cyl(.55, .62, .14, 12, dark, 0, 0, 0));
  turret.add(cyl(.5, .5, .1, 12, MAT.darkMetal, 0, .1, 0));
  // gunner
  const gunner = createSoldier({ enemy: false });
  gunner.scale.setScalar(.82);
  gunner.position.set(-.05, .05, -.1);
  const gp = gunner.userData.parts;
  gp.legs.forEach(l => { l.hip.visible = false; });
  gp.launcher.visible = false;
  turret.add(gunner);
  // shield
  const shield = box(.7, .5, .05, dark, 0, .35, .35); shield.rotation.x = -.12; turret.add(shield);
  // M2
  const gun = group(); gun.position.set(.18, .42, .3); turret.add(gun);
  gun.add(box(.16, .16, .6, MAT.gunmetal, 0, 0, .1));
  gun.add(cyl(.035, .04, .95, 8, MAT.gunmetal, 0, .02, .85).rotateX(Math.PI / 2));
  gun.add(cyl(.06, .06, .12, 8, MAT.darkMetal, 0, .02, 1.28).rotateX(Math.PI / 2));
  gun.add(box(.2, .2, .22, MAT.olive, 0, -.02, -.2));
  gun.add(box(.1, .16, .2, MAT.darkMetal, .14, -.06, .05));
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, .02, 1.4); gun.add(muzzle);

  root.userData.parts = { wheels, turret, gun, muzzle, gunner };
  return root;
}

/* ================================= JET ================================== */

function wingMesh(points, mat, thickness = .12) {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) shape.lineTo(points[i][0], points[i][1]);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
  geo.translate(0, 0, -thickness / 2);
  geo.rotateX(Math.PI / 2);
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

export function createJet({ enemy = false } = {}) {
  const root = group();
  const bodyMat = enemy ? MAT.camoDark : new THREE.MeshStandardMaterial({ color: 0x565b52, roughness: .45, metalness: .7 });
  const dark = MAT.darkMetal;

  // fuselage
  const fus = cyl(.52, .62, 7.4, 14, bodyMat, 0, 0, -.2); fus.rotation.x = Math.PI / 2; root.add(fus);
  const nose = mesh(new THREE.ConeGeometry(.52, 2.8, 14), bodyMat, 0, 0, 4.6);
  nose.rotation.x = Math.PI / 2; root.add(nose);
  root.add(cyl(.62, .55, 1.1, 14, bodyMat, 0, 0, -3.9).rotateX(Math.PI / 2));
  // chines
  root.add(box(.7, .08, 2.4, dark, 0, -.05, 3.2));
  // canopy
  const canopy = mesh(new THREE.SphereGeometry(.5, 18, 12, 0, Math.PI * 2, 0, Math.PI * .55), MAT.glass, 0, .32, 1.9);
  canopy.scale.set(.9, .75, 2.0); root.add(canopy);
  root.add(box(.16, .12, 1.4, dark, 0, .46, 2.1));
  // wings
  const wing = wingMesh([[.45, 1.4], [4.6, -.2], [4.6, -1.2], [.5, -2.2]], bodyMat, .14);
  root.add(wing);
  const wingL = wingMesh([[-.45, 1.4], [-4.6, -.2], [-4.6, -1.2], [-.5, -2.2]], bodyMat, .14);
  root.add(wingL);
  // wing edge / flaps
  for (const s of [-1, 1]) {
    root.add(box(.1, .05, 2.0, dark, s * 4.2, .02, -.6));
    root.add(box(.9, .06, .5, dark, s * 3.6, .0, -1.2));
  }
  // horizontal stabilizers
  const stabR = wingMesh([[.4, -2.6], [2.3, -3.4], [2.3, -4.1], [.4, -3.8]], bodyMat, .1);
  root.add(stabR);
  const stabL = wingMesh([[-.4, -2.6], [-2.3, -3.4], [-2.3, -4.1], [-.4, -3.8]], bodyMat, .1);
  root.add(stabL);
  // canted tails
  for (const s of [-1, 1]) {
    const fin = box(.1, 1.5, 1.5, bodyMat, s * .72, .65, -3.2);
    fin.rotation.z = -s * .28; fin.rotation.x = .18; root.add(fin);
    root.add(box(.06, 1.2, .4, dark, s * .72, .6, -3.75));
  }
  // intakes
  for (const s of [-1, 1]) {
    root.add(box(.42, .5, 1.9, bodyMat, s * .68, -.02, 1.1));
    root.add(box(.34, .38, .1, new THREE.MeshStandardMaterial({ color: 0x14160f, roughness: .9 }), s * .68, -.02, 2.03));
  }
  // weapons bay + missiles
  root.add(box(.7, .08, 2.2, dark, 0, -.52, -.4));
  for (const s of [-1, 1]) for (const z of [.6, -1.2]) {
    const msl = cyl(.055, .055, 1.1, 8, MAT.white, s * 2.3, -.12, z);
    msl.rotation.x = Math.PI / 2; root.add(msl);
    root.add(box(.3, .04, .3, dark, s * 2.3, -.16, z + .2));
  }
  // nozzle + afterburner
  root.add(cyl(.4, .48, .5, 12, MAT.darkMetal, 0, 0, -4.5).rotateX(Math.PI / 2));
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xffb070, transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false });
  const flame = mesh(new THREE.ConeGeometry(.3, 1.8, 10), glowMat, 0, 0, -5.1);
  flame.rotation.x = -Math.PI / 2; root.add(flame);
  const flame2 = mesh(new THREE.ConeGeometry(.16, 2.8, 8), new THREE.MeshBasicMaterial({ color: 0x9fc8ff, transparent: true, opacity: .7, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 0, -5.6);
  flame2.rotation.x = -Math.PI / 2; root.add(flame2);
  const nozzleLight = new THREE.PointLight(0xff9a50, 0, 16, 2);
  nozzleLight.position.set(0, 0, -5); root.add(nozzleLight);

  root.userData.parts = { flame, flame2, nozzleLight };
  return root;
}

/* ============================ ROCKET ARTILLERY =========================== */

export function createArtillery() {
  const root = group();
  const camo = MAT.camo;
  const dark = MAT.camoDark;
  const wheels = [];

  root.add(box(2.2, .35, 8.2, MAT.darkMetal, 0, .82, 0));
  root.add(box(2.5, .7, 2.4, camo, 0, 1.25, 2.6)); // cab
  root.add(box(2.4, .55, 1.0, camo, 0, 1.2, 4.0)); // hood
  root.add(box(2.5, .1, 2.6, dark, 0, 1.62, 2.6));
  const ws = box(2.15, .6, .06, MAT.glass, 0, 1.5, 3.72); ws.rotation.x = -.14; root.add(ws);
  root.add(box(2.2, .35, .1, dark, 0, 1.02, 4.15));
  root.add(box(1.9, .3, .1, MAT.darkMetal, 0, 1.0, 4.5));
  for (let i = 0; i < 6; i++) root.add(box(.06, .25, .03, MAT.gunmetal, -.8 + i * .32, 1.02, 4.54));
  root.add(box(.25, .16, .05, new THREE.MeshBasicMaterial({ color: 0xffe0a0 }), -.8, 1.16, 4.53));
  root.add(box(.25, .16, .05, new THREE.MeshBasicMaterial({ color: 0xffe0a0 }), .8, 1.16, 4.53));
  // cab windows
  root.add(box(.04, .5, 1.0, MAT.glass, -1.26, 1.48, 2.55));
  root.add(box(.04, .5, 1.0, MAT.glass, 1.26, 1.48, 2.55));
  // wheels (6)
  for (const side of [-1, 1]) for (const z of [-2.55, -.2, 2.6]) {
    const w = group(); w.position.set(side * 1.22, .62, z);
    w.add(cyl(.58, .58, .4, 14, MAT.rubber, 0, 0, 0).rotateZ(Math.PI / 2));
    w.add(cyl(.3, .3, .42, 10, MAT.darkMetal, 0, 0, 0).rotateZ(Math.PI / 2));
    w.add(cyl(.12, .12, .44, 8, MAT.gunmetal, 0, 0, 0).rotateZ(Math.PI / 2));
    root.add(w); wheels.push(w);
  }
  for (const side of [-1, 1]) for (const z of [-2.55, -.2, 2.6]) {
    root.add(box(.2, .18, 1.3, dark, side * 1.18, 1.1, z));
  }
  // fuel tanks, steps, details
  root.add(cyl(.32, .32, 1.4, 10, MAT.olive, -1.32, .9, 1.2).rotateX(Math.PI / 2));
  root.add(box(.5, .8, .5, MAT.olive, 1.28, 1.05, .9));
  root.add(box(.08, .05, .3, MAT.darkMetal, 1.34, 1.4, .5));
  root.add(box(2.5, .2, .2, MAT.darkMetal, 0, .72, -4.1));
  root.add(box(2.5, .2, .2, MAT.darkMetal, 0, .72, 4.35));

  // launcher base
  const base = group(); base.position.set(0, 1.55, -.9); root.add(base);
  base.add(cyl(1.05, 1.15, .3, 12, dark, 0, 0, 0));
  base.add(cyl(.7, .8, .35, 10, MAT.darkMetal, 0, .2, 0));
  // elevating rack
  const rack = group(); rack.position.set(0, .35, 0); rack.rotation.x = -.18; base.add(rack);
  rack.add(box(2.3, .16, 3.3, dark, 0, 0, 0));
  rack.add(box(2.1, .16, .2, MAT.darkMetal, 0, .05, 1.55));
  // blast shield
  rack.add(box(2.2, .5, .12, dark, 0, .3, 1.7));
  const tubes = [];
  for (let row = 0; row < 2; row++) for (let i = 0; i < 3; i++) {
    const x = -0.72 + i * .72, y = .2 + row * .42;
    const tube = cyl(.19, .2, 3.4, 12, row ? MAT.olive : dark, x, y, -.2);
    tube.rotation.x = Math.PI / 2; rack.add(tube);
    const ring = cyl(.215, .215, .1, 12, MAT.gunmetal, x, y, 1.35); ring.rotation.x = Math.PI / 2; rack.add(ring);
    const cap = cyl(.14, .14, .06, 10, MAT.darkMetal, x, y, 1.52); cap.rotation.x = Math.PI / 2; rack.add(cap);
    const tip = mesh(new THREE.ConeGeometry(.09, .24, 8), MAT.white, x, y, 1.3);
    tip.rotation.x = Math.PI / 2; rack.add(tip);
    const mz = new THREE.Object3D(); mz.position.set(x, y, 1.6); rack.add(mz);
    tubes.push(mz);
  }
  // hydraulics
  for (const s of [-1, 1]) {
    const h = cyl(.07, .07, 1.0, 8, MAT.gunmetal, s * .95, -.2, .9);
    h.rotation.x = -.5; rack.add(h);
  }
  // details on truck
  root.add(box(.5, .35, 1.0, MAT.olive, -.9, 1.0, -3.3));
  root.add(box(.4, .4, .4, MAT.darkMetal, 1.0, .95, -3.2));
  root.userData.parts = { base, rack, tubes, wheels, cab: root };
  return root;
}

/* ================================ PROPS ================================= */

export function makeHesco(len = 4, h = 1.8, d = 1.1) {
  const g = group();
  g.add(box(len, h, d, MAT.hesco, 0, h / 2, 0));
  g.add(box(len + .1, .1, d + .1, MAT.tan, 0, h - .02, 0));
  g.add(box(len + .06, .08, d + .06, MAT.tan, 0, .05, 0));
  for (let i = 0; i < Math.floor(len / 1.2); i++) {
    g.add(box(.04, h * .92, d + .02, MAT.darkMetal, -len / 2 + .6 + i * 1.2, h / 2, 0));
  }
  return g;
}

export function makeSandbags(rows = 3, cols = 5) {
  const g = group();
  const bagMat = new THREE.MeshStandardMaterial({ color: 0x9c8c66, roughness: .95 });
  const bagGeo = new THREE.CapsuleGeometry(.18, .34, 3, 6);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const m = new THREE.Mesh(bagGeo, bagMat);
    m.rotation.z = Math.PI / 2;
    m.rotation.y = rand(-.12, .12);
    m.position.set(-cols * .21 + c * .42 + (r % 2) * .2, .18 + r * .3, rand(-.04, .04));
    m.scale.set(1, 1, 1.05);
    m.castShadow = true; m.receiveShadow = true;
    g.add(m);
  }
  return g;
}

export function makeTent(w = 5, l = 4) {
  const g = group();
  const fabric = new THREE.MeshStandardMaterial({ color: 0x7e7557, roughness: .96, side: THREE.DoubleSide });
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(w / 2, w / 2, l, 14, 1, true, 0, Math.PI), fabric);
  shell.rotation.z = Math.PI / 2; shell.rotation.y = Math.PI / 2;
  shell.position.y = .1; shell.castShadow = true; shell.receiveShadow = true; g.add(shell);
  for (const z of [-l / 2, l / 2]) {
    const cap = new THREE.Mesh(new THREE.CircleGeometry(w / 2, 14, 0, Math.PI), fabric);
    cap.position.set(0, .1, z); cap.rotation.y = z > 0 ? Math.PI : 0; g.add(cap);
  }
  g.add(box(w + .2, .1, l + .2, MAT.tan, 0, .05, 0));
  // entrance flap
  const flap = box(1.2, 1.5, .04, new THREE.MeshStandardMaterial({ color: 0x615a43, roughness: .95 }), 0, .85, l / 2 + .02);
  g.add(flap);
  return g;
}

export function makeContainer(color = 0x6a6a52) {
  const g = group();
  const mat = new THREE.MeshStandardMaterial({ map: MAT.metal.map, color, roughness: .7, metalness: .4 });
  g.add(box(6.1, 2.6, 2.5, mat, 0, 1.3, 0));
  for (let i = 0; i < 20; i++) g.add(box(.06, 2.4, .06, MAT.darkMetal, -2.9 + i * .3, 1.3, 1.26));
  for (const x of [-1, 1]) {
    g.add(box(.06, 2.5, 2.4, MAT.darkMetal, x * 2.95, 1.3, 0));
    g.add(box(.2, .15, .3, MAT.darkMetal, x * 2.8, 2.0, 1.0));
  }
  g.add(box(.2, 1.8, .1, MAT.darkMetal, .2, 1.2, -1.28));
  g.add(box(1.4, 1.8, .1, MAT.darkMetal, -1.6, 1.2, -1.28));
  g.add(box(.9, .3, .02, MAT.white, -1.2, 1.9, -1.34));
  return g;
}

export function makeWatchtower() {
  const g = group();
  const steel = MAT.darkMetal;
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const leg = cyl(.09, .12, 4.6, 6, steel, x * 1.15, 2.3, z * 1.15);
    leg.rotation.z = -x * .04; leg.rotation.x = z * .04; g.add(leg);
  }
  for (const y of [1.4, 2.9, 4.4]) {
    for (const z of [-1, 1]) g.add(box(2.4, .06, .06, steel, 0, y, z * 1.15));
    for (const x of [-1, 1]) g.add(box(.06, .06, 2.4, steel, x * 1.15, y, 0));
    g.add(box(2.9, .05, .05, steel, 0, y, 1.15).rotateZ(.5));
  }
  g.add(box(3.2, .18, 3.2, MAT.wood, 0, 4.6, 0));
  for (let i = 0; i < 4; i++) {
    g.add(box(3.1, .08, .08, steel, 0, 5.0 + i * .0, -1.55 + i * 1.03));
  }
  // railings
  for (const z of [-1.55, 1.55]) g.add(box(3.1, .07, .07, steel, 0, 5.4, z));
  for (const x of [-1.55, 1.55]) g.add(box(.07, .07, 3.1, steel, x, 5.4, 0));
  for (const x of [-1.55, 0, 1.55]) for (const z of [-1.55, 1.55]) g.add(box(.06, .8, .06, steel, x, 5.0, z));
  // roof
  g.add(box(3.6, .12, 3.6, MAT.olive, 0, 6.1, 0));
  for (const x of [-1.5, 1.5]) g.add(cyl(.06, .06, 1.5, 6, steel, x, 5.6, -1.5));
  // ladder
  for (let i = 0; i < 9; i++) g.add(box(.7, .05, .05, steel, 0, .5 + i * .48, 1.62));
  g.add(box(.05, 4.4, .05, steel, -.35, 2.3, 1.62));
  g.add(box(.05, 4.4, .05, steel, .35, 2.3, 1.62));
  // sandbags + spotlight
  const bags = makeSandbags(2, 4); bags.position.set(0, 4.7, 1.0); g.add(bags);
  g.add(box(.3, .3, .4, MAT.darkMetal, 1.1, 5.5, 1.2));
  const coneMat = new THREE.MeshBasicMaterial({ color: 0xffe0a0, transparent: true, opacity: .1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(1.2, 5, 16, 1, true), coneMat);
  cone.position.set(1.1, 2.8, 1.2); cone.rotation.x = Math.PI; g.add(cone);
  return g;
}

export function makeBarrel(burning = false) {
  const g = group();
  const mat = new THREE.MeshStandardMaterial({ color: burning ? 0x2b2924 : 0x4d5a3f, roughness: .7, metalness: .4 });
  g.add(cyl(.3, .3, .9, 14, mat, 0, .45, 0));
  for (const y of [.2, .5, .78]) g.add(cyl(.315, .315, .05, 14, MAT.darkMetal, 0, y, 0));
  if (!burning) g.add(cyl(.31, .31, .1, 14, MAT.stripe, 0, .62, 0));
  if (burning) {
    g.add(cyl(.24, .3, .18, 10, new THREE.MeshBasicMaterial({ color: 0xff7a22 }), 0, .9, 0));
    g.add(cyl(.1, .18, .4, 8, new THREE.MeshBasicMaterial({ color: 0xffc45a, transparent: true, opacity: .85 }), 0, 1.1, 0));
  }
  return g;
}

export function makeCrate(w = 1.1, h = .8) {
  const g = group();
  g.add(box(w, h, w * .8, MAT.wood, 0, h / 2, 0));
  for (const x of [-1, 1]) g.add(box(.05, h, .06, MAT.darkMetal, x * w / 2, h / 2, 0));
  g.add(box(w + .02, .05, .06, MAT.darkMetal, 0, h - .08, 0));
  g.add(box(w * .4, .18, .01, MAT.white, 0, h * .55, w * .4 + .01));
  return g;
}

export function makeFlag() {
  const g = group();
  g.add(cyl(.035, .05, 6.5, 8, MAT.darkMetal, 0, 3.25, 0));
  g.add(cyl(.08, .1, .2, 8, MAT.darkMetal, 0, .1, 0));
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.3, 12, 6), flagMat());
  cloth.position.set(1.1, 5.6, 0); cloth.rotation.y = .1; g.add(cloth);
  g.userData.cloth = cloth;
  return g;
}

export function makeFloodlight() {
  const g = group();
  g.add(cyl(.08, .12, 5.5, 8, MAT.darkMetal, 0, 2.75, 0));
  g.add(box(.9, .45, .5, MAT.darkMetal, 0, 5.4, 0));
  g.add(box(.7, .3, .06, new THREE.MeshBasicMaterial({ color: 0xfff0c8 }), 0, 5.4, .28));
  const coneMat = new THREE.MeshBasicMaterial({ color: 0xffe6b0, transparent: true, opacity: .07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(2.6, 9, 18, 1, true), coneMat);
  cone.position.set(0, 1.2, 2.0); cone.rotation.x = Math.PI / 2 - .35; g.add(cone);
  return g;
}

export function makeBarrier(len = 2.4) {
  const g = group();
  const m = new THREE.Mesh(new THREE.BoxGeometry(len, 1.0, .7), MAT.concrete);
  m.position.y = .5; m.castShadow = true; m.receiveShadow = true; g.add(m);
  g.add(box(len, .18, .55, MAT.concrete, 0, .05, 0));
  return g;
}

export function makeRocks(count = 8, radius = 2.4) {
  const g = group();
  for (let i = 0; i < count; i++) {
    const r = rand(.2, .8);
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), MAT.burnt);
    const a = Math.random() * Math.PI * 2, d = rand(0, radius);
    m.position.set(Math.cos(a) * d, r * .4, Math.sin(a) * d);
    m.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
    m.castShadow = true; m.receiveShadow = true; g.add(m);
  }
  return g;
}

export function makeBush() {
  const g = group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x6b6544, roughness: 1 });
  for (let i = 0; i < 4; i++) {
    const c = new THREE.Mesh(new THREE.ConeGeometry(rand(.12, .3), rand(.4, .8), 5), mat);
    c.position.set(rand(-.3, .3), .2, rand(-.3, .3));
    c.rotation.z = rand(-.4, .4); c.castShadow = true; g.add(c);
  }
  return g;
}
