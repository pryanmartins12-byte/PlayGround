import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import {
  makeAsphaltTexture, makeConcreteTexture, makeSandTexture, makeGrassTexture,
  makeFacadeTexture, makeRoofTexture, makeBillboardTexture, makeStoreSignTexture,
  makeCloudTexture, makeGlowTexture,
} from './textures.js';
import {
  createPalmGeometry, createTreeGeometry, createTree, createCone,
} from './entities.js';
import { makeCanvas, canvasTexture, rand, randInt, pick, clamp, mulberry32 } from './utils.js';

export const CITY = {
  roadWidth: 16,
  spacing: 52,
  roads: [-208, -156, -104, -52, 0, 52, 104, 156, 208],
  blocks: [-182, -130, -78, -26, 26, 78, 130, 182],
  extent: 238,
  spawn: { x: -207.5, z: 38, yaw: 0 },
  missionCar: { x: -202.4, z: 8, yaw: 0 },
  garage: { x: 104, z: -104 },
  beachEdge: -216,
  waterEdge: -282,
};

const SIGN_NAMES = ['LIQUOR', 'TACOS', 'MOTEL', 'PAWN', 'SUNSET', 'DINER', 'VINYL', 'GARAGE', 'BARBER', 'DONUTS'];
const AWNING_COLORS = [0xb84438, 0x2f756a, 0xb28a36, 0x365b84, 0x8a4b76, 0x58723d];

function makeStorefrontMaterials() {
  return {
    glass: new THREE.MeshPhysicalMaterial({ color: 0x1b2c34, roughness: 0.12, metalness: 0.25, transparent: true, opacity: 0.92 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x1a1d1e, roughness: 0.7 }),
  };
}

