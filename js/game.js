import * as THREE from 'three';
import { SoundEngine } from './audio.js';
import { Effects } from './effects.js';
import { PostFX } from './post.js';
import { buildWorld } from './world.js';
import { Soldier, Vehicle, Projectile } from './entities.js';
import { createWeaponView } from './models/weapons.js';
import { createHumvee, createTank, createArmoredCar, createScoutCar, createBuggy } from './models/vehicles_ground.js';
import { createRocketArtillery, createAntiAir, createAntiTankGun, createArtillery, createMortar } from './models/vehicles_artillery.js';
import { createGunship, createFighterJet } from './models/vehicles_air.js';
import { MAT } from './models/materials.js';

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

// ------------------------------------------------------------------
// renderer / scene
// ------------------------------------------------------------------
const canvas = $('scene');
const coarsePointer = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const pixelRatioCap = () => Math.min(window.devicePixelRatio || 1, coarsePointer ? 1.35 : 2);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(pixelRatioCap());
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xdec7a0, 95, 560);
const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.05, 1000);
camera.rotation.order = 'YXZ';
scene.add(camera);

const audio = new SoundEngine();
const effects = new Effects(scene, camera);
const post = new PostFX(renderer, scene, camera);

const game = {
  scene, camera, renderer, audio, effects, post, audioPan,
  time: 0, timeScale: 1, slowmo: false,
  started: false, paused: false, armoryOpen: false, dead: false,
  soldiers: [], vehicles: [], ragdolls: [], projectiles: [], hittables: [],
  kills: 0, wave: 1, waveTimer: 22, spawnTimer: 0, pending: [],
  shake: 0, lastDamage: -99, everLocked: false, locked: false,
  cinematic: 0, toasts: [], startedAt: 0
};

const world = buildWorld(scene, game);
game.hittables = world.hittables;
game.world = world;

// ------------------------------------------------------------------
// player + weapons
// ------------------------------------------------------------------
const player = {
  pos: new THREE.Vector3(0, 0, 23),
  vel: new THREE.Vector3(),
  yaw: 0.02,
  pitch: -0.015,
  health: 100,
  maxHealth: 100,
  armor: 100,
  maxArmor: 100,
  stamina: 100,
  alive: true,
  flying: false,
  inVehicle: null,
  eyeHeight: 1.68,
  bob: 0,
  bobPhase: 0,
  onGround: true,
  sprinting: false,
  landDip: 0,
  recoilPitch: 0,
  recoilYaw: 0,
  spreadKick: 0,
  fireHeld: false,
  aiming: false,
  scoped: false,
  reloadTimer: 0,
  fireCooldown: 0,
  footTimer: 0,
  deathTime: 0
};
game.player = player;

const WEAPONS = {
  rifle: {
    name: 'M4A1 CARBINE', cls: 'PRIMARY · 5.56MM', damage: 32, rate: 0.082, auto: true, mag: 30, reserve: 180,
    spread: 0.014, adsSpread: 0.004, range: 340, reload: 1.65, sound: 'rifle', view: 'rifle', fov: 68, adsFov: 48,
    recoil: 0.012, hint: 'LMB FIRE · RMB AIM · R RELOAD'
  },
  sniper: {
    name: 'M24 SNIPER', cls: 'PRECISION · 7.62MM', damage: 135, rate: 1.05, auto: false, mag: 5, reserve: 30,
    spread: 0.002, adsSpread: 0.0002, range: 700, reload: 2.4, sound: 'sniper', view: 'sniper', fov: 68, adsFov: 22,
    recoil: 0.05, hint: 'LMB FIRE · RMB SCOPE · R RELOAD'
  },
  rocket: {
    name: 'M136 AT4', cls: 'ANTI-ARMOR · 84MM', damage: 60, rate: 1.4, auto: false, mag: 4, reserve: 12,
    spread: 0.006, adsSpread: 0.002, range: 500, reload: 2.8, sound: 'rocket', view: 'rocket', fov: 68, adsFov: 52,
    recoil: 0.035, hint: 'LMB LAUNCH · RMB AIM · R RELOAD'
  },
  saw: {
    name: 'M249 SAW', cls: 'SUPPORT · 5.56MM', damage: 26, rate: 0.075, auto: true, mag: 100, reserve: 300,
    spread: 0.024, adsSpread: 0.01, range: 300, reload: 3.1, sound: 'mg', view: 'saw', fov: 68, adsFov: 55,
    recoil: 0.009, hint: 'LMB FIRE · RMB BRACE · R RELOAD'
  }
};
const WEAPON_ORDER = ['rifle', 'sniper', 'rocket', 'saw'];
const ammo = {
  rifle: { mag: 30, reserve: 180 },
  sniper: { mag: 5, reserve: 30 },
  rocket: { mag: 4, reserve: 12 },
  saw: { mag: 100, reserve: 300 }
};
let currentWeapon = 'rifle';

const weaponViews = {};
for (const key of WEAPON_ORDER) {
  const view = createWeaponView(WEAPONS[key].view);
  view.group.visible = false;
  view.group.renderOrder = 50;
  view.group.scale.setScalar(0.55);
  view.group.traverse(o => {
    if (o.isMesh) {
      o.material = Array.isArray(o.material) ? o.material.map(m => m.clone()) : o.material.clone();
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) { m.depthTest = false; m.depthWrite = false; }
      o.castShadow = false; o.receiveShadow = false;
      o.renderOrder = 50;
    }
  });
  camera.add(view.group);
  weaponViews[key] = view;
}
const HIP = new THREE.Vector3(0.26, -0.235, -0.72);
const ADS = new THREE.Vector3(0, -0.155, -0.63);
const HIP_ROT = new THREE.Euler(0.025, -0.11, 0.012);
const ADS_ROT = new THREE.Euler(0, 0, 0);
for (const key of WEAPON_ORDER) {
  const g = weaponViews[key].group;
  g.position.copy(HIP);
  g.rotation.copy(HIP_ROT);
}
let weaponKick = 0;
let swayX = 0, swayY = 0;

// ------------------------------------------------------------------
// UI references
// ------------------------------------------------------------------
const ui = {
  hud: $('hud'), start: $('startScreen'), startBtn: $('startBtn'), audioBtn: $('audioBtn'),
  resume: $('resumeScreen'), resumeBtn: $('resumeBtn'), armory: $('armory'), armoryGrid: $('armoryGrid'),
  armoryClose: $('armoryClose'), death: $('deathScreen'), respawn: $('respawnBtn'),
  crosshair: $('crosshair'), scope: $('scopeOverlay'), scopeRange: $('scopeRange'),
  damage: $('damageVignette'), heal: $('healVignette'), hitmarker: document.querySelector('.hitmarker'),
  weaponName: $('weaponName'), weaponClass: $('weaponClass'), fireMode: $('fireMode'), ammoNum: $('ammoNum'),
  ammoMax: $('ammoMax'), ammoReserve: $('ammoReserve'), ammoPips: $('ammoPips'), weaponHint: $('weaponHint'),
  healthBar: $('healthBar'), healthNum: $('healthNum'), armorBar: $('armorBar'), armorNum: $('armorNum'),
  staminaBar: $('staminaBar'), staminaNum: $('staminaNum'), stance: $('stance'), speed: $('speed'),
  slowmoTag: $('slowmoTag'), enemyCount: $('enemyCount'), killCount: $('killCount'), waveCount: $('waveCount'),
  killfeed: $('killfeed'), toast: $('toast'), centerMsg: $('centerMsg'), reticleHint: $('reticleHint'),
  minimap: $('minimap'), mmCoords: $('mmCoords'), compass: $('compass'), playerRole: $('playerRole'),
  vehicleHud: $('vehicleHud'), vhTitle: $('vhTitle'), vhHull: $('vhHull'), vhTurret: $('vhTurret'), vhElev: $('vhElev'),
  loading: $('loading'), mobile: $('mobileControls'), stickKnob: $('stickKnob')
};
const mmCtx = ui.minimap.getContext('2d');

// ------------------------------------------------------------------
// input
// ------------------------------------------------------------------
const keys = new Set();
let mouseDown = false;
let aimDown = false;
let touchLook = null;
let touchStick = null;
let dragLook = null;

function requestLock() {
  if (document.pointerLockElement === canvas) return;
  canvas.requestPointerLock?.();
}

