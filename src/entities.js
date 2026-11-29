import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import { makeGlowTexture } from './textures.js';
import { pick, rand, randInt } from './utils.js';

const CAR_GLOW_TEXTURE = makeGlowTexture();

const MAT = {
  tire: new THREE.MeshStandardMaterial({ color: 0x121314, roughness: 0.9 }),
  rim: new THREE.MeshStandardMaterial({ color: 0xaeb1b2, roughness: 0.32, metalness: 0.85 }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0x18262f, roughness: 0.08, metalness: 0.2, transmission: 0.05, transparent: true, opacity: 0.9 }),
  chrome: new THREE.MeshStandardMaterial({ color: 0xd8d8d3, roughness: 0.18, metalness: 0.95 }),
  black: new THREE.MeshStandardMaterial({ color: 0x17191b, roughness: 0.55 }),
  headlight: new THREE.MeshStandardMaterial({ color: 0xfff5d8, emissive: 0xffe3a0, emissiveIntensity: 1.7, roughness: 0.2 }),
  taillight: new THREE.MeshStandardMaterial({ color: 0x991515, emissive: 0xff1a12, emissiveIntensity: 1.1, roughness: 0.3 }),
  policeRed: new THREE.MeshStandardMaterial({ color: 0xcc1616, emissive: 0xff1414, emissiveIntensity: 2.4 }),
  policeBlue: new THREE.MeshStandardMaterial({ color: 0x1144cc, emissive: 0x2266ff, emissiveIntensity: 2.4 }),
  skin: [
    new THREE.MeshStandardMaterial({ color: 0x8d5b3e, roughness: 0.78 }),
    new THREE.MeshStandardMaterial({ color: 0xb37a55, roughness: 0.78 }),
    new THREE.MeshStandardMaterial({ color: 0xd9a17b, roughness: 0.76 }),
    new THREE.MeshStandardMaterial({ color: 0x6d442f, roughness: 0.8 }),
    new THREE.MeshStandardMaterial({ color: 0xe3b48f, roughness: 0.74 }),
  ],
  hair: [
    new THREE.MeshStandardMaterial({ color: 0x17110d, roughness: 0.9 }),
    new THREE.MeshStandardMaterial({ color: 0x3b2719, roughness: 0.9 }),
    new THREE.MeshStandardMaterial({ color: 0x6d5437, roughness: 0.9 }),
    new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.9 }),
  ],
};

const WHEEL_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.52, metalness: 0.35 });

const BODY_MATS = new Map();
function bodyMaterial(color) {
  if (!BODY_MATS.has(color)) {
    BODY_MATS.set(color, new THREE.MeshPhysicalMaterial({
      color,
      roughness: 0.3,
      metalness: 0.66,
      clearcoat: 0.9,
      clearcoatRoughness: 0.22,
    }));
  }
  return BODY_MATS.get(color);
}

