import * as THREE from 'three';
import { MAT, initMaterials, makeSandTexture, makeSandNormal, makeMetalTexture, smoothstep, rand, mulberry32, box, cyl } from './util.js';
import { makeHesco, makeSandbags, makeTent, makeContainer, makeWatchtower, makeBarrel, makeCrate, makeFlag, makeFloodlight, makeBarrier, makeRocks, makeBush, createTank, createHumvee, createArtillery } from './models.js';

const SUN_DIR = new THREE.Vector3(-0.78, 0.42, 0.34).normalize();

function makeSky() {
  const geo = new THREE.SphereGeometry(900, 32, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uSun: { value: SUN_DIR.clone() }, uTime: { value: 0 } },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vDir;
      uniform vec3 uSun;
      uniform float uTime;
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 zenith = vec3(0.018, 0.034, 0.072);
        vec3 mid = vec3(0.19, 0.19, 0.25);
        vec3 horizon = vec3(0.82, 0.40, 0.19);
        vec3 col = mix(horizon, mid, smoothstep(0.0, 0.13, h));
        col = mix(col, zenith, smoothstep(0.10, 0.66, h));
        // haze band
        col = mix(col, vec3(0.72, 0.44, 0.27), exp(-h * 30.0) * 0.45);
        float sd = max(dot(d, uSun), 0.0);
        float sun = pow(sd, 2200.0);
        float glow = pow(sd, 42.0);
        float wide = pow(sd, 6.0);
        col += vec3(1.0, 0.74, 0.42) * sun * 5.0;
        col += vec3(1.0, 0.48, 0.19) * glow * 0.6;
        col += vec3(0.45, 0.20, 0.08) * wide * 0.18;
        // faint high clouds
        float cl = sin(d.x * 9.0 + uTime * .01) * sin(d.z * 7.0 - 1.0) * smoothstep(.08, .5, h);
        col += vec3(.10, .08, .08) * smoothstep(.2, .8, cl) * .5;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const sky = new THREE.Mesh(geo, mat);
  sky.renderOrder = -10;
  return sky;
}

function makeCraterTexture(size = 256) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d');
  const rng = mulberry32(404);
  const cx = size / 2, cy = size / 2;
  // dark blast centre
  const core = g.createRadialGradient(cx, cy, 0, cx, cy, size * .34);
  core.addColorStop(0, 'rgba(24,18,12,.92)');
  core.addColorStop(.5, 'rgba(52,38,24,.72)');
  core.addColorStop(1, 'rgba(90,66,40,0)');
  g.fillStyle = core; g.beginPath(); g.arc(cx, cy, size * .4, 0, Math.PI * 2); g.fill();
  // thrown sand rim
  for (let i = 0; i < 46; i++) {
    const a = rng() * Math.PI * 2, d = size * (.24 + rng() * .2);
    const r = size * (.015 + rng() * .045);
    g.fillStyle = `rgba(${150 + rng() * 55 | 0},${118 + rng() * 45 | 0},${82 + rng() * 30 | 0},${.10 + rng() * .22})`;
    g.beginPath(); g.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d, r, r * .7, a, 0, Math.PI * 2); g.fill();
  }
  // radial streaks
  for (let i = 0; i < 22; i++) {
    const a = rng() * Math.PI * 2;
    g.strokeStyle = `rgba(40,28,18,${.05 + rng() * .12})`;
    g.lineWidth = 1 + rng() * 4;
    g.beginPath(); g.moveTo(cx + Math.cos(a) * size * .08, cy + Math.sin(a) * size * .08);
    g.lineTo(cx + Math.cos(a) * size * (.28 + rng() * .16), cy + Math.sin(a) * size * (.28 + rng() * .16)); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeEnvTexture(renderer) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 512);
  grd.addColorStop(0, '#1a2740');
  grd.addColorStop(.42, '#556077');
  grd.addColorStop(.52, '#c98e5c');
  grd.addColorStop(.6, '#8d6a4a');
  grd.addColorStop(1, '#3c3226');
  g.fillStyle = grd; g.fillRect(0, 0, 1024, 512);
  const sun = g.createRadialGradient(220, 235, 0, 220, 235, 150);
  sun.addColorStop(0, 'rgba(255,240,210,1)');
  sun.addColorStop(.15, 'rgba(255,180,110,.9)');
  sun.addColorStop(1, 'rgba(255,120,50,0)');
  g.fillStyle = sun; g.fillRect(0, 0, 1024, 512);
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromEquirectangular(t);
  pmrem.dispose(); t.dispose();
  return rt.texture;
}

