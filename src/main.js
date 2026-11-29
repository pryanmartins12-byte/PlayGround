import './style.css';
import * as THREE from 'three';
import { createWorld, CITY } from './world.js';
import {
  createCar, createCharacter, createCharacterSet, createMissionMarker,
  createTracer, createMuzzleFlash,
} from './entities.js';
import { AudioEngine } from './audio.js';
import { createEnvironment } from './environment.js';
import { makeGlowTexture } from './textures.js';
import { clamp, damp, dampAngle, angleDelta, rand, randInt, pick, formatMoney, lerp } from './utils.js';

const $ = (id) => document.getElementById(id);
const ui = {
  boot: $('boot'), bootBar: $('bootBar'), bootStatus: $('bootStatus'),
  hud: $('hud'), radar: $('radar'), locationName: $('locationName'),
  money: $('money'), clock: $('clock'), dayName: $('dayName'), periodIcon: $('periodIcon'),
  clockPill: $('clockPill'), weatherPill: $('weatherPill'), weatherIcon: $('weatherIcon'),
  weatherTemp: $('weatherTemp'), weatherLabel: $('weatherLabel'), weatherFlash: $('weatherFlash'),
  wanted: $('wanted'),
  healthBar: $('healthBar'), armorBar: $('armorBar'),
  missionPanel: $('missionPanel'), missionTitle: $('missionTitle'),
  missionDistance: $('missionDistance'), missionSub: $('missionSub'),
  prompt: $('interactPrompt'), promptText: $('interactText'),
  toast: $('toast'), weaponName: $('weaponName'), ammo: $('ammo'), ammoReserve: $('ammoReserve'),
  speedHud: $('speedHud'), speedValue: $('speedValue'), speedBar: $('speedBar'),
  reticle: $('reticle'), wasted: $('wasted'), wastedTitle: $('wastedTitle'), wastedSub: $('wastedSub'),
  banner: $('banner'), bannerKicker: $('bannerKicker'), bannerTitle: $('bannerTitle'), bannerSub: $('bannerSub'),
  mobile: $('mobileControls'), joystickZone: $('joystickZone'), joystickKnob: $('joystickKnob'),
  btnFire: $('btnFire'), btnVehicle: $('btnVehicle'), btnSprint: $('btnSprint'), btnJump: $('btnJump'),
  sound: $('soundToggle'), rotate: $('rotateWarning'),
};

await document.fonts.ready;

// ---------------------------------------------------------------------------
// Renderer / scene
// ---------------------------------------------------------------------------
const IS_MOBILE = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 760;
const PIXEL_CAP = IS_MOBILE ? 1.15 : 1.5;
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', alpha: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, PIXEL_CAP));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.16;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
$('game').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.12, 1600);
camera.position.set(-207.5, 5, 47);

const audio = new AudioEngine();
const glowTexture = makeGlowTexture();

const world = createWorld(scene, renderer, createCar);

const env = createEnvironment(scene, world, renderer, {
  audio,
  onWeatherChange: (weather) => {
    showToast(`WEATHER · ${weather.label}`, 'LOS SANTOS FORECAST', 2.2);
    updateWeatherIcon(weather.icon);
  },
});

if (IS_MOBILE) {
  world.sun.shadow.mapSize.set(1024, 1024);
  if (world.sun.shadow.map) {
    world.sun.shadow.map.dispose();
    world.sun.shadow.map = null;
  }
}

// ---------------------------------------------------------------------------
// Player
// ---------------------------------------------------------------------------
const character = createCharacter({
  jacket: 0x6a5544, pants: 0x2e3c49, skin: 1, hair: 0, cap: true, backpack: true,
});
character.position.set(CITY.spawn.x, 0.04, CITY.spawn.z);
scene.add(character);

const player = {
  group: character,
  pos: new THREE.Vector3(CITY.spawn.x, 0.04, CITY.spawn.z),
  vel: new THREE.Vector3(),
  yaw: CITY.spawn.yaw,
  vy: 0,
  grounded: true,
  walkPhase: 0,
};

const state = {
  mode: 'foot',
  car: null,
  health: 100,
  armor: 50,
  money: 12480,
  ammo: 24,
  reserve: 120,
  reloading: 0,
  wanted: 0,
  lastCrime: 0,
  wantedDecay: 0,
  time: 0,
  timeMinutes: 18 * 60 + 42,
  dead: false,
  deadTimer: 0,
  firing: false,
  fireCooldown: 0,
  mobileSprint: false,
  shake: 0,
  speedKmh: 0,
  lastDamage: 0,
  copSpawnTimer: 0,
  toastTimer: 0,
  bannerTimer: 0,
  location: '',
  locationTimer: 0,
  trafficHit: 0,
  trafficHurt: 0,
  missionStage: 0,
  lastLook: -10,
  pierDone: false,
};

const cam = {
  yaw: 0,
  pitch: 0.12,
  dist: 7.4,
  currentDist: 7.4,
  target: new THREE.Vector3(),
};

const keys = {};
const joystick = { active: false, id: null, x: 0, y: 0 };
let drag = null;

const traffic = [];
const cops = [];
const peds = [];
const effects = [];
const particles = [];

const missionMarker = createMissionMarker(0xf5c84b);
scene.add(missionMarker);
missionMarker.visible = false;

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------
function playerPosition() {
  return state.mode === 'drive' && state.car ? state.car.position : player.pos;
}

function playerHeading() {
  return state.mode === 'drive' && state.car ? state.car.userData.heading : player.yaw;
}

function forwardFromHeading(h) {
  return new THREE.Vector3(-Math.sin(h), 0, -Math.cos(h));
}

function rightFromHeading(h) {
  return new THREE.Vector3(Math.cos(h), 0, -Math.sin(h));
}

function circleResolve(pos, radius, obstacles = world.obstacles) {
  let hit = null;
  for (const o of obstacles) {
    const nx = clamp(pos.x, o.minX, o.maxX);
    const nz = clamp(pos.z, o.minZ, o.maxZ);
    let dx = pos.x - nx;
    let dz = pos.z - nz;
    const d2 = dx * dx + dz * dz;
    if (d2 < radius * radius) {
      hit = o;
      if (d2 > 0.0001) {
        const d = Math.sqrt(d2);
        const push = radius - d;
        pos.x += (dx / d) * push;
        pos.z += (dz / d) * push;
      } else {
        const dl = pos.x - o.minX;
        const dr = o.maxX - pos.x;
        const dt = o.minZ - pos.z;
        const db = o.maxZ - pos.z;
        const m = Math.min(dl, dr, dt, db);
        if (m === dl) pos.x = o.minX - radius;
        else if (m === dr) pos.x = o.maxX + radius;
        else if (m === dt) pos.z = o.minZ - radius;
        else pos.z = o.maxZ + radius;
      }
    }
  }
  return hit;
}

function pointInObstacle(x, z, pad = 0) {
  for (const o of world.obstacles) {
    if (x > o.minX - pad && x < o.maxX + pad && z > o.minZ - pad && z < o.maxZ + pad) return true;
  }
  return false;
}

function segmentBlocked(ax, az, bx, bz) {
  // 2D line vs expanded building AABBs
  for (const o of world.obstacles) {
    const pad = 0.4;
    const minX = o.minX - pad, maxX = o.maxX + pad, minZ = o.minZ - pad, maxZ = o.maxZ + pad;
    let t0 = 0, t1 = 1;
    const dx = bx - ax, dz = bz - az;
    let ok = true;
    for (const [p, q] of [[-dx, ax - minX], [dx, maxX - ax], [-dz, az - minZ], [dz, maxZ - az]]) {
      if (Math.abs(p) < 1e-6) {
        if (q < 0) { ok = false; break; }
      } else {
        const r = q / p;
        if (p < 0) t0 = Math.max(t0, r);
        else t1 = Math.min(t1, r);
        if (t0 > t1) { ok = false; break; }
      }
    }
    if (ok) return true;
  }
  return false;
}

function distanceXZ(a, b) {
  const dx = a.x - b.x;
  const dz = a.z - b.z;
  return Math.sqrt(dx * dx + dz * dz);
}

function nearestRoad(v) {
  let best = CITY.roads[0];
  let bd = Infinity;
  for (const r of CITY.roads) {
    const d = Math.abs(v - r);
    if (d < bd) { bd = d; best = r; }
  }
  return best;
}

