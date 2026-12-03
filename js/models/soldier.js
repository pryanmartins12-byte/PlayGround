import * as THREE from 'three';
import { MAT, G, group, mesh, box, cyl, sphere, capsule, shadow, makeMuzzle, addSurfaceDetail } from './materials.js';

const matCache = new Map();
function teamMats(team) {
  const key = team;
  if (matCache.has(key)) return matCache.get(key);
  const cfg = team === 'ally'
    ? { uniform: 0x596144, vest: 0x343a28, helmet: 0x3d452f, scarf: 0x2c3324, pack: 0x4a5038 }
    : team === 'player'
      ? { uniform: 0x4a4f3c, vest: 0x2c3026, helmet: 0x363b2b, scarf: 0x5a3226, pack: 0x3a3f2d }
      : { uniform: 0x625c46, vest: 0x383a2c, helmet: 0x444534, scarf: 0x7a2e22, pack: 0x4b4634 };
  const m = {
    uniform: new THREE.MeshStandardMaterial({ color: cfg.uniform, roughness: 0.92, metalness: 0.05 }),
    vest: new THREE.MeshStandardMaterial({ color: cfg.vest, roughness: 0.88, metalness: 0.12 }),
    helmet: new THREE.MeshStandardMaterial({ color: cfg.helmet, roughness: 0.72, metalness: 0.18 }),
    scarf: new THREE.MeshStandardMaterial({ color: cfg.scarf, roughness: 0.95, metalness: 0 }),
    pack: new THREE.MeshStandardMaterial({ color: cfg.pack, roughness: 0.95, metalness: 0.03 }),
    skin: team === 'enemy' ? MAT.skinDark : MAT.skin,
    boot: MAT.black,
    glove: new THREE.MeshStandardMaterial({ color: 0x2c2c24, roughness: 0.9, metalness: 0.05 }),
    goggle: new THREE.MeshStandardMaterial({ color: 0x0b1112, roughness: 0.2, metalness: 0.6 }),
    accent: team === 'enemy' ? MAT.redBright : new THREE.MeshStandardMaterial({ color: 0x6d8fb0, roughness: 0.7 })
  };
  addSurfaceDetail(m.uniform, 7, 0.4, 0.55);
  addSurfaceDetail(m.vest, 8, 0.5, 0.7);
  addSurfaceDetail(m.pack, 9, 0.45, 0.5);
  addSurfaceDetail(m.helmet, 5, 0.2, 0.9);
  matCache.set(key, m);
  return m;
}

function buildRifle(parent, role, m) {
  const g = group(parent, 0.15, 0.23, -0.27);
  g.rotation.x = -0.04;
  box(g, 0.055, 0.1, 0.4, MAT.gun, 0, 0, 0);
  box(g, 0.07, 0.06, 0.18, MAT.gunLight, 0, 0.07, 0.02);
  const barrelLen = role === 'sniper' ? 0.62 : 0.42;
  const barrel = cyl(g, 0.014, 0.014, barrelLen, MAT.gun, 0, 0.02, -0.32 - barrelLen / 2, 8);
  barrel.rotation.x = Math.PI / 2;
  const guard = box(g, 0.06, 0.06, 0.26, MAT.oliveDark, 0, 0.02, -0.26);
  guard.castShadow = true;
  box(g, 0.04, 0.16, 0.08, MAT.gun, 0, -0.1, -0.06).rotation.x = 0.28;
  box(g, 0.05, 0.09, 0.2, MAT.gun, 0, -0.01, 0.28);
  box(g, 0.035, 0.06, 0.09, MAT.gun, 0, 0.1, 0.11);
  if (role === 'sniper') {
    const scope = cyl(g, 0.045, 0.045, 0.3, MAT.gun, 0, 0.15, -0.05, 10);
    scope.rotation.x = Math.PI / 2;
    cyl(g, 0.055, 0.055, 0.05, MAT.gunLight, 0, 0.15, -0.2, 10).rotation.x = Math.PI / 2;
    box(g, 0.03, 0.05, 0.04, MAT.gun, 0, 0.1, -0.18);
  }
  if (role === 'commando') {
    box(g, 0.05, 0.03, 0.16, MAT.oliveDark, 0, 0.095, -0.1);
    cyl(g, 0.025, 0.025, 0.12, MAT.gun, 0, 0.02, -0.64, 8).rotation.x = Math.PI / 2;
  }
  // hands
  sphere(g, 0.055, m.glove, 0.02, -0.05, -0.17);
  sphere(g, 0.055, m.glove, -0.01, -0.02, 0.08);
  const muzzle = makeMuzzle(g, 0, 0.02, -0.32 - barrelLen - 0.02);
  return { group: g, muzzle };
}