const CAR_SPECS = {
  sports: {
    length: 4.5,
    width: 1.92,
    profile: [[-2.22, 0.16], [-2.3, 0.43], [-2.18, 0.58], [-1.62, 0.65], [1.58, 0.66], [2.14, 0.56], [2.25, 0.38], [2.2, 0.16]],
    cabin: [[-1.18, 0.61], [-0.62, 1.09], [0.56, 1.09], [1.22, 0.61]],
    cabinWidth: 1.58,
    wheelZ: 1.38,
    wheelR: 0.4,
    wheelX: 0.93,
    roof: true,
    stance: 0.03,
  },
  sedan: {
    length: 4.6,
    width: 1.86,
    profile: [[-2.3, 0.16], [-2.35, 0.48], [-2.12, 0.64], [-1.5, 0.7], [1.55, 0.7], [2.12, 0.61], [2.32, 0.42], [2.26, 0.16]],
    cabin: [[-1.38, 0.67], [-0.9, 1.19], [0.78, 1.19], [1.42, 0.67]],
    cabinWidth: 1.55,
    wheelZ: 1.44,
    wheelR: 0.38,
    wheelX: 0.9,
    roof: true,
    stance: 0,
  },
  taxi: {
    length: 4.6,
    width: 1.86,
    profile: [[-2.3, 0.16], [-2.35, 0.48], [-2.12, 0.64], [-1.5, 0.7], [1.55, 0.7], [2.12, 0.61], [2.32, 0.42], [2.26, 0.16]],
    cabin: [[-1.38, 0.67], [-0.9, 1.19], [0.78, 1.19], [1.42, 0.67]],
    cabinWidth: 1.55,
    wheelZ: 1.44,
    wheelR: 0.38,
    wheelX: 0.9,
    roof: true,
    stance: 0,
  },
  suv: {
    length: 4.8,
    width: 2.0,
    profile: [[-2.4, 0.18], [-2.45, 0.56], [-2.2, 0.76], [-1.6, 0.82], [1.62, 0.82], [2.2, 0.72], [2.42, 0.5], [2.35, 0.18]],
    cabin: [[-1.62, 0.8], [-1.3, 1.35], [0.9, 1.35], [1.52, 0.8]],
    cabinWidth: 1.7,
    wheelZ: 1.5,
    wheelR: 0.44,
    wheelX: 0.98,
    roof: true,
    stance: 0.05,
  },
  police: {
    length: 4.7,
    width: 1.92,
    profile: [[-2.34, 0.16], [-2.4, 0.48], [-2.18, 0.65], [-1.5, 0.71], [1.58, 0.71], [2.16, 0.61], [2.36, 0.42], [2.3, 0.16]],
    cabin: [[-1.42, 0.68], [-0.94, 1.21], [0.8, 1.21], [1.46, 0.68]],
    cabinWidth: 1.58,
    wheelZ: 1.46,
    wheelR: 0.4,
    wheelX: 0.92,
    roof: true,
    stance: 0,
  },
};

function profileGeometry(points, width, bevel = 0.07) {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) shape.lineTo(points[i][0], points[i][1]);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 2,
  });
  geo.rotateY(-Math.PI / 2);
  geo.translate(width / 2, 0, 0);
  geo.computeVertexNormals();
  return geo;
}

function makeWheel(radius, width) {
  // Tire, rim and hub are merged into one vertex-coloured mesh. A car keeps four
  // independently spinning wheels, but each wheel is now a single draw call.
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 18, 1);
  tireGeo.rotateZ(Math.PI / 2);
  colorize(tireGeo, 0x121314);
  const rimGeo = new THREE.CylinderGeometry(radius * 0.6, radius * 0.6, width + 0.02, 12, 1);
  rimGeo.rotateZ(Math.PI / 2);
  colorize(rimGeo, 0xaeb1b2);
  const hubGeo = new THREE.CylinderGeometry(radius * 0.2, radius * 0.2, width + 0.04, 8);
  hubGeo.rotateZ(Math.PI / 2);
  colorize(hubGeo, 0x17191b);
  const merged = BufferGeometryUtils.mergeGeometries(
    [tireGeo, rimGeo, hubGeo].map((g) => (g.index ? g.toNonIndexed() : g)),
    false
  );
  const wheel = new THREE.Mesh(merged, WHEEL_MAT);
  wheel.castShadow = true;
  wheel.userData.noMerge = true;
  return wheel;
}

function mergeCarStatics(group) {
  const buckets = new Map();
  for (const child of group.children) {
    if (!child.isMesh || child.isSprite) continue;
    if (child.userData.noMerge) continue;
    const mat = child.material;
    if (!mat || Array.isArray(mat) || mat.transparent) continue;
    if (!buckets.has(mat)) buckets.set(mat, []);
    child.updateMatrix();
    const geo = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone();
    geo.applyMatrix4(child.matrix);
    buckets.get(mat).push({ mesh: child, geo });
  }
  for (const [mat, entries] of buckets) {
    if (entries.length < 2) continue;
    const merged = BufferGeometryUtils.mergeGeometries(entries.map((e) => e.geo), false);
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.noMerge = true;
    group.add(mesh);
    for (const e of entries) group.remove(e.mesh);
  }
}

