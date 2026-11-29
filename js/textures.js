// Procedural texture atelier. Everything is generated in-browser — no external image assets.

const TAU = Math.PI * 2

function mulberry32(a) {
  return function () {
    a |= 0
    a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function makePerlin(seed) {
  const rnd = mulberry32(seed)
  const perm = Array.from({ length: 256 }, (_, i) => i)
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    const tmp = perm[i]
    perm[i] = perm[j]
    perm[j] = tmp
  }
  const p = new Uint8Array(512)
  for (let i = 0; i < 512; i++) p[i] = perm[i & 255]

  const fade = t => t * t * t * (t * (t * 6 - 15) + 10)
  const lerp = (a, b, t) => a + (b - a) * t
  const grad = (hash, x, y, z) => {
    const h = hash & 15
    const u = h < 8 ? x : y
    const v = h < 4 ? y : (h === 12 || h === 14 ? x : z)
    return ((h & 1) ? -u : u) + ((h & 2) ? -v : v)
  }

  return function noise(x, y, z) {
    const X = Math.floor(x) & 255
    const Y = Math.floor(y) & 255
    const Z = Math.floor(z) & 255
    x -= Math.floor(x)
    y -= Math.floor(y)
    z -= Math.floor(z)
    const u = fade(x)
    const v = fade(y)
    const w = fade(z)
    const A = p[X] + Y
    const AA = p[A] + Z
    const AB = p[A + 1] + Z
    const B = p[X + 1] + Y
    const BA = p[B] + Z
    const BB = p[B + 1] + Z
    return lerp(
      lerp(lerp(grad(p[AA], x, y, z), grad(p[BA], x - 1, y, z), u), lerp(grad(p[AB], x, y - 1, z), grad(p[BB], x - 1, y - 1, z), u), v),
      lerp(lerp(grad(p[AA + 1], x, y, z - 1), grad(p[BA + 1], x - 1, y, z - 1), u), lerp(grad(p[AB + 1], x, y - 1, z - 1), grad(p[BB + 1], x - 1, y - 1, z - 1), u), v),
      w
    )
  }
}

function fbm(noise, x, y, z, octaves = 4, lacunarity = 2.05, gain = 0.5) {
  let amp = 0.5
  let freq = 1
  let sum = 0
  let norm = 0
  for (let i = 0; i < octaves; i++) {
    sum += noise(x * freq, y * freq, z * freq) * amp
    norm += amp
    amp *= gain
    freq *= lacunarity
  }
  return sum / norm
}

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const smoothstep = (a, b, v) => {
  const t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}

function hexToRgb(hex) {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function makeRamp(palette) {
  const cols = palette.map(hexToRgb)
  const ramp = new Uint8ClampedArray(256 * 3)
  for (let i = 0; i < 256; i++) {
    const t = (i / 255) * (cols.length - 1)
    const i0 = Math.floor(t)
    const i1 = Math.min(cols.length - 1, i0 + 1)
    const f = t - i0
    ramp[i * 3] = cols[i0][0] + (cols[i1][0] - cols[i0][0]) * f
    ramp[i * 3 + 1] = cols[i0][1] + (cols[i1][1] - cols[i0][1]) * f
    ramp[i * 3 + 2] = cols[i0][2] + (cols[i1][2] - cols[i0][2]) * f
  }
  return ramp
}

function mixRgb(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}

function canvasOf(w, h) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  return canvas
}

function drawCraters(ctx, w, h, rnd, count, tint = 'rgba(0,0,0,', light = true) {
  for (let i = 0; i < count; i++) {
    const cx = rnd() * w
    const cy = rnd() * h
    const r = (0.002 + Math.pow(rnd(), 2.6) * 0.045) * w
    const latFactor = Math.abs(cy / h - 0.5) * 2
    const rx = r / Math.max(0.35, Math.cos(latFactor * 1.2))
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(rx / r, 1)
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r)
    g.addColorStop(0, `${tint}${0.34 * (1 - latFactor * 0.5)})`)
    g.addColorStop(0.62, `${tint}${0.18})`)
    g.addColorStop(0.84, `${tint}${0.04})`)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, TAU)
    ctx.fill()
    if (light) {
      ctx.strokeStyle = `rgba(255,246,228,${0.11 * (1 - latFactor * 0.55)})`
      ctx.lineWidth = Math.max(0.6, r * 0.06)
      ctx.beginPath()
      ctx.arc(0, 0, r * 0.94, -2.6, 1.1)
      ctx.stroke()
    }
    ctx.restore()
  }
}