export function createSoldierModel(team = 'enemy', role = 'rifleman') {
  const m = teamMats(team);
  const root = new THREE.Group();
  const body = group(root, 0, 0, 0);

  const pelvis = box(body, 0.32, 0.2, 0.24, m.uniform, 0, 0.92, 0);
  const belt = box(body, 0.35, 0.06, 0.26, m.vest, 0, 1.0, 0);

  const torso = group(body, 0, 1.02, 0);
  const torsoMesh = box(torso, 0.43, 0.48, 0.25, m.uniform, 0, 0.24, 0);
  const vest = box(torso, 0.47, 0.34, 0.31, m.vest, 0, 0.22, 0);
  box(torso, 0.4, 0.08, 0.29, m.vest, 0, 0.38, 0);
  box(torso, 0.13, 0.11, 0.05, m.vest, -0.12, 0.2, -0.17);
  box(torso, 0.13, 0.11, 0.05, m.vest, 0.12, 0.2, -0.17);
  box(torso, 0.06, 0.05, 0.04, m.accent, 0.18, 0.31, -0.165);
  box(torso, 0.34, 0.38, 0.16, m.pack, 0, 0.23, 0.2);
  box(torso, 0.08, 0.14, 0.1, m.pack, -0.2, 0.18, 0.13);
  if (role === 'commando') {
    const ant = cyl(torso, 0.008, 0.008, 0.7, MAT.gun, 0.2, 0.6, 0.18, 5);
    ant.rotation.z = -0.16;
    box(torso, 0.12, 0.1, 0.08, MAT.gun, -0.2, 0.4, 0.1);
  }
  // neck / scarf
  cyl(torso, 0.09, 0.11, 0.12, m.scarf, 0, 0.53, 0, 8);
  const headPivot = group(torso, 0, 0.56, 0);
  sphere(headPivot, 0.135, m.skin, 0, 0.12, 0, 14);
  box(headPivot, 0.2, 0.07, 0.08, m.scarf, 0, 0.045, -0.1);
  const helmet = mesh(new THREE.SphereGeometry(0.165, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), m.helmet, 0, 0.14, 0, headPivot);
  helmet.scale.set(1, 0.9, 1.06);
  box(headPivot, 0.24, 0.035, 0.24, m.helmet, 0, 0.08, 0);
  box(headPivot, 0.19, 0.06, 0.045, m.goggle, 0, 0.14, -0.135);
  box(headPivot, 0.08, 0.06, 0.06, MAT.black, 0, 0.1, -0.17);
  if (role === 'sniper') {
    box(headPivot, 0.16, 0.03, 0.08, MAT.oliveDark, 0, 0.225, -0.02);
  }

  function makeArm(side) {
    const sx = side === 'L' ? -1 : 1;
    const shoulder = group(torso, sx * 0.265, 0.42, 0);
    sphere(shoulder, 0.085, m.uniform, 0, 0, 0);
    capsule(shoulder, 0.068, 0.24, m.uniform, 0, -0.15, 0);
    const elbow = group(shoulder, 0, -0.31, 0);
    sphere(elbow, 0.06, m.uniform, 0, 0, 0);
    capsule(elbow, 0.058, 0.24, m.uniform, 0, -0.15, 0);
    sphere(elbow, 0.06, m.glove, 0, -0.31, 0);
    const hand = group(elbow, 0, -0.31, 0);
    box(hand, 0.08, 0.1, 0.09, m.glove, 0, -0.03, -0.02);
    return { shoulder, elbow, hand };
  }
  const armL = makeArm('L');
  const armR = makeArm('R');
  armL.shoulder.rotation.z = 0.12;
  armR.shoulder.rotation.z = -0.12;

  function makeLeg(side) {
    const sx = side === 'L' ? -1 : 1;
    const hip = group(body, sx * 0.135, 0.9, 0);
    capsule(hip, 0.085, 0.28, m.uniform, 0, -0.2, 0);
    box(hip, 0.15, 0.14, 0.05, m.vest, 0, -0.12, -0.07);
    const knee = group(hip, 0, -0.43, 0);
    sphere(knee, 0.075, m.uniform, 0, 0, 0);
    capsule(knee, 0.072, 0.28, m.uniform, 0, -0.18, 0);
    const foot = group(knee, 0, -0.4, 0);
    box(foot, 0.15, 0.13, 0.31, m.boot, 0, -0.02, -0.07);
    box(foot, 0.16, 0.05, 0.12, MAT.rubber, 0, -0.08, -0.15);
    return { hip, knee, foot };
  }
  const legL = makeLeg('L');
  const legR = makeLeg('R');

  const rifle = buildRifle(torso, role, m);
  rifle.group.position.set(0.14, 0.28, -0.22);
  if (role === 'sniper') rifle.group.scale.setScalar(1.05);

  // anchor objects for ragdoll hand-off
  const anchors = {
    pelvis: group(body, 0, 0.92, 0),
    chest: group(torso, 0, 0.3, 0),
    head: group(headPivot, 0, 0.12, 0),
    lElbow: armL.elbow, rElbow: armR.elbow,
    lHand: armL.hand, rHand: armR.hand,
    lKnee: legL.knee, rKnee: legR.knee,
    lFoot: legL.foot, rFoot: legR.foot
  };

  shadow(root);
  return {
    root, body, torso, torsoMesh, vest, headPivot, armL, armR, legL, legR, rifle,
    muzzle: rifle.muzzle, anchors, role, team,
    walkPhase: Math.random() * 10
  };
}