const WEATHER_ICONS = {
  sun: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="4.1" fill="currentColor" stroke="none"/><path d="M12 2.6v2.1M12 19.3v2.1M2.6 12h2.1M19.3 12h2.1M5.4 5.4l1.5 1.5M17.1 17.1l1.5 1.5M18.6 5.4l-1.5 1.5M6.9 17.1l-1.5 1.5"/></svg>`,
  partly: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="8.5" cy="8.5" r="3.3" fill="currentColor" stroke="none"/><path d="M8.5 1.9v1.7M2 8.5h1.7M3.9 3.9l1.2 1.2M13.1 3.9l-1.2 1.2"/><path d="M7.4 19.2h9.1a3.4 3.4 0 0 0 .2-6.8 4.7 4.7 0 0 0-9-1.1 3.9 3.9 0 0 0-.3 7.9Z" fill="#0b0d0f" stroke="currentColor"/></svg>`,
  cloud: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M7.1 18.4h9.7a3.6 3.6 0 0 0 .2-7.2 5 5 0 0 0-9.5-1.2 4.1 4.1 0 0 0-.4 8.4Z" fill="currentColor" fill-opacity=".18"/></svg>`,
  rain: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M6.9 14.9h10a3.4 3.4 0 0 0 .2-6.8 4.8 4.8 0 0 0-9.1-1.1 3.9 3.9 0 0 0-.3 7.9Z" fill="currentColor" fill-opacity=".18"/><path class="accent" d="M8 17.5 7.2 20M12 17.5l-.8 2.5M16 17.5l-.8 2.5"/></svg>`,
  storm: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6.9 13.9h10a3.4 3.4 0 0 0 .2-6.8 4.8 4.8 0 0 0-9.1-1.1 3.9 3.9 0 0 0-.3 7.9Z" fill="currentColor" fill-opacity=".18"/><path class="bolt" d="m12.8 14.8-2.5 3.6h2.2l-1 3.1 3.4-4.4h-2.3l1.1-2.3Z" fill="currentColor" stroke="none"/></svg>`,
  fog: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M7.2 13.6h9.5a3.2 3.2 0 0 0 .2-6.4 4.6 4.6 0 0 0-8.8-1 3.8 3.8 0 0 0-.9 7.4Z" fill="currentColor" fill-opacity=".16"/><path class="accent" d="M4 16.6h16M6.5 19.2h11M9 21.4h6"/></svg>`,
  moon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M20.2 15.4A8.5 8.5 0 0 1 8.6 3.8a8.5 8.5 0 1 0 11.6 11.6Z" fill="currentColor" fill-opacity=".22"/><circle cx="17.2" cy="5.2" r=".9" fill="currentColor" stroke="none"/><circle cx="20.1" cy="9.1" r=".6" fill="currentColor" stroke="none"/></svg>`,
  partlyNight: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M13.6 3.2a4.6 4.6 0 0 0 6.4 6.4 4.8 4.8 0 1 1-6.4-6.4Z" fill="currentColor" fill-opacity=".22"/><path d="M7.4 19.2h9.1a3.4 3.4 0 0 0 .2-6.8 4.7 4.7 0 0 0-9-1.1 3.9 3.9 0 0 0-.3 7.9Z" fill="#0b0d0f" stroke="currentColor"/></svg>`,
};

function updateWeatherIcon(kind) {
  ui.weatherIcon.innerHTML = WEATHER_ICONS[kind] || WEATHER_ICONS.sun;
}

function showToast(title, sub = '', duration = 2.3) {
  ui.toast.innerHTML = `${title}${sub ? `<span class="sub">${sub}</span>` : ''}`;
  ui.toast.classList.add('show');
  state.toastTimer = duration;
}

function showBanner(kicker, title, sub, duration = 3.6) {
  ui.bannerKicker.textContent = kicker;
  ui.bannerTitle.textContent = title;
  ui.bannerSub.textContent = sub;
  ui.banner.classList.add('show');
  state.bannerTimer = duration;
}

// ---------------------------------------------------------------------------
// World population: traffic, pedestrians, police
// ---------------------------------------------------------------------------
const trafficColors = [0x3d5d6b, 0x8f3a33, 0xbcb7a8, 0x2e3c4b, 0x6e7554, 0x7a6a49, 0x8c8c88, 0x32383b, 0x9f5a36];
const trafficTypes = ['sedan', 'sedan', 'suv', 'taxi', 'sports'];

function addTrafficCar(override = null) {
  const axis = override?.axis || (Math.random() < 0.5 ? 'x' : 'z');
  const road = override?.road ?? pick(CITY.roads);
  const dir = override?.dir || (Math.random() < 0.5 ? 1 : -1);
  const laneOffset = axis === 'x' ? (dir > 0 ? 3.6 : -3.6) : (dir < 0 ? 3.6 : -3.6);
  const car = createCar({ type: override?.type || pick(trafficTypes), color: pick(trafficColors), lowDetail: true });
  let x, z, heading;
  if (axis === 'x') {
    x = override?.pos ?? rand(-225, 225);
    z = road + laneOffset;
    heading = dir > 0 ? -Math.PI / 2 : Math.PI / 2;
  } else {
    x = road + laneOffset;
    z = override?.pos ?? rand(-225, 225);
    heading = dir > 0 ? Math.PI : 0;
  }
  if (Math.hypot(x - CITY.spawn.x, z - CITY.spawn.z) < 24) x += 32;
  car.position.set(x, 0.04, z);
  car.rotation.y = heading;
  car.userData.heading = heading;
  car.userData.speed = rand(5, 11);
  car.userData.parked = false;
  scene.add(car);
  const t = { car, axis, dir, lane: axis === 'x' ? z : x, speed: rand(6, 11.5), baseSpeed: rand(6, 11.5), active: true, stunned: 0 };
  car.userData.trafficRef = t;
  traffic.push(t);
}

for (let i = 0; i < (IS_MOBILE ? 10 : 15); i++) addTrafficCar();
// A little coastal traffic near the opening shot.
addTrafficCar({ axis: 'z', road: -208, dir: 1, pos: -58 });
addTrafficCar({ axis: 'z', road: -208, dir: -1, pos: 112 });
addTrafficCar({ axis: 'x', road: 0, dir: 1, pos: -168 });
addTrafficCar({ axis: 'z', road: -156, dir: 1, pos: 20 });

const pedSet = createCharacterSet(IS_MOBILE ? 12 : 18);
const pedPalettes = {
  jackets: [0x33404a, 0x8e3c34, 0x3f5b44, 0x9a8352, 0x242b3c, 0xb2b0a4, 0x5d3c56, 0x2f6a77, 0xd06c3b],
  pants: [0x26313c, 0x3a3a3a, 0x5c4b3a, 0x1c2732, 0x6a665c, 0x2f3846],
};

function addPedestrian(i) {
  const blockX = pick(CITY.blocks);
  const blockZ = pick(CITY.blocks);
  const group = pedSet[i];
  group.userData.parts.gun.visible = Math.random() < 0.08;
  group.userData.isPed = true;
  const perimeter = 136;
  const p = {
    group,
    blockX,
    blockZ,
    u: rand(0, perimeter),
    dir: Math.random() > 0.5 ? 1 : -1,
    speed: rand(0.8, 1.35),
    phase: rand(0, Math.PI * 2),
    dead: false,
    deadTimer: 0,
    scared: 0,
    health: 1,
    radius: 0.34,
    phoneUser: Math.random() < 0.32,
  };
  group.position.y = 0.34;
  scene.add(group);
  peds.push(p);
  updatePedTransform(p, 0);
}

function perimeterPoint(cx, cz, u) {
  const half = 17;
  const sideLen = 34;
  u = ((u % 136) + 136) % 136;
  const side = Math.floor(u / sideLen);
  const t = (u % sideLen) / sideLen;
  if (side === 0) return { x: cx - half + t * 34, z: cz - half };
  if (side === 1) return { x: cx + half, z: cz - half + t * 34 };
  if (side === 2) return { x: cx + half - t * 34, z: cz + half };
  return { x: cx - half, z: cz + half };
}

function updatePedTransform(p, dt) {
  if (p.dead) return;
  const pos = perimeterPoint(p.blockX, p.blockZ, p.u);
  const ahead = perimeterPoint(p.blockX, p.blockZ, p.u + p.dir * 0.8);
  p.group.position.x = pos.x;
  p.group.position.z = pos.z;
  const yaw = Math.atan2(-(ahead.x - pos.x), -(ahead.z - pos.z));
  p.group.rotation.y = yaw + Math.PI;
  if (dt > 0) {
    p.phase += dt * (p.scared > 0 ? 8.5 : 4.6);
    const parts = p.group.userData.parts;
    const swing = Math.sin(p.phase) * 0.42;
    parts.leftLeg.rotation.x = swing;
    parts.rightLeg.rotation.x = -swing;
    parts.leftArm.rotation.x = -swing * 0.7;
    parts.rightArm.rotation.x = swing * 0.7;
    parts.torso.position.y = 1.18 + Math.abs(Math.sin(p.phase)) * 0.018;
  }
}

