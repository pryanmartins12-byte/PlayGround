import * as THREE from '../vendor/three.module.js'

/* ------------------------------------------------------------------ */
/*  Deterministic helpers                                             */
/* ------------------------------------------------------------------ */
export function mulberry32(seed) {
  let a = seed >>> 0
  return function () {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const texCache = new Map()

function canvasTexture(key, w, h, draw, { repeat = true, srgb = true } = {}) {
  if (texCache.has(key)) return texCache.get(key)
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  draw(ctx, w, h)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  texCache.set(key, t)
  return t
}

function noise(ctx, w, h, amount, alpha, size = 1) {
  for (let i = 0; i < amount; i++) {
    const x = Math.random() * w
    const y = Math.random() * h
    const v = Math.random() < 0.5 ? 0 : 255
    ctx.fillStyle = `rgba(${v},${v},${v},${Math.random() * alpha})`
    const s = 1 + Math.random() * size
    ctx.fillRect(x, y, s, s)
  }
}

/* ------------------------------------------------------------------ */
/*  Ground textures                                                   */
/* ------------------------------------------------------------------ */
export function asphaltTexture() {
  return canvasTexture('asphalt', 512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#3c3d41'
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 2600; i++) {
      const g = 45 + Math.random() * 45
      ctx.fillStyle = `rgba(${g},${g},${g + 2},${0.25 + Math.random() * 0.5})`
      ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 3)
    }
    // faint tar seams
    ctx.strokeStyle = 'rgba(20,20,22,0.35)'
    ctx.lineWidth = 2
    for (let i = 0; i < 6; i++) {
      ctx.beginPath()
      let x = Math.random() * w
      let y = Math.random() * h
      ctx.moveTo(x, y)
      for (let k = 0; k < 5; k++) {
        x += (Math.random() - 0.5) * 90
        y += Math.random() * 50
        ctx.lineTo(x, y)
      }
      ctx.stroke()
    }
    noise(ctx, w, h, 1800, 0.12, 2)
  })
}

export function sidewalkTexture() {
  return canvasTexture('sidewalk', 512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#b9b4aa'
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 1800; i++) {
      const g = 150 + Math.random() * 60
      ctx.fillStyle = `rgba(${g},${g - 3},${g - 10},${0.15 + Math.random() * 0.25})`
      ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2)
    }
    ctx.strokeStyle = 'rgba(120,115,105,0.7)'
    ctx.lineWidth = 2
    for (let i = 0; i <= 4; i++) {
      const p = (i * w) / 4
      ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, h); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(w, p); ctx.stroke()
    }
    // stains
    for (let i = 0; i < 10; i++) {
      const g = ctx.createRadialGradient(Math.random() * w, Math.random() * h, 2, Math.random() * w, Math.random() * h, 40)
      g.addColorStop(0, 'rgba(80,75,65,0.10)')
      g.addColorStop(1, 'rgba(80,75,65,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, w, h)
    }
  })
}

export function grassTexture() {
  return canvasTexture('grass', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#5d7f3d'
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 5000; i++) {
      const g = 60 + Math.random() * 70
      ctx.fillStyle = `rgba(${g * 0.65},${g},${g * 0.42},${0.3 + Math.random() * 0.5})`
      ctx.fillRect(Math.random() * w, Math.random() * h, 1, 2 + Math.random() * 2)
    }
    for (let i = 0; i < 14; i++) {
      const g = ctx.createRadialGradient(Math.random() * w, Math.random() * h, 4, Math.random() * w, Math.random() * h, 30 + Math.random() * 30)
      g.addColorStop(0, 'rgba(40,70,25,0.16)')
      g.addColorStop(1, 'rgba(40,70,25,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, w, h)
    }
  })
}

export function sandTexture() {
  return canvasTexture('sand', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#e2ce9d'
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 4200; i++) {
      const v = 170 + Math.random() * 70
      ctx.fillStyle = `rgba(${v},${v - 12},${v - 45},${0.2 + Math.random() * 0.4})`
      ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2)
    }
    ctx.strokeStyle = 'rgba(180,158,112,0.28)'
    ctx.lineWidth = 2
    for (let i = 0; i < 12; i++) {
      ctx.beginPath()
      for (let x = 0; x < w; x += 8) {
        const y = i * 22 + Math.sin(x * 0.05 + i) * 4
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y)
      }
      ctx.stroke()
    }
  })
}

export function lotTexture() {
  return canvasTexture('lot', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#9b988f'
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 1600; i++) {
      const g = 120 + Math.random() * 60
      ctx.fillStyle = `rgba(${g},${g},${g - 5},${0.2 + Math.random() * 0.3})`
      ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 3)
    }
    ctx.strokeStyle = 'rgba(90,88,82,0.5)'
    ctx.lineWidth = 1.5
    for (let i = 0; i <= 4; i++) {
      ctx.beginPath(); ctx.moveTo((i * w) / 4, 0); ctx.lineTo((i * w) / 4, h); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(0, (i * h) / 4); ctx.lineTo(w, (i * h) / 4); ctx.stroke()
    }
  })
}