export function animateSoldier(model, t, speed, aiming, dt) {
  const { armL, armR, legL, legR, body, torso, headPivot } = model;
  const walk = Math.min(1, speed / 2.4);
  model.walkPhase += dt * (4 + speed * 1.7);
  const s = Math.sin(model.walkPhase);
  const s2 = Math.sin(model.walkPhase * 2);
  const aim = aiming ? 1 : 0;
  const idle = Math.sin(t * 1.6 + model.walkPhase * 0.1) * 0.02;

  legL.hip.rotation.x = s * 0.62 * walk;
  legR.hip.rotation.x = -s * 0.62 * walk;
  legL.knee.rotation.x = Math.max(0, -s) * 0.65 * walk;
  legR.knee.rotation.x = Math.max(0, s) * 0.65 * walk;
  legL.foot.rotation.x = -Math.max(0, -s) * 0.25 * walk;
  legR.foot.rotation.x = -Math.max(0, s) * 0.25 * walk;

  armL.shoulder.rotation.x = -s * 0.5 * walk * (1 - aim) - aim * 1.15 + idle;
  armR.shoulder.rotation.x = s * 0.5 * walk * (1 - aim) - aim * 1.35 + idle;
  armL.shoulder.rotation.z = 0.12 + aim * 0.08;
  armR.shoulder.rotation.z = -0.12 - aim * 0.08;
  armL.elbow.rotation.x = -aim * 0.45 - Math.max(0, s) * 0.15 * walk;
  armR.elbow.rotation.x = -aim * 0.3;

  body.position.y = Math.abs(s2) * 0.035 * walk + idle * 0.5;
  torso.rotation.x = aim * -0.06 + Math.sin(t * 1.2) * 0.008;
  torso.rotation.y = aim * -0.06;
  headPivot.rotation.x = aim * 0.03;
  headPivot.rotation.y = Math.sin(t * 0.5 + model.walkPhase) * 0.1 * (1 - aim);
  if (model.rifle) {
    model.rifle.group.rotation.x = -0.04 + aim * 0.04;
    model.rifle.group.rotation.y = aim * 0.1;
  }
}

// ------------------------------------------------------------------
// Verlet ragdoll
// ------------------------------------------------------------------
const UP = new THREE.Vector3(0, 1, 0);
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _d = new THREE.Vector3();
const _q = new THREE.Quaternion();

function alignMesh(meshObj, a, b, radius, baseHeight = 1) {
  _d.subVectors(b, a);
  const len = Math.max(0.001, _d.length());
  meshObj.position.copy(a).add(b).multiplyScalar(0.5);
  _q.setFromUnitVectors(UP, _d.normalize());
  meshObj.quaternion.copy(_q);
  meshObj.scale.set(radius, len / baseHeight, radius);
}