for (let i = 0; i < pedSet.length; i++) addPedestrian(i);

// Put a few locals on the boulevard so the first shot feels alive.
if (peds[0]) { peds[0].blockX = -182; peds[0].blockZ = 26; peds[0].u = 125; peds[0].dir = 1; updatePedTransform(peds[0], 0); }
if (peds[1]) { peds[1].blockX = -182; peds[1].blockZ = -26; peds[1].u = 11; peds[1].dir = -1; updatePedTransform(peds[1], 0); }
if (peds[2]) { peds[2].blockX = -130; peds[2].blockZ = 26; peds[2].u = 49; peds[2].dir = 1; updatePedTransform(peds[2], 0); }

// ---------------------------------------------------------------------------
// Police
// ---------------------------------------------------------------------------
function spawnCop(initial = false) {
  if (cops.length >= 7) return;
  let x, z;
  let tries = 0;
  do {
    const axis = Math.random() < 0.5 ? 'x' : 'z';
    if (axis === 'x') {
      z = pick(CITY.roads);
      x = clamp(playerPosition().x + rand(-100, 100), -220, 220);
    } else {
      x = pick(CITY.roads);
      z = clamp(playerPosition().z + rand(-100, 100), -220, 220);
    }
    tries++;
  } while (distanceXZ({ x, z }, playerPosition()) < 36 && tries < 12);
  const car = createCar({ type: 'police', color: 0x151a1f, police: true });
  car.position.set(x, 0.04, z);
  const heading = Math.atan2(-(playerPosition().x - x), -(playerPosition().z - z));
  car.userData.heading = heading;
  car.rotation.y = heading;
  car.userData.speed = 4;
  car.userData.parked = false;
  car.userData.police = true;
  car.userData.health = 3;
  scene.add(car);
  cops.push({ car, shootTimer: rand(0.8, 2.0), active: true });
  if (!initial) audio.impact(0.4);
}

function clearCops() {
  for (const cop of cops) {
    scene.remove(cop.car);
    disposeCar(cop.car);
  }
  cops.length = 0;
}

function disposeCar(car) {
  car.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
  });
}

function addWanted(n, reason = '') {
  const before = state.wanted;
  state.wanted = clamp(state.wanted + n, 0, 5);
  state.lastCrime = state.time;
  state.wantedDecay = 0;
  if (state.wanted > before && reason) showToast(reason, `${state.wanted} STAR${state.wanted > 1 ? 'S' : ''} WANTED`, 1.6);
  while (cops.length < Math.min(6, state.wanted + 1)) spawnCop();
}

// ---------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------
function resumeAudio() {
  audio.resume();
}

window.addEventListener('keydown', (e) => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  resumeAudio();
  if (keys[e.code]) return;
  keys[e.code] = true;
  if (e.code === 'KeyE') toggleVehicle();
  if (e.code === 'KeyF') state.firing = true;
  if (e.code === 'KeyR') reload();
  if (e.code === 'KeyT') {
    env.skipTime(2);
    showToast('TIME ADVANCED', env.getInfo().clock, 1.4);
  }
  if (e.code === 'KeyY') env.cycleWeather();
  if (e.code === 'Space' && state.mode === 'foot' && !state.dead) jump();
  if (e.code === 'KeyM') {
    audio.setMuted(!audio.muted);
    ui.sound.classList.toggle('muted', audio.muted);
  }
});

window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
  if (e.code === 'KeyF') state.firing = false;
});

window.addEventListener('blur', () => {
  for (const k in keys) keys[k] = false;
  state.firing = false;
  joystick.active = false;
  joystick.x = 0;
  joystick.y = 0;
});

renderer.domElement.addEventListener('pointerdown', (e) => {
  resumeAudio();
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: 0, type: e.pointerType };
  renderer.domElement.setPointerCapture(e.pointerId);
});

renderer.domElement.addEventListener('pointermove', (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  const dx = e.clientX - drag.x;
  const dy = e.clientY - drag.y;
  drag.x = e.clientX;
  drag.y = e.clientY;
  drag.moved += Math.abs(dx) + Math.abs(dy);
  cam.yaw -= dx * 0.0048;
  cam.pitch = clamp(cam.pitch + dy * 0.003, -0.05, 0.58);
  state.lastLook = state.time;
});

function endDrag(e) {
  if (!drag || drag.id !== e.pointerId) return;
  if (drag.type === 'mouse' && drag.moved < 5 && !state.dead && state.mode === 'foot') {
    fireWeapon();
  }
  drag = null;
}

renderer.domElement.addEventListener('pointerup', endDrag);
renderer.domElement.addEventListener('pointercancel', () => { drag = null; });
renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

// Mobile joystick
function joystickUpdate(e) {
  const rect = ui.joystickZone.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  let dx = (e.clientX - cx) / (rect.width * 0.38);
  let dy = (e.clientY - cy) / (rect.height * 0.38);
  const len = Math.hypot(dx, dy);
  if (len > 1) { dx /= len; dy /= len; }
  joystick.x = dx;
  joystick.y = -dy;
  ui.joystickKnob.style.transform = `translate(calc(-50% + ${dx * 33}px), calc(-50% + ${dy * 33}px))`;
}

ui.joystickZone.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  resumeAudio();
  joystick.active = true;
  joystick.id = e.pointerId;
  ui.joystickZone.setPointerCapture(e.pointerId);
  joystickUpdate(e);
});
ui.joystickZone.addEventListener('pointermove', (e) => {
  if (!joystick.active || joystick.id !== e.pointerId) return;
  e.preventDefault();
  joystickUpdate(e);
});
function endJoystick(e) {
  if (joystick.id !== e.pointerId) return;
  joystick.active = false;
  joystick.id = null;
  joystick.x = 0;
  joystick.y = 0;
  ui.joystickKnob.style.transform = 'translate(-50%, -50%)';
}
ui.joystickZone.addEventListener('pointerup', endJoystick);
ui.joystickZone.addEventListener('pointercancel', endJoystick);

ui.btnFire.addEventListener('pointerdown', (e) => { e.preventDefault(); resumeAudio(); state.firing = true; });
ui.btnFire.addEventListener('pointerup', () => { state.firing = false; });
ui.btnFire.addEventListener('pointercancel', () => { state.firing = false; });
ui.btnVehicle.addEventListener('click', (e) => { e.preventDefault(); toggleVehicle(); });
ui.btnSprint.addEventListener('pointerdown', (e) => { e.preventDefault(); state.mobileSprint = true; });
ui.btnSprint.addEventListener('pointerup', () => { state.mobileSprint = false; });
ui.btnSprint.addEventListener('pointercancel', () => { state.mobileSprint = false; });
ui.btnJump.addEventListener('click', (e) => { e.preventDefault(); if (state.mode === 'foot') jump(); });

ui.sound.addEventListener('click', () => {
  resumeAudio();
  audio.setMuted(!audio.muted);
  ui.sound.classList.toggle('muted', audio.muted);
});

ui.clockPill.addEventListener('click', (e) => {
  e.preventDefault();
  resumeAudio();
  audio.click();
  env.skipTime(2);
  showToast('TIME ADVANCED', env.getInfo().clock, 1.4);
});

ui.weatherPill.addEventListener('click', (e) => {
  e.preventDefault();
  resumeAudio();
  audio.click();
  env.cycleWeather();
});

// ---------------------------------------------------------------------------
// Vehicle handling
// ---------------------------------------------------------------------------
function allVehicles() {
  const list = [...world.parkedCars, world.missionCar];
  for (const t of traffic) if (t.active) list.push(t.car);
  for (const c of cops) list.push(c.car);
  return list;
}

function nearestVehicle() {
  let best = null;
  let bd = 4.2;
  const pp = playerPosition();
  for (const car of allVehicles()) {
    if (car === state.car) continue;
    if (car.userData.police) continue;
    const d = distanceXZ(pp, car.position);
    if (d < bd) { bd = d; best = car; }
  }
  return best;
}

function toggleVehicle() {
  if (state.dead) return;
  resumeAudio();
  if (state.mode === 'drive') {
    if (Math.abs(state.car.userData.speed) > 4.2) {
      showToast('TOO FAST', 'SLOW DOWN TO EXIT', 1.2);
      return;
    }
    exitVehicle();
  } else {
    const car = nearestVehicle();
    if (car) enterVehicle(car);
  }
}