function onKeyDown(e) {
  if (['Tab', 'Space', 'KeyR', 'KeyF', 'KeyG', 'KeyQ', 'KeyE', 'Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(e.code)) e.preventDefault();
  if (!game.started) return;
  if (e.repeat) {
    keys.add(e.code);
    return;
  }
  keys.add(e.code);
  if (e.code === 'Tab') { toggleArmory(); return; }
  if (e.code === 'Escape') { if (game.armoryOpen) toggleArmory(false); return; }
  if (e.code === 'Digit1') switchWeapon('rifle');
  if (e.code === 'Digit2') switchWeapon('sniper');
  if (e.code === 'Digit3') switchWeapon('rocket');
  if (e.code === 'Digit4') switchWeapon('saw');
  if (e.code === 'KeyR') startReload();
  if (e.code === 'KeyF') toggleFly();
  if (e.code === 'KeyQ') toggleSlowmo();
  if (e.code === 'KeyG') launchRagdoll();
  if (e.code === 'KeyE') interactVehicle();
  if (e.code === 'KeyC') { /* descend while flying */ }
  if (e.code === 'Space' && !player.inVehicle) tryJump();
}
function onKeyUp(e) { keys.delete(e.code); }

function onMouseDown(e) {
  if (!game.started || game.armoryOpen || game.dead) return;
  if (e.target.closest?.('.armory-panel')) return;
  if (!game.locked) {
    dragLook = { x: e.clientX, y: e.clientY, moved: false };
    if (e.button === 0) requestLock();
  }
  if (e.button === 0) {
    mouseDown = true;
    player.fireHeld = true;
    if (game.locked) tryPlayerFire(true);
  } else if (e.button === 2) {
    aimDown = true;
  }
}
function onMouseUp(e) {
  if (e.button === 0) { mouseDown = false; player.fireHeld = false; }
  if (e.button === 2) aimDown = false;
  dragLook = null;
}
function onMouseMove(e) {
  if (!game.started || game.armoryOpen) return;
  let dx = 0, dy = 0;
  if (game.locked) {
    dx = e.movementX || 0; dy = e.movementY || 0;
  } else if (dragLook) {
    dx = e.clientX - dragLook.x; dy = e.clientY - dragLook.y;
    dragLook.x = e.clientX; dragLook.y = e.clientY;
    if (Math.abs(dx) + Math.abs(dy) > 1) dragLook.moved = true;
  } else return;
  const sens = player.inVehicle ? 0.0022 : 0.0021;
  if (player.inVehicle) {
    player.inVehicle.camYaw -= dx * sens;
    player.inVehicle.camPitch = clamp(player.inVehicle.camPitch - dy * sens, -0.35, 0.85);
  } else {
    player.yaw -= dx * sens;
    player.pitch = clamp(player.pitch - dy * sens, -1.45, 1.4);
    swayX = clamp(swayX + dx * 0.0004, -0.04, 0.04);
    swayY = clamp(swayY + dy * 0.0004, -0.04, 0.04);
  }
}
function onPointerLockChange() {
  game.locked = document.pointerLockElement === canvas;
  if (game.locked) {
    game.everLocked = true;
    ui.resume.classList.add('hidden');
  } else if (game.started && game.everLocked && !game.armoryOpen && !game.dead) {
    ui.resume.classList.remove('hidden');
  }
}

window.addEventListener('keydown', onKeyDown);
window.addEventListener('keyup', onKeyUp);
canvas.addEventListener('mousedown', onMouseDown);
window.addEventListener('mouseup', onMouseUp);
window.addEventListener('mousemove', onMouseMove);
window.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('pointerlockchange', onPointerLockChange);
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(pixelRatioCap());
  post.setSize();
});

// ------------------------------------------------------------------
// mobile
// ------------------------------------------------------------------
const isTouch = coarsePointer;
if (isTouch) ui.mobile.classList.remove('hidden');
function setupTouch() {
  const zone = $('stickZone');
  const knob = $('stickKnob');
  const look = $('lookZone');
  const stickStart = (e) => {
    e.preventDefault();
    touchStick = { id: e.pointerId, x: e.clientX, y: e.clientY };
    zone.setPointerCapture?.(e.pointerId);
  };
  const stickMove = (e) => {
    if (!touchStick || e.pointerId !== touchStick.id) return;
    const dx = clamp((e.clientX - touchStick.x) / 45, -1, 1);
    const dy = clamp((e.clientY - touchStick.y) / 45, -1, 1);
    knob.style.transform = `translate(${dx * 36}px, ${dy * 36}px)`;
    keys.delete('KeyW'); keys.delete('KeyS'); keys.delete('KeyA'); keys.delete('KeyD');
    if (dy < -0.25) keys.add('KeyW');
    if (dy > 0.25) keys.add('KeyS');
    if (dx < -0.25) keys.add('KeyA');
    if (dx > 0.25) keys.add('KeyD');
    if (Math.abs(dx) < 0.25) { keys.delete('KeyA'); keys.delete('KeyD'); }
    if (Math.abs(dy) < 0.25) { keys.delete('KeyW'); keys.delete('KeyS'); }
  };
  const stickEnd = (e) => {
    if (!touchStick || e.pointerId !== touchStick.id) return;
    touchStick = null;
    knob.style.transform = 'translate(0,0)';
    keys.delete('KeyW'); keys.delete('KeyS'); keys.delete('KeyA'); keys.delete('KeyD');
  };
  zone.addEventListener('pointerdown', stickStart);
  zone.addEventListener('pointermove', stickMove);
  zone.addEventListener('pointerup', stickEnd);
  zone.addEventListener('pointercancel', stickEnd);
  look.addEventListener('pointerdown', (e) => {
    touchLook = { id: e.pointerId, x: e.clientX, y: e.clientY };
    look.setPointerCapture?.(e.pointerId);
  });
  look.addEventListener('pointermove', (e) => {
    if (!touchLook || e.pointerId !== touchLook.id) return;
    const dx = e.clientX - touchLook.x, dy = e.clientY - touchLook.y;
    touchLook.x = e.clientX; touchLook.y = e.clientY;
    if (player.inVehicle) {
      player.inVehicle.camYaw -= dx * 0.005;
      player.inVehicle.camPitch = clamp(player.inVehicle.camPitch - dy * 0.005, -0.35, 0.85);
    } else {
      player.yaw -= dx * 0.005;
      player.pitch = clamp(player.pitch - dy * 0.005, -1.4, 1.4);
    }
  });
  look.addEventListener('pointerup', () => { touchLook = null; });
  const bind = (id, down, up) => {
    const el = $(id);
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); down(); });
    el.addEventListener('pointerup', (e) => { e.preventDefault(); up?.(); });
    el.addEventListener('pointercancel', () => up?.());
  };
  bind('tFire', () => { player.fireHeld = true; tryPlayerFire(true); }, () => { player.fireHeld = false; });
  bind('tAim', () => { aimDown = !aimDown; }, () => {});
  bind('tJump', () => { if (player.inVehicle) return; if (player.flying) keys.add('Space'); else tryJump(); }, () => keys.delete('Space'));
  bind('tFly', () => toggleFly(), () => {});
  bind('tSpawn', () => toggleArmory(), () => {});
  bind('tUse', () => interactVehicle(), () => {});
  bind('tReload', () => startReload(), () => {});
}
if (isTouch) setupTouch();

// ------------------------------------------------------------------
// assets / spawning
// ------------------------------------------------------------------
const ASSETS = {
  rifleman: { name: 'RIFLEMAN', icon: '▲', desc: 'FRIENDLY INFANTRY', cat: 'INFANTRY', kind: 'soldier', team: 'ally', role: 'rifleman' },
  sniper: { name: 'SNIPER', icon: '⌖', desc: 'LONG-RANGE OVERWATCH', cat: 'INFANTRY', kind: 'soldier', team: 'ally', role: 'sniper' },
  commando: { name: 'COMMANDO', icon: '★', desc: 'HEAVY ASSAULT', cat: 'INFANTRY', kind: 'soldier', team: 'ally', role: 'commando' },
  insurgent: { name: 'INSURGENT', icon: '☠', desc: 'HOSTILE FIGHTER', cat: 'INFANTRY', kind: 'soldier', team: 'enemy', role: 'rifleman', enemy: true },
  humvee: { name: 'HUMVEE', icon: '▰', desc: 'M1151 · M2 TURRET', cat: 'VEHICLES', kind: 'vehicle', type: 'humvee', cls: 'veh' },
  tank: { name: 'TANK', icon: '▰', desc: 'M1A2 · 120MM', cat: 'VEHICLES', kind: 'vehicle', type: 'tank', cls: 'veh' },
  armored: { name: 'ARMORED CAR', icon: '▰', desc: 'M1117 · AUTOCANNON', cat: 'VEHICLES', kind: 'vehicle', type: 'armored', cls: 'veh' },
  scout: { name: 'SCOUT CAR', icon: '▰', desc: 'FAST · M2 TURRET', cat: 'VEHICLES', kind: 'vehicle', type: 'scout', cls: 'veh' },
  buggy: { name: 'DUNE BUGGY', icon: '▰', desc: 'LIGHT STRIKE VEHICLE', cat: 'VEHICLES', kind: 'vehicle', type: 'buggy', cls: 'veh' },
  mortar: { name: 'MORTAR', icon: '◉', desc: '60MM INDIRECT FIRE', cat: 'ARTILLERY', kind: 'vehicle', type: 'mortar', cls: 'veh' },
  antitank: { name: 'ANTI-TANK GUN', icon: '◉', desc: 'TOWED 155MM', cat: 'ARTILLERY', kind: 'vehicle', type: 'antitank', cls: 'veh' },
  artillery: { name: 'ARTILLERY', icon: '◉', desc: 'M777 HOWITZER', cat: 'ARTILLERY', kind: 'vehicle', type: 'artillery', cls: 'veh' },
  rocket: { name: 'ROCKET ARTILLERY', icon: '◉', desc: 'HIMARS · 6-TUBE', cat: 'ARTILLERY', kind: 'vehicle', type: 'rocket', cls: 'veh' },
  antiair: { name: 'ANTI-AIR', icon: '◉', desc: 'TWIN 35MM · RADAR', cat: 'ARTILLERY', kind: 'vehicle', type: 'antiair', cls: 'veh' },
  gunship: { name: 'GUNSHIP', icon: '✈', desc: 'AH-64 · AIR SUPPORT', cat: 'AIR SUPPORT', kind: 'vehicle', type: 'gunship', cls: 'air', air: true },
  jet: { name: 'FIGHTER JET', icon: '✈', desc: 'F-22 · AIR SUPERIORITY', cat: 'AIR SUPPORT', kind: 'vehicle', type: 'jet', cls: 'air', air: true }
};
const ASSET_ORDER = ['rifleman', 'sniper', 'commando', 'insurgent', 'humvee', 'tank', 'armored', 'scout', 'buggy', 'mortar', 'antitank', 'artillery', 'rocket', 'antiair', 'gunship', 'jet'];