function makeOcean() {
  const geo = new THREE.PlaneGeometry(1200, 1600, 180, 180);
  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.4, 0.4, -0.8).normalize() },
    uDeep: { value: new THREE.Color(0x0d3e56) },
    uShallow: { value: new THREE.Color(0x2b8290) },
    uFog: { value: new THREE.Color(0xc0cdd3) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      uniform float uTime;
      varying vec3 vWorld;
      varying vec3 vNormalW;
      void main() {
        vec3 p = position;
        float w1 = sin(p.x * 0.045 + uTime * 0.85) * 0.32;
        float w2 = sin(p.y * 0.075 - uTime * 0.62) * 0.22;
        float w3 = sin((p.x + p.y) * 0.12 + uTime * 1.2) * 0.09;
        p.z += w1 + w2 + w3;
        vec4 world = modelMatrix * vec4(p, 1.0);
        vWorld = world.xyz;
        vNormalW = normalize(vec3(-cos(p.x * 0.045 + uTime * 0.85) * 0.045, 1.0, -cos(p.y * 0.075 - uTime * 0.62) * 0.075));
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */`
      uniform vec3 uSunDir;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform vec3 uFog;
      varying vec3 vWorld;
      varying vec3 vNormalW;
      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorld);
        vec3 n = normalize(vNormalW);
        float fres = pow(1.0 - max(dot(n, viewDir), 0.0), 2.0);
        vec3 refl = reflect(-viewDir, n);
        float spec = pow(max(dot(refl, normalize(uSunDir)), 0.0), 120.0);
        float shallow = smoothstep(-270.0, -470.0, vWorld.x);
        vec3 col = mix(uShallow, uDeep, shallow);
        col = mix(col, vec3(0.56, 0.72, 0.78), fres * 0.58);
        col += vec3(1.0, 0.72, 0.38) * spec * 1.6;
        float dist = length(cameraPosition - vWorld);
        col = mix(col, uFog, smoothstep(420.0, 1200.0, dist));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(-700, -0.22, 0);
  mesh.receiveShadow = false;
  mesh.userData.uniforms = uniforms;
  return mesh;
}

function makeFoam() {
  const c = makeCanvas(512, 128);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 128);
  for (let i = 0; i < 60; i++) {
    const x = Math.random() * 512;
    const y = 20 + Math.random() * 90;
    const g = ctx.createRadialGradient(x, y, 0, x, y, 20 + Math.random() * 60);
    g.addColorStop(0, 'rgba(255,255,255,.4)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, 30 + Math.random() * 70, 4 + Math.random() * 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = canvasTexture(c, { repeat: [5, 1] });
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(20, 560), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(-278, 0.06, 0);
  return mesh;
}

function makeClouds(scene) {
  const tex = makeCloudTexture();
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.65, depthWrite: false });
  const clouds = new THREE.Group();
  for (let i = 0; i < 14; i++) {
    const s = new THREE.Sprite(mat);
    const scale = rand(70, 180);
    s.scale.set(scale, scale * rand(0.2, 0.36), 1);
    s.position.set(rand(-500, 500), rand(80, 180), rand(-600, -150));
    s.userData.speed = rand(0.3, 1.0);
    clouds.add(s);
  }
  scene.add(clouds);
  return clouds;
}

function makeHills(scene) {
  const group = new THREE.Group();
  const colors = [0x6b725a, 0x7c7d66, 0x616b57, 0x85806c];
  const hills = [
    [-380, -520, 250, 95], [-140, -560, 300, 120], [140, -570, 280, 105],
    [390, -530, 260, 92], [520, -300, 220, 80], [-500, -300, 230, 72],
  ];
  hills.forEach(([x, z, r, h], i) => {
    const geo = new THREE.ConeGeometry(r, h, 9, 1);
    geo.rotateY(i * 0.8);
    const mat = new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 1, flatShading: true });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, h / 2 - 4, z);
    m.scale.z = 0.72;
    m.receiveShadow = false;
    group.add(m);
  });
  scene.add(group);
  return group;
}

function makeVinewoodSign(scene) {
  const c = makeCanvas(1024, 200);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 1024, 200);
  ctx.font = '150px "Bebas Neue", Impact, sans-serif';
  ctx.fillStyle = 'rgba(245,241,228,.95)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('VINEWOOD', 512, 110);
  ctx.fillStyle = 'rgba(245,241,228,.28)';
  ctx.fillRect(70, 184, 884, 5);
  const tex = canvasTexture(c);
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(120, 23.5), mat);
  sign.position.set(148, 64, -408);
  sign.rotation.y = -0.04;
  scene.add(sign);

  // Support posts
  const postMat = new THREE.MeshStandardMaterial({ color: 0xd8d3c4, roughness: 0.9 });
  for (const x of [95, 200]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(1.2, 22, 1.2), postMat);
    post.position.set(x, 53, -408.5);
    scene.add(post);
  }
  return sign;
}

function makePier(scene) {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6f5740, roughness: 0.9 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(104, 1.2, 13), woodMat);
  deck.position.set(-330, 1.2, -108);
  deck.receiveShadow = true;
  group.add(deck);
  const railMat = new THREE.MeshStandardMaterial({ color: 0x4b3e31, roughness: 0.8 });
  for (const side of [-1, 1]) {
    for (let x = -380; x <= -282; x += 6) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 2.2, 6), railMat);
      post.position.set(x, 2.9, -108 + side * 6.2);
      group.add(post);
    }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(100, 0.18, 0.18), railMat);
    rail.position.set(-330, 3.8, -108 + side * 6.2);
    group.add(rail);
  }
  // Pylons
  for (let x = -375; x <= -285; x += 10) {
    for (const z of [-113, -103]) {
      const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.65, 8, 7), railMat);
      pylon.position.set(x, -2.5, z);
      group.add(pylon);
    }
  }
  // Ferris wheel
  const wheel = new THREE.Group();
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0xdad5c7, roughness: 0.55, metalness: 0.4 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(12, 0.18, 6, 40), wheelMat);
  wheel.add(ring);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(10.7, 0.1, 5, 32), wheelMat);
  wheel.add(ring2);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 12, 4), wheelMat);
    spoke.rotation.z = a;
    spoke.position.set(Math.cos(a) * 6, Math.sin(a) * 6, 0);
    wheel.add(spoke);
    const gondola = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.8, 0.8), new THREE.MeshStandardMaterial({ color: i % 3 === 0 ? 0xb44636 : 0xe6c35c, roughness: 0.6 }));
    gondola.position.set(Math.cos(a) * 12.2, Math.sin(a) * 12.2, 0);
    wheel.add(gondola);
  }
  wheel.position.set(-384, 15, -108);
  wheel.rotation.y = 0.08;
  wheel.userData.spin = true;
  group.add(wheel);
  for (const x of [-390, -378]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.4, 16, 5), wheelMat);
    leg.position.set(x, 8, -108);
    leg.rotation.z = x < -384 ? 0.25 : -0.25;
    group.add(leg);
  }
  const hut = new THREE.Mesh(new THREE.BoxGeometry(8, 5, 7), new THREE.MeshStandardMaterial({ color: 0xc9b89c, roughness: 0.8 }));
  hut.position.set(-300, 3.6, -100);
  group.add(hut);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(6, 2.6, 4), new THREE.MeshStandardMaterial({ color: 0x9e4c39, roughness: 0.8 }));
  roof.position.set(-300, 7.4, -100);
  roof.rotation.y = Math.PI / 4;
  group.add(roof);
  scene.add(group);
  return { group, wheel };
}

function makeBeach(scene) {
  const group = new THREE.Group();
  const sandTex = makeSandTexture();
  const sandMat = new THREE.MeshStandardMaterial({ map: sandTex, roughness: 0.96 });
  const sand = new THREE.Mesh(new THREE.PlaneGeometry(72, 560), sandMat);
  sand.rotation.x = -Math.PI / 2;
  sand.position.set(-250, 0.03, 0);
  sand.receiveShadow = true;
  group.add(sand);

  // Boardwalk
  const boardTex = makeCanvas(256, 256);
  const bctx = boardTex.getContext('2d');
  bctx.fillStyle = '#8f755a';
  bctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 18) {
    bctx.fillStyle = y % 36 ? '#81664c' : '#94795b';
    bctx.fillRect(0, y, 256, 15);
    bctx.fillStyle = 'rgba(40,28,18,.24)';
    bctx.fillRect(0, y + 15, 256, 2);
  }
  const boardMat = new THREE.MeshStandardMaterial({ map: canvasTexture(boardTex, { repeat: [1, 20] }), roughness: 0.9 });
  const board = new THREE.Mesh(new THREE.BoxGeometry(7, 0.28, 550), boardMat);
  board.position.set(-219, 0.16, 0);
  board.receiveShadow = true;
  group.add(board);

  // Low seawall
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xb9b3a4, roughness: 0.9 });
  const wall = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 550), wallMat);
  wall.position.set(-215.8, 0.3, 0);
  group.add(wall);

  // Lifeguard tower
  const tower = new THREE.Group();
  const legMat = new THREE.MeshStandardMaterial({ color: 0x8a7359, roughness: 0.9 });
  for (const x of [-2, 2]) for (const z of [-2, 2]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.5, 0.22), legMat);
    leg.position.set(x, 1.75, z);
    tower.add(leg);
  }
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(5.4, 2.6, 5), new THREE.MeshStandardMaterial({ color: 0xd4c29f, roughness: 0.8 }));
  cabin.position.y = 4.1;
  tower.add(cabin);
  const troof = new THREE.Mesh(new THREE.ConeGeometry(4.6, 1.4, 4), new THREE.MeshStandardMaterial({ color: 0x5c847d, roughness: 0.8 }));
  troof.position.y = 6.1;
  troof.rotation.y = Math.PI / 4;
  tower.add(troof);
  tower.position.set(-247, 0, -72);
  group.add(tower);

  // Beach umbrellas and chairs
  const umbCols = [0xd45b44, 0x3c7f89, 0xe0b64e, 0xd5d0c2];
  for (let i = 0; i < 9; i++) {
    const x = rand(-272, -230);
    const z = rand(-170, 190);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.2, 5), new THREE.MeshStandardMaterial({ color: 0xd8d1c2 }));
    pole.position.set(x, 1.1, z);
    group.add(pole);
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.45, 0.55, 10), new THREE.MeshStandardMaterial({ color: pick(umbCols), roughness: 0.7, side: THREE.DoubleSide }));
    canopy.position.set(x, 2.15, z);
    group.add(canopy);
    const chair = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.12, 0.55), new THREE.MeshStandardMaterial({ color: 0xe1d9c7, roughness: 0.8 }));
    chair.position.set(x + 1.8, 0.28, z + 0.5);
    chair.rotation.y = rand(-0.6, 0.6);
    group.add(chair);
  }

  scene.add(group);
  return group;
}

function makeBuildingMaterial(variant, seed, floors) {
  const bucket = floors < 16 ? 0 : floors < 30 ? 1 : floors < 50 ? 2 : 3;
  const key = `${variant}-${bucket}`;
  if (!makeBuildingMaterial.cache) makeBuildingMaterial.cache = new Map();
  if (makeBuildingMaterial.cache.has(key)) return makeBuildingMaterial.cache.get(key);
  const repFloors = [12, 24, 40, 62][bucket];
  const tex = makeFacadeTexture(variant, seed + bucket * 3, repFloors, variant === 'glass' || variant === 'office' ? 7 : 5);
  const side = new THREE.MeshStandardMaterial({ map: tex, roughness: variant === 'glass' ? 0.34 : 0.76, metalness: variant === 'glass' ? 0.34 : 0.04 });
  makeBuildingMaterial.cache.set(key, side);
  return side;
}

function detailColorFor(variant) {
  if (variant === 'glass' || variant === 'dark') return 0x555f62;
  if (variant === 'brick') return 0x8a6753;
  if (variant === 'coral') return 0xb58f7b;
  if (variant === 'teal') return 0x9bb1ab;
  return 0xa39a8b;
}

function makeBuildContext() {
  const batches = new Map();
  const details = [];
  const trees = [];
  const addDetailGeo = (geo, color) => {
    const c = new THREE.Color(color);
    const arr = new Float32Array(geo.attributes.position.count * 3);
    for (let i = 0; i < geo.attributes.position.count; i++) {
      arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    details.push(geo);
  };
  return {
    batches, details, trees, windowSpots: [],
    addBuildingGeo(material, geo) {
      if (!batches.has(material)) batches.set(material, []);
      batches.get(material).push(geo);
    },
    box(w, h, d, x, y, z, color, ry = 0) {
      const geo = new THREE.BoxGeometry(w, h, d);
      if (ry) geo.rotateY(ry);
      geo.translate(x, y, z);
      addDetailGeo(geo, color);
    },
    cylinder(rTop, rBottom, h, seg, x, y, z, color) {
      const geo = new THREE.CylinderGeometry(rTop, rBottom, h, seg);
      geo.translate(x, y, z);
      addDetailGeo(geo, color);
    },
    addTree(x, z, variant, scale) {
      trees.push({ x, z, variant, scale });
    },
  };
}

function addBuilding(group, obstacles, cx, cz, opts, build) {
  const { w, d, h, variant, seed, billboard, name, downtown } = opts;
  const material = makeBuildingMaterial(variant, seed, Math.max(3, Math.round(h / 3.2)));
  const geo = new THREE.BoxGeometry(w, h, d);
  geo.translate(cx, h / 2 + 0.3, cz);
  build.addBuildingGeo(material, geo);
  obstacles.push({ minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2 });

  const trim = detailColorFor(variant);
  build.box(w + 0.3, 0.6, d + 0.3, cx, h + 0.6, cz, trim);

  const rnd = mulberry32(seed * 31 + 7);

  // Scatter lit window quads across the four facades. They are collected into a
  // single instanced mesh so the whole skyline costs one draw call at night.
  const winRnd = mulberry32(seed * 977 + 41);
  const facades = [
    { span: w, x: cx, z: cz + d / 2 + 0.08, ry: 0, axis: 'x' },
    { span: w, x: cx, z: cz - d / 2 - 0.08, ry: Math.PI, axis: 'x' },
    { span: d, x: cx + w / 2 + 0.08, z: cz, ry: Math.PI / 2, axis: 'z' },
    { span: d, x: cx - w / 2 - 0.08, z: cz, ry: -Math.PI / 2, axis: 'z' },
  ];
  const litChance = downtown ? 0.34 : 0.24;
  for (const face of facades) {
    const cols = Math.max(1, Math.floor((face.span - 2) / 2.5));
    const rows = Math.max(1, Math.floor((h - 3.4) / 3.1));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (winRnd() > litChance) continue;
        const off = (c - (cols - 1) / 2) * 2.35 + (winRnd() - 0.5) * 0.2;
        build.windowSpots.push({
          x: face.axis === 'x' ? cx + off : face.x,
          y: 2.7 + r * 3.05 + winRnd() * 0.15,
          z: face.axis === 'x' ? face.z : cz + off,
          ry: face.ry,
          warm: 0.72 + winRnd() * 0.28,
        });
      }
    }
  }

  const clutterCount = downtown || h > 25 ? 3 : 1;
  for (let i = 0; i < clutterCount; i++) {
    const uw = 1.2 + rnd() * 3.5;
    const ud = 1.2 + rnd() * 3.5;
    build.box(uw, 0.7 + rnd() * 1.2, ud, cx + (rnd() - 0.5) * (w - 5), h + 1.2, cz + (rnd() - 0.5) * (d - 5), 0x858680);
  }
  if (h > 28) {
    build.cylinder(0.05, 0.08, 6 + rnd() * 8, 5, cx + (rnd() - 0.5) * w * 0.4, h + 7, cz + (rnd() - 0.5) * d * 0.4, 0x6f7371);
  }

  const nearOpening = Math.hypot(cx - CITY.spawn.x, cz - CITY.spawn.z) < 125;
  // Ground floor storefront on one road-facing side.
  if (!downtown || h < 45) {
    const sides = [
      { x: cx, z: cz + d / 2 + 0.14, w: Math.min(w - 2, 19), rot: 0, nx: 0, nz: 1 },
      { x: cx, z: cz - d / 2 - 0.14, w: Math.min(w - 2, 19), rot: Math.PI, nx: 0, nz: -1 },
      { x: cx + w / 2 + 0.14, z: cz, w: Math.min(d - 2, 19), rot: Math.PI / 2, nx: 1, nz: 0 },
      { x: cx - w / 2 - 0.14, z: cz, w: Math.min(d - 2, 19), rot: -Math.PI / 2, nx: -1, nz: 0 },
    ];
    const side = sides[Math.floor(rnd() * sides.length)];
    build.box(side.w, 3.0, 0.14, side.x, 1.9, side.z, 0x263940, side.rot);
    build.box(side.w + 0.6, 0.22, 0.3, side.x, 3.42, side.z, 0x232628, side.rot);
    build.box(side.w * 0.8, 0.16, 1.3, side.x + side.nx * 0.72, 3.14, side.z + side.nz * 0.72, pick(AWNING_COLORS), side.rot);

    if (nearOpening) {
      const signTex = makeStoreSignTexture(pick(SIGN_NAMES), `#${pick(AWNING_COLORS).toString(16).padStart(6, '0')}`, '#f6e7bd');
      const signMat = new THREE.MeshBasicMaterial({ map: signTex, transparent: true });
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(side.w * 0.68, 1.0), signMat);
      sign.position.set(side.x + side.nx * 0.32, 4.15, side.z + side.nz * 0.32);
      sign.rotation.y = side.rot;
      group.add(sign);
    }
  }

  // Rooftop billboard on a few larger buildings.
  if (billboard) {
    const tex = makeBillboardTexture(billboard, name || 'LOS SANTOS', '#f5c84b');
    const board = new THREE.Mesh(new THREE.PlaneGeometry(18, 9), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
    board.position.set(cx, h + 6.5, cz + d / 2 + 0.8);
    group.add(board);
    build.box(18.6, 9.6, 0.4, cx, h + 6.5, cz + d / 2 + 1.02, 0x2c2e2e);
    for (const ox of [-6, 6]) build.box(0.32, 5, 0.32, cx + ox, h + 2.7, cz + d / 2 + 1.1, 0x333536);
  }
}

