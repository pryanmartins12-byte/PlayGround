// Procedural WebAudio sound engine — no external assets.
export class Sound {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.enabled = true;
    this.lastShot = 0;
  }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { this.enabled = false; return; }
    this.ctx = new AC();
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.knee.value = 22; comp.ratio.value = 7; comp.attack.value = .003; comp.release.value = .25;
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.55;
    this.master.connect(comp); comp.connect(this.ctx.destination);
    this.noiseBuf = this.makeNoise(2.2);
    this.startAmbience();
  }

  makeNoise(seconds = 1) {
    const ctx = this.ctx;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      const white = Math.random() * 2 - 1;
      last = last * .86 + white * .14;
      d[i] = white * .6 + last * 1.8;
    }
    return buf;
  }

  noise(dur = .2, gain = .3, filterType = 'lowpass', freq = 1200, q = .8, rate = 1) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.playbackRate.value = rate;
    const f = ctx.createBiquadFilter();
    f.type = filterType; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t, Math.random() * 1.2);
    src.stop(t + dur + .02);
    return { f, g };
  }

  tone(freq = 440, dur = .2, gain = .2, type = 'sine', slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + .008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + .02);
  }

  shot() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastShot < .04) return;
    this.lastShot = now;
    const n = this.noise(.13, .5, 'bandpass', 1900, .9, 1.1);
    if (n) n.f.frequency.exponentialRampToValueAtTime(420, now + .1);
    this.tone(120, .09, .45, 'square', 45);
    this.tone(2200, .03, .12, 'triangle', 900);
  }

  enemyShot() {
    if (!this.ctx || this.muted) return;
    const n = this.noise(.16, .16, 'bandpass', 1100, .8, .8);
    if (n) n.f.frequency.exponentialRampToValueAtTime(300, this.ctx.currentTime + .14);
  }

  explosion(scale = 1, distance = 0) {
    if (!this.ctx || this.muted) return;
    const vol = Math.max(.05, .8 / (1 + distance * .028)) * Math.min(1.5, scale);
    this.noise(.9 * scale, vol, 'lowpass', 800, .7, .8);
    this.tone(58, .8 * scale, vol * .8, 'sine', 26);
    this.tone(110, .25, vol * .35, 'square', 34);
    const n = this.noise(.25, vol * .4, 'highpass', 1800, .6, 1);
  }

  tankCannon(distance = 0) {
    if (!this.ctx || this.muted) return;
    const vol = Math.max(.08, 1 / (1 + distance * .03));
    this.noise(.5, vol * .7, 'lowpass', 500, .8, .7);
    this.tone(44, .5, vol, 'sine', 22);
    this.tone(90, .2, vol * .5, 'sawtooth', 30);
  }

  rocketLaunch() {
    if (!this.ctx || this.muted) return;
    const n = this.noise(.9, .4, 'bandpass', 500, 1.2, .9);
    if (n) { n.f.frequency.exponentialRampToValueAtTime(2400, this.ctx.currentTime + .5); }
    this.tone(80, .4, .2, 'sawtooth', 200);
  }

  artilleryLaunch() {
    if (!this.ctx || this.muted) return;
    this.noise(1.3, .5, 'bandpass', 300, 1, .6);
    this.tone(52, .6, .45, 'sine', 30);
  }

  whistle(duration = 1.2) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(1800, t);
    o.frequency.exponentialRampToValueAtTime(420, t + duration);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(.13, t + .1);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + duration + .05);
  }

  jetPass(duration = 3) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = .7;
    f.frequency.setValueAtTime(320, t); f.frequency.exponentialRampToValueAtTime(1900, t + duration * .5); f.frequency.exponentialRampToValueAtTime(240, t + duration);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(.5, t + duration * .35);
    g.gain.exponentialRampToValueAtTime(.0001, t + duration);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t); src.stop(t + duration + .1);
  }

  reload() {
    if (!this.ctx || this.muted) return;
    this.tone(320, .04, .12, 'square', 140);
    this.tone(180, .05, .14, 'square', 90, .22);
    this.tone(420, .03, .09, 'triangle', 200, .38);
  }

  hitmarker(head = false) {
    if (!this.ctx || this.muted) return;
    this.tone(head ? 1750 : 1250, .05, .1, 'triangle', head ? 2200 : 1000);
  }

  hurt() {
    if (!this.ctx || this.muted) return;
    this.noise(.18, .2, 'lowpass', 500, .7, 1.4);
    this.tone(90, .2, .18, 'sawtooth', 50);
  }

  ui() {
    if (!this.ctx || this.muted) return;
    this.tone(720, .04, .06, 'square', 520);
  }

  radio() {
    if (!this.ctx || this.muted) return;
    this.noise(.16, .08, 'bandpass', 1500, 2, 1.2);
    this.tone(880, .07, .05, 'square', 660, .05);
    this.tone(660, .06, .05, 'square', 880, .17);
  }

  startAmbience() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260;
    const g = ctx.createGain(); g.gain.value = .06;
    const lfo = ctx.createOscillator(); lfo.frequency.value = .08;
    const lg = ctx.createGain(); lg.gain.value = .025;
    lfo.connect(lg); lg.connect(g.gain);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(); lfo.start();
    this.ambience = { src, g };
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.55;
  }
}

export const sound = new Sound();
