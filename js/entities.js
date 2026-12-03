import * as THREE from 'three';
import { createSoldierModel, animateSoldier, createRagdoll } from './models/soldier.js';
import { MAT, blobShadow } from './models/materials.js';

const V = new THREE.Vector3();
const V2 = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export class Soldier {
  constructor(game, { team = 'enemy', role = 'rifleman', pos = new THREE.Vector3(), home = null }) {
    this.game = game;
    this.team = team;
    this.role = role;
    this.enemy = team === 'enemy';
    this.model = createSoldierModel(team, role);
    this.group = this.model.root;
    this.group.position.copy(pos);
    this.home = home ? home.clone() : pos.clone();
    this.pos = this.group.position;
    this.health = role === 'commando' ? 175 : role === 'sniper' ? 90 : team === 'ally' ? 125 : 100;
    this.maxHealth = this.health;
    this.alive = true;
    this.state = 'alive';
    this.speed = 0;
    this.facing = Math.random() * Math.PI * 2;
    this.fireTimer = 1 + Math.random() * 2;
    this.waypoint = this.pickWaypoint();
    this.waypointTimer = 0;
    this.aiming = false;
    this.target = null;
    this.ragdoll = null;
    this.phase = Math.random() * 10;
    this.deadTime = 0;
    this.flinch = 0;
    this.suppressed = 0;
    this.hitMeshes = [];
    this.markParts();
    this.group.rotation.y = this.facing;
    this.group.updateMatrixWorld(true);
    this.shadowBlob = blobShadow(1.15, 1.15, 0.26);
    this.group.add(this.shadowBlob);
    game.scene.add(this.group);
    game.hittables.push(this.group);
    game.soldiers.push(this);
    for (const m of this.hitMeshes) { m.userData.soldier = this; }
    game.audio?.radio();
  }

  markParts() {
    const m = this.model;
    m.headPivot.traverse(o => { if (o.isMesh) { o.userData.part = 'head'; this.hitMeshes.push(o); } });
    m.torso.traverse(o => { if (o.isMesh && o.userData.part !== 'head') { o.userData.part = 'body'; this.hitMeshes.push(o); } });
    m.armL.shoulder.traverse(o => { if (o.isMesh) { o.userData.part = 'limb'; this.hitMeshes.push(o); } });
    m.armR.shoulder.traverse(o => { if (o.isMesh) { o.userData.part = 'limb'; this.hitMeshes.push(o); } });
    m.legL.hip.traverse(o => { if (o.isMesh) { o.userData.part = 'limb'; this.hitMeshes.push(o); } });
    m.legR.hip.traverse(o => { if (o.isMesh) { o.userData.part = 'limb'; this.hitMeshes.push(o); } });
    this.group.traverse(o => { if (o.isMesh) o.userData.soldier = this; });
  }

  pickWaypoint() {
    const a = Math.random() * Math.PI * 2;
    const r = 6 + Math.random() * 18;
    return new THREE.Vector3(this.home.x + Math.cos(a) * r, 0, this.home.z + Math.sin(a) * r);
  }

  getTargetPosition() {
    const p = this.game.player;
    if (!p) return null;
    if (p.alive) {
      if (p.inVehicle && !p.inVehicle.destroyed) return p.inVehicle.group.position.clone().add(V2.set(0, 1.5, 0));
      return p.pos.clone().add(V2.set(0, 1.2, 0));
    }
    return null;
  }

  findTarget() {
    if (this.team === 'enemy') {
      let best = null, bestD = 78;
      const p = this.game.player;
      if (p?.alive) {
        const pp = p.inVehicle && !p.inVehicle.destroyed ? p.inVehicle.group.position : p.pos;
        const d = this.pos.distanceTo(pp);
        if (d < bestD) { best = { kind: 'player' }; bestD = d; }
      }
      for (const s of this.game.soldiers) {
        if (s === this || !s.alive || s.team !== 'ally') continue;
        const d = this.pos.distanceTo(s.pos);
        if (d < bestD) { best = { kind: 'soldier', soldier: s }; bestD = d; }
      }
      return best;
    } else {
      let best = null, bestD = 85;
      for (const s of this.game.soldiers) {
        if (s === this || !s.alive || s.team !== 'enemy') continue;
        const d = this.pos.distanceTo(s.pos);
        if (d < bestD) { best = { kind: 'soldier', soldier: s }; bestD = d; }
      }
      return best;
    }
  }

  update(dt, t) {
    if (!this.alive) {
      this.deadTime += dt;
      if (this.ragdoll) this.ragdoll.update(dt);
      return;
    }
    const target = this.findTarget();
    this.target = target;
    this.aiming = false;
    this.waypointTimer -= dt;

    if (target) {
      const tp = target.kind === 'player' ? this.getTargetPosition() : target.soldier.pos.clone().add(V2.set(0, 1.2, 0));
      if (tp) {
        const dx = tp.x - this.pos.x, dz = tp.z - this.pos.z;
        const dist = Math.hypot(dx, dz);
        this.facing = Math.atan2(-dx, -dz);
        this.aiming = true;
        this.speed = 0;
        // slight combat shuffle
        if (dist < 10) {
          this.pos.x -= (dx / Math.max(1, dist)) * dt * 1.2;
          this.pos.z -= (dz / Math.max(1, dist)) * dt * 1.2;
        } else if (dist > 40) {
          this.pos.x += (dx / Math.max(1, dist)) * dt * 1.4;
          this.pos.z += (dz / Math.max(1, dist)) * dt * 1.4;
          this.speed = 1.4;
        }
        this.fireTimer -= dt;
        if (this.fireTimer <= 0 && dist < 88) {
          this.fire(target, tp, dist);
          const base = this.role === 'sniper' ? 2.8 : this.role === 'commando' ? 0.8 : this.team === 'ally' ? 1.1 : 1.5;
          this.fireTimer = base + Math.random() * 1.2;
        }
      }
    } else {
      // patrol
      if (this.waypointTimer <= 0 || this.pos.distanceTo(this.waypoint) < 1.2) {
        this.waypoint = this.pickWaypoint();
        this.waypointTimer = 6 + Math.random() * 8;
      }
      const dx = this.waypoint.x - this.pos.x, dz = this.waypoint.z - this.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.4) {
        this.facing = Math.atan2(-dx, -dz);
        const sp = this.role === 'sniper' ? 1.2 : 1.8;
        this.pos.x += (dx / dist) * sp * dt;
        this.pos.z += (dz / dist) * sp * dt;
        this.speed = sp;
      }
    }

    // clamp to world
    const r = Math.hypot(this.pos.x, this.pos.z);
    if (r > 180) {
      this.pos.x *= 180 / r; this.pos.z *= 180 / r;
      this.waypoint = this.pickWaypoint();
    }
    // smooth turn
    const d = angleDiff(this.facing, this.group.rotation.y);
    this.group.rotation.y += d * Math.min(1, dt * 6);
    this.group.position.y = 0;
    this.flinch = Math.max(0, this.flinch - dt * 3.2);
    this.group.rotation.z = Math.sin(t * 42) * 0.045 * this.flinch;
    animateSoldier(this.model, t + this.phase, this.speed, this.aiming, dt);
  }

  fire(target, tp, dist) {
    this.group.updateMatrixWorld(true);
    const muzzle = new THREE.Vector3();
    this.model.muzzle.getWorldPosition(muzzle);
    const origin = muzzle.clone();
    const dir = tp.clone().sub(origin).normalize();
    const spread = this.role === 'sniper' ? 0.004 : 0.018;
    dir.x += (Math.random() - 0.5) * spread * 4;
    dir.y += (Math.random() - 0.5) * spread * 2;
    dir.z += (Math.random() - 0.5) * spread * 4;
    dir.normalize();
    const end = origin.clone().addScaledVector(dir, Math.min(120, dist + 8));
    this.game.effects.muzzle(origin, dir, this.role === 'sniper' ? 0.65 : 0.5);
    this.game.effects.tracer(origin, end, this.team === 'enemy' ? 0xff9a60 : 0xffe0a0, 0.55, 1);
    const pan = this.game.audioPan(origin);
    this.game.audio.shot(this.role === 'sniper' ? 'sniper' : 'rifle', pan, 0.45);
    const baseChance = this.role === 'sniper' ? 0.72 : this.role === 'commando' ? 0.55 : this.team === 'ally' ? 0.48 : 0.36;
    const chance = Math.max(0.12, baseChance * (1 - Math.max(0, dist - 20) / 140));
    const hit = Math.random() < chance;
    // near-miss crack + suppression when rounds pass close to the player
    if (!hit && this.team === 'enemy' && this.game.player?.alive) {
      const pp = this.game.player.inVehicle ? this.game.player.inVehicle.group.position : this.game.player.pos;
      const seg = end.clone().sub(origin);
      const tSeg = Math.max(0, Math.min(1, pp.clone().sub(origin).dot(seg) / Math.max(0.001, seg.lengthSq())));
      const closest = origin.clone().addScaledVector(seg, tSeg);
      const missDist = closest.distanceTo(pp.clone().add(new THREE.Vector3(0, 1.4, 0)));
      if (missDist < 3.2) {
        const amount = 1 - missDist / 3.2;
        this.game.audio?.whiz(this.game.audioPan(closest), amount);
        this.game.suppress = Math.min(1, (this.game.suppress || 0) + amount * 0.55);
      }
    }
    if (hit) {
      if (target.kind === 'player') {
        this.game.damagePlayer(this.role === 'sniper' ? 34 : this.role === 'commando' ? 16 : 11, this);
      } else if (target.soldier?.alive) {
        target.soldier.takeDamage(this.role === 'sniper' ? 55 : this.role === 'commando' ? 30 : 22, end, dir, new THREE.Vector3(dir.x, 0.4, dir.z).multiplyScalar(2.5), 'body');
      }
    }
  }

  takeDamage(amount, point, dir = new THREE.Vector3(), impulse = new THREE.Vector3(), part = 'body') {
    if (!this.alive) return false;
    const mult = part === 'head' ? 2.6 : part === 'limb' ? 0.75 : 1;
    this.health -= amount * mult;
    this.flinch = Math.min(1.6, this.flinch + (part === 'head' ? 1.4 : 0.8));
    this.game.effects.flesh(point, dir.clone().negate());
    this.game.audio.impact(this.game.audioPan(point), 'flesh');
    if (this.health <= 0) {
      this.die(impulse.clone().multiplyScalar(part === 'head' ? 2.2 : 1), point);
      return true;
    }
    return false;
  }

  die(impulse = new THREE.Vector3(), hitPoint = null, force = 1) {
    if (!this.alive) return;
    this.alive = false;
    this.state = 'dead';
    this.group.updateMatrixWorld(true);
    const anchors = {};
    for (const k in this.model.anchors) {
      anchors[k] = new THREE.Vector3();
      this.model.anchors[k].getWorldPosition(anchors[k]);
    }
    const imp = impulse.clone();
    if (imp.lengthSq() < 0.01) imp.set((Math.random() - 0.5) * 3, 1.2, (Math.random() - 0.5) * 3);
    this.ragdoll = createRagdoll(anchors, this.team, this.role, imp, hitPoint, force);
    this.game.scene.add(this.ragdoll.root);
    this.ragdoll.root.traverse(o => { if (o.isMesh) o.userData.ragdoll = this.ragdoll; });
    this.game.hittables.push(this.ragdoll.root);
    this.game.ragdolls.push(this.ragdoll);
    this.game.scene.remove(this.group);
    const idx = this.game.hittables.indexOf(this.group);
    if (idx >= 0) this.game.hittables.splice(idx, 1);
    this.game.audio.thud(this.game.audioPan(this.pos), 0.45);
    if (this.enemy) this.game.onEnemyKilled(this, hitPoint);
    else this.game.onAllyKilled(this);
    // limit corpses
    while (this.game.ragdolls.length > 30) {
      const old = this.game.ragdolls.shift();
      this.game.removeRagdoll(old);
    }
  }

  launch(impulse) {
    if (this.alive) {
      this.die(impulse, this.pos.clone().add(V2.set(0, 1, 0)), 2.4);
    } else if (this.ragdoll) {
      this.ragdoll.launch(impulse);
    }
  }
}

