import * as THREE from 'three';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function spatial(pos, camera, maxDist = 170, gain = 1) {
  const dx = pos.x - camera.position.x;
  const dy = pos.y - camera.position.y;
  const dz = pos.z - camera.position.z;
  const dist = Math.hypot(dx, dy, dz);
  const fwd = new THREE.Vector3();
  camera.getWorldDirection(fwd);
  const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
  const pan = clamp((dx * right.x + dz * right.z) / Math.max(4, dist * 0.55), -1, 1) * 0.8;
  const vol = Math.pow(clamp(1 - dist / maxDist, 0, 1), 1.5) * gain;
  return { pan, vol, dist };
}

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.loops = new Set();
    this.lastShot = 0;
    this.shotCount = 0;
    this.wind = null;
  }

  init() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { this.enabled = false; return; }
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.78;
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 24;
    comp.ratio.value = 5;
    comp.attack.value = 0.003;
    comp.release.value = 0.28;
    this.master.connect(comp).connect(this.ctx.destination);
    this.reverbIn = this.ctx.createGain();
    this.reverbIn.gain.value = 0.6;
    this.reverb = this.ctx.createConvolver();
    this.reverb.buffer = this.makeImpulse(2.8, 2.6);
    this.reverbReturn = this.ctx.createGain();
    this.reverbReturn.gain.value = 0.34;
    this.reverbIn.connect(this.reverb).connect(this.reverbReturn).connect(this.master);
    this.noise = this.makeNoise(2.4);
    this.ambient();
  }

  makeImpulse(seconds = 2.8, decay = 2.6) {
    const rate = this.ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buffer = this.ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buffer.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const env = Math.pow(Math.max(0, 1 - t), decay);
        d[i] = (Math.random() * 2 - 1) * env * 0.34;
      }
      // sparse slap-back reflections off the valley walls
      for (let i = 0; i < rate * 0.18; i++) {
        if (Math.random() < 0.0012) {
          d[i] += (Math.random() * 2 - 1) * 0.75 * Math.pow(1 - i / (rate * 0.18), 2);
        }
      }
    }
    return buffer;
  }

  sendReverb(node, amount = 0.25) {
    if (!this.reverbIn) return;
    const g = this.ctx.createGain();
    g.gain.value = amount;
    node.connect(g).connect(this.reverbIn);
  }

  setEnabled(on) {
    this.enabled = on;
    if (this.master) this.master.gain.setTargetAtTime(on ? 0.78 : 0, this.ctx.currentTime, 0.05);
  }

  makeNoise(seconds) {
    const n = Math.floor(this.ctx.sampleRate * seconds);
    const buffer = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const d = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < n; i++) {
      const white = Math.random() * 2 - 1;
      last = 0.985 * last + 0.015 * white;
      d[i] = white * 0.8 + last * 2.2;
    }
    return buffer;
  }

  noiseSource() {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    s.loop = true;
    return s;
  }

  envGain(peak, attack, decay, t0) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + decay);
    return g;
  }

  panner(pan = 0) {
    if (!this.ctx.createStereoPanner) return this.ctx.createGain();
    const p = this.ctx.createStereoPanner();
    p.pan.value = pan;
    return p;
  }

  distortion(amount = 20) {
    const ws = this.ctx.createWaveShaper();
    const n = 1024;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = ((3 + amount) * x * 20 * Math.PI / 180) / (Math.PI + amount * Math.abs(x));
    }
    ws.curve = curve;
    return ws;
  }

  // ---------------- one shots ----------------
  shot(kind = 'rifle', pan = 0, vol = 1) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const out = this.panner(pan);
    out.connect(this.master);
    this.sendReverb(out, kind === 'tank' ? 0.6 : kind === 'sniper' ? 0.42 : 0.16);
    const level = kind === 'tank' ? 1.3 : kind === 'sniper' ? 1.1 : kind === 'mg' ? 0.55 : 0.68;

    // high crack
    const crack = this.noiseSource();
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = kind === 'sniper' ? 1200 : 2100;
    const cg = this.envGain(0.5 * level, 0.001, kind === 'sniper' ? 0.18 : 0.055, t);
    crack.connect(hp).connect(cg).connect(out);
    crack.start(t); crack.stop(t + 0.3);

    // body
    const body = this.noiseSource();
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = kind === 'tank' ? 240 : kind === 'sniper' ? 700 : 1150; bp.Q.value = 0.7;
    const bg = this.envGain(0.6 * level, 0.003, kind === 'tank' ? 0.55 : kind === 'sniper' ? 0.32 : 0.13, t);
    body.connect(bp).connect(bg).connect(out);
    body.start(t); body.stop(t + 0.9);

    // low thump
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(kind === 'tank' ? 110 : 155, t);
    osc.frequency.exponentialRampToValueAtTime(kind === 'tank' ? 26 : 46, t + (kind === 'tank' ? 0.4 : 0.16));
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.55 * level, t + 0.006);
    og.gain.exponentialRampToValueAtTime(0.0001, t + (kind === 'tank' ? 0.7 : 0.28));
    osc.connect(og).connect(out);
    osc.start(t); osc.stop(t + 0.8);

    if (kind === 'sniper' || kind === 'tank') {
      const d = this.ctx.createDelay(0.6);
      d.delayTime.value = kind === 'tank' ? 0.21 : 0.14;
      const dg = this.ctx.createGain(); dg.gain.value = 0.22;
      const dl = this.ctx.createBiquadFilter(); dl.type = 'lowpass'; dl.frequency.value = 900;
      out.connect(d).connect(dl).connect(dg).connect(this.master);
    }
    if (kind === 'tank') {
      const clank = this.noiseSource();
      const cf = this.ctx.createBiquadFilter(); cf.type = 'bandpass'; cf.frequency.value = 3200; cf.Q.value = 3;
      const cgn = this.envGain(0.22, 0.001, 0.06, t + 0.16);
      clank.connect(cf).connect(cgn).connect(out);
      clank.start(t + 0.16); clank.stop(t + 0.3);
    }
  }

  explosion(size = 1, pan = 0, vol = 1) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const out = this.panner(pan);
    out.connect(this.master);
    this.sendReverb(out, 0.65);

    const n = this.noiseSource();
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(1800 * size, t);
    lp.frequency.exponentialRampToValueAtTime(90, t + 1.4 * size);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.85 * vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5 * size);
    n.connect(lp).connect(g).connect(this.distortion(8)).connect(out);
    n.start(t); n.stop(t + 2.2 * size);

    const boom = this.ctx.createOscillator();
    const bg = this.ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(75 * size, t);
    boom.frequency.exponentialRampToValueAtTime(18, t + 1.2 * size);
    bg.gain.setValueAtTime(0.0001, t);
    bg.gain.exponentialRampToValueAtTime(0.9 * vol, t + 0.02);
    bg.gain.exponentialRampToValueAtTime(0.0001, t + 1.5 * size);
    boom.connect(bg).connect(out);
    boom.start(t); boom.stop(t + 1.6 * size);

    const debris = this.noiseSource();
    const hp = this.ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2600;
    const dg = this.envGain(0.16 * vol, 0.02, 0.5, t + 0.08);
    debris.connect(hp).connect(dg).connect(out);
    debris.start(t + 0.08); debris.stop(t + 0.8);

    const d = this.ctx.createDelay(1.2); d.delayTime.value = 0.36;
    const dg2 = this.ctx.createGain(); dg2.gain.value = 0.14;
    out.connect(d).connect(dg2).connect(this.master);
  }

  thud(pan = 0, vol = 0.6) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const out = this.panner(pan); out.connect(this.master);
    const o = this.ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(30, t + 0.16);
    const g = this.envGain(0.4 * vol, 0.004, 0.2, t);
    o.connect(g).connect(out); o.start(t); o.stop(t + 0.3);
    const n = this.noiseSource();
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
    const ng = this.envGain(0.18 * vol, 0.002, 0.1, t);
    n.connect(f).connect(ng).connect(out); n.start(t); n.stop(t + 0.2);
  }

  impact(pan = 0, kind = 'dirt') {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const out = this.panner(pan); out.connect(this.master);
    const n = this.noiseSource();
    const f = this.ctx.createBiquadFilter();
    f.type = kind === 'metal' ? 'bandpass' : kind === 'flesh' ? 'lowpass' : 'lowpass';
    f.frequency.value = kind === 'metal' ? 2600 : kind === 'flesh' ? 520 : 700;
    f.Q.value = kind === 'metal' ? 6 : 0.8;
    const g = this.envGain(kind === 'metal' ? 0.2 : kind === 'flesh' ? 0.16 : 0.12, 0.001, kind === 'metal' ? 0.18 : kind === 'flesh' ? 0.07 : 0.09, t);
    n.connect(f).connect(g).connect(out); n.start(t); n.stop(t + 0.3);
    if (kind === 'metal') {
      const o = this.ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = 1400 + Math.random() * 800;
      const og = this.envGain(0.08, 0.001, 0.14, t);
      o.connect(og).connect(out); o.start(t); o.stop(t + 0.2);
    }
  }

  whiz(pan = 0, amount = 1) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const out = this.panner(pan); out.connect(this.master);
    this.sendReverb(out, 0.12);
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(2600 + Math.random() * 900, t);
    o.frequency.exponentialRampToValueAtTime(520 + Math.random() * 300, t + 0.11);
    const g = this.envGain(0.055 * amount, 0.002, 0.1, t);
    o.connect(g).connect(out); o.start(t); o.stop(t + 0.15);
    const n = this.noiseSource();
    const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 4200; bp.Q.value = 2;
    const ng = this.envGain(0.045 * amount, 0.001, 0.05, t);
    n.connect(bp).connect(ng).connect(out); n.start(t); n.stop(t + 0.1);
  }

  reload(pan = 0, kind = 'rifle') {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const out = this.panner(pan); out.connect(this.master);
    const clicks = [0, 0.09, 0.26, 0.36];
    clicks.forEach((delay, i) => {
      const n = this.noiseSource();
      const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1400 + i * 450; f.Q.value = 4;
      const g = this.envGain(0.13, 0.001, 0.035, t + delay);
      n.connect(f).connect(g).connect(out); n.start(t + delay); n.stop(t + delay + 0.1);
    });
    if (kind === 'rocket') {
      const o = this.ctx.createOscillator(); o.type = 'sine'; o.frequency.value = 320;
      const g = this.envGain(0.06, 0.01, 0.3, t + 0.3);
      o.connect(g).connect(out); o.start(t + 0.3); o.stop(t + 0.7);
    }
  }

  rocket(pan = 0) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const out = this.panner(pan); out.connect(this.master);
    const n = this.noiseSource();
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass';
    f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(2600, t + 0.55);
    f.Q.value = 0.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    n.connect(f).connect(g).connect(out); n.start(t); n.stop(t + 1);
    const o = this.ctx.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.6);
    const og = this.envGain(0.1, 0.01, 0.6, t);
    o.connect(og).connect(out); o.start(t); o.stop(t + 0.7);
  }

  beep(freq = 880, dur = 0.05, pan = 0, vol = 0.06) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(); o.type = 'square'; o.frequency.value = freq;
    const g = this.envGain(vol, 0.002, dur, t);
    const p = this.panner(pan);
    o.connect(g).connect(p).connect(this.master); o.start(t); o.stop(t + dur + 0.05);
  }

  radio(text = 'contact') {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const out = this.panner((Math.random() - 0.5) * 0.4); out.connect(this.master);
    for (let i = 0; i < 4; i++) {
      const n = this.noiseSource();
      const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 500 + Math.random() * 1600; f.Q.value = 5;
      const g = this.envGain(0.05, 0.005, 0.05, t + i * 0.06);
      n.connect(f).connect(g).connect(out); n.start(t + i * 0.06); n.stop(t + i * 0.06 + 0.1);
    }
    this.beep(1250, 0.035, 0, 0.03);
  }

  whoosh(pan = 0, vol = 1) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const out = this.panner(pan); out.connect(this.master);
    const n = this.noiseSource();
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(200, t); f.frequency.exponentialRampToValueAtTime(1400, t + 1.1);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16 * vol, t + 0.2);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
    n.connect(f).connect(g).connect(out); n.start(t); n.stop(t + 1.6);
  }

  ambient() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const n = this.noiseSource();
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380;
    const g = this.ctx.createGain(); g.gain.value = 0.022;
    const lfo = this.ctx.createOscillator(); lfo.frequency.value = 0.08;
    const lg = this.ctx.createGain(); lg.gain.value = 0.012;
    lfo.connect(lg).connect(g.gain);
    n.connect(lp).connect(g).connect(this.master);
    n.start(t); lfo.start(t);
    this.wind = { n, g, lfo };
  }

  // ---------------- positional loops ----------------
  vehicleLoop(kind = 'truck', pos, camera) {
    const ctx = this.ctx;
    if (!ctx || !this.master) return { update() {}, stop() {} };
    const out = this.panner(0); out.connect(this.master);
    const nodes = [];
    let osc1, osc2, lp, gain, noise, rotorLfo, rotorGain, filter, whine;
    if (kind === 'rotor') {
      noise = this.noiseSource();
      filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = 190; filter.Q.value = 0.7;
      gain = ctx.createGain(); gain.gain.value = 0.0001;
      rotorLfo = ctx.createOscillator(); rotorLfo.type = 'sine'; rotorLfo.frequency.value = 13;
      rotorGain = this.ctx.createGain(); rotorGain.gain.value = 0.055;
      rotorLfo.connect(rotorGain).connect(gain.gain);
      noise.connect(filter).connect(gain).connect(out);
      noise.start(); rotorLfo.start();
      whine = ctx.createOscillator(); whine.type = 'sawtooth'; whine.frequency.value = 760;
      const wg = ctx.createGain(); wg.gain.value = 0.012;
      whine.connect(wg).connect(out); whine.start();
      nodes.push(noise, rotorLfo, whine);
    } else if (kind === 'jet') {
      noise = this.noiseSource();
      filter = ctx.createBiquadFilter(); filter.type = 'highpass'; filter.frequency.value = 700;
      gain = ctx.createGain(); gain.gain.value = 0.0001;
      noise.connect(filter).connect(gain).connect(out);
      noise.start();
      whine = ctx.createOscillator(); whine.type = 'sawtooth';
      whine.frequency.value = 110;
      const wg = ctx.createGain(); wg.gain.value = 0.04;
      whine.connect(wg).connect(out); whine.start();
      nodes.push(noise, whine);
    } else {
      osc1 = ctx.createOscillator(); osc1.type = 'sawtooth'; osc1.frequency.value = kind === 'tank' ? 34 : 48;
      osc2 = ctx.createOscillator(); osc2.type = 'square'; osc2.frequency.value = kind === 'tank' ? 17 : 24;
      lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = kind === 'tank' ? 260 : 380; lp.Q.value = 1.2;
      gain = ctx.createGain(); gain.gain.value = 0.0001;
      const g2 = ctx.createGain(); g2.gain.value = 0.35;
      osc1.connect(g2).connect(lp);
      osc2.connect(lp);
      lp.connect(gain).connect(out);
      osc1.start(); osc2.start();
      nodes.push(osc1, osc2);
    }
    const state = { alive: true };
    return {
      update(speed = 0, active = true) {
        if (!state.alive || ctx.state === 'closed') return;
        const now = ctx.currentTime;
        const { pan, vol } = spatial(pos, camera, 190, 1);
        const base = kind === 'tank' ? 34 : 48;
        if (osc1) {
          const rpm = base + Math.min(90, Math.abs(speed) * 7);
          osc1.frequency.setTargetAtTime(rpm, now, 0.1);
          osc2.frequency.setTargetAtTime(rpm * 0.5, now, 0.1);
          lp.frequency.setTargetAtTime(240 + Math.abs(speed) * 22, now, 0.15);
        }
        if (rotorLfo) rotorLfo.frequency.setTargetAtTime(12 + Math.min(4, Math.abs(speed) * 0.3), now, 0.2);
        if (whine) whine.frequency.setTargetAtTime(kind === 'jet' ? 100 + Math.abs(speed) * 5 : 760, now, 0.3);
        if (filter && kind === 'jet') filter.frequency.setTargetAtTime(600 + Math.abs(speed) * 20, now, 0.2);
        out.pan?.setTargetAtTime(pan, now, 0.08);
        gain.gain.setTargetAtTime(active ? Math.max(0.0002, vol * (kind === 'rotor' ? 0.7 : 0.16)) : 0.0001, now, 0.12);
      },
      stop() {
        if (!state.alive) return;
        state.alive = false;
        try { nodes.forEach(n => n.stop()); } catch {}
        try { gain?.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.05); } catch {}
        try { out.disconnect(); } catch {}
      }
    };
  }

  jetpackLoop() {
    const ctx = this.ctx;
    if (!ctx || !this.master || ctx.state === 'closed') return { update() {}, stop() {} };
    const out = this.panner(0); out.connect(this.master);
    const n = this.noiseSource();
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 0.6;
    const g = ctx.createGain(); g.gain.value = 0.0001;
    n.connect(f).connect(g).connect(out); n.start();
    let alive = true;
    return {
      update(amount) {
        if (!alive || ctx.state === 'closed') return;
        g.gain.setTargetAtTime(amount > 0 ? 0.11 * Math.min(1, amount) : 0.0001, ctx.currentTime, 0.08);
      },
      stop() {
        if (!alive) return;
        alive = false;
        try { n.stop(); } catch {}
        try { out.disconnect(); } catch {}
      }
    };
  }
}