function addPark(group, obstacles, cx, cz, build) {
  const lawnTex = makeGrassTexture();
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(31, 31), new THREE.MeshStandardMaterial({ map: lawnTex, roughness: 0.95 }));
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.set(cx, 0.33, cz);
  lawn.receiveShadow = true;
  group.add(lawn);

  const pathMat = new THREE.MeshStandardMaterial({ color: 0xc0b8a7, roughness: 0.9 });
  const p1 = new THREE.Mesh(new THREE.BoxGeometry(31, 0.03, 2.6), pathMat);
  p1.position.set(cx, 0.35, cz);
  const p2 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.03, 31), pathMat);
  p2.position.set(cx, 0.35, cz);
  group.add(p1, p2);

  // Fountain
  const fountain = new THREE.Group();
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.2, 0.6, 20), new THREE.MeshStandardMaterial({ color: 0xb8b0a1, roughness: 0.8 }));
  basin.position.y = 0.6;
  const water = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, 0.12, 20), new THREE.MeshPhysicalMaterial({ color: 0x3d8294, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.8 }));
  water.position.y = 0.94;
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.4, 2.2, 8), new THREE.MeshStandardMaterial({ color: 0xb8b0a1, roughness: 0.8 }));
  pillar.position.y = 1.7;
  fountain.add(basin, water, pillar);
  fountain.position.set(cx, 0, cz);
  group.add(fountain);

  for (const [ox, oz, s] of [[-9, -9, 1], [9, -8, 0.9], [-10, 8, 1.1], [8, 9, 0.85], [0, -11, 0.9]]) {
    build.addTree(cx + ox, cz + oz, ox > 0 ? 1 : 0, s);
  }
  // Benches
  for (const [ox, oz, ry] of [[-5, 4, 0], [5, -4, Math.PI], [4, 7, -Math.PI / 2]]) {
    const bench = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.12, 0.55), new THREE.MeshStandardMaterial({ color: 0x684a31, roughness: 0.9 }));
    seat.position.y = 0.55;
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.65, 0.1), new THREE.MeshStandardMaterial({ color: 0x684a31, roughness: 0.9 }));
    back.position.set(0, 0.88, 0.25);
    bench.add(seat, back);
    for (const x of [-0.8, 0.8]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.55, 0.4), new THREE.MeshStandardMaterial({ color: 0x2b2c2b, roughness: 0.6 }));
      leg.position.set(x, 0.27, 0);
      bench.add(leg);
    }
    bench.position.set(cx + ox, 0.35, cz + oz);
    bench.rotation.y = ry;
    group.add(bench);
  }
}