function drawBlobs(ctx, w, h, rnd, count, color, alpha) {
  for (let i = 0; i < count; i++) {
    const x = rnd() * w
    const y = rnd() * h
    const r = (0.03 + rnd() * 0.12) * w
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, `rgba(${color},${alpha})`)
    g.addColorStop(1, `rgba(${color},0)`)
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.ellipse(x, y, r, r * (0.55 + rnd() * 0.6), rnd() * TAU, 0, TAU)
    ctx.fill()
  }
}

function drawCracks(ctx, w, h, rnd, count, color, width = 1) {
  ctx.lineCap = 'round'
  for (let i = 0; i < count; i++) {
    let x = rnd() * w
    let y = rnd() * h
    ctx.strokeStyle = color
    ctx.lineWidth = width * (0.5 + rnd() * 1.6)
    ctx.beginPath()
    ctx.moveTo(x, y)
    const steps = 3 + Math.floor(rnd() * 6)
    const dir = rnd() * TAU
    for (let s = 0; s < steps; s++) {
      const nx = x + Math.cos(dir + (rnd() - 0.5) * 1.4) * (8 + rnd() * 40)
      const ny = y + Math.sin(dir + (rnd() - 0.5) * 1.4) * (8 + rnd() * 40)
      const mx = (x + nx) / 2 + (rnd() - 0.5) * 14
      const my = (y + ny) / 2 + (rnd() - 0.5) * 14
      ctx.quadraticCurveTo(mx, my, nx, ny)
      x = nx
      y = ny
    }
    ctx.stroke()
  }
}

function spherePoint(u, v) {
  const lon = u * TAU
  const lat = (0.5 - v) * Math.PI
  const cl = Math.cos(lat)
  return [cl * Math.cos(lon), Math.sin(lat), cl * Math.sin(lon), lon, lat]
}

// ── Planetary surfaces ────────────────────────────────────────────────

function paintEarth(data, w, h, seed) {
  const n1 = makePerlin(seed)
  const n2 = makePerlin(seed + 91)
  const n3 = makePerlin(seed + 217)
  const oceanRamp = makeRamp(['#03152f', '#062a5e', '#0a477f', '#116b91', '#1f95a4'])
  const landRamp = makeRamp(['#b6a46a', '#6d7f3b', '#3d6a31', '#2c5129', '#6b5b3a', '#8b7a63', '#d9d4c6'])
  const desert = makeRamp(['#8f7a45', '#c6a86a', '#dfc389'])
  for (let y = 0; y < h; y++) {
    const v = y / (h - 1)
    for (let x = 0; x < w; x++) {
      const [nx, ny, nz, , lat] = spherePoint(x / w, v)
      const continent = 0.5 + 0.5 * fbm(n1, nx * 1.28 + 4.2, ny * 1.28, nz * 1.28, 5)
      const detail = 0.5 + 0.5 * fbm(n2, nx * 6.2, ny * 6.2, nz * 6.2, 5)
      const elev = continent * 0.7 + detail * 0.3
      const latN = Math.abs(lat) / (Math.PI / 2)
      const i = (y * w + x) * 4
      let col
      const sea = 0.528
      if (elev < sea) {
        const depth = clamp((sea - elev) / 0.17)
        const idx = Math.floor(clamp(depth * 0.9 + 0.04) * 255) * 3
        col = [oceanRamp[idx], oceanRamp[idx + 1], oceanRamp[idx + 2]]
        const glint = 0.5 + 0.5 * fbm(n3, nx * 11, ny * 11, nz * 11, 3)
        col = mixRgb(col, [26, 112, 148], clamp(glint * 0.26 + 0.04))
        if (depth > 0.7) col = mixRgb(col, [4, 18, 54], (depth - 0.7) * 0.8)
      } else {
        const e = clamp((elev - sea) / (1 - sea))
        const dry = 0.5 + 0.5 * fbm(n3, nx * 3.1 + 9, ny * 3.1, nz * 3.1, 4)
        const desertBand = smoothstep(0.2, 0.36, Math.abs(latN - 0.34) * -1 + 0.34)
        const arid = clamp(desertBand * 0.35 + smoothstep(0.52, 0.72, dry) * 0.85)
        const idx = Math.floor(clamp(e * 0.7 + 0.16) * 255) * 3
        let green = [landRamp[idx], landRamp[idx + 1], landRamp[idx + 2]]
        if (arid > 0.28 && latN < 0.74) {
          const di = Math.floor(clamp(arid) * 255) * 3
          green = mixRgb(green, [desert[di], desert[di + 1], desert[di + 2]], clamp(arid * 0.8))
        }
        col = green
        if (e > 0.72) col = mixRgb(col, [214, 210, 200], clamp((e - 0.72) * 2.4))
      }
      const ice = smoothstep(0.8, 0.93, latN + (elev - 0.5) * 0.18)
      if (ice > 0) col = mixRgb(col, [232, 242, 250], ice * 0.95)
      data[i] = col[0]
      data[i + 1] = col[1]
      data[i + 2] = col[2]
      data[i + 3] = 255
    }
  }
}

