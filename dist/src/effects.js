import * as THREE from 'three';
import { makeGlowTexture, makeSmokeTexture, rand, clamp } from './util.js';

const PARTICLE_VERT = /* glsl */`
  attribute float aSize;
  attribute float aAlpha;
  attribute vec3 aColor;
  uniform float uScale;
  varying float vAlpha;
  varying vec3 vColor;
  void main() {
    vAlpha = aAlpha;
    vColor = aColor;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uScale / max(0.2, -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`;
const PARTICLE_FRAG = /* glsl */`
  uniform sampler2D uTex;
  varying float vAlpha;
  varying vec3 vColor;
  void main() {
    vec4 t = texture2D(uTex, gl_PointCoord);
    if (t.a * vAlpha < 0.004) discard;
    gl_FragColor = vec4(vColor, t.a * vAlpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

class ParticlePool {
  constructor(scene, count, texture, blending, renderOrder) {
    this.count = count;
    this.cursor = 0;
    this.tex = texture;
    const geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(count * 3);
    this.col = new Float32Array(count * 3);
    this.size = new Float32Array(count);
    this.alpha = new Float32Array(count);
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1));
    this.geo = geo;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uTex: { value: texture }, uScale: { value: 600 } },
      vertexShader: PARTICLE_VERT,
      fragmentShader: PARTICLE_FRAG,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = renderOrder;
    scene.add(this.points);

    this.vel = new Float32Array(count * 3);
    this.life = new Float32Array(count);
    this.maxLife = new Float32Array(count);
    this.s0 = new Float32Array(count);
    this.s1 = new Float32Array(count);
    this.c0 = new Float32Array(count * 3);
    this.c1 = new Float32Array(count * 3);
    this.drag = new Float32Array(count);
    this.grav = new Float32Array(count);
    this.a0 = new Float32Array(count);
    this.grow = new Float32Array(count);
    this.tmp = new THREE.Color();
  }

  spawn(o) {
    const i = this.cursor; this.cursor = (this.cursor + 1) % this.count;
    const i3 = i * 3;
    this.pos[i3] = o.x; this.pos[i3 + 1] = o.y; this.pos[i3 + 2] = o.z;
    this.vel[i3] = o.vx || 0; this.vel[i3 + 1] = o.vy || 0; this.vel[i3 + 2] = o.vz || 0;
    this.life[i] = this.maxLife[i] = o.life || 1;
    this.s0[i] = o.size || 1; this.s1[i] = o.size1 ?? (o.size || 1) * 1.6;
    this.c0[i3] = o.r0 ?? 1; this.c0[i3 + 1] = o.g0 ?? 1; this.c0[i3 + 2] = o.b0 ?? 1;
    this.c1[i3] = o.r1 ?? o.r0 ?? 1; this.c1[i3 + 1] = o.g1 ?? o.g0 ?? 1; this.c1[i3 + 2] = o.b1 ?? o.b0 ?? 1;
    this.drag[i] = o.drag ?? 0.6; this.grav[i] = o.gravity ?? 0;
    this.a0[i] = o.alpha ?? 0.8;
    this.alpha[i] = 0.0001;
    this.size[i] = this.s0[i];
    this.col[i3] = this.c0[i3]; this.col[i3 + 1] = this.c0[i3 + 1]; this.col[i3 + 2] = this.c0[i3 + 2];
  }

  update(dt) {
    const { pos, vel, life, maxLife, size, alpha, col, c0, c1, s0, s1, drag, grav, a0 } = this;
    for (let i = 0; i < this.count; i++) {
      if (life[i] <= 0) { if (alpha[i] !== 0) { alpha[i] = 0; } continue; }
      life[i] -= dt;
      if (life[i] <= 0) { alpha[i] = 0; continue; }
      const t = 1 - life[i] / maxLife[i];
      const i3 = i * 3;
      const d = Math.exp(-drag[i] * dt);
      vel[i3] *= d; vel[i3 + 2] *= d;
      vel[i3 + 1] = vel[i3 + 1] * d - grav[i] * dt;
      pos[i3] += vel[i3] * dt; pos[i3 + 1] += vel[i3 + 1] * dt; pos[i3 + 2] += vel[i3 + 2] * dt;
      const fadeIn = Math.min(1, t * 10);
      const fadeOut = 1 - t;
      alpha[i] = a0[i] * fadeIn * fadeOut;
      size[i] = s0[i] + (s1[i] - s0[i]) * t;
      col[i3] = c0[i3] + (c1[i3] - c0[i3]) * t;
      col[i3 + 1] = c0[i3 + 1] + (c1[i3 + 1] - c0[i3 + 1]) * t;
      col[i3 + 2] = c0[i3 + 2] + (c1[i3 + 2] - c0[i3 + 2]) * t;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.aColor.needsUpdate = true;
    this.geo.attributes.aSize.needsUpdate = true;
    this.geo.attributes.aAlpha.needsUpdate = true;
  }
}

function craterTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(14,11,8,.92)');
  grd.addColorStop(.35, 'rgba(28,22,16,.8)');
  grd.addColorStop(.7, 'rgba(45,35,24,.4)');
  grd.addColorStop(1, 'rgba(45,35,24,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const rng = Math.random;
  for (let i = 0; i < 30; i++) {
    g.fillStyle = `rgba(15,12,9,${.15 + rng() * .3})`;
    const a = rng() * Math.PI * 2, r = 18 + rng() * 38;
    g.beginPath(); g.ellipse(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 2 + rng() * 6, 1 + rng() * 4, a, 0, 7); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Effects {
  constructor(scene) {
    this.scene = scene;
    const glow = makeGlowTexture();
    const smoke = makeSmokeTexture();
    this.smoke = new ParticlePool(scene, 900, smoke, THREE.NormalBlending, 2);
    this.fire = new ParticlePool(scene, 700, glow, THREE.AdditiveBlending, 3);
    this.dust = new ParticlePool(scene, 500, smoke, THREE.NormalBlending, 1);
    this.debris = new ParticlePool(scene, 260, smoke, THREE.NormalBlending, 2);

    // tracers
    this.tracerCount = 90;
    this.tracerCursor = 0;
    const tg = new THREE.BufferGeometry();
    this.tPos = new Float32Array(this.tracerCount * 6);
    this.tCol = new Float32Array(this.tracerCount * 6);
    tg.setAttribute('position', new THREE.BufferAttribute(this.tPos, 3));
    tg.setAttribute('color', new THREE.BufferAttribute(this.tCol, 3));
    this.tracers = new THREE.LineSegments(tg, new THREE.LineBasicMaterial({
      vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 1
    }));
    this.tracers.frustumCulled = false;
    this.tracers.renderOrder = 4;
    scene.add(this.tracers);
    this.tLife = new Float32Array(this.tracerCount);
    this.tMax = new Float32Array(this.tracerCount);
    this.tFrom = new Float32Array(this.tracerCount * 3);
    this.tTo = new Float32Array(this.tracerCount * 3);
    this.tColor = new Float32Array(this.tracerCount * 3);

    // shockwave rings
    this.rings = [];
    const ringGeo = new THREE.RingGeometry(0.62, 1, 40);
    this.ringGeo = ringGeo;
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({
        color: 0xffb46a, transparent: true, opacity: 0, side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending, depthWrite: false
      }));
      m.rotation.x = -Math.PI / 2; m.visible = false; m.renderOrder = 5;
      scene.add(m); this.rings.push({ mesh: m, life: 0, max: 1, size: 1 });
    }

    // flash lights
    this.lights = [];
    for (let i = 0; i < 4; i++) {
      const l = new THREE.PointLight(0xffa04a, 0, 60, 2);
      l.position.set(0, 2, 0); scene.add(l);
      this.lights.push({ light: l, life: 0, max: .3, power: 0 });
    }

    // craters
    this.craters = [];
    const ct = craterTexture();
    const cgeo = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(cgeo, new THREE.MeshBasicMaterial({
        map: ct, transparent: true, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -4
      }));
      m.rotation.x = -Math.PI / 2; m.visible = false; m.renderOrder = 0;
      scene.add(m); this.craters.push({ mesh: m, life: 0 });
    }
    this.craterCursor = 0;

    // muzzle flashes (sprites)
    this.flashes = [];
    const ft = makeGlowTexture(64, 'rgba(255,255,255,1)', 'rgba(255,190,90,.8)');
    for (let i = 0; i < 10; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({
        map: ft, color: 0xffd9a0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0
      }));
      s.visible = false; s.renderOrder = 6; scene.add(s);
      this.flashes.push({ sprite: s, life: 0, max: .08, size: 1 });
    }
    this.flashCursor = 0;
    this.shake = 0;
    this.time = 0;
  }

  setViewport(height, fov) {
    const scale = height / (2 * Math.tan((fov * Math.PI / 180) / 2));
    this.smoke.mat.uniforms.uScale.value = scale;
    this.fire.mat.uniforms.uScale.value = scale;
    this.dust.mat.uniforms.uScale.value = scale;
    this.debris.mat.uniforms.uScale.value = scale;
  }

  addShake(v) { this.shake = Math.min(1.6, this.shake + v); }

  tracer(from, to, color = 0xffd08a) {
    const i = this.tracerCursor; this.tracerCursor = (this.tracerCursor + 1) % this.tracerCount;
    const i6 = i * 6, i3 = i * 3;
    this.tPos[i6] = from.x; this.tPos[i6 + 1] = from.y; this.tPos[i6 + 2] = from.z;
    this.tPos[i6 + 3] = to.x; this.tPos[i6 + 4] = to.y; this.tPos[i6 + 5] = to.z;
    const c = new THREE.Color(color);
    this.tColor[i3] = c.r; this.tColor[i3 + 1] = c.g; this.tColor[i3 + 2] = c.b;
    this.tLife[i] = this.tMax[i] = 0.075;
    this.tCol[i6] = c.r; this.tCol[i6 + 1] = c.g; this.tCol[i6 + 2] = c.b;
    this.tCol[i6 + 3] = c.r * .5; this.tCol[i6 + 4] = c.g * .5; this.tCol[i6 + 5] = c.b * .5;
  }

  muzzleFlash(pos, size = 0.55) {
    const f = this.flashes[this.flashCursor]; this.flashCursor = (this.flashCursor + 1) % this.flashes.length;
    f.sprite.position.copy(pos); f.sprite.visible = true;
    f.sprite.material.opacity = 1; f.sprite.material.rotation = Math.random() * 6;
    f.life = f.max = 0.055; f.size = size;
    f.sprite.scale.setScalar(size);
    const l = this.lights[0];
    l.light.position.copy(pos); l.light.color.setHex(0xffb060);
    l.power = 30; l.life = l.max = .08;
  }

  impact(pos, color = 0xc9b18a, count = 7, power = 1) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, s = rand(.5, 3) * power;
      this.dust.spawn({
        x: pos.x, y: pos.y + .1, z: pos.z,
        vx: Math.cos(a) * s, vy: rand(.4, 2.4) * power, vz: Math.sin(a) * s,
        life: rand(.5, 1.3), size: rand(.35, .9) * power, size1: rand(1.2, 2.6) * power,
        r0: 0.62, g0: 0.55, b0: 0.44, r1: 0.5, g1: 0.46, b1: 0.4,
        alpha: .5, drag: 1.6, gravity: -1
      });
    }
    for (let i = 0; i < 3; i++) {
      const a = Math.random() * Math.PI * 2, s = rand(2, 6) * power;
      this.fire.spawn({
        x: pos.x, y: pos.y, z: pos.z,
        vx: Math.cos(a) * s, vy: rand(1, 4), vz: Math.sin(a) * s,
        life: rand(.15, .35), size: rand(.1, .2), size1: .04,
        r0: 1, g0: .8, b0: .45, r1: .8, g1: .3, b1: .05,
        alpha: 1, drag: 2, gravity: 6
      });
    }
  }

  sparks(pos, color = 0xffcf7a, count = 10, power = 1) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, s = rand(2, 7) * power;
      this.fire.spawn({
        x: pos.x, y: pos.y, z: pos.z,
        vx: Math.cos(a) * s, vy: rand(1, 5) * power, vz: Math.sin(a) * s,
        life: rand(.2, .6), size: rand(.05, .16), size1: .03,
        r0: 1, g0: .85, b0: .5, r1: 1, g1: .35, b1: .05,
        alpha: 1, drag: 1.2, gravity: 9
      });
    }
  }

  smokePuff(pos, opts = {}) {
    this.smoke.spawn({
      x: pos.x + rand(-.3, .3), y: pos.y, z: pos.z + rand(-.3, .3),
      vx: rand(-.4, .4), vy: opts.rise ?? rand(.8, 1.8), vz: rand(-.4, .4),
      life: opts.life ?? rand(1.6, 3), size: opts.size ?? rand(.8, 1.8), size1: (opts.size ?? 1.2) * 2.6,
      r0: opts.r0 ?? .2, g0: opts.g0 ?? .19, b0: opts.b0 ?? .17,
      r1: opts.r1 ?? .42, g1: opts.g1 ?? .4, b1: opts.b1 ?? .37,
      alpha: opts.alpha ?? .5, drag: .8, gravity: opts.gravity ?? -.35
    });
  }

  explosion(pos, scale = 1, opts = {}) {
    const n = Math.round(24 * scale);
    // fireball
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, el = rand(-.2, 1.2), sp = rand(2, 12) * scale;
      this.fire.spawn({
        x: pos.x, y: pos.y + .4 * scale, z: pos.z,
        vx: Math.cos(a) * Math.cos(el) * sp, vy: Math.sin(el) * sp * .9 + 2, vz: Math.sin(a) * Math.cos(el) * sp,
        life: rand(.35, 1.1), size: rand(.8, 2.2) * scale, size1: rand(2.5, 5) * scale,
        r0: 1, g0: rand(.7, .9), b0: rand(.3, .55), r1: .55, g1: .12, b1: .02,
        alpha: .95, drag: 1.5, gravity: -2
      });
    }
    // core flash
    for (let i = 0; i < 6; i++) {
      this.fire.spawn({
        x: pos.x, y: pos.y + .6 * scale, z: pos.z,
        vx: rand(-1, 1), vy: rand(0, 3), vz: rand(-1, 1),
        life: rand(.12, .25), size: rand(2, 4) * scale, size1: rand(4, 8) * scale,
        r0: 1, g0: 1, b0: .9, r1: 1, g1: .6, b1: .2, alpha: 1, drag: 3, gravity: 0
      });
    }
    // smoke
    for (let i = 0; i < Math.round(16 * scale); i++) {
      const a = Math.random() * Math.PI * 2, sp = rand(.5, 4) * scale;
      this.smoke.spawn({
        x: pos.x + rand(-1, 1) * scale, y: pos.y + rand(.2, 1.5) * scale, z: pos.z + rand(-1, 1) * scale,
        vx: Math.cos(a) * sp, vy: rand(.6, 3), vz: Math.sin(a) * sp,
        life: rand(1.6, 3.6), size: rand(1.2, 2.6) * scale, size1: rand(3.5, 7) * scale,
        r0: .16, g0: .15, b0: .14, r1: .38, g1: .36, b1: .33,
        alpha: .72, drag: 1.1, gravity: -.5
      });
    }
    // sparks
    this.sparks({ x: pos.x, y: pos.y + .5 * scale, z: pos.z }, 0xffd27a, Math.round(16 * scale), scale);
    // dirt
    for (let i = 0; i < Math.round(12 * scale); i++) {
      const a = Math.random() * Math.PI * 2, sp = rand(3, 9) * scale;
      this.dust.spawn({
        x: pos.x, y: pos.y + .2, z: pos.z,
        vx: Math.cos(a) * sp, vy: rand(2, 7), vz: Math.sin(a) * sp,
        life: rand(.6, 1.4), size: rand(.2, .5) * scale, size1: rand(.1, .3),
        r0: .35, g0: .28, b0: .2, r1: .3, g1: .25, b1: .18,
        alpha: 1, drag: 1.2, gravity: 14
      });
    }
    this.ring(pos, scale);
    this.lightFlash(pos, scale);
    this.crater(pos, scale);
    this.addShake(opts.shake ?? Math.min(1.2, .25 * scale));
  }

  ring(pos, scale = 1) {
    const r = this.rings.find(o => o.life <= 0) || this.rings[0];
    r.mesh.visible = true;
    r.mesh.position.set(pos.x, Math.max(0.08, pos.y + .1), pos.z);
    r.mesh.scale.setScalar(0.4 * scale);
    r.mesh.material.opacity = .85;
    r.mesh.material.color.setHex(0xffcf9a);
    r.life = r.max = 0.5; r.size = 9 * scale;
  }

  lightFlash(pos, scale = 1) {
    const l = this.lights.find(o => o.life <= 0) || this.lights[1];
    l.light.position.set(pos.x, pos.y + 1.4 * scale, pos.z);
    l.light.color.setHex(0xff9a45);
    l.power = 55 * scale; l.life = l.max = .34;
  }

  crater(pos, scale = 1) {
    const c = this.craters[this.craterCursor]; this.craterCursor = (this.craterCursor + 1) % this.craters.length;
    c.mesh.visible = true;
    c.mesh.position.set(pos.x, Math.max(0.06, pos.y + .06), pos.z);
    c.mesh.rotation.z = Math.random() * Math.PI;
    c.mesh.scale.setScalar(rand(2.6, 4.2) * scale);
    c.mesh.material.opacity = .9;
    c.life = 24;
  }

  update(dt) {
    this.time += dt;
    this.smoke.update(dt); this.fire.update(dt); this.dust.update(dt); this.debris.update(dt);

    // tracers
    for (let i = 0; i < this.tracerCount; i++) {
      const i6 = i * 6;
      if (this.tLife[i] > 0) {
        this.tLife[i] -= dt;
        const t = Math.max(0, this.tLife[i] / this.tMax[i]);
        const i3 = i * 3;
        this.tCol[i6] = this.tColor[i3] * t;
        this.tCol[i6 + 1] = this.tColor[i3 + 1] * t;
        this.tCol[i6 + 2] = this.tColor[i3 + 2] * t;
        this.tCol[i6 + 3] = this.tColor[i3] * t * .4;
        this.tCol[i6 + 4] = this.tColor[i3 + 1] * t * .4;
        this.tCol[i6 + 5] = this.tColor[i3 + 2] * t * .4;
      } else {
        for (let k = 0; k < 6; k++) this.tCol[i6 + k] = 0;
      }
    }
    this.tracers.geometry.attributes.position.needsUpdate = true;
    this.tracers.geometry.attributes.color.needsUpdate = true;

    for (const r of this.rings) {
      if (r.life <= 0) { r.mesh.visible = false; continue; }
      r.life -= dt;
      const t = 1 - Math.max(0, r.life) / r.max;
      r.mesh.scale.setScalar((.4 + t * r.size));
      r.mesh.material.opacity = .85 * (1 - t) ** 1.6;
      if (r.life <= 0) r.mesh.visible = false;
    }
    for (const l of this.lights) {
      if (l.life <= 0) { l.light.intensity = 0; continue; }
      l.life -= dt;
      const t = Math.max(0, l.life / l.max);
      l.light.intensity = l.power * t * t;
      if (l.life <= 0) l.light.intensity = 0;
    }
    for (const f of this.flashes) {
      if (f.life <= 0) { f.sprite.visible = false; continue; }
      f.life -= dt;
      const t = Math.max(0, f.life / f.max);
      f.sprite.material.opacity = t;
      f.sprite.scale.setScalar(f.size * (1.6 - t * .6));
      if (f.life <= 0) f.sprite.visible = false;
    }
    for (const c of this.craters) {
      if (c.life <= 0) { c.mesh.visible = false; continue; }
      c.life -= dt;
      c.mesh.material.opacity = Math.min(.9, c.life / 4);
      if (c.life <= 0) c.mesh.visible = false;
    }
    this.shake = Math.max(0, this.shake - dt * 2.4);
  }
}