// ------------------------------------------------------------------
export class Vehicle {
  constructor(game, def, pos = new THREE.Vector3(), rotY = 0) {
    this.game = game;
    this.def = def;
    this.type = def.type;
    this.name = def.name;
    this.group = def.group;
    this.group.position.copy(pos);
    this.group.rotation.y = rotY;
    this.health = def.health;
    this.maxHealth = def.maxHealth;
    this.maxSpeed = def.maxSpeed;
    this.kind = def.kind;
    this.caliber = def.caliber;
    this.fireRate = def.fireRate;
    this.turret = def.turret;
    this.barrelPivot = def.barrelPivot;
    this.recoilGroup = def.recoilGroup;
    this.recoilBase = def.recoilGroup ? def.recoilGroup.position.z : 0;
    this.muzzle = def.muzzle;
    this.wheels = def.wheels || [];
    this.rotors = def.rotors || [];
    this.radar = def.radar;
    this.afterburners = def.afterburners || [];
    this.destroyed = false;
    this.falling = false;
    this.fallVel = 0;
    this.recoil = 0;
    this.cooldown = 0;
    this.phase = Math.random() * 10;
    this.speed = 0;
    this.steer = 0;
    this.dustAcc = 0;
    this.playerDriven = false;
    this.autoTimer = 2 + Math.random() * 4;
    this.burnTimer = 0;
    this.burnAcc = 0;
    this.camYaw = rotY + Math.PI;
    this.camPitch = 0.16;
    this.team = 'ally';
    this.flight = null;
    this.salvo = 0;
    this.salvoTimer = 0;
    if (this.kind === 'air') {
      this.flight = {
        center: new THREE.Vector3((Math.random() - 0.5) * 40, 0, -25 + (Math.random() - 0.5) * 40),
        radius: this.type === 'jet' ? 120 : 75,
        angle: Math.random() * Math.PI * 2,
        altitude: def.altitude || 30,
        speed: this.type === 'jet' ? 62 : 22
      };
      this.group.position.y = this.flight.altitude;
      this.group.rotation.y = Math.PI - this.flight.angle;
    }
    this.group.traverse(o => { if (o.isMesh) { o.userData.vehicle = this; o.castShadow = true; o.receiveShadow = true; } });
    game.scene.add(this.group);
    game.hittables.push(this.group);
    this.shadowBlob = blobShadow((def.width || 2.4) * 1.05, (def.length || 4.5) * 0.92, this.kind === 'air' ? 0.2 : 0.34);
    this.shadowBlob.position.set(pos.x, 0.018, pos.z);
    game.scene.add(this.shadowBlob);
    this.engineLoop = null;
  }

