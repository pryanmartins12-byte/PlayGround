import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
const TAU = Math.PI * 2;

const SKIN = [0xb07d5b, 0x8d5f43, 0xd0a17d, 0x6f4a36, 0xc18d66, 0x9c6a4d];
const HAIR = [0x241c17, 0x3a2a1f, 0x5a4330, 0x171717, 0x6b5a42];

function mat(color, rough = 0.78, metal = 0.03) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
}

function mesh(geo, material, cast = true) {
  const m = new THREE.Mesh(geo, material);
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
}

// RoundedBoxGeometry is non-indexed while BoxGeometry/CylinderGeometry are
// indexed, so merging them directly fails. Normalize every source geometry to
// the same non-indexed layout with matching attributes before batching.
function mergeReady(geo) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (g === geo) g = geo.clone();
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) {
    const count = g.attributes.position.count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  for (const name of Object.keys(g.attributes)) {
    if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
  }
  g.clearGroups();
  return g;
}

export class Character {
  constructor(scene, options = {}) {
    this.scene = scene;
    this.variant = options.variant || 'player';
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);
    this.height = 1.84;
    this.walkPhase = Math.random() * 6;
    this.aiming = false;
    this.punching = 0;
    this.dead = false;
    this.deadTime = 0;
    this.hitFlash = 0;
    this.health = options.health ?? 100;
    this.maxHealth = this.health;
    this.radius = 0.42;
    this.speed = 0;
    this.velocity = new THREE.Vector3();
    this.build();
    this.setVariant(this.variant);
    scene.add(this.root);
  }

  build() {
    const skinMat = mat(SKIN[0], 0.72);
    const hairMat = mat(HAIR[0], 0.9);
    const jacketMat = mat(0x3c302a, 0.68);
    const shirtMat = mat(0x232526, 0.9);
    const pantsMat = mat(0x25292c, 0.9);
    const bootMat = mat(0x171718, 0.65);
    this.materials = { skinMat, hairMat, jacketMat, shirtMat, pantsMat, bootMat };

    // hips and torso
    this.hips = mesh(new THREE.BoxGeometry(0.4, 0.2, 0.26), pantsMat);
    this.hips.position.y = 0.94;
    this.body.add(this.hips);

    this.torso = mesh(new RoundedBoxGeometry(0.5, 0.62, 0.32, 2, 0.06), jacketMat);
    this.torso.position.y = 1.29;
    this.body.add(this.torso);

    const shirt = mesh(new THREE.BoxGeometry(0.18, 0.56, 0.05), shirtMat, false);
    shirt.position.set(0, 1.28, 0.17);
    this.body.add(shirt);

    const zipper = mesh(new THREE.BoxGeometry(0.018, 0.58, 0.015), mat(0x8c8170, 0.4, 0.6), false);
    zipper.position.set(0, 1.29, 0.185);
    this.body.add(zipper);

    const belt = mesh(new THREE.BoxGeometry(0.43, 0.06, 0.29), bootMat);
    belt.position.y = 1.01;
    this.body.add(belt);

    // collar
    for (const s of [-1, 1]) {
      const c = mesh(new THREE.BoxGeometry(0.16, 0.18, 0.05), jacketMat);
      c.position.set(s * 0.12, 1.54, 0.13);
      c.rotation.z = s * 0.35;
      this.body.add(c);
    }

    this.neck = mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.13, 7), skinMat);
    this.neck.position.y = 1.64;
    this.body.add(this.neck);

    this.head = mesh(new THREE.SphereGeometry(0.145, 16, 12), skinMat);
    this.head.scale.set(0.92, 1.08, 0.96);
    this.head.position.y = 1.79;
    this.body.add(this.head);

    const nose = mesh(new THREE.ConeGeometry(0.035, 0.1, 5), skinMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 1.78, 0.145);
    this.body.add(nose);

    this.hair = mesh(new THREE.SphereGeometry(0.152, 12, 8, 0, TAU, 0, Math.PI * 0.56), hairMat);
    this.hair.position.y = 1.82;
    this.hair.rotation.x = -0.12;
    this.body.add(this.hair);

    const ears = [];
    for (const s of [-1, 1]) {
      const e = mesh(new THREE.SphereGeometry(0.035, 7, 6), skinMat, false);
      e.position.set(s * 0.145, 1.78, 0);
      this.body.add(e);
      ears.push(e);
    }

    // shoulders
    this.arms = {};
    for (const side of ['l', 'r']) {
      const s = side === 'l' ? -1 : 1;
      const g = new THREE.Group();
      g.position.set(s * 0.33, 1.48, 0);
      const arm = mesh(new RoundedBoxGeometry(0.15, 0.65, 0.17, 2, 0.05), jacketMat);
      arm.position.y = -0.32;
      g.add(arm);
      const hand = mesh(new THREE.SphereGeometry(0.085, 8, 6), skinMat);
      hand.position.y = -0.68;
      g.add(hand);
      this.body.add(g);
      this.arms[side] = g;
    }

    // legs
    this.legs = {};
    for (const side of ['l', 'r']) {
      const s = side === 'l' ? -1 : 1;
      const g = new THREE.Group();
      g.position.set(s * 0.14, 0.96, 0);
      const leg = mesh(new RoundedBoxGeometry(0.19, 0.78, 0.22, 2, 0.04), pantsMat);
      leg.position.y = -0.4;
      g.add(leg);
      const boot = mesh(new RoundedBoxGeometry(0.21, 0.16, 0.36, 2, 0.04), bootMat);
      boot.position.set(0, -0.83, 0.07);
      g.add(boot);
      this.body.add(g);
      this.legs[side] = g;
    }

    // shoulder bag strap
    const strap = mesh(new THREE.BoxGeometry(0.06, 0.72, 0.02), mat(0x2a2420, 0.8), false);
    strap.position.set(0.12, 1.29, 0.18);
    strap.rotation.z = -0.32;
    this.body.add(strap);

    // pistol in right hand
    this.pistol = new THREE.Group();
    const gunMat = mat(0x1a1c1d, 0.32, 0.8);
    const slide = mesh(new THREE.BoxGeometry(0.07, 0.075, 0.3), gunMat);
    slide.position.z = 0.08;
    this.pistol.add(slide);
    const grip = mesh(new THREE.BoxGeometry(0.065, 0.18, 0.1), mat(0x24211d, 0.7));
    grip.position.set(0, -0.11, -0.04);
    grip.rotation.x = -0.22;
    this.pistol.add(grip);
    this.pistol.position.set(0, -0.69, 0.09);
    this.pistol.rotation.x = Math.PI / 2;
    this.pistol.visible = false;
    this.arms.r.add(this.pistol);

    // Merge static body parts by material. Limbs stay separate for animation.
    this.body.updateMatrixWorld(true);
    const buckets = new Map();
    const remove = [];
    for (const child of [...this.body.children]) {
      if (!child.isMesh) continue;
      child.updateMatrix();
      const key = child.material.uuid;
      if (!buckets.has(key)) buckets.set(key, { material: child.material, geos: [] });
      const g = mergeReady(child.geometry);
      g.applyMatrix4(child.matrix);
      buckets.get(key).geos.push(g);
      remove.push(child);
    }
    for (const child of remove) this.body.remove(child);
    for (const bucket of buckets.values()) {
      const geo = mergeGeometries(bucket.geos, false);
      bucket.geos.forEach((g) => g.dispose());
      if (!geo) continue;
      const m = new THREE.Mesh(geo, bucket.material);
      m.castShadow = true;
      m.receiveShadow = true;
      this.body.add(m);
    }
  }

  setVariant(variant) {
    this.variant = variant;
    const skin = variant === 'cop' ? SKIN[2] : SKIN[Math.floor(Math.random() * SKIN.length)];
    const hair = HAIR[Math.floor(Math.random() * HAIR.length)];
    this.materials.skinMat.color.setHex(skin);
    this.materials.hairMat.color.setHex(hair);
    if (variant === 'player') {
      this.materials.jacketMat.color.setHex(0x33251f);
      this.materials.jacketMat.roughness = 0.5;
      this.materials.pantsMat.color.setHex(0x272c30);
      this.materials.shirtMat.color.setHex(0x1c2021);
      this.hair.visible = true;
      this.health = 100;
    } else if (variant === 'cop') {
      this.materials.jacketMat.color.setHex(0x202c3c);
      this.materials.pantsMat.color.setHex(0x17202c);
      this.materials.shirtMat.color.setHex(0x273a50);
      this.addCap();
    } else if (variant === 'thug') {
      this.materials.jacketMat.color.setHex(Math.random() < 0.5 ? 0x20201f : 0x3d2421);
      this.materials.pantsMat.color.setHex(0x1e2021);
      this.materials.shirtMat.color.setHex(0x161616);
      this.addBandana();
    } else {
      const jackets = [0x3a3b3a, 0x5b4434, 0x2e4149, 0x564a3f, 0x433034, 0x29372d, 0x51463e];
      const pants = [0x2b3034, 0x3b352d, 0x252b36, 0x36302b];
      this.materials.jacketMat.color.setHex(jackets[Math.floor(Math.random() * jackets.length)]);
      this.materials.pantsMat.color.setHex(pants[Math.floor(Math.random() * pants.length)]);
      this.materials.shirtMat.color.setHex(Math.random() < 0.5 ? 0x2a2a28 : 0x69655a);
      this.health = 35;
    }
    this.maxHealth = this.health;
  }

  addCap() {
    if (this.cap) return;
    this.cap = mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.08, 10), mat(0x17202a, 0.8));
    this.cap.position.y = 1.91;
    this.body.add(this.cap);
    const brim = mesh(new THREE.BoxGeometry(0.25, 0.03, 0.16), mat(0x111820, 0.7));
    brim.position.set(0, 1.88, 0.14);
    this.body.add(brim);
  }

  addBandana() {
    if (this.bandana) return;
    this.bandana = mesh(new THREE.BoxGeometry(0.23, 0.1, 0.02), mat(0x8f2b28, 0.9));
    this.bandana.position.set(0, 1.73, 0.14);
    this.body.add(this.bandana);
  }

  setDead() {
    if (this.dead) return;
    this.dead = true;
    this.deadTime = 0;
    this.pistol.visible = false;
    this.body.rotation.z = 0;
  }

  updatePose(dt, movingSpeed = 0) {
    if (this.dead) {
      this.deadTime += dt;
      const t = Math.min(this.deadTime * 2.5, 1);
      this.body.rotation.z = lerp(0, Math.PI / 2, t);
      this.body.position.y = lerp(0, -0.08, t);
      this.root.rotation.x = lerp(this.root.rotation.x, -0.02, dt * 4);
      return;
    }
    this.hitFlash = Math.max(0, this.hitFlash - dt * 4);
    const spd = movingSpeed;
    this.walkPhase += dt * (spd > 0.1 ? 2.2 + spd * 1.5 : 0.6);
    const swing = spd > 0.1 ? Math.min(0.95, 0.25 + spd * 0.12) : 0;
    const s = Math.sin(this.walkPhase);
    const c = Math.cos(this.walkPhase * 2);
    const run = clamp(spd / 7, 0, 1);

    this.legs.l.rotation.x = s * swing * 0.9;
    this.legs.r.rotation.x = -s * swing * 0.9;
    this.legs.l.rotation.z = 0.01;
    this.legs.r.rotation.z = -0.01;

    if (this.aiming) {
      this.arms.r.rotation.x = lerp(this.arms.r.rotation.x, -1.45, dt * 12);
      this.arms.r.rotation.z = lerp(this.arms.r.rotation.z, -0.05, dt * 10);
      this.arms.l.rotation.x = lerp(this.arms.l.rotation.x, -1.15, dt * 10);
      this.arms.l.rotation.z = lerp(this.arms.l.rotation.z, 0.35, dt * 10);
      this.pistol.visible = true;
    } else if (this.punching > 0) {
      this.punching -= dt;
      const p = 1 - Math.max(0, this.punching) / 0.32;
      this.arms.r.rotation.x = -1.1 - Math.sin(p * Math.PI) * 1.2;
      this.arms.r.rotation.z = -0.2;
      this.arms.l.rotation.x = lerp(this.arms.l.rotation.x, 0.2, dt * 8);
      this.pistol.visible = false;
    } else {
      this.arms.r.rotation.x = lerp(this.arms.r.rotation.x, -s * swing * 0.85, dt * 10);
      this.arms.l.rotation.x = lerp(this.arms.l.rotation.x, s * swing * 0.85, dt * 10);
      this.arms.r.rotation.z = lerp(this.arms.r.rotation.z, 0.04, dt * 8);
      this.arms.l.rotation.z = lerp(this.arms.l.rotation.z, -0.04, dt * 8);
      this.pistol.visible = false;
    }
    const bob = spd > 0.1 ? Math.abs(c) * (0.018 + run * 0.04) : Math.sin(this.walkPhase * 0.7) * 0.008;
    this.body.position.y = bob;
    this.body.rotation.x = lerp(this.body.rotation.x, run * 0.13, dt * 5);
    this.body.rotation.z = lerp(this.body.rotation.z, 0, dt * 5);
    this.head.rotation.y = 0;
    if (this.hitFlash > 0) {
      this.torso.material.emissive?.setHex(0x5c130e);
      this.torso.material.emissiveIntensity = this.hitFlash * 1.5;
    } else {
      this.torso.material.emissive?.setHex(0x000000);
      this.torso.material.emissiveIntensity = 0;
    }
  }

  dispose() {
    this.scene.remove(this.root);
    this.root.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material && o.material !== this.materials.skinMat) o.material.dispose?.();
    });
  }
}

