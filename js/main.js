import * as THREE from '../vendor/three.module.js';
import { OBJECTS, ROUNDS, ROUND_TIME, EARTH_RADIUS } from './data.js';
import {
  bodyTexture, glowTexture, ringTexture, beamTexture, softSprite, dotTexture
} from './textures.js';

// ---------------------------------------------------------------- utilities
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const fmt = (n) => Math.round(n).toLocaleString('en-US');
const angleLerp = (a, b, t) => {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};

function earthScale(ratio) {
  const cm = ratio;
  if (cm < 100) return `${cm.toFixed(1)} cm`;
  if (cm < 100000) return `${(cm / 100).toFixed(2)} m`;
  return `${(cm / 100000).toLocaleString('en-US', { maximumFractionDigits: 1 })} km`;
}

// ---------------------------------------------------------------- renderer
const canvas = $('scene');
const renderer = new THREE.WebGLRenderer({
  canvas, antialias: true, alpha: true, powerPreference: 'high-performance'
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.3, 80000);

scene.add(new THREE.AmbientLight(0x8fa6c8, 0.55));
const hemi = new THREE.HemisphereLight(0x8fb7ff, 0x1a0f2e, 0.75);
scene.add(hemi);
const key = new THREE.DirectionalLight(0xfff4e2, 1.7);
key.position.set(1, 1.4, 0.7);
scene.add(key);
const rim = new THREE.DirectionalLight(0x7f9cff, 0.7);
rim.position.set(-1, -0.4, -0.8);
scene.add(rim);

// ---------------------------------------------------------------- backdrop
{
  const count = 4200;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const palette = [new THREE.Color(0xffffff), new THREE.Color(0xbcd8ff), new THREE.Color(0xffe0b0), new THREE.Color(0xc7b8ff)];
  for (let i = 0; i < count; i++) {
    const r = 12000 + Math.random() * 16000;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    pos[i * 3 + 1] = r * Math.cos(ph);
    pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
    const c = palette[Math.floor(Math.random() * palette.length)];
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({
    size: 2.4, map: dotTexture(), transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, vertexColors: true, sizeAttenuation: false,
    opacity: 0.9
  });
  scene.add(new THREE.Points(geo, mat));

  const nebulaColors = ['#4b2a8a', '#0b5f78', '#7a2f6b', '#1d3f8a', '#0d6b5e', '#2c3f8f'];
  for (let i = 0; i < 6; i++) {
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({
      map: softSprite(nebulaColors[i], 0.3), transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, opacity: 0.2
    }));
    const a = Math.random() * Math.PI * 2;
    const rad = 9000 + Math.random() * 7000;
    spr.position.set(Math.cos(a) * rad, (Math.random() - 0.5) * 8000, Math.sin(a) * rad);
    const s = 9000 + Math.random() * 9000;
    spr.scale.set(s, s * 0.7, 1);
    scene.add(spr);
  }
}

// ---------------------------------------------------------------- world build
const bodies = [];
const sorted = [...OBJECTS].sort((a, b) => a.radius - b.radius);
const labelLayer = $('labels');
const typeClass = (t) => {
  const s = t.toLowerCase();
  if (s.includes('black hole')) return 'blackhole';
  if (s.includes('hypothetical')) return 'hypothetical';
  if (s.includes('exoplanet')) return 'exoplanet';
  if (s.includes('star') || s.includes('giant') || s.includes('dwarf') && !s.includes('planet')) return 'star';
  return 'planet';
};

// Two layouts share the same ordered lane: the default logarithmic compression,
// and a "true scale" mode that is linear for worlds and exoplanets above a small
// visibility floor. Stars above 90 Earth radii are gently compressed so giants
// stay ordered but playable.
const TRUE_MIN_R = 0.3;
const TRUE_SOFT_R = 90;
const TRUE_STAR_GAIN = 20;
let scaleMode = 'log';

function visualRadius(data, mode) {
  if (mode === 'true') {
    const ratio = data.radius / EARTH_RADIUS;
    if (ratio <= TRUE_SOFT_R) return Math.max(ratio, TRUE_MIN_R);
    return TRUE_SOFT_R + Math.log10(ratio / TRUE_SOFT_R) * TRUE_STAR_GAIN;
  }
  return 0.62 * Math.pow(data.radius / 715, 0.22);
}

function layoutFor(mode) {
  let walk = new THREE.Vector3(0, 0, 0);
  let heading = 0;
  const spread = mode === 'true' ? 1.2 : 2.5;
  sorted.forEach((data, i) => {
    const r = visualRadius(data, mode);
    if (i > 0) {
      const prevR = visualRadius(sorted[i - 1], mode);
      const step = (prevR + r) * spread + 34;
      heading += 0.17 + 0.03 * Math.sin(i * 0.8);
      walk = walk.clone().add(new THREE.Vector3(Math.cos(heading) * step, 0, Math.sin(heading) * step));
    }
    walk.y = Math.sin(i * 0.55) * 9;
    if (!data.layouts) data.layouts = {};
    data.layouts[mode] = { pos: walk.clone(), r };
    data.index = i;
  });
}
layoutFor('log');
layoutFor('true');

const glowCache = new Map();
function getGlow(color) {
  if (!glowCache.has(color)) glowCache.set(color, glowTexture(color));
  return glowCache.get(color);
}

const ringTex = ringTexture();
const diskUniforms = [];

sorted.forEach((data, i) => {
  const layout = data.layouts[scaleMode];
  const baseR = layout.r;
  const detailR = Math.max(data.layouts.log.r, data.layouts.true.r);
  // Geometry is built at unit radius; the group scale carries the real render size.
  const r = 1;
  const group = new THREE.Group();
  group.position.copy(layout.pos);

  const isStar = data.style === 'star' || data.style === 'quasi';
  const isHole = data.style === 'blackhole';
  const glows = [];
  let mesh;

  if (isHole) {
    mesh = new THREE.Mesh(
      new THREE.SphereGeometry(r, detailR > 6 ? 56 : 40, detailR > 6 ? 40 : 28),
      new THREE.MeshBasicMaterial({ color: 0x000000 })
    );
    group.add(mesh);

    const uniforms = { uTime: { value: 0 } };
    diskUniforms.push(uniforms);
    const disk = new THREE.Mesh(
      new THREE.RingGeometry(r * 1.22, r * 2.45, 160, 1),
      new THREE.ShaderMaterial({
        uniforms,
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `
          uniform float uTime; varying vec2 vUv;
          void main(){
            vec2 p = vUv - 0.5;
            float r = length(p) * 2.0;
            float ang = atan(p.y, p.x);
            float inner = smoothstep(0.16, 0.34, r);
            float outer = 1.0 - smoothstep(0.68, 1.0, r);
            float streak = 0.55 + 0.45 * sin(ang * 34.0 + r * 28.0 - uTime * 1.4);
            float streak2 = 0.5 + 0.5 * sin(ang * 9.0 - r * 16.0 + uTime * 0.7);
            float heat = smoothstep(0.95, 0.3, r);
            vec3 col = mix(vec3(1.0, 0.30, 0.04), vec3(1.0, 0.86, 0.58), heat);
            float a = inner * outer * (0.4 + 0.6 * streak) * (0.55 + 0.45 * streak2);
            gl_FragColor = vec4(col, a);
          }`,
        transparent: true, depthWrite: false, side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending
      })
    );
    disk.rotation.x = -Math.PI / 2 + 0.42;
    disk.rotation.z = 0.3;
    group.add(disk);

    const photon = new THREE.Mesh(
      new THREE.TorusGeometry(r * 1.04, Math.max(0.06 / baseR, 0.018), 8, 128),
      new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    photon.rotation.x = -Math.PI / 2 + 0.42;
    photon.rotation.z = 0.3;
    group.add(photon);

    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: getGlow(data.color), transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, opacity: 0.5
    }));
    halo.scale.setScalar(Math.min(4.6, 300 / baseR));
    glows.push({ sprite: halo, factor: 4.6, max: 300 });
    group.add(halo);
  } else {
    const geo = new THREE.SphereGeometry(r, detailR > 6 ? 56 : 40, detailR > 6 ? 40 : 28);
    const map = bodyTexture(data);
    const mat = isStar
      ? new THREE.MeshBasicMaterial({ map })
      : new THREE.MeshStandardMaterial({ map, roughness: 0.94, metalness: 0.02 });
    mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.y = Math.random() * Math.PI * 2;
    group.add(mesh);

    if (data.ring === 'saturn') {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(r * 1.35, r * 2.3, 128, 1),
        new THREE.MeshBasicMaterial({
          map: ringTex, transparent: true, depthWrite: false,
          side: THREE.DoubleSide, opacity: 0.92
        })
      );
      ring.rotation.x = -Math.PI / 2 + 0.44;
      group.add(ring);
    }
    if (data.id === 'uranus') {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(r * 1.45, r * 1.95, 96, 1),
        new THREE.MeshBasicMaterial({
          map: ringTex, transparent: true, depthWrite: false,
          side: THREE.DoubleSide, opacity: 0.34
        })
      );
      ring.rotation.x = -Math.PI / 2 + 1.35;
      group.add(ring);
    }

    const glowStrength = isStar ? 0.5 : 0.2;
    const glowSize = isStar ? 5.4 : 2.5;
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: getGlow(data.color), transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, opacity: glowStrength
    }));
    glow.scale.setScalar(Math.min(glowSize, 300 / baseR));
    glows.push({ sprite: glow, factor: glowSize, max: 300 });
    group.add(glow);

    if (isStar) {
      const inner = new THREE.Sprite(new THREE.SpriteMaterial({
        map: getGlow('#ffffff'), transparent: true, depthWrite: false,
        blending: THREE.AdditiveBlending, opacity: 0.4
      }));
      inner.scale.setScalar(Math.min(2.8, 210 / baseR));
      glows.push({ sprite: inner, factor: 2.8, max: 210 });
      group.add(inner);
    }
  }

  group.scale.setScalar(baseR);
  group.userData.body = data;
  mesh.userData.body = data;
  scene.add(group);

  const el = document.createElement('div');
  el.className = `body-label ${typeClass(data.type)}`;
  el.innerHTML = `<b>${data.name}</b><span>${fmt(data.radius)} km radius</span>`;
  labelLayer.appendChild(el);

  bodies.push({
    data, group, mesh, r: baseR, index: i, pos: layout.pos, label: el, glows,
    spin: isStar ? 0.02 + Math.random() * 0.04 : 0.12 + Math.random() * 0.2,
    isStar, isHole
  });
});

