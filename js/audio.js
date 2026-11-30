// Small procedural sound design. Everything is synthesised, no asset files.
export class AudioEngine {
  constructor() {
    this.enabled = true;
    this.ctx = null;
    this.master = null;
    this.noiseBuffer = null;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? 0.2 : 0;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 2;
      const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buffer;
    } catch {}
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.enabled) this.init();
    if (this.master) this.master.gain.value = this.enabled ? 0.2 : 0;
  }

  _tone(freq, dur, type = 'sine', gain = 0.08, slideTo = null, delay = 0) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx || !this.master) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + Math.min(0.02, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  _noise(dur, gain = 0.12, filterFrom = 1200, filterTo = 180, delay = 0) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx || !this.master || !this.noiseBuffer) return;
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFrom, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, filterTo), t0 + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + Math.min(0.05, dur * 0.15));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  }

  click() {
    this._tone(540, 0.045, 'triangle', 0.035, 620);
  }

  recruit() {
    this._tone(330, 0.08, 'triangle', 0.06, 440);
    this._tone(660, 0.1, 'triangle', 0.045, 880, 0.07);
  }

  handleEvent(ev) {
    if (!this.enabled) return;
    switch (ev.type) {
      case 'war':
        this._noise(0.6, 0.09, 500, 80);
        this._tone(120, 0.75, 'sawtooth', 0.06, 70);
        break;
      case 'nuke':
        this._tone(65, 2.4, 'sine', 0.3, 24);
        this._noise(2.6, 0.28, 1800, 45);
        this._tone(180, 1.1, 'sawtooth', 0.1, 50);
        break;
      case 'missile':
        this._noise(0.9, 0.12, 2600, 300);
        this._tone(900, 0.8, 'sawtooth', 0.035, 180);
        break;
      case 'capture':
        if (ev.important) {
          this._tone(440, 0.08, 'square', 0.04, 520);
          this._tone(660, 0.1, 'triangle', 0.035, 760, 0.06);
        }
        break;
      case 'civil':
        this._tone(110, 0.8, 'sawtooth', 0.08, 82);
        this._tone(116, 0.8, 'sawtooth', 0.06, 86);
        this._noise(0.45, 0.06, 600, 120);
        break;
      case 'annex':
        this._tone(392, 0.35, 'triangle', 0.08);
        this._tone(523, 0.5, 'triangle', 0.075, 587, 0.12);
        break;
      case 'victory':
        [261.6, 329.6, 392, 523.2].forEach((f, i) => this._tone(f, 1.4, 'triangle', 0.07, null, i * 0.13));
        break;
      case 'defeat':
        this._tone(220, 1.2, 'sawtooth', 0.1, 55);
        this._noise(1.4, 0.08, 400, 60);
        break;
      case 'start':
        this._tone(330, 0.12, 'triangle', 0.05, 392);
        this._tone(494, 0.18, 'triangle', 0.045, 587, 0.1);
        break;
      default:
        break;
    }
  }
}