export class Car {
  constructor(scene, options = {}) {
    this.scene = scene;
    this.variant = options.variant || 'sedan';
    this.name = options.name || 'Sentinel';
    this.color = options.color ?? 0x9c8c4a;
    this.group = new THREE.Group();
    this.body = new THREE.Group();
    this.group.add(this.body);
    this.speed = 0;
    this.steer = 0;
    this.yaw = options.rot ?? 0;
    this.group.rotation.y = this.yaw;
    this.radius = 1.25;
    this.health = 100;
    this.driver = null;
    this.isTraffic = false;
    this.isPolice = false;
    this.path = null;
    this.pathT = Math.random();
    this.pathSpeed = options.pathSpeed || 6;
    this.wheelSpin = 0;
    this.handbrake = false;
    this.braking = false;
    this.headlightsOn = false;
    this.sirenOn = false;
    this.sirenPhase = 0;
    this.damage = 0;
    this.build();
    scene.add(this.group);
    if (options.x !== undefined) this.group.position.set(options.x, 0.02, options.z);
  }

  build() {
    const paint = new THREE.MeshStandardMaterial({ color: this.color, roughness: 0.34, metalness: 0.55 });
    const paintDark = new THREE.MeshStandardMaterial({ color: new THREE.Color(this.color).multiplyScalar(0.58), roughness: 0.45, metalness: 0.4 });
    const glass = new THREE.MeshPhysicalMaterial({ color: 0x162026, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.82, envMapIntensity: 1.1 });
    const rubber = new THREE.MeshStandardMaterial({ color: 0x121313, roughness: 0.92 });
    const chrome = new THREE.MeshStandardMaterial({ color: 0x9b9a91, roughness: 0.22, metalness: 0.95 });
    const black = new THREE.MeshStandardMaterial({ color: 0x181919, roughness: 0.55, metalness: 0.25 });
    const red = new THREE.MeshBasicMaterial({ color: 0xb32017 });
    const white = new THREE.MeshBasicMaterial({ color: 0xfff0ce });
    this.mats = { paint, paintDark, glass, rubber, chrome, black, red, white };

    const body = mesh(new RoundedBoxGeometry(1.88, 0.62, 4.42, 3, 0.16), paint);
    body.position.y = 0.72;
    this.body.add(body);
    this.bodyMesh = body;

    const lower = mesh(new RoundedBoxGeometry(1.82, 0.28, 4.1, 2, 0.08), paintDark);
    lower.position.y = 0.42;
    this.body.add(lower);

    const hood = mesh(new RoundedBoxGeometry(1.78, 0.2, 1.25, 2, 0.06), paint);
    hood.position.set(0, 1.02, 1.48);
    this.body.add(hood);
    const trunk = mesh(new RoundedBoxGeometry(1.76, 0.2, 0.95, 2, 0.06), paint);
    trunk.position.set(0, 1.01, -1.68);
    this.body.add(trunk);

    const cabin = mesh(new RoundedBoxGeometry(1.66, 0.58, 2.12, 3, 0.16), glass);
    cabin.position.set(0, 1.24, -0.18);
    this.body.add(cabin);
    this.cabin = cabin;
    const roof = mesh(new RoundedBoxGeometry(1.5, 0.12, 1.55, 2, 0.05), paint);
    roof.position.set(0, 1.52, -0.24);
    this.body.add(roof);

    // B pillars
    for (const s of [-1, 1]) {
      const bp = mesh(new THREE.BoxGeometry(0.035, 0.52, 0.06), black, false);
      bp.position.set(s * 0.76, 1.22, -0.3);
      this.body.add(bp);
    }

    // front / rear glass planes
    const windshield = mesh(new THREE.PlaneGeometry(1.42, 0.5), glass, false);
    windshield.position.set(0, 1.27, 0.92);
    windshield.rotation.x = -0.42;
    this.body.add(windshield);
    const rearGlass = mesh(new THREE.PlaneGeometry(1.38, 0.44), glass, false);
    rearGlass.position.set(0, 1.27, -1.22);
    rearGlass.rotation.x = Math.PI + 0.42;
    this.body.add(rearGlass);

    // bumpers
    for (const z of [-2.24, 2.24]) {
      const b = mesh(new THREE.BoxGeometry(1.88, 0.18, 0.18), black);
      b.position.set(0, 0.58, z);
      this.body.add(b);
    }
    const grille = mesh(new THREE.BoxGeometry(0.9, 0.2, 0.06), chrome);
    grille.position.set(0, 0.77, 2.21);
    this.body.add(grille);
    for (let i = 0; i < 5; i++) {
      const slat = mesh(new THREE.BoxGeometry(0.86, 0.012, 0.02), black, false);
      slat.position.set(0, 0.71 + i * 0.035, 2.25);
      this.body.add(slat);
    }
    const plate = mesh(new THREE.PlaneGeometry(0.48, 0.16), new THREE.MeshBasicMaterial({ color: 0xd8d0aa }), false);
    plate.position.set(0, 0.51, -2.335);
    plate.rotation.y = Math.PI;
    this.body.add(plate);

    // lights
    this.headLamps = [];
    for (const s of [-1, 1]) {
      const h = mesh(new THREE.BoxGeometry(0.4, 0.15, 0.05), white, false);
      h.position.set(s * 0.62, 0.86, 2.24);
      h.userData.keep = true;
      this.body.add(h);
      this.headLamps.push(h);
      const t = mesh(new THREE.BoxGeometry(0.4, 0.13, 0.05), red, false);
      t.position.set(s * 0.62, 0.86, -2.24);
      t.userData.keep = true;
      this.body.add(t);
    }

    // mirrors
    for (const s of [-1, 1]) {
      const m = mesh(new THREE.BoxGeometry(0.16, 0.1, 0.22), paint);
      m.position.set(s * 0.99, 1.15, 0.72);
      this.body.add(m);
    }

    // wheels
    this.wheels = [];
    this.frontWheels = [];
    const wheelGeo = new THREE.CylinderGeometry(0.37, 0.37, 0.24, 16);
    const rimGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.26, 8);
    for (const z of [-1.45, 1.45]) {
      for (const x of [-0.91, 0.91]) {
        const wg = new THREE.Group();
        wg.position.set(x, 0.38, z);
        const tire = mesh(wheelGeo, rubber);
        tire.rotation.z = Math.PI / 2;
        wg.add(tire);
        const rim = mesh(rimGeo, chrome);
        rim.rotation.z = Math.PI / 2;
        wg.add(rim);
        const hub = mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.27, 8), black);
        hub.rotation.z = Math.PI / 2;
        wg.add(hub);
        this.body.add(wg);
        this.wheels.push(wg);
        if (z > 0) this.frontWheels.push(wg);
      }
    }

    // headlight beams
    this.beams = [];
    for (const s of [-1, 1]) {
      const spot = new THREE.SpotLight(0xffe1b0, 0, 38, 0.38, 0.55, 1.2);
      spot.position.set(s * 0.62, 0.85, 2.15);
      const target = new THREE.Object3D();
      target.position.set(s * 0.4, 0.15, 16);
      this.body.add(target);
      spot.target = target;
      this.body.add(spot);
      this.beams.push(spot);
    }

    if (this.variant === 'taxi') {
      const signMat = new THREE.MeshBasicMaterial({ color: 0xffdd8a });
      const sign = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.22, 0.35), signMat);
      sign.position.set(0, 1.68, -0.2);
      this.body.add(sign);
      const c = document.createElement('canvas');
      c.width = 128; c.height = 64;
      const x = c.getContext('2d');
      x.fillStyle = '#f0d271'; x.fillRect(0, 0, 128, 64);
      x.fillStyle = '#151515'; x.font = '900 34px Arial'; x.textAlign = 'center'; x.fillText('TAXI', 64, 44);
      const tx = new THREE.CanvasTexture(c);
      tx.colorSpace = THREE.SRGBColorSpace;
      const label = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.17), new THREE.MeshBasicMaterial({ map: tx }));
      label.position.set(0, 1.68, -0.02);
      this.body.add(label);
    }
    if (this.variant === 'sports') {
      const spoiler = mesh(new THREE.BoxGeometry(1.5, 0.06, 0.32), paintDark);
      spoiler.position.set(0, 1.12, -2.03);
      this.body.add(spoiler);
      for (const s of [-1, 1]) {
        const leg = mesh(new THREE.BoxGeometry(0.06, 0.22, 0.16), black);
        leg.position.set(s * 0.62, 1.01, -2.03);
        this.body.add(leg);
      }
    }
    if (this.variant === 'police') {
      this.isPolice = true;
      const bar = new THREE.Group();
      const base = mesh(new THREE.BoxGeometry(1.25, 0.08, 0.3), black);
      bar.add(base);
      this.sirenMats = [new THREE.MeshBasicMaterial({ color: 0x4b0b0b }), new THREE.MeshBasicMaterial({ color: 0x0b1c4b })];
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.13, 0.25), this.sirenMats[0]);
      r.userData.keep = true;
      r.position.set(-0.33, 0.1, 0);
      bar.add(r);
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.13, 0.25), this.sirenMats[1]);
      b.userData.keep = true;
      b.position.set(0.33, 0.1, 0);
      bar.add(b);
      bar.position.set(0, 1.64, -0.2);
      this.body.add(bar);
      // livery
      const white = new THREE.MeshStandardMaterial({ color: 0xe2e1d9, roughness: 0.4, metalness: 0.35 });
      for (const s of [-1, 1]) {
        const door = mesh(new THREE.PlaneGeometry(1.15, 0.5), white, false);
        door.position.set(s * 0.945, 0.88, 0.1);
        door.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2;
        this.body.add(door);
      }
    }
    if (this.variant === 'van') {
      body.scale.set(1.02, 1.1, 1.04);
      cabin.position.set(0, 1.32, -0.4);
      cabin.scale.set(1, 1.1, 1.3);
      roof.position.set(0, 1.67, -0.4);
      roof.scale.set(1, 1, 1.4);
    }

    // Batch the static shell into one mesh per material. This cuts the car from
    // ~40 draw calls to a handful without changing its silhouette.
    this.body.updateMatrixWorld(true);
    const buckets = new Map();
    const remove = [];
    for (const child of [...this.body.children]) {
      if (!child.isMesh || child.userData.keep) continue;
      child.updateMatrix();
      const key = child.material.uuid;
      if (!buckets.has(key)) buckets.set(key, { material: child.material, geos: [] });
      const g = mergeReady(child.geometry);
      g.applyMatrix4(child.matrix);
      buckets.get(key).geos.push(g);
      remove.push(child);
    }
    for (const child of remove) this.body.remove(child);
    for (const bucket of buckets.values()) {
      const geo = mergeGeometries(bucket.geos, false);
      bucket.geos.forEach((g) => g.dispose());
      if (!geo) continue;
      const m = new THREE.Mesh(geo, bucket.material);
      m.castShadow = true;
      m.receiveShadow = true;
      this.body.add(m);
    }
    this.body.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
  }

  setHeadlights(on) {
    this.headlightsOn = on;
    for (const b of this.beams) b.intensity = on ? 42 : 0;
    for (const h of this.headLamps) h.material = on ? this.mats.white : new THREE.MeshBasicMaterial({ color: 0x3b382d });
  }

  setSiren(on) {
    this.sirenOn = on;
    if (this.sirenMats) {
      this.sirenMats[0].color.setHex(on ? 0xff2118 : 0x4b0b0b);
      this.sirenMats[1].color.setHex(on ? 0x2050ff : 0x0b1c4b);
    }
  }

  updateVisual(dt) {
    if (this.sirenOn) {
      this.sirenPhase += dt * 9;
      if (this.sirenMats) {
        const red = Math.sin(this.sirenPhase) > 0;
        this.sirenMats[0].color.setHex(red ? 0xff2118 : 0x3b0b0b);
        this.sirenMats[1].color.setHex(red ? 0x0b1740 : 0x2050ff);
      }
    }
    this.body.position.y = 0.02 + (this.speed ? Math.abs(Math.sin(this.wheelSpin * 0.5)) * 0.005 : 0);
    this.body.rotation.z = lerp(this.body.rotation.z, -this.steer * clamp(Math.abs(this.speed) / 18, 0, 1) * 0.055, dt * 4);
    this.body.rotation.x = lerp(this.body.rotation.x, -clamp((this.speed - 8) / 40, 0, 0.05), dt * 2);
  }

  step(dt, input, city) {
    const throttle = clamp(input.throttle || 0, -1, 1);
    const steerInput = clamp(input.steer || 0, -1, 1);
    const brake = input.brake || false;
    const handbrake = input.handbrake || false;
    this.handbrake = handbrake;
    this.braking = brake;
    const maxSpeed = this.variant === 'sports' ? 36 : this.variant === 'van' ? 22 : 29;

    if (throttle > 0.05) {
      this.speed += (this.speed < 0 ? 18 : 10.5) * dt * throttle * (1 - clamp(this.speed / (maxSpeed * 1.25), 0, 0.85));
    } else if (throttle < -0.05) {
      this.speed += (this.speed > 0 ? 16 : 7) * dt * throttle * (1 - clamp(Math.abs(this.speed) / 10, 0, 0.8));
    } else {
      this.speed *= Math.exp(-0.75 * dt);
    }
    if (brake) this.speed *= Math.exp(-4.6 * dt);
    if (handbrake) this.speed *= Math.exp(-2.8 * dt);
    if (this.speed > maxSpeed) this.speed = lerp(this.speed, maxSpeed, dt * 2);
    if (this.speed < -9) this.speed = -9;

    const targetSteer = steerInput * (0.62 - clamp(Math.abs(this.speed) / maxSpeed, 0, 1) * 0.26);
    this.steer = lerp(this.steer, targetSteer, 1 - Math.exp(-9 * dt));

    if (Math.abs(this.speed) > 0.2) {
      this.yaw -= this.steer * this.speed * dt / 2.72;
    }
    this.yaw = ((this.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI;
    this.group.rotation.y = this.yaw;

    const fx = Math.sin(this.yaw);
    const fz = Math.cos(this.yaw);
    const nx = this.group.position.x + fx * this.speed * dt;
    const nz = this.group.position.z + fz * this.speed * dt;
    const solved = city.resolveCollision(nx, nz, this.radius);
    const hit = Math.abs(solved.x - nx) + Math.abs(solved.z - nz);
    if (hit > 0.02) {
      this.speed *= -0.16;
      this.health = Math.max(0, this.health - hit * 8);
      this.damage = Math.min(1, this.damage + hit * 0.08);
    }
    this.group.position.x = solved.x;
    this.group.position.z = solved.z;
    const gh = city.getGroundHeight(solved.x, solved.z);
    this.group.position.y = lerp(this.group.position.y, gh + 0.01, 1 - Math.exp(-12 * dt));

    this.wheelSpin += this.speed * dt / 0.37;
    for (const w of this.wheels) w.rotation.x = this.wheelSpin;
    for (const w of this.frontWheels) w.rotation.y = -this.steer * 0.55;
    this.updateVisual(dt);
    return { hit, x: solved.x, z: solved.z };
  }

  updatePath(dt, city, playerPos) {
    if (!this.path) return;
    const len = this.path.getLength();
    let speed = this.pathSpeed;
    if (playerPos) {
      const d = Math.hypot(this.group.position.x - playerPos.x, this.group.position.z - playerPos.z);
      if (d < 7) speed *= 0.15;
    }
    this.pathT = (this.pathT + speed * dt / len) % 1;
    const p = this.path.getPointAt(this.pathT);
    const tan = this.path.getTangentAt(this.pathT);
    const targetYaw = Math.atan2(tan.x, tan.z);
    let diff = ((targetYaw - this.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI;
    this.yaw += diff * Math.min(1, dt * 6);
    this.group.rotation.y = this.yaw;
    this.group.position.x = p.x;
    this.group.position.z = p.z;
    this.group.position.y = lerp(this.group.position.y, city.getGroundHeight(p.x, p.z) + 0.01, 1 - Math.exp(-8 * dt));
    this.speed = speed;
    this.wheelSpin += speed * dt / 0.37;
    for (const w of this.wheels) w.rotation.x = this.wheelSpin;
    for (const w of this.frontWheels) w.rotation.y = -diff * 0.4;
    this.updateVisual(dt);
  }

  dispose() {
    this.scene.remove(this.group);
    this.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) o.material.dispose?.();
    });
  }
}