// faint path connecting the scale lane
let laneLine = null;
function buildLane() {
  if (laneLine) {
    scene.remove(laneLine);
    laneLine.geometry.dispose();
    laneLine.material.dispose();
  }
  const pts = bodies.map(b => b.pos.clone());
  const curve = new THREE.CatmullRomCurve3(pts);
  const sampled = curve.getPoints(700);
  const geo = new THREE.BufferGeometry().setFromPoints(sampled);
  laneLine = new THREE.Line(geo, new THREE.LineBasicMaterial({
    color: 0x5fd8ff, transparent: true, opacity: 0.13,
    blending: THREE.AdditiveBlending, depthWrite: false
  }));
  scene.add(laneLine);
}
buildLane();

const byId = (id) => bodies.find(b => b.data.id === id);
const earthBody = byId('earth');

// ---------------------------------------------------------------- probe
function buildProbe() {
  const g = new THREE.Group();
  const hull = new THREE.MeshStandardMaterial({ color: 0xb9c9d8, metalness: 0.88, roughness: 0.28 });
  const cyan = new THREE.MeshBasicMaterial({ color: 0x4fdcff });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.38, 1.5, 18), hull);
  cone.rotation.x = Math.PI / 2;
  cone.position.z = 0.3;
  g.add(cone);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12), hull);
  belly.position.z = -0.28;
  g.add(belly);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.03, 8, 48), cyan);
  g.add(ring);
  const finMat = new THREE.MeshStandardMaterial({ color: 0x8a6dff, metalness: 0.6, roughness: 0.35 });
  for (const s of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.4, 0.66), finMat);
    fin.position.set(s * 0.5, 0, -0.22);
    fin.rotation.z = s * 0.3;
    g.add(fin);
  }
  const engine = new THREE.Sprite(new THREE.SpriteMaterial({
    map: getGlow('#7fe7ff'), transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, opacity: 0.95
  }));
  engine.scale.setScalar(1.25);
  engine.position.z = -0.85;
  g.add(engine);
  g.scale.setScalar(0.9);
  g.visible = false;
  scene.add(g);
  return { group: g, ring, engine };
}
const probeVisual = buildProbe();
const probe = {
  pos: new THREE.Vector3(),
  vel: new THREE.Vector3()
};

// ---------------------------------------------------------------- beacon
const beacon = new THREE.Group();
const beamMat = new THREE.MeshBasicMaterial({
  map: beamTexture('#7fe7ff'), transparent: true, depthWrite: false,
  blending: THREE.AdditiveBlending, side: THREE.DoubleSide, opacity: 0.7
});
const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 64, 10, 1, true), beamMat);
beamMat.opacity = 0.38;
const beaconRingMat = new THREE.MeshBasicMaterial({
  color: 0x8cecff, transparent: true, opacity: 0.7,
  blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
});
const beaconRing = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 6, 96), beaconRingMat);
beaconRing.rotation.x = Math.PI / 2;
const beaconDiamond = new THREE.Mesh(
  new THREE.OctahedronGeometry(1.15),
  new THREE.MeshBasicMaterial({ color: 0xbff6ff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending })
);
const beaconHalo = new THREE.Sprite(new THREE.SpriteMaterial({
  map: getGlow('#7fe7ff'), transparent: true, depthWrite: false,
  blending: THREE.AdditiveBlending, opacity: 0.55
}));
beacon.add(beam, beaconRing, beaconDiamond, beaconHalo);
beacon.visible = false;
scene.add(beacon);