function enterVehicle(car) {
  if (car.userData.police) return;
  if (car.userData.trafficRef) {
    car.userData.trafficRef.active = false;
    if (!world.parkedCars.includes(car)) world.parkedCars.push(car);
  }
  state.mode = 'drive';
  state.car = car;
  car.userData.occupied = true;
  car.userData.parked = false;
  car.userData.speed = car.userData.speed || 0;
  player.group.visible = false;
  cam.yaw = car.userData.heading;
  state.lastLook = state.time;
  ui.reticle.classList.add('vehicle');
  ui.btnVehicle.querySelector('span').textContent = 'EXIT';
  ui.promptText.textContent = 'EXIT VEHICLE';
  audio.click();
  showToast(car.userData.mission ? 'COMET' : 'VEHICLE ACQUIRED', 'ENGINE ON', 1.1);
  if (car === world.missionCar && state.missionStage === 0) {
    startMissionDrive();
  }
}

function exitVehicle() {
  const car = state.car;
  if (!car) return;
  const right = rightFromHeading(car.userData.heading);
  const pos = car.position.clone().addScaledVector(right, 2.15);
  pos.y = 0.04;
  circleResolve(pos, 0.5);
  player.pos.copy(pos);
  player.vel.set(0, 0, 0);
  player.yaw = car.userData.heading;
  player.group.position.copy(player.pos);
  player.group.visible = true;
  car.userData.speed = 0;
  state.mode = 'foot';
  state.car = null;
  cam.yaw = player.yaw;
  ui.reticle.classList.remove('vehicle');
  ui.btnVehicle.querySelector('span').textContent = 'CAR';
  audio.click();
}

// ---------------------------------------------------------------------------
// Mission
// ---------------------------------------------------------------------------
const mission = {
  stage: 0,
  target: new THREE.Vector3(CITY.missionCar.x, 0, CITY.missionCar.z),
  name: 'HOT IMPORT',
};

function setMissionStage(stage) {
  state.missionStage = stage;
  mission.stage = stage;
  if (stage === 0) {
    mission.target.set(world.missionCar.position.x, 0.04, world.missionCar.position.z);
    missionMarker.visible = true;
    ui.missionTitle.textContent = 'STEAL THE COMET';
    ui.missionSub.textContent = 'The orange sports car is parked up the coast.';
  } else if (stage === 1) {
    mission.target.set(CITY.garage.x, 0.04, CITY.garage.z);
    missionMarker.visible = true;
    ui.missionTitle.textContent = 'DELIVER TO THE GARAGE';
    ui.missionSub.textContent = 'Lose the heat and drop the Comet downtown.';
  } else if (stage === 2) {
    mission.target.set(-264, 0.04, -100);
    missionMarker.visible = true;
    ui.missionTitle.textContent = 'VISIT THE PIER';
    ui.missionSub.textContent = 'Take a drive down the coast. The pier is waiting.';
  } else {
    missionMarker.visible = false;
    ui.missionPanel.classList.add('hidden');
  }
  ui.missionPanel.classList.toggle('hidden', stage === 3);
}

function startMissionDrive() {
  setMissionStage(1);
  addWanted(2, 'GRAND THEFT AUTO');
  audio.chime(false);
  showToast('VEHICLE STOLEN', 'LOSE THE COPS', 2.0);
}

function completeMission() {
  state.money += 5000;
  setMissionStage(2);
  clearWanted();
  audio.chime(true);
  showBanner('MISSION PASSED', 'HOT IMPORT', '+ $5,000', 4.2);
  state.shake = 0.15;
}

function completePierJob() {
  state.pierDone = true;
  state.money += 1500;
  setMissionStage(3);
  audio.chime(true);
  showBanner('SIDE JOB COMPLETE', 'PIER PRESSURE', '+ $1,500', 3.6);
}

function clearWanted() {
  state.wanted = 0;
  state.lastCrime = 0;
  clearCops();
  audio.setSiren(false);
}

function resetMissionAfterDeath() {
  if (state.missionStage === 1) {
    // Put the mission car back at its starting bay.
    world.missionCar.position.set(CITY.missionCar.x, 0.04, CITY.missionCar.z);
    world.missionCar.userData.heading = CITY.missionCar.yaw;
    world.missionCar.rotation.y = CITY.missionCar.yaw;
    world.missionCar.userData.speed = 0;
    setMissionStage(0);
  }
}

// ---------------------------------------------------------------------------
// Combat
// ---------------------------------------------------------------------------
function reload() {
  if (state.reloading > 0 || state.ammo >= 24 || state.reserve <= 0) return;
  state.reloading = 1.05;
  audio.click();
}

function fireWeapon() {
  if (state.dead || state.mode !== 'foot' || state.reloading > 0) return;
  if (state.fireCooldown > 0) return;
  if (state.ammo <= 0) {
    if (state.reserve > 0) reload();
    else showToast('OUT OF AMMO', 'FIND A WEAPON', 1.2);
    return;
  }
  state.ammo--;
  state.fireCooldown = 0.18;
  audio.gunshot();
  state.shake = Math.max(state.shake, 0.07);
  state.lastCrime = state.time;

  const origin = player.pos.clone();
  origin.y += 1.45;
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  dir.y = clamp(dir.y, -0.12, 0.22);
  dir.normalize();
  const ray = new THREE.Raycaster(origin, dir, 0.2, 120);
  ray.camera = camera;
  const hits = ray.intersectObjects(scene.children, true);
  let hit = null;
  for (const h of hits) {
    if (h.object === character || character.getObjectById(h.object.id)) continue;
    if (h.object.isSprite) continue;
    hit = h;
    break;
  }

  const muzzle = new THREE.Vector3();
  character.userData.parts.gun.getWorldPosition(muzzle);
  const flash = createMuzzleFlash();
  flash.position.copy(muzzle);
  flash.scale.setScalar(rand(0.35, 0.55));
  scene.add(flash);
  effects.push({ obj: flash, life: 0.055, maxLife: 0.055, sprite: true });

  const end = hit ? hit.point.clone() : origin.clone().addScaledVector(dir, 70);
  const tracer = createTracer(muzzle, end, 0xffe6a2);
  scene.add(tracer);
  effects.push({ obj: tracer, life: 0.09, maxLife: 0.09, line: true });

  if (hit) {
    spawnSparks(hit.point, 0xffc56b, 5);
    let root = hit.object;
    while (root.parent && !root.userData.isPed && !root.userData.isCar) root = root.parent;
    if (root.userData.isPed) {
      const ped = peds.find((p) => p.group === root);
      if (ped && !ped.dead) {
        killPed(ped, hit.point);
        addWanted(1, 'ASSAULT');
      }
    } else if (root.userData.isCar) {
      if (root.userData.police) {
        const cop = cops.find((c) => c.car === root);
        if (cop) {
          root.userData.health = (root.userData.health || 3) - 1;
          if (root.userData.health <= 0) {
            explodeCar(cop.car);
            scene.remove(cop.car);
            cop.active = false;
            const idx = cops.indexOf(cop);
            if (idx >= 0) cops.splice(idx, 1);
            state.money += 250;
            addWanted(1, 'COP KILLED');
          }
        }
      } else if (root !== world.missionCar) {
        root.userData.speed = Math.max(0, (root.userData.speed || 0) * 0.7);
      }
    } else {
      spawnSparks(hit.point, 0xd7d2c3, 3);
    }
  }

  if (state.ammo === 0 && state.reserve > 0) reload();
}

function killPed(ped, point) {
  ped.dead = true;
  ped.deadTimer = 16;
  ped.group.userData.parts.gun.visible = false;
  spawnBlood(point || ped.group.position.clone().setY(1.1));
  for (const p of peds) {
    if (!p.dead && distanceXZ(p.group.position, ped.group.position) < 20) p.scared = 7;
  }
  audio.impact(0.55);
}

function spawnBlood(pos) {
  for (let i = 0; i < 8; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture, color: 0x9e1818, transparent: true, opacity: 0.9, depthWrite: false }));
    s.position.copy(pos);
    s.scale.setScalar(rand(0.08, 0.24));
    s.userData.vel = new THREE.Vector3(rand(-1.8, 1.8), rand(0.5, 2.4), rand(-1.8, 1.8));
    s.userData.life = rand(0.5, 0.9);
    s.userData.maxLife = s.userData.life;
    s.userData.gravity = 7;
    scene.add(s);
    particles.push(s);
  }
}