export class Pedestrian extends Character {
  constructor(scene, options = {}) {
    super(scene, { variant: 'ped' });
    this.path = options.path;
    this.t = Math.random();
    this.speed = options.speed ?? (0.8 + Math.random() * 0.5);
    this.state = 'walk';
    this.fleeTimer = 0;
    this.fleeDir = new THREE.Vector3();
    this.pos = new THREE.Vector3();
    if (this.path) {
      const p = this.path.getPointAt(this.t);
      this.root.position.set(p.x, 0.22, p.z);
    }
    this.root.rotation.y = Math.random() * TAU;
    this.health = 35;
  }

  update(dt, playerPos, city) {
    if (this.dead) {
      this.updatePose(dt, 0);
      return;
    }
    this.fleeTimer = Math.max(0, this.fleeTimer - dt);
    if (this.fleeTimer > 0) {
      this.state = 'flee';
      this.velocity.copy(this.fleeDir).multiplyScalar(4.2);
      const nx = this.root.position.x + this.velocity.x * dt;
      const nz = this.root.position.z + this.velocity.z * dt;
      const s = city.resolveCollision(nx, nz, 0.38);
      this.root.position.x = s.x;
      this.root.position.z = s.z;
      this.root.rotation.y = Math.atan2(this.velocity.x, this.velocity.z);
      this.root.position.y = city.getGroundHeight(s.x, s.z);
      this.updatePose(dt, 4.2);
      return;
    }
    this.state = 'walk';
    if (this.path) {
      const len = this.path.getLength();
      this.t = (this.t + this.speed * dt / len) % 1;
      const p = this.path.getPointAt(this.t);
      const tan = this.path.getTangentAt(this.t);
      this.root.position.x = lerp(this.root.position.x, p.x, 1 - Math.exp(-10 * dt));
      this.root.position.z = lerp(this.root.position.z, p.z, 1 - Math.exp(-10 * dt));
      this.root.position.y = city.getGroundHeight(p.x, p.z);
      const yaw = Math.atan2(tan.x, tan.z);
      let diff = ((yaw - this.root.rotation.y + Math.PI) % TAU + TAU) % TAU - Math.PI;
      this.root.rotation.y += diff * Math.min(1, dt * 5);
    }
    this.updatePose(dt, this.speed);
  }