  update(dt, t) {
    if (this.shadowBlob) {
      this.shadowBlob.position.x = this.group.position.x;
      this.shadowBlob.position.z = this.group.position.z;
      this.shadowBlob.visible = this.group.position.y < 2.2;
      this.shadowBlob.material.opacity = this.destroyed ? 0.26 : this.kind === 'air' ? 0.18 : 0.34;
    }
    if (this.destroyed) {
      this.updateBurning(dt, t);
      return;
    }
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.recoil = Math.max(0, this.recoil - dt * 4.5);
    if (this.recoilGroup) this.recoilGroup.position.z = this.recoilBase + this.recoil * (this.type === 'tank' ? 0.45 : 0.3);
    this.updateSalvo(dt);

    // rotors
    for (const r of this.rotors) {
      r.rotation.y += dt * 28;
    }
    if (this.radar) this.radar.rotation.y += dt * 1.6;
    for (const f of this.afterburners) {
      f.scale.set(1, 0.16 + Math.random() * 0.1 + Math.abs(this.speed) * 0.001, 1);
      f.material.opacity = 0.6 + Math.random() * 0.3;
    }

    if (this.playerDriven) {
      // movement handled by game; wheels animate from speed
      for (const w of this.wheels) w.rotation.x += (this.speed / Math.max(0.2, this.def.wheelRadius || 0.5)) * dt;
      if (this.def.trackMats) for (const m of this.def.trackMats) m.map.offset.y -= this.speed * dt * 0.08;
      return;
    }

    if (this.kind === 'ground') {
      this.group.rotation.z *= Math.max(0, 1 - dt * 2.4);
      this.group.rotation.x *= Math.max(0, 1 - dt * 2.4);
    }

    if (this.kind === 'air') {
      this.autoFlight(dt, t);
      return;
    }

    // idle turret scan / auto engage
    const target = this.findGroundTarget(70);
    if (target && (this.caliber === 'mg' || this.caliber === 'aa') && this.turret) {
      this.aimAt(target.pos.clone().add(V2.set(0, 1, 0)), dt, 2.4);
      this.autoTimer -= dt;
      if (this.autoTimer <= 0) {
        this.fireAt(target.pos.clone().add(V2.set(0, 1, 0)));
        this.autoTimer = this.caliber === 'aa' ? 0.6 : 2.8;
      }
    } else if (this.turret) {
      const base = Math.sin(t * 0.22 + this.phase) * 0.65;
      this.turret.rotation.y += (base - this.turret.rotation.y) * Math.min(1, dt * 1.2);
      if (this.barrelPivot) this.barrelPivot.rotation.x += (0.05 + Math.sin(t * 0.4 + this.phase) * 0.05 - this.barrelPivot.rotation.x) * Math.min(1, dt * 1.4);
    }
    // static wheels
    for (const w of this.wheels) w.rotation.x += dt * 0.2;
  }