function addParkingLot(group, cx, cz) {
  const tex = makeAsphaltTexture();
  const mat = new THREE.MeshStandardMaterial({ map: tex, color: 0x8d8d88, roughness: 0.9 });
  const lot = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), mat);
  lot.rotation.x = -Math.PI / 2;
  lot.position.set(cx, 0.34, cz);
  group.add(lot);
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xded8c9 });
  for (let i = 0; i < 5; i++) {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 5.5), lineMat);
    line.rotation.x = -Math.PI / 2;
    line.position.set(cx - 12 + i * 6, 0.355, cz - 8);
    group.add(line);
    const line2 = line.clone();
    line2.position.z = cz + 8;
    group.add(line2);
  }
}

function addPalmInstances(group) {
  const positions = [];
  for (let z = -200; z <= 200; z += 22) {
    positions.push([-197.4, z + rand(-2, 2), 0]);
    positions.push([-218.7, z + 9 + rand(-2, 2), 1]);
  }
  for (let z = -150; z <= 170; z += 28) positions.push([-238 + rand(-4, 4), z + rand(-4, 4), 2]);
  const byVariant = [[], [], []];
  for (const p of positions) byVariant[p[2] % 3].push(p);
  const dummy = new THREE.Object3D();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
  byVariant.forEach((list, variant) => {
    if (!list.length) return;
    const mesh = new THREE.InstancedMesh(createPalmGeometry(variant), mat, list.length);
    list.forEach((p, i) => {
      dummy.position.set(p[0], 0.18, p[1]);
      dummy.rotation.set(0, rand(0, Math.PI * 2), 0);
      dummy.scale.setScalar(rand(0.9, 1.18));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.instanceMatrix.needsUpdate = true;
    group.add(mesh);
  });
  return positions;
}

function addStreetlights(group) {
  const spots = [];
  for (let i = 0; i < CITY.blocks.length; i++) {
    for (let j = 0; j < CITY.blocks.length; j++) {
      if ((i + j) % 2 !== 0) continue;
      const cx = CITY.blocks[i];
      const cz = CITY.blocks[j];
      spots.push([cx - 19.5, cz - 19.5, Math.PI / 2]);
      spots.push([cx + 19.5, cz + 19.5, -Math.PI / 2]);
    }
  }
  const poleGeos = [];
  const pole = new THREE.CylinderGeometry(0.075, 0.11, 6.8, 8);
  pole.translate(0, 3.4, 0);
  poleGeos.push(pole);
  const arm = new THREE.CylinderGeometry(0.06, 0.06, 1.7, 6);
  arm.rotateZ(Math.PI / 2);
  arm.translate(0.8, 6.65, 0);
  poleGeos.push(arm);
  const poleGeo = BufferGeometryUtils.mergeGeometries(poleGeos, false);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x34393a, roughness: 0.55, metalness: 0.65 });
  const poleMesh = new THREE.InstancedMesh(poleGeo, poleMat, spots.length);
  const headGeo = new THREE.BoxGeometry(0.55, 0.16, 0.3);
  headGeo.translate(1.55, 6.58, 0);
  const headMat = new THREE.MeshStandardMaterial({ color: 0x2b3032, emissive: 0xffdf9a, emissiveIntensity: 0.18, toneMapped: false });
  const headMesh = new THREE.InstancedMesh(headGeo, headMat, spots.length);
  const dummy = new THREE.Object3D();
  const lampPositions = [];
  spots.forEach(([x, z, ry], i) => {
    dummy.position.set(x, 0.32, z);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    poleMesh.setMatrixAt(i, dummy.matrix);
    headMesh.setMatrixAt(i, dummy.matrix);
    lampPositions.push(
      x + Math.cos(ry) * 1.55,
      0.32 + 6.58,
      z - Math.sin(ry) * 1.55,
    );
  });
  poleMesh.castShadow = true;
  poleMesh.instanceMatrix.needsUpdate = true;
  headMesh.instanceMatrix.needsUpdate = true;
  group.add(poleMesh, headMesh);

  // Additive lamp halos, visible only after dusk.
  const lampGeo = new THREE.BufferGeometry();
  lampGeo.setAttribute('position', new THREE.Float32BufferAttribute(lampPositions, 3));
  const lampMat = new THREE.PointsMaterial({
    map: makeGlowTexture(),
    color: 0xffc978,
    size: 6.2,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
    toneMapped: false,
  });
  const lampPoints = new THREE.Points(lampGeo, lampMat);
  lampPoints.frustumCulled = false;
  group.add(lampPoints);

  return { headMat, lampMat, lampPoints, lampPositions };
}

