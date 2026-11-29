import * as THREE from 'three'

// ---------------------------------------------------------------------------
// Procedural canvas textures. No external image assets means the whole sandbox
// works offline and every world gets its own look.
// ---------------------------------------------------------------------------

function makeCanvas(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

function rng(seed) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function css(hex, alpha = 1) {
  const r = (hex >> 16) & 255
  const g = (hex >> 8) & 255
  const b = hex & 255
  return `rgba(${r},${g},${b},${alpha})`
}

function shade(hex, amount) {
  let r = (hex >> 16) & 255
  let g = (hex >> 8) & 255
  let b = hex & 255
  if (amount >= 0) {
    r += (255 - r) * amount
    g += (255 - g) * amount
    b += (255 - b) * amount
  } else {
    r *= 1 + amount
    g *= 1 + amount
    b *= 1 + amount
  }
  return `rgb(${r | 0},${g | 0},${b | 0})`
}

function finish(canvas) {
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.anisotropy = 4
  return tex
}

function addGrain(ctx, w, h, strength = 9, rand = Math.random) {
  const img = ctx.getImageData(0, 0, w, h)
  const d = img.data
  for (let i = 0; i < d.length; i += 4) {
    const n = (rand() - 0.5) * strength * 2
    d[i] = Math.max(0, Math.min(255, d[i] + n))
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n))
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n))
  }
  ctx.putImageData(img, 0, 0)
}

