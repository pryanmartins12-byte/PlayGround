import * as THREE from 'three';

function radialTexture(size, stops, noise = false) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  stops.forEach(([o, col]) => g.addColorStop(o, col));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  if (noise) {
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 80; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * size * 0.45;
      ctx.beginPath();
      ctx.arc(size / 2 + Math.cos(a) * r, size / 2 + Math.sin(a) * r, Math.random() * size * 0.1, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.35})`;
      ctx.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function bulletHoleTexture() {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 30);
  g.addColorStop(0, 'rgba(6,5,4,.95)');
  g.addColorStop(0.25, 'rgba(14,11,8,.9)');
  g.addColorStop(0.55, 'rgba(28,22,16,.5)');
  g.addColorStop(1, 'rgba(40,32,22,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = 'rgba(22,17,12,.55)';
  ctx.lineWidth = 1.1;
  for (let i = 0; i < 9; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 7 + Math.random() * 20;
    ctx.beginPath();
    ctx.moveTo(32 + Math.cos(a) * 4, 32 + Math.sin(a) * 4);
    ctx.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r);
    ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Effects {
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera;
    this.particles = [];
    this.tracers = [];
    this.shockwaves = [];
    this.lights = [];
    this.debris = [];
    this.scorches = [];
    this.decals = [];
    this.casings = [];
    this.tracersPool = [];
    this.tex = {
      glow: radialTexture(128, [[0, 'rgba(255,255,240,1)'], [0.25, 'rgba(255,210,130,.95)'], [0.6, 'rgba(255,110,30,.35)'], [1, 'rgba(255,60,0,0)']]),
      smoke: radialTexture(128, [[0, 'rgba(70,64,52,.8)'], [0.45, 'rgba(54,50,42,.55)'], [1, 'rgba(40,38,32,0)']], true),
      dust: radialTexture(128, [[0, 'rgba(210,185,140,.75)'], [0.5, 'rgba(180,155,110,.35)'], [1, 'rgba(160,140,100,0)']], true),
      spark: radialTexture(64, [[0, 'rgba(255,255,220,1)'], [0.3, 'rgba(255,190,80,.9)'], [1, 'rgba(255,80,0,0)']]),
      fire: radialTexture(128, [[0, 'rgba(255,250,210,1)'], [0.25, 'rgba(255,190,60,.95)'], [0.55, 'rgba(255,90,10,.55)'], [1, 'rgba(120,20,0,0)']], true)
    };
    this.scorchTex = radialTexture(256, [[0, 'rgba(10,8,6,.9)'], [0.4, 'rgba(20,16,10,.65)'], [0.75, 'rgba(40,32,20,.2)'], [1, 'rgba(0,0,0,0)']], true);
    this.holeTex = bulletHoleTexture();
    this.decalGeo = new THREE.PlaneGeometry(1, 1);
    this.decalMat = new THREE.MeshBasicMaterial({
      map: this.holeTex, transparent: true, opacity: 0.92, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4
    });
    this.casingGeo = new THREE.CylinderGeometry(0.011, 0.014, 0.055, 6);
    this.casingMat = new THREE.MeshStandardMaterial({ color: 0xc7a04a, metalness: 0.95, roughness: 0.3, envMapIntensity: 1.4 });
    this.temp = new THREE.Vector3();
  }

  sprite(pos, scale, tex, color = 0xffffff, blending = THREE.AdditiveBlending, life = 0.6, vel = null, gravity = 0, grow = 1, fade = true, opacity = 1) {
    const mat = new THREE.SpriteMaterial({ map: tex, color, transparent: true, opacity, depthWrite: false, blending });
    const s = new THREE.Sprite(mat);
    s.position.copy(pos);
    s.scale.setScalar(scale);
    this.scene.add(s);
    this.particles.push({
      obj: s, life, maxLife: life, vel: vel ? vel.clone() : new THREE.Vector3(), gravity, grow, fade, startScale: scale, spin: (Math.random() - 0.5) * 2, baseOpacity: opacity
    });
    return s;
  }

  muzzle(pos, dir, size = 1) {
    const p = pos.clone();
    this.sprite(p, 0.9 * size, this.tex.glow, 0xffd890, THREE.AdditiveBlending, 0.075, null, 0, 2.2, true, 1);
    this.sprite(p.clone().addScaledVector(dir, 0.25 * size), 0.55 * size, this.tex.spark, 0xfff0b0, THREE.AdditiveBlending, 0.06, null, 0, 1.4, true, 1);
    const light = new THREE.PointLight(0xffb45a, 9 * size, 14 * size, 2);
    light.position.copy(p);
    this.scene.add(light);
    this.lights.push({ light, life: 0.07, max: 0.07, intensity: 9 * size });
    for (let i = 0; i < 3; i++) {
      const v = dir.clone().multiplyScalar(3 + Math.random() * 5);
      v.x += (Math.random() - 0.5) * 2; v.y += (Math.random() - 0.5) * 2; v.z += (Math.random() - 0.5) * 2;
      this.sprite(p.clone(), 0.12, this.tex.spark, 0xffd080, THREE.AdditiveBlending, 0.18, v, 2, 0.3, true, 1);
    }
  }

  tracer(from, to, color = 0xffd27a, opacity = 0.75, width = 1) {
    const geo = new THREE.BufferGeometry().setFromPoints([from.clone(), to.clone()]);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.tracers.push({ line, life: 0.085, maxLife: 0.085, startOpacity: opacity });
    // bright core
    const geo2 = new THREE.BufferGeometry().setFromPoints([from.clone(), to.clone()]);
    const mat2 = new THREE.LineBasicMaterial({ color: 0xfff6d8, transparent: true, opacity: opacity * 0.7, depthWrite: false, blending: THREE.AdditiveBlending });
    const line2 = new THREE.Line(geo2, mat2);
    this.scene.add(line2);
    this.tracers.push({ line: line2, life: 0.06, maxLife: 0.06, startOpacity: opacity * 0.7 });
  }

  impact(pos, normal = new THREE.Vector3(0, 1, 0), kind = 'dirt') {
    if (kind === 'metal') {
      for (let i = 0; i < 8; i++) {
        const v = normal.clone().multiplyScalar(2 + Math.random() * 4);
        v.x += (Math.random() - 0.5) * 4; v.y += Math.random() * 4; v.z += (Math.random() - 0.5) * 4;
        this.sprite(pos.clone(), 0.1 + Math.random() * 0.1, this.tex.spark, 0xffd080, THREE.AdditiveBlending, 0.2 + Math.random() * 0.2, v, 12, 0.4, true, 1);
      }
      this.sprite(pos.clone(), 0.4, this.tex.glow, 0xffb060, THREE.AdditiveBlending, 0.07, null, 0, 1.5, true, 0.8);
    } else {
      for (let i = 0; i < 4; i++) {
        const v = normal.clone().multiplyScalar(0.7 + Math.random() * 1.5);
        v.x += (Math.random() - 0.5) * 1.6; v.y += Math.random() * 1.2; v.z += (Math.random() - 0.5) * 1.6;
        this.sprite(pos.clone(), 0.3 + Math.random() * 0.3, this.tex.dust, 0xcbb083, THREE.NormalBlending, 0.5 + Math.random() * 0.5, v, -1, 2.4, true, 0.7);
      }
      this.sprite(pos.clone(), 0.25, this.tex.glow, 0xffc070, THREE.AdditiveBlending, 0.05, null, 0, 1.4, true, 0.5);
    }
  }

  smoke(pos, scale = 0.6, life = 1.4, color = 0x6b6250, vel = null, opacity = 0.6) {
    return this.sprite(pos.clone(), scale, this.tex.smoke, color, THREE.NormalBlending, life, vel, -0.3, 2.0, true, opacity);
  }

  // small lingering puff that sells the muzzle blast
  muzzleSmoke(pos, dir, size = 1) {
    const p = pos.clone();
    const v = dir.clone().multiplyScalar(1.2 + Math.random() * 1.4);
    v.y += 0.35 + Math.random() * 0.4;
    this.sprite(p, 0.3 * size, this.tex.smoke, 0x9b9484, THREE.NormalBlending, 0.55 + Math.random() * 0.35, v, 0.4, 2.4, true, 0.18);
  }

  // bright, short lived blood mist on personnel hits
  flesh(pos, dir) {
    const p = pos.clone();
    for (let i = 0; i < 5; i++) {
      const v = dir.clone().multiplyScalar(0.6 + Math.random() * 1.2);
      v.x += (Math.random() - 0.5) * 1.4;
      v.y += 0.2 + Math.random() * 0.8;
      v.z += (Math.random() - 0.5) * 1.4;
      this.sprite(p.clone(), 0.16 + Math.random() * 0.2, this.tex.smoke, 0x5e120c, THREE.NormalBlending, 0.28 + Math.random() * 0.25, v, -3, 1.8, true, 0.5);
    }
    this.sprite(p.clone(), 0.22, this.tex.dust, 0x6d1a12, THREE.NormalBlending, 0.22, null, 0, 2.2, true, 0.45);
  }

  decal(pos, normal, scale = 0.22) {
    if (!normal) return;
    const m = new THREE.Mesh(this.decalGeo, this.decalMat);
    m.position.copy(pos).addScaledVector(normal, 0.012);
    m.lookAt(m.position.clone().add(normal));
    m.rotateZ(Math.random() * Math.PI * 2);
    const s = scale * (0.75 + Math.random() * 0.6);
    m.scale.set(s, s, s);
    m.renderOrder = 2;
    this.scene.add(m);
    this.decals.push({ obj: m, life: 26 + Math.random() * 10 });
    while (this.decals.length > 120) {
      const old = this.decals.shift();
      this.scene.remove(old.obj);
    }
  }

  casing(pos, dir, right) {
    const m = new THREE.Mesh(this.casingGeo, this.casingMat);
    m.position.copy(pos);
    m.castShadow = true;
    this.scene.add(m);
    const v = right.clone().multiplyScalar(1.6 + Math.random() * 1.4);
    v.y += 1.2 + Math.random() * 1.2;
    v.addScaledVector(dir, -0.4);
    this.casings.push({
      obj: m, vel: v, life: 3.2 + Math.random() * 1.5,
      rot: new THREE.Vector3((Math.random() - 0.5) * 22, (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 22)
    });
    while (this.casings.length > 64) {
      const old = this.casings.shift();
      this.scene.remove(old.obj);
    }
  }

  dustTrail(pos, vel, size = 0.6, life = 0.9) {
    this.sprite(pos.clone(), size, this.tex.dust, 0xc7ab7c, THREE.NormalBlending, life, vel, -0.35, 2.6, true, 0.4);
  }

  explosion(pos, size = 1, opts = {}) {
    const p = pos.clone();
    const big = size;
    this.sprite(p, 2.4 * big, this.tex.glow, 0xffd090, THREE.AdditiveBlending, 0.14, null, 0, 2.2, true, 1);
    this.sprite(p, 1.7 * big, this.tex.fire, 0xffffff, THREE.AdditiveBlending, 0.35, new THREE.Vector3(0, 1, 0), 2, 2.4, true, 0.95);
    for (let i = 0; i < Math.round(10 + 8 * big); i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 1.4 * big;
      const v = new THREE.Vector3(Math.cos(a) * (1 + Math.random() * 4) * big, 1.5 + Math.random() * 5 * big, Math.sin(a) * (1 + Math.random() * 4) * big);
      this.sprite(p.clone().add(new THREE.Vector3(Math.cos(a) * r, Math.random() * 1.2, Math.sin(a) * r)), (1.0 + Math.random() * 1.6) * big, this.tex.fire, 0xffe0a0, THREE.AdditiveBlending, 0.3 + Math.random() * 0.5, v, -2, 2.2, true, 0.85);
    }
    for (let i = 0; i < Math.round(14 + 12 * big); i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 2.0 * big;
      const v = new THREE.Vector3(Math.cos(a) * (0.5 + Math.random() * 2.4) * big, 1.2 + Math.random() * 3.2 * big, Math.sin(a) * (0.5 + Math.random() * 2.4) * big);
      this.sprite(p.clone().add(new THREE.Vector3(Math.cos(a) * r, Math.random() * 1.4, Math.sin(a) * r)), (1.2 + Math.random() * 2.2) * big, this.tex.smoke, 0x5d5648, THREE.NormalBlending, 1.8 + Math.random() * 1.8, v, -0.5, 2.4, true, 0.55);
    }
    for (let i = 0; i < Math.round(18 + 18 * big); i++) {
      const v = new THREE.Vector3((Math.random() - 0.5) * 14 * big, 3 + Math.random() * 11 * big, (Math.random() - 0.5) * 14 * big);
      this.sprite(p.clone(), 0.12 + Math.random() * 0.16, this.tex.spark, 0xffc060, THREE.AdditiveBlending, 0.6 + Math.random() * 0.8, v, 14, 0.5, true, 1);
    }
    // debris chunks
    const n = Math.round(5 + 7 * big);
    for (let i = 0; i < n; i++) {
      const geo = new THREE.BoxGeometry(0.08 + Math.random() * 0.2, 0.05 + Math.random() * 0.16, 0.08 + Math.random() * 0.22);
      const mat = new THREE.MeshStandardMaterial({ color: Math.random() > 0.5 ? 0x3a3a30 : 0x6f6248, roughness: 0.9, metalness: 0.2 });
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(p);
      m.castShadow = true;
      this.scene.add(m);
      this.debris.push({
        obj: m, life: 4 + Math.random() * 2, vel: new THREE.Vector3((Math.random() - 0.5) * 10 * big, 4 + Math.random() * 10 * big, (Math.random() - 0.5) * 10 * big),
        rot: new THREE.Vector3(Math.random() * 8, Math.random() * 8, Math.random() * 8)
      });
    }
    // shockwave ring
    const ringGeo = new THREE.RingGeometry(0.4, 0.62, 32);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.copy(p);
    ring.position.y = Math.max(0.08, p.y);
    ring.rotation.x = -Math.PI / 2;
    this.scene.add(ring);
    this.shockwaves.push({ obj: ring, life: 0.5, maxLife: 0.5, startScale: 1, endScale: 8 * big });
    // flash light
    const light = new THREE.PointLight(0xff8a3a, 60 * big, 34 * big, 2);
    light.position.copy(p);
    light.position.y += 0.5;
    this.scene.add(light);
    this.lights.push({ light, life: 0.36, max: 0.36, intensity: 60 * big });
    // scorch
    if (opts.scorch !== false && p.y < 2) {
      const mat = new THREE.MeshBasicMaterial({ map: this.scorchTex, transparent: true, opacity: 0.85, depthWrite: false });
      const s = new THREE.Mesh(new THREE.PlaneGeometry(3.2 * big, 3.2 * big), mat);
      s.rotation.x = -Math.PI / 2;
      s.position.set(p.x, 0.025, p.z);
      this.scene.add(s);
      this.scorches.push(s);
      if (this.scorches.length > 40) {
        const old = this.scorches.shift();
        old.geometry.dispose(); old.material.dispose(); this.scene.remove(old);
      }
    }
    // dust ring
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const v = new THREE.Vector3(Math.cos(a) * 5 * big, 0.4, Math.sin(a) * 5 * big);
      this.sprite(p.clone().add(new THREE.Vector3(Math.cos(a) * 0.8, 0.2, Math.sin(a) * 0.8)), 1.2 * big, this.tex.dust, 0xc4a877, THREE.NormalBlending, 1.2, v, -0.2, 2.6, true, 0.55);
    }
  }

  fire(pos, scale = 0.5) {
    const p = pos.clone();
    this.sprite(p, scale * (0.8 + Math.random() * 0.4), this.tex.fire, 0xffd090, THREE.AdditiveBlending, 0.25 + Math.random() * 0.2, new THREE.Vector3((Math.random() - 0.5) * 0.6, 1.4 + Math.random(), (Math.random() - 0.5) * 0.6), 0.4, 0.5, true, 0.9);
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.obj);
        p.obj.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      const t = 1 - p.life / p.maxLife;
      p.vel.y += p.gravity * dt;
      p.obj.position.addScaledVector(p.vel, dt);
      const s = p.startScale * (1 + (p.grow - 1) * t);
      p.obj.scale.setScalar(s);
      p.obj.material.rotation += p.spin * dt;
      if (p.fade) p.obj.material.opacity = Math.max(0, p.baseOpacity * (1 - t));
      if (p.obj.material.opacity === 0) p.obj.visible = false;
    }
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.life -= dt;
      if (tr.life <= 0) {
        this.scene.remove(tr.line);
        tr.line.geometry.dispose();
        tr.line.material.dispose();
        this.tracers.splice(i, 1);
      } else {
        tr.line.material.opacity = (tr.life / tr.maxLife) * tr.startOpacity;
      }
    }
    for (let i = this.lights.length - 1; i >= 0; i--) {
      const l = this.lights[i];
      l.life -= dt;
      if (l.life <= 0) {
        this.scene.remove(l.light);
        this.lights.splice(i, 1);
      } else {
        l.light.intensity = l.intensity * (l.life / l.max);
      }
    }
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.life -= dt;
      if (d.life <= 0) {
        this.scene.remove(d.obj);
        d.obj.geometry.dispose(); d.obj.material.dispose();
        this.debris.splice(i, 1);
        continue;
      }
      d.vel.y -= 20 * dt;
      d.obj.position.addScaledVector(d.vel, dt);
      d.obj.rotation.x += d.rot.x * dt;
      d.obj.rotation.y += d.rot.y * dt;
      d.obj.rotation.z += d.rot.z * dt;
      if (d.obj.position.y < 0.08) {
        d.obj.position.y = 0.08;
        d.vel.y *= -0.25;
        d.vel.x *= 0.7; d.vel.z *= 0.7;
      }
    }
    for (let i = this.decals.length - 1; i >= 0; i--) {
      const d = this.decals[i];
      d.life -= dt;
      if (d.life <= 0) {
        this.scene.remove(d.obj);
        this.decals.splice(i, 1);
      }
    }
    for (let i = this.casings.length - 1; i >= 0; i--) {
      const c = this.casings[i];
      c.life -= dt;
      if (c.life <= 0) {
        this.scene.remove(c.obj);
        this.casings.splice(i, 1);
        continue;
      }
      c.vel.y -= 18 * dt;
      c.obj.position.addScaledVector(c.vel, dt);
      c.obj.rotation.x += c.rot.x * dt;
      c.obj.rotation.y += c.rot.y * dt;
      c.obj.rotation.z += c.rot.z * dt;
      if (c.obj.position.y < 0.03) {
        c.obj.position.y = 0.03;
        c.vel.y *= -0.32;
        c.vel.x *= 0.62; c.vel.z *= 0.62;
        c.rot.multiplyScalar(0.55);
      }
    }
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.scene.remove(s.obj); s.obj.geometry.dispose(); s.obj.material.dispose();
        this.shockwaves.splice(i, 1);
      } else {
        const t = 1 - s.life / s.maxLife;
        const sc = s.startScale + (s.endScale - s.startScale) * Math.sqrt(t);
        s.obj.scale.setScalar(sc);
        s.obj.material.opacity = (1 - t) * 0.55;
      }
    }
  }

  clear() {
    for (const p of this.particles) { this.scene.remove(p.obj); p.obj.material.dispose(); }
    for (const t of this.tracers) { this.scene.remove(t.line); t.line.geometry.dispose(); t.line.material.dispose(); }
    for (const l of this.lights) this.scene.remove(l.light);
    for (const d of this.debris) { this.scene.remove(d.obj); d.obj.geometry.dispose(); d.obj.material.dispose(); }
    for (const s of this.shockwaves) { this.scene.remove(s.obj); s.obj.geometry.dispose(); s.obj.material.dispose(); }
    for (const d of this.decals) this.scene.remove(d.obj);
    for (const c of this.casings) this.scene.remove(c.obj);
    this.particles = []; this.tracers = []; this.lights = []; this.debris = []; this.shockwaves = [];
    this.decals = []; this.casings = [];
  }
}