// A jagged, foggy ridge line that reads as distant mountains instead of cones.
function makeRidge(radius, baseH, peakH, color, seed) {
  const segs = 220;
  const rng = mulberry32(seed);
  const heights = [];
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const n = .5 + .5 * Math.sin(a * 3 + seed * 1.7);
    const n2 = .5 + .5 * Math.sin(a * 7.3 + 2.1);
    const n3 = .5 + .5 * Math.sin(a * 15.7 + seed * .4);
    heights.push(baseH + (peakH - baseH) * (n * .55 + n2 * .32 + n3 * .13) + rng() * 2);
  }
  const verts = [];
  const cols = [];
  const cLow = new THREE.Color(color).multiplyScalar(.55);
  const cHigh = new THREE.Color(color).lerp(new THREE.Color(0xd9a879), .35);
  const add = (x, y, z, c) => { verts.push(x, y, z); cols.push(c.r, c.g, c.b); };
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
    const x0 = Math.cos(a0) * radius, z0 = Math.sin(a0) * radius;
    const x1 = Math.cos(a1) * radius, z1 = Math.sin(a1) * radius;
    const y0 = heights[i], y1 = heights[i + 1];
    // front face (viewed from inside)
    add(x0, -14, z0, cLow); add(x1, -14, z1, cLow); add(x1, y1, z1, cHigh);
    add(x0, -14, z0, cLow); add(x1, y1, z1, cHigh); add(x0, y0, z0, cHigh);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: true });
  const m = new THREE.Mesh(geo, mat);
  m.renderOrder = -5;
  return m;
}