function buildArmory() {
  const cats = ['INFANTRY', 'VEHICLES', 'ARTILLERY', 'AIR SUPPORT'];
  let html = '';
  for (const cat of cats) {
    html += `<div class="arm-cat">${cat}</div>`;
    for (const id of ASSET_ORDER) {
      const a = ASSETS[id];
      if (a.cat !== cat) continue;
      html += `<button class="arm-card ${a.cls || ''} ${a.enemy ? 'enemy' : ''}" data-asset="${id}">
        <span class="ac-icon">${a.icon}</span>
        <span class="ac-name">${a.name}</span>
        <span class="ac-desc">${a.desc}</span>
      </button>`;
    }
  }
  ui.armoryGrid.innerHTML = html;
  ui.armoryGrid.querySelectorAll('.arm-card').forEach(btn => {
    btn.addEventListener('click', () => spawnAsset(btn.dataset.asset));
  });
  $('assetCount').textContent = `${ASSET_ORDER.length} ASSET TYPES`;
}
buildArmory();

function toggleArmory(force) {
  if (!game.started || game.dead) return;
  const open = force !== undefined ? force : !game.armoryOpen;
  game.armoryOpen = open;
  ui.armory.classList.toggle('hidden', !open);
  if (open) {
    player.fireHeld = false; mouseDown = false; aimDown = false;
    if (document.pointerLockElement) document.exitPointerLock();
  } else {
    requestLock();
  }
}

function spawnAsset(id) {
  const a = ASSETS[id];
  if (!a) return;
  const forward = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
  const pos = player.pos.clone().addScaledVector(forward, 14);
  pos.y = 0;
  if (a.kind === 'soldier') {
    new Soldier(game, { team: a.team, role: a.role, pos, home: pos });
  } else {
    const v = spawnVehicle(a.type, pos, player.yaw, a.air);
    if (a.air) {
      v.flight.center.copy(pos).addScaledVector(forward, 45);
      v.flight.angle = Math.random() * Math.PI * 2;
      v.flight.altitude = a.type === 'jet' ? 48 : 28;
      v.group.position.y = v.flight.altitude;
    }
  }
  audio.beep(980, 0.04, 0, 0.05);
  toast(`${a.name} DEPLOYED — 14 M AHEAD`);
  toggleArmory(false);
}

function spawnVehicle(type, pos, rotY = 0, air = false) {
  let def;
  if (type === 'humvee') def = createHumvee();
  else if (type === 'tank') def = createTank();
  else if (type === 'armored') def = createArmoredCar();
  else if (type === 'scout') def = createScoutCar();
  else if (type === 'buggy') def = createBuggy();
  else if (type === 'rocket') def = createRocketArtillery();
  else if (type === 'antiair') def = createAntiAir();
  else if (type === 'antitank') def = createAntiTankGun();
  else if (type === 'artillery') def = createArtillery();
  else if (type === 'mortar') def = createMortar();
  else if (type === 'gunship') def = createGunship();
  else if (type === 'jet') def = createFighterJet();
  else return null;
  const v = new Vehicle(game, def, pos, rotY);
  game.vehicles.push(v);
  if (v.kind === 'air') {
    v.engineLoop = audio.vehicleLoop(type === 'jet' ? 'jet' : 'rotor', v.group.position, camera);
  }
  return v;
}

// ------------------------------------------------------------------
// initial deployment
// ------------------------------------------------------------------
spawnVehicle('tank', new THREE.Vector3(9, 0, 0), 0.42);
spawnVehicle('humvee', new THREE.Vector3(-9, 0, 5), -0.24);
spawnVehicle('armored', new THREE.Vector3(-18, 0, -5), 0.22);
spawnVehicle('scout', new THREE.Vector3(18, 0, 7), -0.42);
spawnVehicle('buggy', new THREE.Vector3(-4, 0, 11), 0.12);
spawnVehicle('rocket', new THREE.Vector3(-26, 0, -18), 0.55);
spawnVehicle('antiair', new THREE.Vector3(25, 0, -9), -0.32);
spawnVehicle('artillery', new THREE.Vector3(17, 0, -22), 0.4);
spawnVehicle('antitank', new THREE.Vector3(-15, 0, -22), -0.22);
spawnVehicle('mortar', new THREE.Vector3(6.5, 0, 11), 0.2);
spawnVehicle('gunship', new THREE.Vector3(55, 28, -35), 0);
spawnVehicle('jet', new THREE.Vector3(-90, 48, 60), 0);

new Soldier(game, { team: 'ally', role: 'commando', pos: new THREE.Vector3(-3, 0, 8), home: new THREE.Vector3(-3, 0, 8) });
new Soldier(game, { team: 'ally', role: 'rifleman', pos: new THREE.Vector3(3, 0, 7), home: new THREE.Vector3(3, 0, 7) });
new Soldier(game, { team: 'ally', role: 'sniper', pos: new THREE.Vector3(7, 0, 4), home: new THREE.Vector3(7, 0, 4) });
const enemyStarts = [
  [-2, -26], [5, -30], [-8, -35], [11, -38], [-15, -42], [2, -48], [18, -52], [-20, -58], [9, -62], [-4, -68]
];
for (const [x, z] of enemyStarts) {
  new Soldier(game, { team: 'enemy', role: Math.random() < 0.15 ? 'sniper' : 'rifleman', pos: new THREE.Vector3(x, 0, z), home: new THREE.Vector3(x, 0, z) });
}

// ------------------------------------------------------------------
// start / resume
// ------------------------------------------------------------------
function startGame() {
  if (game.started) return;
  game.started = true;
  game.startedAt = performance.now();
  ui.start.classList.add('hidden');
  ui.hud.classList.remove('hidden');
  audio.init();
  audio.setEnabled(audio.enabled);
  requestLock();
  camera.fov = 68; camera.updateProjectionMatrix();
  toast(isTouch ? 'WEAPONS FREE — TAP FIRE TO ENGAGE' : 'WEAPONS FREE — ENGAGE AT WILL');
  setTimeout(() => toast(isTouch ? 'DRAG TO LOOK · TAP FIRE TO SHOOT' : 'TAB OPENS THE ARMORY · E ENTERS VEHICLES'), 2600);
  audio.radio('weapons free');
  game.lastDamage = -99;
}
ui.startBtn.addEventListener('click', startGame);
ui.audioBtn.addEventListener('click', () => {
  audio.enabled = !audio.enabled;
  if (audio.ctx) audio.setEnabled(audio.enabled);
  ui.audioBtn.textContent = `AUDIO: ${audio.enabled ? 'ON' : 'OFF'}`;
});
ui.resumeBtn.addEventListener('click', () => requestLock());
ui.armoryClose.addEventListener('click', () => toggleArmory(false));
ui.respawn.addEventListener('click', respawn);
ui.resume.addEventListener('click', (e) => { if (e.target === ui.resume) requestLock(); });
canvas.addEventListener('click', () => { if (game.started && !game.armoryOpen && !game.dead && !game.locked) requestLock(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && game.started) { player.fireHeld = false; mouseDown = false; } });

// ------------------------------------------------------------------
// weapons
// ------------------------------------------------------------------
function switchWeapon(key) {
  if (!WEAPONS[key] || player.inVehicle) return;
  if (currentWeapon === key) return;
  weaponViews[currentWeapon].group.visible = false;
  currentWeapon = key;
  weaponViews[currentWeapon].group.visible = true;
  player.reloadTimer = 0;
  player.fireCooldown = 0.25;
  weaponKick = 0.6;
  audio.beep(620, 0.03, 0, 0.035);
  updateWeaponHud();
}

function startReload() {
  if (player.inVehicle || !player.alive) return;
  const w = WEAPONS[currentWeapon];
  const a = ammo[currentWeapon];
  if (player.reloadTimer > 0 || a.mag >= w.mag || a.reserve <= 0) return;
  player.reloadTimer = w.reload;
  audio.reload(0, currentWeapon === 'rocket' ? 'rocket' : 'rifle');
  ui.weaponHint.textContent = 'RELOADING…';
}

function finishReload() {
  const w = WEAPONS[currentWeapon];
  const a = ammo[currentWeapon];
  const need = w.mag - a.mag;
  const take = Math.min(need, a.reserve);
  a.mag += take;
  a.reserve -= take;
  ui.weaponHint.textContent = w.hint;
  updateWeaponHud();
}