export function createCar({ type = 'sedan', color = 0x2f6a8c, police = false, lowDetail = false } = {}) {
  const spec = CAR_SPECS[type] || CAR_SPECS.sedan;
  const group = new THREE.Group();
  group.name = 'vehicle';

  const body = new THREE.Mesh(profileGeometry(spec.profile, spec.width), bodyMaterial(color));
  body.castShadow = true;
  body.receiveShadow = true;
  body.position.y = spec.stance;
  group.add(body);

  const cabinGeo = profileGeometry(spec.cabin, spec.cabinWidth, 0.035);
  const cabin = new THREE.Mesh(cabinGeo, police ? new THREE.MeshPhysicalMaterial({ color: 0x101820, roughness: 0.1, metalness: 0.3 }) : MAT.glass);
  cabin.castShadow = true;
  cabin.position.y = spec.stance;
  group.add(cabin);

  // Roof skin
  if (spec.roof) {
    const roof = new THREE.Mesh(new RoundedBoxGeometry(spec.cabinWidth * 0.86, 0.09, 1.15, 2, 0.03), bodyMaterial(color));
    roof.position.set(0, (spec.cabin[1][1] + spec.stance) + 0.01, -0.02);
    roof.castShadow = true;
    group.add(roof);
  }

  const wheels = [];
  const wheelGeoY = spec.wheelR;
  if (lowDetail) {
    // One light bar per end and axle-spanning wheels keep distant traffic cheap.
    const headBar = new THREE.Mesh(new RoundedBoxGeometry(spec.width * 0.62, 0.13, 0.07, 2, 0.02), MAT.headlight);
    headBar.position.set(0, 0.55 + spec.stance, -spec.length / 2 + 0.01);
    group.add(headBar);
    const tailBar = new THREE.Mesh(new RoundedBoxGeometry(spec.width * 0.58, 0.12, 0.06, 2, 0.02), MAT.taillight);
    tailBar.position.set(0, 0.55 + spec.stance, spec.length / 2 - 0.01);
    group.add(tailBar);
    for (const z of [-spec.wheelZ, spec.wheelZ]) {
      const axleGeo = new THREE.CylinderGeometry(spec.wheelR, spec.wheelR, spec.width * 0.92, 10, 1);
      axleGeo.rotateZ(Math.PI / 2);
      const axle = new THREE.Mesh(axleGeo, MAT.tire);
      axle.position.set(0, wheelGeoY, z);
      axle.userData.noMerge = true;
      group.add(axle);
      wheels.push(axle);
    }
  } else {
    // Bumpers and side sills
    const bumperF = new THREE.Mesh(new RoundedBoxGeometry(spec.width * 0.98, 0.2, 0.22, 2, 0.05), MAT.black);
    bumperF.position.set(0, 0.34 + spec.stance, -spec.length / 2 + 0.03);
    group.add(bumperF);
    const bumperR = bumperF.clone();
    bumperR.position.z = spec.length / 2 - 0.03;
    group.add(bumperR);

    // Lights
    const headGeo = new RoundedBoxGeometry(0.38, 0.15, 0.08, 2, 0.025);
    const headL = new THREE.Mesh(headGeo, MAT.headlight);
    headL.position.set(-0.62, 0.54 + spec.stance, -spec.length / 2 + 0.02);
    const headR = headL.clone();
    headR.position.x = 0.62;
    group.add(headL, headR);
    const tailGeo = new RoundedBoxGeometry(0.4, 0.13, 0.07, 2, 0.02);
    const tailL = new THREE.Mesh(tailGeo, MAT.taillight);
    tailL.position.set(-0.6, 0.55 + spec.stance, spec.length / 2 - 0.02);
    const tailR = tailL.clone();
    tailR.position.x = 0.6;
    group.add(tailL, tailR);

    // Grille
    const grille = new THREE.Mesh(new RoundedBoxGeometry(0.95, 0.17, 0.06, 2, 0.02), MAT.black);
    grille.position.set(0, 0.42 + spec.stance, -spec.length / 2 + 0.01);
    group.add(grille);

    // Mirrors
    const mirrorGeo = new THREE.BoxGeometry(0.2, 0.12, 0.28);
    const mirrorL = new THREE.Mesh(mirrorGeo, bodyMaterial(color));
    mirrorL.position.set(-spec.width / 2 - 0.04, 0.84 + spec.stance, -0.55);
    const mirrorR = mirrorL.clone();
    mirrorR.position.x = spec.width / 2 + 0.04;
    group.add(mirrorL, mirrorR);

    // Plate
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.14), new THREE.MeshStandardMaterial({ color: 0xe8e7dd, roughness: 0.6 }));
    plate.position.set(0, 0.3, -spec.length / 2 - 0.015);
    plate.rotation.y = Math.PI;
    group.add(plate);

    for (const x of [-spec.wheelX, spec.wheelX]) {
      for (const z of [-spec.wheelZ, spec.wheelZ]) {
        const w = makeWheel(spec.wheelR, 0.3);
        w.position.set(x, wheelGeoY, z);
        group.add(w);
        wheels.push(w);
      }
    }
  }

  if (police) {
    const bar = new THREE.Mesh(new RoundedBoxGeometry(1.16, 0.11, 0.28, 2, 0.04), MAT.black);
    bar.position.set(0, spec.cabin[1][1] + 0.08, -0.05);
    group.add(bar);
    const red = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.1, 0.22, 2, 0.03), MAT.policeRed);
    red.position.set(-0.3, spec.cabin[1][1] + 0.15, -0.05);
    red.userData.noMerge = true;
    const blue = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.1, 0.22, 2, 0.03), MAT.policeBlue);
    blue.position.set(0.3, spec.cabin[1][1] + 0.15, -0.05);
    blue.userData.noMerge = true;
    group.add(red, blue);
    group.userData.lightRed = red;
    group.userData.lightBlue = blue;

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(spec.width + 0.02, 0.22, 1.2), new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.4 }));
    stripe.position.set(0, 0.62, 0.12);
    group.add(stripe);
    const badge = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.26), new THREE.MeshBasicMaterial({ color: 0x1a4da0 }));
    badge.position.set(0, 0.62, -1.18);
    group.add(badge);
  }

  if (type === 'taxi') {
    const sign = new THREE.Mesh(new RoundedBoxGeometry(0.6, 0.17, 0.3, 2, 0.04), new THREE.MeshStandardMaterial({ color: 0xf1cf54, emissive: 0x6e5600, emissiveIntensity: 0.4 }));
    sign.position.set(0, spec.cabin[1][1] + 0.18, -0.1);
    group.add(sign);
  }

  // Subtle contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(spec.width * 1.15, spec.length * 1.05),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.26, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  group.add(shadow);

  // Night-time light bloom. Opacity is driven by environment.js so the whole
  // fleet shares one small state update instead of dozens of real spotlights.
  const headMat = new THREE.SpriteMaterial({
    map: CAR_GLOW_TEXTURE,
    color: 0xfff1c4,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const headGlow = new THREE.Sprite(headMat);
  headGlow.scale.set(2.3, 1.55, 1);
  headGlow.position.set(0, 0.5 + spec.stance, -spec.length / 2 - 0.12);
  group.add(headGlow);
  const tailMat = new THREE.SpriteMaterial({
    map: CAR_GLOW_TEXTURE,
    color: 0xff3826,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const tailGlow = new THREE.Sprite(tailMat);
  tailGlow.scale.set(1.55, 1.05, 1);
  tailGlow.position.set(0, 0.5 + spec.stance, spec.length / 2 + 0.1);
  group.add(tailGlow);

  mergeCarStatics(group);

  group.userData = {
    ...group.userData,
    type,
    wheels,
    width: spec.width,
    length: spec.length,
    isCar: true,
    speed: 0,
    heading: 0,
    glow: { headMat, tailMat, headGlow, tailGlow },
  };
  return group;
}

export function createCharacter({ jacket = 0x2b3238, pants = 0x263341, skin = 0, hair = 0, cap = false, vest = false, backpack = false, simple = false } = {}) {
  const root = new THREE.Group();
  root.name = 'character';
  const skinMat = MAT.skin[skin % MAT.skin.length];
  const hairMat = MAT.hair[hair % MAT.hair.length];
  const jacketMat = new THREE.MeshStandardMaterial({ color: jacket, roughness: 0.78 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pants, roughness: 0.85 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xe6e1d6, roughness: 0.55 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0xd8d4c8, roughness: 0.85 });

  if (simple) {
    const torso = new THREE.Mesh(new RoundedBoxGeometry(0.55, 0.7, 0.32, 2, 0.07), jacketMat);
    torso.position.y = 1.18;
    torso.castShadow = true;
    root.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.185, 12, 9), skinMat);
    head.scale.set(0.92, 1.1, 0.92);
    head.position.y = 1.64;
    head.castShadow = true;
    root.add(head);
    const hairMesh = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
    hairMesh.scale.set(0.93, 0.9, 0.93);
    hairMesh.position.y = 1.68;
    root.add(hairMesh);
    if (cap) {
      const capMesh = new THREE.Mesh(new THREE.SphereGeometry(0.195, 12, 7, 0, Math.PI * 2, 0, Math.PI * 0.5), new THREE.MeshStandardMaterial({ color: 0x171b1e, roughness: 0.8 }));
      capMesh.position.y = 1.7;
      root.add(capMesh);
    }
    const makeSimpleLimb = (mat, w, h, d) => {
      const pivot = new THREE.Group();
      const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.04), mat);
      mesh.position.y = -h / 2;
      mesh.castShadow = true;
      pivot.add(mesh);
      return pivot;
    };
    const leftLeg = makeSimpleLimb(pantsMat, 0.22, 0.82, 0.25);
    leftLeg.position.set(-0.145, 0.92, 0);
    const rightLeg = makeSimpleLimb(pantsMat, 0.22, 0.82, 0.25);
    rightLeg.position.set(0.145, 0.92, 0);
    root.add(leftLeg, rightLeg);
    for (const [leg, x] of [[leftLeg, -0.145], [rightLeg, 0.145]]) {
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.12, 0.34), shoeMat);
      shoe.position.set(0, -0.79, -0.05);
      leg.add(shoe);
    }
    const leftArm = makeSimpleLimb(jacketMat, 0.17, 0.66, 0.2);
    leftArm.position.set(-0.36, 1.42, 0);
    const rightArm = makeSimpleLimb(jacketMat, 0.17, 0.66, 0.2);
    rightArm.position.set(0.36, 1.42, 0);
    root.add(leftArm, rightArm);
    const gun = new THREE.Group();
    gun.visible = false;

    // Rain umbrella, hidden until the weather turns.
    const umbrella = new THREE.Group();
    const umbPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.95, 5),
      new THREE.MeshStandardMaterial({ color: 0x24282b, roughness: 0.7 })
    );
    umbPole.position.y = 0.48;
    const umbCanopy = new THREE.Mesh(
      new THREE.ConeGeometry(0.62, 0.3, 12, 1, true),
      new THREE.MeshStandardMaterial({ color: pick([0x2f4d63, 0x8e3c34, 0x3f5b44, 0x242b3c, 0x9a8352]), roughness: 0.72, side: THREE.DoubleSide })
    );
    umbCanopy.position.y = 0.95;
    umbrella.add(umbPole, umbCanopy);
    umbrella.position.set(0.28, 1.55, 0.04);
    umbrella.visible = false;
    root.add(umbrella);

    // Glowing phone for a few night-time pedestrians.
    const phone = new THREE.Group();
    const phoneBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.085, 0.15, 0.022),
      new THREE.MeshStandardMaterial({ color: 0x111417, roughness: 0.45, metalness: 0.4 })
    );
    const phoneScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.068, 0.12),
      new THREE.MeshBasicMaterial({ color: 0xbfe6ff, toneMapped: false })
    );
    phoneScreen.position.z = 0.013;
    phone.add(phoneBody, phoneScreen);
    phone.position.set(0, -0.62, 0.1);
    phone.rotation.x = -0.55;
    phone.visible = false;
    rightArm.add(phone);

    root.userData = { isCharacter: true, parts: { torso, head, leftLeg, rightLeg, leftArm, rightArm, gun, hair: hairMesh, umbrella, phone } };
    return root;
  }

  const torso = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.68, 0.33, 2, 0.08), vest ? shirtMat : jacketMat);
  torso.position.y = 1.18;
  torso.castShadow = true;
  root.add(torso);

  if (vest) {
    const vestMesh = new THREE.Mesh(new RoundedBoxGeometry(0.6, 0.54, 0.37, 2, 0.05), new THREE.MeshStandardMaterial({ color: 0x1e2833, roughness: 0.7 }));
    vestMesh.position.y = 1.22;
    root.add(vestMesh);
  }

  // Jacket collar / zipper
  const collar = new THREE.Mesh(new RoundedBoxGeometry(0.33, 0.12, 0.36, 2, 0.04), new THREE.MeshStandardMaterial({ color: 0x14181c, roughness: 0.7 }));
  collar.position.set(0, 1.47, 0.0);
  root.add(collar);
  const zip = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.52, 0.02), new THREE.MeshStandardMaterial({ color: 0x8b8b83, metalness: 0.7, roughness: 0.35 }));
  zip.position.set(0, 1.16, 0.18);
  root.add(zip);

  if (backpack) {
    const packMat = new THREE.MeshStandardMaterial({ color: 0x2d3432, roughness: 0.86 });
    const pack = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.5, 0.22, 2, 0.07), packMat);
    pack.position.set(0, 1.16, -0.23);
    pack.castShadow = true;
    root.add(pack);
    const pocket = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.2, 0.08, 2, 0.03), new THREE.MeshStandardMaterial({ color: 0x1f2524, roughness: 0.9 }));
    pocket.position.set(0, 1.02, -0.37);
    root.add(pocket);
    for (const x of [-0.19, 0.19]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.5, 0.04), new THREE.MeshStandardMaterial({ color: 0x1a1f1e, roughness: 0.9 }));
      strap.position.set(x, 1.25, -0.17);
      strap.rotation.x = 0.06;
      root.add(strap);
    }
  }

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.185, 16, 12), skinMat);
  head.scale.set(0.92, 1.1, 0.92);
  head.position.y = 1.64;
  head.castShadow = true;
  root.add(head);

  const hairMesh = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
  hairMesh.scale.set(0.93, 0.9, 0.93);
  hairMesh.position.y = 1.68;
  root.add(hairMesh);

  if (cap) {
    const capMesh = new THREE.Mesh(new THREE.SphereGeometry(0.195, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), new THREE.MeshStandardMaterial({ color: 0x111417, roughness: 0.8 }));
    capMesh.position.y = 1.7;
    root.add(capMesh);
    const brim = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.035, 0.2, 2, 0.02), new THREE.MeshStandardMaterial({ color: 0x111417, roughness: 0.8 }));
    brim.position.set(0, 1.69, 0.16);
    root.add(brim);
  }

  // Eyes / stubble hint
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x14110e });
  for (const x of [-0.065, 0.065]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.013, 6, 6), eyeMat);
    eye.position.set(x, 1.66, 0.17);
    root.add(eye);
  }

  function makeLimb(mat, w, h, d) {
    const pivot = new THREE.Group();
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.045), mat);
    mesh.position.y = -h / 2;
    mesh.castShadow = true;
    pivot.add(mesh);
    return pivot;
  }

  const leftLeg = makeLimb(pantsMat, 0.22, 0.82, 0.25);
  leftLeg.position.set(-0.145, 0.92, 0);
  const rightLeg = makeLimb(pantsMat, 0.22, 0.82, 0.25);
  rightLeg.position.set(0.145, 0.92, 0);
  root.add(leftLeg, rightLeg);

  const leftShoe = new THREE.Mesh(new RoundedBoxGeometry(0.23, 0.13, 0.36, 2, 0.04), shoeMat);
  leftShoe.position.set(0, -0.79, -0.055);
  leftLeg.add(leftShoe);
  const rightShoe = leftShoe.clone();
  rightLeg.add(rightShoe);

  const leftArm = makeLimb(jacketMat, 0.17, 0.66, 0.2);
  leftArm.position.set(-0.36, 1.42, 0);
  leftArm.rotation.z = 0.06;
  const rightArm = makeLimb(jacketMat, 0.17, 0.66, 0.2);
  rightArm.position.set(0.36, 1.42, 0);
  rightArm.rotation.z = -0.06;
  root.add(leftArm, rightArm);

  const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), skinMat);
  leftHand.position.y = -0.68;
  leftArm.add(leftHand);
  const rightHand = leftHand.clone();
  rightArm.add(rightHand);

  // Pistol in right hand
  const gun = new THREE.Group();
  const slide = new THREE.Mesh(new RoundedBoxGeometry(0.065, 0.075, 0.3, 2, 0.015), new THREE.MeshStandardMaterial({ color: 0x1c1f22, metalness: 0.8, roughness: 0.35 }));
  slide.position.z = 0.1;
  const grip = new THREE.Mesh(new RoundedBoxGeometry(0.06, 0.15, 0.09, 2, 0.012), new THREE.MeshStandardMaterial({ color: 0x23272a, roughness: 0.7 }));
  grip.position.set(0, -0.08, -0.02);
  grip.rotation.x = 0.18;
  gun.add(slide, grip);
  gun.position.set(0, -0.66, 0.08);
  gun.rotation.x = 0.08;
  rightArm.add(gun);

  root.userData = { isCharacter: true, parts: { torso, head, leftLeg, rightLeg, leftArm, rightArm, gun, hair: hairMesh } };
  return root;
}