function placeBeacon(body) {
  beacon.position.copy(body.pos);
  const beamH = clamp(body.r * 2.0 + 12, 18, 72);
  beam.scale.y = beamH / 64;
  beam.position.y = body.r * 1.35 + beamH / 2;
  const markerY = body.r * 1.35 + beamH + 3;
  beaconRing.position.y = 0;
  beaconRing.scale.setScalar(Math.max(1.2, body.r * 1.7));
  beaconDiamond.position.y = markerY;
  beaconDiamond.scale.setScalar(clamp(body.r * 0.18, 0.7, 2.6));
  beaconHalo.position.y = markerY;
  beaconHalo.scale.setScalar(clamp(body.r * 2.4, 4, 26));
}

// ---------------------------------------------------------------- bursts
const bursts = [];
const dotTex = dotTexture();
function burst(pos, color, scale = 1) {
  const count = 64;
  const geo = new THREE.BufferGeometry();
  const arr = new Float32Array(count * 3);
  const vel = [];
  for (let i = 0; i < count; i++) {
    arr[i * 3] = pos.x;
    arr[i * 3 + 1] = pos.y;
    arr[i * 3 + 2] = pos.z;
    const dir = new THREE.Vector3(
      Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1
    ).normalize().multiplyScalar((3 + Math.random() * 9) * scale);
    vel.push(dir);
  }
  geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  const mat = new THREE.PointsMaterial({
    color, size: clamp(0.16 * scale, 0.07, 0.7), map: dotTex, transparent: true, opacity: 1,
    depthWrite: false, blending: THREE.AdditiveBlending
  });
  const points = new THREE.Points(geo, mat);
  scene.add(points);
  bursts.push({ points, vel, life: 1.6, t: 0 });
}

// ---------------------------------------------------------------- state
const state = {
  mode: 'menu',
  score: 0,
  round: 1,
  lives: 3,
  timeLeft: ROUND_TIME,
  target: null,
  focus: null,
  used: new Set(),
  cardOpen: false,
  auto: false,
  streak: 0,
  bestStreak: 0,
  correct: 0,
  scans: 0,
  muted: false,
  lock: false,
  pausedFrom: null
};

const cam = {
  yaw: 0,
  pitch: -0.08,
  dist: 14,
  height: 4.6,
  shake: 0
};
const menuCam = { angle: 0 };

let lastTime = performance.now();
let time = 0;

// ---------------------------------------------------------------- HUD refs
const hud = $('hud');
const startScreen = $('startScreen');
const resultsScreen = $('resultsScreen');
const pauseScreen = $('pauseScreen');
const cardEl = $('card');
const scoreEl = $('score');
const roundEl = $('round');
const livesEl = $('lives');
const timerBar = $('timerBar');
const targetPanel = $('targetPanel');
const explorePanel = $('explorePanel');
const targetName = $('targetName');
const targetHint = $('targetHint');
const targetType = $('targetType');
const targetDist = $('targetDist');
const pointerEl = $('pointer');
const pointerArrow = pointerEl.querySelector('.pointer-arrow');
const pointerDist = $('pointerDist');
const reticle = $('reticle');
const reticleText = $('reticleText');
const toastEl = $('toast');
const autoBtn = $('autoBtn');
const scanBtn = $('scanBtn');
const soundBtn = $('soundBtn');
const exitExploreBtn = $('exitExplore');
const touchControls = $('touchControls');
const flashEl = $('flash');
const scaleBtn = $('scaleBtn');
const scaleModeLabel = $('scaleModeLabel');
const scaleStartBtn = $('scaleStartBtn');
const scaleStartLabel = $('scaleStartLabel');

// ---------------------------------------------------------------- audio
let actx = null;
function audioCtx() {
  if (!actx) {
    try {
      actx = new (window.AudioContext || window.webkitAudioContext)();
    } catch { return null; }
  }
  if (actx.state === 'suspended') actx.resume().catch(() => {});
  return actx;
}
function tone(freq, dur = 0.12, type = 'sine', gain = 0.05, slide = 0) {
  if (state.muted) return;
  const ctx = audioCtx();
  if (!ctx) return;
  const t0 = ctx.currentTime;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g);
  g.connect(ctx.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.03);
}
function sfxSuccess() {
  tone(520, 0.14, 'sine', 0.05);
  setTimeout(() => tone(780, 0.16, 'sine', 0.05), 90);
  setTimeout(() => tone(1040, 0.22, 'sine', 0.04), 190);
}
function sfxWrong() {
  tone(150, 0.22, 'sawtooth', 0.045, -60);
  setTimeout(() => tone(110, 0.26, 'sawtooth', 0.04, -40), 90);
}
function sfxScan() {
  tone(900, 0.16, 'sine', 0.035, 700);
}
function sfxWarp() {
  tone(220, 0.3, 'sine', 0.03, 380);
}