  fleeFrom(pos) {
    this.fleeDir.set(this.root.position.x - pos.x, 0, this.root.position.z - pos.z).normalize();
    this.fleeTimer = 4 + Math.random() * 3;
  }

  hurt(amount, from) {
    this.health -= amount;
    this.hitFlash = 1;
    if (this.health <= 0) {
      this.setDead();
      return true;
    }
    if (from) this.fleeFrom(from);
    return false;
  }
}

export class Enemy extends Character {
  constructor(scene, options = {}) {
    super(scene, { variant: 'thug', health: options.health ?? 70 });
    this.root.position.set(options.x, 0.2, options.z);
    this.root.rotation.y = Math.random() * TAU;
    this.fireTimer = 1 + Math.random() * 2;
    this.state = 'idle';
    this.dead = false;
    this.pistol.visible = true;
    this.aiming = true;
    this.bar = makeHealthBar();
    this.bar.position.set(0, 2.2, 0);
    this.root.add(this.bar);
  }

  update(dt, playerPos, city, player) {
    if (this.dead) {
      this.updatePose(dt, 0);
      this.bar.visible = false;
      return;
    }
    this.bar.visible = true;
    const dx = playerPos.x - this.root.position.x;
    const dz = playerPos.z - this.root.position.z;
    const dist = Math.hypot(dx, dz);
    const yaw = Math.atan2(dx, dz);
    let diff = ((yaw - this.root.rotation.y + Math.PI) % TAU + TAU) % TAU - Math.PI;
    this.root.rotation.y += diff * Math.min(1, dt * 5);
    let moving = 0;
    if (dist > 9 && dist < 32) {
      const nx = this.root.position.x + Math.sin(yaw) * 2.4 * dt;
      const nz = this.root.position.z + Math.cos(yaw) * 2.4 * dt;
      const s = city.resolveCollision(nx, nz, 0.4);
      this.root.position.x = s.x;
      this.root.position.z = s.z;
      moving = 2.4;
      this.state = 'chase';
    } else {
      this.state = 'shoot';
    }
    this.root.position.y = city.getGroundHeight(this.root.position.x, this.root.position.z);
    this.aiming = true;
    this.pistol.visible = true;
    this.fireTimer -= dt;
    this.updatePose(dt, moving);
    this.bar.scale.x = clamp(this.health / this.maxHealth, 0, 1);
    this.bar.material.color.setHex(this.health > 35 ? 0xcf4d3d : 0x8d221a);
    if (dist < 24 && this.fireTimer <= 0) {
      this.fireTimer = 1.25 + Math.random() * 1.1;
      return { shoot: true, origin: this.root.position.clone().add(new THREE.Vector3(0, 1.3, 0)), damage: 8 + Math.random() * 5 };
    }
    return null;
  }