function paintGas(data, w, h, obj, seed) {
  const n1 = makePerlin(seed)
  const n2 = makePerlin(seed + 53)
  const ramp = makeRamp(obj.texture.palette)
  const bands = obj.texture.bands || 8
  const spot = obj.texture.redSpot
  const dark = obj.texture.darkSpot
  for (let y = 0; y < h; y++) {
    const v = y / (h - 1)
    for (let x = 0; x < w; x++) {
      const [nx, ny, nz, lon, lat] = spherePoint(x / w, v)
      const warp = fbm(n1, nx * 2.2, ny * 4.5, nz * 2.2, 5) * 0.62
      const swirl = Math.sin(lon * 4 + lat * 7) * 0.035
      let band = 0.5 + 0.5 * Math.sin(lat * bands * 2 + warp * 1.55 + swirl)
      const fine = fbm(n2, nx * 9, ny * 18, nz * 9, 4)
      let t = clamp(band * 0.76 + (fine * 0.5 + 0.5) * 0.32 - 0.03)
      const contrast = obj.texture.contrast ?? 1
      t = clamp(0.5 + (t - 0.5) * contrast)
      const idx = Math.floor(t * 255) * 3
      let col = [ramp[idx], ramp[idx + 1], ramp[idx + 2]]
      const shade = 0.92 + fine * 0.13
      col = [col[0] * shade, col[1] * shade, col[2] * shade]
      if (spot) {
        const sx = 0.62, sy = -0.34, sz = 0.71
        const d = nx * sx + ny * sy + nz * sz
        const m = smoothstep(0.9, 0.975, d)
        if (m > 0) {
          const spotCol = mixRgb([150, 58, 38], [224, 132, 92], 0.35 + fine * 0.3)
          col = mixRgb(col, spotCol, m * 0.9)
        }
      }
      if (dark) {
        const sx = -0.52, sy = -0.22, sz = 0.82
        const d = nx * sx + ny * sy + nz * sz
        const m = smoothstep(0.935, 0.985, d)
        if (m > 0) col = mixRgb(col, [17, 31, 88], m * 0.85)
      }
      const i = (y * w + x) * 4
      data[i] = col[0]
      data[i + 1] = col[1]
      data[i + 2] = col[2]
      data[i + 3] = 255
    }
  }
}