function addTreeInstances(group, trees) {
  const byVariant = [[], []];
  for (const t of trees) byVariant[t.variant % 2].push(t);
  const dummy = new THREE.Object3D();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  byVariant.forEach((list, variant) => {
    if (!list.length) return;
    const mesh = new THREE.InstancedMesh(createTreeGeometry(variant), mat, list.length);
    list.forEach((t, i) => {
      dummy.position.set(t.x, 0.35, t.z);
      dummy.rotation.set(0, rand(0, Math.PI * 2), 0);
      dummy.scale.setScalar(t.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.instanceMatrix.needsUpdate = true;
    group.add(mesh);
  });
}

function addParkedCars(scene, createCar) {
  const specs = [
    [-202.6, 98, 0, 0x3e6b83, 'sedan'],
    [-213.4, 55, Math.PI, 0xa4a49c, 'suv'],
    [-202.4, 82, 0, 0x7d2f32, 'sedan'],
    [-213.4, 4, Math.PI, 0x8d2f2a, 'sedan'],
    [-213.4, -34, Math.PI, 0x3e5c50, 'suv'],
    [-202.6, -48, 0, 0xc4b98f, 'sedan'],
    [-145, -202.6, -Math.PI / 2, 0x2f3d47, 'sedan'],
    [-96, -213.4, Math.PI / 2, 0x8a7444, 'taxi'],
    [-40, -202.4, -Math.PI / 2, 0x567152, 'suv'],
    [6, -213.4, Math.PI / 2, 0x424a57, 'sedan'],
    [60, -202.5, -Math.PI / 2, 0x934e2f, 'sedan'],
    [112, 202.6, Math.PI / 2, 0x2e6266, 'sedan'],
    [-60, 202.5, Math.PI / 2, 0x6f6d63, 'suv'],
  ];
  const cars = [];
  for (const [x, z, yaw, color, type] of specs) {
    const car = createCar({ type, color });
    car.position.set(x, 0.04, z);
    car.rotation.y = yaw;
    car.userData.heading = yaw;
    car.userData.parked = true;
    scene.add(car);
    cars.push(car);
  }
  return cars;
}

export function createWorld(scene, renderer, createCar) {
  const group = new THREE.Group();
  scene.add(group);
  const obstacles = [];

  // Sky and light
  const sky = new Sky();
  sky.scale.setScalar(450000);
  const skyUniforms = sky.material.uniforms;
  skyUniforms.turbidity.value = 1.5;
  skyUniforms.rayleigh.value = 3.8;
  skyUniforms.mieCoefficient.value = 0.0022;
  skyUniforms.mieDirectionalG.value = 0.8;
  const elevation = 31;
  const azimuth = 224;
  const phi = THREE.MathUtils.degToRad(90 - elevation);
  const theta = THREE.MathUtils.degToRad(azimuth);
  const sunDir = new THREE.Vector3().setFromSphericalCoords(1, phi, theta);
  skyUniforms.sunPosition.value.copy(sunDir);
  scene.add(sky);

  const hemi = new THREE.HemisphereLight(0xcfe5fb, 0x746451, 1.65);
  scene.add(hemi);
  const ambient = new THREE.AmbientLight(0xfff2df, 0.22);
  scene.add(ambient);
  const sun = new THREE.DirectionalLight(0xffd7a8, 3.6);
  sun.position.copy(sunDir).multiplyScalar(210);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 520;
  sun.shadow.camera.left = -90;
  sun.shadow.camera.right = 90;
  sun.shadow.camera.top = 90;
  sun.shadow.camera.bottom = -90;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.035;
  scene.add(sun);
  scene.add(sun.target);
  const fill = new THREE.DirectionalLight(0x8fb4d6, 0.62);
  fill.position.set(-100, 80, 120);
  scene.add(fill);

  scene.fog = new THREE.FogExp2(0xc8d4d8, 0.00135);

  // Ground
  const groundTex = makeConcreteTexture();
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.MeshStandardMaterial({ color: 0x77786f, roughness: 0.98 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.06;
  ground.receiveShadow = true;
  group.add(ground);

  const roadTex = makeAsphaltTexture();
  const roadTexNS = roadTex.clone();
  roadTexNS.needsUpdate = true;
  roadTexNS.repeat.set(2.2, 44);
  const roadTexEW = roadTex.clone();
  roadTexEW.needsUpdate = true;
  roadTexEW.repeat.set(44, 2.2);
  const roadMatNS = new THREE.MeshStandardMaterial({ map: roadTexNS, color: 0xd6d6d1, roughness: 0.92 });
  const roadMatEW = new THREE.MeshStandardMaterial({ map: roadTexEW, color: 0xd6d6d1, roughness: 0.92 });
  const roadGroup = new THREE.Group();
  for (const c of CITY.roads) {
    const northSouth = new THREE.Mesh(new THREE.PlaneGeometry(CITY.roadWidth, 480), roadMatNS);
    northSouth.rotation.x = -Math.PI / 2;
    northSouth.position.set(c, 0.01, 0);
    northSouth.receiveShadow = true;
    roadGroup.add(northSouth);
    const eastWest = new THREE.Mesh(new THREE.PlaneGeometry(480, CITY.roadWidth), roadMatEW);
    eastWest.rotation.x = -Math.PI / 2;
    eastWest.position.set(0, 0.012, c);
    eastWest.receiveShadow = true;
    roadGroup.add(eastWest);
  }
  group.add(roadGroup);

  // Yellow center lines
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xd9b74a });
  const lineGeo = new THREE.PlaneGeometry(0.12, 458);
  const lineGeoH = new THREE.PlaneGeometry(458, 0.12);
  for (const c of CITY.roads) {
    for (const off of [-0.17, 0.17]) {
      const l1 = new THREE.Mesh(lineGeo, lineMat);
      l1.rotation.x = -Math.PI / 2;
      l1.position.set(c + off, 0.035, 0);
      roadGroup.add(l1);
      const l2 = new THREE.Mesh(lineGeoH, lineMat);
      l2.rotation.x = -Math.PI / 2;
      l2.position.set(0, 0.036, c + off);
      roadGroup.add(l2);
    }
  }

  // Dashed lane markers, instanced
  const dashGeo = new THREE.PlaneGeometry(0.11, 2.5);
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xd9d7cb, transparent: true, opacity: 0.75 });
  const dashes = [];
  for (const c of CITY.roads) {
    for (let p = -230; p <= 230; p += 8) {
      dashes.push([c - 4, p, 0]);
      dashes.push([c + 4, p, 0]);
      dashes.push([p, c - 4, Math.PI / 2]);
      dashes.push([p, c + 4, Math.PI / 2]);
    }
  }
  const dashMesh = new THREE.InstancedMesh(dashGeo, dashMat, dashes.length);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3(1, 1, 1);
  dashes.forEach(([x, z, rot], i) => {
    q.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, rot));
    v.set(x, 0.033, z);
    m4.compose(v, q, sc);
    dashMesh.setMatrixAt(i, m4);
  });
  group.add(dashMesh);

  // Crosswalks
  const crossGeo = new THREE.PlaneGeometry(0.7, 3.2);
  const crossMat = new THREE.MeshBasicMaterial({ color: 0xe6e2d5, transparent: true, opacity: 0.85 });
  const crosses = [];
  for (const x of CITY.roads) {
    for (const z of CITY.roads) {
      for (let i = -3; i <= 3; i++) {
        crosses.push([x + i * 1.55, z - 10.6, 0]);
        crosses.push([x + i * 1.55, z + 10.6, 0]);
        crosses.push([x - 10.6, z + i * 1.55, Math.PI / 2]);
        crosses.push([x + 10.6, z + i * 1.55, Math.PI / 2]);
      }
    }
  }
  const crossMesh = new THREE.InstancedMesh(crossGeo, crossMat, crosses.length);
  crosses.forEach(([x, z, rot], i) => {
    q.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, rot));
    v.set(x, 0.034, z);
    m4.compose(v, q, sc);
    crossMesh.setMatrixAt(i, m4);
  });
  group.add(crossMesh);

  // Blocks and buildings
  const sidewalkTex = makeConcreteTexture();
  const sidewalkMat = new THREE.MeshStandardMaterial({ map: sidewalkTex, color: 0xbdb9ad, roughness: 0.92 });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0x928f86, roughness: 0.9 });
  const parkBlocks = new Set(['-78,78', '78,78', '26,-78', '-130,-26']);
  const parkingBlocks = new Set(['-78,-78', '130,130', '-182,130', '78,-26']);
  const billboardText = ['STREET HEAT', 'LOS SANTOS', 'VINEWOOD', 'OCEAN DRIVE', 'NIGHTLIFE', 'GOOD VIBES'];
  const build = makeBuildContext();

  for (let i = 0; i < CITY.blocks.length; i++) {
    for (let j = 0; j < CITY.blocks.length; j++) {
      const cx = CITY.blocks[i];
      const cz = CITY.blocks[j];
      const key = `${cx},${cz}`;
      const slab = new THREE.Mesh(new RoundedBoxGeometry(36, 0.32, 36, 2, 0.14), sidewalkMat);
      slab.position.set(cx, 0.16, cz);
      slab.receiveShadow = true;
      slab.castShadow = true;
      group.add(slab);
      const curb = new THREE.Mesh(new THREE.BoxGeometry(36.4, 0.22, 36.4), curbMat);
      curb.position.set(cx, 0.02, cz);
      group.add(curb);

      if (parkBlocks.has(key)) {
        addPark(group, obstacles, cx, cz, build);
        continue;
      }
      if (parkingBlocks.has(key)) {
        addParkingLot(group, cx, cz);
        continue;
      }

      const downtown = cx >= 26 && cz <= 26;
      const beachfront = cx <= -130;
      const rnd = mulberry32((i + 9) * 311 + (j + 5) * 97);
      const split = rnd() > 0.72 && !downtown;
      if (split) {
        for (const side of [-1, 1]) {
          const w = 14 + rnd() * 3;
          const d = 26 + rnd() * 3;
          const h = (beachfront ? 8 : 12) + rnd() * (downtown ? 20 : 12);
          addBuilding(group, obstacles, cx + side * 8.5, cz, {
            w, d, h,
            variant: beachfront ? (rnd() > 0.5 ? 'coral' : 'stucco') : pick(['modern', 'brick', 'stucco', 'office', 'teal']),
            seed: i * 19 + j * 7 + side,
            downtown,
          }, build);
        }
      } else {
        const w = (downtown ? 27 : 25) + rnd() * 4;
        const d = (downtown ? 27 : 25) + rnd() * 4;
        let h;
        if (downtown) h = 34 + rnd() * 62;
        else if (beachfront) h = 9 + rnd() * 15;
        else h = 13 + rnd() * 24;
        const variants = downtown ? ['glass', 'office', 'dark', 'modern'] : ['stucco', 'coral', 'brick', 'modern', 'teal'];
        const variant = pick(variants);
        const useBillboard = !downtown && rnd() > 0.78;
        addBuilding(group, obstacles, cx, cz, {
          w, d, h, variant,
          seed: i * 41 + j * 13 + 3,
          downtown,
          billboard: useBillboard ? pick(billboardText) : null,
          name: pick(['OCEAN DRIVE', 'LOS SANTOS', 'DEL PERRO', 'VESPUCCI']),
        }, build);
        if (downtown && h > 55) {
          const top = new THREE.Mesh(new THREE.BoxGeometry(w * 0.66, 10, d * 0.66), makeBuildingMaterial(variant, i * 41 + j * 13 + 3, Math.round(h / 3.2)));
          top.position.set(cx, h + 5.3, cz);
          top.castShadow = true;
          group.add(top);
          const crown = new THREE.Mesh(new THREE.BoxGeometry(w * 0.7, 0.8, d * 0.7), new THREE.MeshStandardMaterial({ color: 0x6b7274, roughness: 0.7 }));
          crown.position.set(cx, h + 10.7, cz);
          group.add(crown);
        }
      }
    }
  }

  // Flush batched building shells, trim/clutter details and park trees.
  for (const [material, geos] of build.batches) {
    if (!geos.length) continue;
    const merged = BufferGeometryUtils.mergeGeometries(geos, false);
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  if (build.details.length) {
    const merged = BufferGeometryUtils.mergeGeometries(build.details, false);
    const detailMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.08 });
    const detailMesh = new THREE.Mesh(merged, detailMat);
    detailMesh.castShadow = true;
    detailMesh.receiveShadow = true;
    group.add(detailMesh);
  }
  if (build.trees.length) addTreeInstances(group, build.trees);

  // Lit windows: one instanced mesh for every building facade in the city.
  let windowLights = null;
  if (build.windowSpots.length) {
    const winGeo = new THREE.PlaneGeometry(0.62, 0.4);
    const winMat = new THREE.MeshBasicMaterial({
      color: 0xffd9a0,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    windowLights = new THREE.InstancedMesh(winGeo, winMat, build.windowSpots.length);
    const dummy = new THREE.Object3D();
    build.windowSpots.forEach((spot, i) => {
      dummy.position.set(spot.x, spot.y, spot.z);
      dummy.rotation.set(0, spot.ry, 0);
      dummy.scale.set(spot.warm, 1, 1);
      dummy.updateMatrix();
      windowLights.setMatrixAt(i, dummy.matrix);
    });
    windowLights.instanceMatrix.needsUpdate = true;
    windowLights.frustumCulled = false;
    group.add(windowLights);
  }

  // Beachfront hotel marquee near the opening view.
  const hotelSign = new THREE.Mesh(
    new THREE.PlaneGeometry(11, 2.5),
    new THREE.MeshBasicMaterial({ map: makeStoreSignTexture('OCEAN HOTEL', '#162024', '#ffd25a'), transparent: true })
  );
  hotelSign.position.set(-196.1, 7.2, -26);
  hotelSign.rotation.y = -Math.PI / 2;
  group.add(hotelSign);
  const hotelGlow = new THREE.PointLight(0xffc75a, 5, 12, 2);
  hotelGlow.position.set(-194.5, 6.4, -26);
  group.add(hotelGlow);

  // Sidewalk details: hydrants, bins, newspaper boxes, cones
  const hydrantMat = new THREE.MeshStandardMaterial({ color: 0xb73a2f, roughness: 0.6 });
  const binMat = new THREE.MeshStandardMaterial({ color: 0x3a4541, roughness: 0.8 });
  for (let i = 0; i < 18; i++) {
    const block = pick(CITY.blocks);
    const block2 = pick(CITY.blocks);
    const side = randInt(0, 3);
    const x = block + (side < 2 ? rand(-15, 15) : (side === 2 ? 17.3 : -17.3));
    const z = block2 + (side < 2 ? (side === 0 ? 17.3 : -17.3) : rand(-15, 15));
    if (i % 3 === 0) {
      const hyd = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.72, 8), hydrantMat);
      hyd.position.set(x, 0.7, z);
      group.add(hyd);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), hydrantMat);
      cap.position.set(x, 1.08, z);
      group.add(cap);
    } else {
      const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.32, 0.9, 8), binMat);
      bin.position.set(x, 0.76, z);
      group.add(bin);
    }
  }
  for (const [x, z] of [[92, -114], [96, -118], [100, -121], [108, -114]]) {
    const cone = createCone();
    cone.position.set(x, 0.36, z);
    group.add(cone);
  }

  // Palms, trees, lights
  addPalmInstances(group);
  const streetlights = addStreetlights(group);
  for (const [x, z] of [[-140, 82], [-126, 96], [92, 90], [70, 68], [18, -90], [-68, -92], [132, 62]]) {
    const tree = createTree(randInt(0, 1));
    tree.position.set(x, 0.33, z);
    tree.scale.setScalar(rand(0.8, 1.2));
    group.add(tree);
  }

  const beach = makeBeach(group);
  const ocean = makeOcean();
  group.add(ocean);
  group.add(makeFoam());
  makeHills(scene);
  makeVinewoodSign(scene);
  const pier = makePier(scene);
  const clouds = makeClouds(scene);

  // Traffic signal poles at a few intersections
  const signalMat = new THREE.MeshStandardMaterial({ color: 0x2d3334, roughness: 0.6, metalness: 0.4 });
  const signalPositions = [[-208, -104], [-104, 0], [0, 104], [104, 52], [156, -52]];
  for (const [x, z] of signalPositions) {
    for (const [dx, dz, ry] of [[-9.5, 9.5, 0], [9.5, -9.5, Math.PI]]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 4.6, 8), signalMat);
      pole.position.set(x + dx, 2.6, z + dz);
      group.add(pole);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.12, 0.12), signalMat);
      arm.position.set(x + dx + Math.cos(ry) * 1.3, 4.7, z + dz);
      arm.rotation.y = ry;
      group.add(arm);
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.8, 0.3), new THREE.MeshStandardMaterial({ color: 0x1c2021, roughness: 0.7 }));
      box.position.set(x + dx + Math.cos(ry) * 2.6, 4.4, z + dz);
      group.add(box);
      for (let k = 0; k < 3; k++) {
        const col = k === 0 ? 0xff3028 : k === 1 ? 0xffb52e : 0x3ce265;
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 6), new THREE.MeshBasicMaterial({ color: col }));
        dot.position.set(x + dx + Math.cos(ry) * 2.6, 4.64 - k * 0.24, z + dz);
        group.add(dot);
      }
    }
  }

  const parkedCars = addParkedCars(group, createCar);

  // Mission car: bright orange sports car
  const missionCar = createCar({ type: 'sports', color: 0xe4661f });
  missionCar.position.set(CITY.missionCar.x, 0.04, CITY.missionCar.z);
  missionCar.rotation.y = CITY.missionCar.yaw;
  missionCar.userData.heading = CITY.missionCar.yaw;
  missionCar.userData.parked = true;
  missionCar.userData.mission = true;
  group.add(missionCar);

  // Garage target dressing
  const garage = new THREE.Group();
  const garageMat = new THREE.MeshStandardMaterial({ color: 0x5b615f, roughness: 0.7, metalness: 0.2 });
  const gBuilding = new THREE.Mesh(new THREE.BoxGeometry(13, 7, 13), garageMat);
  gBuilding.position.set(CITY.garage.x + 8, 3.5, CITY.garage.z - 10);
  gBuilding.castShadow = true;
  garage.add(gBuilding);
  const door = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 4.2), new THREE.MeshStandardMaterial({ color: 0x262c2c, roughness: 0.55, metalness: 0.4 }));
  door.position.set(CITY.garage.x + 8, 2.3, CITY.garage.z - 3.4);
  garage.add(door);
  const garageSign = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 1.6), new THREE.MeshBasicMaterial({ map: makeStoreSignTexture('GARAGE', '#1b2225', '#f5c84b') }));
  garageSign.position.set(CITY.garage.x + 8, 5.3, CITY.garage.z - 3.35);
  garage.add(garageSign);
  group.add(garage);

  // A subtle sun haze sprite
  const glowTex = makeGlowTexture();
  const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffd090, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
  sunSprite.scale.set(90, 90, 1);
  sunSprite.position.copy(sunDir).multiplyScalar(900);
  scene.add(sunSprite);

  const state = {
    group,
    obstacles,
    parkedCars,
    missionCar,
    garage: CITY.garage,
    beach,
    ocean,
    sky,
    skyUniforms,
    sun,
    sunDir,
    sunSprite,
    hemi,
    ambient,
    fill,
    fog: scene.fog,
    clouds,
    cloudMat: clouds.children[0]?.material || null,
    roadMatNS,
    roadMatEW,
    ground,
    windowLights,
    streetlights,
    pier,
    time: 0,
    wind: 1,
  };

  state.update = (dt, playerPos) => {
    state.time += dt;
    ocean.userData.uniforms.uTime.value = state.time;
    ocean.userData.uniforms.uSunDir.value.copy(sunDir);
    pier.wheel.rotation.z += dt * 0.06;
    for (const cloud of clouds.children) {
      cloud.position.x += cloud.userData.speed * state.wind * dt;
      if (cloud.position.x > 560) cloud.position.x = -560;
    }
    // Keep the shadow volume around the player.
    if (playerPos) {
      sun.target.position.set(playerPos.x, 0, playerPos.z);
      sun.position.set(playerPos.x + sunDir.x * 210, sunDir.y * 210 + 30, playerPos.z + sunDir.z * 210);
      sun.target.updateMatrixWorld();
    }
  };

  return state;
}