  findGroundTarget(range) {
    let best = null, bestD = range;
    for (const s of this.game.soldiers) {
      if (!s.alive || s.team !== 'enemy') continue;
      const d = this.group.position.distanceTo(s.pos);
      if (d < bestD) { best = s; bestD = d; }
    }
    return best;
  }

  aimAt(point, dt, speed = 2.2) {
    if (!this.turret) return;
    V.copy(point);
    this.group.worldToLocal(V);
    const yaw = Math.atan2(-V.x, -V.z);
    this.turret.rotation.y += angleDiff(yaw, this.turret.rotation.y) * Math.min(1, dt * speed);
    if (this.barrelPivot) {
      const dist = Math.hypot(V.x, V.z);
      const elev = Math.atan2(V.y - (this.turret.position.y + (this.barrelPivot.position.y || 0)), dist);
      const clamped = THREE.MathUtils.clamp(elev, -0.16, this.caliber === 'mortar' ? 1.2 : 0.45);
      this.barrelPivot.rotation.x += (clamped - this.barrelPivot.rotation.x) * Math.min(1, dt * speed);
    }
  }

  autoFlight(dt, t) {
    const f = this.flight;
    f.angle += (f.speed / f.radius) * dt;
    const x = f.center.x + Math.cos(f.angle) * f.radius;
    const z = f.center.z + Math.sin(f.angle) * f.radius;
    this.group.position.x += (x - this.group.position.x) * Math.min(1, dt * 4);
    this.group.position.z += (z - this.group.position.z) * Math.min(1, dt * 4);
    this.group.position.y += (f.altitude + Math.sin(t * 0.5 + this.phase) * 1.2 - this.group.position.y) * Math.min(1, dt * 1.5);
    const yaw = Math.PI - f.angle;
    this.group.rotation.y += angleDiff(yaw, this.group.rotation.y) * Math.min(1, dt * 2);
    this.group.rotation.z = Math.sin(t * 0.6 + this.phase) * 0.04;
    this.speed = f.speed;
    // weapon tracking & occasional ground support
    if (this.turret) {
      const target = this.findGroundTarget(160);
      if (target) {
        this.aimAt(target.pos.clone().add(V2.set(0, 0.5, 0)), dt, 1.2);
        this.autoTimer -= dt;
        if (this.autoTimer <= 0) {
          this.fireAt(target.pos.clone().add(V2.set(0, 0.3, 0)));
          this.autoTimer = this.type === 'jet' ? 7 : 5.5;
        }
      }
    }
  }