function paintRocky(data, w, h, obj, seed) {
  const n1 = makePerlin(seed)
  const n2 = makePerlin(seed + 33)
  const ramp = makeRamp(obj.texture.palette)
  for (let y = 0; y < h; y++) {
    const v = y / (h - 1)
    for (let x = 0; x < w; x++) {
      const [nx, ny, nz] = spherePoint(x / w, v)
      const base = 0.5 + 0.5 * (fbm(n1, nx * 2.4, ny * 2.4, nz * 2.4, 5) * 0.6 + fbm(n2, nx * 9, ny * 9, nz * 9, 4) * 0.4)
      const idx = Math.floor(clamp(base * 0.92 + 0.04) * 255) * 3
      const shade = 0.9 + fbm(n2, nx * 22, ny * 22, nz * 22, 2) * 0.18
      const i = (y * w + x) * 4
      data[i] = ramp[idx] * shade
      data[i + 1] = ramp[idx + 1] * shade
      data[i + 2] = ramp[idx + 2] * shade
      data[i + 3] = 255
    }
  }
}

function paintCloudWorld(data, w, h, obj, seed) {
  const n1 = makePerlin(seed)
  const n2 = makePerlin(seed + 41)
  const ramp = makeRamp(obj.texture.palette)
  const bands = obj.texture.bands || 5
  for (let y = 0; y < h; y++) {
    const v = y / (h - 1)
    for (let x = 0; x < w; x++) {
      const [nx, ny, nz, lon, lat] = spherePoint(x / w, v)
      const w1 = fbm(n1, nx * 2.6, ny * 5.2, nz * 2.6, 5)
      const w2 = fbm(n2, nx * 7.5, ny * 11, nz * 7.5, 4)
      const band = 0.5 + 0.5 * Math.sin(lat * bands * 2 + w1 * 4 + Math.sin(lon * 3) * 0.5)
      const t = clamp(band * 0.6 + (w2 * 0.5 + 0.5) * 0.4)
      const idx = Math.floor(t * 255) * 3
      const shade = 0.94 + w2 * 0.1
      const i = (y * w + x) * 4
      data[i] = ramp[idx] * shade
      data[i + 1] = ramp[idx + 1] * shade
      data[i + 2] = ramp[idx + 2] * shade
      data[i + 3] = 255
    }
  }
}

function paintIcy(data, w, h, obj, seed) {
  const n1 = makePerlin(seed)
  const n2 = makePerlin(seed + 77)
  const ramp = makeRamp(obj.texture.palette)
  for (let y = 0; y < h; y++) {
    const v = y / (h - 1)
    for (let x = 0; x < w; x++) {
      const [nx, ny, nz] = spherePoint(x / w, v)
      const base = 0.5 + 0.5 * (fbm(n1, nx * 3.2, ny * 3.2, nz * 3.2, 5) * 0.65 + fbm(n2, nx * 12, ny * 12, nz * 12, 3) * 0.35)
      const idx = Math.floor(clamp(base * 0.9 + 0.05) * 255) * 3
      const i = (y * w + x) * 4
      data[i] = ramp[idx]
      data[i + 1] = ramp[idx + 1]
      data[i + 2] = ramp[idx + 2]
      data[i + 3] = 255
    }
  }
}

function paintVolcanic(data, w, h, obj, seed) {
  const n1 = makePerlin(seed)
  const n2 = makePerlin(seed + 19)
  const ramp = makeRamp(obj.texture.palette)
  for (let y = 0; y < h; y++) {
    const v = y / (h - 1)
    for (let x = 0; x < w; x++) {
      const [nx, ny, nz] = spherePoint(x / w, v)
      const base = 0.5 + 0.5 * (fbm(n1, nx * 3.4, ny * 3.4, nz * 3.4, 5) * 0.6 + fbm(n2, nx * 13, ny * 13, nz * 13, 4) * 0.4)
      const idx = Math.floor(clamp(base * 0.92 + 0.04) * 255) * 3
      const i = (y * w + x) * 4
      data[i] = ramp[idx]
      data[i + 1] = ramp[idx + 1]
      data[i + 2] = ramp[idx + 2]
      data[i + 3] = 255
    }
  }
}

