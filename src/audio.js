export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.muted = false;
    this.engine = null;
    this.siren = null;
    this.ambient = null;
    this.sirenPhase = 0;
  }

  init() {
    if (this.ready) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.55;
    this.master.connect(this.ctx.destination);

    // Warm city ambience: filtered noise plus a low hum.
    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 3, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.985 + white * 0.015;
      data[i] = last * 2.4;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 340;
    const ng = this.ctx.createGain();
    ng.gain.value = 0.1;
    noise.connect(lp).connect(ng).connect(this.master);
    noise.start();
    this.ambient = ng;

    const hum = this.ctx.createOscillator();
    hum.type = 'sine';
    hum.frequency.value = 46;
    const hg = this.ctx.createGain();
    hg.gain.value = 0.018;
    hum.connect(hg).connect(this.master);
    hum.start();

    // Rain hiss bed.
    const rainBuffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
    const rainData = rainBuffer.getChannelData(0);
    for (let i = 0; i < rainData.length; i++) rainData[i] = (Math.random() * 2 - 1) * 0.55;
    const rainSrc = this.ctx.createBufferSource();
    rainSrc.buffer = rainBuffer;
    rainSrc.loop = true;
    const rainHp = this.ctx.createBiquadFilter();
    rainHp.type = 'highpass';
    rainHp.frequency.value = 850;
    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0;
    rainSrc.connect(rainHp).connect(this.rainGain).connect(this.master);
    rainSrc.start();

    // Wind bed, driven by the weather system.
    const windBuffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 3, this.ctx.sampleRate);
    const windData = windBuffer.getChannelData(0);
    let w = 0;
    for (let i = 0; i < windData.length; i++) {
      const white = Math.random() * 2 - 1;
      w = w * 0.994 + white * 0.006;
      windData[i] = w * 4.2;
    }
    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = windBuffer;
    windSrc.loop = true;
    const windLp = this.ctx.createBiquadFilter();
    windLp.type = 'lowpass';
    windLp.frequency.value = 420;
    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0;
    windSrc.connect(windLp).connect(this.windGain).connect(this.master);
    windSrc.start();

    // Engine
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 55;
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 400;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(this.engineFilter).connect(this.engineGain).connect(this.master);
    this.engineOsc.start();

    // Siren
    this.sirenOsc = this.ctx.createOscillator();
    this.sirenOsc.type = 'square';
    this.sirenOsc.frequency.value = 660;
    this.sirenFilter = this.ctx.createBiquadFilter();
    this.sirenFilter.type = 'lowpass';
    this.sirenFilter.frequency.value = 1300;
    this.sirenGain = this.ctx.createGain();
    this.sirenGain.gain.value = 0;
    this.sirenOsc.connect(this.sirenFilter).connect(this.sirenGain).connect(this.master);
    this.sirenOsc.start();

    this.ready = true;
  }

  resume() {
    this.init();
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.setTargetAtTime(muted ? 0 : 0.55, this.ctx.currentTime, 0.05);
  }

  setEngine(speed, active) {
    if (!this.ready) return;
    const now = this.ctx.currentTime;
    const target = active ? Math.min(0.075, 0.018 + Math.abs(speed) * 0.0014) : 0;
    this.engineGain.gain.setTargetAtTime(target, now, 0.08);
    const freq = 48 + Math.abs(speed) * 4.8;
    this.engineOsc.frequency.setTargetAtTime(freq, now, 0.08);
    this.engineFilter.frequency.setTargetAtTime(280 + Math.abs(speed) * 15, now, 0.1);
  }

  setSiren(active, dt = 0.016) {
    if (!this.ready) return;
    const now = this.ctx.currentTime;
    this.sirenGain.gain.setTargetAtTime(active ? 0.018 : 0, now, 0.15);
    if (active) {
      this.sirenPhase += dt;
      const f = Math.floor(this.sirenPhase / 0.6) % 2 === 0 ? 700 : 940;
      this.sirenOsc.frequency.setTargetAtTime(f, now, 0.02);
    }
  }

  setRain(intensity = 0) {
    if (!this.ready || !this.rainGain) return;
    const target = this.muted ? 0 : Math.min(0.14, intensity * 0.13);
    this.rainGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.6);
  }

  setWind(wind = 0) {
    if (!this.ready || !this.windGain) return;
    const target = this.muted ? 0 : Math.min(0.05, 0.004 + wind * 0.014);
    this.windGain.gain.setTargetAtTime(target, this.ctx.currentTime, 1.2);
  }

  thunder() {
    if (!this.ready || this.muted) return;
    const t = this.ctx.currentTime;
    const len = 1.8;
    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * len, this.ctx.sampleRate);
    const d = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.985 + white * 0.015;
      const env = Math.exp(-i / (this.ctx.sampleRate * 0.55));
      d[i] = last * env * 2.8;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 220;
    const g = this.ctx.createGain();
    g.gain.value = 0.7;
    src.connect(lp).connect(g).connect(this.master);
    src.start(t + 0.08);

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(58, t + 0.08);
    osc.frequency.exponentialRampToValueAtTime(26, t + 1.3);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(0.22, t + 0.08);
    og.gain.exponentialRampToValueAtTime(0.001, t + 1.5);
    osc.connect(og).connect(this.master);
    osc.start(t + 0.08);
    osc.stop(t + 1.6);
  }

  gunshot() {
    if (!this.ready || this.muted) return;
    const t = this.ctx.currentTime;
    const len = 0.22;
    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * len, this.ctx.sampleRate);
    const d = buffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      const env = Math.exp(-i / (this.ctx.sampleRate * 0.035));
      d[i] = (Math.random() * 2 - 1) * env;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 700;
    bp.Q.value = 0.7;
    const g = this.ctx.createGain();
    g.gain.value = 0.9;
    src.connect(bp).connect(g).connect(this.master);
    src.start(t);

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(55, t + 0.12);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(0.4, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(og).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.18);
  }

  impact(strength = 1) {
    if (!this.ready || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(95, t);
    osc.frequency.exponentialRampToValueAtTime(32, t + 0.2);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.25 * Math.min(1.5, strength), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.26);

    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.12, this.ctx.sampleRate);
    const d = buffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.02));
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const g2 = this.ctx.createGain();
    g2.gain.value = 0.3 * Math.min(1.5, strength);
    src.connect(g2).connect(this.master);
    src.start(t);
  }

  chime(up = true) {
    if (!this.ready || this.muted) return;
    const t = this.ctx.currentTime;
    const notes = up ? [523, 659, 784] : [392, 330, 262];
    notes.forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0, t + i * 0.09);
      g.gain.linearRampToValueAtTime(0.09, t + i * 0.09 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.09 + 0.45);
      osc.connect(g).connect(this.master);
      osc.start(t + i * 0.09);
      osc.stop(t + i * 0.09 + 0.5);
    });
  }

  click() {
    if (!this.ready || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = 1100;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.03, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.06);
  }
}
