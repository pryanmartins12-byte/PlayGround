/* Audio: licensed-for-this-build theme + synthesized engine and SFX. */
export class AudioEngine {
  constructor() {
    this.ctx = null
    this.master = null
    this.musicGain = null
    this.musicBuffer = null
    this.musicSource = null
    this.musicOn = true
    this.musicStarted = false
    this.engine = null
    this.ready = false
    this.fallbackAudio = null
  }

  async load() {
    const url = new URL('../assets/liberty-theme.mp3', import.meta.url).href
    try {
      const res = await fetch(url)
      if (!res.ok) throw new Error('audio fetch failed')
      const data = await res.arrayBuffer()
      const Ctx = window.AudioContext || window.webkitAudioContext
      this.ctx = new Ctx()
      this.master = this.ctx.createGain()
      this.master.gain.value = 0.9
      this.master.connect(this.ctx.destination)
      this.musicGain = this.ctx.createGain()
      this.musicGain.gain.value = 0.0001
      this.musicGain.connect(this.master)
      this.musicBuffer = await this.ctx.decodeAudioData(data)
      this.ready = true
    } catch (e) {
      // graceful fallback: plain audio element
      try {
        this.fallbackAudio = new Audio(url)
        this.fallbackAudio.loop = true
        this.fallbackAudio.volume = 0.55
        this.ready = true
      } catch (err) { /* no audio */ }
    }
  }

  start() {
    if (!this.ready) return
    if (this.fallbackAudio) {
      if (this.musicOn) this.fallbackAudio.play().catch(() => {})
      return
    }
    if (!this.ctx) return
    if (this.ctx.state === 'suspended') this.ctx.resume()
    if (!this.musicStarted && this.musicOn) {
      this.musicStarted = true
      const src = this.ctx.createBufferSource()
      src.buffer = this.musicBuffer
      src.loop = true
      src.connect(this.musicGain)
      src.start()
      this.musicSource = src
      this.musicGain.gain.setValueAtTime(0.0001, this.ctx.currentTime)
      this.musicGain.gain.exponentialRampToValueAtTime(0.5, this.ctx.currentTime + 2.5)
      this.initEngine()
    }
  }

  initEngine() {
    if (!this.ctx || this.engine) return
    const ctx = this.ctx
    const gain = ctx.createGain()
    gain.gain.value = 0.0001
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 320
    filter.Q.value = 2
    const osc1 = ctx.createOscillator()
    osc1.type = 'sawtooth'
    osc1.frequency.value = 55
    const osc2 = ctx.createOscillator()
    osc2.type = 'square'
    osc2.frequency.value = 27
    const sub = ctx.createGain()
    sub.gain.value = 0.5
    osc1.connect(filter)
    osc2.connect(sub)
    sub.connect(filter)
    filter.connect(gain)
    gain.connect(this.master)
    osc1.start()
    osc2.start()
    this.engine = { gain, filter, osc1, osc2, active: false }
  }

  setEngine(active, speed = 0, throttle = 0) {
    if (!this.engine || !this.ctx) return
    const e = this.engine
    const t = this.ctx.currentTime
    if (active !== e.active) {
      e.active = active
      e.gain.gain.setTargetAtTime(active ? 0.05 : 0.0001, t, 0.12)
    }
    if (!active) return
    const rpm = Math.min(1, Math.abs(speed) / 42)
    e.osc1.frequency.setTargetAtTime(42 + rpm * 130 + throttle * 12, t, 0.06)
    e.osc2.frequency.setTargetAtTime(21 + rpm * 65, t, 0.06)
    e.filter.frequency.setTargetAtTime(240 + rpm * 900, t, 0.08)
    e.gain.gain.setTargetAtTime(0.035 + rpm * 0.05 + throttle * 0.02, t, 0.1)
  }

  tone(freq, dur = 0.15, type = 'sine', vol = 0.16, slide = 0) {
    if (!this.ctx || !this.master) return
    const t = this.ctx.currentTime
    const o = this.ctx.createOscillator()
    const g = this.ctx.createGain()
    o.type = type
    o.frequency.setValueAtTime(freq, t)
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g)
    g.connect(this.master)
    o.start(t)
    o.stop(t + dur + 0.05)
  }

  ding() {
    this.tone(880, 0.09, 'sine', 0.14, 300)
    setTimeout(() => this.tone(1320, 0.12, 'sine', 0.1, 100), 70)
  }

  complete() {
    const notes = [523, 659, 784, 1046]
    notes.forEach((n, i) => setTimeout(() => this.tone(n, 0.22, 'triangle', 0.13), i * 90))
  }

  crash() {
    if (!this.ctx || !this.master) return
    const ctx = this.ctx
    const dur = 0.28
    const buf = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate)
    const data = buf.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length)
    const src = ctx.createBufferSource()
    src.buffer = buf
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = 900
    const g = ctx.createGain()
    g.gain.value = 0.22
    src.connect(f); f.connect(g); g.connect(this.master)
    src.start()
  }

  door() { this.tone(140, 0.12, 'square', 0.1, -60) }
  horn() {
    if (!this.ctx) return
    this.tone(392, 0.34, 'square', 0.08)
    setTimeout(() => this.tone(494, 0.3, 'square', 0.07), 20)
  }

  toggleMusic() {
    this.musicOn = !this.musicOn
    if (this.fallbackAudio) this.fallbackAudio.volume = this.musicOn ? 0.55 : 0
    if (this.ctx && this.musicGain) {
      const t = this.ctx.currentTime
      this.musicGain.gain.cancelScheduledValues(t)
      this.musicGain.gain.setTargetAtTime(this.musicOn ? 0.5 : 0.0001, t, 0.2)
    }
    return this.musicOn
  }
}