// ---------------------------------------------------------------- toast / flash
let toastTimer = null;
function toast(msg, kind = '', ms = 1900) {
  toastEl.textContent = msg;
  toastEl.className = `show ${kind}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.className = ''; }, ms);
}
function flash(kind = 'good') {
  flashEl.className = kind === 'bad' ? 'bad on' : 'on';
  setTimeout(() => { flashEl.className = kind === 'bad' ? 'bad' : ''; }, 140);
}

// ---------------------------------------------------------------- card
let cardMode = 'hunt';
let cardBody = null;

function openCard(body, mode, points = 0) {
  cardMode = mode;
  cardBody = body;
  state.cardOpen = true;
  const d = body.data;
  const ratio = d.radius / EARTH_RADIUS;

  $('cardEyebrow').textContent = mode === 'hunt' ? 'OBJECT SCANNED' : 'SCALE ARCHIVE FILE';
  $('cardName').textContent = d.name;
  $('cardType').textContent = d.type;
  $('cardBadge').classList.toggle('hidden', !d.hypothetical);
  $('cardRadius').innerHTML = `${fmt(d.radius)} <span>km</span>`;
  $('cardRatio').textContent = ratio < 0.01
    ? `${ratio.toFixed(4)}×`
    : ratio < 10 ? `${ratio.toFixed(2)}×` : `${fmt(ratio)}×`;
  $('cardCompare').innerHTML = `If Earth were <b>1 cm</b> wide, ${d.name} would be <b>${earthScale(ratio)}</b> across.`;
  $('cardFact').textContent = d.fact;
  $('compareFill').style.width = `${clamp(4 + (Math.log10(ratio + 1) / 8) * 96, 2, 100)}%`;

  const rank = mode === 'hunt'
    ? `+${fmt(points)} PTS · STREAK ×${state.streak}`
    : `${fmt(d.radius)} km radius`;
  $('cardRank').textContent = rank;
  $('cardNext').textContent = mode === 'hunt' ? 'NEXT TARGET →' : 'FLY CLOSER';
  if (mode === 'hunt') targetPanel.classList.add('hidden');
  cardEl.classList.remove('hidden');
  cardEl.scrollTop = 0;
}
function closeCard() {
  cardEl.classList.add('hidden');
  state.cardOpen = false;
  if (state.mode === 'hunt') targetPanel.classList.remove('hidden');
}

$('cardClose').addEventListener('click', () => {
  if (cardMode === 'explore') { closeCard(); return; }
  closeCard();
  advanceRound();
});
$('cardNext').addEventListener('click', () => {
  if (cardMode === 'explore') {
    closeCard();
    if (cardBody) {
      state.focus = cardBody;
      state.auto = true;
      updateAutoBtn();
      toast(`AUTOPILOT → ${cardBody.data.name}`, 'good');
      sfxWarp();
    }
    return;
  }
  closeCard();
  advanceRound();
});

// ---------------------------------------------------------------- game flow
function setLives() {
  livesEl.textContent = '◆'.repeat(state.lives) + '◇'.repeat(Math.max(0, 3 - state.lives));
  livesEl.classList.toggle('low', state.lives <= 1);
}
function updateAutoBtn() {
  autoBtn.classList.toggle('active', state.auto);
}

function updateHUD() {
  scoreEl.textContent = fmt(state.score);
  roundEl.innerHTML = `${state.round}<span>/${ROUNDS}</span>`;
  setLives();
  const frac = clamp(state.timeLeft / ROUND_TIME, 0, 1);
  timerBar.style.transform = `scaleX(${frac})`;
  timerBar.classList.toggle('low', state.timeLeft <= 10);
}

function resetProbe() {
  const e = earthBody;
  const next = bodies[Math.min(bodies.length - 1, e.index + 1)];
  const dir = next.pos.clone().sub(e.pos).normalize();
  probe.pos.copy(e.pos).addScaledVector(dir, -34).add(new THREE.Vector3(0, 8, 0));
  probe.vel.set(0, 0, 0);
  const to = e.pos.clone().sub(probe.pos).normalize();
  cam.yaw = Math.atan2(-to.x, -to.z);
  cam.pitch = clamp(Math.asin(to.y), -0.9, 0.9);
  cam.dist = 16.5;
  cam.height = 5.2;
  computeForward();
  const side = 3.4 * clamp(camera.aspect / 1.6, 0.4, 1);
  camera.position.copy(probe.pos)
    .addScaledVector(forward, -cam.dist)
    .addScaledVector(right, side)
    .addScaledVector(up, cam.height);
  camera.lookAt(probe.pos.clone().addScaledVector(forward, 26).addScaledVector(up, 1.2));
  probeVisual.group.position.copy(probe.pos);
  probeVisual.group.lookAt(probe.pos.clone().add(forward));
  probeVisual.group.visible = state.mode === 'hunt' || state.mode === 'explore';
}

function syncBodyScale(b) {
  b.group.scale.setScalar(b.r);
  for (const g of b.glows) g.sprite.scale.setScalar(Math.min(g.factor, g.max / b.r));
}

function updateScaleUI() {
  const on = scaleMode === 'true';
  if (scaleBtn) {
    scaleBtn.classList.toggle('active', on);
    scaleBtn.setAttribute('aria-pressed', String(on));
    scaleBtn.title = on ? 'True scale on — linear worlds, compressed giants' : 'True scale off — logarithmic compression';
  }
  if (scaleModeLabel) scaleModeLabel.textContent = on ? 'TRUE' : 'LOG';
  if (scaleStartBtn) {
    scaleStartBtn.classList.toggle('active', on);
    scaleStartBtn.setAttribute('aria-pressed', String(on));
  }
  if (scaleStartLabel) scaleStartLabel.textContent = on ? 'TRUE SCALE: ON' : 'TRUE SCALE: OFF';
  document.body.classList.toggle('true-scale', on);
}

function refocusAfterScale() {
  const focus = (state.mode === 'hunt' || state.mode === 'paused') ? state.target : state.focus;
  if (!focus) {
    if (state.mode !== 'results') resetProbe();
    return;
  }
  const dir = probe.pos.clone().sub(focus.pos);
  if (dir.lengthSq() < 0.0001) dir.set(1, 0.35, 1);
  dir.normalize();
  const dist = scanRange(focus) * 1.08;
  probe.pos.copy(focus.pos).addScaledVector(dir, dist);
  probe.vel.set(0, 0, 0);
  const to = focus.pos.clone().sub(probe.pos).normalize();
  cam.yaw = Math.atan2(-to.x, -to.z);
  cam.pitch = clamp(Math.asin(to.y), -0.9, 0.9);
  cam.dist = Math.max(14, focus.r * 0.7 + 10);
  cam.height = Math.max(4.6, focus.r * 0.22 + 3);
  computeForward();
  const side = 3.4 * clamp(camera.aspect / 1.6, 0.4, 1);
  camera.position.copy(probe.pos)
    .addScaledVector(forward, -cam.dist)
    .addScaledVector(right, side)
    .addScaledVector(up, cam.height);
  camera.lookAt(probe.pos.clone().addScaledVector(forward, 26).addScaledVector(up, 1.2));
  probeVisual.group.position.copy(probe.pos);
  probeVisual.group.lookAt(probe.pos.clone().add(forward));
}

function applyScaleMode(mode, silent = false) {
  if (mode !== 'true' && mode !== 'log') return;
  if (mode === scaleMode) return;
  scaleMode = mode;

  for (const b of bodies) {
    const layout = b.data.layouts[mode];
    b.pos = layout.pos;
    b.r = layout.r;
    b.group.position.copy(layout.pos);
    syncBodyScale(b);
  }
  buildLane();
  scene.updateMatrixWorld(true);
  updateScaleUI();

  if (state.mode === 'hunt' || state.mode === 'explore' || state.mode === 'paused') {
    refocusAfterScale();
    if (state.target) {
      placeBeacon(state.target);
      beacon.visible = (state.mode === 'hunt' || state.mode === 'paused') && !state.lock && !state.cardOpen;
    }
  } else if (state.mode === 'menu') {
    menuCam.angle = 0;
  }

  if (!silent) {
    toast(mode === 'true'
      ? 'TRUE SCALE · LINEAR WORLDS · GIANTS COMPRESSED'
      : 'LOG SCALE · PLAYABLE COMPRESSION', 'good', 2300);
    tone(mode === 'true' ? 520 : 420, 0.1, 'sine', 0.03);
  }
}

function toggleScaleMode() {
  applyScaleMode(scaleMode === 'log' ? 'true' : 'log');
}

function startHunt() {
  state.mode = 'hunt';
  state.score = 0;
  state.round = 1;
  state.lives = 3;
  state.timeLeft = ROUND_TIME;
  state.used = new Set();
  state.streak = 0;
  state.bestStreak = 0;
  state.correct = 0;
  state.scans = 0;
  state.cardOpen = false;
  state.auto = false;
  state.focus = null;
  state.lock = false;

  startScreen.classList.add('hidden');
  resultsScreen.classList.add('hidden');
  pauseScreen.classList.add('hidden');
  cardEl.classList.add('hidden');
  hud.classList.remove('hidden');
  hud.classList.remove('explore');
  targetPanel.classList.remove('hidden');
  explorePanel.classList.add('hidden');
  exitExploreBtn.classList.add('hidden');
  scanBtn.innerHTML = 'SCAN <kbd>E</kbd>';
  autoBtn.classList.remove('hidden');
  pointerEl.classList.remove('hidden');
  probeVisual.group.visible = true;

  resetProbe();
  updateHUD();
  updateAutoBtn();
  audioCtx();
  startRound(pickTarget(true));
}

function startExplore() {
  state.mode = 'explore';
  state.target = null;
  state.focus = null;
  state.cardOpen = false;
  state.auto = false;
  state.lock = false;
  state.used = new Set();

  startScreen.classList.add('hidden');
  resultsScreen.classList.add('hidden');
  pauseScreen.classList.add('hidden');
  cardEl.classList.add('hidden');
  hud.classList.remove('hidden');
  hud.classList.add('explore');
  targetPanel.classList.add('hidden');
  explorePanel.classList.remove('hidden');
  pointerEl.classList.add('hidden');
  exitExploreBtn.classList.remove('hidden');
  scanBtn.innerHTML = 'INSPECT <kbd>E</kbd>';
  autoBtn.classList.remove('hidden');
  probeVisual.group.visible = true;
  beacon.visible = false;

  resetProbe();
  updateAutoBtn();
  audioCtx();
  toast('CLICK ANY BODY TO OPEN ITS FILE', 'good', 2600);
}

function toMenu() {
  state.mode = 'menu';
  state.target = null;
  state.focus = null;
  state.cardOpen = false;
  state.auto = false;
  hud.classList.add('hidden');
  cardEl.classList.add('hidden');
  resultsScreen.classList.add('hidden');
  pauseScreen.classList.add('hidden');
  startScreen.classList.remove('hidden');
  pointerEl.classList.add('hidden');
  beacon.visible = false;
  probeVisual.group.visible = false;
  menuCam.angle = 0;
}

function pickTarget(first = false) {
  const pool = bodies.filter(b => !state.used.has(b.data.id));
  if (!pool.length) return bodies[Math.floor(Math.random() * bodies.length)];
  if (first) {
    const near = pool.filter(b => Math.abs(b.index - earthBody.index) <= 10 && b.data.id !== 'earth');
    if (near.length) return near[Math.floor(Math.random() * near.length)];
  }
  // spread picks across the size ladder so every run feels different
  const shuffled = [...pool];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled[0];
}

function startRound(body) {
  state.target = body;
  state.used.add(body.data.id);
  state.timeLeft = ROUND_TIME;
  state.cardOpen = false;
  state.lock = false;
  state.auto = false;
  updateAutoBtn();

  bodies.forEach(b => b.label.classList.remove('target'));
  body.label.classList.add('target');

  targetName.textContent = body.data.name;
  const firstLine = body.data.fact.split('. ')[0].replace(/\.$/, '');
  targetHint.textContent = `${firstLine}.`;
  targetType.textContent = body.data.type.toUpperCase();
  targetDist.textContent = '—';
  placeBeacon(body);
  beacon.visible = true;

  updateHUD();
  toast('SIGNAL LOCKED · FLY TO THE BEACON', 'good', 2200);
  tone(660, 0.1, 'sine', 0.03);
}

function advanceRound() {
  if (state.mode !== 'hunt') return;
  state.round++;
  if (state.round > ROUNDS) { endRun(); return; }
  state.timeLeft = ROUND_TIME;
  startRound(pickTarget(false));
}

function failRound() {
  if (state.mode !== 'hunt' || state.lock) return;
  const lost = state.target;
  state.lock = true;
  state.streak = 0;
  state.lives--;
  state.timeLeft = 0;
  updateHUD();
  flash('bad');
  cam.shake = 0.5;
  sfxWrong();
  toast(`SIGNAL LOST · IT WAS ${lost ? lost.data.name.toUpperCase() : 'UNKNOWN'}`, 'bad', 1800);
  beacon.visible = false;
  setTimeout(() => {
    if (state.mode !== 'hunt') return;
    if (state.lives <= 0) endRun();
    else advanceRound();
  }, 1500);
}

function scanRange(body) {
  return body.isHole ? body.r * 3.2 + 24 : Math.max(24, body.r * 4.0 + 20);
}
function stopDistance(body) {
  return body.isHole ? body.r * 2.6 + 18 : Math.max(17, body.r * 3.2 + 14);
}

function nearestInRange() {
  let best = null;
  let bestD = Infinity;
  for (const b of bodies) {
    const d = probe.pos.distanceTo(b.pos);
    if (d <= scanRange(b) && d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

function attemptScan(body) {
  if (state.cardOpen || state.lock) return;
  state.scans++;
  if (body === state.target) {
    const gain = 100 + Math.floor(state.timeLeft * 4) + state.streak * 25;
    state.score += gain;
    state.correct++;
    state.streak++;
    state.bestStreak = Math.max(state.bestStreak, state.streak);
    state.cardOpen = true;
    updateHUD();
    openCard(body, 'hunt', gain);
    beacon.visible = false;
    sfxSuccess();
    flash('good');
    burst(body.pos, body.isStar ? '#ffd9a0' : '#8cecff', body.isHole ? 3 : clamp(body.r * 0.3, 1, 3));
    toast(`SCAN CONFIRMED · +${fmt(gain)} PTS`, 'good', 1600);
  } else {
    state.score = Math.max(0, state.score - 25);
    state.timeLeft = Math.max(0, state.timeLeft - 4);
    state.streak = 0;
    updateHUD();
    sfxWrong();
    flash('bad');
    cam.shake = 0.35;
    toast(`WRONG OBJECT · THAT WAS ${body.data.name.toUpperCase()}`, 'bad', 2000);
    if (state.timeLeft <= 0) failRound();
  }
}

function scanAction() {
  if (state.cardOpen) {
    if (cardMode === 'explore') closeCard();
    else { closeCard(); advanceRound(); }
    return;
  }
  if (state.mode === 'menu' || state.mode === 'paused' || state.mode === 'results') return;
  if (state.mode === 'explore') {
    const near = nearestInRange();
    if (near) { openCard(near, 'explore'); state.focus = near; sfxScan(); }
    else toast('NO BODY IN SCAN RANGE', 'bad', 1500);
    return;
  }
  const near = nearestInRange();
  if (!near) { toast('NO BODY IN SCAN RANGE', 'bad', 1500); tone(140, 0.1, 'square', 0.02); return; }
  sfxScan();
  attemptScan(near);
}

function toggleAuto() {
  if (state.mode !== 'hunt' && state.mode !== 'explore') return;
  const target = state.mode === 'hunt' ? state.target : state.focus;
  if (!target) {
    toast('NO DESTINATION LOCKED', 'bad', 1500);
    return;
  }
  state.auto = !state.auto;
  updateAutoBtn();
  if (state.auto) {
    toast(`AUTOPILOT → ${target.data.name.toUpperCase()}`, 'good', 1700);
    sfxWarp();
  } else {
    toast('MANUAL CONTROL', '', 1200);
  }
}

function endRun() {
  state.mode = 'results';
  state.auto = false;
  state.cardOpen = false;
  closeCard();
  hud.classList.add('hidden');
  pointerEl.classList.add('hidden');
  beacon.visible = false;
  probeVisual.group.visible = false;

  let prevBest = 0;
  try { prevBest = Number(localStorage.getItem('cosmic-scale-best') || 0); } catch { /* storage unavailable */ }
  const best = Math.max(state.score, prevBest);
  try { localStorage.setItem('cosmic-scale-best', String(best)); } catch { /* storage unavailable */ }

  let rank = 'Space Cadet';
  if (state.score >= 2400) rank = 'Scale Master';
  else if (state.score >= 1500) rank = 'Cosmic Cartographer';
  else if (state.score >= 800) rank = 'Star Navigator';

  $('resultRank').textContent = rank;
  $('resultScore').textContent = fmt(state.score);
  $('resultCorrect').textContent = `${state.correct}/${ROUNDS}`;
  $('resultBest').textContent = fmt(best);
  $('resultStreak').textContent = String(state.bestStreak);
  $('resultLine').textContent = state.correct >= 8
    ? 'You crossed twelve orders of magnitude and barely broke a sweat.'
    : state.correct >= 5
      ? 'Solid navigation. The hypergiants still have a few secrets for you.'
      : 'The universe is large. Your probe is small. Try again with a steadier hand.';
  resultsScreen.classList.remove('hidden');
  if (state.correct > 0) sfxSuccess();
}

function pauseGame() {
  if (state.mode !== 'hunt') return;
  state.pausedFrom = state.mode;
  state.mode = 'paused';
  pauseScreen.classList.remove('hidden');
}
function resumeGame() {
  if (state.mode !== 'paused') return;
  state.mode = state.pausedFrom || 'hunt';
  pauseScreen.classList.add('hidden');
}

// ---------------------------------------------------------------- buttons
$('startBtn').addEventListener('click', startHunt);
$('exploreBtn').addEventListener('click', startExplore);
$('againBtn').addEventListener('click', startHunt);
$('resultsExplore').addEventListener('click', startExplore);
$('resumeBtn').addEventListener('click', resumeGame);
$('pauseQuit').addEventListener('click', () => { pauseScreen.classList.add('hidden'); toMenu(); });
$('pauseBtn').addEventListener('click', pauseGame);
scanBtn.addEventListener('click', scanAction);
autoBtn.addEventListener('click', toggleAuto);
exitExploreBtn.addEventListener('click', toMenu);
soundBtn.addEventListener('click', () => {
  state.muted = !state.muted;
  soundBtn.classList.toggle('off', state.muted);
  soundBtn.textContent = state.muted ? '♪̸' : '♪';
  if (!state.muted) tone(600, 0.08, 'sine', 0.03);
});
scaleBtn?.addEventListener('click', toggleScaleMode);
scaleStartBtn?.addEventListener('click', toggleScaleMode);

// ---------------------------------------------------------------- input
const keys = new Set();
let drag = null;

canvas.addEventListener('pointerdown', (e) => {
  if (state.mode === 'menu' || state.mode === 'results') return;
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0, t: performance.now() };
  canvas.setPointerCapture?.(e.pointerId);
  audioCtx();
});
canvas.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x;
  const dy = e.clientY - drag.y;
  drag.x = e.clientX;
  drag.y = e.clientY;
  drag.moved += Math.abs(dx) + Math.abs(dy);
  cam.yaw -= dx * 0.0034;
  cam.pitch = clamp(cam.pitch - dy * 0.0032, -1.15, 1.05);
});
function endDrag(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const wasTap = drag.moved < 7 && performance.now() - drag.t < 500;
  drag = null;
  if (wasTap) handleTap(e.clientX, e.clientY);
}
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', () => { drag = null; });

const raycaster = new THREE.Raycaster();
function handleTap(x, y) {
  if (state.mode === 'menu' || state.mode === 'results' || state.mode === 'paused') return;
  const ndc = new THREE.Vector2((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const meshes = bodies.map(b => b.mesh);
  const hits = raycaster.intersectObjects(meshes, false);
  if (!hits.length) return;
  const body = hits[0].object.userData.body;
  const found = bodies.find(b => b.data === body);
  if (!found) return;
  if (state.mode === 'explore') {
    openCard(found, 'explore');
    state.focus = found;
    sfxScan();
    return;
  }
  if (state.cardOpen || state.lock) return;
  const d = probe.pos.distanceTo(found.pos);
  if (d <= scanRange(found)) {
    sfxScan();
    attemptScan(found);
  } else {
    toast(`TOO FAR · ${found.data.name.toUpperCase()} IS ${Math.round(d)} UNITS AWAY`, 'bad', 1600);
    tone(160, 0.08, 'square', 0.02);
  }
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    e.preventDefault();
    if (state.mode === 'hunt' || state.mode === 'explore') toggleAuto();
    return;
  }
  if (e.code === 'KeyE' || e.code === 'Enter') {
    if (state.mode === 'hunt' || state.mode === 'explore') { e.preventDefault(); scanAction(); }
    return;
  }
  if (e.code === 'Escape') {
    if (state.mode === 'hunt') pauseGame();
    else if (state.mode === 'paused') resumeGame();
    else if (state.mode === 'explore') toMenu();
    return;
  }
  if (e.code === 'KeyT') {
    toggleScaleMode();
    return;
  }
  if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyR', 'KeyF'].includes(e.code)) {
    if (state.auto) { state.auto = false; updateAutoBtn(); }
    keys.add(e.code);
  }
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys.add('Shift');
});
window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys.delete('Shift');
});
window.addEventListener('blur', () => keys.clear());

// ---------------------------------------------------------------- joystick
const stick = $('stick');
const knob = $('knob');
let stickId = null;
const stickVec = { x: 0, y: 0 };
function setStick(e) {
  const rect = stick.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  let dx = e.clientX - cx;
  let dy = e.clientY - cy;
  const max = rect.width * 0.36;
  const len = Math.hypot(dx, dy);
  if (len > max) { dx = (dx / len) * max; dy = (dy / len) * max; }
  knob.style.transform = `translate(${dx}px, ${dy}px)`;
  stickVec.x = dx / max;
  stickVec.y = dy / max;
}
stick.addEventListener('pointerdown', (e) => {
  stickId = e.pointerId;
  stick.setPointerCapture?.(e.pointerId);
  setStick(e);
  audioCtx();
});
stick.addEventListener('pointermove', (e) => {
  if (e.pointerId !== stickId) return;
  setStick(e);
});
function resetStick() {
  stickId = null;
  stickVec.x = 0;
  stickVec.y = 0;
  knob.style.transform = 'translate(0px, 0px)';
}
stick.addEventListener('pointerup', resetStick);
stick.addEventListener('pointercancel', resetStick);

if (window.matchMedia('(pointer: coarse)').matches) {
  touchControls.classList.remove('hidden');
}

// ---------------------------------------------------------------- camera / movement
const forward = new THREE.Vector3();
const right = new THREE.Vector3();
const up = new THREE.Vector3(0, 1, 0);

function computeForward() {
  forward.set(
    -Math.sin(cam.yaw) * Math.cos(cam.pitch),
    Math.sin(cam.pitch),
    -Math.cos(cam.yaw) * Math.cos(cam.pitch)
  );
  right.set(Math.cos(cam.yaw), 0, -Math.sin(cam.yaw));
}

function updateCamera(dt) {
  computeForward();
  const side = 3.4 * clamp(camera.aspect / 1.6, 0.4, 1);
  const desired = probe.pos.clone()
    .addScaledVector(forward, -cam.dist)
    .addScaledVector(right, side)
    .addScaledVector(up, cam.height);
  const k = 1 - Math.exp(-8 * Math.min(dt, 0.1));
  camera.position.lerp(desired, k);
  const look = probe.pos.clone().addScaledVector(forward, 26).addScaledVector(up, 1.2);
  if (cam.shake > 0) {
    const s = cam.shake;
    camera.position.x += (Math.random() - 0.5) * s;
    camera.position.y += (Math.random() - 0.5) * s;
    camera.position.z += (Math.random() - 0.5) * s;
  }
  camera.lookAt(look);
}

function menuCamera(dt) {
  menuCam.angle += dt * 0.09;
  const e = earthBody;
  const rad = 7.2;
  const a = menuCam.angle;
  camera.position.set(
    e.pos.x + Math.cos(a) * rad,
    e.pos.y + 2.6 + Math.sin(menuCam.angle * 0.6) * 0.7,
    e.pos.z + Math.sin(a) * rad
  );
  const rightVec = new THREE.Vector3(Math.sin(a), 0, -Math.cos(a));
  const offset = 2.35 * clamp(camera.aspect / 1.6, 0.4, 1);
  const look = e.pos.clone().addScaledVector(rightVec, -offset);
  look.y += 0.15;
  camera.lookAt(look);
  cam.yaw = Math.atan2(-(look.x - camera.position.x), -(look.z - camera.position.z));
  cam.pitch = -0.05;
}

function updateMovement(dt) {
  const active = state.mode === 'hunt' || state.mode === 'explore';
  if (!active) return;
  const dest = state.mode === 'hunt' ? state.target : state.focus;
  computeForward();

  if (state.auto && dest) {
    const stop = stopDistance(dest);
    const to = dest.pos.clone().sub(probe.pos);
    const dist = to.length();
    if (dist > stop + 2.0) {
      to.normalize();
      const speed = clamp((dist - stop) * 2.2, 45, 1500);
      const desiredVel = to.clone().multiplyScalar(speed);
      const rate = dist < stop + 70 ? 8 : 3.4;
      probe.vel.lerp(desiredVel, 1 - Math.exp(-rate * dt));
      if (probe.vel.length() > speed * 1.15) probe.vel.setLength(speed * 1.15);
      const desiredYaw = Math.atan2(-to.x, -to.z);
      cam.yaw = angleLerp(cam.yaw, desiredYaw, 1 - Math.exp(-1.8 * dt));
      cam.pitch = lerp(cam.pitch, clamp(Math.asin(to.y) * 0.6, -0.35, 0.35), 1 - Math.exp(-1.4 * dt));
    } else {
      probe.vel.multiplyScalar(0.02);
      state.auto = false;
      updateAutoBtn();
      toast(`IN SCAN RANGE · ${dest.data.name.toUpperCase()}`, 'good', 1800);
      sfxScan();
    }
  } else {
    const wish = new THREE.Vector3();
    if (keys.has('KeyW')) wish.add(forward);
    if (keys.has('KeyS')) wish.sub(forward);
    if (keys.has('KeyD')) wish.add(right);
    if (keys.has('KeyA')) wish.sub(right);
    if (keys.has('KeyR')) wish.y += 1;
    if (keys.has('KeyF')) wish.y -= 1;
    wish.x += right.x * stickVec.x + forward.x * (-stickVec.y);
    wish.y += forward.y * (-stickVec.y);
    wish.z += right.z * stickVec.x + forward.z * (-stickVec.y);

    if (wish.lengthSq() > 0.0001) {
      wish.normalize();
      const speed = keys.has('Shift') ? 330 : 125;
      wish.multiplyScalar(speed);
      probe.vel.lerp(wish, 1 - Math.exp(-5.5 * dt));
    } else {
      probe.vel.multiplyScalar(Math.exp(-3.2 * dt));
    }
  }

  probe.pos.addScaledVector(probe.vel, dt);

  // keep the probe outside solid bodies
  for (const b of bodies) {
    const d = probe.pos.distanceTo(b.pos);
    const min = b.r * 1.16 + 1.4;
    if (d < min && d > 0.0001) {
      const push = b.pos.clone().sub(probe.pos).multiplyScalar((min - d) / d);
      probe.pos.add(push);
      probe.vel.multiplyScalar(0.6);
    }
  }

  // ship pose
  const speed = probe.vel.length();
  const dir = speed > 0.8 ? probe.vel.clone().normalize() : forward.clone();
  const shipPos = probe.pos.clone().addScaledVector(dir, -1.2);
  probeVisual.group.position.lerp(shipPos, 1 - Math.exp(-12 * dt));
  const lookTarget = probeVisual.group.position.clone().add(dir);
  probeVisual.group.lookAt(lookTarget);
  probeVisual.ring.rotation.z += dt * 2.2;
  probeVisual.ring.rotation.x = Math.sin(time * 1.6) * 0.15;
  const pulse = 1 + Math.sin(time * 9) * 0.1;
  probeVisual.engine.scale.setScalar(1.25 * pulse * clamp(0.7 + speed / 400, 0.7, 1.8));

  const targetFov = 55 + clamp(speed / 1400, 0, 1) * 9;
  if (Math.abs(camera.fov - targetFov) > 0.05) {
    camera.fov = lerp(camera.fov, targetFov, 1 - Math.exp(-3 * dt));
    camera.updateProjectionMatrix();
  }
}

// ---------------------------------------------------------------- per-frame UI
function updateTargetUI() {
  const dest = state.mode === 'hunt' ? state.target : null;
  if (!dest || state.cardOpen) { pointerEl.classList.add('hidden'); return; }
  pointerEl.classList.remove('hidden');

  const d = probe.pos.distanceTo(dest.pos);
  targetDist.textContent = `${Math.round(d)} u`;

  const wp = dest.pos.clone();
  wp.y += dest.r * 1.5 + 2;
  const camSpace = wp.clone().applyMatrix4(camera.matrixWorldInverse);
  const behind = camSpace.z > 0;
  const v = wp.project(camera);
  let x = (v.x * 0.5 + 0.5) * window.innerWidth;
  let y = (-v.y * 0.5 + 0.5) * window.innerHeight;
  let dx = x - window.innerWidth / 2;
  let dy = y - window.innerHeight / 2;
  if (behind) { dx = -dx; dy = -dy; }
  const margin = window.innerWidth < 640 ? 62 : 84;
  const halfW = window.innerWidth / 2 - margin;
  const halfH = window.innerHeight / 2 - margin;
  const off = behind || Math.abs(dx) > halfW || Math.abs(dy) > halfH;
  if (off) {
    const ang = Math.atan2(dy, dx);
    const sx = halfW / Math.max(0.0001, Math.abs(Math.cos(ang)));
    const sy = halfH / Math.max(0.0001, Math.abs(Math.sin(ang)));
    const s = Math.min(sx, sy);
    x = window.innerWidth / 2 + Math.cos(ang) * s;
    y = window.innerHeight / 2 + Math.sin(ang) * s;
    pointerEl.classList.add('edge');
    pointerArrow.style.transform = `rotate(${ang + Math.PI / 2}rad)`;
  } else {
    pointerEl.classList.remove('edge');
  }
  pointerEl.style.left = `${x}px`;
  pointerEl.style.top = `${y}px`;
  pointerDist.textContent = `${Math.round(d)} u`;

  const near = nearestInRange();
  const ready = near && near === dest && !state.cardOpen && !state.lock;
  reticle.classList.toggle('inrange', Boolean(ready));
  reticleText.textContent = ready
    ? 'TARGET · SCAN'
    : near ? `SCAN · ${near.data.name.toUpperCase()}` : 'SCAN';
}

function updateLabels() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const show = state.mode === 'hunt' || state.mode === 'explore';
  const accepted = [];
  const acceptedBodies = new Set();

  if (show) {
    const candidates = [];
    for (const b of bodies) {
      const d = camera.position.distanceTo(b.pos);
      if (d > 2400) continue;
      const wp = b.pos.clone();
      wp.y += b.r * 1.35 + 1.6;
      const cs = wp.clone().applyMatrix4(camera.matrixWorldInverse);
      if (cs.z > 0) continue;
      const v = wp.project(camera);
      if (v.x < -1.15 || v.x > 1.15 || v.y < -1.15 || v.y > 1.15) continue;
      candidates.push({
        b, d,
        x: (v.x * 0.5 + 0.5) * w,
        y: (-v.y * 0.5 + 0.5) * h,
        target: state.mode === 'hunt' && b === state.target
      });
    }
    candidates.sort((a, b) => (b.target ? 1 : 0) - (a.target ? 1 : 0) || a.d - b.d);

    for (const c of candidates) {
      if (c.d > 520 && !c.target) continue;
      const atEdge = c.x < 76 || c.x > w - 76 || c.y > h - 74 || c.y < 80;
      if (atEdge && !c.target) continue;
      const overlap = accepted.some(a => Math.abs(a.x - c.x) < 122 && Math.abs(a.y - c.y) < 30);
      if ((overlap && !c.target) || (accepted.length >= 10 && !c.target)) continue;

      accepted.push(c);
      acceptedBodies.add(c.b);
      const el = c.b.label;
      el.style.left = `${c.x}px`;
      el.style.top = `${c.y}px`;
      const op = c.target ? 1 : clamp(1.05 - c.d / 600, 0.12, 0.9);
      el.style.opacity = String(op);
      el.style.zIndex = String(Math.round(1000 - c.d));
    }
  }

  for (const b of bodies) {
    if (!acceptedBodies.has(b) && b.label.style.opacity !== '0') b.label.style.opacity = '0';
  }
}

function updateBeacon(dt) {
  if (!beacon.visible) return;
  beaconDiamond.rotation.y += dt * 1.5;
  beaconDiamond.position.y += Math.sin(time * 2.4) * 0.012;
  const p = 1 + Math.sin(time * 2.6) * 0.06;
  beaconRing.scale.setScalar(Math.max(1.2, (state.target ? state.target.r : 1) * 1.7) * p);
  beaconRing.rotation.z += dt * 0.35;
  beaconRingMat.opacity = 0.45 + Math.sin(time * 3) * 0.2;
  beaconHalo.material.opacity = 0.4 + Math.sin(time * 2.1) * 0.16;
}

function updateBursts(dt) {
  for (let i = bursts.length - 1; i >= 0; i--) {
    const b = bursts[i];
    b.t += dt;
    const pos = b.points.geometry.attributes.position;
    for (let j = 0; j < b.vel.length; j++) {
      pos.array[j * 3] += b.vel[j].x * dt;
      pos.array[j * 3 + 1] += b.vel[j].y * dt;
      pos.array[j * 3 + 2] += b.vel[j].z * dt;
      b.vel[j].multiplyScalar(0.985);
    }
    pos.needsUpdate = true;
    b.points.material.opacity = clamp(1 - b.t / b.life, 0, 1);
    if (b.t >= b.life) {
      scene.remove(b.points);
      b.points.geometry.dispose();
      b.points.material.dispose();
      bursts.splice(i, 1);
    }
  }
}

// ---------------------------------------------------------------- main loop
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - lastTime) / 1000, 0.06);
  lastTime = now;
  time += dt;

  if (state.mode === 'menu') {
    menuCamera(dt);
  } else {
    updateMovement(dt);
    updateCamera(dt);
  }

  if (state.mode === 'hunt') {
    if (!state.cardOpen && !state.lock) {
      state.timeLeft -= dt;
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        failRound();
      }
    }
    updateTargetUI();
    updateHUD();
  } else if (state.mode === 'explore') {
    reticle.classList.remove('inrange');
    const near = nearestInRange();
    reticleText.textContent = near ? `INSPECT · ${near.data.name.toUpperCase()}` : 'INSPECT';
    reticle.classList.toggle('inrange', Boolean(near));
  } else {
    pointerEl.classList.add('hidden');
    reticle.classList.remove('inrange');
  }

  if (state.mode === 'paused') {
    pointerEl.classList.add('hidden');
  }

  updateBeacon(dt);
  updateBursts(dt);
  updateLabels();

  for (const b of bodies) {
    b.mesh.rotation.y += dt * b.spin;
  }
  for (const u of diskUniforms) u.uTime.value = time;

  if (cam.shake > 0) cam.shake = Math.max(0, cam.shake - dt * 2.4);

  // gentle idle drift for the start screen camera
  if (state.mode === 'menu') {
    probeVisual.group.visible = false;
    beacon.visible = false;
  }

  renderer.render(scene, camera);
}

// ---------------------------------------------------------------- resize
function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', () => setTimeout(onResize, 250));

// ---------------------------------------------------------------- boot
updateHUD();
setLives();
updateScaleUI();
camera.position.set(0, 0, 10);
requestAnimationFrame(frame);

// expose a tiny hook for automated visual checks
window.__cosmic = {
  state, bodies, probe, camera, startHunt, startExplore,
  applyScaleMode, getScaleMode: () => scaleMode
};