function tryPlayerFire(fromClick) {
  if (!game.started || game.dead || game.armoryOpen || !player.alive) return;
  if (player.inVehicle) { vehicleFire(); return; }
  if (player.reloadTimer > 0) return;
  const w = WEAPONS[currentWeapon];
  if (!w.auto && !fromClick) return;
  if (player.fireCooldown > 0) return;
  if (ammo[currentWeapon].mag <= 0) {
    startReload();
    return;
  }
  player.fireCooldown = w.rate;
  ammo[currentWeapon].mag--;
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
  const up = new THREE.Vector3().crossVectors(right, dir).normalize();
  const movePenalty = Math.min(0.02, player.vel.length() * 0.0022);
  const spread = (player.aiming ? w.adsSpread : w.spread) + movePenalty + player.spreadKick;
  dir.addScaledVector(right, (Math.random() - 0.5) * spread * 2);
  dir.addScaledVector(up, (Math.random() - 0.5) * spread * 2);
  dir.normalize();
  const origin = camera.position.clone();
  const muzzle = new THREE.Vector3();
  weaponViews[currentWeapon].muzzle.getWorldPosition(muzzle);

  if (currentWeapon === 'rocket') {
    const spawnPos = muzzle.clone().addScaledVector(dir, 0.4);
    spawnProjectile({ pos: spawnPos, dir, speed: 62, gravity: 0, type: 'rocket', damage: 70, radius: 10, owner: null });
    effects.muzzle(muzzle, dir, 1.2);
    effects.smoke(muzzle.clone().addScaledVector(dir, -0.8), 1.0, 1.4, 0x8c7b62, dir.clone().multiplyScalar(-2), 0.6);
    audio.rocket(0);
    game.shake += 0.12;
  } else {
    const hit = raycastSegment(origin, dir, w.range, null);
    const end = hit ? hit.point.clone() : origin.clone().addScaledVector(dir, w.range);
    effects.tracer(muzzle, end, currentWeapon === 'sniper' ? 0xffe6b0 : 0xffd27a, 0.8, 1);
    effects.muzzle(muzzle, dir, currentWeapon === 'sniper' ? 1.3 : currentWeapon === 'saw' ? 0.9 : 0.7);
    if (Math.random() < 0.45) effects.muzzleSmoke(muzzle, dir, currentWeapon === 'sniper' ? 1.1 : 0.8);
    effects.casing(muzzle, dir, right);
    audio.shot(w.sound, 0, 1);
    if (hit) {
      const killed = handleProjectileHit(hit, w.damage, dir, null);
      if (killed) showHitmarker(true); else showHitmarker(false);
    }
    game.shake += currentWeapon === 'sniper' ? 0.16 : 0.035;
  }
  player.recoilPitch += w.recoil * (player.aiming ? 0.55 : 1) * (currentWeapon === 'saw' ? 0.7 : 1);
  player.recoilYaw += (Math.random() - 0.5) * w.recoil * 0.5;
  player.spreadKick = Math.min(0.035, player.spreadKick + w.recoil * 0.9);
  weaponKick = 1;
  updateWeaponHud();
  if (ammo[currentWeapon].mag <= 0) startReload();
}

function vehicleFire() {
  const v = player.inVehicle;
  if (!v || v.destroyed || !v.muzzle) return;
  const aim = getAimPoint();
  v.fireAt(aim);
}

const raycaster = new THREE.Raycaster();
function raycastSegment(origin, dir, dist, owner) {
  raycaster.set(origin, dir);
  raycaster.near = 0;
  raycaster.far = dist;
  const hits = raycaster.intersectObjects(game.hittables, true);
  for (const h of hits) {
    const ud = h.object.userData;
    if (owner && ud.vehicle === owner) continue;
    if (owner && ud.prop?.group === owner.group) continue;
    return h;
  }
  return null;
}

function getAimPoint() {
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  const origin = camera.position.clone();
  if (dir.y < -0.01) {
    const t = -origin.y / dir.y;
    if (t > 2 && t < 420) return origin.clone().addScaledVector(dir, t);
  }
  const hit = raycastSegment(origin, dir, 420, player.inVehicle || null);
  if (hit) return hit.point.clone();
  return origin.clone().addScaledVector(dir, 260);
}

function surfaceNormal(hit) {
  if (hit.face && hit.face.normal) {
    return hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize();
  }
  return new THREE.Vector3(0, 1, 0);
}

function handleProjectileHit(hit, damage, dir, owner) {
  const ud = hit.object.userData;
  if (ud.soldier && ud.soldier.alive) {
    const killed = ud.soldier.takeDamage(damage, hit.point, dir, dir.clone().multiplyScalar(3).add(new THREE.Vector3(0, 1.5, 0)), ud.part || 'body');
    if (killed) showHitmarker(true);
    return killed;
  }
  if (ud.vehicle && !ud.vehicle.destroyed) {
    ud.vehicle.takeDamage(damage, hit.point, dir);
    effects.decal(hit.point, surfaceNormal(hit), 0.24);
    showHitmarker(false);
    return false;
  }
  if (ud.ragdoll) {
    ud.ragdoll.launch(dir.clone().multiplyScalar(4).add(new THREE.Vector3(0, 3, 0)));
    effects.flesh(hit.point, dir.clone().negate());
    return false;
  }
  if (ud.prop) {
    if (ud.prop.explosive && !ud.prop.destroyed) {
      destroyProp(ud.prop);
      return true;
    }
    effects.impact(hit.point, dir.clone().negate(), 'dirt');
    effects.decal(hit.point, surfaceNormal(hit), 0.2);
    audio.impact(audioPan(hit.point), 'dirt');
    return false;
  }
  effects.impact(hit.point, dir.clone().negate(), 'dirt');
  effects.decal(hit.point, surfaceNormal(hit), 0.22);
  return false;
}

function fireVehicleMG(v, origin, dir, damage) {
  const hit = raycastSegment(origin, dir, 250, v);
  const end = hit ? hit.point.clone() : origin.clone().addScaledVector(dir, 250);
  effects.tracer(origin, end, 0xffd27a, 0.7, 1);
  if (hit) handleProjectileHit(hit, damage, dir, v);
}

function spawnProjectile(opts) {
  const p = new Projectile(game, opts);
  game.projectiles.push(p);
  return p;
}

function audioPan(pos) {
  if (!pos) return 0;
  const dx = pos.x - camera.position.x;
  const dz = pos.z - camera.position.z;
  const dist = Math.hypot(dx, dz);
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
  return clamp((dx * right.x + dz * right.z) / Math.max(5, dist * 0.6), -1, 1) * 0.75;
}

// ------------------------------------------------------------------
// explosions / damage
// ------------------------------------------------------------------
function explode(pos, radius, damage, opts = {}) {
  const size = clamp(radius / 8, 0.55, 2.4);
  effects.explosion(pos, size, { scorch: opts.scorch !== false });
  const distCam = camera.position.distanceTo(pos);
  audio.explosion(size, audioPan(pos), clamp(1 - distCam / 260, 0.08, 1));
  game.post?.flash(clamp(1 - distCam / 55, 0, 1) * (0.55 + size * 0.45));
  game.shake += clamp(0.7 - distCam / 90, 0, 0.7);
  if (distCam < 16) game.shake += 0.25;
  const dir = new THREE.Vector3();

  for (const s of [...game.soldiers]) {
    if (!s.alive) continue;
    const d = s.pos.distanceTo(pos);
    if (d > radius * 1.15) continue;
    const falloff = clamp(1 - d / (radius * 1.15), 0.1, 1);
    dir.subVectors(s.pos, pos).setY(0);
    if (dir.lengthSq() < 0.01) dir.set((Math.random() - 0.5), 0, (Math.random() - 0.5));
    dir.normalize();
    const impulse = dir.multiplyScalar(9 * falloff + 2).add(new THREE.Vector3(0, 7 * falloff + 2, 0));
    s.takeDamage(damage * falloff, s.pos.clone().add(new THREE.Vector3(0, 1.1, 0)), dir, impulse, 'body');
  }
  for (const r of [...game.ragdolls]) {
    const d = r.root.position.distanceTo(pos);
    const p = r.points.chest.pos;
    const dd = p.distanceTo(pos);
    if (dd < radius * 1.5) {
      const f = clamp(1 - dd / (radius * 1.6), 0, 1);
      r.launch(new THREE.Vector3((p.x - pos.x) * 2 * f, 8 * f + 2, (p.z - pos.z) * 2 * f));
    }
  }
  for (const v of [...game.vehicles]) {
    if (v.destroyed) continue;
    const d = v.group.position.distanceTo(pos);
    if (d < radius * 1.35) {
      const falloff = clamp(1 - d / (radius * 1.35), 0.12, 1);
      v.takeDamage(damage * falloff * 1.45, v.group.position.clone().add(new THREE.Vector3(0, 1, 0)), new THREE.Vector3(0, 1, 0));
    }
  }
  const pd = player.inVehicle && !player.inVehicle.destroyed ? player.inVehicle.group.position.distanceTo(pos) : player.pos.distanceTo(pos);
  if (pd < radius * 1.1 && player.alive) {
    const f = clamp(1 - pd / (radius * 1.1), 0.1, 1);
    damagePlayer(damage * f * 0.52, opts.source || 'explosion');
  }
  // chain explosive props
  for (const p of world.props) {
    if (!p.explosive || p.destroyed || !p.group.parent) continue;
    if (p.group.position.distanceTo(pos) < radius * 1.1) {
      p.destroyed = true;
      game.pending.push({ t: 0.12 + Math.random() * 0.18, fn: () => destroyProp(p, true) });
    }
  }
}

function destroyProp(p, alreadyMarked = false) {
  if (!p.group || p.destroyed && !alreadyMarked) return;
  p.destroyed = true;
  const pos = p.group.position.clone().add(new THREE.Vector3(0, 0.8, 0));
  scene.remove(p.group);
  const i = game.hittables.indexOf(p.group);
  if (i >= 0) game.hittables.splice(i, 1);
  explode(pos, p.radius || 7, p.damage || 120, { source: 'prop', scorch: true });
}

function damagePlayer(amount, source) {
  if (!player.alive || game.dead) return;
  const armorTake = Math.min(player.armor, amount * 0.62);
  player.armor -= armorTake;
  player.health -= amount - armorTake;
  player.health = Math.max(0, player.health);
  game.lastDamage = game.time;
  ui.damage.classList.add('hit');
  clearTimeout(game.damageTimer);
  game.damageTimer = setTimeout(() => ui.damage.classList.remove('hit'), 160);
  game.shake += 0.09;
  audio.impact(0, 'metal');
  if (player.health <= 0) playerDie();
}

