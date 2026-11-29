import * as THREE from 'three';
import { MAT, box, cyl, mesh, group, shadow, decal } from './models/materials.js';
import * as P from './models/props.js';

function groundTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#b99a67';
  ctx.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 9000; i++) {
    const x = Math.random() * 1024, y = Math.random() * 1024;
    const s = Math.random() * 2.2 + 0.4;
    const v = Math.random();
    ctx.fillStyle = v > 0.7 ? 'rgba(140,112,72,.35)' : v > 0.35 ? 'rgba(218,193,148,.28)' : 'rgba(96,78,50,.22)';
    ctx.fillRect(x, y, s, s);
  }
  for (let i = 0; i < 45; i++) {
    ctx.beginPath();
    const x = Math.random() * 1024, y = Math.random() * 1024;
    ctx.arc(x, y, 18 + Math.random() * 80, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${120 + Math.random() * 30},${98 + Math.random() * 24},${62 + Math.random() * 20},.09)`;
    ctx.fill();
  }
  // tire tracks
  ctx.strokeStyle = 'rgba(86,70,44,.18)';
  ctx.lineWidth = 7;
  for (let i = 0; i < 9; i++) {
    ctx.beginPath();
    ctx.moveTo(Math.random() * 1024, 0);
    ctx.bezierCurveTo(Math.random() * 1024, 300, Math.random() * 1024, 700, Math.random() * 1024, 1024);
    ctx.stroke();
  }
  // dry cracks
  ctx.strokeStyle = 'rgba(90,72,44,.25)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 55; i++) {
    ctx.beginPath();
    let x = Math.random() * 1024, y = Math.random() * 1024;
    ctx.moveTo(x, y);
    for (let j = 0; j < 4; j++) {
      x += (Math.random() - 0.5) * 70; y += (Math.random() - 0.5) * 70;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(9, 9);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function asphaltTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#5f5b50'; ctx.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 5000; i++) {
    const v = Math.random();
    ctx.fillStyle = v > 0.5 ? 'rgba(30,29,26,.3)' : 'rgba(150,143,125,.16)';
    ctx.fillRect(Math.random() * 256, Math.random() * 512, 2, 2);
  }
  ctx.fillStyle = 'rgba(220,206,160,.35)';
  for (let y = 0; y < 512; y += 64) ctx.fillRect(126, y, 4, 34);
  ctx.fillStyle = 'rgba(220,206,160,.22)';
  ctx.fillRect(12, 0, 3, 512); ctx.fillRect(241, 0, 3, 512);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 10);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function cloudTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const ctx = c.getContext('2d');
  for (let i = 0; i < 30; i++) {
    const x = 30 + Math.random() * 196;
    const y = 45 + Math.random() * 40;
    const r = 18 + Math.random() * 34;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,248,228,.22)');
    g.addColorStop(1, 'rgba(255,248,228,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildWorld(scene, game) {
  const hittables = [];
  const props = [];
  const flags = [];
  const clouds = [];
  const smokeVents = [];

  // ---------- sky ----------
  const skyGeo = new THREE.SphereGeometry(480, 32, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      top: { value: new THREE.Color(0x3b638c) },
      mid: { value: new THREE.Color(0xb7a986) },
      bottom: { value: new THREE.Color(0xe3c69a) },
      sunDir: { value: new THREE.Vector3(0.34, 0.52, 0.78).normalize() }
    },
    vertexShader: `varying vec3 vWorld; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vWorld = w.xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 bottom; uniform vec3 sunDir; varying vec3 vWorld;
      void main(){
        vec3 d = normalize(vWorld);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(bottom, mid, smoothstep(0.0, 0.22, h));
        col = mix(col, top, smoothstep(0.18, 0.8, h));
        float sun = pow(max(dot(d, sunDir), 0.0), 900.0);
        col += vec3(1.0, 0.86, 0.58) * sun * 2.2;
        float halo = pow(max(dot(d, sunDir), 0.0), 8.0);
        col += vec3(1.0, 0.72, 0.36) * halo * 0.18;
        gl_FragColor = vec4(col, 1.0);
      }`
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  sky.frustumCulled = false;
  scene.add(sky);

  const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: (() => {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const x = c.getContext('2d');
      const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, 'rgba(255,255,240,1)'); g.addColorStop(0.18, 'rgba(255,225,150,.9)');
      g.addColorStop(0.5, 'rgba(255,180,80,.25)'); g.addColorStop(1, 'rgba(255,140,40,0)');
      x.fillStyle = g; x.fillRect(0, 0, 128, 128);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    })(),
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  }));
  sunSprite.position.set(180, 235, 300);
  sunSprite.scale.setScalar(95);
  scene.add(sunSprite);

  const cloudTex = cloudTexture();
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, transparent: true, depthWrite: false, opacity: 0.7 }));
    const a = Math.random() * Math.PI * 2;
    const r = 180 + Math.random() * 220;
    m.position.set(Math.cos(a) * r, 75 + Math.random() * 55, Math.sin(a) * r);
    const s = 40 + Math.random() * 90;
    m.scale.set(s, s * 0.4, 1);
    scene.add(m);
    clouds.push({ m, speed: 0.4 + Math.random() * 0.8, x: m.position.x });
  }

  // ---------- lights ----------
  const hemi = new THREE.HemisphereLight(0xd6e2ea, 0x7a6444, 1.35);
  scene.add(hemi);
  scene.add(new THREE.AmbientLight(0xffe8c0, 0.36));
  const sun = new THREE.DirectionalLight(0xffe2b6, 2.85);
  sun.position.set(75, 125, 95);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -70;
  sun.shadow.camera.right = 70;
  sun.shadow.camera.top = 70;
  sun.shadow.camera.bottom = -70;
  sun.shadow.camera.near = 20;
  sun.shadow.camera.far = 280;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);
  scene.add(sun.target);
  const fill = new THREE.DirectionalLight(0x8aa3c0, 0.6);
  fill.position.set(-80, 50, -80);
  scene.add(fill);

  // ---------- ground ----------
  const groundMat = new THREE.MeshStandardMaterial({ map: groundTexture(), color: 0xd0b27e, roughness: 0.98, metalness: 0.0 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.userData.ground = true;
  scene.add(ground);
  hittables.push(ground);

  // road
  const road = new THREE.Mesh(new THREE.PlaneGeometry(10, 260), new THREE.MeshStandardMaterial({ map: asphaltTexture(), color: 0x8d8878, roughness: 0.95 }));
  road.rotation.x = -Math.PI / 2;
  road.rotation.z = 0.03;
  road.position.set(-26, 0.025, -42);
  road.receiveShadow = true;
  scene.add(road);

  // base pad
  const padMat = new THREE.MeshStandardMaterial({ color: 0xa08c68, roughness: 0.95, metalness: 0.03 });
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(26, 22), padMat);
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(0, 0.018, 3);
  pad.receiveShadow = true;
  scene.add(pad);

  // mountains / distant dunes
  const ridgeMat = new THREE.MeshStandardMaterial({ color: 0x9c805a, roughness: 1, metalness: 0, flatShading: true });
  const ridgeMat2 = new THREE.MeshStandardMaterial({ color: 0x7f6748, roughness: 1, metalness: 0, flatShading: true });
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2 + Math.random() * 0.18;
    const r = 235 + Math.random() * 110;
    const h = 24 + Math.random() * 62;
    const top = h > 60 ? 1 + Math.random() * 5 : 8 + Math.random() * 16;
    const bottom = 28 + Math.random() * 46;
    const seg = 6 + Math.floor(Math.random() * 5);
    const geo = new THREE.CylinderGeometry(top, bottom, h, seg, 2, false);
    const pos = geo.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const y = pos.getY(v);
      const k = 0.08 + (1 - Math.min(1, Math.abs(y) / (h / 2))) * 0.12;
      pos.setX(v, pos.getX(v) * (1 + (Math.random() - 0.5) * k));
      pos.setZ(v, pos.getZ(v) * (1 + (Math.random() - 0.5) * k));
      if (y > h * 0.35) pos.setY(v, y + (Math.random() - 0.5) * h * 0.06);
    }
    geo.computeVertexNormals();
    const mesa = new THREE.Mesh(geo, i % 3 ? ridgeMat : ridgeMat2);
    mesa.position.set(Math.cos(a) * r, h / 2 - 8, Math.sin(a) * r);
    mesa.rotation.y = Math.random() * Math.PI;
    mesa.scale.z = 0.55 + Math.random() * 0.9;
    scene.add(mesa);
  }
  // nearby dunes (visual only)
  for (let i = 0; i < 22; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 120 + Math.random() * 110;
    const dune = new THREE.Mesh(new THREE.SphereGeometry(18 + Math.random() * 28, 12, 6), ridgeMat);
    dune.scale.set(1.6, 0.18 + Math.random() * 0.1, 0.8);
    dune.position.set(Math.cos(a) * r, -1.5, Math.sin(a) * r);
    dune.rotation.y = Math.random() * Math.PI;
    scene.add(dune);
  }

  // ---------- registration ----------
  function addProp(obj, opts = {}) {
    scene.add(obj);
    const data = { ...opts, group: obj };
    obj.traverse(o => { if (o.isMesh) o.userData.prop = data; });
    hittables.push(obj);
    props.push(data);
    return obj;
  }

  // ---------- FOB ----------
  const flag = P.createFlag('INFINITY', '#c9a25a');
  flag.position.set(-10, 0, 12.5);
  addProp(flag, { name: 'flag', solid: false });
  const flagMesh = flag.children.find(c => c.userData.wave);
  if (flagMesh) {
    flags.push({ mesh: flagMesh, base: flagMesh.geometry.attributes.position.array.slice(), phase: Math.random() * 6 });
  }

  const tower = P.createWatchtower();
  tower.position.set(-16, 0, 13);
  addProp(tower, { name: 'tower', solid: true });

  const tent1 = P.createTent(5, 6, 'tan');
  tent1.position.set(14, 0, 15);
  tent1.rotation.y = -0.15;
  addProp(tent1, { name: 'tent', solid: true });
  const tent2 = P.createTent(4, 5, 'green');
  tent2.position.set(-14, 0, 3);
  tent2.rotation.y = 0.1;
  addProp(tent2, { name: 'tent', solid: true });

  const wall1 = P.createSandbagWall(5.5, 3); wall1.position.set(-7.5, 0, 15.2); wall1.rotation.y = 0.04; addProp(wall1, { name: 'sandbags' });
  const wall2 = P.createSandbagWall(5.5, 3); wall2.position.set(7.5, 0, 15.2); wall2.rotation.y = -0.04; addProp(wall2, { name: 'sandbags' });
  const wall3 = P.createSandbagWall(4, 2); wall3.position.set(17, 0, 4); wall3.rotation.y = Math.PI / 2; addProp(wall3, { name: 'sandbags' });
  const wall4 = P.createSandbagWall(4, 2); wall4.position.set(-18, 0, -1); wall4.rotation.y = Math.PI / 2; addProp(wall4, { name: 'sandbags' });

  const hesco1 = P.createHesco(4, 1.4); hesco1.position.set(-4, 0, -3); hesco1.rotation.y = 0.05; addProp(hesco1, { name: 'hesco', solid: true });
  const hesco2 = P.createHesco(4, 1.4); hesco2.position.set(4, 0, -3); hesco2.rotation.y = -0.05; addProp(hesco2, { name: 'hesco', solid: true });

  for (const [x, z, r] of [[9.5, 11, 0.4], [10.4, 11.4, 1.2], [10, 9.9, 2.4], [-9, 14.5, 0.3], [-8.2, 14.9, 1.5]]) {
    const crate = P.createCrate(0.9 + Math.random() * 0.4);
    crate.position.set(x, 0, z); crate.rotation.y = r; addProp(crate, { name: 'crate', solid: true });
  }
  for (const [x, z, c] of [[-4.5, 13.5, 'red'], [-3.8, 13.8, 'olive'], [11.5, 7.5, 'red'], [12.2, 7.8, 'rust'], [6.5, -7.5, 'olive']]) {
    const b = P.createBarrel(c); b.position.set(x, 0, z); addProp(b, { name: 'barrel', explosive: true, radius: 7, damage: 120, solid: true });
  }
  const fuel1 = P.createFuelTank(); fuel1.position.set(-21, 0, 7); addProp(fuel1, { name: 'fuel', explosive: true, radius: 11, damage: 220, solid: true });
  const fuel2 = P.createFuelTank(); fuel2.position.set(-21, 0, 10.5); addProp(fuel2, { name: 'fuel', explosive: true, radius: 11, damage: 220, solid: true });
  const tires = P.createTireStack(); tires.position.set(16, 0, 12); addProp(tires, { name: 'tires' });
  const tires2 = P.createTireStack(); tires2.position.set(16.8, 0, 12.6); addProp(tires2, { name: 'tires' });

  for (const [x, z, r] of [[-12, 18, 0.2], [12, 18, -0.1], [0, 7, 0]]) {
    const barrier = P.createJerseyBarrier(); barrier.position.set(x, 0, z); barrier.rotation.y = r; addProp(barrier, { name: 'barrier', solid: true });
  }
  for (const [x, z, r] of [[-7, 10, 0.4], [8, 5, 1.2], [-2, 9, 2.1], [13, 2, 0.8]]) {
    const ammo = P.createAmmoBox(); ammo.position.set(x, 0, z); ammo.rotation.y = r; addProp(ammo, { name: 'ammo' });
  }
  const wire = P.createConcertina(4); wire.position.set(10.5, 0, 17.2); wire.rotation.y = Math.PI / 2 + 0.18; addProp(wire, { name: 'wire' });

  // target range
  for (const [x, z] of [[-8, -24], [0, -27], [8, -24], [-15, -32], [15, -31]]) {
    const t = P.createTarget(); t.position.set(x, 0, z); t.rotation.y = (Math.random() - 0.5) * 0.4; addProp(t, { name: 'target', solid: true, target: true });
  }
  // range markers
  for (let i = 0; i < 3; i++) {
    const post = cyl(scene, 0.05, 0.05, 1.2, MAT.wood, -18 + i * 18, 0.6, -18, 6);
    box(scene, 0.6, 0.18, 0.05, MAT.tanLight, -18 + i * 18, 1.1, -18);
  }

  // ---------- hostile camp ----------
  const camp = new THREE.Group();
  const campTent1 = P.createTent(6, 7, 'green'); campTent1.position.set(-58, 0, -82); campTent1.rotation.y = 0.4; camp.add(campTent1);
  const campTent2 = P.createTent(5, 6, 'tan'); campTent2.position.set(-70, 0, -73); campTent2.rotation.y = -0.3; camp.add(campTent2);
  const campTent3 = P.createTent(5, 6, 'green'); campTent3.position.set(52, 0, -86); campTent3.rotation.y = 0.2; camp.add(campTent3);
  const campTower = P.createWatchtower(); campTower.position.set(48, 0, -72); campTower.rotation.y = 0.4; camp.add(campTower);
  const campWall1 = P.createSandbagWall(7, 2); campWall1.position.set(-48, 0, -78); campWall1.rotation.y = 0.2; camp.add(campWall1);
  const campWall2 = P.createSandbagWall(6, 2); campWall2.position.set(40, 0, -80); campWall2.rotation.y = -0.2; camp.add(campWall2);
  const campHesco = P.createHesco(5, 1.5); campHesco.position.set(-60, 0, -65); campHesco.rotation.y = 0.1; camp.add(campHesco);
  for (const [x, z, c] of [[-52, -70, 'red'], [-51, -70.6, 'olive'], [-68, -78, 'red'], [46, -78, 'rust'], [44, -84, 'red']]) {
    const b = P.createBarrel(c); b.position.set(x, 0, z); camp.add(b);
  }
  const campFlag = P.createFlag('HOSTILE', '#a83222'); campFlag.position.set(-62, 0, -74); camp.add(campFlag);
  const campFlagMesh = campFlag.children.find(c => c.userData.wave);
  if (campFlagMesh) flags.push({ mesh: campFlagMesh, base: campFlagMesh.geometry.attributes.position.array.slice(), phase: 2.2 });
  // tents etc registered as one camp group (hittable)
  camp.traverse(o => { if (o.isMesh) o.castShadow = true; });
  scene.add(camp);
  const campData = { name: 'camp', group: camp, solid: true };
  camp.traverse(o => { if (o.isMesh) o.userData.prop = campData; });
  hittables.push(camp);
  props.push(campData);
  // camp smoke columns
  const smokeC = document.createElement('canvas'); smokeC.width = 64; smokeC.height = 64;
  const sx = smokeC.getContext('2d');
  const sg = sx.createRadialGradient(32, 32, 0, 32, 32, 32);
  sg.addColorStop(0, 'rgba(50,45,38,.55)'); sg.addColorStop(1, 'rgba(50,45,38,0)');
  sx.fillStyle = sg; sx.fillRect(0, 0, 64, 64);
  const smokeTex = new THREE.CanvasTexture(smokeC);
  for (const [x, z] of [[-60, -80], [48, -83]]) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false, opacity: 0.5 }));
    s.position.set(x, 12, z); s.scale.set(14, 18, 1); scene.add(s);
    smokeVents.push({ s, baseY: 9, phase: Math.random() * 10 });
  }

  // ---------- scatter ----------
  for (let i = 0; i < 85; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 35 + Math.random() * 170;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.abs(x) < 28 && z > -20 && z < 25) continue;
    if (Math.hypot(x - -58, z - -80) < 22) continue;
    if (Math.hypot(x - 48, z - -80) < 18) continue;
    if (Math.random() > 0.62) {
      const rock = P.createRock(0.5 + Math.random() * 1.2); rock.position.set(x, 0, z); rock.rotation.y = Math.random() * Math.PI; addProp(rock, { name: 'rock' });
    } else {
      const shrub = P.createShrub(0.6 + Math.random() * 1.0); shrub.position.set(x, 0, z); scene.add(shrub);
    }
  }
  // a few big rocks
  for (const [x, z, s] of [[-38, 20, 2.4], [42, -16, 2.0], [30, 38, 1.8], [-55, 42, 2.2], [70, -40, 2.6]]) {
    const rock = P.createRock(s); rock.position.set(x, 0, z); rock.rotation.y = Math.random() * 3; addProp(rock, { name: 'rock', solid: true });
  }

  // dust motes
  const dustCount = 550;
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 220;
    dustPos[i * 3 + 1] = Math.random() * 18;
    dustPos[i * 3 + 2] = (Math.random() - 0.5) * 220;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({ color: 0xe0c99b, size: 0.12, transparent: true, opacity: 0.38, depthWrite: false, sizeAttenuation: true });
  const dust = new THREE.Points(dustGeo, dustMat);
  scene.add(dust);

  function update(dt, t) {
    for (const c of clouds) {
      c.m.position.x += c.speed * dt;
      if (c.m.position.x > 430) c.m.position.x = -430;
    }
    for (const f of flags) {
      const pos = f.mesh.geometry.attributes.position;
      const arr = pos.array;
      for (let i = 0; i < arr.length; i += 3) {
        const bx = f.base[i], by = f.base[i + 1];
        arr[i + 2] = Math.sin(t * 3.2 + bx * 3 + f.phase) * 0.09 * (bx + 0.9);
        arr[i + 1] = by + Math.sin(t * 2.4 + bx * 2.2 + f.phase) * 0.025 * (bx + 0.9);
      }
      pos.needsUpdate = true;
      f.mesh.geometry.computeVertexNormals();
    }
    for (const v of smokeVents) {
      v.s.position.y = v.baseY + Math.sin(t * 0.25 + v.phase) * 2;
      v.s.material.opacity = 0.36 + Math.sin(t * 0.3 + v.phase) * 0.1;
    }
    dust.position.x = Math.sin(t * 0.02) * 8;
    dust.position.z = Math.cos(t * 0.015) * 5;
  }

  return { hittables, props, ground, update, sun, sky, camp, dust };
}
