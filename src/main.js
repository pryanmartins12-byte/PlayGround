import * as THREE from 'three';
import { buildWorld } from './world.js';
import { Effects } from './effects.js';
import { Game } from './game.js';
import { sound } from './audio.js';

const canvas = document.getElementById('scene');
const isMobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) || Math.min(innerWidth, innerHeight) < 700;

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
  alpha: false,
  stencil: false
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.6 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 1600);
camera.position.set(0, 12, 34);

const effects = new Effects(scene);
const world = buildWorld(scene, renderer, effects);
const game = new Game({ scene, camera, renderer, world, effects });
game.snapCamera();

window.__game = game;
window.__scene = scene;

const el = {
  menu: document.getElementById('menu'),
  hud: document.getElementById('hud'),
  pause: document.getElementById('pause'),
  dead: document.getElementById('dead'),
  boot: document.getElementById('boot'),
  btnStart: document.getElementById('btn-start'),
  btnPause: document.getElementById('btn-pause'),
  btnResume: document.getElementById('btn-resume'),
  btnRestart: document.getElementById('btn-restart'),
  btnRedeploy: document.getElementById('btn-redeploy'),
  btnSound: document.getElementById('btn-sound'),
  finalScore: document.getElementById('final-score'),
  finalWave: document.getElementById('final-wave'),
  finalKills: document.getElementById('final-kills')
};

function startGame() {
  sound.init();
  el.menu.classList.add('hidden');
  el.dead.classList.add('hidden');
  el.pause.classList.add('hidden');
  el.hud.classList.remove('hidden');
  game.start();
  game.snapCamera();
  last = performance.now();
}

function doPause() {
  if (game.state !== 'playing') return;
  game.pause();
  el.pause.classList.remove('hidden');
  document.exitPointerLock?.();
}

function doResume() {
  if (game.state !== 'paused') return;
  el.pause.classList.add('hidden');
  game.resume();
  last = performance.now();
}

game.onPauseRequest = () => {
  if (game.state === 'playing') doPause();
  else if (game.state === 'paused') doResume();
};

game.onDeath = (stats) => {
  el.finalScore.textContent = stats.score.toLocaleString('en-US');
  el.finalWave.textContent = String(stats.wave).padStart(2, '0');
  el.finalKills.textContent = String(stats.kills);
  el.dead.classList.remove('hidden');
  document.exitPointerLock?.();
};

el.btnStart.addEventListener('click', startGame);
el.btnPause.addEventListener('click', (e) => { e.stopPropagation(); doPause(); });
el.btnResume.addEventListener('click', doResume);
el.btnRestart.addEventListener('click', startGame);
el.btnRedeploy.addEventListener('click', startGame);
el.btnSound.addEventListener('click', (e) => {
  e.stopPropagation();
  sound.init();
  sound.setMuted(!sound.muted);
  el.btnSound.classList.toggle('muted', sound.muted);
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape') {
    if (game.state === 'playing') doPause();
    else if (game.state === 'paused') doResume();
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.state === 'playing') doPause();
});

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  effects.setViewport(canvas.height, camera.fov);
}
window.addEventListener('resize', resize);
resize();

let last = performance.now();
let booted = false;

function tick(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  if (game.state === 'menu') game.updateMenu(dt);
  else if (game.state === 'playing' || game.state === 'dead') game.update(dt);

  effects.setViewport(canvas.height, camera.fov);
  renderer.render(scene, camera);

  if (!booted) {
    booted = true;
    el.boot.classList.add('done');
    setTimeout(() => el.boot.remove(), 900);
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