function playerDie() {
  if (game.dead) return;
  game.dead = true;
  player.alive = false;
  player.health = 0;
  player.deathTime = game.time;
  if (player.inVehicle) exitVehicle(true);
  ui.death.classList.remove('hidden');
  if (document.pointerLockElement) document.exitPointerLock();
  audio.radio('man down');
  audio.explosion(0.4, 0, 0.3);
  game.shake += 0.4;
}

function respawn() {
  player.alive = true;
  game.dead = false;
  player.health = player.maxHealth;
  player.armor = player.maxArmor;
  player.stamina = 100;
  player.pos.set(0, 0, 23);
  player.vel.set(0, 0, 0);
  player.yaw = 0.02;
  player.pitch = -0.015;
  player.flying = false;
  player.inVehicle = null;
  player.reloadTimer = 0;
  player.fireCooldown = 0.4;
  player.recoilPitch = 0; player.recoilYaw = 0;
  for (const k of WEAPON_ORDER) {
    ammo[k].mag = WEAPONS[k].mag;
    ammo[k].reserve = WEAPONS[k].reserve;
  }
  currentWeapon = 'rifle';
  for (const k of WEAPON_ORDER) weaponViews[k].group.visible = k === 'rifle';
  ui.death.classList.add('hidden');
  ui.weaponHint.textContent = WEAPONS.rifle.hint;
  game.lastDamage = -99;
  updateWeaponHud();
  requestLock();
  toast('REDEPLOYED — FULL KIT RESTORED');
}

function onEnemyKilled(soldier, point) {
  game.kills++;
  addKillFeed('YOU', soldier.role === 'sniper' ? 'HOSTILE SNIPER' : 'INSURGENT', 'red');
  audio.beep(1480, 0.045, 0, 0.045);
  if (point) {
    effects.smoke(point, 0.3, 0.8, 0x5a2a22, new THREE.Vector3(0, 0.6, 0), 0.5);
  }
  if (game.kills % 5 === 0) toast(`${game.kills} HOSTILES ELIMINATED`);
}

function onAllyKilled(soldier) {
  addKillFeed('HOSTILE', 'FRIENDLY', 'blue');
  audio.radio('friendly down');
}

function removeRagdoll(ragdoll) {
  if (!ragdoll) return;
  scene.remove(ragdoll.root);
  const i = game.hittables.indexOf(ragdoll.root);
  if (i >= 0) game.hittables.splice(i, 1);
}

function launchRagdoll() {
  if (!game.started || game.dead) return;
  const forward = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
  let best = null, bestD = 52;
  for (const s of game.soldiers) {
    const d = s.pos.distanceTo(player.pos);
    if (d < bestD) { best = s; bestD = d; }
  }
  if (!best) { toast('NO RAGDOLL TARGET IN RANGE'); audio.beep(300, 0.06, 0, 0.04); return; }
  const impulse = forward.clone().multiplyScalar(21).add(new THREE.Vector3(0, 14, 0));
  best.launch(impulse);
  effects.smoke(best.pos.clone().add(new THREE.Vector3(0, 1, 0)), 1.5, 1.2, 0xc9b083, new THREE.Vector3(0, 2, 0), 0.5);
  audio.whoosh(0, 1);
  audio.thud(0, 0.8);
  game.shake += 0.18;
  centerMsg('RAGDOLL LAUNCH');
  toast('PHYSICS IMPULSE DELIVERED');
}

function toggleFly() {
  if (player.inVehicle || !player.alive) return;
  player.flying = !player.flying;
  player.vel.y = 0;
  if (player.flying) {
    toast('JETPACK ENGAGED — SPACE UP · C DOWN');
    if (!game.jetLoop && audio.ctx) game.jetLoop = audio.jetpackLoop();
    audio.beep(520, 0.06, 0, 0.05);
  } else {
    toast('JETPACK DISENGAGED');
    game.jetLoop?.update(0);
  }
}

function toggleSlowmo() {
  game.slowmo = !game.slowmo;
  game.timeScale = game.slowmo ? 0.32 : 1;
  ui.slowmoTag.textContent = game.slowmo ? 'SLO-MO ON' : 'SLO-MO OFF';
  ui.slowmoTag.classList.toggle('on', game.slowmo);
  toast(game.slowmo ? 'TACTICAL SLO-MOTION' : 'REAL-TIME RESTORED');
  audio.beep(game.slowmo ? 240 : 660, 0.08, 0, 0.05);
}

function tryJump() {
  if (player.flying) { player.pos.y += 0.6; return; }
  if (player.onGround) {
    player.vel.y = 5.5;
    player.onGround = false;
    audio.thud(0, 0.25);
  }
}

// ------------------------------------------------------------------
// vehicles
// ------------------------------------------------------------------
function findNearbyVehicle() {
  let best = null, bestD = 6.5;
  for (const v of game.vehicles) {
    if (v.destroyed) continue;
    const d = v.group.position.distanceTo(player.pos);
    const range = v.kind === 'air' ? 55 : 6.5;
    if (d < range && d < (best ? bestD : range)) { best = v; bestD = d; }
  }
  return best;
}

function interactVehicle() {
  if (player.inVehicle) { exitVehicle(); return; }
  const v = findNearbyVehicle();
  if (!v) { toast('NO VEHICLE IN RANGE'); return; }
  enterVehicle(v);
}

function enterVehicle(v) {
  if (!v || v.destroyed) return;
  if (player.flying) { player.flying = false; game.jetLoop?.update(0); }
  player.inVehicle = v;
  v.playerDriven = true;
  v.speed = 0;
  v.salvo = 0;
  v.camYaw = v.group.rotation.y;
  v.camPitch = v.kind === 'air' ? 0.02 : 0.13;
  weaponViews[currentWeapon].group.visible = false;
  ui.vehicleHud.classList.remove('hidden');
  ui.vhTitle.textContent = v.name;
  ui.vhHull.style.width = '100%';
  if (!v.engineLoop && audio.ctx) {
    v.engineLoop = audio.vehicleLoop(v.kind === 'air' ? (v.type === 'jet' ? 'jet' : 'rotor') : (v.type === 'tank' ? 'tank' : 'truck'), v.group.position, camera);
  }
  audio.radio('crew mounted');
  audio.beep(740, 0.05, 0, 0.04);
  toast(`CREWING ${v.name} — ${isTouch ? 'TAP USE TO EXIT' : 'E TO EXIT'}`);
  ui.reticleHint.classList.remove('on');
}

function exitVehicle(forced = false) {
  const v = player.inVehicle;
  if (!v) return;
  const wasAir = v.kind === 'air';
  if (!forced && wasAir && v.group.position.y > 2.5) {
    player.pos.copy(v.group.position).add(new THREE.Vector3(0, -1.5, 0));
    player.vel.set(0, 0, 0);
    player.flying = true;
    toast('AIRBORNE EJECTION — JETPACK AUTO-ENGAGED');
  } else {
    const right = new THREE.Vector3(Math.cos(v.group.rotation.y), 0, -Math.sin(v.group.rotation.y));
    player.pos.copy(v.group.position).addScaledVector(right, 3.2);
    player.pos.y = 0;
    player.vel.set(0, 0, 0);
    player.flying = false;
    player.yaw = v.group.rotation.y;
    player.pitch = 0;
  }
  v.playerDriven = false;
  v.speed = 0;
  if (v.engineLoop) { v.engineLoop.stop(); v.engineLoop = null; }
  player.inVehicle = null;
  ui.vehicleHud.classList.add('hidden');
  weaponViews[currentWeapon].group.visible = true;
  if (forced && player.alive) damagePlayer(32, 'vehicle');
  if (!forced) toast('DISMOUNTED');
}

