import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createCity, CITY } from './world.js';
import { Character, Car, Pedestrian, Enemy, Effects } from './entities.js';
import { Input } from './input.js';
import { UI } from './ui.js';
import { AudioEngine } from './audio.js';
import { MissionManager } from './missions.js';
import './style.css';

const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
const TAU = Math.PI * 2;
const $ = (id) => document.getElementById(id);

function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI;
  return a + d * t;
}

class Game {
  constructor() {
    this.canvas = $('scene');
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
      stencil: false,
    });
    const gl = this.renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererName = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    this.software = /swiftshader|llvmpipe|software/i.test(rendererName);
    this.lowPower = this.software || matchMedia('(pointer: coarse)').matches;
    this.renderer.setPixelRatio(this.lowPower ? 0.6 : Math.min(devicePixelRatio || 1, 1.5));
    this.renderer.setSize(innerWidth, innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = this.software ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 1200);
    this.camera.position.set(0, 4, 10);
    this.composer = new EffectComposer(this.renderer);
    this.composer.renderTarget1.samples = 4;
    this.composer.renderTarget2.samples = 4;
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.42, 0.5, 0.86);
    if (!this.software) {
      this.composer.addPass(this.bloom);
      this.composer.addPass(new OutputPass());
    }

    this.ui = new UI();
    this.audio = new AudioEngine();
    this.input = new Input(this.canvas);
    this.effects = new Effects(this.scene);
    this.city = createCity(this.scene, this.renderer, this.lowPower);
    if (this.lowPower) {
      this.city.sun.shadow.mapSize.set(1024, 1024);
      this.city.sun.shadow.camera.left = -70;
      this.city.sun.shadow.camera.right = 70;
      this.city.sun.shadow.camera.top = 70;
      this.city.sun.shadow.camera.bottom = -70;
      this.city.sun.shadow.needsUpdate = true;
    }

    this.clock = new THREE.Clock();
    this.elapsed = 0;
    this.gameMinutes = 18 * 60 + 42;
    this.minuteTimer = 0;
    this.cash = 0;
    this.wanted = 0;
    this.health = 100;
    this.armor = 50;
    this.stamina = 100;
    this.ammo = 12;
    this.reserve = 48;
    this.reloadTimer = 0;
    this.fireCooldown = 0;
    this.combatTimer = 0;
    this.dead = false;
    this.deathTimer = 0;
    this.cameraYaw = -0.16;
    this.cameraPitch = 0.13;
    this.cameraDist = 5.6;
    this.cameraTarget = new THREE.Vector3();
    this.cameraShake = 0;
    this.fpsTime = 0;
    this.fpsFrames = 0;
    this.aimAssistTarget = null;
    this.markerPos = null;
    this.markerType = 'mission';
    this.police = [];
    this.policeSpawnTimer = 0;
    this.heatTimer = 0;
    this.sirenAudio = false;
    this.traffic = [];
    this.parked = [];
    this.cars = [];
    this.peds = [];
    this.enemies = [];
    this.currentCar = null;
    this.nearCar = null;
    this.punchCooldown = 0;
    this.footstepDist = 0;
    this.lastPlayerPos = new THREE.Vector3();
    this.raycaster = new THREE.Raycaster();
    this.screenCenter = new THREE.Vector2(0, 0);
    this.tmpV = new THREE.Vector3();
    this.tmpV2 = new THREE.Vector3();
    this.playerForward = new THREE.Vector3(0, 0, 1);
    this.gameStarted = false;
    this.taxi = null;

    this.setupMarker();
    this.spawnWorld();
    this.setupEvents();
    this.ui.setCash(this.cash);
    this.ui.setHealth(this.health);
    this.ui.setArmor(this.armor);
    this.ui.setStamina(this.stamina);
    this.ui.setWeapon('GLOCK 17', this.ammo, this.reserve);
    this.ui.setWanted(0);
    this.ui.setSound(true);
    if (this.lowPower) document.getElementById('fps').style.display = 'none';
    this.missions = new MissionManager(this);
    this.updateDistrict();
    this.ui.setObjective("COUSIN, IT'S ROMAN", 'Get in the yellow Sentinel parked by the curb.');
    this.missions.start();
    this.lastPlayerPos.copy(this.player.root.position);

    window.__game = this;
    setTimeout(() => this.ui.hideLoading(), 700);
    setTimeout(() => this.ui.fadeHints(), 13000);

    this.animate = this.animate.bind(this);
    requestAnimationFrame(this.animate);
  }

  setupMarker() {
    this.markerGroup = new THREE.Group();
    const gold = 0xe9bd5f;
    const ringMat = new THREE.MeshBasicMaterial({ color: gold, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending });
    this.markerRing = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.075, 8, 40), ringMat);
    this.markerRing.rotation.x = -Math.PI / 2;
    this.markerRing.position.y = 0.08;
    this.markerGroup.add(this.markerRing);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.03, 6, 32), ringMat.clone());
    ring2.rotation.x = -Math.PI / 2;
    ring2.position.y = 0.09;
    this.markerRing2 = ring2;
    this.markerGroup.add(ring2);
    const beamMat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(gold) }, uTime: { value: 0 } },
      vertexShader: `
        varying vec2 vUv;
        void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }
      `,
      fragmentShader: `
        uniform vec3 uColor; uniform float uTime; varying vec2 vUv;
        void main(){
          float fade = pow(1.0 - vUv.y, 2.2);
          float bands = 0.72 + 0.28 * sin(vUv.y * 32.0 - uTime * 3.0);
          gl_FragColor = vec4(uColor, fade * 0.1 * bands);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    this.markerBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 8, 24, 1, true), beamMat);
    this.markerBeam.position.y = 4;
    this.markerGroup.add(this.markerBeam);
    const iconMat = new THREE.MeshBasicMaterial({ color: 0xffdd91 });
    this.markerIcon = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), iconMat);
    this.markerIcon.position.y = 2.8;
    this.markerGroup.add(this.markerIcon);
    this.markerGroup.visible = false;
    this.scene.add(this.markerGroup);
  }

  spawnWorld() {
    const l = this.city.landmarks;
    this.player = new Character(this.scene, { variant: 'player' });
    this.player.root.position.set(l.spawn.x, this.city.getGroundHeight(l.spawn.x, l.spawn.z), l.spawn.z);
    this.player.root.rotation.y = l.spawn.yaw;
    this.player.yaw = l.spawn.yaw;

    this.starterCar = new Car(this.scene, {
      variant: 'sports',
      name: 'Sentinel',
      color: 0xb89a38,
      x: l.starterCar.x,
      z: l.starterCar.z,
      rot: l.starterCar.rot,
    });
    this.starterCar.group.position.y = 0.03;
    this.cars.push(this.starterCar);

    const variants = ['sedan', 'taxi', 'van', 'sedan', 'sports', 'sedan', 'van'];
    const colors = [0x5a656b, 0x6b2c29, 0x2f4148, 0x7c7a70, 0x3a3b3d, 0x845c33, 0x2f3f34];
    const parkedList = this.lowPower ? this.city.parkedCars.slice(0, 2) : this.city.parkedCars;
    for (const p of parkedList) {
      if (Math.hypot(p.x - l.starterCar.x, p.z - l.starterCar.z) < 6) continue;
      const c = new Car(this.scene, {
        variant: variants[Math.floor(Math.random() * variants.length)],
        color: colors[Math.floor(Math.random() * colors.length)],
        x: p.x,
        z: p.z,
        rot: p.rot,
      });
      c.group.position.y = this.city.getGroundHeight(p.x, p.z) + 0.01;
      this.parked.push(c);
      this.cars.push(c);
    }

    this.taxi = new Car(this.scene, {
      variant: 'taxi',
      name: 'Roman\'s Cab',
      color: 0xc8a63a,
      x: -111,
      z: 120,
      rot: 0.1,
    });
    this.taxi.group.position.y = 0.03;
    this.parked.push(this.taxi);
    this.cars.push(this.taxi);

    // Traffic
    for (let i = 0; i < (this.lowPower ? 4 : 13); i++) {
      const path = this.city.paths[i % this.city.paths.length];
      if (!path) break;
      const c = new Car(this.scene, {
        variant: i % 5 === 0 ? 'taxi' : i % 6 === 0 ? 'van' : 'sedan',
        color: [0x4b4e4d, 0x6d2d29, 0x2e4652, 0x7b6d56, 0x343638, 0x6b5b3a][i % 6],
        pathSpeed: 6.4 + Math.random() * 3.2,
      });
      c.isTraffic = true;
      c.path = path;
      c.pathT = Math.random();
      const p = path.getPointAt(c.pathT);
      c.group.position.set(p.x, 0.03, p.z);
      this.traffic.push(c);
      this.cars.push(c);
    }

    // Pedestrians
    for (let i = 0; i < (this.lowPower ? 6 : 28); i++) {
      const path = this.city.pedPaths[Math.floor(Math.random() * this.city.pedPaths.length)];
      const p = new Pedestrian(this.scene, { path });
      p.speed = 0.75 + Math.random() * 0.7;
      this.peds.push(p);
    }
    const nearWalks = [
      new THREE.CatmullRomCurve3([new THREE.Vector3(-45.2, 0, 119), new THREE.Vector3(-45.2, 0, 158)], false),
      new THREE.CatmullRomCurve3([new THREE.Vector3(-26.5, 0, 165), new THREE.Vector3(-26.5, 0, 128)], false),
    ];
    nearWalks.forEach((path, i) => {
      const p = new Pedestrian(this.scene, { path });
      p.t = i * 0.6;
      p.speed = 0.9 + Math.random() * 0.25;
      this.peds.push(p);
    });

    // A second parked car across the street for a fuller street composition.
    const crossCar = new Car(this.scene, {
      variant: 'sedan',
      color: 0x38464d,
      name: 'Feroci',
      x: -27.6,
      z: 154,
      rot: Math.PI + 0.03,
    });
    crossCar.group.position.y = 0.03;
    this.parked.push(crossCar);
    this.cars.push(crossCar);
  }

  setupEvents() {
    addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) this.clock.getDelta();
    });
    const startAudio = () => {
      this.audio.init();
      if (this.audio.ctx) this.ui.setSound(!this.audio.muted);
    };
    addEventListener('pointerdown', startAudio, { once: true });
    addEventListener('keydown', startAudio, { once: true });
    $('sound-toggle').addEventListener('click', (e) => {
      e.stopPropagation();
      this.audio.ensure();
      this.audio.setMuted(!this.audio.muted);
      this.ui.setSound(!this.audio.muted);
    });
    this.canvas.addEventListener('click', () => {
      if (!this.input.mobile) this.canvas.requestPointerLock?.();
    });
    this.resize();
  }

  resize() {
    const w = innerWidth;
    const h = innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.lowPower ? 0.6 : Math.min(devicePixelRatio || 1, 1.5));
    this.renderer.setSize(w, h);
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(w, h);
    this.bloom.setSize(w, h);
  }

  setMarker(pos, type = 'mission') {
    this.markerPos = new THREE.Vector3(pos.x, this.city.getGroundHeight(pos.x, pos.z) + 0.02, pos.z);
    this.markerType = type;
    this.markerGroup.visible = true;
    this.markerGroup.position.copy(this.markerPos);
    const col = type === 'enemy' ? 0xd04b3d : type === 'police' ? 0x5e8dff : 0xe9bd5f;
    this.markerRing.material.color.setHex(col);
    this.markerRing2.material.color.setHex(col);
    this.markerBeam.material.uniforms.uColor.value.setHex(col);
    this.markerIcon.material.color.setHex(col);
  }

  clearMarker() {
    this.markerPos = null;
    this.markerGroup.visible = false;
  }

  addCash(v) {
    this.cash = Math.max(0, this.cash + v);
    this.ui.setCash(this.cash);
  }

  dialogue(name, text, duration) {
    this.ui.subtitle(name, text, duration);
  }

  spawnEnemies(points) {
    const enemies = [];
    for (const p of points) {
      const e = new Enemy(this.scene, { x: p.x, z: p.z });
      e.root.position.y = this.city.getGroundHeight(p.x, p.z);
      e.root.userData.character = e;
      this.enemies.push(e);
      enemies.push(e);
    }
    this.ui.toast('HOSTILES SPOTTED', 2.2);
    return enemies;
  }

  setWanted(n) {
    this.wanted = clamp(n, 0, 5);
    this.ui.setWanted(this.wanted);
    if (this.wanted > 0) {
      this.heatTimer = 0;
      if (this.police.length === 0) this.spawnPolice();
    } else {
      this.heatTimer = 0;
      for (const p of this.police) {
        p.car.setSiren(false);
        this.scene.remove(p.car.group);
        const ci = this.cars.indexOf(p.car);
        if (ci >= 0) this.cars.splice(ci, 1);
      }
      this.police = [];
      if (this.sirenAudio) { this.audio.stopSiren(); this.sirenAudio = false; }
    }
  }

  spawnPolice() {
    const count = Math.min(2, Math.max(1, this.wanted));
    let spawned = 0;
    for (let attempt = 0; attempt < 80 && spawned < count; attempt++) {
      const rx = this.city.landmarks ? CITY.roads[Math.floor(Math.random() * CITY.roads.length)] : 0;
      const rz = CITY.roads[Math.floor(Math.random() * CITY.roads.length)];
      const d = Math.hypot(rx - this.player.root.position.x, rz - this.player.root.position.z);
      if (d < 55 || d > 160) continue;
      const car = new Car(this.scene, {
        variant: 'police',
        name: 'Police Cruiser',
        color: 0x232832,
        x: rx + (Math.random() - 0.5) * 5,
        z: rz + (Math.random() - 0.5) * 5,
        rot: Math.random() * TAU,
      });
      car.group.position.y = 0.03;
      car.setSiren(true);
      car.isTraffic = false;
      this.police.push({ car, fire: 1.5 + Math.random(), stuck: 0, reverse: 0, last: car.group.position.clone() });
      this.cars.push(car);
      spawned++;
    }
    if (spawned > 0) {
      this.ui.toast('LCPD DISPATCHED', 2.4);
      this.audio.ensure();
      this.audio.startSiren();
      this.sirenAudio = true;
    }
  }

  updateDistrict() {
    const p = this.player.root.position;
    const d = this.city.getDistrict(p.x, p.z);
    this.ui.setDistrict(d.name, d.borough);
  }

  nearestCar() {
    const p = this.currentCar ? this.currentCar.group.position : this.player.root.position;
    let best = null;
    let bd = 4.2;
    for (const c of this.cars) {
      if (c === this.currentCar) continue;
      if (c.health <= 0) continue;
      const d = Math.hypot(c.group.position.x - p.x, c.group.position.z - p.z);
      if (d < bd) { bd = d; best = c; }
    }
    return best;
  }

  enterCar(car) {
    if (this.currentCar) return;
    if (!car) return;
    this.currentCar = car;
    if (car.isTraffic) { car.isTraffic = false; car.path = null; car.pathT = 0; }
    car.driver = 'player';
    car.setHeadlights(true);
    this.player.root.visible = false;
    this.player.aiming = false;
    this.input.aim = false;
    this.input.aimToggle = false;
    this.cameraYaw = car.yaw + Math.PI;
    this.cameraPitch = 0.18;
    this.audio.ensure();
    this.audio.startEngine();
    this.ui.reticle(false);
    this.ui.toast(car.name.toUpperCase(), 1.6);
    this.ui.fadeHints();
  }

  exitCar() {
    const car = this.currentCar;
    if (!car) return;
    if (Math.abs(car.speed) > 5.5) { this.ui.toast('SLOW DOWN TO EXIT', 1.4); return; }
    car.driver = null;
    car.setHeadlights(false);
    car.speed = 0;
    this.currentCar = null;
    this.audio.stopEngine();
    const side = new THREE.Vector3(Math.cos(car.yaw), 0, -Math.sin(car.yaw));
    let x = car.group.position.x + side.x * 1.8;
    let z = car.group.position.z + side.z * 1.8;
    const solved = this.city.resolveCollision(x, z, 0.42);
    this.player.root.position.set(solved.x, this.city.getGroundHeight(solved.x, solved.z), solved.z);
    this.player.root.visible = true;
    this.player.root.rotation.y = car.yaw;
    this.player.yaw = car.yaw;
    this.cameraYaw = car.yaw + Math.PI;
    this.cameraPitch = 0.17;
    this.cameraDist = 5.6;
  }

  damagePlayer(amount) {
    if (this.dead) return;
    this.combatTimer = 7;
    let dmg = amount;
    if (this.armor > 0) {
      const a = Math.min(this.armor, dmg * 0.75);
      this.armor -= a;
      dmg -= a;
    }
    this.health -= dmg;
    this.ui.setHealth(Math.max(0, this.health));
    this.ui.setArmor(this.armor);
    this.ui.damage(clamp(0.35 + amount / 30, 0.3, 0.9));
    this.cameraShake = Math.max(this.cameraShake, 0.12);
    if (this.health <= 0) this.die();
  }

  die() {
    if (this.dead) return;
    this.dead = true;
    this.deathTimer = 3;
    this.player.setDead();
    this.input.aim = false;
    this.input.aimToggle = false;
    this.ui.reticle(false);
    this.audio.stopEngine();
    if (this.currentCar) {
      this.currentCar.driver = null;
      this.currentCar.setHeadlights(false);
      this.currentCar.speed = 0;
      this.currentCar = null;
    }
    this.ui.subtitle('', '', 0);
    this.ui.el.subtitle.classList.remove('show');
    this.showWasted();
  }

  showWasted() {
    if (this.wastedEl) return;
    const d = document.createElement('div');
    d.id = 'wasted';
    d.innerHTML = '<span>WASTED</span><small>LIBERTY CITY MEDICAL CENTER</small>';
    Object.assign(d.style, {
      position: 'absolute', inset: '0', zIndex: '12', display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center', background: 'rgba(12,0,0,.62)',
      opacity: '0', transition: 'opacity .7s ease', pointerEvents: 'none',
      fontFamily: 'Arial Narrow, Arial', color: '#d4b5a5', textShadow: '0 3px 20px #000',
    });
    d.querySelector('span').style.cssText = 'font-size:clamp(44px,9vw,92px);font-weight:900;letter-spacing:14px;color:#b95141;filter:blur(.2px)';
    d.querySelector('small').style.cssText = 'font-size:10px;letter-spacing:5px;color:#8d8278;margin-top:8px';
    document.getElementById('app').appendChild(d);
    requestAnimationFrame(() => { d.style.opacity = '1'; });
    this.wastedEl = d;
  }

  respawn() {
    this.dead = false;
    this.deathTimer = 0;
    this.health = 100;
    this.armor = 50;
    this.stamina = 100;
    this.player.dead = false;
    this.player.deadTime = 0;
    this.player.body.rotation.z = 0;
    this.player.body.position.y = 0;
    this.player.root.visible = true;
    this.player.root.position.set(this.city.landmarks.spawn.x, this.city.getGroundHeight(this.city.landmarks.spawn.x, this.city.landmarks.spawn.z), this.city.landmarks.spawn.z);
    this.player.root.rotation.y = Math.PI;
    this.cameraYaw = -0.16;
    this.cameraPitch = 0.13;
    this.addCash(-100);
    this.setWanted(0);
    this.ui.setHealth(this.health);
    this.ui.setArmor(this.armor);
    this.ui.setStamina(this.stamina);
    this.ui.toast('HOSPITAL BILL  ·  -$100', 2.5);
    if (this.wastedEl) {
      this.wastedEl.style.opacity = '0';
      const el = this.wastedEl;
      this.wastedEl = null;
      setTimeout(() => el.remove(), 800);
    }
  }

  alertPeds(pos, radius = 22) {
    for (const p of this.peds) {
      if (p.dead) continue;
      if (p.root.position.distanceTo(pos) < radius) p.fleeFrom(pos);
    }
  }

  fireWeapon() {
    if (this.fireCooldown > 0 || this.reloadTimer > 0 || this.dead) return;
    if (this.ammo <= 0) {
      this.startReload();
      return;
    }
    this.fireCooldown = 0.16;
    this.ammo--;
    this.ui.setWeapon('GLOCK 17', this.ammo, this.reserve);
    this.cameraShake = Math.max(this.cameraShake, 0.1);
    this.cameraPitch = clamp(this.cameraPitch - 0.012, -0.25, 1.05);
    this.audio.gunshot(1);
    this.alertPeds(this.player.root.position, 28);

    const origin = this.camera.position.clone();
    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    // light aim assist
    let best = null;
    let bestScore = Infinity;
    for (const e of [...this.enemies, ...this.peds]) {
      if (e.dead) continue;
      const chest = e.root.position.clone().add(new THREE.Vector3(0, 1.15, 0));
      const to = chest.clone().sub(origin);
      const proj = to.dot(dir);
      if (proj < 0.5 || proj > 45) continue;
      const perp = to.clone().addScaledVector(dir, -proj).length();
      if (perp < 0.7 && proj < bestScore) { bestScore = proj; best = { e, chest, proj, perp }; }
    }
    let hitPoint = origin.clone().addScaledVector(dir, 55);
    let hitEntity = null;
    if (best && (this.input.mobile || best.perp < 0.42)) {
      const to = best.chest.clone().sub(origin).normalize();
      dir.copy(to);
      hitPoint = best.chest;
      hitEntity = best.e;
    } else {
      // manual ray-sphere for mouse precision
      for (const e of [...this.enemies, ...this.peds]) {
        if (e.dead) continue;
        const chest = e.root.position.clone().add(new THREE.Vector3(0, 1.15, 0));
        const to = chest.clone().sub(origin);
        const proj = to.dot(dir);
        if (proj < 0.5 || proj > 50) continue;
        const perp = to.clone().addScaledVector(dir, -proj).length();
        if (perp < 0.52 && proj < bestScore) { bestScore = proj; hitEntity = e; hitPoint = chest; }
      }
    }
    const muzzle = this.player.root.position.clone().add(new THREE.Vector3(0, 1.35, 0));
    this.playerForward.set(Math.sin(this.player.root.rotation.y), 0, Math.cos(this.player.root.rotation.y));
    muzzle.addScaledVector(this.playerForward, 0.55);
    this.effects.tracer(muzzle, hitPoint);
    this.effects.muzzle(muzzle);
    if (hitEntity) {
      const killed = hitEntity.hurt(34 + Math.random() * 12, this.player.root.position);
      this.effects.blood(hitPoint);
      if (hitEntity instanceof Enemy) {
        if (killed) {
          this.addCash(75);
          this.ui.toast('TARGET DOWN  ·  +$75', 1.4);
        }
      } else {
        if (!hitEntity.dead) this.ui.toast('CIVILIAN HIT  ·  WANTED', 1.8);
        this.setWanted(Math.min(5, this.wanted + 1));
      }
      if (killed && !(hitEntity instanceof Enemy)) this.effects.blood(hitPoint);
    } else {
      this.effects.sparks(hitPoint);
    }
    this.ui.reticle(true);
  }

  startReload() {
    if (this.reloadTimer > 0 || this.reserve <= 0 || this.ammo >= 12) return;
    this.reloadTimer = 1.35;
    this.audio.ui();
    this.ui.toast('RELOADING', 1.1);
  }

  finishReload() {
    const need = 12 - this.ammo;
    const take = Math.min(need, this.reserve);
    this.ammo += take;
    this.reserve -= take;
    this.ui.setWeapon('GLOCK 17', this.ammo, this.reserve);
  }

  punch() {
    if (this.punchCooldown > 0 || this.dead) return;
    this.punchCooldown = 0.42;
    this.player.punching = 0.32;
    this.audio.punch();
    this.cameraShake = Math.max(this.cameraShake, 0.07);
    const p = this.player.root.position;
    const fwd = new THREE.Vector3(Math.sin(this.player.root.rotation.y), 0, Math.cos(this.player.root.rotation.y));
    let target = null;
    let bd = 2.4;
    for (const e of [...this.enemies, ...this.peds]) {
      if (e.dead) continue;
      const v = e.root.position.clone().sub(p);
      v.y = 0;
      const d = v.length();
      if (d < bd && v.normalize().dot(fwd) > 0.25) { bd = d; target = e; }
    }
    if (target) {
      const killed = target.hurt(28, p);
      this.effects.blood(target.root.position.clone().add(new THREE.Vector3(0, 1.2, 0)));
      if (!(target instanceof Enemy) && !killed) this.setWanted(Math.min(5, this.wanted + 1));
    }
  }

  enemyShoot(enemy) {
    const p = this.player.root.position.clone().add(new THREE.Vector3(0, 1.2, 0));
    const origin = enemy.root.position.clone().add(new THREE.Vector3(0, 1.35, 0));
    const d = origin.distanceTo(p);
    this.audio.gunshot(clamp(0.6 - d / 80, 0.16, 0.6));
    this.effects.muzzle(origin);
    const hit = Math.random() < clamp(1 - d / 55, 0.25, 0.8);
    const end = hit ? p : p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3, Math.random() * 1.2, (Math.random() - 0.5) * 3));
    this.effects.tracer(origin, end);
    if (hit) {
      this.damagePlayer(6 + Math.random() * 6);
      this.effects.blood(p);
    }
    this.alertPeds(origin, 24);
  }

  policeShoot(cop, car) {
    const p = this.player.root.position.clone().add(new THREE.Vector3(0, 1.2, 0));
    const origin = car.group.position.clone().add(new THREE.Vector3(0, 1.5, 0));
    this.audio.gunshot(0.45);
    this.effects.muzzle(origin);
    const hit = Math.random() < 0.55;
    const end = hit ? p : p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 4, Math.random() * 2, (Math.random() - 0.5) * 4));
    this.effects.tracer(origin, end);
    if (hit) {
      this.damagePlayer(5 + Math.random() * 5);
      this.effects.blood(p);
    }
  }

  updatePlayer(dt) {
    if (this.dead) return;
    const input = this.input;
    const p = this.player.root.position;
    if (this.currentCar) {
      const car = this.currentCar;
      const throttle = input.forward;
      const steer = input.strafe;
      const brake = input.braking || (input.mobile && input.run);
      const handbrake = input.keys.has('ShiftLeft') || input.keys.has('ShiftRight') || (input.mobile && input.run && Math.abs(car.speed) > 5);
      const res = car.step(dt, { throttle, steer, brake, handbrake }, this.city);
      if (res.hit > 0.12 && Math.abs(car.speed) > 3) {
        this.audio.crash(clamp(Math.abs(car.speed) / 12, 0.3, 1));
        this.effects.sparks(new THREE.Vector3(car.group.position.x, 0.8, car.group.position.z));
        this.cameraShake = Math.max(this.cameraShake, 0.16);
        this.damagePlayer(1.5);
      }
      this.audio.updateEngine(car.speed, Math.max(0, throttle));
      p.copy(car.group.position);
      p.y += 1;
      this.player.root.visible = false;
      this.player.updatePose(dt, 0);
      this.cameraYaw = lerpAngle(this.cameraYaw, car.yaw + Math.PI, 1 - Math.exp(-3.8 * dt));
      this.cameraPitch = lerp(this.cameraPitch, 0.18, 1 - Math.exp(-2.5 * dt));
      this.cameraDist = lerp(this.cameraDist, 8.2 + clamp(Math.abs(car.speed) / 30, 0, 1) * 1.2, 1 - Math.exp(-3 * dt));
      if (input.consume('enter')) this.exitCar();
      if (input.consume('jump')) { /* consume while driving */ }
      if (input.consume('attack')) { this.audio.horn(); this.ui.toast('HORN', 0.7); }
      if (car.health <= 0 && Math.abs(car.speed) < 2) {
        this.ui.toast('ENGINE DEAD', 2);
      }
      // roadkill
      if (Math.abs(car.speed) > 5) {
        for (const e of [...this.peds, ...this.enemies]) {
          if (e.dead) continue;
          const d = Math.hypot(e.root.position.x - car.group.position.x, e.root.position.z - car.group.position.z);
          if (d < 2.1 && (e._hitCool || 0) <= 0) {
            e._hitCool = 0.8;
            e.hurt(60, car.group.position);
            this.effects.blood(e.root.position.clone().add(new THREE.Vector3(0, 1, 0)));
            this.cameraShake = Math.max(this.cameraShake, 0.12);
            if (!(e instanceof Enemy)) this.setWanted(Math.min(5, this.wanted + 1));
          }
        }
      }
      for (const e of [...this.peds, ...this.enemies]) e._hitCool = Math.max(0, (e._hitCool || 0) - dt);
      return;
    }

    // On foot
    const forward = input.forward;
    const strafe = input.strafe;
    const mag = Math.min(1, Math.hypot(forward, strafe));
    const aiming = input.aim;
    this.player.aiming = aiming;
    const canRun = input.sprinting && this.stamina > 1 && !aiming;
    let speed = aiming ? 1.7 : canRun ? 6.1 : 2.55;
    if (this.stamina <= 0) speed = Math.min(speed, 2.55);
    const camF = new THREE.Vector3(-Math.sin(this.cameraYaw), 0, -Math.cos(this.cameraYaw));
    const camR = new THREE.Vector3(Math.cos(this.cameraYaw), 0, -Math.sin(this.cameraYaw));
    const move = new THREE.Vector3().addScaledVector(camF, forward).addScaledVector(camR, strafe);
    if (move.lengthSq() > 0) move.normalize();
    if (move.lengthSq() > 0.01) {
      const nx = p.x + move.x * speed * dt;
      const nz = p.z + move.z * speed * dt;
      const solved = this.city.resolveCollision(nx, nz, 0.42);
      p.x = solved.x;
      p.z = solved.z;
      const targetYaw = aiming ? this.cameraYaw + Math.PI : Math.atan2(move.x, move.z);
      this.player.root.rotation.y = lerpAngle(this.player.root.rotation.y, targetYaw, 1 - Math.exp(-14 * dt));
      this.footstepDist += speed * dt;
      if (this.footstepDist > 1.1) { this.footstepDist = 0; this.audio.footstep(speed); }
    }
    p.y = this.city.getGroundHeight(p.x, p.z);
    this.player.speed = mag * speed;
    this.player.updatePose(dt, mag * speed);
    if (canRun && mag > 0.1) this.stamina = Math.max(0, this.stamina - dt * 15);
    else this.stamina = Math.min(100, this.stamina + dt * (aiming ? 7 : 13));
    this.ui.setStamina(this.stamina);

    if (input.consume('jump')) {
      this.playerJump = 4.5;
    }
    if (this.playerJump > 0) {
      this.playerJump -= dt * 12;
      p.y += Math.max(0, this.playerJump * 0.3);
    }

    if (input.consume('enter')) {
      if (this.nearCar) this.enterCar(this.nearCar);
    }
    if (input.consume('attack')) {
      if (aiming) this.fireWeapon();
      else this.punch();
    }
    if (input.aim && this.input.keys.has('KeyR')) this.startReload();
  }

  updateCamera(dt) {
    const target = new THREE.Vector3();
    if (this.currentCar) {
      target.copy(this.currentCar.group.position).add(new THREE.Vector3(0, 1.55, 0));
    } else {
      target.copy(this.player.root.position).add(new THREE.Vector3(0, 1.48, 0));
    }
    const look = this.input.look;
    this.cameraYaw -= look.x;
    this.cameraPitch = clamp(this.cameraPitch + look.y, -0.15, 1.0);
    const aiming = this.input.aim && !this.currentCar;
    const dist = this.cameraDist * (aiming ? 0.58 : 1);
    const pitch = aiming ? 0.12 : this.cameraPitch;
    const shoulder = aiming ? 0.55 : 0;
    const right = new THREE.Vector3(Math.cos(this.cameraYaw), 0, -Math.sin(this.cameraYaw));
    const desired = new THREE.Vector3(
      target.x + Math.sin(this.cameraYaw) * Math.cos(pitch) * dist + right.x * shoulder,
      target.y + Math.sin(pitch) * dist + 0.8,
      target.z + Math.cos(this.cameraYaw) * Math.cos(pitch) * dist + right.z * shoulder
    );
    // simple camera collision with building footprints
    let safeT = 1;
    for (let i = 1; i <= 12; i++) {
      const t = i / 12;
      const px = lerp(target.x, desired.x, t);
      const pz = lerp(target.z, desired.z, t);
      let blocked = false;
      for (const c of this.city.colliders) {
        if (px > c.minX - 0.3 && px < c.maxX + 0.3 && pz > c.minZ - 0.3 && pz < c.maxZ + 0.3) {
          blocked = true;
          break;
        }
      }
      if (blocked) { safeT = Math.max(0.15, (i - 1) / 12); break; }
    }
    if (safeT < 1) {
      desired.lerpVectors(target, desired, safeT);
      desired.y = Math.max(desired.y, target.y + 0.5);
    }
    this.camera.position.lerp(desired, 1 - Math.exp(-12 * dt));
    if (this.cameraShake > 0.001) {
      const s = this.cameraShake;
      this.camera.position.x += (Math.random() - 0.5) * s * 0.8;
      this.camera.position.y += (Math.random() - 0.5) * s * 0.8;
      this.camera.position.z += (Math.random() - 0.5) * s * 0.8;
      this.cameraShake *= Math.exp(-9 * dt);
    }
    this.camera.lookAt(target);
    if (aiming) {
      const lookTarget = target.clone().add(new THREE.Vector3(
        Math.sin(this.cameraYaw + Math.PI) * 30,
        0,
        Math.cos(this.cameraYaw + Math.PI) * 30
      ));
      this.camera.lookAt(lookTarget);
    }
    const targetFov = aiming ? 47 : 58;
    this.camera.fov = lerp(this.camera.fov, targetFov, 1 - Math.exp(-8 * dt));
    this.camera.updateProjectionMatrix();
  }

  updateEnemies(dt) {
    if (this.dead) return;
    for (const e of this.enemies) {
      if (!e) continue;
      const shot = e.update(dt, this.player.root.position, this.city, this.player);
      if (shot?.shoot) this.enemyShoot(e);
    }
  }

  updatePeds(dt) {
    for (const p of this.peds) {
      p.update(dt, this.player.root.position, this.city);
    }
  }

  updateTraffic(dt) {
    for (const c of this.traffic) {
      if (!c.path) continue;
      c.updatePath(dt, this.city, this.player.root.position);
    }
    for (const c of this.parked) c.updateVisual(dt);
  }

  updatePolice(dt) {
    if (this.wanted <= 0) {
      if (this.sirenAudio) { this.audio.stopSiren(); this.sirenAudio = false; }
      return;
    }
    if (this.police.length === 0) {
      this.policeSpawnTimer -= dt;
      if (this.policeSpawnTimer <= 0) { this.spawnPolice(); this.policeSpawnTimer = 4; }
      return;
    }
    let minDist = Infinity;
    for (const cop of this.police) {
      const car = cop.car;
      const target = this.player.root.position;
      const dx = target.x - car.group.position.x;
      const dz = target.z - car.group.position.z;
      const dist = Math.hypot(dx, dz);
      minDist = Math.min(minDist, dist);
      const desired = Math.atan2(dx, dz);
      let diff = ((desired - car.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI;
      let throttle = dist > 22 ? 1 : dist > 11 ? 0.42 : -0.1;
      let brake = dist < 8;
      let steer = clamp(-diff * 1.9, -1, 1);
      if (cop.reverse > 0) {
        cop.reverse -= dt;
        throttle = -1;
        steer = 0.8;
        brake = false;
      }
      const res = car.step(dt, { throttle, steer, brake, handbrake: false }, this.city);
      if (res.hit > 0.05) cop.stuck += dt * 2;
      if (Math.abs(car.speed) < 0.5 && dist > 10) cop.stuck += dt;
      else cop.stuck = Math.max(0, cop.stuck - dt);
      if (cop.stuck > 2.2) { cop.reverse = 1.1; cop.stuck = 0; }
      car.setSiren(true);
      cop.fire -= dt;
      if (dist < 34 && cop.fire <= 0 && !this.dead) {
        cop.fire = 1.1 + Math.random() * 1.3;
        this.policeShoot(cop, car);
      }
    }
    const near = this.police.some((p) => p.car.group.position.distanceTo(this.player.root.position) < 70);
    if (near) this.heatTimer = 0;
    else {
      this.heatTimer += dt;
      if (this.heatTimer > 13) {
        this.heatTimer = 0;
        this.setWanted(Math.max(0, this.wanted - 1));
        if (this.wanted > 0) this.ui.toast('HEAT DROPPING', 1.8);
        else this.ui.toast('YOU LOST THE COPS', 2.5);
      }
    }
    if (this.sirenAudio && !near) { this.audio.stopSiren(); this.sirenAudio = false; }
    if (!this.sirenAudio && near) { this.audio.startSiren(); this.sirenAudio = true; }
  }

  updateMarker(dt) {
    if (!this.markerGroup.visible) return;
    this.markerGroup.rotation.y += dt * 0.7;
    this.markerIcon.rotation.y += dt * 1.4;
    this.markerIcon.position.y = 2.8 + Math.sin(this.elapsed * 2.2) * 0.18;
    this.markerRing.rotation.z += dt * 0.4;
    this.markerRing2.rotation.z -= dt * 0.7;
    const pulse = 1 + Math.sin(this.elapsed * 2.5) * 0.05;
    this.markerRing.scale.setScalar(pulse);
    this.markerBeam.material.uniforms.uTime.value = this.elapsed;
  }

  updatePrompt() {
    if (this.dead) { this.ui.prompt(''); this.nearCar = null; return; }
    if (this.currentCar) {
      this.ui.prompt('Exit vehicle', this.input.mobile ? 'CAR' : 'F');
      this.nearCar = null;
      return;
    }
    this.nearCar = this.nearestCar();
    if (this.nearCar) {
      this.ui.prompt(`Enter ${this.nearCar.name}`, this.input.mobile ? 'CAR' : 'F');
    } else {
      this.ui.prompt('');
    }
  }

  updateHUD(dt) {
    this.minuteTimer += dt;
    if (this.minuteTimer > 20) {
      this.minuteTimer = 0;
      this.gameMinutes = (this.gameMinutes + 1) % 1440;
    }
    const h = Math.floor(this.gameMinutes / 60);
    const m = Math.floor(this.gameMinutes % 60);
    $('clock').textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    this.combatTimer = Math.max(0, this.combatTimer - dt);
    if (this.combatTimer === 0 && !this.dead && this.health < 100) {
      this.health = Math.min(100, this.health + dt * 2.2);
      this.ui.setHealth(this.health);
    }
    if (this.reloadTimer > 0) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) this.finishReload();
    }
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.punchCooldown = Math.max(0, this.punchCooldown - dt);
    this.ui.reticle(this.input.aim && !this.currentCar && !this.dead);
    this.ui.setStamina(this.stamina);
    this.updatePrompt();
    this.ui.update(dt);
  }

  updateMinimap() {
    const p = this.player.root.position;
    const yaw = this.currentCar ? this.currentCar.yaw : this.player.root.rotation.y;
    const blips = [];
    if (this.markerPos) blips.push({ x: this.markerPos.x, z: this.markerPos.z, kind: 'mission' });
    for (const e of this.enemies) if (!e.dead) blips.push({ x: e.root.position.x, z: e.root.position.z, kind: 'enemy' });
    for (const cop of this.police) blips.push({ x: cop.car.group.position.x, z: cop.car.group.position.z, kind: 'police' });
    this.ui.drawMap(this.city, { x: p.x, z: p.z, yaw }, this.markerPos, blips, { cameraYaw: this.cameraYaw });
  }

  render() {
    if (this.software) this.renderer.render(this.scene, this.camera);
    else this.composer.render();
  }

  animate() {
    requestAnimationFrame(this.animate);
    let dt = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += dt;
    if (this.dead) {
      this.deathTimer -= dt;
      this.player.updatePose(dt, 0);
      this.updateCamera(dt);
      this.effects.update(dt);
      this.city.update(dt, this.elapsed, this.camera.position);
      this.updateMarker(dt);
      this.ui.update(dt);
      this.render();
      if (this.deathTimer <= 0) this.respawn();
      return;
    }
    if (this.input.pressed.mute) {
      this.input.pressed.mute = false;
      this.audio.ensure();
      this.audio.setMuted(!this.audio.muted);
      this.ui.setSound(!this.audio.muted);
    }
    if (this.input.keys.has('KeyR') && !this.currentCar) this.startReload();
    this.updatePlayer(dt);
    this.updateEnemies(dt);
    this.updatePeds(dt);
    this.updateTraffic(dt);
    this.updatePolice(dt);
    this.updateCamera(dt);
    this.updateMarker(dt);
    this.updateHUD(dt);
    this.missions.update(dt);
    this.effects.update(dt);
    this.city.update(dt, this.elapsed, this.camera.position);
    this.updateDistrict();
    this.updateMinimap();
    if (this.markerPos) this.ui.setObjectiveDistance(Math.hypot(this.player.root.position.x - this.markerPos.x, this.player.root.position.z - this.markerPos.z));
    this.render();

    this.fpsFrames++;
    this.fpsTime += dt;
    if (this.fpsTime > 0.5) {
      this.ui.setFps(this.fpsFrames / this.fpsTime);
      this.fpsFrames = 0;
      this.fpsTime = 0;
    }
  }
}

try {
  new Game();
} catch (err) {
  console.error(err);
  const el = document.getElementById('loading');
  if (el) el.innerHTML = `<div style="max-width:80vw;text-align:center"><div class="load-title" style="font-size:22px;letter-spacing:4px">WEBGL ERROR</div><div style="font-size:11px;color:#b6b0a3;margin-top:12px;line-height:1.6">${String(err.message || err)}</div></div>`;
}