function leafGeometry(length, width, droop) {
  const segs = 9;
  const positions = [];
  const uvs = [];
  const indices = [];
  const colors = [];
  const colA = new THREE.Color(0x365b28);
  const colB = new THREE.Color(0x658b3e);
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const x = t * length;
    const y = Math.sin(t * Math.PI * 0.75) * 0.25 - t * t * droop;
    const w = Math.sin(t * Math.PI) * width + 0.015;
    positions.push(x, y, -w, x, y, w);
    uvs.push(t, 0, t, 1);
    const c = colA.clone().lerp(colB, t * 0.8);
    colors.push(c.r, c.g, c.b, c.r, c.g, c.b);
    if (i < segs) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function cylinderBetween(a, b, r1, r2, color, radial = 7) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(r2, r1, len, radial, 1);
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  const m = new THREE.Matrix4().compose(new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5), quat, new THREE.Vector3(1, 1, 1));
  geo.applyMatrix4(m);
  const colors = new Float32Array(geo.attributes.position.count * 3);
  const c = new THREE.Color(color);
  for (let i = 0; i < geo.attributes.position.count; i++) {
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

const palmVariants = [];
export function createPalmGeometry(variant = 0) {
  if (palmVariants[variant]) return palmVariants[variant];
  const geos = [];
  const height = 7.2 + variant * 1.2;
  const lean = (variant - 1) * 0.55;
  const points = [];
  for (let i = 0; i <= 5; i++) {
    const t = i / 5;
    points.push(new THREE.Vector3(Math.sin(t * 1.9) * lean * t, t * height, Math.cos(t * 1.9) * lean * t * 0.4));
  }
  for (let i = 0; i < points.length - 1; i++) {
    geos.push(cylinderBetween(points[i], points[i + 1], 0.2 - i * 0.018, 0.18 - i * 0.02, 0x6b5135, 7));
  }
  const top = points[points.length - 1];
  const fronds = 10 + variant * 2;
  for (let i = 0; i < fronds; i++) {
    const ang = (i / fronds) * Math.PI * 2 + variant * 0.3;
    const len = 3.5 + Math.random() * 1.3;
    const geo = leafGeometry(len, 0.42 + Math.random() * 0.14, 1.15 + Math.random() * 0.55);
    geo.rotateY(ang);
    geo.rotateZ(0.15 + Math.random() * 0.3);
    geo.translate(top.x, top.y - 0.05, top.z);
    geos.push(geo);
  }
  // Coconuts
  for (let i = 0; i < 3; i++) {
    const geo = new THREE.SphereGeometry(0.16, 6, 5);
    geo.translate(top.x + Math.cos(i * 2.1) * 0.24, top.y - 0.22, top.z + Math.sin(i * 2.1) * 0.24);
    const c = new Float32Array(geo.attributes.position.count * 3).fill(0.32);
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
    geos.push(geo);
  }
  const merged = BufferGeometryUtils.mergeGeometries(geos, false);
  merged.computeVertexNormals();
  palmVariants[variant] = merged;
  return merged;
}

export function createPalm(variant = 0) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(createPalmGeometry(variant), mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

const treeGeometries = [];
function colorize(geo, color) {
  const c = new THREE.Color(color);
  const arr = new Float32Array(geo.attributes.position.count * 3);
  for (let i = 0; i < geo.attributes.position.count; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

export function createTreeGeometry(variant = 0) {
  if (treeGeometries[variant]) return treeGeometries[variant];
  const geos = [];
  const trunk = new THREE.CylinderGeometry(0.15, 0.24, 2.6, 7);
  trunk.translate(0, 1.3, 0);
  geos.push(colorize(trunk, 0x5b432f));
  const leaf = variant ? 0x3e5f2d : 0x4e6c33;
  const crowns = [
    [0, 3.0, 0, 1.3], [-0.8, 2.7, 0.3, 0.85], [0.7, 2.75, -0.2, 0.9], [0.1, 3.5, 0.15, 0.8],
  ];
  for (const [x, y, z, s] of crowns) {
    const crown = new THREE.IcosahedronGeometry(1.35, 1);
    crown.scale(s, s, s);
    crown.translate(x, y, z);
    geos.push(colorize(crown, leaf));
  }
  const merged = BufferGeometryUtils.mergeGeometries(geos.map((g) => (g.index ? g.toNonIndexed() : g)), false);
  merged.computeVertexNormals();
  treeGeometries[variant] = merged;
  return merged;
}

export function createTree(variant = 0) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  const mesh = new THREE.Mesh(createTreeGeometry(variant), mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function createStreetlight() {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x34393a, roughness: 0.55, metalness: 0.65 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.11, 6.8, 8), metal);
  pole.position.y = 3.4;
  pole.castShadow = true;
  g.add(pole);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.7, 6), metal);
  arm.rotation.z = Math.PI / 2;
  arm.position.set(0.8, 6.65, 0);
  g.add(arm);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 0.3), new THREE.MeshStandardMaterial({ color: 0x2b3032, emissive: 0xffdf9a, emissiveIntensity: 1.2 }));
  head.position.set(1.55, 6.58, 0);
  g.add(head);
  return g;
}