function updateVehicleDriving(dt, v) {
  if (v.destroyed) return;
  if (v.kind === 'ground') {
    const throttle = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
    const steer = (keys.has('KeyA') ? 1 : 0) - (keys.has('KeyD') ? 1 : 0);
    if (v.maxSpeed > 0) {
      const accel = v.type === 'tank' ? 6 : v.type === 'rocket' || v.type === 'antiair' ? 7 : 11;
      if (throttle) v.speed += throttle * accel * dt;
      else v.speed *= Math.max(0, 1 - dt * 2.0);
      v.speed = clamp(v.speed, -v.maxSpeed * 0.4, v.maxSpeed);
      if (Math.abs(v.speed) > 0.05) {
        v.group.rotation.y += steer * dt * (0.55 + Math.abs(v.speed) * 0.028) * (v.speed < 0 ? -1 : 1);
      }
      const forward = new THREE.Vector3(-Math.sin(v.group.rotation.y), 0, -Math.cos(v.group.rotation.y));
      v.group.position.addScaledVector(forward, v.speed * dt);
      const r = Math.hypot(v.group.position.x, v.group.position.z);
      if (r > 220) { v.group.position.x *= 220 / r; v.group.position.z *= 220 / r; v.speed *= 0.4; }
      for (const w of v.wheels) if (w.userData.front) w.rotation.y = steer * 0.42;
      // weight transfer + body roll
      const frac = Math.min(1, Math.abs(v.speed) / Math.max(1, v.maxSpeed));
      v.group.rotation.z = lerp(v.group.rotation.z, -steer * frac * 0.05, Math.min(1, dt * 4));
      v.group.rotation.x = lerp(v.group.rotation.x, -throttle * frac * 0.012, Math.min(1, dt * 4));
      // dry-season dust kicked up behind the vehicle
      v.dustAcc = (v.dustAcc ?? 0) - dt;
      if (Math.abs(v.speed) > 2.4 && v.dustAcc <= 0) {
        v.dustAcc = v.type === 'tank' ? 0.04 : 0.055;
        const back = new THREE.Vector3(Math.sin(v.group.rotation.y), 0, Math.cos(v.group.rotation.y));
        const base = v.group.position.clone().addScaledVector(back, (v.def.length || 3) * 0.42);
        for (let i = 0; i < 2; i++) {
          const p = base.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.8, 0.12, (Math.random() - 0.5) * 1.8));
          const vel = back.clone().multiplyScalar(0.8 + Math.random() * 1.6);
          vel.y += 0.4 + Math.random() * 0.7;
          vel.x += (Math.random() - 0.5) * 0.8;
          vel.z += (Math.random() - 0.5) * 0.8;
          effects.dustTrail(p, vel, 0.45 + Math.abs(v.speed) * 0.035, 0.9 + Math.random() * 0.7);
        }
      }
    }
  } else if (v.kind === 'air') {
    const throttle = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
    const steer = (keys.has('KeyA') ? 1 : 0) - (keys.has('KeyD') ? 1 : 0);
    const vertical = (keys.has('Space') ? 1 : 0) - (keys.has('KeyC') || keys.has('ShiftLeft') ? 1 : 0);
    v.speed = clamp(v.speed + throttle * 18 * dt, 0, v.maxSpeed);
    if (!throttle) v.speed *= Math.max(0, 1 - dt * 0.4);
    v.group.rotation.y += steer * dt * (v.type === 'jet' ? 0.45 : 0.7);
    const pitchTarget = clamp(vertical * 0.18 - (v.speed / v.maxSpeed) * 0.02, -0.22, 0.22);
    v.group.rotation.x = lerp(v.group.rotation.x, pitchTarget, Math.min(1, dt * 2));
    v.group.rotation.z = lerp(v.group.rotation.z, -steer * 0.22, Math.min(1, dt * 2));
    const forward = new THREE.Vector3(-Math.sin(v.group.rotation.y), 0, -Math.cos(v.group.rotation.y));
    v.group.position.addScaledVector(forward, v.speed * dt);
    v.group.position.y += vertical * dt * 11 + Math.sin(v.group.rotation.x) * v.speed * dt * 0.2;
    v.group.position.y = clamp(v.group.position.y, 2.5, 95);
    const r = Math.hypot(v.group.position.x, v.group.position.z);
    if (r > 230) { v.group.position.x *= 230 / r; v.group.position.z *= 230 / r; }
    // rotor / jet downwash close to the deck
    if (v.group.position.y < 26 && Math.random() < 0.55) {
      const p = v.group.position.clone();
      p.y = 0.08;
      p.x += (Math.random() - 0.5) * 9;
      p.z += (Math.random() - 0.5) * 9;
      const out = new THREE.Vector3(p.x - v.group.position.x, 0.4, p.z - v.group.position.z).normalize().multiplyScalar(3 + Math.random() * 3);
      effects.dustTrail(p, out, 0.8 + Math.random() * 0.9, 1.0 + Math.random() * 0.7);
    }
  }
  const aim = getAimPoint();
  if (v.turret) v.aimAt(aim, dt, 3.0);
  if (player.fireHeld && v.cooldown <= 0) v.fireAt(aim);
}

// ------------------------------------------------------------------
// player update
// ------------------------------------------------------------------
function updatePlayer(dt) {
  if (!player.alive) return;
  player.fireCooldown = Math.max(0, player.fireCooldown - dt);
  player.spreadKick = Math.max(0, player.spreadKick - dt * 0.12);
  player.recoilPitch *= Math.max(0, 1 - dt * 7);
  player.recoilYaw *= Math.max(0, 1 - dt * 7);
  player.landDip = lerp(player.landDip, 0, Math.min(1, dt * 9));
  player.aiming = aimDown && !player.flying;

  if (player.reloadTimer > 0) {
    player.reloadTimer -= dt;
    if (player.reloadTimer <= 0) finishReload();
  }

  if (player.inVehicle) {
    updateVehicleDriving(dt, player.inVehicle);
    if (game.jetLoop) game.jetLoop.update(0);
    return;
  }

  if (player.flying) {
    const forward = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
    const right = new THREE.Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
    const f = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
    const s = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
    const v = (keys.has('Space') ? 1 : 0) - (keys.has('KeyC') || keys.has('ShiftLeft') ? 1 : 0);
    const speed = keys.has('ShiftLeft') ? 20 : 12;
    const move = forward.multiplyScalar(f).addScaledVector(right, s);
    if (move.lengthSq() > 0) move.normalize();
    player.pos.addScaledVector(move, speed * dt);
    player.pos.y += v * 9 * dt;
    player.pos.y = clamp(player.pos.y, 0.2, 85);
    player.stamina = Math.max(0, player.stamina - dt * 7);
    if (player.stamina <= 0) { player.flying = false; toast('JETPACK FUEL EXHAUSTED'); game.jetLoop?.update(0); }
    player.bobPhase += dt * 4;
    player.bob = Math.sin(player.bobPhase) * 0.03;
    if (game.jetLoop) game.jetLoop.update(0.35 + (v > 0 ? 0.65 : 0) + Math.min(0.5, Math.abs(f)));
    if (Math.random() < 0.7) {
      const p = player.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.5, 0.2, (Math.random() - 0.5) * 0.5));
      effects.sprite(p, 0.3 + Math.random() * 0.25, effects.tex.fire, 0xffb060, THREE.AdditiveBlending, 0.18, new THREE.Vector3(0, -4, 0), -2, 0.4, true, 0.8);
    }
  } else {
    const forward = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
    const right = new THREE.Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
    const f = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
    const s = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
    const input = new THREE.Vector3().addScaledVector(forward, f).addScaledVector(right, s);
    if (input.lengthSq() > 0) input.normalize();
    player.sprinting = keys.has('ShiftLeft') && player.stamina > 1 && (f !== 0 || s !== 0);
    const targetSpeed = player.sprinting ? 7.8 : 4.4;
    const accel = player.onGround ? 30 : 8;
    player.vel.x = lerp(player.vel.x, input.x * targetSpeed, Math.min(1, accel * dt));
    player.vel.z = lerp(player.vel.z, input.z * targetSpeed, Math.min(1, accel * dt));
    if (input.lengthSq() === 0 && player.onGround) {
      player.vel.x *= Math.max(0, 1 - dt * 9);
      player.vel.z *= Math.max(0, 1 - dt * 9);
    }
    if (keys.has('Space') && player.onGround) {
      player.vel.y = 5.5; player.onGround = false; audio.thud(0, 0.25);
    }
    player.vel.y -= 18 * dt;
    const fallSpeed = player.vel.y;
    player.pos.addScaledVector(player.vel, dt);
    if (player.pos.y <= 0) {
      if (!player.onGround && fallSpeed < -5) {
        player.landDip = Math.min(0.3, -fallSpeed * 0.022);
        audio.thud(0, 0.22);
      }
      player.pos.y = 0; player.vel.y = 0; player.onGround = true;
    }
    if (player.sprinting) player.stamina = Math.max(0, player.stamina - dt * 9);
    else player.stamina = Math.min(100, player.stamina + dt * 7);
    const moving = Math.hypot(player.vel.x, player.vel.z);
    player.bobPhase += dt * (moving > 0.4 ? (player.sprinting ? 12 : 8) : 2);
    player.bob = Math.sin(player.bobPhase) * (moving > 0.4 ? (player.sprinting ? 0.055 : 0.035) : 0.006);
    player.footTimer -= dt;
    if (moving > 0.8 && player.onGround && player.footTimer <= 0) {
      player.footTimer = player.sprinting ? 0.31 : 0.46;
      audio.thud(0, 0.06);
    }
    // collision with vehicles
    for (const v of game.vehicles) {
      if (v.destroyed) continue;
      const dx = player.pos.x - v.group.position.x;
      const dz = player.pos.z - v.group.position.z;
      const d = Math.hypot(dx, dz);
      const min = (v.kind === 'air' ? 0 : v.def.width * 0.55 + 0.4);
      if (d < min && d > 0.001) {
        player.pos.x = v.group.position.x + (dx / d) * min;
        player.pos.z = v.group.position.z + (dz / d) * min;
      }
    }
    const r = Math.hypot(player.pos.x, player.pos.z);
    if (r > 215) { player.pos.x *= 215 / r; player.pos.z *= 215 / r; }
  }

  if (player.fireHeld && WEAPONS[currentWeapon].auto && !player.reloadTimer) tryPlayerFire(false);
  if (game.jetLoop && !player.flying) game.jetLoop.update(0);
  if (game.time - game.lastDamage > 8 && player.health < player.maxHealth) {
    player.health = Math.min(player.maxHealth, player.health + dt * 5);
  }
  updateWeaponView(dt);
}

function updateWeaponView(dt) {
  const view = weaponViews[currentWeapon];
  for (const k of WEAPON_ORDER) weaponViews[k].group.visible = game.started && player.alive && (k === currentWeapon) && !player.inVehicle && !(k === 'sniper' && player.aiming && aimDown);
  if (player.inVehicle) return;
  const w = WEAPONS[currentWeapon];
  const ads = player.aiming && currentWeapon !== 'sniper';
  const target = ads ? ADS : HIP;
  const targetRot = ads ? ADS_ROT : HIP_ROT;
  const moving = Math.min(1, Math.hypot(player.vel.x, player.vel.z) / 6);
  const bobX = Math.sin(player.bobPhase * 0.5) * 0.006 * moving;
  const bobY = Math.abs(Math.sin(player.bobPhase)) * 0.008 * moving;
  const kick = weaponKick * (currentWeapon === 'sniper' ? 0.08 : 0.045);
  view.group.position.x = lerp(view.group.position.x, target.x + bobX + swayX * 0.5, Math.min(1, dt * 14));
  view.group.position.y = lerp(view.group.position.y, target.y - bobY + swayY * 0.35, Math.min(1, dt * 14));
  view.group.position.z = lerp(view.group.position.z, target.z + kick, Math.min(1, dt * 20));
  view.group.rotation.x = lerp(view.group.rotation.x, targetRot.x + kick * 1.2, Math.min(1, dt * 14));
  view.group.rotation.y = lerp(view.group.rotation.y, targetRot.y - swayX * 0.7, Math.min(1, dt * 14));
  view.group.rotation.z = lerp(view.group.rotation.z, targetRot.z, Math.min(1, dt * 12));
  weaponKick = Math.max(0, weaponKick - dt * 8);
  swayX *= Math.max(0, 1 - dt * 5);
  swayY *= Math.max(0, 1 - dt * 5);
  player.scoped = currentWeapon === 'sniper' && player.aiming;
}