export function buildWorld(scene, renderer, effects) {
  initMaterials();
  const world = {
    colliders: [],      // { min:{x,z}, max:{x,z}, tall }
    blockers: [],       // tall obstacles for line-of-sight
    spawnPoints: [],
    burning: [],
    artillery: null,
    heightAt: (x, z) => {
      const r = Math.hypot(x, z);
      const dune = smoothstep(95, 165, r) * (5 + Math.sin(x * .035) * Math.cos(z * .03) * 4 + Math.sin(x * .011 + z * .017) * 6);
      const far = smoothstep(180, 320, r) * 16;
      return dune + far;
    }
  };

  scene.fog = new THREE.FogExp2(0xb08155, 0.0034);
  scene.environment = makeEnvTexture(renderer);

  const sky = makeSky();
  scene.add(sky);
  world.sky = sky;

  const hemi = new THREE.HemisphereLight(0x8fa6c8, 0x7a5636, 0.4);
  scene.add(hemi);
  const amb = new THREE.AmbientLight(0x4a4030, 0.32);
  scene.add(amb);

  const sun = new THREE.DirectionalLight(0xffbe80, 3.15);
  sun.position.copy(SUN_DIR).multiplyScalar(110);
  sun.castShadow = true;
  const isMobile = /Mobi|Android/i.test(navigator.userAgent);
  sun.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
  sun.shadow.camera.left = -65; sun.shadow.camera.right = 65;
  sun.shadow.camera.top = 65; sun.shadow.camera.bottom = -65;
  sun.shadow.camera.near = 20; sun.shadow.camera.far = 260;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.035;
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun);
  scene.add(sun.target);
  world.sun = sun;

  // fill light from the sky opposite the sun
  const fill = new THREE.DirectionalLight(0x6486b8, 0.26);
  fill.position.set(40, 50, 60);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0xff8c4a, 0.5);
  rim.position.set(20, 6, -90);
  scene.add(rim);

  // ------------------------------ terrain ------------------------------
  const groundGeo = new THREE.PlaneGeometry(620, 620, 150, 150);
  groundGeo.rotateX(-Math.PI / 2);
  const pos = groundGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    pos.setY(i, world.heightAt(x, z));
  }
  groundGeo.computeVertexNormals();
  // large-scale tonal variation so the desert floor is not one flat brown
  {
    const colors = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const n = Math.sin(x * .105 + z * .07) * .42
        + Math.sin(x * .034 - z * .052 + 1.7) * .34
        + Math.sin(x * .29 + z * .23) * .12;
      const r = Math.hypot(x, z);
      const pad = smoothstep(38, 26, r) * .07;
      const v = .82 + n * .17 + pad;
      // subtle warm/cool drift between sun-baked sand and shadowed dirt
      c.setRGB(v * 1.03, v * .97, v * .86);
      colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
    }
    groundGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  const groundMat = MAT.sand.clone();
  groundMat.vertexColors = true;
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.receiveShadow = true;
  scene.add(ground);
  world.ground = ground;

  // road
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x8f7451, roughness: .97, map: MAT.sand.map });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(11, 260), roadMat);
  road.rotation.x = -Math.PI / 2; road.position.set(0, .02, -20); road.receiveShadow = true;
  scene.add(road);
  const trackMat = new THREE.MeshBasicMaterial({ color: 0x4d3f2e, transparent: true, opacity: .22, depthWrite: false });
  for (const x of [-2.4, 2.4]) {
    const tr = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 250), trackMat);
    tr.rotation.x = -Math.PI / 2; tr.position.set(x, .035, -20); scene.add(tr);
  }
  // pad
  const pad = new THREE.Mesh(new THREE.CircleGeometry(31, 40), new THREE.MeshStandardMaterial({ color: 0x9a825d, roughness: 1, map: MAT.sand.map }));
  pad.rotation.x = -Math.PI / 2; pad.position.y = .03; pad.receiveShadow = true; scene.add(pad);

  // scorched earth, craters and blast scars around the FOB and the northern field
  const craterTex = makeCraterTexture();
  const craterMat = new THREE.MeshBasicMaterial({ map: craterTex, transparent: true, opacity: .85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const craterSpots = [
    [-17, 14, 9], [-25, 17, 6], [9, -33, 7], [-4, -42, 10], [22, -38, 8],
    [-31, -27, 6], [33, -22, 7], [13, 21, 5], [-9, 26, 4], [40, -55, 12], [-42, -49, 9]
  ];
  for (const [x, z, s] of craterSpots) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), craterMat);
    m.rotation.x = -Math.PI / 2; m.rotation.z = rand(0, 6.28);
    m.position.set(x, .045, z); scene.add(m);
  }
  // oil / fuel stains
  for (const [x, z, s] of [[14, 21, 3.4], [18, 17, 2.2], [-19, 11, 2.8], [-7, -19, 2.1], [24, 6, 1.8]]) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(s, 18), new THREE.MeshBasicMaterial({ color: 0x1c1913, transparent: true, opacity: .28, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, .04, z); scene.add(m);
  }

  // scattered stone/gravel debris close to the base for scale cues
  {
    const stoneGeo = new THREE.DodecahedronGeometry(.1, 0);
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x6b5c46, roughness: 1 });
    for (let i = 0; i < 110; i++) {
      const a = rand(0, Math.PI * 2), r = rand(3, 46);
      const m = new THREE.Mesh(stoneGeo, stoneMat);
      const s = rand(.4, 1.5);
      m.scale.set(s, s * rand(.4, .8), s);
      m.position.set(Math.cos(a) * r, world.heightAt(Math.cos(a) * r, Math.sin(a) * r) + .04, Math.sin(a) * r);
      m.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
      m.receiveShadow = true;
      scene.add(m);
    }
  }

  // ------------------------------ mountains ------------------------------
  scene.add(makeRidge(430, 14, 62, 0x5e4c3c, 3));
  scene.add(makeRidge(610, 26, 105, 0x77624c, 11));

  // ------------------------------ colliders ------------------------------
  function addBoxCollider(x, z, w, d, tall = true) {
    const c = { min: { x: x - w / 2, z: z - d / 2 }, max: { x: x + w / 2, z: z + d / 2 }, tall };
    world.colliders.push(c);
    if (tall) world.blockers.push(c);
    return c;
  }
  function place(obj, x, z, ry = 0, y = null) {
    obj.position.set(x, y === null ? world.heightAt(x, z) : y, z);
    obj.rotation.y = ry;
    scene.add(obj);
    return obj;
  }

  // perimeter hesco (south + flanks, open to the north)
  const wallSegs = [
    [-24, 30, 12, 1.1, 0], [-8, 30, 12, 1.1, 0], [8, 30, 12, 1.1, 0], [24, 30, 12, 1.1, 0],
    [-36, 18, 1.1, 20, 0], [-36, 2, 1.1, 20, 0], [-36, -16, 1.1, 16, 0],
    [36, 20, 1.1, 20, 0], [36, 2, 1.1, 20, 0], [36, -16, 1.1, 16, 0]
  ];
  for (const [x, z, w, d, ry] of wallSegs) {
    const h = makeHesco(w > d ? w : d, 1.75, w > d ? d : w);
    h.rotation.y = w > d ? 0 : Math.PI / 2;
    h.position.set(x, 0, z);
    scene.add(h);
    addBoxCollider(x, z, w > d ? w : d, w > d ? d : w);
  }
  // stacked wall accents
  for (const [x, z, w] of [[-18, 30, 5], [18, 30, 5], [-36, 10, 5], [36, 10, 5]]) {
    const h = makeHesco(w, 1.2, 1.0);
    h.position.set(x, 1.75, z); scene.add(h);
    const h2 = makeHesco(w, 1.0, 1.0);
    h2.position.set(x + .4, 2.9, z); h2.rotation.y = .04; scene.add(h2);
  }
  // north low sandbag line with gaps
  for (const x of [-30, -22, -14, -6, 6, 14, 22, 30]) {
    if (x === -6 || x === 6) continue;
    const bags = makeSandbags(2, 6);
    bags.position.set(x, 0, -28);
    scene.add(bags);
    addBoxCollider(x, -28, 2.7, .9, false);
  }

  // tents
  const tent1 = place(makeTent(6, 5), -15, -6, .08); addBoxCollider(-15, -6, 6, 5);
  const tent2 = place(makeTent(5, 4), -15, -14, -.12); addBoxCollider(-15, -14, 5, 4);
  // command tent entrance flap details
  place(makeCrate(1.0, .7), -11.6, -6.6, .3);
  place(makeCrate(1.2, .8), -12.2, -8.2, -.2);
  place(makeCrate(.8, .6), 14, -6, .5);
  addBoxCollider(14, -6, 1.2, 1.2);
  // containers
  const cont = place(makeContainer(0x62684e), 18, -14, -.12); addBoxCollider(18, -14, 6.2, 2.6);
  const cont2 = place(makeContainer(0x6c6248), 17, -6, .05); cont2.position.y = 2.6; addBoxCollider(17, -6, 6.2, 2.6);
  // watchtower
  const tower = place(makeWatchtower(), 24, -22, .3);
  addBoxCollider(24, -22, 3.4, 3.4);
  // sandbag nests
  for (const [x, z] of [[0, -16], [-10, 4], [12, 10]]) {
    const b = makeSandbags(2, 5); b.position.set(x, 0, z); scene.add(b);
    addBoxCollider(x, z, 2.2, 1, false);
  }
  // barriers
  for (const [x, z, ry] of [[-28, 24, .2], [28, 24, -.2], [-20, -22, .1], [26, 8, 1.5]]) {
    const b = place(makeBarrier(2.6), x, z, ry); addBoxCollider(x, z, 2.6, 1);
  }
  // barrels (burning)
  for (const [x, z, fire] of [[7, 12, true], [-6, 18, true], [21, 2, true], [-14, -18, true], [-24, -2, false], [8, -18, false], [26, 16, false]]) {
    const b = place(makeBarrel(fire), x, z, rand(0, 3));
    if (fire) world.burning.push({ x, z, y: .95, scale: .55, timer: rand(0, .5), light: null });
    addBoxCollider(x, z, .7, .7, false);
  }
  // fire lights
  const fireLight = new THREE.PointLight(0xff7a2a, 14, 22, 2);
  fireLight.position.set(7, 2.2, 12); scene.add(fireLight);
  world.fireLight = fireLight;
  // flag
  const flag = place(makeFlag(), -15, 2, .08); world.flag = flag;
  addBoxCollider(-15, 2, .5, .5, false);

  // radio mast + camo netting + forward resupply point to break up the skyline
  {
    const mast = new THREE.Group();
    mast.add(cyl(.045, .09, 9.5, 6, MAT.darkMetal, 0, 4.75, 0));
    for (const y of [3.2, 5.6, 8.1]) mast.add(box(1.5, .05, .05, MAT.darkMetal, 0, y, 0));
    mast.add(box(.06, 1.1, .06, MAT.darkMetal, .7, 5.6, 0));
    mast.add(box(.06, .8, .06, MAT.darkMetal, -.55, 3.2, 0));
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(.08, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3b20 }));
    beacon.position.y = 9.55; mast.add(beacon);
    place(mast, 12, -2, .3);
    addBoxCollider(12, -2, .5, .5, false);
    world.beacon = beacon;

    const netMat = new THREE.MeshStandardMaterial({ map: MAT.camo.map, roughness: .95, side: THREE.DoubleSide, color: 0x9c906c });
    const net = new THREE.Mesh(new THREE.PlaneGeometry(7, 5), netMat);
    net.rotation.x = -Math.PI / 2 + .08; net.rotation.z = .12;
    net.position.set(-7.5, 2.45, 9.5); scene.add(net);
    for (const [x, z] of [[-10.8, 7.2], [-4.2, 7.2], [-10.8, 11.8], [-4.2, 11.8]]) {
      const pole = cyl(.04, .04, 2.5, 6, MAT.darkMetal, x, 1.25, z); scene.add(pole);
    }
    const resup = place(makeCrate(1.6, 1.0), 5.5, 6.2, .35); addBoxCollider(5.5, 6.2, 1.7, 1.7, false);
    place(makeCrate(1.0, .7), 6.4, 7.5, -.2);
    place(makeBarrel(false), 4.2, 7.4, .4);
  }
  // floodlights
  place(makeFloodlight(), -30, 10, 2.2);
  place(makeFloodlight(), 30, 26, -2.4);
  place(makeFloodlight(), -4, -24, .4);
  // wrecked tank
  const wreck = place(createTank({ enemy: false, burnt: true }), -21, 13, .85);
  addBoxCollider(-21, 13, 4, 6);
  world.wreck = wreck;
  world.burning.push({ x: -21, z: 13, y: 1.8, scale: 1.15, timer: 0, light: null, big: true });
  const wreck2 = place(createTank({ enemy: true, burnt: true }), 36, -46, 2.1);
  addBoxCollider(36, -46, 4, 6);
  world.burning.push({ x: 36, z: -46, y: 1.9, scale: 1.25, timer: 0, light: null, big: true });
  // crates/pallets
  for (const [x, z, s] of [[-8, 8, 1], [-6.6, 8.6, .8], [22, -2, 1.1], [-26, 16, .9], [4, 20, 1]]) {
    place(makeCrate(1.1 * s, .8 * s), x, z, rand(0, 3));
    addBoxCollider(x, z, 1.2 * s, 1.2 * s, false);
  }
  // scattered rocks / shrubs
  for (let i = 0; i < 42; i++) {
    const a = Math.random() * Math.PI * 2, r = rand(38, 120);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const obj = i % 3 === 0 ? makeRocks(Math.floor(rand(3, 7)), rand(1, 3)) : makeBush();
    obj.position.set(x, world.heightAt(x, z), z);
    obj.rotation.y = rand(0, 6);
    scene.add(obj);
  }
  // distant derelict vehicles
  const derelict = createHumvee({ enemy: true });
  derelict.position.set(-44, 0, -52); derelict.rotation.y = 1.2; derelict.rotation.z = .06;
  scene.add(derelict);
  world.burning.push({ x: -44, z: -52, y: 1.5, scale: .9, timer: 0, light: null });

  // artillery truck (player support)
  const arty = createArtillery();
  arty.position.set(15, 0, 22); arty.rotation.y = Math.PI;
  scene.add(arty);
  world.artillery = arty;
  addBoxCollider(15, 22, 2.8, 8.2);

  // friendly armor display
  const friendlyTank = createTank({ enemy: false });
  friendlyTank.position.set(-9, 0, 23); friendlyTank.rotation.y = Math.PI;
  scene.add(friendlyTank);
  world.friendlyTank = friendlyTank;
  addBoxCollider(-9, 23, 3.4, 7);

  const friendlyHumvee = createHumvee({ enemy: false });
  friendlyHumvee.position.set(24, 0, 8); friendlyHumvee.rotation.y = Math.PI - .2;
  scene.add(friendlyHumvee);
  world.friendlyHumvee = friendlyHumvee;
  addBoxCollider(24, 8, 2.4, 5);

  // spawn points around the northern arc + flanks
  for (let i = 0; i < 14; i++) {
    const a = Math.PI + (-1.15 + (i / 13) * 2.3); // north arc
    const r = rand(78, 112);
    world.spawnPoints.push({ x: Math.sin(a) * r, z: Math.cos(a) * r, north: true });
  }
  world.spawnPoints.push({ x: -70, z: 22 }, { x: 70, z: 22 }, { x: -58, z: -30 }, { x: 58, z: -30 });

  // spawn markers (not rendered) + ambient dust
  world.dust = [];
  const dustMat = new THREE.PointsMaterial({ color: 0xd8b98b, size: .14, transparent: true, opacity: .35, depthWrite: false, sizeAttenuation: true });
  const dg = new THREE.BufferGeometry();
  const dp = new Float32Array(220 * 3);
  for (let i = 0; i < 220; i++) {
    dp[i * 3] = rand(-70, 70); dp[i * 3 + 1] = rand(.2, 7); dp[i * 3 + 2] = rand(-70, 70);
  }
  dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dg, dustMat);
  scene.add(dust);
  world.dustPoints = dust;

  world.update = (dt, time, playerPos) => {
    sky.material.uniforms.uTime.value = time;
    if (world.flag?.userData.cloth) {
      const c = world.flag.userData.cloth;
      c.rotation.y = .12 + Math.sin(time * 2.2) * .12;
      c.rotation.z = Math.sin(time * 1.7) * .03;
    }
    // fire flicker
    if (world.fireLight) world.fireLight.intensity = 10 + Math.sin(time * 17) * 3 + Math.sin(time * 31) * 2;
    // smoke columns
    for (const b of world.burning) {
      b.timer -= dt;
      if (b.timer <= 0) {
        b.timer = rand(.16, .34) * (b.big ? .7 : 1);
        effects.smokePuff({ x: b.x + rand(-.4, .4), y: b.y, z: b.z + rand(-.4, .4) }, {
          rise: rand(1.2, 2.2), life: rand(2.4, 4.2), size: rand(1, 2) * b.scale, alpha: .42,
          r0: .16, g0: .15, b0: .13, r1: .45, g1: .43, b1: .4
        });
        if (b.big) {
          effects.fire.spawn({
            x: b.x + rand(-.5, .5), y: b.y - .6, z: b.z + rand(-.5, .5),
            vx: rand(-.3, .3), vy: rand(1, 2.5), vz: rand(-.3, .3),
            life: rand(.3, .8), size: rand(.5, 1.2), size1: .1,
            r0: 1, g0: .55, b0: .16, r1: .8, g1: .18, b1: .02, alpha: .8, drag: 1, gravity: -1
          });
        }
      }
    }
    // drifting dust
    const arr = dust.geometry.attributes.position.array;
    for (let i = 0; i < 220; i++) {
      arr[i * 3] += dt * (.9 + (i % 5) * .1);
      arr[i * 3 + 1] += Math.sin(time * .5 + i) * dt * .06;
      if (arr[i * 3] > 70) arr[i * 3] = -70;
      if (arr[i * 3 + 2] > 70) arr[i * 3 + 2] = -70;
    }
    dust.geometry.attributes.position.needsUpdate = true;
    if (playerPos) dust.position.set(Math.round(playerPos.x / 140) * 140, 0, Math.round(playerPos.z / 140) * 140);
    // artillery rack idle (unless a fire mission is underway)
    if (world.artillery && !world.artyBusy) {
      const rack = world.artillery.userData.parts.rack;
      rack.rotation.x = -.18 + Math.sin(time * .4) * .008;
    }
  };

  return world;
}