export function createRagdoll(anchorWorld, team, role, impulse = new THREE.Vector3(), hitPoint = null, power = 1) {
  const m = teamMats(team);
  const names = ['pelvis', 'chest', 'head', 'lElbow', 'lHand', 'rElbow', 'rHand', 'lKnee', 'lFoot', 'rKnee', 'rFoot'];
  const radii = { pelvis: 0.13, chest: 0.15, head: 0.14, lElbow: 0.075, lHand: 0.075, rElbow: 0.075, rHand: 0.075, lKnee: 0.085, lFoot: 0.1, rKnee: 0.085, rFoot: 0.1 };
  const points = {};
  for (const name of names) {
    const p = anchorWorld[name].clone();
    points[name] = { pos: p, prev: p.clone(), radius: radii[name], name };
  }
  const constraints = [];
  const addC = (a, b, stiff = 1) => constraints.push({ a: points[a], b: points[b], len: points[a].pos.distanceTo(points[b].pos), stiff });
  addC('pelvis', 'chest', 1);
  addC('chest', 'head', 1);
  addC('chest', 'lElbow', 1); addC('lElbow', 'lHand', 1);
  addC('chest', 'rElbow', 1); addC('rElbow', 'rHand', 1);
  addC('pelvis', 'lKnee', 1); addC('lKnee', 'lFoot', 1);
  addC('pelvis', 'rKnee', 1); addC('rKnee', 'rFoot', 1);
  addC('pelvis', 'head', 0.35);
  addC('chest', 'lKnee', 0.22); addC('chest', 'rKnee', 0.22);
  addC('pelvis', 'lElbow', 0.18); addC('pelvis', 'rElbow', 0.18);

  const root = new THREE.Group();
  const torso = mesh(new THREE.BoxGeometry(0.44, 1, 0.26), m.vest, 0, 0, 0, root);
  torso.castShadow = true;
  const chestPlate = mesh(new THREE.BoxGeometry(0.47, 0.4, 0.31), m.vest, 0, 0, 0, root);
  chestPlate.visible = false;
  const headGroup = group(root);
  sphere(headGroup, 0.13, m.skin, 0, 0, 0, 12);
  const helm = mesh(new THREE.SphereGeometry(0.16, 12, 7, 0, Math.PI * 2, 0, Math.PI * 0.56), m.helmet, 0, 0.03, 0, headGroup);
  helm.scale.set(1, 0.9, 1.05);
  box(headGroup, 0.22, 0.03, 0.22, m.helmet, 0, -0.02, 0);
  box(headGroup, 0.18, 0.055, 0.04, m.goggle, 0, 0.02, -0.12);
  const lUpper = mesh(G.unitCyl, m.uniform, 0, 0, 0, root);
  const lFore = mesh(G.unitCyl, m.uniform, 0, 0, 0, root);
  const rUpper = mesh(G.unitCyl, m.uniform, 0, 0, 0, root);
  const rFore = mesh(G.unitCyl, m.uniform, 0, 0, 0, root);
  const lThigh = mesh(G.unitCyl, m.uniform, 0, 0, 0, root);
  const lShin = mesh(G.unitCyl, m.uniform, 0, 0, 0, root);
  const rThigh = mesh(G.unitCyl, m.uniform, 0, 0, 0, root);
  const rShin = mesh(G.unitCyl, m.uniform, 0, 0, 0, root);
  const lHand = sphere(root, 0.075, m.glove, 0, 0, 0, 8);
  const rHand = sphere(root, 0.075, m.glove, 0, 0, 0, 8);
  const lBoot = box(root, 0.15, 0.12, 0.3, m.boot, 0, 0, 0);
  const rBoot = box(root, 0.15, 0.12, 0.3, m.boot, 0, 0, 0);
  const pack = box(root, 0.3, 0.36, 0.14, m.pack, 0, 0, 0);
  // dropped weapon
  const rifle = group(root);
  box(rifle, 0.05, 0.08, 0.48, MAT.gun, 0, 0, 0);
  box(rifle, 0.04, 0.15, 0.07, MAT.gun, 0, -0.08, 0.04);
  shadow(root);

  const v = new THREE.Vector3();
  for (const name of names) {
    const p = points[name];
    const w = name === 'head' ? 1.15 : name === 'chest' ? 1.0 : 0.85;
    v.copy(impulse).multiplyScalar(w * power);
    v.x += (Math.random() - 0.5) * 3 * power;
    v.y += Math.random() * 3.5 * power;
    v.z += (Math.random() - 0.5) * 3 * power;
    p.prev.addScaledVector(v, -0.016);
  }
  if (hitPoint) {
    for (const name of names) {
      const p = points[name];
      const dist = p.pos.distanceTo(hitPoint);
      const f = Math.max(0, 1 - dist / 1.4) * 5 * power;
      p.prev.y -= f * 0.016;
      _a.subVectors(p.pos, hitPoint).normalize();
      p.prev.addScaledVector(_a, -f * 0.016);
    }
  }

  const tmp = new THREE.Vector3();
  const pA = new THREE.Vector3();
  const pB = new THREE.Vector3();
  let age = 0;
  let settled = false;
  let settleTime = 0;

  return {
    root, points, constraints, age, team, role,
    update(dt, groundY = 0) {
      age += dt;
      const steps = dt > 0.024 ? 2 : 1;
      const h = Math.min(dt / steps, 0.02);
      for (let s = 0; s < steps; s++) {
        for (const name in points) {
          const p = points[name];
          const vx = (p.pos.x - p.prev.x) * 0.995;
          const vy = (p.pos.y - p.prev.y) * 0.995;
          const vz = (p.pos.z - p.prev.z) * 0.995;
          p.prev.copy(p.pos);
          p.pos.x += vx;
          p.pos.y += vy - 19 * h * h;
          p.pos.z += vz;
        }
        for (let it = 0; it < 5; it++) {
          for (const c of constraints) {
            const a = c.a.pos, b = c.b.pos;
            tmp.subVectors(b, a);
            const dist = tmp.length() || 0.0001;
            const diff = (dist - c.len) / dist;
            const k = c.stiff * 0.5 * diff;
            a.addScaledVector(tmp, k);
            b.addScaledVector(tmp, -k);
          }
          for (const name in points) {
            const p = points[name];
            if (p.pos.y < p.radius + groundY) {
              p.pos.y = p.radius + groundY;
              const dx = p.pos.x - p.prev.x;
              const dz = p.pos.z - p.prev.z;
              p.prev.x = p.pos.x - dx * 0.72;
              p.prev.z = p.pos.z - dz * 0.72;
              if (p.pos.y - p.prev.y < 0) p.prev.y = p.pos.y;
            }
          }
        }
      }
      // mesh sync
      alignMesh(torso, pA.copy(points.pelvis.pos), pB.copy(points.chest.pos), 1, 1);
      torso.scale.set(0.44, Math.max(0.3, pA.distanceTo(pB)) / 0.44, 0.26);
      torso.scale.y = Math.max(0.3, points.pelvis.pos.distanceTo(points.chest.pos));
      // alignMesh sets uniform x/z radius scale; restore box dims
      torso.scale.set(0.44, Math.max(0.3, points.pelvis.pos.distanceTo(points.chest.pos)), 0.26);
      headGroup.position.copy(points.head.pos);
      headGroup.rotation.set(Math.sin(age * 2) * 0.2, age * 0.4, Math.cos(age * 1.7) * 0.2);
      alignMesh(lUpper, points.chest.pos, points.lElbow.pos, 0.06);
      alignMesh(lFore, points.lElbow.pos, points.lHand.pos, 0.055);
      alignMesh(rUpper, points.chest.pos, points.rElbow.pos, 0.06);
      alignMesh(rFore, points.rElbow.pos, points.rHand.pos, 0.055);
      alignMesh(lThigh, points.pelvis.pos, points.lKnee.pos, 0.08);
      alignMesh(lShin, points.lKnee.pos, points.lFoot.pos, 0.07);
      alignMesh(rThigh, points.pelvis.pos, points.rKnee.pos, 0.08);
      alignMesh(rShin, points.rKnee.pos, points.rFoot.pos, 0.07);
      lHand.position.copy(points.lHand.pos);
      rHand.position.copy(points.rHand.pos);
      lBoot.position.copy(points.lFoot.pos);
      rBoot.position.copy(points.rFoot.pos);
      _a.subVectors(points.lFoot.pos, points.lKnee.pos).normalize();
      lBoot.quaternion.setFromUnitVectors(UP, _a);
      _a.subVectors(points.rFoot.pos, points.rKnee.pos).normalize();
      rBoot.quaternion.setFromUnitVectors(UP, _a);
      pack.position.copy(points.chest.pos).add(_b.set(0, 0.03, 0.13));
      pack.quaternion.copy(torso.quaternion);
      rifle.position.copy(points.rHand.pos).add(_b.set(0.05, 0.1, 0));
      rifle.rotation.set(age * 0.3, age * 0.6, 0.4);
      // settle
      let speed = 0;
      for (const name in points) {
        const p = points[name];
        speed += p.pos.distanceToSquared(p.prev);
      }
      if (speed < 0.00015 && age > 1.2) settleTime += dt; else settleTime = 0;
      settled = settleTime > 1.2;
    },
    get settled() { return settled; },
    launch(imp) {
      for (const name in points) {
        const p = points[name];
        p.prev.addScaledVector(imp, -0.016);
        p.prev.y -= (Math.random() * 4 + 2) * 0.016;
      }
      settleTime = 0; settled = false;
    }
  };
}