// ------------------------------------------------------------------
// camera
// ------------------------------------------------------------------
const shakeVec = new THREE.Vector3();
function updateCamera(dt) {
  if (!game.started) {
    game.cinematic += dt;
    const a = game.cinematic * 0.09 + 0.4;
    camera.position.set(Math.cos(a) * 9, 8.4 + Math.sin(a * 0.7) * 1.2, 39 + Math.sin(a) * 5);
    camera.lookAt(0, 2.2, 2);
    return;
  }
  let targetFov = 68;
  if (player.inVehicle) {
    const v = player.inVehicle;
    const dist = v.kind === 'air' ? v.def.camDist + 4 : v.def.camDist;
    const h = v.kind === 'air' ? v.def.camHeight + 2 : v.def.camHeight;
    const cy = v.camYaw;
    const cp = v.camPitch;
    camera.position.set(
      v.group.position.x + Math.sin(cy) * dist,
      v.group.position.y + h,
      v.group.position.z + Math.cos(cy) * dist
    );
    const dir = new THREE.Vector3(-Math.sin(cy) * Math.cos(cp), Math.sin(cp), -Math.cos(cy) * Math.cos(cp));
    camera.lookAt(camera.position.clone().addScaledVector(dir, 60));
    targetFov = v.kind === 'air' ? 74 : 66;
  } else {
    camera.position.set(player.pos.x, player.pos.y + player.eyeHeight + player.bob - player.landDip, player.pos.z);
    const breath = Math.sin(game.time * 1.55) * (player.aiming ? 0.00055 : 0.0011);
    const strafe = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
    const lean = -strafe * Math.min(1, Math.hypot(player.vel.x, player.vel.z) / 6) * 0.008;
    camera.rotation.y = player.yaw + player.recoilYaw + Math.sin(game.time * 0.63) * 0.0006;
    camera.rotation.x = player.pitch + player.recoilPitch + breath;
    camera.rotation.z = Math.sin(player.bobPhase * 0.5) * 0.003 + lean;
    targetFov = player.scoped ? 22 : player.aiming ? WEAPONS[currentWeapon].adsFov : player.flying ? 74 : player.sprinting ? 74 : 68;
  }
  if (game.shake > 0.001) {
    const s = game.shake;
    camera.position.x += (Math.random() - 0.5) * s * 0.9;
    camera.position.y += (Math.random() - 0.5) * s * 0.7;
    camera.position.z += (Math.random() - 0.5) * s * 0.9;
    camera.rotation.z += (Math.random() - 0.5) * s * 0.08;
    game.shake *= Math.max(0, 1 - dt * 7);
  }
  if (game.suppress > 0.01) {
    const s = game.suppress;
    camera.rotation.x += (Math.random() - 0.5) * 0.006 * s;
    camera.rotation.y += (Math.random() - 0.5) * 0.005 * s;
    camera.rotation.z += (Math.random() - 0.5) * 0.003 * s;
  }
  if (Math.abs(camera.fov - targetFov) > 0.05) {
    camera.fov = lerp(camera.fov, targetFov, Math.min(1, dt * 10));
    camera.updateProjectionMatrix();
  }
}

// ------------------------------------------------------------------
// HUD
// ------------------------------------------------------------------
let toastTimer = 0;
function toast(text) {
  ui.toast.textContent = text;
  ui.toast.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ui.toast.classList.remove('on'), 2400);
}
let centerTimer = 0;
function centerMsg(text) {
  ui.centerMsg.textContent = text;
  ui.centerMsg.classList.add('on');
  clearTimeout(centerTimer);
  centerTimer = setTimeout(() => ui.centerMsg.classList.remove('on'), 1600);
}
function addKillFeed(who, what, cls = '') {
  const div = document.createElement('div');
  div.className = `kf-item ${cls}`;
  div.innerHTML = who ? `<b>${who}</b> <span class="x">✕</span> ${what}` : what;
  ui.killfeed.appendChild(div);
  while (ui.killfeed.children.length > 6) ui.killfeed.firstChild.remove();
  setTimeout(() => { div.style.opacity = '0'; div.style.transition = 'opacity .4s'; setTimeout(() => div.remove(), 450); }, 4600);
}

Object.assign(game, {
  addKillFeed, damagePlayer, exitVehicle, explode, fireVehicleMG,
  getAimPoint, handleProjectileHit, onAllyKilled, onEnemyKilled,
  raycastSegment, removeRagdoll, spawnProjectile
});
let hitTimer = 0;
function showHitmarker(kill) {
  ui.crosshair.classList.add('hit');
  ui.crosshair.classList.toggle('kill', !!kill);
  clearTimeout(hitTimer);
  hitTimer = setTimeout(() => { ui.crosshair.classList.remove('hit', 'kill'); }, kill ? 180 : 90);
}

function updateWeaponHud() {
  const w = WEAPONS[currentWeapon];
  const a = ammo[currentWeapon];
  ui.weaponName.textContent = w.name;
  ui.weaponClass.textContent = w.cls;
  ui.fireMode.textContent = w.auto ? 'AUTO' : 'SEMI';
  ui.ammoNum.textContent = String(a.mag).padStart(2, '0');
  ui.ammoMax.textContent = `/ ${w.mag}`;
  ui.ammoReserve.textContent = a.reserve;
  ui.weaponHint.textContent = player.reloadTimer > 0 ? 'RELOADING…' : w.hint;
  const pips = Math.min(w.mag, 40);
  let html = '';
  const filled = Math.ceil((a.mag / w.mag) * pips);
  for (let i = 0; i < pips; i++) html += `<i class="${i < filled ? '' : 'empty'}"></i>`;
  ui.ammoPips.innerHTML = html;
}

function updateHUD() {
  const health = Math.max(0, Math.round(player.health));
  const armor = Math.max(0, Math.round(player.armor));
  ui.healthNum.textContent = health;
  ui.armorNum.textContent = armor;
  ui.healthBar.style.width = `${(health / player.maxHealth) * 100}%`;
  ui.armorBar.style.width = `${(armor / player.maxArmor) * 100}%`;
  ui.staminaBar.style.width = `${player.stamina}%`;
  ui.staminaNum.textContent = Math.round(player.stamina);
  ui.healthBar.style.background = health < 35 ? 'linear-gradient(90deg,#e05a3a,#ffb08a)' : '';
  let stance = 'STANDING';
  if (player.inVehicle) stance = `CREW · ${player.inVehicle.name}`;
  else if (player.flying) stance = 'AIRBORNE';
  else if (player.sprinting) stance = 'SPRINTING';
  ui.stance.textContent = stance;
  const speed = player.inVehicle ? Math.abs(player.inVehicle.speed) : Math.hypot(player.vel.x, player.vel.z);
  ui.speed.textContent = `${Math.round(speed * 3.6)} KM/H`;
  ui.slowmoTag.textContent = game.slowmo ? 'SLO-MO ON' : 'SLO-MO OFF';
  ui.slowmoTag.classList.toggle('on', game.slowmo);
  const enemies = game.soldiers.filter(s => s.alive && s.team === 'enemy').length;
  ui.enemyCount.textContent = enemies;
  ui.killCount.textContent = game.kills;
  ui.waveCount.textContent = game.wave;
  ui.playerRole.textContent = player.inVehicle ? `CREW · ${player.inVehicle.name}` : player.flying ? 'COMMANDO · AIRBORNE' : 'COMMANDO · RIFLEMAN';

  if (player.inVehicle) {
    const v = player.inVehicle;
    ui.vehicleHud.classList.remove('hidden');
    ui.vhHull.style.width = `${clamp(v.health / v.maxHealth, 0, 1) * 100}%`;
    const yaw = v.turret ? Math.round(THREE.MathUtils.radToDeg(v.turret.rotation.y)) : 0;
    const elev = v.barrelPivot ? Math.round(THREE.MathUtils.radToDeg(v.barrelPivot.rotation.x)) : 0;
    ui.vhTurret.textContent = `${yaw}°`;
    ui.vhElev.textContent = `${elev}°`;
  } else {
    ui.vehicleHud.classList.add('hidden');
  }

  ui.scope.classList.toggle('on', player.scoped && player.alive && !player.inVehicle);
  ui.crosshair.classList.toggle('scoped', player.scoped && player.alive && !player.inVehicle);
  const spread = 1 + player.spreadKick * 18 + Math.min(0.7, Math.hypot(player.vel.x, player.vel.z) * 0.05);
  ui.crosshair.style.transform = `translate(-50%,-50%) scale(${player.scoped ? 0.1 : spread})`;

  // nearby vehicle hint
  if (!player.inVehicle && player.alive) {
    const v = findNearbyVehicle();
    if (v) {
      ui.reticleHint.textContent = `${isTouch ? 'TAP USE' : 'E'} — ${v.kind === 'air' ? 'TAKE CONTROL' : v.kind === 'static' ? 'CREW WEAPON' : 'ENTER'} ${v.name}`;
      ui.reticleHint.classList.add('on');
    } else ui.reticleHint.classList.remove('on');
  } else ui.reticleHint.classList.remove('on');

  if (player.scoped) {
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const hit = raycastSegment(camera.position, dir, 800, null);
    ui.scopeRange.textContent = hit ? String(Math.round(hit.distance)) : '---';
  }
  drawMinimap();
}