function blobs(ctx, w, h, rand, count, colorFn, radius = [4, 26], alpha = [0.05, 0.18]) {
  for (let i = 0; i < count; i++) {
    const x = rand() * w
    const y = rand() * h
    const r = radius[0] + rand() * (radius[1] - radius[0])
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    const col = colorFn()
    const a = alpha[0] + rand() * (alpha[1] - alpha[0])
    g.addColorStop(0, col.replace('ALPHA', a.toFixed(3)))
    g.addColorStop(1, col.replace('ALPHA', '0'))
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
}

function craters(ctx, w, h, rand, count, base) {
  for (let i = 0; i < count; i++) {
    const x = rand() * w
    const y = rand() * h
    const r = 2 + Math.pow(rand(), 2.4) * 20
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fillStyle = shade(base, -0.28)
    ctx.globalAlpha = 0.5
    ctx.fill()
    ctx.beginPath()
    ctx.arc(x - r * 0.18, y - r * 0.18, r * 0.78, 0, Math.PI * 2)
    ctx.fillStyle = shade(base, 0.18)
    ctx.globalAlpha = 0.35
    ctx.fill()
    ctx.globalAlpha = 1
  }
}

function polarCaps(ctx, w, h, color = '#f2f6ff', size = 0.1) {
  const top = ctx.createLinearGradient(0, 0, 0, h * size)
  top.addColorStop(0, color)
  top.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = top
  ctx.fillRect(0, 0, w, h * size)
  const bot = ctx.createLinearGradient(0, h, 0, h * (1 - size))
  bot.addColorStop(0, color)
  bot.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = bot
  ctx.fillRect(0, h * (1 - size), w, h * size)
}

function rockyTexture(body) {
  const rand = rng(body.radiusKm | 0)
  const w = 512
  const h = 256
  const c = makeCanvas(w, h)
  const ctx = c.getContext('2d')
  ctx.fillStyle = css(body.color)
  ctx.fillRect(0, 0, w, h)

  const light = () => shade(body.color, 0.26).replace('rgb', 'rgba').replace(')', ',ALPHA)')
  const dark = () => shade(body.color, -0.3).replace('rgb', 'rgba').replace(')', ',ALPHA)')
  blobs(ctx, w, h, rand, 180, light, [6, 42], [0.04, 0.13])
  blobs(ctx, w, h, rand, 160, dark, [6, 38], [0.05, 0.16])

  if (['mercury', 'moon', 'mars', 'pluto'].includes(body.id)) {
    craters(ctx, w, h, rand, body.id === 'moon' ? 220 : 140, body.color)
  }
  if (body.id === 'mercury' || body.id === 'moon') {
    // big bright ray craters
    for (let i = 0; i < 7; i++) {
      const x = rand() * w
      const y = 40 + rand() * (h - 80)
      const g = ctx.createRadialGradient(x, y, 0, x, y, 34)
      g.addColorStop(0, 'rgba(255,255,255,0.22)')
      g.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(x, y, 34, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  if (body.id === 'mars') {
    polarCaps(ctx, w, h, 'rgba(255,248,240,0.9)', 0.08)
    blobs(ctx, w, h, rand, 40, () => 'rgba(60,28,18,ALPHA)', [10, 50], [0.08, 0.2])
  }
  if (body.id === 'pluto') {
    const g = ctx.createRadialGradient(w * 0.55, h * 0.6, 4, w * 0.55, h * 0.6, 78)
    g.addColorStop(0, 'rgba(250,238,215,0.85)')
    g.addColorStop(1, 'rgba(250,238,215,0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.ellipse(w * 0.55, h * 0.6, 80, 58, 0.2, 0, Math.PI * 2)
    ctx.fill()
  }
  if (body.id === 'vulcan') {
    // glowing fissures
    for (let i = 0; i < 26; i++) {
      ctx.beginPath()
      let x = rand() * w
      let y = rand() * h
      ctx.moveTo(x, y)
      for (let s = 0; s < 5; s++) {
        x += (rand() - 0.5) * 40
        y += (rand() - 0.5) * 16
        ctx.lineTo(x, y)
      }
      ctx.strokeStyle = `rgba(255,${120 + rand() * 80 | 0},40,${0.15 + rand() * 0.4})`
      ctx.lineWidth = 0.6 + rand() * 1.6
      ctx.stroke()
    }
  }
  addGrain(ctx, w, h, 7, rand)
  return finish(c)
}

function earthTexture() {
  const rand = rng(20260429)
  const w = 1024
  const h = 512
  const c = makeCanvas(w, h)
  const ctx = c.getContext('2d')
  const ocean = ctx.createLinearGradient(0, 0, 0, h)
  ocean.addColorStop(0, '#123a78')
  ocean.addColorStop(0.5, '#1c5fa8')
  ocean.addColorStop(1, '#0e3268')
  ctx.fillStyle = ocean
  ctx.fillRect(0, 0, w, h)
  // faint ocean variation
  blobs(ctx, w, h, rand, 70, () => 'rgba(90,170,235,ALPHA)', [30, 130], [0.03, 0.1])

  // continents: clusters of rounded blobs
  const landSeeds = [
    [0.18, 0.28, 60], [0.24, 0.44, 48], [0.3, 0.62, 40],
    [0.47, 0.3, 55], [0.52, 0.52, 45], [0.57, 0.72, 34],
    [0.7, 0.36, 58], [0.78, 0.58, 44], [0.84, 0.74, 30],
    [0.4, 0.78, 26], [0.9, 0.22, 36],
  ]
  for (const [sx, sy, spread] of landSeeds) {
    for (let i = 0; i < 26; i++) {
      const x = (sx + (rand() - 0.5) * 0.13) * w
      const y = (sy + (rand() - 0.5) * 0.11) * h
      const r = 8 + rand() * spread
      const green = rand()
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fillStyle = green > 0.45
        ? `rgba(${60 + rand() * 40 | 0},${110 + rand() * 50 | 0},${52 + rand() * 30 | 0},0.92)`
        : `rgba(${120 + rand() * 40 | 0},${104 + rand() * 30 | 0},${62 + rand() * 20 | 0},0.9)`
      ctx.fill()
    }
  }
  // coastal glow
  blobs(ctx, w, h, rand, 50, () => 'rgba(120,210,255,ALPHA)', [6, 22], [0.05, 0.16])
  polarCaps(ctx, w, h, 'rgba(244,250,255,0.96)', 0.075)
  // clouds
  for (let i = 0; i < 130; i++) {
    const x = rand() * w
    const y = rand() * h
    const rx = 14 + rand() * 60
    const ry = 4 + rand() * 13
    ctx.beginPath()
    ctx.ellipse(x, y, rx, ry, (rand() - 0.5) * 0.4, 0, Math.PI * 2)
    ctx.fillStyle = `rgba(255,255,255,${0.08 + rand() * 0.2})`
    ctx.fill()
  }
  addGrain(ctx, w, h, 4, rand)
  return finish(c)
}

function gasTexture(body) {
  const rand = rng((body.radiusKm | 0) + 7)
  const w = 1024
  const h = 512
  const c = makeCanvas(w, h)
  const ctx = c.getContext('2d')
  const palettes = {
    jupiter: [0x8d6547, 0xc9a176, 0xe6d2b0, 0xa57150, 0xf0e2c4],
    saturn: [0xa98f5e, 0xd9c08c, 0xf1e2ba, 0xc2a873, 0xefe3c2],
    uranus: [0x62b8c4, 0x8fd6dc, 0xb6e9ec, 0x79c6cf, 0xa8e2e6],
    neptune: [0x2749b8, 0x3d63d9, 0x5c7ce8, 0x2b4fc0, 0x7f9cf5],
  }
  const pal = palettes[body.id] || palettes.jupiter
  for (let y = 0; y < h; y++) {
    const t = y / h
    const wave = Math.sin(t * Math.PI * 18) * 0.5 + Math.sin(t * Math.PI * 47 + 1.4) * 0.25 + Math.sin(t * Math.PI * 7) * 0.25
    const idx = Math.min(pal.length - 1, Math.max(0, Math.floor((wave * 0.5 + 0.5) * pal.length)))
    const col = pal[idx]
    ctx.fillStyle = css(col)
    ctx.fillRect(0, y, w, 1)
  }
  // horizontal wind streaks
  for (let i = 0; i < 220; i++) {
    const y = rand() * h
    const x = rand() * w
    const rx = 30 + rand() * 190
    const ry = 1.5 + rand() * 7
    ctx.beginPath()
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
    ctx.fillStyle = rand() > 0.5
      ? `rgba(255,255,255,${0.025 + rand() * 0.07})`
      : `rgba(60,30,20,${0.03 + rand() * 0.08})`
    ctx.fill()
  }
  // swirls
  for (let i = 0; i < 40; i++) {
    const x = rand() * w
    const y = h * (0.15 + rand() * 0.7)
    ctx.beginPath()
    ctx.ellipse(x, y, 8 + rand() * 30, 3 + rand() * 8, 0.2, 0, Math.PI * 2)
    ctx.strokeStyle = `rgba(255,245,225,${0.05 + rand() * 0.08})`
    ctx.lineWidth = 1.4
    ctx.stroke()
  }
  if (body.id === 'jupiter') {
    const g = ctx.createRadialGradient(w * 0.68, h * 0.63, 2, w * 0.68, h * 0.63, 76)
    g.addColorStop(0, 'rgba(206,92,58,0.95)')
    g.addColorStop(0.55, 'rgba(184,74,48,0.82)')
    g.addColorStop(1, 'rgba(184,74,48,0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.ellipse(w * 0.68, h * 0.63, 78, 40, -0.05, 0, Math.PI * 2)
    ctx.fill()
  }
  if (body.id === 'neptune') {
    const g = ctx.createRadialGradient(w * 0.35, h * 0.6, 2, w * 0.35, h * 0.6, 60)
    g.addColorStop(0, 'rgba(12,24,86,0.8)')
    g.addColorStop(1, 'rgba(12,24,86,0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.ellipse(w * 0.35, h * 0.6, 62, 30, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  if (body.id === 'uranus') {
    ctx.fillStyle = 'rgba(200,250,250,0.05)'
    ctx.fillRect(0, 0, w, h)
  }
  addGrain(ctx, w, h, 3, rand)
  return finish(c)
}

function sunTexture() {
  const rand = rng(777)
  const w = 1024
  const h = 512
  const c = makeCanvas(w, h)
  const ctx = c.getContext('2d')
  const grad = ctx.createLinearGradient(0, 0, 0, h)
  grad.addColorStop(0, '#ffb03a')
  grad.addColorStop(0.45, '#ffd25e')
  grad.addColorStop(0.55, '#ffe08a')
  grad.addColorStop(1, '#ffab35')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, w, h)
  for (let i = 0; i < 900; i++) {
    const x = rand() * w
    const y = rand() * h
    const r = 2 + rand() * 16
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fillStyle = rand() > 0.42
      ? `rgba(255,246,200,${0.05 + rand() * 0.18})`
      : `rgba(210,110,20,${0.04 + rand() * 0.14})`
    ctx.fill()
  }
  addGrain(ctx, w, h, 8, rand)
  return finish(c)
}

function starTexture(body) {
  const rand = rng((body.radiusKm | 0) + 31)
  const w = 256
  const h = 128
  const c = makeCanvas(w, h)
  const ctx = c.getContext('2d')
  ctx.fillStyle = css(body.color)
  ctx.fillRect(0, 0, w, h)
  for (let i = 0; i < 260; i++) {
    const x = rand() * w
    const y = rand() * h
    const r = 3 + rand() * 22
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, rand() > 0.5 ? 'rgba(255,255,255,0.16)' : 'rgba(60,0,0,0.14)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  addGrain(ctx, w, h, 5, rand)
  return finish(c)
}

export function bodyTexture(body) {
  if (body.id === 'sun') return sunTexture()
  if (body.id === 'earth') return earthTexture()
  if (['jupiter', 'saturn', 'uranus', 'neptune'].includes(body.id)) return gasTexture(body)
  if (body.kind === 'star') return starTexture(body)
  return rockyTexture(body)
}

// ---------------------------------------------------------------------------
// Shared sprite textures
// ---------------------------------------------------------------------------

let glowTex = null
export function glowTexture() {
  if (glowTex) return glowTex
  const c = makeCanvas(256, 256)
  const ctx = c.getContext('2d')
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.14, 'rgba(255,255,255,0.75)')
  g.addColorStop(0.34, 'rgba(255,255,255,0.22)')
  g.addColorStop(0.62, 'rgba(255,255,255,0.055)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 256)
  glowTex = new THREE.CanvasTexture(c)
  glowTex.colorSpace = THREE.SRGBColorSpace
  return glowTex
}

let dotTex = null
export function dotTexture() {
  if (dotTex) return dotTex
  const c = makeCanvas(64, 64)
  const ctx = c.getContext('2d')
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.3, 'rgba(255,255,255,0.7)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  dotTex = new THREE.CanvasTexture(c)
  return dotTex
}

let ringTex = null
export function selectionTexture() {
  if (ringTex) return ringTex
  const c = makeCanvas(256, 256)
  const ctx = c.getContext('2d')
  ctx.strokeStyle = 'rgba(255,255,255,0.95)'
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.arc(128, 128, 104, 0, Math.PI * 2)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'
  ctx.lineWidth = 14
  ctx.beginPath()
  ctx.arc(128, 128, 104, 0, Math.PI * 2)
  ctx.stroke()
  // tick marks
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.moveTo(128 + Math.cos(a) * 116, 128 + Math.sin(a) * 116)
    ctx.lineTo(128 + Math.cos(a) * 126, 128 + Math.sin(a) * 126)
    ctx.stroke()
  }
  ringTex = new THREE.CanvasTexture(c)
  ringTex.colorSpace = THREE.SRGBColorSpace
  return ringTex
}

export function saturnRingTexture() {
  const rand = rng(4242)
  const c = makeCanvas(1024, 16)
  const ctx = c.getContext('2d')
  for (let x = 0; x < 1024; x++) {
    const t = x / 1024
    let alpha = 0.34 + Math.sin(t * 90) * 0.08 + Math.sin(t * 231) * 0.06 + (rand() - 0.5) * 0.1
    if (t < 0.08) alpha *= t / 0.08
    if (t > 0.94) alpha *= (1 - t) / 0.06
    if (t > 0.6 && t < 0.65) alpha *= 0.1 // Cassini division
    if (t > 0.34 && t < 0.355) alpha *= 0.4
    alpha = Math.max(0, Math.min(0.72, alpha))
    const light = 205 + Math.sin(t * 44) * 28 + rand() * 14
    ctx.fillStyle = `rgba(${light | 0},${(light * 0.93) | 0},${(light * 0.78) | 0},${alpha})`
    ctx.fillRect(x, 0, 1, 16)
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}