  fireAt(target) {
    if (this.destroyed || this.cooldown > 0) return;
    if (!this.muzzle) return;
    this.group.updateMatrixWorld(true);
    const origin = new THREE.Vector3();
    this.muzzle.getWorldPosition(origin);
    const dir = target.clone().sub(origin);
    if (dir.lengthSq() < 0.1) return;
    dir.normalize();
    const caliber = this.caliber;
    this.cooldown = this.fireRate;
    this.recoil = 1;
    this.game.effects.muzzle(origin, dir, caliber === 'cannon' || caliber === 'artillery' ? 1.8 : 0.7);
    const pan = this.game.audioPan(origin);
    const sound = caliber === 'cannon' || caliber === 'artillery' ? 'tank' : caliber === 'sniper' ? 'sniper' : 'mg';
    this.game.audio.shot(sound, pan, 0.8);
    if (caliber === 'cannon') {
      this.game.spawnProjectile({ pos: origin, dir, speed: 175, gravity: 2.5, type: 'shell', damage: 260, radius: 8, owner: this });
    } else if (caliber === 'rocket') {
      this.salvo = 6;
      this.salvoTimer = 0;
      this.salvoTarget = target.clone();
      this.game.audio.rocket(pan);
    } else if (caliber === 'mortar' || caliber === 'artillery') {
      const dist = Math.min(140, origin.distanceTo(target));
      const flight = caliber === 'mortar' ? 2.4 : 3.6;
      const t = flight;
      const vel = new THREE.Vector3((target.x - origin.x) / t, (target.y - origin.y + 0.5 * 9.8 * t * t) / t, (target.z - origin.z) / t);
      this.game.spawnProjectile({ pos: origin, dir: vel.clone().normalize(), vel, speed: vel.length(), gravity: 9.8, type: caliber, damage: caliber === 'mortar' ? 170 : 330, radius: caliber === 'mortar' ? 9 : 15, owner: this });
      this.game.audio.whoosh(pan, 0.7);
    } else if (caliber === 'antitank') {
      this.game.spawnProjectile({ pos: origin, dir, speed: 230, gravity: 1.5, type: 'shell', damage: 350, radius: 7, owner: this });
    } else if (caliber === 'aa') {
      this.game.spawnProjectile({ pos: origin, dir, speed: 280, gravity: 0.5, type: 'bullet', damage: 25, radius: 0, owner: this });
      this.game.spawnProjectile({ pos: origin.clone().add(V2.set(0.2, 0, 0)), dir, speed: 280, gravity: 0.5, type: 'bullet', damage: 25, radius: 0, owner: this });
    } else if (caliber === 'chaingun' || caliber === 'jet') {
      for (let i = 0; i < 2; i++) {
        const d = dir.clone();
        d.x += (Math.random() - 0.5) * 0.02; d.z += (Math.random() - 0.5) * 0.02;
        this.game.spawnProjectile({ pos: origin, dir: d.normalize(), speed: 260, gravity: 1, type: 'bullet', damage: 20, radius: 0, owner: this });
      }
    } else {
      this.game.fireVehicleMG(this, origin, dir, 18);
    }
  }