function spawnSparks(pos, color = 0xffc56b, count = 8) {
  for (let i = 0; i < count; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture, color, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.position.copy(pos);
    s.scale.setScalar(rand(0.08, 0.22));
    s.userData.vel = new THREE.Vector3(rand(-3, 3), rand(1, 4), rand(-3, 3));
    s.userData.life = rand(0.18, 0.42);
    s.userData.maxLife = s.userData.life;
    s.userData.gravity = 8;
    scene.add(s);
    particles.push(s);
  }
}

function explodeCar(car) {
  const p = car.position.clone();
  p.y = 1.1;
  for (let i = 0; i < 26; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture, color: i % 3 ? 0xff7a1a : 0xffd06a, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.position.copy(p);
    s.scale.setScalar(rand(0.3, 1.2));
    s.userData.vel = new THREE.Vector3(rand(-7, 7), rand(2, 10), rand(-7, 7));
    s.userData.life = rand(0.4, 1.1);
    s.userData.maxLife = s.userData.life;
    s.userData.gravity = 5;
    scene.add(s);
    particles.push(s);
  }
  audio.impact(1.5);
  state.shake = 0.6;
}

function jump() {
  if (!player.grounded || state.dead) return;
  player.vy = 5.2;
  player.grounded = false;
}

// ---------------------------------------------------------------------------
// Damage / death
// ---------------------------------------------------------------------------
function damagePlayer(amount, source = '') {
  if (state.dead) return;
  state.lastDamage = state.time;
  let dmg = amount;
  if (state.armor > 0) {
    const absorbed = Math.min(state.armor, dmg * 0.62);
    state.armor -= absorbed;
    dmg -= absorbed;
  }
  state.health -= dmg;
  state.shake = Math.max(state.shake, 0.2);
  spawnSparks(player.pos.clone().setY(1.1), 0xff4b3a, 4);
  if (state.health <= 0) die(source);
}

function die(source = 'WASTED') {
  if (state.dead) return;
  state.dead = true;
  state.deadTimer = 4.0;
  state.health = 0;
  state.firing = false;
  state.shake = 0.8;
  if (state.mode === 'drive') {
    state.car.userData.speed = 0;
  }
  clearWanted();
  ui.wastedTitle.textContent = source === 'BUSTED' ? 'BUSTED' : 'WASTED';
  ui.wastedSub.textContent = source === 'BUSTED' ? 'LSPD HOLDING CELL' : 'LOS SANTOS MEDICAL CENTER';
  ui.wasted.classList.add('show');
  ui.missionPanel.classList.add('hidden');
  audio.chime(false);
}

function respawn() {
  state.dead = false;
  state.health = 100;
  state.armor = 50;
  state.money = Math.max(0, state.money - 500);
  state.ammo = 24;
  state.reserve = 120;
  state.reloading = 0;
  state.wanted = 0;
  clearCops();
  if (state.mode === 'drive') {
    state.car.userData.speed = 0;
    state.mode = 'foot';
    state.car = null;
    player.group.visible = true;
    ui.reticle.classList.remove('vehicle');
    ui.btnVehicle.querySelector('span').textContent = 'CAR';
  }
  player.pos.set(-52, 0.04, 74);
  player.vel.set(0, 0, 0);
  player.vy = 0;
  player.grounded = true;
  player.group.position.copy(player.pos);
  player.yaw = 0;
  cam.yaw = 0;
  cam.pitch = 0.12;
  resetMissionAfterDeath();
  ui.wasted.classList.remove('show');
  ui.missionPanel.classList.toggle('hidden', state.missionStage === 3);
  setMissionStage(state.missionStage === 2 ? 2 : state.missionStage === 1 ? 0 : state.missionStage);
  showToast('ST. MARY MEDICAL', 'PATCHED UP · -$500', 2.4);
}

// ---------------------------------------------------------------------------
// Update loops
// ---------------------------------------------------------------------------
function updatePlayer(dt) {
  const forward = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0) + joystick.y;
  const right = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + joystick.x;
  const f = clamp(forward, -1, 1);
  const r = clamp(right, -1, 1);
  const mag = Math.hypot(f, r);
  const sprint = keys.ShiftLeft || keys.ShiftRight || state.mobileSprint;
  const speedTarget = mag > 0.05 ? (sprint ? 7.2 : 4.5) : 0;
  const camF = new THREE.Vector3(-Math.sin(cam.yaw), 0, -Math.cos(cam.yaw));
  const camR = new THREE.Vector3(Math.cos(cam.yaw), 0, -Math.sin(cam.yaw));
  const dir = new THREE.Vector3().addScaledVector(camF, f).addScaledVector(camR, r);
  if (dir.lengthSq() > 0.001) dir.normalize();
  const desired = dir.multiplyScalar(speedTarget);
  player.vel.x = damp(player.vel.x, desired.x, 12, dt);
  player.vel.z = damp(player.vel.z, desired.z, 12, dt);
  player.pos.x += player.vel.x * dt;
  player.pos.z += player.vel.z * dt;
  circleResolve(player.pos, 0.46);

  if (dir.lengthSq() > 0.01) {
    const targetYaw = Math.atan2(-dir.x, -dir.z);
    player.yaw = dampAngle(player.yaw, targetYaw, 12, dt);
  }

  if (!player.grounded) {
    player.vy -= 18 * dt;
    player.pos.y += player.vy * dt;
    if (player.pos.y <= 0.04) {
      player.pos.y = 0.04;
      player.vy = 0;
      player.grounded = true;
    }
  }

  player.pos.x = clamp(player.pos.x, -275, 230);
  player.pos.z = clamp(player.pos.z, -230, 230);
  player.group.position.copy(player.pos);
  player.group.rotation.y = player.yaw + Math.PI;

  const speed = Math.hypot(player.vel.x, player.vel.z);
  const parts = player.group.userData.parts;
  if (speed > 0.3) {
    player.walkPhase += dt * (sprint ? 11.5 : 7.4);
    const swing = Math.sin(player.walkPhase) * (sprint ? 0.68 : 0.46);
    parts.leftLeg.rotation.x = swing;
    parts.rightLeg.rotation.x = -swing;
    parts.leftArm.rotation.x = -swing * 0.8;
    parts.rightArm.rotation.x = swing * 0.8;
    parts.torso.position.y = 1.18 + Math.abs(Math.sin(player.walkPhase * 2)) * 0.022;
  } else {
    parts.leftLeg.rotation.x = damp(parts.leftLeg.rotation.x, 0, 10, dt);
    parts.rightLeg.rotation.x = damp(parts.rightLeg.rotation.x, 0, 10, dt);
    parts.leftArm.rotation.x = damp(parts.leftArm.rotation.x, 0, 10, dt);
    parts.rightArm.rotation.x = damp(parts.rightArm.rotation.x, 0, 10, dt);
    parts.torso.position.y = damp(parts.torso.position.y, 1.18, 10, dt);
  }
}