export function woodTexture() {
  return canvasTexture('wood', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#8a6a45'
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = `rgba(${70 + Math.random() * 50},${50 + Math.random() * 30},${25 + Math.random() * 20},0.35)`
      ctx.fillRect(0, (i * h) / 8, w, h / 8 - 3)
      ctx.fillStyle = 'rgba(30,20,10,0.5)'
      ctx.fillRect(0, (i * h) / 8 + h / 8 - 3, w, 2)
    }
    noise(ctx, w, h, 900, 0.14, 2)
  })
}

/* ------------------------------------------------------------------ */
/*  Facades                                                           */
/* ------------------------------------------------------------------ */
function facade(ctx, w, h, cols, rows, style) {
  ctx.fillStyle = '#f4f2ee'
  ctx.fillRect(0, 0, w, h)
  const cw = w / cols
  const ch = h / rows
  for (let y = 0; y < rows; y++) {
    // floor band
    ctx.fillStyle = 'rgba(205,203,198,0.9)'
    ctx.fillRect(0, y * ch + ch - 4, w, 4)
    for (let x = 0; x < cols; x++) {
      const px = x * cw
      const py = y * ch
      const inset = style === 'glass' ? 2 : 8
      // frame
      ctx.fillStyle = style === 'glass' ? '#cfd6da' : '#dedad2'
      ctx.fillRect(px + inset * 0.5, py + 7, cw - inset, ch - 16)
      // glass
      const l = style === 'glass' ? 150 + Math.random() * 70 : 120 + Math.random() * 60
      const grad = ctx.createLinearGradient(px, py, px + cw, py + ch)
      grad.addColorStop(0, `rgb(${l * 0.82},${l * 0.95},${l * 1.08})`)
      grad.addColorStop(0.55, `rgb(${l * 0.62},${l * 0.74},${l * 0.88})`)
      grad.addColorStop(1, `rgb(${l * 0.9},${l * 0.98},${l * 1.05})`)
      ctx.fillStyle = grad
      ctx.fillRect(px + inset, py + 12, cw - inset * 2, ch - 24)
      // reflection slash
      ctx.globalAlpha = 0.28
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.moveTo(px + inset, py + ch * 0.7)
      ctx.lineTo(px + cw * 0.7, py + 12)
      ctx.lineTo(px + cw * 0.88, py + 12)
      ctx.lineTo(px + inset + cw * 0.2, py + ch * 0.7)
      ctx.closePath()
      ctx.fill()
      ctx.globalAlpha = 1
      if (style === 'glass') {
        ctx.fillStyle = 'rgba(80,95,105,0.55)'
        ctx.fillRect(px, py, 2, ch)
      }
    }
  }
}

export function officeTexture() {
  return canvasTexture('office', 256, 256, (ctx, w, h) => facade(ctx, w, h, 4, 4, 'office'))
}
export function glassTexture() {
  return canvasTexture('glass', 256, 256, (ctx, w, h) => facade(ctx, w, h, 5, 5, 'glass'))
}
export function residentialTexture() {
  return canvasTexture('residential', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#f4f1e8'
    ctx.fillRect(0, 0, w, h)
    // siding lines
    for (let y = 0; y < h; y += 10) {
      ctx.fillStyle = 'rgba(200,195,182,0.55)'
      ctx.fillRect(0, y, w, 2)
    }
    for (let y = 0; y < 3; y++) {
      for (let x = 0; x < 3; x++) {
        const px = 16 + x * 80
        const py = 22 + y * 80
        ctx.fillStyle = '#e8e2d5'
        ctx.fillRect(px - 4, py - 4, 56, 60)
        const g = ctx.createLinearGradient(px, py, px + 48, py + 52)
        g.addColorStop(0, 'rgb(120,150,170)')
        g.addColorStop(0.5, 'rgb(70,92,108)')
        g.addColorStop(1, 'rgb(150,175,190)')
        ctx.fillStyle = g
        ctx.fillRect(px, py, 48, 52)
        ctx.fillStyle = 'rgba(245,242,232,0.95)'
        ctx.fillRect(px + 22, py, 4, 52)
        ctx.fillRect(px, py + 24, 48, 4)
      }
    }
  })
}

export function shopTexture() {
  return canvasTexture('shop', 512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#23262a'
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 4; i++) {
      const x = i * 128
      ctx.fillStyle = i % 2 ? '#1c2a33' : '#26333c'
      ctx.fillRect(x + 6, 12, 116, h - 24)
      ctx.fillStyle = 'rgba(160,205,225,0.25)'
      ctx.fillRect(x + 12, 16, 50, h - 32)
      ctx.fillStyle = 'rgba(255,225,150,0.18)'
      ctx.fillRect(x + 70, 30, 40, 40)
    }
    ctx.fillStyle = '#5a5f66'
    ctx.fillRect(0, 0, w, 8)
  })
}