  updateSalvo(dt) {
    if (this.salvo > 0) {
      this.salvoTimer -= dt;
      if (this.salvoTimer <= 0) {
        this.salvoTimer = 0.14;
        this.salvo--;
        this.group.updateMatrixWorld(true);
        const origin = new THREE.Vector3();
        this.muzzle.getWorldPosition(origin);
        const target = (this.salvoTarget || this.game.getAimPoint()).clone();
        const dir = target.clone().sub(origin).normalize();
        dir.x += (Math.random() - 0.5) * 0.06; dir.y += (Math.random() - 0.5) * 0.05; dir.z += (Math.random() - 0.5) * 0.06;
        this.game.spawnProjectile({ pos: origin, dir: dir.normalize(), speed: 70, gravity: 0, type: 'rocket', damage: 170, radius: 10, owner: this });
        this.game.effects.smoke(origin.clone(), 1.2, 1.0, 0x8a7a60, new THREE.Vector3(0, 1, 0), 0.6);
        this.game.audio.rocket(this.game.audioPan(origin));
      }
    }
  }

  takeDamage(amount, point, dir = new THREE.Vector3()) {
    if (this.destroyed) return;
    this.health -= amount;
    this.game.effects.impact(point || this.group.position, dir, 'metal');
    this.game.audio.impact(this.game.audioPan(point || this.group.position), 'metal');
    if (this.health <= 0) this.destroy();
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.health = 0;
    this.playerDriven = false;
    const p = this.group.position.clone().add(V2.set(0, 1, 0));
    this.game.explode(p, this.kind === 'air' ? 12 : 9, this.kind === 'air' ? 300 : 220, { source: 'vehicle' });
    this.game.addKillFeed('', `${this.name} DESTROYED`, 'red');
    if (this.game.player.inVehicle === this) this.game.exitVehicle(true);
    // blacken
    this.group.traverse(o => {
      if (o.isMesh) {
        if (Array.isArray(o.material)) o.material = o.material.map(m => m.clone());
        else o.material = o.material.clone();
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) { if (m.color) m.color.multiplyScalar(0.22); m.roughness = 1; }
      }
    });
    if (this.kind === 'air') {
      this.falling = true;
      this.fallVel = 0;
    } else {
      if (this.turret) this.turret.rotation.y += Math.random() * 2;
      if (this.barrelPivot) this.barrelPivot.rotation.x = -0.2;
    }
    this.burnTimer = 26;
    if (this.engineLoop) { this.engineLoop.stop(); this.engineLoop = null; }
  }

  updateBurning(dt, t) {
    if (this.falling) {
      this.fallVel -= 18 * dt;
      this.group.position.y += this.fallVel * dt;
      this.group.rotation.z += dt * 1.4;
      this.group.rotation.x += dt * 0.7;
      if (this.group.position.y <= 0) {
        this.group.position.y = 0;
        this.falling = false;
        this.game.explode(this.group.position.clone().add(V2.set(0, 1, 0)), 12, 240, { source: 'vehicle' });
      }
      return;
    }
    if (this.burnTimer > 0) {
      this.burnTimer -= dt;
      this.burnAcc -= dt;
      if (this.burnAcc <= 0) {
        this.burnAcc = 0.12;
        const p = this.group.position.clone();
        p.x += (Math.random() - 0.5) * 2;
        p.y += 0.6 + Math.random() * 1.4;
        p.z += (Math.random() - 0.5) * 2;
        this.game.effects.fire(p, 0.5 + Math.random() * 0.7);
        if (Math.random() < 0.55) this.game.effects.smoke(p.clone().add(V2.set(0, 1.6, 0)), 1.2, 2.5, 0x4d463c, new THREE.Vector3((Math.random() - 0.5) * 0.5, 1.4, (Math.random() - 0.5) * 0.5), 0.4);
      }
    }
  }
}

