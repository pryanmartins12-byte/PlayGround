import * as THREE from 'three';
import { clamp, damp, lerp, rand, randInt, smoothstep } from './util.js';
import { createSoldier, poseSoldier, createJet, createHumvee, createTank } from './models.js';
import { sound } from './audio.js';

const UP = new THREE.Vector3(0, 1, 0);
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const byId = (id) => document.getElementById(id);
const pad2 = (n) => String(n).padStart(2, '0');

function lerpAngle(a, b, t) {
  let d = (b - a + Math.PI) % (Math.PI * 2);
  if (d < 0) d += Math.PI * 2;
  d -= Math.PI;
  return a + d * t;
}

function raySphere(ox, oy, oz, dx, dy, dz, cx, cy, cz, r) {
  const lx = cx - ox, ly = cy - oy, lz = cz - oz;
  const tca = lx * dx + ly * dy + lz * dz;
  if (tca < 0) return -1;
  const d2 = lx * lx + ly * ly + lz * lz - tca * tca;
  const r2 = r * r;
  if (d2 > r2) return -1;
  return tca - Math.sqrt(r2 - d2);
}

// segment vs axis-aligned 2D box, returns t in [0,1] or -1
function rayBox2D(ax, az, bx, bz, minx, minz, maxx, maxz) {
  const dx = bx - ax, dz = bz - az;
  let tmin = 0, tmax = 1;
  if (Math.abs(dx) < 1e-8) {
    if (ax < minx || ax > maxx) return -1;
  } else {
    let t1 = (minx - ax) / dx, t2 = (maxx - ax) / dx;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
    if (tmin > tmax) return -1;
  }
  if (Math.abs(dz) < 1e-8) {
    if (az < minz || az > maxz) return -1;
  } else {
    let t1 = (minz - az) / dz, t2 = (maxz - az) / dz;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
    if (tmin > tmax) return -1;
  }
  return tmin;
}

function markerTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 40;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 64, 40);
  g.shadowColor = 'rgba(255,40,20,.9)'; g.shadowBlur = 10;
  g.fillStyle = 'rgba(255,64,38,.95)';
  g.beginPath(); g.moveTo(32, 34); g.lineTo(20, 12); g.lineTo(26, 12); g.lineTo(32, 22); g.lineTo(38, 12); g.lineTo(44, 12); g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,190,150,.9)'; g.fillRect(30, 2, 4, 8);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function flashTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(.3, 'rgba(255,200,120,.9)'); grd.addColorStop(1, 'rgba(255,120,40,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Game {
  constructor({ scene, camera, renderer, world, effects }) {
    this.scene = scene;
    this.camera = camera;
    this.renderer = renderer;
    this.world = world;
    this.effects = effects;
    this.state = 'menu';
    this.time = 0;
    this.menuTime = 0;
    this.score = 0;
    this.kills = 0;
    this.wave = 0;
    this.onDeath = null;
    this.onPauseRequest = null;

    this.weapons = [
      { id: 'rifle', name: 'M4A1 CARBINE', magSize: 30, mag: 30, rpm: 700, damage: 26, reload: 1.9, auto: true },
      { id: 'rpg', name: 'AT4 ROCKET', magSize: 1, mag: 1, rpm: 50, damage: 200, reload: 3.1, auto: false },
      { id: 'grenade', name: 'M67 FRAG', magSize: 3, mag: 3, rpm: 40, damage: 130, reload: 1, auto: false }
    ];
    this.weaponIndex = 0;
    this.nextFire = 0;
    this.reloading = false;
    this.reloadT = 0;
    this.grenades = 3;
    this.grenadeRecharge = 0;
    this.grenadeThrowCd = 0;

    this.player = {
      pos: V3(0, 0, 10), vel: V3(), health: 100, maxHealth: 100, stamina: 100,
      jumpY: 0, vy: 0, onGround: true, dead: false, deathT: 0,
      lastDamage: -99, lastShot: -99, recoil: 0, phase: 0, modelYaw: Math.PI, sprinting: false
    };
    this.playerGroup = createSoldier({ player: true });
    this.playerGroup.position.copy(this.player.pos);
    this.playerGroup.rotation.y = Math.PI;
    this.playerParts = this.playerGroup.userData.parts;
    scene.add(this.playerGroup);

    this.cameraYaw = 0;
    this.cameraPitch = -0.07;
    this.moveInput = { x: 0, y: 0 };
    this.keys = {};
    this.firing = false;
    this.aimHeld = false;
    this.pointer = { active: false, id: null, x: 0, y: 0 };
    this.lookSens = 0.0022;
    this.hitFlashTimer = 0;

    this.enemies = [];
    this.allies = [];
    this.projectiles = [];
    this.jets = [];
    this.timers = [];
    this.wrecks = [];
    this.waveQueue = [];
    this.waveActive = false;
    this.waveClock = 0;
    this.waveDelay = 0;
    this.waveClearing = false;
    this.artyCd = 0;
    this.airCd = 0;
    this.artyBusy = 0;
    this.artyMark = null;
    this.artyMarkT = 0;
    this.stats = { shots: 0, hits: 0 };
    this.menuJetTimer = 5;
    this.lastMap = 0;
    this.lastHud = 0;

    this.markerMat = new THREE.SpriteMaterial({ map: markerTexture(), transparent: true, depthWrite: false, depthTest: true, opacity: .9 });

    // artillery target marker
    const mark = new THREE.Group();
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffb454, transparent: true, opacity: .85, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    const r1 = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.7, 32), ringMat);
    r1.rotation.x = -Math.PI / 2; r1.position.y = .1; mark.add(r1);
    const r2 = new THREE.Mesh(new THREE.RingGeometry(2.6, 2.8, 32), ringMat.clone());
    r2.rotation.x = -Math.PI / 2; r2.position.y = .1; mark.add(r2);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 30, 6, 1, true), new THREE.MeshBasicMaterial({ color: 0xffb454, transparent: true, opacity: .22, blending: THREE.AdditiveBlending, depthWrite: false }));
    beam.position.y = 15; mark.add(beam);
    mark.visible = false; scene.add(mark);
    this.targetMarker = mark;
    this.targetRings = [r1, r2];

    this.el = {
      hud: byId('hud'), menu: byId('menu'), score: byId('score'), wave: byId('wave-label'),
      objective: byId('objective'), hpBar: byId('hp-bar'), hpNum: byId('hp-num'),
      stBar: byId('st-bar'), stNum: byId('st-num'), ammo: byId('ammo'), ammoMax: byId('ammo-max'),
      ammoRow: byId('ammo-row'), weaponName: byId('weapon-name'), hostiles: byId('hostiles'),
      reloadHint: byId('reload-hint'), banner: byId('banner'), bannerTitle: byId('banner-title'),
      bannerSub: byId('banner-sub'), killfeed: byId('killfeed'), toast: byId('toast'),
      damage: byId('damage'), lowhp: byId('lowhp'), crosshair: byId('crosshair'),
      hitmarker: byId('hitmarker'), artyBtn: byId('btn-arty'), airBtn: byId('btn-air'),
      artyCd: document.querySelector('#btn-arty .cd'), airCd: document.querySelector('#btn-air .cd'),
      minimap: byId('minimap'), joystick: byId('joystick'), stick: byId('stick'),
      aimBtn: byId('btn-aim'), fireBtn: byId('btn-fire')
    };
    this.mapCtx = this.el.minimap.getContext('2d');

    this.createAllies();
    this.setupDefenders();
    this.bindInput();
    this.updateWeaponVisual();
    this.updateHUD(true);
  }

  /* ------------------------------ lifecycle ------------------------------ */

  start() {
    this.reset();
    this.state = 'playing';
    this.el.hud.classList.remove('hidden');
    sound.init();
    sound.ui();
    this.spawnWave(1);
    this.updateHUD(true);
  }

  reset() {
    for (const e of this.enemies) this.scene.remove(e.group);
    this.enemies.length = 0;
    for (const p of this.projectiles) this.scene.remove(p.mesh);
    this.projectiles.length = 0;
    for (const j of this.jets) this.scene.remove(j.group);
    this.jets.length = 0;
    this.timers.length = 0;
    this.wrecks.length = 0;
    this.waveQueue.length = 0;
    this.waveActive = false;
    this.waveDelay = 0;
    this.waveClearing = false;
    this.waveClock = 0;
    this.score = 0; this.kills = 0; this.wave = 0;
    this.stats.shots = 0; this.stats.hits = 0;
    this.time = 0;
    this.artyCd = 0; this.airCd = 0; this.artyBusy = 0;
    this.world.artyBusy = 0;
    this.targetMarker.visible = false;
    this.artyMarkT = 0;

    const p = this.player;
    p.pos.set(0, 0, 10); p.vel.set(0, 0, 0); p.health = 100; p.stamina = 100;
    p.jumpY = 0; p.vy = 0; p.onGround = true; p.dead = false; p.deathT = 0;
    p.lastDamage = -99; p.lastShot = -99; p.recoil = 0; p.phase = 0; p.modelYaw = Math.PI;
    this.cameraYaw = 0; this.cameraPitch = -0.07;
    this.playerGroup.visible = true;
    this.playerGroup.position.copy(p.pos);
    this.playerGroup.rotation.y = Math.PI;
    this.playerParts.body.rotation.set(0, 0, 0);
    this.playerParts.body.position.y = 0;

    this.weapons.forEach(w => { w.mag = w.magSize; });
    this.weaponIndex = 0; this.nextFire = 0; this.reloading = false; this.reloadT = 0;
    this.grenades = 3; this.grenadeRecharge = 0; this.grenadeThrowCd = 0;
    this.firing = false; this.aimHeld = false;
    this.moveInput.x = 0; this.moveInput.y = 0;
    this.el.joystick && (this.el.stick.style.transform = '');

    for (const a of this.allies) this.resetAlly(a);
    this.updateWeaponVisual();
    this.el.lowhp.classList.remove('on');
    this.el.damage.style.opacity = 0;
    this.updateHUD(true);
  }

  pause() { if (this.state === 'playing') { this.state = 'paused'; this.firing = false; this.aimHeld = false; } }
  resume() { if (this.state === 'paused') { this.state = 'playing'; sound.init(); } }

  /* ------------------------------- allies -------------------------------- */

  createAllies() {
    const homes = [[0, -15], [7, -17], [-10, 2], [13, 8], [-4, 4]];
    for (let i = 0; i < homes.length; i++) {
      const group = createSoldier({});
      group.position.set(homes[i][0], 0, homes[i][1]);
      group.rotation.y = Math.PI;
      this.scene.add(group);
      this.allies.push({
        group, parts: group.userData.parts, hp: 100, maxHp: 100, dead: false, deadT: 0,
        home: V3(homes[i][0], 0, homes[i][1]), fireCd: rand(.6, 2), burst: 0, burstT: 0,
        phase: rand(0, 6), modelYaw: Math.PI, recoil: 0
      });
    }
  }

  resetAlly(a) {
    a.hp = a.maxHp; a.dead = false; a.deadT = 0; a.fireCd = rand(.5, 2);
    a.group.visible = true;
    a.group.position.copy(a.home);
    a.group.position.y = 0;
    a.group.rotation.y = Math.PI;
    a.parts.body.rotation.set(0, 0, 0);
    a.parts.body.position.y = 0;
    a.parts.rifle.visible = true;
    a.parts.launcher.visible = false;
    a.modelYaw = Math.PI;
  }

  setupDefenders() {
    const tank = this.world.friendlyTank;
    const humvee = this.world.friendlyHumvee;
    this.defTank = { group: tank, parts: tank.userData.parts, fireCd: 3.5, recoil: 0, turretYaw: 0 };
    this.defHumvee = { group: humvee, parts: humvee.userData.parts, fireCd: 2.5, burst: 0, burstT: 0, turretYaw: 0 };
  }

  /* -------------------------------- input -------------------------------- */

  bindInput() {
    const canvas = this.renderer.domElement;
    this.aimButton = false; this.aimMouse = false; this.aimKey = false;
    this.fireButton = false; this.fireMouse = false;
    this.joystickId = null;

    const stick = this.el.stick, joy = this.el.joystick;
    const joyMove = (e) => {
      const r = joy.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      let dx = e.clientX - cx, dy = e.clientY - cy;
      const max = r.width * .34;
      const len = Math.hypot(dx, dy);
      if (len > max) { dx *= max / len; dy *= max / len; }
      this.moveInput.x = dx / max;
      this.moveInput.y = -dy / max;
      stick.style.transform = `translate(${dx}px,${dy}px)`;
    };
    const safeCapture = (el, pointerId) => {
      try {
        if (el?.setPointerCapture && el.isConnected) el.setPointerCapture(pointerId);
      } catch (_) {
        // Synthetic or cancelled pointers may not be capturable; window listeners remain the fallback.
      }
    };

    if (joy) {
      joy.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        this.joystickId = e.pointerId;
        safeCapture(joy, e.pointerId);
        joyMove(e);
      });
      joy.addEventListener('pointermove', (e) => { if (e.pointerId === this.joystickId) joyMove(e); });
      const end = (e) => {
        if (e.pointerId !== this.joystickId) return;
        this.joystickId = null; this.moveInput.x = 0; this.moveInput.y = 0;
        stick.style.transform = '';
      };
      joy.addEventListener('pointerup', end);
      joy.addEventListener('pointercancel', end);
      joy.addEventListener('lostpointercapture', end);
    }

    canvas.addEventListener('pointerdown', (e) => {
      if (this.state !== 'playing' || this.player.dead) return;
      if (e.pointerType === 'mouse') {
        if (document.pointerLockElement !== canvas) {
          canvas.requestPointerLock?.();
          this.pointer.active = true; this.pointer.id = e.pointerId;
          this.pointer.x = e.clientX; this.pointer.y = e.clientY;
          return;
        }
        if (e.button === 0) { this.fireMouse = true; this.tryFire(); }
        if (e.button === 2) this.aimMouse = true;
      } else {
        this.pointer.active = true; this.pointer.id = e.pointerId;
        this.pointer.x = e.clientX; this.pointer.y = e.clientY;
        safeCapture(canvas, e.pointerId);
      }
    });

    window.addEventListener('pointermove', (e) => {
      if (this.state !== 'playing' || this.player.dead) return;
      if (document.pointerLockElement === canvas) {
        const sens = this.lookSens * (this.aimHeld ? .72 : 1);
        this.cameraYaw -= (e.movementX || 0) * sens;
        this.cameraPitch = clamp(this.cameraPitch - (e.movementY || 0) * sens, -0.95, 0.26);
        return;
      }
      if (e.pointerId !== this.pointer.id || !this.pointer.active) return;
      const dx = e.clientX - this.pointer.x, dy = e.clientY - this.pointer.y;
      this.pointer.x = e.clientX; this.pointer.y = e.clientY;
      const sens = (e.pointerType === 'mouse' ? .0026 : .0036) * (this.aimHeld ? .8 : 1);
      this.cameraYaw -= dx * sens;
      this.cameraPitch = clamp(this.cameraPitch - dy * sens, -0.95, 0.26);
    });

    const pointerEnd = (e) => {
      if (e.pointerId === this.pointer.id) { this.pointer.active = false; this.pointer.id = null; }
      if (e.pointerType === 'mouse') { this.fireMouse = false; this.aimMouse = false; }
    };
    window.addEventListener('pointerup', pointerEnd);
    window.addEventListener('pointercancel', pointerEnd);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    const hold = (el, on, off) => {
      if (!el) return;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        safeCapture(el, e.pointerId);
        on();
      });
      const up = (e) => { e.preventDefault(); e.stopPropagation(); off(); };
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('lostpointercapture', () => off());
    };

    hold(this.el.fireBtn, () => { this.fireButton = true; this.tryFire(); }, () => { this.fireButton = false; });
    hold(this.el.aimBtn, () => { this.aimButton = true; this.el.aimBtn.classList.add('active'); }, () => { this.aimButton = false; this.el.aimBtn.classList.remove('active'); });
    const tap = (el, fn) => {
      if (!el) return;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        fn();
      });
    };
    tap(byId('btn-reload'), () => this.reload());
    tap(byId('btn-swap'), () => this.cycleWeapon());
    tap(byId('btn-grenade'), () => this.throwGrenade());
    tap(byId('btn-jump'), () => this.jump());
    tap(byId('btn-arty'), () => this.callArtillery());
    tap(byId('btn-air'), () => this.callAirstrike());

    window.addEventListener('keydown', (e) => {
      if (e.repeat) { if (['Space', 'KeyR', 'KeyG', 'KeyQ', 'KeyE', 'Digit1', 'Digit2', 'Digit3'].includes(e.code)) e.preventDefault(); return; }
      this.keys[e.code] = true;
      if (this.state !== 'playing') {
        if (e.code === 'Escape') this.onPauseRequest?.();
        return;
      }
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (e.code === 'Space') this.jump();
      if (e.code === 'KeyR') this.reload();
      if (e.code === 'KeyG') this.throwGrenade();
      if (e.code === 'KeyQ') this.callArtillery();
      if (e.code === 'KeyE') this.callAirstrike();
      if (e.code === 'Digit1') this.selectWeapon(0);
      if (e.code === 'Digit2') this.selectWeapon(1);
      if (e.code === 'Digit3') this.selectWeapon(2);
      if (e.code === 'KeyF') this.aimKey = true;
      if (e.code === 'Escape') this.onPauseRequest?.();
    });
    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
      if (e.code === 'KeyF') this.aimKey = false;
    });
    window.addEventListener('blur', () => { this.keys = {}; this.fireButton = false; this.fireMouse = false; this.aimButton = false; this.aimMouse = false; this.aimKey = false; });
  }

  jump() {
    if (this.state !== 'playing' || this.player.dead) return;
    if (this.player.onGround) {
      this.player.vy = 7.4;
      this.player.onGround = false;
      sound.ui();
    }
  }

  /* ------------------------------- weapons ------------------------------- */

  getMuzzlePos() {
    const part = this.weapons[this.weaponIndex].id === 'rpg' ? this.playerParts.launcherMuzzle : this.playerParts.muzzle;
    return part.getWorldPosition(new THREE.Vector3());
  }

  getViewDir() {
    const cp = Math.cos(this.cameraPitch);
    return V3(-Math.sin(this.cameraYaw) * cp, Math.sin(this.cameraPitch), -Math.cos(this.cameraYaw) * cp);
  }

  updateWeaponVisual() {
    const id = this.weapons[this.weaponIndex].id;
    this.playerParts.rifle.visible = id === 'rifle';
    this.playerParts.launcher.visible = id === 'rpg';
  }

  cycleWeapon() {
    if (this.state !== 'playing') return;
    this.selectWeapon((this.weaponIndex + 1) % 3);
  }

  selectWeapon(i) {
    if (this.state !== 'playing' || this.player.dead) return;
    if (i === this.weaponIndex) return;
    this.weaponIndex = i;
    this.reloading = false;
    this.updateWeaponVisual();
    this.updateAmmoUI();
    sound.ui();
  }

  reload() {
    if (this.state !== 'playing' || this.player.dead) return;
    const w = this.weapons[this.weaponIndex];
    if (w.id === 'grenade') return;
    if (this.reloading || w.mag >= w.magSize) return;
    this.reloading = true;
    this.reloadT = w.reload;
    this.el.reloadHint.textContent = 'RELOADING';
    sound.reload();
  }

  updateWeapons(dt) {
    const w = this.weapons[this.weaponIndex];
    if (this.reloading) {
      this.reloadT -= dt;
      if (this.reloadT <= 0) {
        this.reloading = false;
        w.mag = w.magSize;
        this.el.reloadHint.textContent = '';
        this.updateAmmoUI();
      }
    }
    if (this.grenades < 3) {
      this.grenadeRecharge -= dt;
      if (this.grenadeRecharge <= 0) {
        this.grenades++;
        this.grenadeRecharge = 8;
        this.updateAmmoUI();
      }
    }
    this.artyCd = Math.max(0, this.artyCd - dt);
    this.airCd = Math.max(0, this.airCd - dt);
    if (this.artyBusy > 0) {
      this.artyBusy = Math.max(0, this.artyBusy - dt);
      this.world.artyBusy = this.artyBusy;
      const rack = this.world.artillery.userData.parts.rack;
      rack.rotation.x = damp(rack.rotation.x, -0.72, 3, dt);
      if (this.artyBusy <= 0) this.world.artyBusy = 0;
    }
    if (this.artyMarkT > 0) {
      this.artyMarkT -= dt;
      this.targetMarker.visible = this.artyMarkT > 0;
      const pulse = 1 + Math.sin(this.time * 6) * .06;
      this.targetRings[0].scale.setScalar(pulse);
      this.targetRings[1].scale.setScalar(1 + Math.sin(this.time * 3) * .08);
      this.targetMarker.rotation.y += dt * .4;
    }
    // ability buttons
    const setAbility = (btn, cdEl, cd, max) => {
      if (!btn) return;
      const ready = cd <= 0;
      btn.classList.toggle('ready', ready);
      if (cdEl) {
        const frac = clamp(cd / max, 0, 1);
        cdEl.style.transform = `scaleY(${frac})`;
        cdEl.textContent = ready ? '' : Math.ceil(cd);
        cdEl.style.display = ready ? 'none' : 'flex';
      }
    };
    setAbility(this.el.artyBtn, this.el.artyCd, this.artyCd, 32);
    setAbility(this.el.airBtn, this.el.airCd, this.airCd, 48);
  }

  updateAmmoUI() {
    const w = this.weapons[this.weaponIndex];
    const count = w.id === 'grenade' ? this.grenades : w.mag;
    this.el.ammo.textContent = count;
    this.el.ammoMax.textContent = '/ ' + (w.id === 'grenade' ? 3 : w.magSize);
    this.el.weaponName.textContent = w.name;
    this.el.ammoRow.classList.toggle('empty', count <= 0);
    if (w.id === 'grenade') this.el.reloadHint.textContent = this.grenades < 3 ? 'RECHARGING' : '';
  }

  tryFire() {
    if (this.state !== 'playing' || this.player.dead) return;
    if (this.time < this.nextFire) return;
    const w = this.weapons[this.weaponIndex];
    if (w.id === 'grenade') { this.throwGrenade(); return; }
    if (this.reloading) return;
    if (w.mag <= 0) { this.reload(); return; }
    w.mag--;
    this.nextFire = this.time + 60 / w.rpm;
    this.player.lastShot = this.time;
    this.player.recoil = Math.min(1, this.player.recoil + .55);
    this.stats.shots++;
    this.cameraPitch = clamp(this.cameraPitch + (w.id === 'rifle' ? .0032 : .012), -.95, .26);
    if (w.id === 'rifle') this.fireRifle(w);
    else this.fireRocket(w);
    this.updateAmmoUI();
    if (w.mag <= 0) this.reload();
  }

  fireRifle(w) {
    const origin = this.camera.position.clone();
    let dir = this.getViewDir();
    dir = this.assistAim(origin, dir);
    const spread = (this.aimHeld ? .0035 : .011) + (this.player.sprinting ? .012 : 0);
    dir.x += rand(-spread, spread); dir.y += rand(-spread, spread); dir.z += rand(-spread, spread);
    dir.normalize();
    const muzzle = this.getMuzzlePos();
    const hit = this.castRay(origin, dir, 240);
    this.effects.muzzleFlash(muzzle, .52);
    this.effects.tracer(muzzle, hit.point, 0xffd8a2);
    this.effects.addShake(.055);
    sound.shot();
    this.applyHit(hit, w.damage, 7);
  }

  fireRocket(w) {
    const origin = this.camera.position.clone();
    let dir = this.assistAim(origin, this.getViewDir());
    const muzzle = this.getMuzzlePos();
    const mesh = this.makeRocketMesh(0.09, 0.8, 0x6d6a52);
    mesh.position.copy(muzzle);
    mesh.lookAt(muzzle.clone().add(dir));
    this.scene.add(mesh);
    this.projectiles.push({
      type: 'playerRocket', mesh, pos: muzzle.clone(), vel: dir.clone().multiplyScalar(74),
      life: 4, damage: w.damage, radius: 7.5, trailT: 0
    });
    this.effects.muzzleFlash(muzzle, 1.15);
    this.effects.smokePuff(muzzle.clone().addScaledVector(dir, -.4), { size: .7, life: 1.4, alpha: .5, rise: .6 });
    this.effects.addShake(.16);
    sound.rocketLaunch();
  }

  throwGrenade() {
    if (this.state !== 'playing' || this.player.dead) return;
    if (this.time < this.grenadeThrowCd || this.grenades <= 0) return;
    this.grenades--;
    this.grenadeThrowCd = this.time + .75;
    if (this.grenadeRecharge <= 0) this.grenadeRecharge = 8;
    const dir = this.getViewDir();
    const start = this.player.pos.clone().add(V3(0, 1.5, 0)).addScaledVector(dir, .55);
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(.11, 8, 6), new THREE.MeshStandardMaterial({ color: 0x3c4630, roughness: .6, metalness: .3 }));
    mesh.castShadow = true;
    mesh.position.copy(start);
    this.scene.add(mesh);
    this.projectiles.push({
      type: 'grenade', mesh, pos: start.clone(),
      vel: dir.clone().multiplyScalar(16).add(V3(0, 4.2, 0)),
      life: 2.5, damage: 135, radius: 8, trailT: 0, bounces: 0
    });
    this.player.lastShot = this.time;
    this.updateAmmoUI();
    sound.ui();
  }

  assistAim(origin, dir) {
    let bestDot = Math.cos(4.2 * Math.PI / 180);
    let best = null;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const cp = e.type === 'soldier'
        ? V3(e.group.position.x, e.group.position.y + 1.15, e.group.position.z)
        : V3(e.group.position.x, e.group.position.y + 1.4, e.group.position.z);
      const to = cp.sub(origin);
      const d = to.length();
      if (d > 160 || d < 1) continue;
      to.divideScalar(d);
      const dot = to.dot(dir);
      if (dot > bestDot) { bestDot = dot; best = cp; }
    }
    if (best) return best.sub(origin).normalize();
    return dir;
  }

  castRay(origin, dir, maxDist = 240) {
    let best = { t: maxDist, type: 'none', entity: null, part: null, point: origin.clone().addScaledVector(dir, maxDist) };
    const check = (t, type, entity = null, part = null) => {
      if (t > .05 && t < best.t) {
        best = { t, type, entity, part, point: origin.clone().addScaledVector(dir, t) };
      }
    };
    if (dir.y < -1e-4) {
      const t = (0.05 - origin.y) / dir.y;
      if (t > 0) check(t, 'ground');
    }
    for (const b of this.world.blockers) {
      const t = rayBox2D(origin.x, origin.z, origin.x + dir.x * maxDist, origin.z + dir.z * maxDist, b.min.x - .05, b.min.z - .05, b.max.x + .05, b.max.z + .05);
      if (t >= 0 && t <= 1) {
        const tt = t * maxDist;
        const y = origin.y + dir.y * tt;
        if (y > .1 && y < 2.5) check(tt, 'blocker');
      }
    }
    for (const e of this.enemies) {
      if (e.dead) continue;
      const gp = e.group.position;
      if (e.type === 'soldier') {
        const th = raySphere(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, gp.x, gp.y + 1.64, gp.z, .23);
        if (th > 0) check(th, 'soldier', e, 'head');
        const tb = raySphere(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, gp.x, gp.y + 1.12, gp.z, .46);
        if (tb > 0) check(tb, 'soldier', e, 'body');
      } else {
        const r = e.type === 'tank' ? 2.6 : 1.7;
        const t = raySphere(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, gp.x, gp.y + 1.2, gp.z, r);
        if (t > 0) check(t, 'vehicle', e, 'body');
      }
    }
    return best;
  }

  applyHit(hit, damage, vehicleDamage) {
    if (hit.type === 'soldier') {
      const head = hit.part === 'head';
      this.damageEnemy(hit.entity, head ? damage * 2.6 : damage, head);
      this.stats.hits++;
      this.hitmarker(head);
      this.effects.impact(hit.point, 0x6b3020, 5, .8);
    } else if (hit.type === 'vehicle') {
      this.damageEnemy(hit.entity, vehicleDamage, false);
      this.stats.hits++;
      this.hitmarker(false);
      this.effects.sparks(hit.point, 0xffcf7a, 8, 1);
    } else if (hit.type === 'ground') {
      this.effects.impact(hit.point, 0xc9b18a, 4, .7);
    } else if (hit.type === 'blocker') {
      this.effects.impact(hit.point, 0xb8a88a, 3, .5);
    }
  }

  hitmarker(head) {
    this.el.hitmarker.classList.remove('show');
    void this.el.hitmarker.offsetWidth;
    this.el.hitmarker.classList.add('show');
    this.el.hitmarker.style.filter = head ? 'drop-shadow(0 0 4px #ff4a35)' : '';
    sound.hitmarker(head);
  }

  makeRocketMesh(r, len, color) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), new THREE.MeshStandardMaterial({ color, roughness: .5, metalness: .4 }));
    body.rotation.x = Math.PI / 2; g.add(body);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(r, len * .35, 8), new THREE.MeshStandardMaterial({ color: 0x8a7a5a, roughness: .5, metalness: .4 }));
    nose.rotation.x = Math.PI / 2; nose.position.z = len / 2 + len * .16; g.add(nose);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTexture(), color: 0xffb060, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .9 }));
    glow.scale.setScalar(.9); glow.position.z = -len / 2 - .1; g.add(glow);
    return g;
  }

  /* -------------------------------- player ------------------------------- */

  updatePlayer(dt) {
    const p = this.player;
    if (p.dead) {
      p.deathT += dt;
      poseSoldier(this.playerParts, { dead: Math.min(1, p.deathT / .8), time: this.time });
      return;
    }
    this.aimHeld = this.aimButton || this.aimMouse || this.aimKey;
    const wantFire = this.fireButton || this.fireMouse;
    this.firing = wantFire;

    let mx = this.moveInput.x, mz = this.moveInput.y;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) mx += 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) mx -= 1;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) mz += 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) mz -= 1;
    const mag = Math.hypot(mx, mz);
    if (mag > 1) { mx /= mag; mz /= mag; }
    const magN = Math.min(1, mag);
    const sprint = (this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.moveInput.y > .92) && magN > .15 && p.stamina > 2;
    p.sprinting = sprint;

    const speed = (this.aimHeld ? 2.9 : 5.3) * (sprint ? 1.52 : 1) * (this.reloading ? .9 : 1);
    const forward = V3(-Math.sin(this.cameraYaw), 0, -Math.cos(this.cameraYaw));
    const right = V3(Math.cos(this.cameraYaw), 0, -Math.sin(this.cameraYaw));
    const dir = forward.multiplyScalar(mz).add(right.multiplyScalar(mx));
    if (dir.lengthSq() > 1) dir.normalize();
    p.vel.x = damp(p.vel.x, dir.x * speed, 11, dt);
    p.vel.z = damp(p.vel.z, dir.z * speed, 11, dt);
    p.pos.x += p.vel.x * dt;
    p.pos.z += p.vel.z * dt;
    this.resolveCollisions(p.pos, .45);

    const r = Math.hypot(p.pos.x, p.pos.z);
    if (r > 108) { p.pos.x *= 108 / r; p.pos.z *= 108 / r; }

    if (!p.onGround) {
      p.jumpY += p.vy * dt;
      p.vy -= 26 * dt;
      if (p.jumpY <= 0) { p.jumpY = 0; p.vy = 0; p.onGround = true; }
    }
    p.pos.y = this.world.heightAt(p.pos.x, p.pos.z) + p.jumpY;

    if (sprint && magN > .1) p.stamina = Math.max(0, p.stamina - 19 * dt);
    else p.stamina = Math.min(100, p.stamina + 13 * dt);
    if (this.time - p.lastDamage > 5 && p.health < p.maxHealth) p.health = Math.min(p.maxHealth, p.health + 8 * dt);

    const speedNow = Math.hypot(p.vel.x, p.vel.z);
    const moving = speedNow > .5;
    if (moving) p.phase += speedNow * dt * 2.1;
    let faceYaw = this.cameraYaw + Math.PI;
    if (moving && !this.aimHeld) faceYaw = Math.atan2(p.vel.x, p.vel.z);
    p.modelYaw = lerpAngle(p.modelYaw, faceYaw, 1 - Math.exp(-dt * 13));
    this.playerGroup.position.copy(p.pos);
    this.playerGroup.rotation.y = p.modelYaw;
    poseSoldier(this.playerParts, {
      phase: p.phase, speed: moving ? speedNow : 0, aiming: this.aimHeld || this.time - p.lastShot < .5,
      recoil: p.recoil, time: this.time, firing: this.firing
    });
    p.recoil = Math.max(0, p.recoil - dt * 5);

    if (sprint && moving && Math.random() < dt * 12) {
      this.effects.smokePuff(V3(p.pos.x + rand(-.35, .35), p.pos.y + .04, p.pos.z + rand(-.35, .35)), { size: .25, life: .8, alpha: .3, rise: .3 });
    }

    this.updateWeapons(dt);
    if (wantFire) this.tryFire();

    if (p.health < 35) this.el.lowhp.classList.add('on'); else this.el.lowhp.classList.remove('on');
  }

  resolveCollisions(pos, radius) {
    for (const c of this.world.colliders) {
      const cx = clamp(pos.x, c.min.x, c.max.x);
      const cz = clamp(pos.z, c.min.z, c.max.z);
      let dx = pos.x - cx, dz = pos.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= radius * radius) continue;
      if (d2 > 1e-6) {
        const d = Math.sqrt(d2);
        pos.x = cx + (dx / d) * radius;
        pos.z = cz + (dz / d) * radius;
      } else {
        const dl = pos.x - c.min.x, dr = c.max.x - pos.x;
        const dtp = pos.z - c.min.z, db = c.max.z - pos.z;
        const m = Math.min(dl, dr, dtp, db);
        if (m === dl) pos.x = c.min.x - radius;
        else if (m === dr) pos.x = c.max.x + radius;
        else if (m === dtp) pos.z = c.min.z - radius;
        else pos.z = c.max.z + radius;
      }
    }
  }

  /* -------------------------------- camera ------------------------------- */

  snapCamera() {
    const p = this.player;
    const dir = this.getViewDir();
    const right = V3(Math.cos(this.cameraYaw), 0, -Math.sin(this.cameraYaw));
    const pivot = V3(p.pos.x, p.pos.y + 1.72, p.pos.z).addScaledVector(right, .78);
    this.camera.position.copy(pivot).addScaledVector(dir, -6.4).add(V3(0, .32, 0));
    this.camera.lookAt(this.camera.position.clone().addScaledVector(dir, 30));
  }

  updateCamera(dt) {
    const p = this.player;
    const aim = this.aimHeld && !p.dead;
    const targetFov = aim ? 41 : 58;
    if (Math.abs(this.camera.fov - targetFov) > .05) {
      this.camera.fov = damp(this.camera.fov, targetFov, 9, dt);
      this.camera.updateProjectionMatrix();
    }
    const dir = this.getViewDir();
    const right = V3(Math.cos(this.cameraYaw), 0, -Math.sin(this.cameraYaw));
    const shoulder = aim ? .58 : .78;
    const pivot = V3(p.pos.x, p.pos.y + (aim ? 1.76 : 1.72), p.pos.z).addScaledVector(right, shoulder);
    const dist = aim ? 3.3 : 6.4;
    let desired = pivot.clone().addScaledVector(dir, -dist).add(V3(0, aim ? .16 : .32, 0));
    desired = this.collideCamera(pivot, desired);
    desired.y = Math.max(desired.y, this.world.heightAt(desired.x, desired.z) + .5);
    this.camera.position.lerp(desired, 1 - Math.exp(-dt * 15));
    const shake = this.effects.shake;
    if (shake > .002) {
      this.camera.position.x += rand(-shake, shake) * .16;
      this.camera.position.y += rand(-shake, shake) * .13;
      this.camera.position.z += rand(-shake, shake) * .16;
    }
    this.camera.lookAt(this.camera.position.clone().addScaledVector(dir, 30));
    this.el.crosshair.classList.toggle('aiming', aim);
  }

  collideCamera(pivot, desired) {
    let bestT = 1;
    for (const b of this.world.blockers) {
      const t = rayBox2D(pivot.x, pivot.z, desired.x, desired.z, b.min.x - .3, b.min.z - .3, b.max.x + .3, b.max.z + .3);
      if (t > 0 && t < bestT) {
        const y = pivot.y + (desired.y - pivot.y) * t;
        if (y < 2.7) bestT = Math.max(.08, t - .05);
      }
    }
    if (bestT < 1) return pivot.clone().lerp(desired, bestT);
    return desired;
  }

  getAimPoint(maxDist = 150) {
    const origin = this.camera.position.clone();
    const dir = this.getViewDir();
    let best = origin.clone().addScaledVector(dir, maxDist);
    if (dir.y < -1e-4) {
      const t = (0.05 - origin.y) / dir.y;
      if (t > 0 && t < maxDist) best = origin.clone().addScaledVector(dir, t);
    }
    for (const b of this.world.blockers) {
      const t = rayBox2D(origin.x, origin.z, origin.x + dir.x * maxDist, origin.z + dir.z * maxDist, b.min.x, b.min.z, b.max.x, b.max.z);
      if (t >= 0 && t <= 1) {
        const tt = t * maxDist;
        const y = origin.y + dir.y * tt;
        if (y > .1 && y < 2.6 && tt < origin.distanceTo(best)) best = origin.clone().addScaledVector(dir, tt);
      }
    }
    return best;
  }

  /* -------------------------------- enemies ------------------------------ */

  pickSpawnPoint(close = false) {
    const pts = this.world.spawnPoints.filter(p => p.z < -10);
    const base = pts[randInt(0, pts.length - 1)] || { x: 0, z: -90 };
    if (close) {
      return { x: rand(-14, 14), z: -34 + rand(-5, 3) };
    }
    let x = base.x + rand(-7, 7), z = base.z + rand(-7, 7);
    const d = Math.hypot(x - this.player.pos.x, z - this.player.pos.z);
    if (d < 46) {
      const a = Math.atan2(z - this.player.pos.z, x - this.player.pos.x);
      x = this.player.pos.x + Math.cos(a) * 52;
      z = this.player.pos.z + Math.sin(a) * 52;
    }
    return { x, z };
  }

  spawnEnemy(type, close = false) {
    const sp = this.pickSpawnPoint(close);
    const y = this.world.heightAt(sp.x, sp.z);
    let group, parts, hp, speed, range, markerScale = .85;
    if (type === 'soldier') {
      group = createSoldier({ enemy: true });
      parts = group.userData.parts;
      hp = 100; speed = rand(2.7, 3.7); range = rand(14, 26);
    } else if (type === 'tank') {
      group = createTank({ enemy: true });
      parts = group.userData.parts;
      hp = 620; speed = 2.1; range = 34; markerScale = 1.6;
    } else {
      group = createHumvee({ enemy: true });
      parts = group.userData.parts;
      hp = 340; speed = 4.6; range = 30; markerScale = 1.2;
    }
    group.position.set(sp.x, y, sp.z);
    const a = Math.atan2(this.player.pos.x - sp.x, this.player.pos.z - sp.z);
    group.rotation.y = a;
    const marker = new THREE.Sprite(this.markerMat);
    const mx = 1.35 * markerScale, my = .82 * markerScale;
    marker.scale.set(mx, my, 1);
    marker.position.y = type === 'soldier' ? 2.45 : (type === 'tank' ? 3.8 : 3.0);
    marker.userData.base = [mx, my];
    group.add(marker);
    this.scene.add(group);
    const e = {
      type, group, parts, hp, maxHp: hp, speed, range, dead: false, deathT: 0,
      fireCd: rand(1.5, 3.5), burst: 0, burstT: 0, phase: rand(0, 6.28),
      marker, target: null, targetTimer: 0, recoil: 0, turretYaw: 0, spin: 0,
      muzzleFlash: 0
    };
    this.enemies.push(e);
    return e;
  }

  updateEnemies(dt) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.dead) {
        e.deathT += dt;
        if (e.type === 'soldier') {
          poseSoldier(e.parts, { dead: Math.min(1, e.deathT / .8), time: this.time });
          if (e.deathT > 3.4) { this.scene.remove(e.group); this.enemies.splice(i, 1); }
        } else if (e.deathT > 20) {
          this.scene.remove(e.group); this.enemies.splice(i, 1);
        }
        continue;
      }
      const pulse = 1 + Math.sin(this.time * 3.4 + e.phase) * .1;
      const base = e.marker.userData.base;
      if (base) e.marker.scale.set(base[0] * pulse, base[1] * pulse, 1);
      e.targetTimer -= dt;
      if (e.targetTimer <= 0) {
        e.target = this.chooseTarget(e);
        e.targetTimer = rand(.5, 1.1);
      }
      const targetPos = this.getTargetPos(e);
      if (!targetPos) {
        if (e.type === 'soldier') poseSoldier(e.parts, { phase: e.phase, speed: 0, aiming: false, time: this.time });
        continue;
      }
      if (e.type === 'soldier') this.updateEnemySoldier(e, targetPos, dt);
      else if (e.type === 'tank') this.updateEnemyTank(e, targetPos, dt);
      else this.updateEnemyHumvee(e, targetPos, dt);
    }
  }

  chooseTarget(e) {
    let bestAlly = null, bestD = 1e9;
    for (const a of this.allies) {
      if (a.dead) continue;
      const d = Math.hypot(a.group.position.x - e.group.position.x, a.group.position.z - e.group.position.z);
      if (d < bestD) { bestD = d; bestAlly = a; }
    }
    if (this.player.dead && !bestAlly) return null;
    if (bestAlly && (this.player.dead || (Math.random() < .3 && bestD < 70))) {
      return { kind: 'ally', ally: bestAlly };
    }
    return this.player.dead ? null : { kind: 'player' };
  }

  getTargetPos(e) {
    if (!e.target) return null;
    if (e.target.kind === 'player') {
      if (this.player.dead) return null;
      return V3(this.player.pos.x, this.player.pos.y + 1.05, this.player.pos.z);
    }
    const a = e.target.ally;
    if (!a || a.dead) return null;
    return V3(a.group.position.x, a.group.position.y + 1.05, a.group.position.z);
  }

  updateEnemySoldier(e, targetPos, dt) {
    const gp = e.group.position;
    const dx = targetPos.x - gp.x, dz = targetPos.z - gp.z;
    const dist = Math.hypot(dx, dz) || .001;
    let mx = 0, mz = 0;
    if (dist > e.range) { mx = dx / dist; mz = dz / dist; }
    else if (dist < e.range * .5) { mx = -dx / dist * .7; mz = -dz / dist * .7; }
    else {
      const s = Math.sin(this.time * .9 + e.phase);
      mx = -dz / dist * s * .8; mz = dx / dist * s * .8;
    }
    for (const o of this.enemies) {
      if (o === e || o.dead || o.type !== 'soldier') continue;
      const ox = gp.x - o.group.position.x, oz = gp.z - o.group.position.z;
      const d = Math.hypot(ox, oz);
      if (d < 2.1 && d > .01) { mx += ox / d * 1.1; mz += oz / d * 1.1; }
    }
    const ml = Math.hypot(mx, mz);
    let moving = false;
    if (ml > .01) {
      mx /= ml; mz /= ml;
      gp.x += mx * e.speed * dt;
      gp.z += mz * e.speed * dt;
      this.resolveCollisions(gp, .45);
      gp.y = this.world.heightAt(gp.x, gp.z);
      moving = true;
    }
    const face = Math.atan2(dx, dz);
    e.group.rotation.y = lerpAngle(e.group.rotation.y, face, 1 - Math.exp(-dt * 7));
    e.phase += e.speed * dt * 2.1 * (moving ? 1 : .25);
    e.recoil = Math.max(0, e.recoil - dt * 5);
    poseSoldier(e.parts, {
      phase: e.phase, speed: moving ? e.speed : 0, aiming: true,
      recoil: e.recoil, time: this.time + e.phase
    });

    e.fireCd -= dt;
    if (e.burst > 0) {
      e.burstT -= dt;
      if (e.burstT <= 0) {
        this.enemyShoot(e, targetPos, dist);
        e.burst--;
        e.burstT = .15;
        e.recoil = .7;
      }
    } else if (e.fireCd <= 0 && dist < 62 && !this.lineBlocked(gp.x, gp.z, targetPos.x, targetPos.z)) {
      e.burst = randInt(2, 4);
      e.burstT = 0;
      e.fireCd = rand(1.5, 2.9);
    }
  }

  enemyShoot(e, targetPos, dist) {
    const muzzle = e.parts.muzzle.getWorldPosition(new THREE.Vector3());
    const to = targetPos.clone().sub(muzzle);
    const end = targetPos.clone();
    const isPlayer = e.target?.kind === 'player';
    let chance = clamp(.5 - dist * .004, .08, .52);
    if (isPlayer) {
      const spd = Math.hypot(this.player.vel.x, this.player.vel.z);
      chance += spd > 3 ? -.09 : .06;
    }
    const hit = Math.random() < chance;
    if (!hit) {
      end.x += rand(-2.4, 2.4); end.y += rand(-.8, 1.8); end.z += rand(-2.4, 2.4);
    }
    this.effects.tracer(muzzle, end, 0xff8a55);
    this.effects.muzzleFlash(muzzle, .32);
    sound.enemyShot();
    if (hit) {
      if (isPlayer) this.damagePlayer(rand(4, 8), muzzle);
      else if (e.target?.ally) this.damageAlly(e.target.ally, rand(10, 18));
    } else {
      const p = end.clone(); p.y = Math.max(.15, p.y);
      this.effects.impact(p, 0xb7a080, 2, .5);
    }
  }

  updateEnemyTank(e, targetPos, dt) {
    const gp = e.group.position;
    const dx = targetPos.x - gp.x, dz = targetPos.z - gp.z;
    const dist = Math.hypot(dx, dz) || .001;
    if (dist > e.range) {
      const step = e.speed * dt;
      gp.x += (dx / dist) * step; gp.z += (dz / dist) * step;
      this.resolveCollisions(gp, 2.3);
      gp.y = this.world.heightAt(gp.x, gp.z);
    }
    const face = Math.atan2(dx, dz);
    e.group.rotation.y = lerpAngle(e.group.rotation.y, face, 1 - Math.exp(-dt * .9));
    const local = V3(dx, 0, dz).applyAxisAngle(UP, -e.group.rotation.y);
    const yaw = Math.atan2(local.x, local.z);
    e.parts.turret.rotation.y = lerpAngle(e.parts.turret.rotation.y, yaw, 1 - Math.exp(-dt * 2.2));
    e.recoil = Math.max(0, e.recoil - dt * 2.6);
    e.parts.barrel.position.z = 1.45 - e.recoil * .5;
    e.fireCd -= dt;
    const aimErr = Math.abs(((yaw - e.parts.turret.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    if (e.fireCd <= 0 && aimErr < .18 && dist < 95 && !this.lineBlocked(gp.x, gp.z, targetPos.x, targetPos.z)) {
      this.enemyTankFire(e, targetPos);
      e.fireCd = rand(5.2, 7.2);
    }
    // engine dust
    if (Math.random() < dt * 4) {
      this.effects.smokePuff(V3(gp.x - Math.sin(e.group.rotation.y) * 2.4, gp.y + .3, gp.z - Math.cos(e.group.rotation.y) * 2.4), { size: .5, life: 1.4, alpha: .28, rise: .5 });
    }
  }

  enemyTankFire(e, targetPos) {
    const muzzle = e.parts.muzzle.getWorldPosition(new THREE.Vector3());
    const target = V3(targetPos.x + this.player.vel.x * .7, targetPos.y - .1, targetPos.z + this.player.vel.z * .7);
    const dx = target.x - muzzle.x, dz = target.z - muzzle.z;
    const dh = Math.hypot(dx, dz);
    const T = clamp(dh / 52, .7, 2.1);
    const g = 20;
    const vel = V3(dx / T, (target.y - muzzle.y + .5 * g * T * T) / T, dz / T);
    const mesh = this.makeRocketMesh(.14, 1.2, 0x3b3a2f);
    mesh.position.copy(muzzle);
    mesh.lookAt(muzzle.clone().add(vel));
    this.scene.add(mesh);
    this.projectiles.push({ type: 'enemyShell', mesh, pos: muzzle.clone(), vel, life: 6, damage: 52, radius: 7, trailT: 0, gravity: g });
    this.effects.muzzleFlash(muzzle, 1.9);
    this.effects.smokePuff(muzzle.clone(), { size: 1.2, life: 1.8, alpha: .5, rise: 1.2 });
    this.effects.addShake(.22);
    sound.tankCannon(this.camera.position.distanceTo(muzzle));
    e.recoil = 1;
  }

  updateEnemyHumvee(e, targetPos, dt) {
    const gp = e.group.position;
    const dx = targetPos.x - gp.x, dz = targetPos.z - gp.z;
    const dist = Math.hypot(dx, dz) || .001;
    let speed = 0;
    if (dist > e.range) {
      speed = e.speed;
      gp.x += (dx / dist) * speed * dt;
      gp.z += (dz / dist) * speed * dt;
      this.resolveCollisions(gp, 1.6);
      gp.y = this.world.heightAt(gp.x, gp.z);
      const face = Math.atan2(dx, dz);
      e.group.rotation.y = lerpAngle(e.group.rotation.y, face, 1 - Math.exp(-dt * 2));
    } else {
      const face = Math.atan2(dx, dz);
      e.group.rotation.y = lerpAngle(e.group.rotation.y, face, 1 - Math.exp(-dt * 1.2));
    }
    e.spin -= speed * dt / .46;
    for (const w of e.parts.wheels) w.rotation.x = e.spin;
    const local = V3(dx, 0, dz).applyAxisAngle(UP, -e.group.rotation.y);
    e.parts.turret.rotation.y = lerpAngle(e.parts.turret.rotation.y, Math.atan2(local.x, local.z), 1 - Math.exp(-dt * 4));
    e.fireCd -= dt;
    if (e.burst > 0) {
      e.burstT -= dt;
      if (e.burstT <= 0) {
        this.humveeShoot(e, targetPos, dist);
        e.burst--;
        e.burstT = .11;
      }
    } else if (e.fireCd <= 0 && dist < 70) {
      e.burst = 5;
      e.burstT = 0;
      e.fireCd = rand(1.8, 2.8);
    }
  }

  humveeShoot(e, targetPos, dist) {
    const muzzle = e.parts.muzzle.getWorldPosition(new THREE.Vector3());
    const end = targetPos.clone();
    const hit = Math.random() < clamp(.46 - dist * .003, .08, .42);
    if (!hit) { end.x += rand(-2, 2); end.y += rand(-.6, 1.4); end.z += rand(-2, 2); }
    this.effects.tracer(muzzle, end, 0xff9a5a);
    this.effects.muzzleFlash(muzzle, .45);
    sound.enemyShot();
    if (hit) {
      if (e.target?.kind === 'ally' && e.target.ally) this.damageAlly(e.target.ally, rand(5, 10));
      else this.damagePlayer(rand(2, 4.5), muzzle);
    }
  }

  lineBlocked(ax, az, bx, bz) {
    for (const b of this.world.blockers) {
      const t = rayBox2D(ax, az, bx, bz, b.min.x, b.min.z, b.max.x, b.max.z);
      if (t > .02 && t < .98) return true;
    }
    return false;
  }

  damageEnemy(e, amount, headshot = false) {
    if (!e || e.dead) return;
    e.hp -= amount;
    if (e.hp <= 0) this.killEnemy(e, headshot);
  }

  killEnemy(e, headshot = false) {
    if (e.dead) return;
    e.dead = true;
    e.deathT = 0;
    e.marker.visible = false;
    let pts = 100, label = 'HOSTILE RIFLEMAN';
    if (e.type === 'tank') { pts = 650; label = 'ENEMY MBT'; }
    else if (e.type === 'humvee') { pts = 350; label = 'TECHNICAL'; }
    if (headshot) pts += 50;
    this.score += pts;
    this.kills++;
    this.killfeed(label, headshot);
    if (e.type === 'soldier') {
      this.effects.impact(V3(e.group.position.x, e.group.position.y + 1.1, e.group.position.z), 0x5e2418, 8, 1);
    } else {
      const pos = V3(e.group.position.x, e.group.position.y + 1.2, e.group.position.z);
      this.effects.explosion(pos, e.type === 'tank' ? 3.1 : 2.4);
      sound.explosion(1.4, this.camera.position.distanceTo(pos));
      this.wrecks.push({ x: e.group.position.x, z: e.group.position.z, y: 1.6, timer: 0, big: true });
      if (e.parts.turret) e.parts.turret.rotation.z = .12;
    }
    this.updateHUD(true);
  }

  killfeed(label, headshot) {
    const div = document.createElement('div');
    div.className = 'kf' + (headshot ? ' head' : '');
    div.innerHTML = headshot ? '<b>HEADSHOT</b> · ' + label : '<b>+</b> ' + label;
    this.el.killfeed.prepend(div);
    while (this.el.killfeed.children.length > 5) this.el.killfeed.lastChild.remove();
    setTimeout(() => { div.classList.add('fade'); setTimeout(() => div.remove(), 700); }, 3200);
  }

  damageAlly(a, amount) {
    if (!a || a.dead) return;
    a.hp -= amount;
    if (a.hp <= 0) {
      a.dead = true; a.deadT = 0;
      a.parts.body.rotation.z = 0;
      this.effects.impact(V3(a.group.position.x, a.group.position.y + 1.1, a.group.position.z), 0x5e2418, 6, .8);
    }
  }

  updateAllies(dt) {
    for (const a of this.allies) {
      if (a.dead) {
        a.deadT += dt;
        poseSoldier(a.parts, { dead: Math.min(1, a.deadT / .7), time: this.time });
        if (a.deadT > 18) this.resetAlly(a);
        continue;
      }
      let best = null, bestD = 1e9;
      for (const e of this.enemies) {
        if (e.dead) continue;
        const d = Math.hypot(e.group.position.x - a.group.position.x, e.group.position.z - a.group.position.z);
        if (d < bestD && d < 82 && !this.lineBlocked(a.group.position.x, a.group.position.z, e.group.position.x, e.group.position.z)) {
          bestD = d; best = e;
        }
      }
      if (best) {
        const dx = best.group.position.x - a.group.position.x;
        const dz = best.group.position.z - a.group.position.z;
        const face = Math.atan2(dx, dz);
        a.group.rotation.y = lerpAngle(a.group.rotation.y, face, 1 - Math.exp(-dt * 8));
        a.recoil = Math.max(0, a.recoil - dt * 5);
        poseSoldier(a.parts, { phase: this.time * 2, speed: 0, aiming: true, recoil: a.recoil, time: this.time, firing: a.burst > 0 });
        a.fireCd -= dt;
        if (a.burst > 0) {
          a.burstT -= dt;
          if (a.burstT <= 0) {
            this.allyShoot(a, best);
            a.burst--;
            a.burstT = .16;
            a.recoil = .6;
          }
        } else if (a.fireCd <= 0) {
          a.burst = randInt(2, 4);
          a.burstT = 0;
          a.fireCd = rand(1.2, 2.3);
        }
      } else {
        a.group.rotation.y = lerpAngle(a.group.rotation.y, Math.PI, 1 - Math.exp(-dt * 2));
        poseSoldier(a.parts, { phase: this.time, speed: 0, aiming: false, time: this.time });
      }
    }
  }

  allyShoot(a, e) {
    const muzzle = a.parts.muzzle.getWorldPosition(new THREE.Vector3());
    const end = V3(e.group.position.x, e.group.position.y + (e.type === 'soldier' ? 1.15 : 1.3), e.group.position.z);
    this.effects.tracer(muzzle, end, 0xffe0a8);
    this.effects.muzzleFlash(muzzle, .3);
    sound.enemyShot();
    if (Math.random() < .78) {
      this.damageEnemy(e, rand(18, 28), false);
      this.effects.impact(end, 0x6b3020, 2, .5);
    }
  }

  updateDefenders(dt) {
    // friendly MBT
    const t = this.defTank;
    if (t) {
      let best = null, bestD = 1e9;
      for (const e of this.enemies) {
        if (e.dead) continue;
        const d = Math.hypot(e.group.position.x - t.group.position.x, e.group.position.z - t.group.position.z);
        if (d < bestD && d < 110) { bestD = d; best = e; }
      }
      if (best) {
        const local = V3(best.group.position.x - t.group.position.x, 0, best.group.position.z - t.group.position.z).applyAxisAngle(UP, -t.group.rotation.y);
        const yaw = Math.atan2(local.x, local.z);
        t.parts.turret.rotation.y = lerpAngle(t.parts.turret.rotation.y, yaw, 1 - Math.exp(-dt * 1.8));
        t.recoil = Math.max(0, t.recoil - dt * 2.5);
        t.parts.barrel.position.z = 1.45 - t.recoil * .45;
        t.fireCd -= dt;
        if (t.fireCd <= 0) {
          const muzzle = t.parts.muzzle.getWorldPosition(new THREE.Vector3());
          const target = best.group.position.clone(); target.y += 1;
          const dx = target.x - muzzle.x, dz = target.z - muzzle.z;
          const dh = Math.hypot(dx, dz);
          const T = clamp(dh / 55, .6, 1.8);
          const g = 18;
          const vel = V3(dx / T, (target.y - muzzle.y + .5 * g * T * T) / T, dz / T);
          const mesh = this.makeRocketMesh(.13, 1.1, 0x3b3a2f);
          mesh.position.copy(muzzle); mesh.lookAt(muzzle.clone().add(vel));
          this.scene.add(mesh);
          this.projectiles.push({ type: 'allyShell', mesh, pos: muzzle.clone(), vel, life: 5, damage: 150, radius: 6.5, trailT: 0, gravity: g, target: best });
          this.effects.muzzleFlash(muzzle, 1.8);
          this.effects.addShake(.15);
          sound.tankCannon(this.camera.position.distanceTo(muzzle));
          t.recoil = 1; t.fireCd = rand(4.4, 6);
        }
      } else {
        t.parts.turret.rotation.y = lerpAngle(t.parts.turret.rotation.y, 0, 1 - Math.exp(-dt));
      }
    }
    // friendly humvee gunner
    const h = this.defHumvee;
    if (h) {
      let best = null, bestD = 1e9;
      for (const e of this.enemies) {
        if (e.dead) continue;
        const d = Math.hypot(e.group.position.x - h.group.position.x, e.group.position.z - h.group.position.z);
        if (d < bestD && d < 85) { bestD = d; best = e; }
      }
      if (best) {
        const local = V3(best.group.position.x - h.group.position.x, 0, best.group.position.z - h.group.position.z).applyAxisAngle(UP, -h.group.rotation.y);
        h.parts.turret.rotation.y = lerpAngle(h.parts.turret.rotation.y, Math.atan2(local.x, local.z), 1 - Math.exp(-dt * 3));
        h.fireCd -= dt;
        if (h.burst > 0) {
          h.burstT -= dt;
          if (h.burstT <= 0) {
            const muzzle = h.parts.muzzle.getWorldPosition(new THREE.Vector3());
            const end = V3(best.group.position.x, best.group.position.y + 1.2, best.group.position.z);
            this.effects.tracer(muzzle, end, 0xffe0a8);
            this.effects.muzzleFlash(muzzle, .4);
            sound.enemyShot();
            if (Math.random() < .7) this.damageEnemy(best, rand(14, 22), false);
            h.burst--;
            h.burstT = .12;
          }
        } else if (h.fireCd <= 0) {
          h.burst = 4; h.burstT = 0; h.fireCd = rand(2.4, 3.6);
        }
      } else {
        h.parts.turret.rotation.y = lerpAngle(h.parts.turret.rotation.y, 0, 1 - Math.exp(-dt));
      }
    }
  }

  /* --------------------------------- waves -------------------------------- */

  spawnWave(n) {
    this.wave = n;
    this.waveActive = true;
    this.waveClearing = false;
    this.waveClock = 0;
    const entries = [];
    const inf = Math.min(26, 5 + n * 2);
    for (let i = 0; i < inf; i++) {
      entries.push({ type: 'soldier', at: i < 4 ? .15 + i * .35 : 1.8 + i * rand(.55, 1.25), close: i < 2 });
    }
    const tanks = Math.min(3, Math.ceil(n / 2));
    for (let i = 0; i < tanks; i++) entries.push({ type: 'tank', at: 6.5 + i * 8 });
    const humvees = n >= 2 ? Math.min(3, Math.floor(n / 2)) : 0;
    for (let i = 0; i < humvees; i++) entries.push({ type: 'humvee', at: 5 + i * 7 });
    entries.sort((a, b) => a.at - b.at);
    this.waveQueue = entries;
    this.el.wave.textContent = 'WAVE ' + pad2(n);
    this.el.objective.textContent = 'ELIMINATE HOSTILE FORCE';
    this.showBanner('INCOMING', 'WAVE ' + pad2(n), n === 1 ? 'HOSTILES APPROACHING FROM THE NORTH' : 'ENEMY ARMOR AND INFANTRY INBOUND');
    sound.radio();
  }

  updateWaves(dt) {
    if (this.waveDelay > 0) {
      this.waveDelay -= dt;
      if (this.waveDelay <= 0) this.spawnWave(this.wave + 1);
      return;
    }
    if (!this.waveActive) return;
    this.waveClock += dt;
    let alive = this.enemies.filter(e => !e.dead).length;
    while (this.waveQueue.length && this.waveQueue[0].at <= this.waveClock) {
      if (alive >= 16) break;
      const entry = this.waveQueue.shift();
      this.spawnEnemy(entry.type, entry.close);
      alive++;
    }
    if (this.waveQueue.length === 0 && alive === 0 && !this.waveClearing) {
      this.waveClearing = true;
      this.waveActive = false;
      this.waveDelay = 6;
      this.score += 250 * this.wave;
      this.player.health = Math.min(100, this.player.health + 35);
      this.weapons[0].mag = this.weapons[0].magSize;
      this.weapons[1].mag = this.weapons[1].magSize;
      this.grenades = 3;
      this.reloading = false;
      this.updateAmmoUI();
      this.el.objective.textContent = 'REGROUP — NEXT WAVE INBOUND';
      this.showBanner('SECTOR CLEAR', 'WAVE ' + pad2(this.wave) + ' REPELLED', 'RESUPPLY DROP RECEIVED · +' + (250 * this.wave) + ' PTS');
      this.showToast('RESUPPLY RECEIVED — AMMO AND GRENADES RESTOCKED');
      sound.radio();
    }
  }

  /* ------------------------------ projectiles ---------------------------- */

  addTimer(t, fn) { this.timers.push({ t, fn }); }

  updateTimers(dt) {
    for (let i = this.timers.length - 1; i >= 0; i--) {
      const tm = this.timers[i];
      tm.t -= dt;
      if (tm.t <= 0) { this.timers.splice(i, 1); tm.fn(); }
    }
  }

  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      let dead = false;
      if (p.type === 'grenade') {
        p.vel.y -= 24 * dt;
        p.pos.addScaledVector(p.vel, dt);
        const ground = this.world.heightAt(p.pos.x, p.pos.z) + .11;
        if (p.pos.y < ground) {
          p.pos.y = ground;
          p.vel.y *= -.42;
          p.vel.x *= .68; p.vel.z *= .68;
        }
        p.mesh.position.copy(p.pos);
        p.mesh.rotation.x += dt * 7;
        if (p.life <= 0) { this.explodeProjectile(p); dead = true; }
      } else {
        p.vel.y -= (p.gravity || 0) * dt;
        p.pos.addScaledVector(p.vel, dt);
        p.mesh.position.copy(p.pos);
        if (p.vel.lengthSq() > 1) p.mesh.lookAt(p.pos.clone().add(p.vel));
        p.trailT = (p.trailT || 0) - dt;
        if (p.trailT <= 0) {
          p.trailT = .028;
          this.effects.smokePuff(p.pos, { size: .28, life: 1.2, alpha: .34, rise: .2, gravity: 0 });
          if (p.type === 'playerRocket' || p.type === 'supportRocket') {
            this.effects.fire.spawn({
              x: p.pos.x, y: p.pos.y, z: p.pos.z, vx: 0, vy: 0, vz: 0,
              life: .12, size: .3, size1: .05, r0: 1, g0: .7, b0: .3, r1: 1, g1: .3, b1: .05, alpha: .8, drag: 2, gravity: 0
            });
          }
        }
        const ground = this.world.heightAt(p.pos.x, p.pos.z) + .12;
        if (p.pos.y <= ground) { p.pos.y = ground; this.explodeProjectile(p); dead = true; }
        else if (p.type === 'playerRocket') {
          for (const e of this.enemies) {
            if (e.dead) continue;
            const d = Math.hypot(e.group.position.x - p.pos.x, (e.group.position.y + 1) - p.pos.y, e.group.position.z - p.pos.z);
            if (d < (e.type === 'soldier' ? 1.4 : 2.4)) { this.explodeProjectile(p); dead = true; break; }
          }
        } else if (p.type === 'enemyShell') {
          const d = Math.hypot(this.player.pos.x - p.pos.x, (this.player.pos.y + 1) - p.pos.y, this.player.pos.z - p.pos.z);
          if (d < 2.2) { this.explodeProjectile(p); dead = true; }
        } else if (p.type === 'allyShell') {
          for (const e of this.enemies) {
            if (e.dead) continue;
            const d = Math.hypot(e.group.position.x - p.pos.x, (e.group.position.y + 1) - p.pos.y, e.group.position.z - p.pos.z);
            if (d < 2.6) { this.explodeProjectile(p); dead = true; break; }
          }
        }
        if (p.life <= 0 && !dead) { this.scene.remove(p.mesh); this.projectiles.splice(i, 1); continue; }
      }
      if (dead) {
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  explodeProjectile(p) {
    const pos = p.pos.clone();
    pos.y = Math.max(pos.y, this.world.heightAt(pos.x, pos.z) + .05);
    const dist = this.camera.position.distanceTo(pos);
    if (p.type === 'playerRocket') {
      this.effects.explosion(pos, 2.0);
      sound.explosion(1.3, dist);
      this.damageArea(pos, 7.5, 200, 40, 240);
      this.effects.addShake(.45);
    } else if (p.type === 'enemyShell') {
      this.effects.explosion(pos, 1.9);
      sound.explosion(1.2, dist);
      const d = Math.hypot(this.player.pos.x - pos.x, this.player.pos.z - pos.z);
      if (d < 7.5) this.damagePlayer(10 + 38 * (1 - d / 7.5), pos);
      this.effects.addShake(.55);
    } else if (p.type === 'allyShell') {
      this.effects.explosion(pos, 1.8);
      sound.explosion(1.1, dist);
      this.damageArea(pos, 6.5, 160, 40, 180);
    } else if (p.type === 'grenade') {
      this.effects.explosion(pos, 1.7);
      sound.explosion(1.0, dist);
      this.damageArea(pos, 8, 135, 25, 110);
      this.effects.addShake(.35);
    } else if (p.type === 'supportRocket') {
      this.effects.explosion(pos, 2.5);
      sound.explosion(1.7, dist);
      this.damageArea(pos, 10, 200, 45, 230);
      this.effects.addShake(.8);
    } else if (p.type === 'bomb') {
      this.effects.explosion(pos, 3.2);
      sound.explosion(2.0, dist);
      this.damageArea(pos, 11, 260, 60, 320);
      this.effects.addShake(1.1);
    }
  }

  damageArea(pos, radius, maxDmg, minDmg, vehicleDmg) {
    for (const e of this.enemies) {
      if (e.dead) continue;
      const d = Math.hypot(e.group.position.x - pos.x, e.group.position.z - pos.z);
      if (d < radius) {
        const fall = 1 - d / radius;
        const dmg = (e.type === 'soldier' ? maxDmg * fall + minDmg * (1 - fall) : vehicleDmg * (0.4 + .6 * fall));
        this.damageEnemy(e, dmg, false);
      }
    }
  }

  /* ------------------------------- support -------------------------------- */

  callArtillery() {
    if (this.state !== 'playing' || this.player.dead) return;
    if (this.artyCd > 0) { this.showToast('ARTILLERY REARMING — ' + Math.ceil(this.artyCd) + 'S'); return; }
    let target = this.getAimPoint(130);
    const p = this.player.pos;
    let dx = target.x - p.x, dz = target.z - p.z;
    let d = Math.hypot(dx, dz) || 1;
    if (d > 85) { dx = dx / d * 85; dz = dz / d * 85; d = 85; }
    if (d < 14) { dx = dx / d * 14; dz = dz / d * 14; }
    target = V3(p.x + dx, 0, p.z + dz);
    target.y = this.world.heightAt(target.x, target.z);
    this.artyCd = 32;
    this.artyBusy = 5.4;
    this.world.artyBusy = 5.4;
    this.targetMarker.position.set(target.x, target.y, target.z);
    this.targetMarker.visible = true;
    this.artyMarkT = 4.2;
    const base = this.world.artillery.userData.parts.base;
    base.rotation.y = Math.atan2(dx, dz) - this.world.artillery.rotation.y;
    this.showToast('ARTILLERY FIRE MISSION CONFIRMED — SPLASH IN 2 SEC');
    sound.radio();
    for (let i = 0; i < 10; i++) {
      this.addTimer(1.7 + i * .25, () => this.launchSupportRocket(target, i));
    }
  }

  launchSupportRocket(target, i) {
    const tubes = this.world.artillery.userData.parts.tubes;
    const start = tubes[i % tubes.length].getWorldPosition(new THREE.Vector3());
    const end = target.clone().add(V3(rand(-8, 8), 0, rand(-8, 8)));
    end.y = this.world.heightAt(end.x, end.z);
    const T = 2.15;
    const g = 22;
    const vel = V3((end.x - start.x) / T, (end.y - start.y + .5 * g * T * T) / T, (end.z - start.z) / T);
    const mesh = this.makeRocketMesh(.14, 1.3, 0x4b4d3d);
    mesh.position.copy(start);
    mesh.lookAt(start.clone().add(vel));
    this.scene.add(mesh);
    this.projectiles.push({ type: 'supportRocket', mesh, pos: start.clone(), vel, life: 6, damage: 200, radius: 10, trailT: 0, gravity: g });
    this.effects.muzzleFlash(start, 1.3);
    this.effects.smokePuff(start, { size: 1.1, life: 2.2, alpha: .45, rise: 1.4 });
    if (i % 2 === 0) sound.artilleryLaunch();
    this.effects.addShake(.1);
  }

  callAirstrike() {
    if (this.state !== 'playing' || this.player.dead) return;
    if (this.airCd > 0) { this.showToast('AIR SUPPORT REFUELING — ' + Math.ceil(this.airCd) + 'S'); return; }
    let target = this.getAimPoint(180);
    const p = this.player.pos;
    let dx = target.x - p.x, dz = target.z - p.z;
    let d = Math.hypot(dx, dz) || 1;
    if (d > 120) { dx = dx / d * 120; dz = dz / d * 120; d = 120; }
    if (d < 25) { dx = dx / d * 25; dz = dz / d * 25; }
    target = V3(p.x + dx, 0, p.z + dz);
    target.y = this.world.heightAt(target.x, target.z);
    this.airCd = 48;
    const start = target.clone().add(V3(-170, 62, 90));
    const end = target.clone().add(V3(120, 40, -80));
    this.spawnJet({ start, target: end, strike: true, aimTarget: target, speed: 62, maxT: 9 });
    this.showBanner('AIR SUPPORT', 'FAST MOVER INBOUND', 'F-35 · CLEAR THE TARGET AREA');
    this.showToast('AIRSTRIKE INBOUND — KEEP YOUR HEAD DOWN');
    sound.jetPass(4.2);
    sound.radio();
  }

  spawnJet({ start, target, strike = false, aimTarget = null, speed = 60, maxT = 9 }) {
    const group = createJet({});
    group.scale.setScalar(1.25);
    group.position.copy(start);
    const dir = target.clone().sub(start).normalize();
    group.lookAt(start.clone().add(dir));
    group.rotateZ(-.22);
    this.scene.add(group);
    this.jets.push({
      group, parts: group.userData.parts, dir, t: 0, speed, maxT,
      strike, target: aimTarget, dropped: 0, dropTimer: 0, trailT: 0
    });
  }

  spawnMenuJet() {
    const start = V3(-180, 62, -110);
    const end = V3(160, 46, 90);
    this.spawnJet({ start, target: end, strike: false, speed: 74, maxT: 8 });
  }

  updateJets(dt) {
    for (let i = this.jets.length - 1; i >= 0; i--) {
      const j = this.jets[i];
      j.t += dt;
      j.group.position.addScaledVector(j.dir, j.speed * dt);
      const flame = j.parts.flame, flame2 = j.parts.flame2;
      if (flame) flame.scale.setScalar(1 + Math.sin(this.time * 40) * .18);
      if (flame2) flame2.scale.setScalar(1 + Math.sin(this.time * 32 + 2) * .22);
      if (j.parts.nozzleLight) j.parts.nozzleLight.intensity = 8 + Math.sin(this.time * 30) * 3;
      j.trailT -= dt;
      if (j.trailT <= 0) {
        j.trailT = .055;
        const nozzle = j.parts.nozzleLight ? j.parts.nozzleLight.getWorldPosition(new THREE.Vector3()) : j.group.position.clone();
        this.effects.smokePuff(nozzle, { size: .7, life: 2.4, alpha: .22, rise: .15, gravity: 0, r0: .7, g0: .7, b0: .7, r1: .8, g1: .8, b1: .8 });
      }
      if (j.strike && j.target) {
        const hd = Math.hypot(j.group.position.x - j.target.x, j.group.position.z - j.target.z);
        if (hd < 55 && j.dropped < 4) {
          j.dropTimer -= dt;
          if (j.dropTimer <= 0) {
            j.dropTimer = .16;
            this.dropBomb(j);
          }
        }
      }
      if (j.t > j.maxT || j.group.position.y < -20) {
        this.scene.remove(j.group);
        this.jets.splice(i, 1);
      }
    }
  }

  dropBomb(j) {
    j.dropped++;
    const pos = j.group.position.clone();
    const mesh = this.makeRocketMesh(.16, .85, 0x3f4136);
    mesh.position.copy(pos);
    this.scene.add(mesh);
    const vel = j.dir.clone().multiplyScalar(7).add(V3(0, -3, 0));
    this.projectiles.push({ type: 'bomb', mesh, pos: pos.clone(), vel, life: 8, damage: 250, radius: 11, trailT: 0, gravity: 24 });
    sound.whistle(1.5);
  }

  updateWrecks(dt) {
    for (const w of this.wrecks) {
      w.timer -= dt;
      if (w.timer <= 0) {
        w.timer = rand(.25, .5);
        this.effects.smokePuff(V3(w.x + rand(-.7, .7), w.y, w.z + rand(-.7, .7)), {
          size: rand(1, 1.8), life: rand(2, 3.6), alpha: .42, rise: rand(1, 2),
          r0: .15, g0: .14, b0: .13, r1: .4, g1: .38, b1: .35
        });
        this.effects.fire.spawn({
          x: w.x + rand(-.6, .6), y: w.y - .7, z: w.z + rand(-.6, .6),
          vx: rand(-.4, .4), vy: rand(.8, 2), vz: rand(-.4, .4),
          life: rand(.3, .8), size: rand(.4, 1), size1: .1,
          r0: 1, g0: .55, b0: .15, r1: .8, g1: .16, b1: .02, alpha: .8, drag: 1, gravity: -1
        });
      }
    }
  }

  /* --------------------------------- HUD ---------------------------------- */

  showBanner(kicker, title, sub, duration = 3.2) {
    const kick = this.el.banner.querySelector('.banner-kicker');
    if (kick) kick.textContent = kicker;
    this.el.bannerTitle.textContent = title;
    this.el.bannerSub.textContent = sub;
    this.el.banner.classList.add('show');
    clearTimeout(this._bannerT);
    this._bannerT = setTimeout(() => this.el.banner.classList.remove('show'), duration * 1000);
  }

  showToast(text, duration = 2.4) {
    this.el.toast.textContent = text;
    this.el.toast.classList.add('show');
    clearTimeout(this._toastT);
    this._toastT = setTimeout(() => this.el.toast.classList.remove('show'), duration * 1000);
  }

  updateHUD(force = false) {
    if (!force && this.time - this.lastHud < .08) return;
    this.lastHud = this.time;
    const p = this.player;
    const hp = clamp(p.health, 0, 100);
    this.el.hpBar.style.width = hp + '%';
    this.el.hpBar.classList.toggle('low', hp < 35);
    this.el.hpNum.textContent = Math.ceil(hp);
    this.el.stBar.style.width = clamp(p.stamina, 0, 100) + '%';
    this.el.stNum.textContent = Math.ceil(p.stamina);
    this.el.score.textContent = this.score.toLocaleString('en-US');
    const alive = this.enemies.filter(e => !e.dead).length + this.waveQueue.length;
    this.el.hostiles.textContent = 'HOSTILES ' + alive;
    const w = this.weapons[this.weaponIndex];
    const count = w.id === 'grenade' ? this.grenades : w.mag;
    this.el.ammo.textContent = count;
    this.el.ammoRow.classList.toggle('empty', count <= 0);
    if (this.reloading) this.el.reloadHint.textContent = 'RELOADING';
    else if (w.id === 'grenade') this.el.reloadHint.textContent = this.grenades < 3 ? 'RECHARGING' : '';
  }

  updateMinimap() {
    const ctx = this.mapCtx;
    const S = 180, C = S / 2, range = 95;
    const scale = (C - 6) / range;
    ctx.clearRect(0, 0, S, S);
    ctx.save();
    ctx.beginPath(); ctx.arc(C, C, C - 2, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = 'rgba(10,13,10,.78)'; ctx.fillRect(0, 0, S, S);
    // grid
    ctx.strokeStyle = 'rgba(255,180,84,.12)'; ctx.lineWidth = 1;
    for (const rr of [30, 60, 88]) { ctx.beginPath(); ctx.arc(C, C, rr, 0, Math.PI * 2); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(C, 2); ctx.lineTo(C, S - 2); ctx.moveTo(2, C); ctx.lineTo(S - 2, C); ctx.stroke();
    const px = this.player.pos.x, pz = this.player.pos.z;
    const toMap = (x, z) => [C + (x - px) * scale, C + (z - pz) * scale];
    // obstacles
    for (const b of this.world.colliders) {
      const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2;
      if (Math.abs(cx - px) > range + 8 || Math.abs(cz - pz) > range + 8) continue;
      const [mx, my] = toMap(cx, cz);
      ctx.fillStyle = 'rgba(190,165,115,.13)';
      ctx.fillRect(mx - (b.max.x - b.min.x) * scale / 2, my - (b.max.z - b.min.z) * scale / 2, (b.max.x - b.min.x) * scale, (b.max.z - b.min.z) * scale);
    }
    // allies
    for (const a of this.allies) {
      if (a.dead) continue;
      const [ax, ay] = toMap(a.group.position.x, a.group.position.z);
      ctx.fillStyle = 'rgba(120,220,150,.85)';
      ctx.beginPath(); ctx.arc(ax, ay, 2.4, 0, Math.PI * 2); ctx.fill();
    }
    // enemies
    for (const e of this.enemies) {
      if (e.dead) continue;
      const [ex, ey] = toMap(e.group.position.x, e.group.position.z);
      if (Math.hypot(ex - C, ey - C) > C - 4) continue;
      ctx.fillStyle = e.type === 'soldier' ? 'rgba(255,72,48,.95)' : 'rgba(255,120,50,1)';
      if (e.type === 'soldier') { ctx.beginPath(); ctx.arc(ex, ey, 2.3, 0, Math.PI * 2); ctx.fill(); }
      else { ctx.fillRect(ex - 3, ey - 3, 6, 6); }
    }
    // player
    ctx.save();
    ctx.translate(C, C);
    ctx.rotate(-this.cameraYaw);
    ctx.fillStyle = '#ffe0a8';
    ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(4.4, 5); ctx.lineTo(0, 2.6); ctx.lineTo(-4.4, 5); ctx.closePath(); ctx.fill();
    ctx.restore();
    // arty mark
    if (this.artyMarkT > 0) {
      const [mx, my] = toMap(this.targetMarker.position.x, this.targetMarker.position.z);
      ctx.strokeStyle = '#ffb454'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(mx, my, 5 + Math.sin(this.time * 5) * 1.5, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  /* -------------------------------- menu ---------------------------------- */

  updateMenu(dt) {
    this.menuTime += dt;
    this.time += dt;
    poseSoldier(this.playerParts, { phase: 0, speed: 0, aiming: false, time: this.time });
    for (const a of this.allies) poseSoldier(a.parts, { phase: this.time * .7 + a.phase, speed: 0, aiming: false, time: this.time });
    this.world.update(dt, this.time, this.player.pos);
    this.effects.update(dt);
    this.updateWrecks(dt);
    this.menuJetTimer -= dt;
    if (this.menuJetTimer <= 0) { this.menuJetTimer = rand(7, 12); this.spawnMenuJet(); }
    this.updateJets(dt);
    const t = this.menuTime * .06;
    this.camera.position.set(Math.sin(t) * 30, 11 + Math.sin(t * 1.7) * 1.2, Math.cos(t) * 30 + 3);
    this.camera.lookAt(0, 2.4, 0);
    if (Math.abs(this.camera.fov - 52) > .1) { this.camera.fov = 52; this.camera.updateProjectionMatrix(); }
  }

  update(dt) {
    if (this.state === 'paused' || this.state === 'menu') return;
    this.time += dt;
    this.updateTimers(dt);
    this.updatePlayer(dt);
    this.updateEnemies(dt);
    this.updateAllies(dt);
    this.updateDefenders(dt);
    this.updateProjectiles(dt);
    this.updateJets(dt);
    this.updateWrecks(dt);
    if (this.state === 'playing') this.updateWaves(dt);
    this.world.update(dt, this.time, this.player.pos);
    this.effects.update(dt);
    this.updateCamera(dt);
    this.updateHUD();
    if (this.time - this.lastMap > .09) { this.updateMinimap(); this.lastMap = this.time; }
  }

  damagePlayer(amount, from) {
    const p = this.player;
    if (p.dead || this.state === 'dead') return;
    p.health -= amount;
    p.lastDamage = this.time;
    this.el.damage.style.opacity = .9;
    clearTimeout(this._dmgT);
    this._dmgT = setTimeout(() => { this.el.damage.style.opacity = 0; }, 90);
    this.effects.addShake(Math.min(.5, amount * .022));
    sound.hurt();
    if (p.health <= 0) { p.health = 0; this.killPlayer(); }
  }

  killPlayer() {
    const p = this.player;
    if (p.dead) return;
    p.dead = true;
    p.deathT = 0;
    this.state = 'dead';
    this.firing = false; this.fireButton = false; this.fireMouse = false;
    this.aimHeld = false; this.aimButton = false; this.aimKey = false;
    document.exitPointerLock?.();
    this.playerParts.body.rotation.z = 1.5;
    this.playerParts.body.position.y = -.55;
    this.effects.addShake(.7);
    this.showBanner('SIGNAL LOST', 'KILLED IN ACTION', 'OPERATION FAILED');
    sound.hurt();
    setTimeout(() => this.onDeath?.({ score: this.score, wave: this.wave, kills: this.kills }), 850);
  }
}