function drawMinimap() {
  const ctx = mmCtx;
  const W = 200, H = 200;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#191c13';
  ctx.fillRect(0, 0, W, H);
  const scale = 0.62;
  const cx = W / 2, cy = H / 2;
  const px = player.inVehicle ? player.inVehicle.group.position.x : player.pos.x;
  const pz = player.inVehicle ? player.inVehicle.group.position.z : player.pos.z;
  const toMap = (x, z) => [cx + (x - px) * scale, cy + (z - pz) * scale];
  // grid
  ctx.strokeStyle = 'rgba(217,185,130,.08)';
  ctx.lineWidth = 1;
  for (let g = -200; g <= 200; g += 40) {
    const [x] = toMap(g, 0);
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    const [, y] = toMap(0, g);
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
  // road
  ctx.strokeStyle = 'rgba(140,135,118,.35)';
  ctx.lineWidth = 5;
  const [rx1, ry1] = toMap(-26, 60);
  const [rx2, ry2] = toMap(-26, -150);
  ctx.beginPath(); ctx.moveTo(rx1, ry1); ctx.lineTo(rx2, ry2); ctx.stroke();
  // FOB
  const [fx, fy] = toMap(0, 3);
  ctx.strokeStyle = 'rgba(159,220,122,.35)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(fx, fy, 16, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(159,220,122,.55)';
  ctx.font = '7px monospace'; ctx.textAlign = 'center';
  ctx.fillText('FOB', fx, fy - 20);
  // camp
  const [kx, ky] = toMap(-55, -80);
  ctx.strokeStyle = 'rgba(255,75,50,.35)';
  ctx.beginPath(); ctx.arc(kx, ky, 14, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(255,75,50,.5)';
  ctx.fillText('HOSTILE', kx, ky - 18);

  // ragdolls
  for (const r of game.ragdolls) {
    const p = r.points.chest.pos;
    const [x, y] = toMap(p.x, p.z);
    if (x < 0 || x > W || y < 0 || y > H) continue;
    ctx.fillStyle = 'rgba(220,210,185,.35)';
    ctx.fillRect(x - 1, y - 1, 2, 2);
  }
  // soldiers
  for (const s of game.soldiers) {
    if (!s.alive) continue;
    const [x, y] = toMap(s.pos.x, s.pos.z);
    if (x < -5 || x > W + 5 || y < -5 || y > H + 5) continue;
    ctx.beginPath();
    ctx.fillStyle = s.team === 'enemy' ? '#ff4b32' : '#78b9e8';
    ctx.arc(x, y, s.team === 'enemy' ? 2.4 : 2.1, 0, Math.PI * 2);
    ctx.fill();
    if (s.team === 'enemy') {
      ctx.strokeStyle = 'rgba(255,75,50,.25)'; ctx.beginPath(); ctx.arc(x, y, 5.5, 0, Math.PI * 2); ctx.stroke();
    }
  }
  // vehicles
  for (const v of game.vehicles) {
    if (v.destroyed) continue;
    const [x, y] = toMap(v.group.position.x, v.group.position.z);
    if (x < -5 || x > W + 5 || y < -5 || y > H + 5) continue;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-v.group.rotation.y);
    ctx.fillStyle = v.kind === 'air' ? 'rgba(120,185,232,.9)' : 'rgba(159,220,122,.9)';
    if (v.kind === 'air') {
      ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(3, 3); ctx.lineTo(-3, 3); ctx.closePath(); ctx.fill();
    } else {
      ctx.fillRect(-2.5, -3.5, 5, 7);
    }
    ctx.restore();
  }
  // player
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-player.yaw);
  ctx.fillStyle = '#f3d9a4';
  ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(5, 5); ctx.lineTo(0, 2); ctx.lineTo(-5, 5); ctx.closePath(); ctx.fill();
  ctx.restore();
  // edge frame
  ctx.strokeStyle = 'rgba(217,185,130,.3)'; ctx.strokeRect(0.5, 0.5, W - 1, H - 1);
  ui.mmCoords.textContent = `${Math.round(px).toString().padStart(3, '0')} / ${Math.round(pz).toString().padStart(3, '0')}`;
}

// ------------------------------------------------------------------
// waves / ambience
// ------------------------------------------------------------------
function updateWaves(dt) {
  game.waveTimer -= dt;
  if (game.waveTimer <= 0) {
    game.wave++;
    game.waveTimer = 34;
    const count = 2 + Math.min(4, Math.floor(game.wave / 2));
    for (let i = 0; i < count; i++) {
      const camp = Math.random() < 0.6;
      const x = camp ? -58 + (Math.random() - 0.5) * 24 : -90 + Math.random() * 180;
      const z = camp ? -78 + (Math.random() - 0.5) * 18 : -100 + Math.random() * 30;
      new Soldier(game, { team: 'enemy', role: Math.random() < 0.12 ? 'sniper' : 'rifleman', pos: new THREE.Vector3(x, 0, z), home: new THREE.Vector3(x, 0, z) });
    }
    centerMsg(`WAVE ${game.wave}`);
    toast(`HOSTILE WAVE ${game.wave} — ${count} CONTACTS`);
    audio.radio('new contacts');
  }
  // keep the field populated
  game.spawnTimer -= dt;
  if (game.spawnTimer <= 0) {
    game.spawnTimer = 13;
    const enemies = game.soldiers.filter(s => s.alive && s.team === 'enemy').length;
    if (enemies < 15) {
      const x = -70 + Math.random() * 140;
      const z = -95 + Math.random() * 35;
      new Soldier(game, { team: 'enemy', role: 'rifleman', pos: new THREE.Vector3(x, 0, z), home: new THREE.Vector3(x, 0, z) });
    }
  }
}

function updateEngineLoops(dt) {
  for (const v of game.vehicles) {
    if (!v.engineLoop) continue;
    const d = camera.position.distanceTo(v.group.position);
    const active = v.playerDriven || (v.kind === 'air' ? d < 260 : d < 110);
    v.engineLoop.update(v.speed, active);
  }
  if (game.jetLoop && player.flying) game.jetLoop.update(0.35 + (keys.has('Space') ? 0.65 : 0));
  else if (game.jetLoop) game.jetLoop.update(0);
}

// ------------------------------------------------------------------
// main update
// ------------------------------------------------------------------
function updateGame(dt, rawDt) {
  game.time += dt;
  world.update(dt, game.time);
  world.followSun?.(player.pos);
  game.suppress = Math.max(0, (game.suppress || 0) - dt * 2.4);
  effects.update(dt);

  for (let i = game.pending.length - 1; i >= 0; i--) {
    game.pending[i].t -= dt;
    if (game.pending[i].t <= 0) {
      const fn = game.pending[i].fn;
      game.pending.splice(i, 1);
      fn();
    }
  }

  if (!game.dead) updatePlayer(dt);
  else {
    player.deathTime += dt;
    if (player.inVehicle) updateVehicleDriving(dt, player.inVehicle);
  }

  for (const s of [...game.soldiers]) s.update(dt, game.time);
  for (const v of [...game.vehicles]) v.update(dt, game.time);
  for (const p of [...game.projectiles]) p.update(dt);

  updateWaves(dt);
  updateEngineLoops(dt);
  updateCamera(rawDt);
  updateHUD();

  // weapon auto fire is also handled in updatePlayer, keep held flag in sync
  if (!mouseDown) player.fireHeld = false;
}

function animate() {
  requestAnimationFrame(animate);
  const raw = Math.min(clock.getDelta(), 0.05);
  if (!game.started) {
    game.cinematic += raw;
    world.update(raw, game.cinematic);
    for (const v of game.vehicles) {
      if (v.turret) v.turret.rotation.y = Math.sin(game.cinematic * 0.18 + v.phase) * 0.5;
    }
    effects.update(raw);
    updateCamera(raw);
    post.render(raw);
    return;
  }
  if (game.armoryOpen) {
    updateCamera(raw);
    updateHUD();
    effects.update(raw * 0.2);
    post.render(raw);
    return;
  }
  const dt = raw * game.timeScale;
  updateGame(dt, raw);
  post.render(raw);
}

const weaponLight = new THREE.PointLight(0xfff0d8, 3.2, 1.7, 2);
weaponLight.position.set(0.35, 0.15, 0.1);
camera.add(weaponLight);

const clock = new THREE.Clock();
updateWeaponHud();
updateHUD();
setTimeout(() => ui.loading.classList.add('done'), 420);
setTimeout(() => ui.loading.remove(), 1000);
animate();

// expose a small debug surface for capture / QA
window.__INFINITY__ = {
  game, player, scene, camera,
  start: startGame,
  spawn: spawnAsset,
  spawnVehicle,
  explode,
  launchRagdoll,
  get state() {
    return {
      started: game.started, dead: game.dead, kills: game.kills, wave: game.wave,
      enemies: game.soldiers.filter(s => s.alive && s.team === 'enemy').length,
      vehicles: game.vehicles.length, ragdolls: game.ragdolls.length,
      pos: player.pos.toArray(), health: player.health, armor: player.armor, weapon: currentWeapon,
      inVehicle: player.inVehicle?.name || null, locked: game.locked
    };
  }
};
