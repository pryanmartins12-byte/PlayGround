import {
  GRID, PITCH, ROAD_W, CITY_HALF, BEACH_END, roadAt, blockCenter,
} from './world.js'

const MAP_MIN_X = -600
const MAP_MIN_Z = -700
const MAP_SIZE = 1400

const BLOCK_COLORS = {
  park: '#3d6b3c',
  residential: '#5a4c3f',
  industrial: '#3f4448',
  downtown: '#465565',
  commercial: '#4c4740',
  beach: '#6b5d48',
  landmark: '#5c7085',
}

export class UI {
  constructor(world) {
    this.world = world
    this.el = {
      hud: document.getElementById('hud'),
      district: document.getElementById('district-name'),
      districtSub: document.getElementById('district-sub'),
      money: document.getElementById('money'),
      stars: [...document.querySelectorAll('#stars span')],
      minimap: document.getElementById('minimap'),
      radio: document.getElementById('radio'),
      radioName: document.getElementById('radio-name'),
      speedo: document.getElementById('speedo'),
      speed: document.getElementById('speed'),
      prompt: document.getElementById('prompt'),
      banner: document.getElementById('banner'),
      toast: document.getElementById('toast'),
      missionChip: document.getElementById('mission-chip'),
      missionDist: document.getElementById('mission-dist'),
      missionLabel: document.getElementById('mission-label'),
      mobile: document.getElementById('mobile-controls'),
      map: document.getElementById('map-overlay'),
      bigmap: document.getElementById('bigmap'),
      pause: document.getElementById('pause'),
      flash: document.getElementById('flash'),
      intro: document.getElementById('intro'),
      loading: document.getElementById('loading'),
      loadFill: document.getElementById('load-fill'),
      loadStatus: document.getElementById('load-status'),
      clock: document.getElementById('clock'),
      scene: document.getElementById('scene'),
      musicBtn: document.getElementById('btn-music-hud'),
    }
    this.ctx = this.el.minimap.getContext('2d')
    this.bigCtx = this.el.bigmap.getContext('2d')
    this.mapCanvas = document.createElement('canvas')
    this.mapCanvas.width = MAP_SIZE
    this.mapCanvas.height = MAP_SIZE
    this.drawMap()
    this.cache = {}
    this.health = 100
    this.armor = 50
    this.lastMinimap = 0
    this.mapOpen = false
    this.lastBig = 0
    this.isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window || innerWidth < 820
    this.clockMin = 14 * 60 + 22
    this.lastClock = performance.now()
    this.el.musicBtn?.addEventListener('click', () => {
      this.onMusicToggle?.()
    })
    this.timer = null
    this.toastTimer = null
  }

