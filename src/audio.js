export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.started = false;
    this.engine = null;
    this.siren = null;
    this.ambient = null;
    this.lastStep = 0;
  }

  async init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') await this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.55;
    this.master.connect(this.ctx.destination);
    this.comp = this.ctx.createDynamicsCompressor();
    this.comp.threshold.value = -18;
    this.comp.knee.value = 14;
    this.comp.ratio.value = 5;
    this.comp.connect(this.master);
    this.makeNoiseBuffer();
    this.startAmbient();
    this.started = true;
  }

  makeNoiseBuffer() {
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;
  }

  startAmbient() {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 420;
    const g = this.ctx.createGain();
    g.gain.value = 0.035;
    src.connect(lp).connect(g).connect(this.comp);
    src.start();
    const hum = this.ctx.createOscillator();
    hum.type = 'sine';
    hum.frequency.value = 55;
    const hg = this.ctx.createGain();
    hg.gain.value = 0.015;
    hum.connect(hg).connect(this.comp);
    hum.start();
    this.ambient = { src, g, hum };
  }

  ensure() {
    if (!this.ctx) this.init();
    if (this.ctx?.state === 'suspended') this.ctx.resume();
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.55, this.ctx.currentTime, 0.05);
  }

  startEngine() {
    if (!this.ctx || this.engine) return;
    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.value = 42;
    const osc2 = this.ctx.createOscillator();
    osc2.type = 'square';
    osc2.frequency.value = 21;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 340;
    const g = this.ctx.createGain();
    g.gain.value = 0.0;
    const g2 = this.ctx.createGain();
    g2.gain.value = 0.55;
    osc1.connect(lp);
    osc2.connect(g2).connect(lp);
    lp.connect(g).connect(this.comp);
    osc1.start(); osc2.start();
    g.gain.setTargetAtTime(0.045, this.ctx.currentTime, 0.3);
    this.engine = { osc1, osc2, lp, g };
  }

  updateEngine(speed, throttle = 0) {
    if (!this.engine) return;
    const t = this.ctx.currentTime;
    const s = Math.abs(speed);
    const f = 38 + s * 4.4 + throttle * 7;
    this.engine.osc1.frequency.setTargetAtTime(f, t, 0.08);
    this.engine.osc2.frequency.setTargetAtTime(f * 0.5, t, 0.08);
    this.engine.lp.frequency.setTargetAtTime(250 + s * 28, t, 0.1);
    this.engine.g.gain.setTargetAtTime(0.028 + Math.min(s / 30, 1) * 0.05, t, 0.1);
  }

  stopEngine() {
    if (!this.engine) return;
    const t = this.ctx.currentTime;
    this.engine.g.gain.setTargetAtTime(0, t, 0.2);
    setTimeout(() => {
      try { this.engine?.osc1.stop(); this.engine?.osc2.stop(); } catch {}
      this.engine = null;
    }, 500);
  }

  startSiren() {
    if (!this.ctx || this.siren) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 680;
    const lfo = this.ctx.createOscillator();
    lfo.type = 'triangle';
    lfo.frequency.value = 0.65;
    const lg = this.ctx.createGain();
    lg.gain.value = 180;
    lfo.connect(lg).connect(osc.frequency);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 800;
    bp.Q.value = 2;
    const g = this.ctx.createGain();
    g.gain.value = 0.0;
    osc.connect(bp).connect(g).connect(this.comp);
    osc.start(); lfo.start();
    g.gain.setTargetAtTime(0.026, this.ctx.currentTime, 0.5);
    this.siren = { osc, lfo, g };
  }

  stopSiren() {
    if (!this.siren) return;
    this.siren.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3);
    const s = this.siren;
    this.siren = null;
    setTimeout(() => { try { s.osc.stop(); s.lfo.stop(); } catch {} }, 900);
  }

  gunshot(vol = 1) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 1.6;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1400;
    bp.Q.value = 0.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.42 * vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    src.connect(bp).connect(g).connect(this.comp);
    src.start(t, Math.random());
    src.stop(t + 0.24);
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.16);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(0.32 * vol, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc.connect(og).connect(this.comp);
    osc.start(t); osc.stop(t + 0.22);
  }

  punch() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(120, t);
    osc.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(g).connect(this.comp);
    osc.start(t); osc.stop(t + 0.16);
  }

  crash(power = 1) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 500;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(Math.min(0.6, 0.16 * power), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    src.connect(lp).connect(g).connect(this.comp);
    src.start(t, Math.random());
    src.stop(t + 0.4);
  }

  horn() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const f of [392, 466]) {
      const o = this.ctx.createOscillator();
      o.type = 'square';
      o.frequency.value = f;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0, t);
      g.gain.linearRampToValueAtTime(0.09, t + 0.02);
      g.gain.setValueAtTime(0.09, t + 0.22);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      o.connect(g).connect(this.comp);
      o.start(t); o.stop(t + 0.36);
    }
  }

  footstep(speed = 1) {
    if (!this.ctx) return;
    const now = performance.now();
    if (now - this.lastStep < (speed > 4 ? 240 : 390)) return;
    this.lastStep = now;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 0.7;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 240;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.045, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    src.connect(bp).connect(g).connect(this.comp);
    src.start(t, Math.random());
    src.stop(t + 0.12);
  }

  ui() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(800, t);
    o.frequency.exponentialRampToValueAtTime(1200, t + 0.06);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.04, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    o.connect(g).connect(this.comp);
    o.start(t); o.stop(t + 0.12);
  }
}