export function createMissionMarker(color = 0xf5c84b) {
  const g = new THREE.Group();
  const beamMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 10, 24, 1, true), beamMat);
  beam.position.y = 5;
  g.add(beam);
  const ringMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.9, 2.2, 40), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;
  g.add(ring);
  const ring2 = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.25, 36), ringMat.clone());
  ring2.rotation.x = -Math.PI / 2;
  ring2.position.y = 0.07;
  g.add(ring2);
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 5.8, 8), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }));
  core.position.y = 2.9;
  g.add(core);
  const iconMat = new THREE.MeshBasicMaterial({ color: 0xffd75e, transparent: true, opacity: 0.95 });
  const icon = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), iconMat);
  icon.scale.set(0.72, 1.35, 0.72);
  icon.position.y = 6.4;
  g.add(icon);
  const haloMat = new THREE.SpriteMaterial({ color: 0xffc83d, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending });
  const halo = new THREE.Sprite(haloMat);
  halo.scale.set(2.5, 2.5, 1);
  halo.position.y = 6.4;
  g.add(halo);
  g.userData = { ring, ring2, beam, core, icon, halo };
  return g;
}

export function createCone(color = 0xff6a00) {
  const g = new THREE.Group();
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.72, 10), new THREE.MeshStandardMaterial({ color, roughness: 0.7 }));
  cone.position.y = 0.36;
  g.add(cone);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.13, 10), new THREE.MeshStandardMaterial({ color: 0xf2eee3, roughness: 0.6 }));
  band.position.y = 0.42;
  g.add(band);
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.5), new THREE.MeshStandardMaterial({ color: 0x2a2a28, roughness: 0.8 }));
  base.position.y = 0.03;
  g.add(base);
  return g;
}

export function createCharacterSet(count = 30) {
  const jackets = [0x33404a, 0x8e3c34, 0x3f5b44, 0x9a8352, 0x242b3c, 0xb2b0a4, 0x5d3c56, 0x2f6a77, 0xd06c3b];
  const pants = [0x26313c, 0x3a3a3a, 0x5c4b3a, 0x1c2732, 0x6a665c, 0x2f3846];
  const result = [];
  for (let i = 0; i < count; i++) {
    result.push(createCharacter({
      jacket: pick(jackets),
      pants: pick(pants),
      skin: randInt(0, 4),
      hair: randInt(0, 3),
      cap: Math.random() > 0.72,
      simple: true,
    }));
  }
  return result;
}

export function createTracer(start, end, color = 0xffdf8c) {
  const geo = new THREE.BufferGeometry().setFromPoints([start, end]);
  const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending });
  const line = new THREE.Line(geo, mat);
  line.userData.life = 0.08;
  return line;
}

export function createMuzzleFlash() {
  const spriteMat = new THREE.SpriteMaterial({ color: 0xffdd88, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const sprite = new THREE.Sprite(spriteMat);
  sprite.scale.set(0.7, 0.7, 1);
  return sprite;
}

export { MAT };