function updateDriving(dt) {
  const car = state.car;
  if (!car) return;
  const ud = car.userData;
  let throttle = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0) + joystick.y;
  let steer = (keys.KeyA ? 1 : 0) - (keys.KeyD ? 1 : 0) - joystick.x;
  throttle = clamp(throttle, -1, 1);
  steer = clamp(steer, -1, 1);
  const sports = ud.type === 'sports';
  const maxForward = sports ? 36 : ud.type === 'suv' ? 27 : 30;
  const maxReverse = -8;
  let speed = ud.speed || 0;
  const accel = sports ? 14.5 : 10.5;
  const brake = 22;

  if (throttle > 0.05) {
    speed += accel * throttle * dt * (1 - clamp(speed / maxForward, 0, 1) * 0.72);
  } else if (throttle < -0.05) {
    if (speed > 0.2) speed -= brake * -throttle * dt;
    else speed += 7.5 * throttle * dt;
  }
  const drag = throttle === 0 ? 1.15 : 0.26;
  speed *= Math.max(0, 1 - drag * dt);
  speed = clamp(speed, maxReverse, maxForward);
  if (Math.abs(speed) < 0.06 && throttle === 0) speed = 0;

  if (Math.abs(speed) > 0.35) {
    const steerPower = clamp(Math.abs(speed) / 9, 0.18, 1);
    ud.heading += steer * 1.55 * dt * steerPower * Math.sign(speed);
  }
  const fwd = forwardFromHeading(ud.heading);
  const candidate = car.position.clone().addScaledVector(fwd, speed * dt);
  const hit = circleResolve(candidate, 1.55);
  if (hit) {
    if (Math.abs(speed) > 8) {
      audio.impact(Math.min(1.4, Math.abs(speed) / 20));
      spawnSparks(candidate.clone().setY(0.8), 0xffb04a, 7);
      if (Math.abs(speed) > 17) damagePlayer(Math.abs(speed) * 0.42);
      state.shake = Math.max(state.shake, 0.16);
    }
    speed *= -0.22;
  }
  candidate.x = clamp(candidate.x, -274, 229);
  candidate.z = clamp(candidate.z, -229, 229);
  car.position.x = candidate.x;
  car.position.z = candidate.z;
  car.position.y = 0.04;
  car.rotation.y = ud.heading;
  car.rotation.z = damp(car.rotation.z, -steer * clamp(Math.abs(speed) / 26, 0, 1) * 0.085, 5, dt);
  ud.speed = speed;

  // Wheels
  for (let i = 0; i < ud.wheels.length; i++) {
    const w = ud.wheels[i];
    w.rotation.x += (speed * dt) / 0.38;
    if (i < 2) w.rotation.y = damp(w.rotation.y, steer * 0.32, 8, dt);
  }

  state.speedKmh = Math.abs(speed) * 3.6;
  camera.fov = damp(camera.fov, 58 + clamp(Math.abs(speed) * 0.32, 0, 9), 3, dt);
  camera.updateProjectionMatrix();
  audio.setEngine(speed, true);

  // Tire smoke
  if (Math.abs(steer) > 0.55 && Math.abs(speed) > 12 && Math.random() < dt * 14) {
    const p = car.position.clone().addScaledVector(fwd, -1.6);
    p.y = 0.22;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture, color: 0xb9b8b0, transparent: true, opacity: 0.2, depthWrite: false }));
    s.position.copy(p);
    s.scale.setScalar(rand(0.5, 1.2));
    s.userData.vel = new THREE.Vector3(rand(-0.6, 0.6), rand(0.3, 1.0), rand(-0.6, 0.6));
    s.userData.life = rand(0.4, 0.8);
    s.userData.maxLife = s.userData.life;
    s.userData.gravity = -0.5;
    scene.add(s);
    particles.push(s);
  }

  // Pedestrian impacts
  for (const p of peds) {
    if (p.dead) continue;
    if (distanceXZ(car.position, p.group.position) < 1.9 && Math.abs(speed) > 3.5) {
      killPed(p);
      addWanted(1, 'HIT AND RUN');
      speed *= 0.88;
      ud.speed = speed;
    }
  }

  // Traffic impacts
  state.trafficHit -= dt;
  if (state.trafficHit <= 0) {
    for (const t of traffic) {
      if (!t.active || t.car === car) continue;
      if (distanceXZ(car.position, t.car.position) < 3.1) {
        t.stunned = 2.2;
        t.speed = 0;
        ud.speed *= 0.35;
        speed = ud.speed;
        state.trafficHit = 0.7;
        spawnSparks(t.car.position.clone().setY(0.8), 0xffc15c, 6);
        audio.impact(0.7);
        state.shake = Math.max(state.shake, 0.15);
        break;
      }
    }
  }

  // Police impacts
  for (const cop of cops) {
    if (!cop.active) continue;
    if (distanceXZ(car.position, cop.car.position) < 3.0 && Math.abs(speed) > 8) {
      cop.car.userData.speed *= 0.5;
      ud.speed *= 0.8;
      speed = ud.speed;
      spawnSparks(cop.car.position.clone().setY(0.9), 0xff6a40, 8);
      audio.impact(0.8);
      state.shake = Math.max(state.shake, 0.2);
    }
  }

  // Mission delivery
  if (state.missionStage === 1 && car === world.missionCar) {
    if (distanceXZ(car.position, mission.target) < 10 && Math.abs(speed) < 5.5) {
      completeMission();
    }
  }
}

function updateCamera(dt) {
  const pos = state.mode === 'drive' ? state.car.position : player.pos;
  const isDrive = state.mode === 'drive';
  if (!isDrive && Math.abs(camera.fov - 58) > 0.01) {
    camera.fov = damp(camera.fov, 58, 5, dt);
    camera.updateProjectionMatrix();
  }
  if (isDrive && state.time - state.lastLook > 1.6 && !drag) {
    cam.yaw = dampAngle(cam.yaw, state.car.userData.heading, 2.5, dt);
  }
  const targetY = pos.y + (isDrive ? 1.25 : 1.48);
  const target = new THREE.Vector3(pos.x, targetY, pos.z);
  const baseDist = isDrive ? 10.8 : 7.4;
  const speedZoom = isDrive ? clamp(Math.abs(state.car.userData.speed) * 0.035, 0, 1.4) : 0;
  const wantedDist = baseDist + speedZoom;
  cam.currentDist = damp(cam.currentDist, wantedDist, 5, dt);
  const cosP = Math.cos(cam.pitch);
  const offset = new THREE.Vector3(
    Math.sin(cam.yaw) * cam.currentDist * cosP,
    1.15 + Math.sin(cam.pitch) * cam.currentDist,
    Math.cos(cam.yaw) * cam.currentDist * cosP
  );
  // Pull the camera in if a building is between it and the player.
  let safe = 1;
  for (let i = 1; i <= 10; i++) {
    const t = i / 10;
    const x = target.x + offset.x * t;
    const z = target.z + offset.z * t;
    if (pointInObstacle(x, z, 0.5)) { safe = Math.max(0.18, t - 0.1); break; }
  }
  const desired = target.clone().addScaledVector(offset, safe);
  camera.position.lerp(desired, 1 - Math.exp(-9 * dt));
  const shake = state.shake;
  if (shake > 0.001) {
    camera.position.x += rand(-shake, shake) * 0.5;
    camera.position.y += rand(-shake, shake) * 0.5;
    camera.position.z += rand(-shake, shake) * 0.5;
  }
  camera.lookAt(target);
  state.shake = damp(state.shake, 0, 8, dt);
}

function updateTraffic(dt) {
  const pp = playerPosition();
  for (const t of traffic) {
    if (!t.active) continue;
    if (t.stunned > 0) {
      t.stunned -= dt;
      t.speed = damp(t.speed, 0, 3, dt);
    } else {
      t.speed = damp(t.speed, t.baseSpeed, 2, dt);
    }
    const car = t.car;
    if (t.axis === 'x') {
      car.position.x += t.dir * t.speed * dt;
      if (car.position.x > 232) car.position.x = -232;
      if (car.position.x < -232) car.position.x = 232;
      car.position.z = t.lane;
    } else {
      car.position.z += t.dir * t.speed * dt;
      if (car.position.z > 232) car.position.z = -232;
      if (car.position.z < -232) car.position.z = 232;
      car.position.x = t.lane;
    }
    car.position.y = 0.04;
    car.rotation.y = t.axis === 'x' ? (t.dir > 0 ? -Math.PI / 2 : Math.PI / 2) : (t.dir > 0 ? Math.PI : 0);
    car.userData.heading = car.rotation.y;
    car.userData.speed = t.speed;
    for (const w of car.userData.wheels) w.rotation.x += t.speed * dt / 0.38;
    if (state.mode === 'foot' && state.trafficHurt <= 0 && distanceXZ(pp, car.position) < 1.6 && t.speed > 4) {
      damagePlayer(18);
      state.trafficHurt = 1.4;
      const push = new THREE.Vector3(pp.x - car.position.x, 0, pp.z - car.position.z).normalize().multiplyScalar(1.5);
      player.pos.add(push);
      t.speed *= 0.5;
    }
  }
}

function updatePeds(dt) {
  for (let i = peds.length - 1; i >= 0; i--) {
    const p = peds[i];
    if (p.dead) {
      p.deadTimer -= dt;
      p.group.rotation.z = damp(p.group.rotation.z, Math.PI / 2, 5, dt);
      if (p.deadTimer <= 0) {
        scene.remove(p.group);
        peds.splice(i, 1);
      }
      continue;
    }
    if (p.scared > 0) p.scared -= dt;
    p.u += p.dir * p.speed * (p.scared > 0 ? 2.5 : 1) * dt;
    const parts = p.group.userData.parts;
    if (parts.umbrella) parts.umbrella.visible = env.rain > 0.28 && p.scared <= 0;
    if (parts.phone) parts.phone.visible = env.night > 0.55 && env.rain < 0.22 && p.phoneUser && p.scared <= 0;
    updatePedTransform(p, dt);
  }
}