/* ------------------------------------------------------------------ */
/*  Sky / FX                                                          */
/* ------------------------------------------------------------------ */
export function cloudTexture() {
  return canvasTexture('cloud', 128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2)
    g.addColorStop(0, 'rgba(255,255,255,1)')
    g.addColorStop(0.32, 'rgba(255,255,255,0.92)')
    g.addColorStop(0.62, 'rgba(245,248,252,0.42)')
    g.addColorStop(1, 'rgba(230,240,250,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
    // slightly darker base for volume
    const g2 = ctx.createRadialGradient(w / 2, h * 0.72, 2, w / 2, h * 0.72, w * 0.4)
    g2.addColorStop(0, 'rgba(170,190,210,0.22)')
    g2.addColorStop(1, 'rgba(170,190,210,0)')
    ctx.fillStyle = g2
    ctx.fillRect(0, 0, w, h)
  }, { repeat: false })
}

export function glowTexture() {
  return canvasTexture('glow', 256, 256, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2)
    g.addColorStop(0, 'rgba(255,252,235,1)')
    g.addColorStop(0.12, 'rgba(255,244,205,0.95)')
    g.addColorStop(0.3, 'rgba(255,226,160,0.35)')
    g.addColorStop(0.62, 'rgba(255,214,150,0.08)')
    g.addColorStop(1, 'rgba(255,210,150,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
  }, { repeat: false })
}

export function flareTexture() {
  return canvasTexture('flare', 128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, w, h)
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2)
    g.addColorStop(0, 'rgba(255,255,255,1)')
    g.addColorStop(0.18, 'rgba(200,230,255,0.5)')
    g.addColorStop(0.55, 'rgba(120,180,255,0.08)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.globalCompositeOperation = 'lighter'
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
  }, { repeat: false })
}

export function foamTexture() {
  return canvasTexture('foam', 256, 64, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h)
    for (let i = 0; i < 260; i++) {
      const x = Math.random() * w
      const y = h / 2 + (Math.random() - 0.5) * h * 0.8
      const r = 1 + Math.random() * 5
      const g = ctx.createRadialGradient(x, y, 0, x, y, r)
      g.addColorStop(0, `rgba(255,255,255,${0.25 + Math.random() * 0.6})`)
      g.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = g
      ctx.fillRect(x - r, y - r, r * 2, r * 2)
    }
  }, { repeat: true })
}

/* ------------------------------------------------------------------ */
/*  Signage                                                           */
/* ------------------------------------------------------------------ */
const ADS = [
  { bg: ['#1b2a44', '#3d6a9c'], fg: '#f6d365', title: 'LIBERTY', sub: 'CITY NEVER SLEEPS' },
  { bg: ['#4b0f14', '#a3212b'], fg: '#ffffff', title: 'SPRUNK', sub: 'THE ENERGY DRINK' },
  { bg: ['#0d3b2e', '#1e7a58'], fg: '#f2f7e8', title: 'eCola', sub: 'TASTE THE SUNSHINE' },
  { bg: ['#3a2151', '#7a4fa3'], fg: '#ffe9a8', title: 'VICE', sub: 'BEACH RESORT' },
  { bg: ['#20242a', '#4b5561'], fg: '#e8eef4', title: 'LIBERTY ROCK', sub: 'RADIO 97.8' },
  { bg: ['#5c3b12', '#b07a2c'], fg: '#fff6e0', title: 'BROKER', sub: 'BOROUGH OF DREAMS' },
]

export function adTexture(index) {
  const ad = ADS[index % ADS.length]
  return canvasTexture('ad' + (index % ADS.length), 512, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, h)
    g.addColorStop(0, ad.bg[0])
    g.addColorStop(1, ad.bg[1])
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'
    ctx.lineWidth = 6
    ctx.strokeRect(10, 10, w - 20, h - 20)
    ctx.fillStyle = ad.fg
    ctx.textAlign = 'center'
    ctx.font = 'bold 82px Impact, "Arial Black", sans-serif'
    ctx.fillText(ad.title, w / 2, 128)
    ctx.font = 'bold 30px Arial, sans-serif'
    ctx.globalAlpha = 0.85
    ctx.fillText(ad.sub, w / 2, 185)
    ctx.globalAlpha = 1
    // subtle grime
    noise(ctx, w, h, 400, 0.08, 2)
  }, { repeat: false })
}

export function signTexture(text, bg = '#171a1e', fg = '#ffd66b') {
  return canvasTexture('sign:' + text + bg + fg, 512, 128, (ctx, w, h) => {
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'
    ctx.lineWidth = 4
    ctx.strokeRect(8, 8, w - 16, h - 16)
    ctx.fillStyle = fg
    ctx.textAlign = 'center'
    ctx.font = 'bold 64px Impact, "Arial Black", sans-serif'
    ctx.fillText(text, w / 2, h / 2 + 22)
  }, { repeat: false })
}

export function mapTexture() {
  return canvasTexture('map', 1024, 1024, (ctx, w, h) => {
    ctx.fillStyle = '#22384a'
    ctx.fillRect(0, 0, w, h)
  }, { repeat: false })
}