  /* ---------------------------------------------------------- */
  drawMap() {
    const c = this.mapCanvas.getContext('2d')
    const W = MAP_SIZE
    c.fillStyle = '#132734'
    c.fillRect(0, 0, W, W)
    // subtle water texture
    for (let i = 0; i < 1400; i++) {
      c.fillStyle = `rgba(120,180,200,${Math.random() * 0.035})`
      c.fillRect(Math.random() * W, Math.random() * W, 2 + Math.random() * 5, 1)
    }
    const wx = (x) => x - MAP_MIN_X
    const wz = (z) => z - MAP_MIN_Z
    // land
    c.fillStyle = '#2b3036'
    c.fillRect(wx(-CITY_HALF), wz(-CITY_HALF), CITY_HALF * 2, CITY_HALF * 2)
    // beach
    c.fillStyle = '#b7a276'
    c.fillRect(wx(CITY_HALF), wz(-CITY_HALF), BEACH_END - CITY_HALF, CITY_HALF * 2)
    // blocks
    for (let bx = 0; bx < GRID; bx++) {
      for (let bz = 0; bz < GRID; bz++) {
        const t = this.world.blockTypes[bx]?.[bz] || 'commercial'
        c.fillStyle = BLOCK_COLORS[t] || '#4c4740'
        c.fillRect(wx(blockCenter(bx) - 48), wz(blockCenter(bz) - 48), 96, 96)
      }
    }
    // roads
    c.strokeStyle = '#767d85'
    c.lineWidth = ROAD_W
    for (let i = 0; i <= GRID; i++) {
      c.beginPath(); c.moveTo(wx(roadAt(i)), wz(-CITY_HALF)); c.lineTo(wx(roadAt(i)), wz(CITY_HALF)); c.stroke()
      c.beginPath(); c.moveTo(wx(-CITY_HALF), wz(roadAt(i))); c.lineTo(wx(CITY_HALF), wz(roadAt(i))); c.stroke()
    }
    // centre lines
    c.strokeStyle = 'rgba(230,205,120,.4)'
    c.lineWidth = 1.4
    for (let i = 0; i <= GRID; i++) {
      c.beginPath(); c.moveTo(wx(roadAt(i)), wz(-CITY_HALF)); c.lineTo(wx(roadAt(i)), wz(CITY_HALF)); c.stroke()
      c.beginPath(); c.moveTo(wx(-CITY_HALF), wz(roadAt(i))); c.lineTo(wx(CITY_HALF), wz(roadAt(i))); c.stroke()
    }
    // boardwalk
    c.fillStyle = '#8a6a45'
    c.fillRect(wx(CITY_HALF + 1), wz(-CITY_HALF), 12, CITY_HALF * 2)
    // pier
    c.fillRect(wx(750), wz(-179), 190, 18)
    // pond
    c.fillStyle = '#2f6f84'
    c.beginPath(); c.arc(wx(blockCenter(4)), wz(blockCenter(4)), 22, 0, Math.PI * 2); c.fill()
    // landmark
    c.fillStyle = '#8fb3cc'
    c.fillRect(wx(blockCenter(3)) - 8, wz(blockCenter(2)) - 8, 16, 16)
    // district labels
    c.fillStyle = 'rgba(235,244,250,.34)'
    c.font = 'bold 13px Arial'
    c.textAlign = 'center'
    c.fillText('DOWNTOWN', wx(-150), wz(-210))
    c.fillText('HOVE BEACH', wx(650), wz(300))
    c.fillText('BOHAN', wx(-330), wz(330))
    c.fillText('BOABO', wx(80), wz(470))
    c.fillText('MIDDLE PARK', wx(60), wz(20))
    // map frame
    c.strokeStyle = 'rgba(255,255,255,.10)'
    c.lineWidth = 3
    c.strokeRect(1.5, 1.5, W - 3, W - 3)
  }

  /* ---------------------------------------------------------- */
  showHud() {
    this.el.hud.classList.remove('hidden')
    if (this.isTouch) this.el.mobile.classList.remove('hidden')
  }

  setLoad(pct, text) {
    if (this.el.loadFill) this.el.loadFill.style.width = `${pct}%`
    if (text && this.el.loadStatus) this.el.loadStatus.textContent = text
  }

  hideLoading() {
    this.el.loading.classList.add('hidden')
  }

  showIntro() {
    this.el.intro.classList.remove('hidden')
  }

  hideIntro() {
    this.el.intro.classList.add('hidden')
  }

  flash() {
    const f = this.el.flash
    f.classList.remove('on')
    void f.offsetWidth
    f.classList.add('on')
  }

  setMoney(n) {
    n = Math.floor(n)
    if (this.cache.money === n) return
    this.cache.money = n
    this.el.money.textContent = '$' + n.toLocaleString('en-US')
  }

  setWanted(n) {
    if (this.cache.wanted === n) return
    this.cache.wanted = n
    this.el.stars.forEach((s, i) => s.classList.toggle('on', i < n))
  }

  setHealth(h, a) {
    this.health = h
    this.armor = a
  }

  setSpeed(mph, inCar) {
    const v = Math.round(mph)
    if (this.cache.speed !== v) {
      this.cache.speed = v
      this.el.speed.textContent = v
    }
    if (this.cache.inCar !== inCar) {
      this.cache.inCar = inCar
      this.el.speedo.classList.toggle('hidden', !inCar)
    }
  }