export function generateSurfaceCanvas(obj, width = 1024) {
  const h = Math.floor(width / 2)
  const w = width
  const canvas = canvasOf(w, h)
  const ctx = canvas.getContext('2d')
  const img = ctx.createImageData(w, h)
  const data = img.data
  const seed = obj.texture?.seed || 1
  const kind = obj.texture?.kind || 'rocky'

  if (kind === 'earth') paintEarth(data, w, h, seed)
  else if (kind === 'gas') paintGas(data, w, h, obj, seed)
  else if (kind === 'cloud') paintCloudWorld(data, w, h, obj, seed)
  else if (kind === 'icy') paintIcy(data, w, h, obj, seed)
  else if (kind === 'volcanic') paintVolcanic(data, w, h, obj, seed)
  else paintRocky(data, w, h, obj, seed)

  ctx.putImageData(img, 0, 0)
  const rnd = mulberry32(seed * 7 + 3)

  if (kind === 'rocky' || kind === 'mars' || kind === 'icy' || kind === 'volcanic') {
    if (obj.texture?.maria) drawBlobs(ctx, w, h, rnd, 7, '38,38,40', 0.5)
    if (kind === 'volcanic') {
      drawBlobs(ctx, w, h, rnd, 14, '70,30,14', 0.5)
      drawBlobs(ctx, w, h, rnd, 9, '245,220,120', 0.28)
    }
    drawCraters(ctx, w, h, rnd, obj.texture?.craters || 0, 'rgba(10,8,6,')
    if (obj.id === 'ceres') {
      for (let i = 0; i < 6; i++) {
        const x = w * (0.25 + rnd() * 0.5)
        const y = h * (0.3 + rnd() * 0.4)
        const r = w * 0.012
        const g = ctx.createRadialGradient(x, y, 0, x, y, r)
        g.addColorStop(0, 'rgba(255,255,255,0.95)')
        g.addColorStop(0.4, 'rgba(235,245,255,0.5)')
        g.addColorStop(1, 'rgba(255,255,255,0)')
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.arc(x, y, r, 0, TAU)
        ctx.fill()
      }
    }
  }

  if (kind === 'icy' && obj.texture?.cracks) {
    const crackColor = obj.id === 'europa' ? 'rgba(120,66,44,0.4)' : 'rgba(88,64,70,0.32)'
    drawCracks(ctx, w, h, rnd, 46, crackColor, w / 1024)
  }

  if (obj.id === 'mars') {
    drawCraters(ctx, w, h, rnd, obj.texture?.craters || 40, 'rgba(20,10,8,', false)
    const cap = ctx.createLinearGradient(0, 0, 0, h)
    cap.addColorStop(0, 'rgba(255,250,245,0.92)')
    cap.addColorStop(0.06, 'rgba(255,248,240,0.55)')
    cap.addColorStop(0.12, 'rgba(255,255,255,0)')
    cap.addColorStop(0.88, 'rgba(255,255,255,0)')
    cap.addColorStop(0.94, 'rgba(255,250,245,0.5)')
    cap.addColorStop(1, 'rgba(255,250,245,0.9)')
    ctx.fillStyle = cap
    ctx.fillRect(0, 0, w, h)
    drawBlobs(ctx, w, h, rnd, 16, '70,38,26', 0.25)
  }

  if (obj.id === 'venus') {
    drawBlobs(ctx, w, h, rnd, 18, '255,240,200', 0.16)
  }

  return canvas
}

export function generateCloudCanvas(obj, width = 1024) {
  const h = Math.floor(width / 2)
  const w = width
  const canvas = canvasOf(w, h)
  const ctx = canvas.getContext('2d')
  const img = ctx.createImageData(w, h)
  const data = img.data
  const n1 = makePerlin((obj.texture?.seed || 1) + 501)
  const n2 = makePerlin((obj.texture?.seed || 1) + 733)
  for (let y = 0; y < h; y++) {
    const v = y / (h - 1)
    for (let x = 0; x < w; x++) {
      const [nx, ny, nz, lon, lat] = spherePoint(x / w, v)
      const warp = fbm(n1, nx * 3.4, ny * 4.8, nz * 3.4, 5)
      const c = 0.5 + 0.5 * fbm(n2, nx * 5.5 + warp * 1.2, ny * 8.5, nz * 5.5 + warp * 1.2, 5)
      const bands = 0.55 + 0.45 * Math.sin(lat * 9 + warp * 3)
      const latN = Math.abs(lat) / (Math.PI / 2)
      let a = smoothstep(0.48, 0.68, c * (0.72 + bands * 0.28))
      a *= 0.55 + 0.45 * smoothstep(0.05, 0.3, latN)
      const swirl = 0.5 + 0.5 * Math.sin(lon * 7 + warp * 8)
      a *= 0.55 + 0.45 * swirl
      const i = (y * w + x) * 4
      data[i] = 255
      data[i + 1] = 255
      data[i + 2] = 255
      data[i + 3] = clamp(a) * 255
    }
  }
  ctx.putImageData(img, 0, 0)
  return canvas
}