function updateCops(dt) {
  const pp = playerPosition();
  const playerInCar = state.mode === 'drive';
  for (const cop of cops) {
    if (!cop.active) continue;
    const car = cop.car;
    const ud = car.userData;
    const d = distanceXZ(car.position, pp);
    const desired = Math.atan2(-(pp.x - car.position.x), -(pp.z - car.position.z));
    const delta = angleDelta(ud.heading, desired);
    ud.heading += clamp(delta * 1.8, -1, 1) * 1.8 * dt;
    const targetSpeed = d > 14 ? (d > 60 ? 19 : 14) : 4;
    ud.speed = damp(ud.speed, targetSpeed, 2.2, dt);
    const fwd = forwardFromHeading(ud.heading);
    const candidate = car.position.clone().addScaledVector(fwd, ud.speed * dt);
    if (circleResolve(candidate, 1.55)) ud.speed *= 0.55;
    car.position.x = clamp(candidate.x, -228, 228);
    car.position.z = clamp(candidate.z, -228, 228);
    car.position.y = 0.04;
    car.rotation.y = ud.heading;
    for (const w of ud.wheels) w.rotation.x += ud.speed * dt / 0.38;

    const blink = Math.sin(state.time * 14 + cops.indexOf(cop)) > 0;
    if (ud.lightRed) ud.lightRed.material.emissiveIntensity = blink ? 3.4 : 0.5;
    if (ud.lightBlue) ud.lightBlue.material.emissiveIntensity = blink ? 0.5 : 3.4;

    cop.shootTimer -= dt;
    if (cop.shootTimer <= 0 && d < 30 && !state.dead) {
      cop.shootTimer = rand(1.1, 1.9);
      if (!segmentBlocked(car.position.x, car.position.z, pp.x, pp.z)) {
        const start = car.position.clone();
        start.y = 1.25;
        const end = pp.clone();
        end.y = playerInCar ? 1.2 : 1.3;
        const tracer = createTracer(start, end, 0x8fd2ff);
        scene.add(tracer);
        effects.push({ obj: tracer, life: 0.08, maxLife: 0.08, line: true });
        spawnSparks(end, 0xffe0a0, 3);
        damagePlayer(playerInCar ? 5 : 8);
        if (Math.random() < 0.3) audio.gunshot();
      }
    }
  }
  audio.setSiren(state.wanted > 0, dt);
}

function updateMission(dt) {
  if (state.missionStage === 0) {
    mission.target.set(world.missionCar.position.x, 0.04, world.missionCar.position.z);
  }
  if (state.missionStage === 2) {
    const d = distanceXZ(playerPosition(), mission.target);
    if (d < 12) completePierJob();
  }
  if (missionMarker.visible) {
    missionMarker.position.set(mission.target.x, 0.04, mission.target.z);
    missionMarker.rotation.y += dt * 0.6;
    const pulse = 1 + Math.sin(state.time * 3.2) * 0.09;
    missionMarker.userData.ring.scale.setScalar(pulse);
    missionMarker.userData.ring2.scale.setScalar(2 - pulse);
    missionMarker.userData.beam.material.opacity = 0.18 + Math.sin(state.time * 2.4) * 0.06;
    missionMarker.userData.core.material.opacity = 0.4 + Math.sin(state.time * 4) * 0.2;
    missionMarker.userData.icon.rotation.y += dt * 1.6;
    missionMarker.userData.icon.position.y = 6.4 + Math.sin(state.time * 2.2) * 0.3;
    missionMarker.userData.halo.position.y = missionMarker.userData.icon.position.y;
  }
  const d = distanceXZ(playerPosition(), mission.target);
  const distText = d >= 1000 ? `${(d / 1000).toFixed(2)} KM` : `${Math.round(d)} M`;
  if (ui.missionDistance.textContent !== distText) ui.missionDistance.textContent = distText;
  if (state.missionStage === 1 && state.mode !== 'drive') {
    if (ui.missionTitle.textContent !== 'RETURN TO THE COMET') {
      ui.missionTitle.textContent = 'RETURN TO THE COMET';
      ui.missionSub.textContent = 'The garage can wait. Get back behind the wheel.';
    }
  } else if (state.missionStage === 1 && ui.missionTitle.textContent === 'RETURN TO THE COMET') {
    ui.missionTitle.textContent = 'DELIVER TO THE GARAGE';
    ui.missionSub.textContent = 'Lose the heat and drop the Comet downtown.';
  }
}

function updateEffects(dt) {
  for (let i = effects.length - 1; i >= 0; i--) {
    const e = effects[i];
    e.life -= dt;
    if (e.life <= 0) {
      scene.remove(e.obj);
      if (e.line && e.obj.geometry) e.obj.geometry.dispose();
      if (e.sprite && e.obj.material) e.obj.material.dispose();
      effects.splice(i, 1);
    } else if (e.sprite) {
      const t = e.life / e.maxLife;
      e.obj.material.opacity = t;
      e.obj.scale.setScalar(0.4 + (1 - t) * 0.4);
    } else if (e.line) {
      e.obj.material.opacity = e.life / e.maxLife;
    }
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.userData.life -= dt;
    if (p.userData.life <= 0) {
      scene.remove(p);
      p.material.dispose();
      particles.splice(i, 1);
      continue;
    }
    p.position.addScaledVector(p.userData.vel, dt);
    p.userData.vel.y -= (p.userData.gravity || 0) * dt;
    const t = p.userData.life / p.userData.maxLife;
    p.material.opacity = Math.min(1, t * 1.5);
    p.scale.multiplyScalar(1 - dt * 1.4);
  }
}

function updateTimers(dt) {
  state.time += dt;
  state.timeMinutes = env.state.minutes;
  if (state.toastTimer > 0) {
    state.toastTimer -= dt;
    if (state.toastTimer <= 0) ui.toast.classList.remove('show');
  }
  if (state.bannerTimer > 0) {
    state.bannerTimer -= dt;
    if (state.bannerTimer <= 0) ui.banner.classList.remove('show');
  }
  if (state.fireCooldown > 0) state.fireCooldown -= dt;
  if (state.trafficHurt > 0) state.trafficHurt -= dt;
  if (state.reloading > 0) {
    state.reloading -= dt;
    if (state.reloading <= 0) {
      const need = 24 - state.ammo;
      const take = Math.min(need, state.reserve);
      state.ammo += take;
      state.reserve -= take;
    }
  }
  if (state.firing && !state.dead && state.mode === 'foot') fireWeapon();
  if (state.health < 100 && state.time - state.lastDamage > 8 && !state.dead) {
    state.health = Math.min(100, state.health + dt * 3.2);
  }
  if (state.wanted > 0) {
    state.copSpawnTimer -= dt;
    if (state.copSpawnTimer <= 0 && cops.length < Math.min(6, state.wanted + 1)) {
      spawnCop();
      state.copSpawnTimer = 4.2;
    }
    if (state.time - state.lastCrime > 24) {
      state.wantedDecay += dt;
      if (state.wantedDecay > 8) {
        state.wantedDecay = 0;
        state.wanted = Math.max(0, state.wanted - 1);
        if (state.wanted === 0) {
          clearCops();
          showToast('YOU LOST THE COPS', 'WANTED LEVEL CLEARED', 1.8);
          audio.setSiren(false);
        }
      }
    }
  }
  if (state.dead) {
    state.deadTimer -= dt;
    if (state.deadTimer <= 0) respawn();
  }
  if (state.mode === 'drive') audio.setEngine(state.car.userData.speed, true);
  else audio.setEngine(0, false);
}

// ---------------------------------------------------------------------------
// UI
// ---------------------------------------------------------------------------
let lastMoney = -1;
let lastAmmo = -1;
let lastReserve = -1;
let lastWanted = -1;
let lastHealth = -1;
let lastArmor = -1;
let lastClock = '';
let lastDay = '';
let lastWeatherKey = '';
let lastLocation = '';