  setDistrict(name) {
    this.el.district.textContent = name
    const subs = {
      'HOVE BEACH': 'BROKER · LIBERTY CITY',
      'MIDDLE PARK': 'BROKER · LIBERTY CITY',
      'DOWNTOWN BROKER': 'ALGONQUIN · LIBERTY CITY',
      'ROTTERDAM TOWER': 'ALGONQUIN · LIBERTY CITY',
      BOHAN: 'BOHAN · LIBERTY CITY',
      BOABO: 'BOABO · LIBERTY CITY',
      BROKER: 'BROKER · LIBERTY CITY',
    }
    this.el.districtSub.textContent = subs[name] || 'LIBERTY CITY'
    this.el.district.animate(
      [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'translateY(0)' }],
      { duration: 420, easing: 'ease-out' }
    )
  }

  setMission(dist) {
    if (!this.el.missionChip) return
    this.el.missionChip.classList.remove('hidden')
    const d = Math.max(0, Math.round(dist / 5) * 5)
    if (this.cache.dist !== d) {
      this.cache.dist = d
      this.el.missionDist.textContent = d < 8 ? 'ARRIVED' : d + ' M'
    }
  }

  setPrompt(text) {
    if (this.cache.prompt === text) return
    this.cache.prompt = text
    this.el.prompt.textContent = text
    this.el.prompt.classList.toggle('hidden', !text)
  }

  toast(text) {
    const el = this.el.toast
    el.textContent = text
    el.classList.remove('hidden')
    el.style.animation = 'none'
    void el.offsetWidth
    el.style.animation = ''
    clearTimeout(this.toastTimer)
    this.toastTimer = setTimeout(() => el.classList.add('hidden'), 1900)
  }

  banner(text) {
    const el = this.el.banner
    el.textContent = text
    el.classList.remove('hidden')
    el.style.animation = 'none'
    void el.offsetWidth
    el.style.animation = ''
    clearTimeout(this.timer)
    this.timer = setTimeout(() => el.classList.add('hidden'), 2600)
  }

  setRadio(name) {
    if (!name) {
      this.el.radio.classList.add('hidden')
      return
    }
    this.el.radio.classList.remove('hidden')
    this.el.radioName.textContent = name
  }

  setMusic(on) {
    this.el.musicBtn.classList.toggle('off', !on)
    this.el.musicBtn.title = on ? 'Mute music' : 'Play music'
    this.el.musicBtn.textContent = on ? '♪' : '♪'
  }

  setMap(open, state) {
    this.mapOpen = open
    this.el.map.classList.toggle('hidden', !open)
    if (open) this.drawBigMap(state)
  }

  setPause(p) {
    this.el.pause.classList.toggle('hidden', !p)
  }

  shake(amount = 0.6) {
    const s = this.el.scene
    s.classList.remove('shake')
    void s.offsetWidth
    s.classList.add('shake')
    setTimeout(() => s.classList.remove('shake'), 320)
  }

  /* ---------------------------------------------------------- */
  updateMinimap(state) {
    const now = performance.now()
    if (now - this.lastMinimap < 55) return
    this.lastMinimap = now
    const ctx = this.ctx
    const S = 380
    const cx = S / 2
    const R = 176
    const view = 150
    const scale = S / (view * 2)
    const px = state.x - MAP_MIN_X
    const pz = state.z - MAP_MIN_Z

    ctx.clearRect(0, 0, S, S)
    ctx.save()
    ctx.beginPath()
    ctx.arc(cx, cx, R, 0, Math.PI * 2)
    ctx.clip()
    ctx.fillStyle = '#132734'
    ctx.fillRect(0, 0, S, S)
    ctx.drawImage(this.mapCanvas, px - view, pz - view, view * 2, view * 2, 0, 0, S, S)
    ctx.fillStyle = 'rgba(0,0,0,.12)'
    ctx.fillRect(0, 0, S, S)

    const toScreen = (wx, wz) => {
      let dx = (wx - state.x) * scale
      let dz = (wz - state.z) * scale
      const d = Math.hypot(dx, dz)
      const max = R - 16
      if (d > max) { dx = dx / d * max; dz = dz / d * max }
      return [cx + dx, cx + dz]
    }

    // cash pickups
    for (const p of state.pickups) {
      if (p.taken) continue
      const d = Math.hypot(p.x - state.x, p.z - state.z)
      if (d > view) continue
      ctx.fillStyle = 'rgba(79,224,138,.9)'
      ctx.beginPath()
      ctx.arc(cx + (p.x - state.x) * scale, cx + (p.z - state.z) * scale, 3.2, 0, Math.PI * 2)
      ctx.fill()
    }
    // mission
    if (state.mission) {
      const [mx, my] = toScreen(state.mission.x, state.mission.z)
      ctx.save()
      ctx.translate(mx, my)
      ctx.rotate(Math.PI / 4)
      ctx.fillStyle = '#ffd23a'
      ctx.shadowColor = '#ffd23a'
      ctx.shadowBlur = 14
      ctx.fillRect(-7, -7, 14, 14)
      ctx.restore()
    }
    // player arrow
    ctx.save()
    ctx.translate(cx, cx)
    ctx.rotate(Math.PI - state.heading)
    ctx.fillStyle = '#ffffff'
    ctx.shadowColor = 'rgba(0,0,0,.9)'
    ctx.shadowBlur = 8
    ctx.beginPath()
    ctx.moveTo(0, -16)
    ctx.lineTo(10, 11)
    ctx.lineTo(0, 6)
    ctx.lineTo(-10, 11)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
    ctx.restore()

    // rim
    ctx.lineWidth = 6
    ctx.strokeStyle = 'rgba(4,8,11,.85)'
    ctx.beginPath(); ctx.arc(cx, cx, R + 1, 0, Math.PI * 2); ctx.stroke()
    ctx.lineWidth = 2
    ctx.strokeStyle = 'rgba(255,255,255,.8)'
    ctx.beginPath(); ctx.arc(cx, cx, R, 0, Math.PI * 2); ctx.stroke()

    // health / armor arcs
    const arcR = R + 9
    ctx.lineWidth = 5
    ctx.lineCap = 'round'
    ctx.strokeStyle = 'rgba(0,0,0,.55)'
    ctx.beginPath(); ctx.arc(cx, cx, arcR, Math.PI * 0.58, Math.PI * 1.42); ctx.stroke()
    ctx.beginPath(); ctx.arc(cx, cx, arcR, Math.PI * 1.58, Math.PI * 0.42); ctx.stroke()
    ctx.strokeStyle = '#8ee6a0'
    ctx.beginPath()
    ctx.arc(cx, cx, arcR, Math.PI * 0.58, Math.PI * 0.58 + Math.PI * 0.84 * (this.health / 100))
    ctx.stroke()
    ctx.strokeStyle = '#7db8e8'
    ctx.beginPath()
    ctx.arc(cx, cx, arcR, Math.PI * 1.58, Math.PI * 1.58 - Math.PI * 0.84 * (this.armor / 100), true)
    ctx.stroke()

    // north marker
    ctx.fillStyle = 'rgba(255,255,255,.75)'
    ctx.font = 'bold 22px Arial'
    ctx.textAlign = 'center'
    ctx.fillText('N', cx, 34)

    // clock
    const elapsed = (now - this.lastClock) / 1000
    if (elapsed > 6) {
      this.clockMin = (this.clockMin + Math.floor(elapsed / 6)) % 1440
      this.lastClock = now
      const hh = String(Math.floor(this.clockMin / 60)).padStart(2, '0')
      const mm = String(this.clockMin % 60).padStart(2, '0')
      if (this.el.clock) this.el.clock.textContent = `${hh}:${mm}`
    }

    if (this.mapOpen && now - this.lastBig > 120) {
      this.lastBig = now
      this.drawBigMap(state)
    }
  }

  drawBigMap(state) {
    const c = this.bigCtx
    const S = this.el.bigmap.width
    c.clearRect(0, 0, S, S)
    c.drawImage(this.mapCanvas, 0, 0, MAP_SIZE, MAP_SIZE, 0, 0, S, S)
    if (!state) return
    const mx = (state.x - MAP_MIN_X) / MAP_SIZE * S
    const mz = (state.z - MAP_MIN_Z) / MAP_SIZE * S
    if (state.mission) {
      const tx = (state.mission.x - MAP_MIN_X) / MAP_SIZE * S
      const tz = (state.mission.z - MAP_MIN_Z) / MAP_SIZE * S
      c.save()
      c.translate(tx, tz)
      c.rotate(Math.PI / 4)
      c.fillStyle = '#ffd23a'
      c.shadowColor = '#ffd23a'
      c.shadowBlur = 20
      c.fillRect(-9, -9, 18, 18)
      c.restore()
    }
    for (const p of state.pickups) {
      if (p.taken) continue
      c.fillStyle = '#4fe08a'
      c.beginPath()
      c.arc((p.x - MAP_MIN_X) / MAP_SIZE * S, (p.z - MAP_MIN_Z) / MAP_SIZE * S, 3.4, 0, Math.PI * 2)
      c.fill()
    }
    c.save()
    c.translate(mx, mz)
    c.rotate(Math.PI - state.heading)
    c.fillStyle = '#fff'
    c.shadowColor = '#000'
    c.shadowBlur = 10
    c.beginPath()
    c.moveTo(0, -16)
    c.lineTo(10, 11)
    c.lineTo(0, 6)
    c.lineTo(-10, 11)
    c.closePath()
    c.fill()
    c.restore()
  }
}