export function generateRingCanvas(obj, width = 1024) {
  const h = 16
  const canvas = canvasOf(width, h)
  const ctx = canvas.getContext('2d')
  const rnd = mulberry32((obj.texture?.seed || 1) * 13 + 9)
  const tint = hexToRgb(obj.rings?.tint || '#e8d7ad')
  const bandNoise = []
  let acc = 0.5
  for (let i = 0; i < 180; i++) {
    acc = clamp(acc + (rnd() - 0.5) * 0.28)
    bandNoise.push(acc)
  }
  for (let x = 0; x < width; x++) {
    const t = x / width
    const n = bandNoise[Math.floor(t * (bandNoise.length - 1))]
    let a = 0.07 + n * 0.6
    a *= 0.68 + 0.32 * Math.sin(t * 180)
    a *= 0.72 + 0.28 * Math.sin(t * 41 + 1.3)
    // Cassini division and a few fine gaps
    if (t > 0.61 && t < 0.655) a *= 0.06
    if (t > 0.855 && t < 0.868) a *= 0.12
    if (t > 0.32 && t < 0.335) a *= 0.35
    if (t < 0.05) a *= t / 0.05
    if (t > 0.985) a *= (1 - t) / 0.015
    const shade = 0.72 + 0.28 * Math.sin(t * 63 + 0.4)
    ctx.fillStyle = `rgba(${Math.round(tint[0] * shade)},${Math.round(tint[1] * shade)},${Math.round(tint[2] * shade)},${clamp(a)})`
    ctx.fillRect(x, 0, 1, h)
  }
  return canvas
}

export function generateGlowCanvas(size = 256, inner = 'rgba(255,255,255,1)', mid = 'rgba(255,220,160,0.5)') {
  const canvas = canvasOf(size, size)
  const ctx = canvas.getContext('2d')
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(0, inner)
  g.addColorStop(0.12, 'rgba(255,255,255,0.92)')
  g.addColorStop(0.3, mid)
  g.addColorStop(0.62, 'rgba(255,180,100,0.09)')
  g.addColorStop(1, 'rgba(255,120,60,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  return canvas
}

export function generateStarPointCanvas(size = 64) {
  const canvas = canvasOf(size, size)
  const ctx = canvas.getContext('2d')
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.22, 'rgba(255,255,255,0.85)')
  g.addColorStop(0.5, 'rgba(180,210,255,0.25)')
  g.addColorStop(1, 'rgba(120,160,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  return canvas
}

export function generateNebulaCanvas(size = 512) {
  const canvas = canvasOf(size, size)
  const ctx = canvas.getContext('2d')
  const rnd = mulberry32(931)
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(0, 'rgba(90,120,255,0.20)')
  g.addColorStop(0.45, 'rgba(120,70,210,0.09)')
  g.addColorStop(1, 'rgba(20,20,60,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  for (let i = 0; i < 90; i++) {
    const x = size * (0.5 + (rnd() - 0.5) * 0.7)
    const y = size * (0.5 + (rnd() - 0.5) * 0.7)
    const r = size * (0.02 + rnd() * 0.13)
    const hue = 190 + rnd() * 100
    const gg = ctx.createRadialGradient(x, y, 0, x, y, r)
    gg.addColorStop(0, `hsla(${hue},90%,70%,${0.03 + rnd() * 0.06})`)
    gg.addColorStop(1, `hsla(${hue},90%,50%,0)`)
    ctx.fillStyle = gg
    ctx.beginPath()
    ctx.arc(x, y, r, 0, TAU)
    ctx.fill()
  }
  return canvas
}