  hurt(amount) {
    this.health -= amount;
    this.hitFlash = 1;
    if (this.health <= 0) {
      this.setDead();
      return true;
    }
    return false;
  }
}

function makeHealthBar() {
  const g = new THREE.Group();
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.08), new THREE.MeshBasicMaterial({ color: 0x1a0c0a, transparent: true, opacity: 0.7, depthTest: false }));
  bg.renderOrder = 20;
  g.add(bg);
  const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.045), new THREE.MeshBasicMaterial({ color: 0xcf4d3d, depthTest: false }));
  bar.position.z = 0.001;
  bar.renderOrder = 21;
  g.add(bar);
  g.bar = bar;
  g.material = bar.material;
  g.userData.bar = bar;
  return new Proxy(g, {
    get(target, prop) {
      if (prop === 'material') return bar.material;
      if (prop === 'scale') return bar.scale;
      return target[prop];
    },
  });
}

export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.max = 700;
    const geo = new THREE.BufferGeometry();
    this.positions = new Float32Array(this.max * 3);
    this.colors = new Float32Array(this.max * 3);
    this.sizes = new Float32Array(this.max);
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    geo.setAttribute('size', new THREE.BufferAttribute(this.sizes, 1));
    const mat = new THREE.PointsMaterial({ size: 0.12, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false, sizeAttenuation: true });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.particles = [];
    this.tracers = [];
    this.flashes = [];
    this.tmp = new THREE.Vector3();
    this.tracerGeo = new THREE.BufferGeometry();
    this.tracerMat = new THREE.LineBasicMaterial({ color: 0xffd58a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
    for (let i = 0; i < 8; i++) {
      const line = new THREE.Line(new THREE.BufferGeometry(), this.tracerMat.clone());
      line.visible = false;
      line.frustumCulled = false;
      scene.add(line);
      this.tracers.push({ line, life: 0 });
    }
  }

  spawn(pos, color, count, speed = 2, life = 0.6, gravity = 6, size = 0.1) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= this.max) break;
      this.particles.push({
        pos: pos.clone(),
        vel: new THREE.Vector3((Math.random() - 0.5) * speed, Math.random() * speed, (Math.random() - 0.5) * speed),
        life: life * (0.5 + Math.random()),
        maxLife: life,
        color: new THREE.Color(color),
        gravity,
        size,
      });
    }
  }

  blood(pos) {
    this.spawn(pos, 0x6f1c15, 14, 2.4, 0.7, 7, 0.12);
    this.spawn(pos, 0x2a1714, 8, 1.4, 0.9, 5, 0.16);
  }

  sparks(pos) {
    this.spawn(pos, 0xffc36a, 12, 4.5, 0.4, 9, 0.07);
    this.spawn(pos, 0xfff2cc, 5, 2, 0.25, 6, 0.05);
  }

  dust(pos) {
    this.spawn(pos, 0x8a8174, 12, 1.4, 1.1, 1.4, 0.25);
  }

  tracer(a, b) {
    const t = this.tracers.find((x) => x.life <= 0) || this.tracers[0];
    const pos = new Float32Array([a.x, a.y, a.z, b.x, b.y, b.z]);
    t.line.geometry.dispose();
    t.line.geometry = new THREE.BufferGeometry();
    t.line.geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    t.line.visible = true;
    t.line.material.opacity = 0.95;
    t.life = 0.06;
  }

  muzzle(pos) {
    const light = new THREE.PointLight(0xffc16a, 25, 8, 2);
    light.position.copy(pos);
    this.scene.add(light);
    this.flashes.push({ light, life: 0.06 });
    this.sparks(pos);
  }

  update(dt) {
    let i = 0;
    for (const p of this.particles) {
      p.life -= dt;
      if (p.life <= 0) continue;
      p.vel.y -= p.gravity * dt;
      p.pos.addScaledVector(p.vel, dt);
      if (p.pos.y < 0.05) { p.pos.y = 0.05; p.vel.y *= -0.25; p.vel.x *= 0.7; p.vel.z *= 0.7; }
      const idx = i * 3;
      this.positions[idx] = p.pos.x;
      this.positions[idx + 1] = p.pos.y;
      this.positions[idx + 2] = p.pos.z;
      const fade = clamp(p.life / p.maxLife, 0, 1);
      this.colors[idx] = p.color.r * fade;
      this.colors[idx + 1] = p.color.g * fade;
      this.colors[idx + 2] = p.color.b * fade;
      i++;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    this.points.geometry.setDrawRange(0, i);
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
    for (const t of this.tracers) {
      if (t.life > 0) {
        t.life -= dt;
        t.line.material.opacity = Math.max(0, t.life / 0.06) * 0.95;
        if (t.life <= 0) t.line.visible = false;
      }
    }
    for (const f of this.flashes) {
      f.life -= dt;
      f.light.intensity = Math.max(0, f.life / 0.06) * 25;
      if (f.life <= 0) this.scene.remove(f.light);
    }
    this.flashes = this.flashes.filter((f) => f.life > 0);
  }
}