// ------------------------------------------------------------------
export class Projectile {
  constructor(game, opts) {
    this.game = game;
    this.pos = opts.pos.clone();
    this.vel = opts.vel ? opts.vel.clone() : opts.dir.clone().multiplyScalar(opts.speed);
    this.speed = opts.speed;
    this.gravity = opts.gravity || 0;
    this.type = opts.type;
    this.damage = opts.damage || 0;
    this.radius = opts.radius || 0;
    this.owner = opts.owner || null;
    this.life = opts.life || 8;
    this.trailTimer = 0;
    this.dead = false;
    this.mesh = null;
    const color = this.type === 'bullet' ? 0xffe0a0 : this.type === 'rocket' ? 0xffb060 : this.type === 'mortar' ? 0x9a9a88 : 0xffc060;
    if (this.type !== 'bullet') {
      const g = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending });
      if (this.type === 'rocket') {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.6, 8), mat);
        m.rotation.x = Math.PI / 2;
        g.add(m);
        const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: game.effects.tex.glow, color: 0xffa040, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
        glow.scale.setScalar(0.8);
        glow.position.z = 0.4;
        g.add(glow);
      } else if (this.type === 'shell') {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.55, 8), mat);
        m.rotation.x = Math.PI / 2;
        g.add(m);
        const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: game.effects.tex.glow, color: 0xffd090, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
        glow.scale.setScalar(0.7);
        g.add(glow);
      } else {
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), mat);
        g.add(m);
      }
      g.position.copy(this.pos);
      game.scene.add(g);
      this.mesh = g;
    }
  }

  update(dt) {
    if (this.dead) return;
    this.life -= dt;
    if (this.life <= 0) { this.destroy(false); return; }
    const prev = this.pos.clone();
    this.vel.y -= this.gravity * dt;
    this.pos.addScaledVector(this.vel, dt);
    if (this.mesh) {
      this.mesh.position.copy(this.pos);
      this.mesh.quaternion.setFromUnitVectors(UP, this.vel.clone().normalize());
      if (this.type === 'rocket') {
        this.trailTimer -= dt;
        if (this.trailTimer <= 0) {
          this.trailTimer = 0.018;
          this.game.effects.smoke(this.pos.clone(), 0.35, 1.0, 0xb0a084, new THREE.Vector3((Math.random() - 0.5) * 0.2, 0.2, (Math.random() - 0.5) * 0.2), 0.55);
          this.game.effects.sprite(this.pos.clone(), 0.35, this.game.effects.tex.fire, 0xffb060, THREE.AdditiveBlending, 0.08, null, 0, 0.7, true, 0.7);
        }
      } else if (this.type === 'shell' || this.type === 'mortar') {
        this.trailTimer -= dt;
        if (this.trailTimer <= 0) {
          this.trailTimer = 0.035;
          this.game.effects.smoke(this.pos.clone(), 0.22, 0.7, 0xa89a80, null, 0.35);
        }
      }
    }
    const seg = this.pos.clone().sub(prev);
    const len = seg.length();
    if (len > 0.0001) {
      const hit = this.game.raycastSegment(prev, seg.clone().normalize(), len + 0.3, this.owner);
      if (hit) {
        const hp = hit.point;
        if (this.type === 'bullet') {
          this.game.handleProjectileHit(hit, this.damage, seg.clone().normalize(), this.owner);
          this.destroy(false);
          return;
        }
        this.explode(hp);
        return;
      }
    }
    if (this.pos.y <= 0.05) {
      this.pos.y = 0.05;
      if (this.type === 'bullet') this.destroy(false);
      else this.explode(this.pos.clone());
    }
  }

  explode(point) {
    this.game.explode(point, this.radius, this.damage, { source: this.owner ? 'vehicle' : 'player' });
    this.destroy(false);
  }

  destroy(exploded) {
    if (this.dead) return;
    this.dead = true;
    if (this.mesh) { this.game.scene.remove(this.mesh); this.mesh.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); }
    const i = this.game.projectiles.indexOf(this);
    if (i >= 0) this.game.projectiles.splice(i, 1);
  }
}
