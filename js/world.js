import * as THREE from 'three';
import { MAT, box, cyl, mesh, group, shadow, decal, makeNormalTexture, makeRoughnessTexture, makeDetailTexture } from './models/materials.js';
import * as P from './models/props.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));

function groundTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c4a878';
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
    ctx.fillStyle = `rgba(${112 + Math.random() * 36},${92 + Math.random() * 26},${58 + Math.random() * 22},.15)`;
    ctx.fill();
  }
  // broad tonal variation so the plain does not read as a single flat colour
  for (let i = 0; i < 14; i++) {
    const x = Math.random() * 1024, y = Math.random() * 1024;
    const g = ctx.createRadialGradient(x, y, 0, x, y, 120 + Math.random() * 180);
    g.addColorStop(0, `rgba(${Math.random() > 0.5 ? '210,188,146' : '132,108,72'},.10)`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 1024);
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
  c.width = 512; c.height = 256;
  const ctx = c.getContext('2d');
  for (let i = 0; i < 70; i++) {
    const x = 40 + Math.random() * 432;
    const y = 70 + Math.random() * 110;
    const r = 16 + Math.random() * 46;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,248,230,.20)');
    g.addColorStop(0.55, 'rgba(255,244,222,.09)');
    g.addColorStop(1, 'rgba(255,244,222,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  // soft flat bases so the clouds read as distant cumulus
  for (let i = 0; i < 18; i++) {
    const x = Math.random() * 512, y = 150 + Math.random() * 70;
    const r = 26 + Math.random() * 54;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(206,196,182,.10)');
    g.addColorStop(1, 'rgba(206,196,182,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.32, 0, 0, Math.PI * 2); ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function cloudShadowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  for (let i = 0; i < 46; i++) {
    const x = 24 + Math.random() * 208;
    const y = 24 + Math.random() * 208;
    const r = 20 + Math.random() * 58;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,.26)');
    g.addColorStop(0.6, 'rgba(0,0,0,.10)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function rockTexture() {  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#a98b62';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 34; i++) {
    const y = Math.random() * 256;
    const h = 2 + Math.random() * 10;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(120,94,62,.22)' : 'rgba(214,190,152,.18)';
    ctx.fillRect(0, y, 256, h);
  }
  for (let i = 0; i < 5000; i++) {
    const x = Math.random() * 256, y = Math.random() * 256;
    const s = Math.random() * 2.2 + 0.4;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(88,68,44,.18)' : 'rgba(226,205,170,.16)';
    ctx.fillRect(x, y, s, s);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(7, 3.2);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function skyEnvironmentTexture(sunDir) {  const c = document.createElement('canvas');
  c.width = 1024; c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.00, '#224d79');
  g.addColorStop(0.22, '#487c9f');
  g.addColorStop(0.40, '#9fb7bd');
  g.addColorStop(0.485, '#e3cda6');
  g.addColorStop(0.53, '#d5b488');
  g.addColorStop(0.72, '#9d7d55');
  g.addColorStop(1.00, '#5c4a34');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 512);
  // sun burst in the correct equirectangular location
  const theta = Math.atan2(sunDir.z, sunDir.x);
  const sx = ((theta / (Math.PI * 2)) + 0.5) * 1024;
  const sy = (0.5 - Math.asin(Math.max(-1, Math.min(1, sunDir.y))) / Math.PI) * 512;
  const rg = ctx.createRadialGradient(sx, sy, 0, sx, sy, 250);
  rg.addColorStop(0, 'rgba(255,252,235,1)');
  rg.addColorStop(0.045, 'rgba(255,232,180,.92)');
  rg.addColorStop(0.15, 'rgba(255,190,110,.35)');
  rg.addColorStop(0.5, 'rgba(255,170,90,.10)');
  rg.addColorStop(1, 'rgba(255,160,80,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, 1024, 512);
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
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
  const sunDir = new THREE.Vector3(0.42, 0.46, 0.78).normalize();
  const skyGeo = new THREE.SphereGeometry(520, 48, 24);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      top: { value: new THREE.Color(0x1f4f86) },
      mid: { value: new THREE.Color(0x93b0bd) },
      bottom: { value: new THREE.Color(0xecd0a4) },
      sunDir: { value: sunDir.clone() },
      sunColor: { value: new THREE.Color(0xffe0b0) }
    },
    vertexShader: `varying vec3 vWorld; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vWorld = w.xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 bottom; uniform vec3 sunDir; uniform vec3 sunColor; varying vec3 vWorld;
      float hash21(vec2 p){ p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
      void main(){
        vec3 d = normalize(vWorld);
        float up = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(bottom, mid, smoothstep(-0.01, 0.18, up));
        col = mix(col, top, smoothstep(0.12, 0.82, up));
        float cosT = max(dot(d, sunDir), 0.0);
        // Mie forward scatter + tight halo
        col += sunColor * pow(cosT, 6.0) * 0.10;
        col += sunColor * pow(cosT, 42.0) * 0.32;
        col += sunColor * pow(cosT, 300.0) * 1.2;
        // solar disc
        float disc = smoothstep(0.99955, 0.99982, cosT);
        col += sunColor * disc * 7.0;
        // dusty haze sitting on the horizon / below it
        col = mix(col, bottom * 0.94, smoothstep(0.03, -0.14, d.y));
        float n = hash21(gl_FragCoord.xy) - 0.5;
        col += n * 0.0035;
        gl_FragColor = vec4(col, 1.0);
      }`
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  sky.frustumCulled = false;
  scene.add(sky);

  // image based lighting generated from the same sky palette
  const envSource = skyEnvironmentTexture(sunDir);
  const pmrem = new THREE.PMREMGenerator(game.renderer);
  const envRT = pmrem.fromEquirectangular(envSource);
  scene.environment = envRT.texture;
  envSource.dispose();
  pmrem.dispose();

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
  sunSprite.position.copy(sunDir).multiplyScalar(430);
  sunSprite.scale.setScalar(105);
  scene.add(sunSprite);

  const cloudTex = cloudTexture();
  for (let i = 0; i < 18; i++) {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, transparent: true, depthWrite: false, opacity: 0.55 }));
    const a = Math.random() * Math.PI * 2;
    const r = 190 + Math.random() * 240;
    m.position.set(Math.cos(a) * r, 78 + Math.random() * 62, Math.sin(a) * r);
    const s = 60 + Math.random() * 120;
    m.scale.set(s, s * 0.42, 1);
    scene.add(m);
    clouds.push({ m, speed: 0.4 + Math.random() * 0.8, x: m.position.x });
  }

  // ---------- lights ----------
  const hemi = new THREE.HemisphereLight(0xcfe2f2, 0x8a6c44, 0.46);
  scene.add(hemi);
  scene.add(new THREE.AmbientLight(0xffe6c0, 0.08));
  const sun = new THREE.DirectionalLight(0xffd9a4, 3.7);
  const sunBase = sunDir.clone().multiplyScalar(230);
  sun.position.copy(sunBase);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -58;
  sun.shadow.camera.right = 58;
  sun.shadow.camera.top = 58;
  sun.shadow.camera.bottom = -58;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 440;
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 2.5;
  scene.add(sun);
  scene.add(sun.target);
  const fill = new THREE.DirectionalLight(0x8aa6c8, 0.38);
  fill.position.set(-80, 50, -80);
  scene.add(fill);

  // keep the shadow frustum tight around the action
  function followSun(focus) {
    const cam = sun.shadow.camera;
    const texel = (cam.right - cam.left) / sun.shadow.mapSize.x;
    const fx = Math.round(focus.x / texel) * texel;
    const fz = Math.round(focus.z / texel) * texel;
    sun.target.position.set(fx, 0, fz);
    sun.position.set(fx, 0, fz).add(sunBase);
    sun.target.updateMatrixWorld();
    sun.updateMatrixWorld();
  }

  // ---------- ground ----------
  const groundNormal = makeNormalTexture(256, 1.1, 41, 0.06);
  groundNormal.repeat.set(170, 170);
  groundNormal.anisotropy = 8;
  const groundRough = makeRoughnessTexture(256, 43, 0.72, 0.99);
  groundRough.repeat.set(27, 27);
  const groundDetail = makeDetailTexture(512, 9);
  const groundMat = new THREE.MeshStandardMaterial({
    map: groundTexture(), color: 0xf7e6c8, roughness: 0.99, metalness: 0.0,
    normalMap: groundNormal, normalScale: new THREE.Vector2(0.5, 0.5),
    roughnessMap: groundRough, envMapIntensity: 0.45
  });
  groundMat.onBeforeCompile = (shader) => {
    shader.uniforms.uGroundDetail = { value: groundDetail };
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform sampler2D uGroundDetail;\nvoid main() {')
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 detailTex = texture2D(uGroundDetail, vMapUv * 42.0).rgb;
        float detailGrey = dot(detailTex, vec3(0.299, 0.587, 0.114));
        diffuseColor.rgb *= 0.9 + (detailGrey - 0.7) * 0.75;`);
  };
  groundMat.customProgramCacheKey = () => 'ground-detail-v1';
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.userData.ground = true;
  scene.add(ground);
  hittables.push(ground);

  // road
  const roadNormal = makeNormalTexture(256, 1.1, 51, 0);
  roadNormal.repeat.set(2, 18);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(10, 260), new THREE.MeshStandardMaterial({
    map: asphaltTexture(), color: 0x8d8878, roughness: 0.9,
    normalMap: roadNormal, normalScale: new THREE.Vector2(0.4, 0.4), envMapIntensity: 0.5
  }));
  road.rotation.x = -Math.PI / 2;
  road.rotation.z = 0.03;
  road.position.set(-26, 0.025, -42);
  road.receiveShadow = true;
  scene.add(road);

  // base pad
  const padNormal = makeNormalTexture(256, 1.0, 57, 0);
  padNormal.repeat.set(16, 14);
  const padMat = new THREE.MeshStandardMaterial({
    color: 0xa08c68, roughness: 0.96, metalness: 0.03,
    normalMap: padNormal, normalScale: new THREE.Vector2(0.35, 0.35), envMapIntensity: 0.4
  });
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(26, 22), padMat);
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(0, 0.018, 3);
  pad.receiveShadow = true;
  scene.add(pad);

  // mountains / distant dunes
  const rockTex = rockTexture();
  const rockNormal = makeNormalTexture(256, 0.9, 77, 0);
  rockNormal.repeat.set(4, 4);
  const ridgeMat = new THREE.MeshStandardMaterial({
    map: rockTex, color: 0xb09468, roughness: 1, metalness: 0,
    normalMap: rockNormal, normalScale: new THREE.Vector2(0.55, 0.55), envMapIntensity: 0.18
  });
  const ridgeMat2 = new THREE.MeshStandardMaterial({
    map: rockTex, color: 0x8f7653, roughness: 1, metalness: 0,
    normalMap: rockNormal, normalScale: new THREE.Vector2(0.55, 0.55), envMapIntensity: 0.18
  });
  // mesa materials bake a vertical sun/shade gradient into vertex colours
  const mesaMat = new THREE.MeshStandardMaterial({
    map: rockTex, color: 0xa88a61, vertexColors: true, roughness: 1, metalness: 0, flatShading: true,
    normalMap: rockNormal, normalScale: new THREE.Vector2(0.85, 0.85), envMapIntensity: 0.14
  });
  const mesaMat2 = new THREE.MeshStandardMaterial({
    map: rockTex, color: 0x947a55, vertexColors: true, roughness: 1, metalness: 0, flatShading: true,
    normalMap: rockNormal, normalScale: new THREE.Vector2(0.85, 0.85), envMapIntensity: 0.14
  });
  function makeMesa(bottom, h, seg) {
    const top = bottom * (0.24 + Math.random() * 0.44);
    const geo = new THREE.CylinderGeometry(top, bottom, h, seg, 5, false);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const wobble = [];
    for (let s = 0; s <= seg; s++) wobble.push((Math.random() - 0.5) * 0.22);
    for (let v = 0; v < pos.count; v++) {
      const y = pos.getY(v);
      const x = pos.getX(v), z = pos.getZ(v);
      const ang = Math.atan2(z, x);
      const ai = ((ang + Math.PI) / (Math.PI * 2)) * seg;
      const wob = wobble[Math.round(ai) % wobble.length] || 0;
      const frac = clamp01((y + h / 2) / h);
      // strata: ledges bite in at a few heights, giving the butte a layered profile
      const strata = Math.sin(frac * Math.PI * 7.0) * 0.045 + Math.sin(frac * Math.PI * 17.0 + ang * 2.0) * 0.018;
      const gully = Math.sin(ang * 3.0 + frac * 1.6) * 0.06 * (1 - frac);
      const widen = 1 + (1 - frac) * 0.16 + wob * 0.55 + strata + gully;
      pos.setX(v, x * widen);
      pos.setZ(v, z * widen);
      if (frac > 0.55) pos.setY(v, y + Math.sin(ang * 4.0 + frac * 10.0) * h * 0.018);
      // sedimentary banding + erosion darkening toward the base
      const band = 0.5 + 0.5 * Math.sin(frac * Math.PI * 9.0 + wob * 9.0);
      const shade = (0.56 + frac * 0.32) * (0.93 + Math.random() * 0.14) * (0.93 + band * 0.1);
      colors[v * 3] = shade * 1.02;
      colors[v * 3 + 1] = shade * 0.99;
      colors[v * 3 + 2] = shade * 0.92;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  }
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2 + Math.random() * 0.18;
    const r = 300 + Math.random() * 100;
    const h = 24 + Math.random() * 62;
    const bottom = 28 + Math.random() * 42;
    const seg = 9 + Math.floor(Math.random() * 5);
    const mesa = new THREE.Mesh(makeMesa(bottom, h, seg), i % 3 ? mesaMat : mesaMat2);
    mesa.position.set(Math.cos(a) * r, h / 2 - 10, Math.sin(a) * r);
    mesa.rotation.y = Math.random() * Math.PI;
    mesa.scale.z = 0.55 + Math.random() * 0.9;
    scene.add(mesa);
  }
  // low eroded ridges break up the mid-distance plain
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + Math.random() * 0.4;
    const r = 150 + Math.random() * 90;
    const h = 3.5 + Math.random() * 5.5;
    const bottom = 26 + Math.random() * 28;
    const ridge = new THREE.Mesh(makeMesa(bottom, h, 10), mesaMat2);
    ridge.position.set(Math.cos(a) * r, h / 2 - 2.5, Math.sin(a) * r);
    ridge.rotation.y = Math.random() * Math.PI;
    ridge.scale.set(1.25, 1, 0.55 + Math.random() * 0.6);
    scene.add(ridge);
  }
  // far haze ridges close off the horizon
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + Math.random() * 0.1;
    const r = 380 + Math.random() * 80;
    const bottom = 46 + Math.random() * 64;
    const h = 34 + Math.random() * 78;
    const far = new THREE.Mesh(makeMesa(bottom, h, 7), mesaMat2);
    far.position.set(Math.cos(a) * r, h / 2 - 17, Math.sin(a) * r);
    far.rotation.y = Math.random() * Math.PI;
    far.scale.z = 0.5 + Math.random() * 0.9;
    far.material = mesaMat2;
    scene.add(far);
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

  // instanced gravel gives the ground real parallax up close
  const pebbleCount = 900;
  const pebbleGeo = new THREE.DodecahedronGeometry(1, 0);
  const pebbleMat = new THREE.MeshStandardMaterial({ color: 0x6f5b3f, roughness: 1, metalness: 0.0, flatShading: true });
  const pebbles = new THREE.InstancedMesh(pebbleGeo, pebbleMat, pebbleCount);
  pebbles.receiveShadow = true;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < pebbleCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 5 + Math.random() * 165;
    const s = 0.018 + Math.random() * 0.085;
    dummy.position.set(Math.cos(a) * r, s * 0.35, Math.sin(a) * r);
    dummy.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    dummy.scale.set(s, s * (0.4 + Math.random() * 0.5), s * (0.7 + Math.random() * 0.7));
    dummy.updateMatrix();
    pebbles.setMatrixAt(i, dummy.matrix);
  }
  pebbles.instanceMatrix.needsUpdate = true;
  scene.add(pebbles);

  // drifting cloud shadows break up the flat desert lighting
  const cloudShadows = [];
  const csTex = cloudShadowTexture();
  for (let i = 0; i < 9; i++) {
    const size = 90 + Math.random() * 130;
    const mat = new THREE.MeshBasicMaterial({
      map: csTex, color: 0x2b2417, transparent: true, opacity: 0.07,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size * (0.55 + Math.random() * 0.5)), mat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = Math.random() * Math.PI;
    m.position.set((Math.random() - 0.5) * 380, 0.01 + i * 0.0004, (Math.random() - 0.5) * 380);
    m.renderOrder = 0;
    scene.add(m);
    cloudShadows.push({ m, vx: 0.7 + Math.random() * 1.2, vz: 0.15 + Math.random() * 0.45 });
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
    for (const cs of cloudShadows) {
      cs.m.position.x += cs.vx * dt;
      cs.m.position.z += cs.vz * dt;
      if (cs.m.position.x > 240) cs.m.position.x = -240;
      if (cs.m.position.z > 240) cs.m.position.z = -240;
    }
    dust.position.x = Math.sin(t * 0.02) * 8;
    dust.position.z = Math.cos(t * 0.015) * 5;
  }

  return { hittables, props, ground, update, sun, sky, camp, dust, followSun };
}