function updateHud() {
  if (state.money !== lastMoney) {
    ui.money.textContent = formatMoney(state.money);
    lastMoney = state.money;
  }
  if (state.ammo !== lastAmmo || state.reserve !== lastReserve) {
    ui.ammo.textContent = state.ammo;
    ui.ammoReserve.textContent = state.reserve;
    ui.weaponName.textContent = state.reloading > 0 ? 'RELOADING' : 'PISTOL';
    lastAmmo = state.ammo;
    lastReserve = state.reserve;
  }
  if (state.reloading > 0) ui.weaponName.textContent = 'RELOADING';
  else if (ui.weaponName.textContent === 'RELOADING') ui.weaponName.textContent = 'PISTOL';

  if (state.wanted !== lastWanted) {
    [...ui.wanted.children].forEach((el, i) => el.classList.toggle('on', i < state.wanted));
    lastWanted = state.wanted;
  }
  const hp = Math.max(0, Math.round(state.health));
  const ar = Math.max(0, Math.round(state.armor));
  if (hp !== lastHealth) { ui.healthBar.style.width = `${hp}%`; lastHealth = hp; }
  if (ar !== lastArmor) { ui.armorBar.style.width = `${ar}%`; lastArmor = ar; }

  const info = env.getInfo();
  if (info.clock !== lastClock) {
    ui.clock.textContent = info.clock;
    lastClock = info.clock;
  }
  if (info.dayName !== lastDay) {
    ui.dayName.textContent = info.dayName;
    lastDay = info.dayName;
  }
  const period = info.phase === 'night' ? '☾' : info.phase === 'dusk' ? '◐' : '☀';
  if (ui.periodIcon.textContent !== period) ui.periodIcon.textContent = period;

  const weatherKey = `${info.weatherId}|${info.temp}|${info.phase}`;
  if (weatherKey !== lastWeatherKey) {
    lastWeatherKey = weatherKey;
    updateWeatherIcon(info.icon);
    ui.weatherTemp.textContent = `${info.temp}°F`;
    ui.weatherLabel.textContent = info.label;
    ui.weatherPill.classList.toggle('night', info.night > 0.6);
  }
  const flash = clamp(info.flash, 0, 1);
  ui.weatherFlash.style.opacity = flash > 0.01 ? (flash * 0.62).toFixed(3) : '0';

  const loc = locationFor(playerPosition().x, playerPosition().z);
  if (loc !== lastLocation) {
    lastLocation = loc;
    ui.locationName.textContent = loc;
  }

  const prompt = getPrompt();
  if (prompt) {
    ui.promptText.textContent = prompt;
    ui.prompt.classList.add('show');
  } else {
    ui.prompt.classList.remove('show');
  }

  if (state.mode === 'drive') {
    ui.speedHud.classList.add('show');
    ui.speedValue.textContent = Math.round(state.speedKmh);
    ui.speedBar.style.width = `${clamp(state.speedKmh / 130, 0, 1) * 100}%`;
    ui.reticle.classList.add('vehicle');
  } else {
    ui.speedHud.classList.remove('show');
    ui.reticle.classList.remove('vehicle');
  }
}

function getPrompt() {
  if (state.dead) return '';
  if (state.mode === 'drive') {
    if (Math.abs(state.car.userData.speed) < 3.5) return 'EXIT VEHICLE';
    return '';
  }
  const car = nearestVehicle();
  if (car) {
    if (car === world.missionCar) return 'STEAL THE COMET';
    if (car.userData.police) return '';
    return 'ENTER VEHICLE';
  }
  return '';
}

function locationFor(x, z) {
  if (x < -216) return 'VESPUCCI BEACH';
  if (x < -150) return z > 60 ? 'DEL PERRO' : 'VESPUCCI BEACH';
  if (x > 30 && z < -30) return 'DOWNTOWN LOS SANTOS';
  if (x > 130) return 'VINEWOOD HILLS';
  if (z > 110) return 'SOUTH LOS SANTOS';
  if (x < -60 && z > 60) return 'DEL PERRO';
  if (z < -110) return 'WEST VINEWOOD';
  return 'LITTLE SEOUL';
}

const radarCtx = ui.radar.getContext('2d');
let radarTick = 0;

function drawRadar(dt) {
  radarTick += dt;
  if (radarTick < 0.05) return;
  radarTick = 0;
  const ctx = radarCtx;
  const W = ui.radar.width;
  const H = ui.radar.height;
  const cx = W / 2;
  const cy = H / 2;
  const pp = playerPosition();
  const scale = 0.92;
  const mapX = (x) => cx + (x - pp.x) * scale;
  const mapY = (z) => cy + (z - pp.z) * scale;

  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, W / 2, 0, Math.PI * 2);
  ctx.clip();

  // Land
  ctx.fillStyle = '#29312f';
  ctx.fillRect(0, 0, W, H);

  // Water
  ctx.fillStyle = '#153642';
  ctx.fillRect(0, 0, mapX(CITY.waterEdge), H);
  // Sand
  ctx.fillStyle = '#8c7a56';
  ctx.fillRect(mapX(CITY.waterEdge), 0, mapX(CITY.beachEdge) - mapX(CITY.waterEdge), H);

  // Blocks
  for (const bx of CITY.blocks) {
    for (const bz of CITY.blocks) {
      const x = mapX(bx - 18);
      const y = mapY(bz - 18);
      ctx.fillStyle = '#444d47';
      ctx.fillRect(x, y, 36 * scale, 36 * scale);
      ctx.strokeStyle = 'rgba(16,20,19,.55)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, 36 * scale, 36 * scale);
    }
  }

  // Roads
  ctx.strokeStyle = '#171c1c';
  ctx.lineWidth = CITY.roadWidth * scale;
  ctx.lineCap = 'butt';
  for (const r of CITY.roads) {
    ctx.beginPath();
    ctx.moveTo(mapX(r), 0);
    ctx.lineTo(mapX(r), H);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, mapY(r));
    ctx.lineTo(W, mapY(r));
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(226,206,130,.25)';
  ctx.lineWidth = 1;
  for (const r of CITY.roads) {
    ctx.beginPath();
    ctx.moveTo(mapX(r), 0);
    ctx.lineTo(mapX(r), H);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, mapY(r));
    ctx.lineTo(W, mapY(r));
    ctx.stroke();
  }

  // GPS route
  if (missionMarker.visible) {
    ctx.save();
    ctx.setLineDash([8, 7]);
    ctx.strokeStyle = 'rgba(245,200,75,.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(mapX(pp.x), mapY(pp.z));
    ctx.lineTo(mapX(mission.target.x), mapY(mission.target.z));
    ctx.stroke();
    ctx.restore();
    const tx = mapX(mission.target.x);
    const ty = mapY(mission.target.z);
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#f5c84b';
    ctx.shadowColor = '#f5c84b';
    ctx.shadowBlur = 9;
    ctx.fillRect(-5, -5, 10, 10);
    ctx.restore();
  }

  // Traffic dots
  ctx.fillStyle = 'rgba(230,230,220,.65)';
  for (const t of traffic) {
    if (!t.active) continue;
    if (Math.abs(t.car.position.x - pp.x) > 180 || Math.abs(t.car.position.z - pp.z) > 180) continue;
    ctx.beginPath();
    ctx.arc(mapX(t.car.position.x), mapY(t.car.position.z), 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Cops
  for (const cop of cops) {
    ctx.fillStyle = Math.sin(state.time * 12) > 0 ? '#ff3b38' : '#3c7dff';
    ctx.beginPath();
    ctx.arc(mapX(cop.car.position.x), mapY(cop.car.position.z), 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Player arrow
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-playerHeading());
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(0,0,0,.8)';
  ctx.shadowBlur = 5;
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(7, 7);
  ctx.lineTo(0, 4);
  ctx.lineTo(-7, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Edge vignette
  const grad = ctx.createRadialGradient(cx, cy, W * 0.27, cx, cy, W * 0.53);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,.42)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Boot / resize / main loop
// ---------------------------------------------------------------------------
function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, PIXEL_CAP));
}
window.addEventListener('resize', resize);

setMissionStage(0);
ui.missionPanel.classList.add('hidden');
setTimeout(() => {
  ui.bootBar.style.width = '52%';
  ui.bootStatus.textContent = 'STREAMING LOS SANTOS';
}, 120);
setTimeout(() => {
  ui.bootBar.style.width = '100%';
  ui.bootStatus.textContent = 'READY';
}, 650);
setTimeout(() => {
  ui.boot.classList.add('done');
  ui.missionPanel.classList.remove('hidden');
  showToast('VESPUCCI BEACH', `LOS SANTOS · ${env.getInfo().clock}`, 2.8);
}, 1550);

let lastTime = performance.now();
let acc = 0;

function frame(now) {
  const dtRaw = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const dt = Math.max(0.0001, dtRaw);

  if (!state.dead) {
    if (state.mode === 'foot') updatePlayer(dt);
    else updateDriving(dt);
  } else if (state.mode === 'drive') {
    state.car.userData.speed = 0;
  }
  updateTraffic(dt);
  updatePeds(dt);
  updateCops(dt);
  updateMission(dt);
  updateEffects(dt);
  updateTimers(dt);
  updateCamera(dt);
  env.update(dt, {
    playerPos: playerPosition(),
    playerCar: state.mode === 'drive' ? state.car : null,
    cars: allVehicles(),
    camera,
  });
  world.update(dt, playerPosition());
  updateHud();
  drawRadar(dt);

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

// Exposed for debugging and for screenshot verification.
window.__LS = { state, world, player, cam, keys, joystick, updatePlayer, updateDriving, missionMarker, camera, scene, renderer, traffic, peds, cops, mission, setMissionStage, env };

requestAnimationFrame(frame);
