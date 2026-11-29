import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js'
import {
  BODIES, BODY_BY_ID, SYSTEM_BODIES, STAR_BODIES,
  EARTH_RADIUS_KM, SUN_RADIUS_KM, fmt, radiusLabel,
} from './data.js'
import {
  bodyTexture, glowTexture, dotTexture, selectionTexture, saturnRingTexture,
} from './textures.js'

const TAU = Math.PI * 2
const SAVE_KEY = 'cosmic-scale-sandbox-v1'
const $ = sel => document.querySelector(sel)

const els = {
  canvas: $('#scene'),
  tabs: $('#tabs'),
  info: $('#info'),
  infoKind: $('#info-kind'),
  infoCat: $('#info-cat'),
  infoScanned: $('#info-scanned'),
  infoName: $('#info-name'),
  infoTagline: $('#info-tagline'),
  infoRadius: $('#info-radius'),
  infoRadiusCmp: $('#info-radius-cmp'),
  infoDist: $('#info-dist'),
  infoDistSub: $('#info-dist-sub'),
  infoPeriod: $('#info-period'),
  infoTemp: $('#info-temp'),
  infoPeriodLabel: $('#info .stat:nth-child(3) label'),
  infoFacts: $('#info-facts'),
  scanBtn: $('#scan-btn'),
  focusBtn: $('#focus-btn'),
  infoClose: $('#info-close'),
  codexBtn: $('#codex-btn'),
  codexCount: $('#codex-count'),
  codex: $('#codex'),
  codexClose: $('#codex-close'),
  codexGroups: $('#codex-groups'),
  codexSub: $('#codex-sub'),
  codexBar: $('#codex-bar'),
  progressFill: $('#progress-fill'),
  soundBtn: $('#sound-btn'),
  helpBtn: $('#help-btn'),
  help: $('#help'),
  helpClose: $('#help-close'),
  timebar: $('#timebar'),
  playBtn: $('#play-btn'),
  speedSlider: $('#speed-slider'),
  speedLabel: $('#speed-label'),
  simTime: $('#sim-time'),
  resetTime: $('#reset-time'),
  lab: $('#lab'),
  labToggle: $('#lab-toggle'),
  expSlider: $('#exp-slider'),
  expOut: $('#exp-out'),
  expNote: $('#exp-note'),
  expBlock: $('#exp-block'),
  orbitsToggle: $('#orbits-toggle'),
  orbitsSwitch: $('#orbits-switch'),
  labelsToggle: $('#labels-toggle'),
  spinToggle: $('#spin-toggle'),
  spinWrap: $('#spin-wrap'),
  lineupBar: $('#lineup-bar'),
  rail: $('#body-rail'),
  tierTabs: $('#tier-tabs'),
  tierNote: $('#tier-note'),
  fitAll: $('#fit-all'),
  duelBtn: $('#duel-btn'),
  duel: $('#duel'),
  duelA: $('#duel-a'),
  duelB: $('#duel-b'),
  duelRound: $('#duel-round'),
  duelScore: $('#duel-score'),
  duelStreak: $('#duel-streak'),
  duelFeedback: $('#duel-feedback'),
  duelClose: $('#duel-close'),
  win: $('#win'),
  winBest: $('#win-best'),
  winTime: $('#win-time'),
  winClose: $('#win-close'),
  winReset: $('#win-reset'),
  toast: $('#toast'),
  flash: $('#scan-flash'),
  hint: $('#hint'),
  boot: $('#boot'),
}

// ---------------------------------------------------------------------------
// Persistent progress
// ---------------------------------------------------------------------------

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY)
    if (!raw) return {}
    const data = JSON.parse(raw)
    return data && typeof data === 'object' ? data : {}
  } catch {
    return {}
  }
}

const saved = loadSave()
const validIds = new Set(BODIES.map(b => b.id))
const state = {
  mode: 'system',
  selectedId: null,
  discovered: new Set((Array.isArray(saved.discovered) ? saved.discovered : []).filter(id => validIds.has(id))),
  sizeExp: 0.5,
  showOrbits: true,
  showLabels: true,
  spin: true,
  playing: true,
  speedSlider: 42,
  simDays: 0,
  lineupTier: 'worlds',
  bestDuel: Number.isFinite(saved.bestDuel) ? saved.bestDuel : 0,
  startedAt: Number.isFinite(saved.startedAt) ? saved.startedAt : Date.now(),
  sound: false,
  winShown: false,
}

function saveProgress() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      discovered: [...state.discovered],
      bestDuel: state.bestDuel,
      startedAt: state.startedAt,
    }))
  } catch {
    // storage can be unavailable in private modes — the session still works
  }
}

// ---------------------------------------------------------------------------
// Renderer / scene / camera
// ---------------------------------------------------------------------------

const canvas = els.canvas
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
  logarithmicDepthBuffer: true,
})
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75))
renderer.setSize(window.innerWidth, window.innerHeight)
renderer.outputColorSpace = THREE.SRGBColorSpace
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.12

const scene = new THREE.Scene()
scene.background = new THREE.Color(0x03050b)

const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.0003, 40000)
camera.position.set(0, 100, 180)

const labelRenderer = new CSS2DRenderer({ element: $('#label-layer') })
labelRenderer.setSize(window.innerWidth, window.innerHeight)

const controls = new OrbitControls(camera, canvas)
controls.enableDamping = true
controls.dampingFactor = 0.07
controls.rotateSpeed = 0.55
controls.zoomSpeed = 0.9
controls.panSpeed = 0.7
controls.minDistance = 0.0015
controls.maxDistance = 420
controls.screenSpacePanning = true
controls.target.set(0, 0, 0)

// ---------------------------------------------------------------------------
// Background: stars, galactic band, faint nebulae
// ---------------------------------------------------------------------------

const bgGroup = new THREE.Group()
scene.add(bgGroup)

function buildBackground() {
  const N = 3400
  const positions = new Float32Array(N * 3)
  const colors = new Float32Array(N * 3)
  const col = new THREE.Color()
  for (let i = 0; i < N; i++) {
    let x, y, z
    if (i < N * 0.58) {
      const u = Math.random() * 2 - 1
      const th = Math.random() * TAU
      const s = Math.sqrt(1 - u * u)
      x = s * Math.cos(th)
      y = u
      z = s * Math.sin(th)
    } else {
      const th = Math.random() * TAU
      const band = (Math.random() + Math.random() + Math.random() - 1.5) * 0.16
      x = Math.cos(th)
      y = band
      z = Math.sin(th)
      const len = Math.hypot(x, y, z)
      x /= len; y /= len; z /= len
    }
    const R = 650 + Math.random() * 520
    positions[i * 3] = x * R
    positions[i * 3 + 1] = y * R
    positions[i * 3 + 2] = z * R

    const roll = Math.random()
    if (roll > 0.86) col.setHex(0xffd9a0)
    else if (roll > 0.6) col.setHex(0xbfd8ff)
    else col.setHex(0xffffff)
    const b = 0.35 + Math.random() * 0.65
    colors[i * 3] = col.r * b
    colors[i * 3 + 1] = col.g * b
    colors[i * 3 + 2] = col.b * b
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  const mat = new THREE.PointsMaterial({
    size: 1.9,
    map: dotTexture(),
    transparent: true,
    opacity: 0.85,
    vertexColors: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: false,
    toneMapped: false,
  })
  const points = new THREE.Points(geo, mat)
  points.frustumCulled = false
  bgGroup.add(points)

  // A handful of brighter foreground stars.
  const M = 140
  const p2 = new Float32Array(M * 3)
  const c2 = new Float32Array(M * 3)
  for (let i = 0; i < M; i++) {
    const u = Math.random() * 2 - 1
    const th = Math.random() * TAU
    const s = Math.sqrt(1 - u * u)
    const R = 700 + Math.random() * 400
    p2[i * 3] = s * Math.cos(th) * R
    p2[i * 3 + 1] = u * R
    p2[i * 3 + 2] = s * Math.sin(th) * R
    const roll = Math.random()
    col.setHex(roll > 0.7 ? 0xffe0b0 : roll > 0.35 ? 0xcfe4ff : 0xffffff)
    c2[i * 3] = col.r
    c2[i * 3 + 1] = col.g
    c2[i * 3 + 2] = col.b
  }
  const geo2 = new THREE.BufferGeometry()
  geo2.setAttribute('position', new THREE.BufferAttribute(p2, 3))
  geo2.setAttribute('color', new THREE.BufferAttribute(c2, 3))
  const mat2 = new THREE.PointsMaterial({
    size: 3.4,
    map: dotTexture(),
    transparent: true,
    opacity: 0.95,
    vertexColors: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: false,
    toneMapped: false,
  })
  const points2 = new THREE.Points(geo2, mat2)
  points2.frustumCulled = false
  bgGroup.add(points2)

  // Very faint nebula wash.
  const nebula = [
    [-560, 180, -720, 0x27407a, 520, 0.05],
    [420, -240, -780, 0x532a6a, 620, 0.04],
    [180, 340, -840, 0x1d5a66, 460, 0.035],
  ]
  for (const [x, y, z, color, size, opacity] of nebula) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture(),
      color,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }))
    sprite.position.set(x, y, z)
    sprite.scale.set(size, size, 1)
    bgGroup.add(sprite)
  }
}

// ---------------------------------------------------------------------------
// Shared geometry, materials and body visuals
// ---------------------------------------------------------------------------

const sphereGeo = new THREE.SphereGeometry(1, 48, 24)
sphereGeo.userData.shared = true

const textureCache = new Map()
function getTexture(b) {
  if (!textureCache.has(b.id)) textureCache.set(b.id, bodyTexture(b))
  return textureCache.get(b.id)
}

const materialCache = new Map()
function bodyMaterial(b) {
  if (!materialCache.has(b.id)) {
    const map = getTexture(b)
    const mat = b.kind === 'star'
      ? new THREE.MeshBasicMaterial({ map, toneMapped: false })
      : new THREE.MeshStandardMaterial({ map, roughness: 0.94, metalness: 0.02 })
    mat.userData.cached = true
    materialCache.set(b.id, mat)
  }
  return materialCache.get(b.id)
}

const glowMaterialCache = new Map()
function glowFactor(b) {
  if (b.id === 'sun') return 3.1
  if (b.kind === 'star') return 4.6
  if (b.kind === 'planet') return 3.0
  return 2.1
}
function glowOpacity(b) {
  if (b.id === 'sun') return 0.62
  if (b.kind === 'star') return 0.6
  if (b.kind === 'planet') return 0.22
  if (b.kind === 'moon') return 0.08
  return 0.12
}
function glowMaterial(b) {
  if (!glowMaterialCache.has(b.id)) {
    const mat = new THREE.SpriteMaterial({
      map: glowTexture(),
      color: b.color,
      transparent: true,
      opacity: glowOpacity(b),
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })
    mat.userData.cached = true
    glowMaterialCache.set(b.id, mat)
  }
  return glowMaterialCache.get(b.id)
}

function visRadius(b) {
  return 0.42 * Math.pow(b.radiusKm / EARTH_RADIUS_KM, state.sizeExp)
}

function starVisualRadius(b) {
  return 0.22 * Math.pow(b.radiusKm / SUN_RADIUS_KM, 0.4)
}

let modeGroup = null
let records = []
let pickables = []
let orbitLines = []
let labelRecords = []

function createVisual(b, radius, labelY) {
  const group = new THREE.Group()
  const mesh = new THREE.Mesh(sphereGeo, bodyMaterial(b))
  mesh.scale.setScalar(radius)
  mesh.userData.bodyId = b.id
  group.add(mesh)

  const glow = new THREE.Sprite(glowMaterial(b))
  const gs = Math.max(radius * glowFactor(b), 0.0008)
  glow.scale.set(gs, gs, 1)
  group.add(glow)

  const el = document.createElement('div')
  el.className = 'body-label'
  el.style.setProperty('--label-color', b.accent)
  el.textContent = b.name
  el.addEventListener('click', ev => {
    ev.stopPropagation()
    onLabelClick(b.id)
  })
  const label = new CSS2DObject(el)
  label.position.set(0, labelY, 0)
  label.center.set(0.5, 1)
  group.add(label)
  labelRecords.push({ b, el, obj: label })

  return { group, mesh, radius, glow, label, el }
}

function orbitLine(radius, color = 0x5f8fd6, opacity = 0.17) {
  const pts = []
  for (let i = 0; i <= 160; i++) {
    const a = (i / 160) * TAU
    pts.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius))
  }
  const geo = new THREE.BufferGeometry().setFromPoints(pts)
  const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false })
  return new THREE.Line(geo, mat)
}

function makeRingGeometry(inner, outer) {
  const geo = new THREE.RingGeometry(inner, outer, 128, 1)
  const pos = geo.attributes.position
  const uv = geo.attributes.uv
  const v = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    const r = v.length()
    uv.setXY(i, (r - inner) / (outer - inner), 0.5)
  }
  return geo
}

function findRecord(id) {
  return records.find(r => r.b.id === id) || null
}

function clearMode() {
  if (!modeGroup) return
  modeGroup.traverse(o => {
    if (o.isCSS2DObject) o.element.remove()
    if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose()
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material]
      for (const m of mats) if (!m.userData.cached) m.dispose()
    }
  })
  scene.remove(modeGroup)
  modeGroup = null
  records = []
  pickables = []
  orbitLines = []
  labelRecords = []
}

// ---------------------------------------------------------------------------
// Solar System
// ---------------------------------------------------------------------------

function seeded(seed) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function buildSystem() {
  modeGroup = new THREE.Group()
  scene.add(modeGroup)

  modeGroup.add(new THREE.AmbientLight(0x8aa0c8, 0.24))
  const sunLight = new THREE.PointLight(0xfff0d2, 3.6, 0, 0)
  modeGroup.add(sunLight)

  const sunBody = BODY_BY_ID.sun
  const sunR = visRadius(sunBody)
  const sunV = createVisual(sunBody, sunR, sunR * 1.5 + 0.45)
  modeGroup.add(sunV.group)
  records.push({
    b: sunBody, ...sunV, orbitR: 0, angle0: 0,
    angularSpeed: 0, orbitLine: null, parent: null, baseKm: sunBody.radiusKm,
  })
  pickables.push(sunV.mesh)

  const planets = SYSTEM_BODIES.filter(b => b.id !== 'sun' && !b.parent)
  planets.forEach((b, i) => {
    const r = visRadius(b)
    const orbitR = 8 + 10.5 * Math.sqrt(b.distanceAU)
    const angle0 = (i * 2.399 + 0.55) % TAU
    const line = orbitLine(orbitR)
    modeGroup.add(line)
    orbitLines.push(line)

    const v = createVisual(b, r, r * 1.55 + 0.14)
    modeGroup.add(v.group)
    records.push({
      b, ...v, orbitR, angle0,
      angularSpeed: TAU / b.periodDays, orbitLine: line, parent: null, baseKm: b.radiusKm,
    })
    pickables.push(v.mesh)

    if (b.id === 'saturn') {
      const ringGeo = makeRingGeometry(1.22, 2.12)
      const ringMat = new THREE.MeshBasicMaterial({
        map: saturnRingTexture(),
        color: 0xf2e2c4,
        transparent: true,
        opacity: 0.8,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
      const ring = new THREE.Mesh(ringGeo, ringMat)
      ring.scale.setScalar(r)
      ring.rotation.x = -Math.PI / 2 + 0.42
      ring.rotation.z = 0.08
      v.group.add(ring)
    }
  })

  // Moon, orbiting Earth.
  const earthRec = records.find(r => r.b.id === 'earth')
  const moonBody = BODY_BY_ID.moon
  const moonR = visRadius(moonBody)
  const moonOrbitR = 1.15
  const moonLine = orbitLine(moonOrbitR, 0x8494b2, 0.25)
  earthRec.group.add(moonLine)
  orbitLines.push(moonLine)
  const moonV = createVisual(moonBody, moonR, moonR * 1.7 + 0.06)
  moonV.group.position.set(moonOrbitR, 0, 0)
  earthRec.group.add(moonV.group)
  records.push({
    b: moonBody, ...moonV, orbitR: moonOrbitR, angle0: 1.15,
    angularSpeed: TAU / moonBody.periodDays, orbitLine: moonLine, parent: earthRec, baseKm: moonBody.radiusKm,
  })
  pickables.push(moonV.mesh)

  // Asteroid belt.
  const rand = seeded(1977)
  const beltCount = 1300
  const bp = new Float32Array(beltCount * 3)
  for (let i = 0; i < beltCount; i++) {
    const a = rand() * TAU
    const rr = 23.2 + rand() * 4.6
    bp[i * 3] = Math.cos(a) * rr
    bp[i * 3 + 1] = (rand() - 0.5) * 0.45
    bp[i * 3 + 2] = Math.sin(a) * rr
  }
  const beltGeo = new THREE.BufferGeometry()
  beltGeo.setAttribute('position', new THREE.BufferAttribute(bp, 3))
  const belt = new THREE.Points(beltGeo, new THREE.PointsMaterial({
    color: 0x9aa3b4, size: 0.055, transparent: true, opacity: 0.6,
    depthWrite: false, map: dotTexture(), blending: THREE.AdditiveBlending, sizeAttenuation: true,
  }))
  modeGroup.add(belt)

  // Kuiper belt.
  const kp = new Float32Array(1900 * 3)
  for (let i = 0; i < 1900; i++) {
    const a = rand() * TAU
    const rr = 64 + rand() * 14
    kp[i * 3] = Math.cos(a) * rr
    kp[i * 3 + 1] = (rand() - 0.5) * 1.6
    kp[i * 3 + 2] = Math.sin(a) * rr
  }
  const kuiperGeo = new THREE.BufferGeometry()
  kuiperGeo.setAttribute('position', new THREE.BufferAttribute(kp, 3))
  const kuiper = new THREE.Points(kuiperGeo, new THREE.PointsMaterial({
    color: 0x5d7097, size: 0.07, transparent: true, opacity: 0.42,
    depthWrite: false, map: dotTexture(), blending: THREE.AdditiveBlending, sizeAttenuation: true,
  }))
  modeGroup.add(kuiper)
}

function rescaleSystem() {
  if (state.mode !== 'system') return
  for (const rec of records) {
    if (rec.b.id === 'sun' || rec.parent) continue
    const r = visRadius(rec.b)
    rec.radius = r
    rec.mesh.scale.setScalar(r)
    rec.glow.scale.setScalar(Math.max(r * glowFactor(rec.b), 0.0008))
    rec.label.position.y = r * 1.55 + 0.14
  }
  // Sun separately (larger label offset)
  const sunRec = records.find(r => r.b.id === 'sun')
  if (sunRec) {
    const r = visRadius(sunRec.b)
    sunRec.radius = r
    sunRec.mesh.scale.setScalar(r)
    sunRec.glow.scale.setScalar(Math.max(r * glowFactor(sunRec.b), 0.0008))
    sunRec.label.position.y = r * 1.5 + 0.45
  }
  const moonRec = records.find(r => r.b.id === 'moon')
  if (moonRec) {
    const r = visRadius(moonRec.b)
    moonRec.radius = r
    moonRec.mesh.scale.setScalar(r)
    moonRec.glow.scale.setScalar(Math.max(r * glowFactor(moonRec.b), 0.0008))
    moonRec.label.position.y = r * 1.7 + 0.06
  }
}

// ---------------------------------------------------------------------------
// Stellar neighborhood
// ---------------------------------------------------------------------------

function starPosition(b) {
  const ra = THREE.MathUtils.degToRad(b.ra)
  const dec = THREE.MathUtils.degToRad(b.dec)
  const R = starMapRadius(b.distanceLy)
  const angle = ra + Math.PI / 2
  return new THREE.Vector3(
    Math.cos(angle) * R,
    Math.sin(dec) * 4.2,
    Math.sin(angle) * R,
  )
}

function starMapRadius(ly) {
  return 8 + 40 * (Math.log10(1 + ly) / Math.log10(19001))
}

function starLayout() {
  const items = STAR_BODIES.map(b => ({
    b,
    pos: starPosition(b),
    radius: starVisualRadius(b),
  }))
  const sunItem = {
    b: BODY_BY_ID.sun,
    pos: new THREE.Vector3(0, 0, 0),
    radius: starVisualRadius(BODY_BY_ID.sun),
  }
  const byId = Object.fromEntries(items.map(it => [it.b.id, it]))
  // Binary companions get a nudge so both components are legible.
  byId.alphaCenB.pos.add(new THREE.Vector3(1.1, 0.35, 0.55))
  byId.siriusB.pos.add(new THREE.Vector3(0.55, 0.12, 0.42))

  const all = [sunItem, ...items]
  // Relax overlapping spheres while keeping the real sky directions.
  for (let iter = 0; iter < 240; iter++) {
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        const a = all[i]
        const c = all[j]
        const d = a.pos.distanceTo(c.pos)
        const min = (a.radius + c.radius) * 1.35 + 1.0
        if (d >= min) continue
        const dir = d > 1e-5
          ? a.pos.clone().sub(c.pos).normalize()
          : new THREE.Vector3(1, 0, 0)
        const correction = (min - d) * 0.55
        if (a === sunItem) {
          c.pos.addScaledVector(dir, -correction)
        } else if (c === sunItem) {
          a.pos.addScaledVector(dir, correction)
        } else {
          a.pos.addScaledVector(dir, correction * 0.5)
          c.pos.addScaledVector(dir, -correction * 0.5)
        }
      }
    }
  }
  return all
}

function buildStars() {
  modeGroup = new THREE.Group()
  scene.add(modeGroup)
  modeGroup.add(new THREE.AmbientLight(0xffffff, 0.7))

  // Log-distance rings make the compression legible.
  for (const ly of [4, 40, 400, 4000, 20000]) {
    const R = starMapRadius(ly)
    const pts = []
    for (let i = 0; i <= 200; i++) {
      const a = (i / 200) * TAU
      pts.push(new THREE.Vector3(Math.cos(a) * R, 0, Math.sin(a) * R))
    }
    const ringGeo = new THREE.BufferGeometry().setFromPoints(pts)
    const ringMat = new THREE.LineBasicMaterial({
      color: 0x4f74a8,
      transparent: true,
      opacity: ly === 4 ? 0.28 : 0.16,
      depthWrite: false,
    })
    modeGroup.add(new THREE.Line(ringGeo, ringMat))

    const el = document.createElement('div')
    el.className = 'distance-label'
    el.textContent = `${fmt.format(ly)} ly`
    const label = new CSS2DObject(el)
    const a = -0.72
    label.position.set(Math.cos(a) * R, 0.2, Math.sin(a) * R)
    modeGroup.add(label)
  }

  const layout = starLayout()
  for (const item of layout) {
    const labelY = Math.max(item.radius * 1.4, 0.34) + 0.1
    const v = createVisual(item.b, item.radius, labelY)
    v.group.position.copy(item.pos)
    modeGroup.add(v.group)
    records.push({ b: item.b, ...v, orbitR: 0, angle0: 0, angularSpeed: 0, orbitLine: null, parent: null })
    pickables.push(v.mesh)
  }
}

// ---------------------------------------------------------------------------
// True-scale lineup
// ---------------------------------------------------------------------------

const LINEUP_TIERS = {
  worlds: {
    label: 'Worlds',
    ids: ['pluto', 'moon', 'mercury', 'vulcan', 'mars', 'siriusB', 'venus', 'earth', 'uranus', 'neptune', 'saturn', 'jupiter'],
    ref: 'jupiter',
    refRadius: 1.2,
    note: 'Jupiter = 1.20 units · true relative radii',
  },
  stars: {
    label: 'Nearby stars',
    ids: ['sun', 'proxima', 'alphaCenB', 'alphaCenA', 'siriusB', 'siriusA', 'pollux', 'arcturus', 'aldebaran', 'rigel'],
    ref: 'sun',
    refRadius: 1.0,
    note: 'Sun = 1.00 unit · true relative radii',
  },
  giants: {
    label: 'Supergiants',
    ids: ['sun', 'deneb', 'pistol', 'betelgeuse', 'vyCMa', 'uyScuti', 'stephenson'],
    ref: 'stephenson',
    refRadius: 12,
    note: 'Stephenson 2-18 = 12 units · the Sun is 0.006 units',
  },
}

let lineupBounds = { minX: -1, maxX: 1, center: 0 }

function lineupBodies() {
  const cfg = LINEUP_TIERS[state.lineupTier]
  return cfg.ids
    .map(id => BODY_BY_ID[id])
    .filter(Boolean)
    .sort((a, b) => a.radiusKm - b.radiusKm)
}

function buildLineup() {
  modeGroup = new THREE.Group()
  scene.add(modeGroup)

  modeGroup.add(new THREE.AmbientLight(0xffffff, 0.72))
  const key = new THREE.DirectionalLight(0xfff2dc, 2.1)
  key.position.set(4, 7, 9)
  modeGroup.add(key)
  const fill = new THREE.DirectionalLight(0x86a8ff, 0.75)
  fill.position.set(-7, -3, -5)
  modeGroup.add(fill)

  const cfg = LINEUP_TIERS[state.lineupTier]
  const refKm = BODY_BY_ID[cfg.ref].radiusKm
  const bodies = lineupBodies()
  let cursor = 0
  let prevR = 0
  let minX = Infinity
  let maxX = -Infinity
  let sunX = null

  bodies.forEach((b, i) => {
    const r = (b.radiusKm / refKm) * cfg.refRadius
    if (i > 0) cursor += Math.max(0.05, (prevR + r) * 0.16)
    cursor += r
    const x = cursor
    cursor += r
    prevR = r
    minX = Math.min(minX, x - r)
    maxX = Math.max(maxX, x + r)
    if (b.id === 'sun') sunX = x

    const labelY = r + Math.max(0.055, r * 0.09)
    const v = createVisual(b, r, labelY)
    v.group.position.set(x, 0, 0)
    modeGroup.add(v.group)
    records.push({ b, ...v, orbitR: 0, angle0: 0, angularSpeed: 0, orbitLine: null, parent: null })
    pickables.push(v.mesh)
  })

  lineupBounds = { minX, maxX, center: (minX + maxX) / 2 }

  const axisGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(minX - 1.5, -2.95, 0),
    new THREE.Vector3(maxX + 1.5, -2.95, 0),
  ])
  const axis = new THREE.Line(axisGeo, new THREE.LineBasicMaterial({
    color: 0x4d6f9e, transparent: true, opacity: 0.35,
  }))
  modeGroup.add(axis)

  // In the supergiant tier the Sun is genuinely sub-pixel. Label it explicitly.
  if (state.lineupTier === 'giants' && sunX !== null) {
    const markerLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(sunX, 0, 0),
        new THREE.Vector3(sunX, -1.4, 0),
      ]),
      new THREE.LineBasicMaterial({ color: 0xffc46b, transparent: true, opacity: 0.5 }),
    )
    modeGroup.add(markerLine)
    const el = document.createElement('div')
    el.className = 'scale-marker'
    el.textContent = 'Sun · too small to see'
    const label = new CSS2DObject(el)
    label.position.set(sunX, -1.45, 0)
    modeGroup.add(label)
  }
}

// ---------------------------------------------------------------------------
// Mode switching + camera flights
// ---------------------------------------------------------------------------

let flight = null
const tmpVec = new THREE.Vector3()

function flyTo(position, target, duration = 820) {
  flight = {
    fromP: camera.position.clone(),
    toP: position.clone(),
    fromT: controls.target.clone(),
    toT: target.clone(),
    start: performance.now(),
    duration,
  }
  controls.enabled = false
}

function updateFlight(now) {
  if (!flight) return
  const t = Math.min(1, (now - flight.start) / flight.duration)
  const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
  camera.position.lerpVectors(flight.fromP, flight.toP, e)
  controls.target.lerpVectors(flight.fromT, flight.toT, e)
  camera.lookAt(controls.target)
  if (t >= 1) {
    flight = null
    controls.enabled = true
    controls.update()
  }
}

function systemPreset() {
  const dist = camera.aspect < 0.85 ? 96 : 80
  return {
    pos: new THREE.Vector3(0, dist * 0.5, dist * 0.86),
    target: new THREE.Vector3(0, 0, 0),
  }
}

function starsPreset() {
  let maxR = 1
  for (const rec of records) {
    maxR = Math.max(maxR, Math.hypot(rec.group.position.x, rec.group.position.z) + rec.radius)
  }
  const fit = Math.max(1, Math.min(1.65, 0.82 / Math.max(camera.aspect, 0.45)))
  const dist = (maxR * 2.15 + 14) * fit
  const dir = new THREE.Vector3(0.06, 0.58, 1).normalize()
  return { pos: dir.multiplyScalar(dist), target: new THREE.Vector3(0, 0, 0) }
}

function lineupPreset() {
  return fitAllPreset()
}

function fitAllPreset() {
  const width = Math.max(1, lineupBounds.maxX - lineupBounds.minX)
  const maxR = 2.4
  const vfov = THREE.MathUtils.degToRad(camera.fov)
  const hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect)
  const dist = Math.max(
    (width / 2) / Math.tan(hfov / 2),
    maxR / Math.tan(vfov / 2),
  ) * 1.18
  return {
    pos: new THREE.Vector3(lineupBounds.center, dist * 0.16, dist),
    target: new THREE.Vector3(lineupBounds.center, -0.3, 0),
  }
}

function modePreset(mode) {
  if (mode === 'stars') return starsPreset()
  if (mode === 'lineup') return lineupPreset()
  return systemPreset()
}

function switchMode(mode, { fly = true, clear = true } = {}) {
  if (mode === state.mode && modeGroup) {
    if (clear) deselect()
    return
  }
  if (clear) deselect()
  state.mode = mode
  clearMode()
  if (mode === 'system') buildSystem()
  else if (mode === 'stars') buildStars()
  else buildLineup()

  controls.maxDistance = mode === 'lineup' ? 130 : 420
  updateModeUI()
  refreshLabelStyles()
  buildRail()
  renderCodex()

  const preset = modePreset(mode)
  if (fly) flyTo(preset.pos, preset.target, 880)
  else {
    camera.position.copy(preset.pos)
    controls.target.copy(preset.target)
    camera.lookAt(controls.target)
    controls.update()
  }
  if (clear) deselect()
}

function updateModeUI() {
  const mode = state.mode
  document.body.dataset.mode = mode
  for (const btn of els.tabs.querySelectorAll('button')) {
    btn.classList.toggle('active', btn.dataset.mode === mode)
  }
  els.timebar.style.display = mode === 'system' ? '' : 'none'
  els.lab.style.display = mode === 'lineup' ? 'none' : ''
  els.lineupBar.classList.toggle('hidden', mode !== 'lineup')
  els.expBlock.style.display = mode === 'system' ? '' : 'none'
  els.orbitsSwitch.style.display = mode === 'system' ? '' : 'none'
  els.spinWrap.style.display = mode === 'system' ? '' : 'none'
  els.expNote.textContent = mode === 'system'
    ? 'Small worlds are enlarged so you can see them. The Lineup uses true sizes.'
    : 'Star sizes are compressed for legibility. Directions are real; the Lineup shows exact radii.'
  for (const btn of els.tierTabs.querySelectorAll('button')) {
    btn.classList.toggle('active', btn.dataset.tier === state.lineupTier)
  }
  els.tierNote.textContent = LINEUP_TIERS[state.lineupTier].note
  updateProgressUI()
}

function setLineupTier(tier) {
  if (!LINEUP_TIERS[tier]) return
  state.lineupTier = tier
  if (state.mode !== 'lineup') {
    switchMode('lineup', { clear: true })
    return
  }
  clearMode()
  buildLineup()
  buildRail()
  refreshLabelStyles()
  renderCodex()
  if (state.selectedId && !findRecord(state.selectedId)) deselect()
  const preset = fitAllPreset()
  flyTo(preset.pos, preset.target, 700)
  updateModeUI()
  blip(500, 0.06, 'sine', 0.05)
}

// ---------------------------------------------------------------------------
// Selection, info panel, scanning
// ---------------------------------------------------------------------------

const marker = new THREE.Sprite(new THREE.SpriteMaterial({
  map: selectionTexture(),
  color: 0xffc46b,
  transparent: true,
  opacity: 0.9,
  depthTest: false,
  depthWrite: false,
  toneMapped: false,
}))
marker.renderOrder = 30
marker.visible = false
scene.add(marker)

const KIND_LABEL = {
  planet: 'PLANET',
  dwarf: 'DWARF PLANET',
  moon: 'MOON',
  star: 'STAR',
  hypothetical: 'HYPOTHETICAL',
}
const KIND_SHORT = {
  planet: 'Planet',
  dwarf: 'Dwarf planet',
  moon: 'Moon',
  star: 'Star',
  hypothetical: 'Hypothetical',
}

function periodLabel(days) {
  if (!days || days <= 0) return '—'
  if (days >= 365.25 * 2) return `${(days / 365.25).toFixed(1)} years`
  if (days >= 2) return `${days < 100 ? days.toFixed(1) : Math.round(days)} days`
  return `${(days * 24).toFixed(1)} hours`
}

function selectBody(id, { open = true } = {}) {
  const b = BODY_BY_ID[id]
  if (!b) return
  state.selectedId = id
  marker.visible = true
  updateInfo()
  if (open) {
    els.info.classList.remove('hidden')
    document.body.classList.add('info-open')
  }
  refreshLabelStyles()
  refreshRail()
  renderCodex()
  blip(660, 0.07, 'sine', 0.06)
}

function deselect() {
  state.selectedId = null
  marker.visible = false
  els.info.classList.add('hidden')
  document.body.classList.remove('info-open')
  refreshLabelStyles()
  refreshRail()
  renderCodex()
}

function updateInfo() {
  const b = BODY_BY_ID[state.selectedId]
  if (!b) return
  const scanned = state.discovered.has(b.id)

  els.infoKind.textContent = KIND_LABEL[b.kind] || 'BODY'
  els.infoCat.textContent = b.category === 'system' ? 'Solar System' : 'Stellar neighborhood'
  els.infoName.textContent = b.name
  els.infoTagline.textContent = b.tagline
  els.infoScanned.classList.toggle('hidden', !scanned)

  els.infoRadius.textContent = radiusLabel(b.radiusKm)
  const earths = b.radiusKm / EARTH_RADIUS_KM
  const suns = b.radiusKm / SUN_RADIUS_KM
  let cmp = `${earths >= 1 ? earths.toFixed(2) : earths.toFixed(3)} Earths`
  if (suns >= 0.02) cmp += ` · ${suns.toFixed(2)} Suns`
  els.infoRadiusCmp.textContent = cmp

  if (b.id === 'sun') {
    els.infoDist.textContent = '0 AU'
    els.infoDistSub.textContent = 'center of the Solar System'
  } else if (b.id === 'moon') {
    els.infoDist.textContent = `${fmt.format(384400)} km`
    els.infoDistSub.textContent = 'from Earth'
  } else if (b.category === 'system') {
    els.infoDist.textContent = `${b.distanceAU.toFixed(b.distanceAU < 1 ? 3 : 2)} AU`
    els.infoDistSub.textContent = `${(b.distanceAU * 149.6).toFixed(b.distanceAU < 1 ? 1 : 0)} million km from the Sun`
  } else {
    els.infoDist.textContent = `${fmt.format(b.distanceLy)} ly`
    els.infoDistSub.textContent = `${fmt.format(b.distanceLy)} years of light travel`
  }

  if (b.category === 'stars') {
    els.infoPeriodLabel.textContent = 'Spectral class'
    els.infoPeriod.textContent = b.spectral || '—'
    els.infoTemp.textContent = b.temp || ''
  } else {
    els.infoPeriodLabel.textContent = 'Orbit period'
    els.infoPeriod.textContent = periodLabel(b.periodDays)
    els.infoTemp.textContent = b.temp || ''
  }

  if (scanned) {
    els.infoFacts.innerHTML = b.facts.map(f => `<li>${f}</li>`).join('')
  } else {
    els.infoFacts.innerHTML = '<li class="locked-fact">Detailed survey locked — scan this body to unlock its file.</li>'
  }

  if (scanned) {
    els.scanBtn.disabled = true
    els.scanBtn.textContent = 'Scanned ✓'
  } else {
    els.scanBtn.disabled = false
    els.scanBtn.innerHTML = 'Scan body <span class="key-hint">S</span>'
  }
}

function refreshLabelStyles() {
  for (const lr of labelRecords) {
    lr.el.classList.toggle('selected', lr.b.id === state.selectedId)
    lr.el.classList.toggle('scanned', state.discovered.has(lr.b.id))
  }
}

function scanBody() {
  const id = state.selectedId
  if (!id) return
  const b = BODY_BY_ID[id]
  if (state.discovered.has(id)) return
  state.discovered.add(id)
  if (state.discovered.size === 1) state.startedAt = Date.now()
  saveProgress()
  updateInfo()
  updateProgressUI()
  refreshLabelStyles()
  refreshRail()
  renderCodex()

  const rec = findRecord(id)
  if (rec) {
    rec.group.getWorldPosition(tmpVec)
    const p = tmpVec.clone().project(camera)
    const x = (p.x * 0.5 + 0.5) * 100
    const y = (-p.y * 0.5 + 0.5) * 100
    els.flash.style.setProperty('--fx', `${x}%`)
    els.flash.style.setProperty('--fy', `${y}%`)
    els.flash.classList.remove('on')
    void els.flash.offsetWidth
    els.flash.classList.add('on')
  }
  blip(520, 0.12, 'sine', 0.09)
  setTimeout(() => blip(780, 0.18, 'sine', 0.07), 90)
  toast(`<b>${b.name}</b> scanned · ${state.discovered.size} of ${BODIES.length}`)

  if (state.discovered.size === BODIES.length && !state.winShown) {
    setTimeout(showWin, 900)
  }
}

function onLabelClick(id) {
  selectBody(id)
  const rec = findRecord(id)
  if (rec && projectedPx(rec) < 7) flyToBody(id)
}

function focusBody(b) {
  if (state.mode === 'lineup') {
    if (!findRecord(b.id)) {
      const match = Object.entries(LINEUP_TIERS).find(([, cfg]) => cfg.ids.includes(b.id))
      if (match) {
        state.lineupTier = match[0]
        clearMode()
        buildLineup()
        buildRail()
        updateModeUI()
      }
    }
    selectBody(b.id)
    flyToBody(b.id)
    return
  }
  const targetMode = b.category === 'stars' ? 'stars' : 'system'
  if (state.mode !== targetMode) {
    switchMode(targetMode, { clear: false, fly: false })
  }
  selectBody(b.id)
  flyToBody(b.id)
}

function flyToBody(id) {
  const rec = findRecord(id)
  if (!rec) return
  const wp = rec.group.getWorldPosition(new THREE.Vector3())
  const radius = rec.radius
  const dist = state.mode === 'lineup'
    ? Math.max(radius * 4.2, 0.0016)
    : Math.max(radius * 5.2, 0.55)
  const dir = new THREE.Vector3(0.1, 0.28, 1).normalize()
  flyTo(wp.clone().addScaledVector(dir, dist), wp, 800)
}

// ---------------------------------------------------------------------------
// HUD updates
// ---------------------------------------------------------------------------

let toastTimer = null
function toast(html) {
  els.toast.innerHTML = html
  els.toast.classList.add('on')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => els.toast.classList.remove('on'), 2800)
}

function updateProgressUI() {
  const n = state.discovered.size
  const total = BODIES.length
  els.codexCount.textContent = `${n}/${total}`
  els.progressFill.style.width = `${(n / total) * 100}%`
  els.codexSub.textContent = `${n} of ${total} scanned`
  els.codexBar.style.width = `${(n / total) * 100}%`
  els.winBest.textContent = String(state.bestDuel)
}

function renderCodex() {
  const groups = [
    { label: 'Solar System', list: SYSTEM_BODIES },
    { label: 'Stellar Neighborhood', list: STAR_BODIES },
  ]
  let html = ''
  for (const g of groups) {
    const done = g.list.filter(b => state.discovered.has(b.id)).length
    html += `<div class="codex-group"><h4>${g.label} · ${done}/${g.list.length}</h4>`
    for (const b of g.list) {
      const scanned = state.discovered.has(b.id)
      const active = b.id === state.selectedId
      const hex = `#${b.color.toString(16).padStart(6, '0')}`
      const light = lightenHex(b.color, 0.42)
      html += `
        <button class="codex-item ${scanned ? 'done' : 'locked'} ${active ? 'active' : ''}" data-id="${b.id}">
          <span class="codex-swatch" style="--sw:${hex};--sw-light:${light};--sw-glow:${hex}66"></span>
          <span class="codex-meta">
            <b>${b.name}</b>
            <small>${KIND_SHORT[b.kind]} · ${radiusLabel(b.radiusKm)}</small>
          </span>
          <span class="codex-state">${scanned ? '✓' : '—'}</span>
        </button>`
    }
    html += '</div>'
  }
  els.codexGroups.innerHTML = html
}

function lightenHex(n, amount) {
  const r = (n >> 16) & 255
  const g = (n >> 8) & 255
  const b = n & 255
  const mix = v => Math.round(v + (255 - v) * amount)
  return `#${((mix(r) << 16) | (mix(g) << 8) | mix(b)).toString(16).padStart(6, '0')}`
}

function refreshRail() {
  for (const btn of els.rail.querySelectorAll('button')) {
    btn.classList.toggle('active', btn.dataset.id === state.selectedId)
    btn.classList.toggle('scanned', state.discovered.has(btn.dataset.id))
  }
}

function buildRail() {
  const list = state.mode === 'lineup' ? lineupBodies() : [...BODIES].sort((a, b) => a.radiusKm - b.radiusKm)
  els.rail.innerHTML = list.map(b =>
    `<button data-id="${b.id}" title="${KIND_SHORT[b.kind]} · ${radiusLabel(b.radiusKm)}"><span class="rail-dot"></span>${b.name}</button>`,
  ).join('')
  refreshRail()
}

function showWin() {
  state.winShown = true
  const mins = Math.max(1, Math.round((Date.now() - state.startedAt) / 60000))
  els.winBest.textContent = String(state.bestDuel)
  els.winTime.textContent = mins >= 60 ? `${(mins / 60).toFixed(1)}h` : `${mins}m`
  els.win.classList.remove('hidden')
  blip(523, 0.3, 'sine', 0.08)
  setTimeout(() => blip(659, 0.3, 'sine', 0.08), 140)
  setTimeout(() => blip(784, 0.5, 'sine', 0.08), 280)
}

function resetCodex() {
  state.discovered.clear()
  state.winShown = false
  state.startedAt = Date.now()
  saveProgress()
  updateProgressUI()
  refreshLabelStyles()
  refreshRail()
  renderCodex()
  if (state.selectedId) updateInfo()
  els.win.classList.add('hidden')
  toast('Codex reset — 27 bodies awaiting survey')
}

// ---------------------------------------------------------------------------
// Size Duel
// ---------------------------------------------------------------------------

const duel = {
  active: false,
  round: 0,
  score: 0,
  streak: 0,
  pair: null,
  locked: false,
}

function pickPair() {
  const closeOnly = Math.random() < 0.45
  for (let i = 0; i < 300; i++) {
    const a = BODIES[(Math.random() * BODIES.length) | 0]
    const b = BODIES[(Math.random() * BODIES.length) | 0]
    if (a.id === b.id) continue
    const ratio = Math.max(a.radiusKm, b.radiusKm) / Math.min(a.radiusKm, b.radiusKm)
    if (ratio < 1.02) continue
    if (closeOnly && ratio > 2.4) continue
    return [a, b]
  }
  return [BODY_BY_ID.earth, BODY_BY_ID.jupiter]
}

function startDuel() {
  duel.active = true
  duel.round = 0
  duel.score = 0
  duel.streak = 0
  duel.locked = false
  els.duel.classList.remove('hidden')
  nextDuelRound()
  blip(440, 0.1, 'triangle', 0.07)
}

function nextDuelRound() {
  if (!duel.active) return
  if (duel.round >= 10) {
    endDuel()
    return
  }
  duel.round++
  duel.pair = pickPair()
  duel.locked = false
  els.duelRound.textContent = `Round ${duel.round} / 10`
  els.duelScore.textContent = String(duel.score)
  els.duelStreak.textContent = duel.streak >= 2 ? `${duel.streak} streak` : ''
  els.duelA.textContent = duel.pair[0].name
  els.duelB.textContent = duel.pair[1].name
  els.duelFeedback.innerHTML = ''
  for (const btn of els.duel.querySelectorAll('.duel-option')) {
    btn.disabled = false
    btn.classList.remove('correct', 'wrong')
  }
}

function answerDuel(pick) {
  if (!duel.active || duel.locked || !duel.pair) return
  duel.locked = true
  const [a, b] = duel.pair
  const larger = a.radiusKm >= b.radiusKm ? a : b
  const smaller = larger === a ? b : a
  const chosen = pick === 'a' ? a : b
  const correct = chosen.id === larger.id
  if (correct) {
    duel.score++
    duel.streak++
  } else {
    duel.streak = 0
  }
  const btns = els.duel.querySelectorAll('.duel-option')
  btns.forEach(btn => {
    btn.disabled = true
    const body = btn.dataset.pick === 'a' ? a : b
    btn.classList.toggle('correct', body.id === larger.id)
    btn.classList.toggle('wrong', body.id === chosen.id && !correct)
  })
  els.duelScore.textContent = String(duel.score)
  els.duelStreak.textContent = duel.streak >= 2 ? `${duel.streak} streak` : ''
  const ratio = (larger.radiusKm / smaller.radiusKm).toFixed(2)
  els.duelFeedback.innerHTML = correct
    ? `<span class="good">Correct.</span> <b>${larger.name}</b> is larger — ${radiusLabel(larger.radiusKm)} vs ${radiusLabel(smaller.radiusKm)} (${ratio}×).`
    : `<span class="bad">Not quite.</span> <b>${larger.name}</b> is larger — ${radiusLabel(larger.radiusKm)} vs ${radiusLabel(smaller.radiusKm)} (${ratio}×).`
  blip(correct ? 720 : 190, 0.14, correct ? 'sine' : 'sawtooth', 0.06)
  if (duel.score > state.bestDuel) {
    state.bestDuel = duel.score
    saveProgress()
  }
  els.winBest.textContent = String(state.bestDuel)
  setTimeout(() => {
    if (duel.active) nextDuelRound()
  }, 1550)
}

function endDuel() {
  duel.active = false
  els.duelRound.textContent = 'Complete'
  els.duelFeedback.innerHTML = `
    <div>Final score <b>${duel.score} / 10</b>${duel.score > 0 ? ` · best streak ${duel.streak}` : ''}.</div>
    <button class="link-btn" id="duel-replay">Play again</button>`
  const replay = document.getElementById('duel-replay')
  if (replay) replay.addEventListener('click', () => startDuel())
  for (const btn of els.duel.querySelectorAll('.duel-option')) btn.disabled = true
}

// ---------------------------------------------------------------------------
// Audio
// ---------------------------------------------------------------------------

const audio = { ctx: null, master: null, on: false }

function ensureAudio() {
  if (audio.ctx) return true
  const AC = window.AudioContext || window.webkitAudioContext
  if (!AC) return false
  audio.ctx = new AC()
  audio.master = audio.ctx.createGain()
  audio.master.gain.value = 0
  audio.master.connect(audio.ctx.destination)

  const bed = audio.ctx.createGain()
  bed.gain.value = 0.15
  const filter = audio.ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 230
  bed.connect(filter)
  filter.connect(audio.master)

  for (const [freq, detune, gain] of [[55, 0, 0.5], [82.5, 5, 0.22], [110, -4, 0.12]]) {
    const osc = audio.ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.value = freq
    osc.detune.value = detune
    const g = audio.ctx.createGain()
    g.gain.value = gain
    osc.connect(g)
    g.connect(bed)
    osc.start()
  }
  const lfo = audio.ctx.createOscillator()
  lfo.frequency.value = 0.055
  const lfoGain = audio.ctx.createGain()
  lfoGain.gain.value = 55
  lfo.connect(lfoGain)
  lfoGain.connect(filter.frequency)
  lfo.start()
  return true
}

function setSound(on) {
  if (on && !ensureAudio()) return
  audio.on = on
  if (audio.ctx) {
    audio.ctx.resume()
    const t = audio.ctx.currentTime
    audio.master.gain.cancelScheduledValues(t)
    audio.master.gain.setValueAtTime(audio.master.gain.value, t)
    audio.master.gain.linearRampToValueAtTime(on ? 0.55 : 0, t + 0.7)
  }
  els.soundBtn.classList.toggle('on', on)
  els.soundBtn.textContent = on ? '♪' : '♪'
}

function blip(freq = 520, duration = 0.12, type = 'sine', gain = 0.08) {
  if (!audio.on || !audio.ctx) return
  const t = audio.ctx.currentTime
  const osc = audio.ctx.createOscillator()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t)
  const g = audio.ctx.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(gain, t + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration)
  osc.connect(g)
  g.connect(audio.master)
  osc.start(t)
  osc.stop(t + duration + 0.03)
}

// ---------------------------------------------------------------------------
// Time controls
// ---------------------------------------------------------------------------

function daysPerSecond() {
  return 0.5 * Math.pow(1.1, state.speedSlider)
}

function updateSpeedUI() {
  const dps = daysPerSecond()
  els.speedLabel.textContent = dps < 1
    ? `${dps.toFixed(2)} d/s`
    : dps < 400
      ? `${Math.round(dps)} d/s`
      : `${(dps / 365.25).toFixed(1)} yr/s`
  els.playBtn.textContent = state.playing ? '❚❚' : '▶'
  els.playBtn.classList.toggle('on', !state.playing)
}

function updateSimTimeUI() {
  const d = state.simDays
  els.simTime.textContent = d < 730
    ? `Day ${Math.round(d).toLocaleString()}`
    : `Year ${(d / 365.25).toFixed(1)}`
}

// ---------------------------------------------------------------------------
// Picking
// ---------------------------------------------------------------------------

const raycaster = new THREE.Raycaster()
const ndc = new THREE.Vector2()

function projectedPx(rec) {
  rec.group.getWorldPosition(tmpVec)
  const dist = camera.position.distanceTo(tmpVec)
  const h = renderer.domElement.clientHeight || window.innerHeight
  return (rec.radius / Math.max(dist, 1e-7)) * (h / 2) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
}

function pickAt(clientX, clientY) {
  const rect = canvas.getBoundingClientRect()
  ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1
  ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1
  raycaster.setFromCamera(ndc, camera)
  const hits = raycaster.intersectObjects(pickables, false)
  return hits.length ? hits[0].object.userData.bodyId : null
}

function handlePick(clientX, clientY) {
  const id = pickAt(clientX, clientY)
  if (!id) return
  selectBody(id)
  const rec = findRecord(id)
  if (rec && projectedPx(rec) < 7) flyToBody(id)
}

let pointerStart = null
canvas.addEventListener('pointerdown', e => {
  if (!e.isPrimary) return
  pointerStart = { x: e.clientX, y: e.clientY, t: performance.now() }
})
canvas.addEventListener('pointerup', e => {
  if (!e.isPrimary || !pointerStart) return
  const dx = e.clientX - pointerStart.x
  const dy = e.clientY - pointerStart.y
  const moved = Math.hypot(dx, dy)
  const elapsed = performance.now() - pointerStart.t
  pointerStart = null
  if (moved > 9 || elapsed > 650) return
  handlePick(e.clientX, e.clientY)
})
canvas.addEventListener('dblclick', e => {
  const id = pickAt(e.clientX, e.clientY)
  if (id) {
    selectBody(id)
    flyToBody(id)
  }
})

let hoverThrottle = 0
canvas.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse') return
  const now = performance.now()
  if (now - hoverThrottle < 80) return
  hoverThrottle = now
  const id = pickAt(e.clientX, e.clientY)
  canvas.style.cursor = id ? 'pointer' : 'grab'
})

// ---------------------------------------------------------------------------
// Labels visibility
// ---------------------------------------------------------------------------

function updateLabels() {
  const w = renderer.domElement.clientWidth || window.innerWidth
  const h = renderer.domElement.clientHeight || window.innerHeight
  const items = []
  for (const lr of labelRecords) {
    const rec = findRecord(lr.b.id)
    if (!rec) {
      lr.obj.visible = false
      continue
    }
    const px = projectedPx(rec)
    if (!state.showLabels) {
      lr.obj.visible = false
      continue
    }
    if (state.mode === 'lineup' && px <= 2.4 && lr.b.id !== state.selectedId) {
      lr.obj.visible = false
      continue
    }
    lr.obj.getWorldPosition(tmpVec)
    const p = tmpVec.clone().project(camera)
    if (p.z < -1 || p.z > 1) {
      lr.obj.visible = false
      continue
    }
    items.push({
      lr,
      x: (p.x * 0.5 + 0.5) * w,
      y: (-p.y * 0.5 + 0.5) * h,
      px,
      priority: lr.b.id === state.selectedId ? 1e9 : px + (lr.b.id === 'sun' ? 1e4 : 0),
    })
  }

  // Greedy screen-space declutter: keep the biggest / selected labels.
  items.sort((a, b) => b.priority - a.priority)
  const kept = []
  for (const item of items) {
    const halfW = 10 + item.lr.b.name.length * 2.9
    const halfH = 9
    let collides = false
    for (const k of kept) {
      if (Math.abs(item.x - k.x) < halfW + k.halfW && Math.abs(item.y - k.y) < halfH + k.halfH) {
        collides = true
        break
      }
    }
    if (collides) {
      item.lr.obj.visible = false
    } else {
      item.lr.obj.visible = true
      kept.push({ x: item.x, y: item.y, halfW, halfH })
    }
  }
}

// ---------------------------------------------------------------------------
// UI wiring
// ---------------------------------------------------------------------------

els.tabs.addEventListener('click', e => {
  const btn = e.target.closest('button[data-mode]')
  if (!btn) return
  switchMode(btn.dataset.mode, { clear: true })
  blip(420, 0.06, 'sine', 0.05)
})

els.tierTabs.addEventListener('click', e => {
  const btn = e.target.closest('button[data-tier]')
  if (!btn) return
  setLineupTier(btn.dataset.tier)
})

els.codexBtn.addEventListener('click', () => {
  const hidden = els.codex.classList.contains('hidden')
  els.codex.classList.toggle('hidden', !hidden)
  if (hidden) {
    renderCodex()
    blip(600, 0.06, 'sine', 0.04)
  }
})
els.codexClose.addEventListener('click', () => els.codex.classList.add('hidden'))

els.codexGroups.addEventListener('click', e => {
  const item = e.target.closest('.codex-item')
  if (!item) return
  const b = BODY_BY_ID[item.dataset.id]
  if (!b) return
  els.codex.classList.add('hidden')
  focusBody(b)
})

els.infoClose.addEventListener('click', deselect)
els.scanBtn.addEventListener('click', scanBody)
els.focusBtn.addEventListener('click', () => {
  if (state.selectedId) flyToBody(state.selectedId)
})

els.playBtn.addEventListener('click', () => {
  state.playing = !state.playing
  updateSpeedUI()
})
els.speedSlider.addEventListener('input', () => {
  state.speedSlider = Number(els.speedSlider.value)
  updateSpeedUI()
})
els.resetTime.addEventListener('click', () => {
  state.simDays = 0
  updateSimTimeUI()
  toast('Orbits reset to day zero')
})

els.labToggle.addEventListener('click', () => {
  const collapsed = els.lab.classList.toggle('collapsed')
  els.labToggle.textContent = collapsed ? '+' : '−'
})
els.expSlider.addEventListener('input', () => {
  state.sizeExp = Number(els.expSlider.value) / 100
  els.expOut.textContent = `×${state.sizeExp.toFixed(2)}`
  rescaleSystem()
})
els.orbitsToggle.addEventListener('change', () => {
  state.showOrbits = els.orbitsToggle.checked
  for (const line of orbitLines) line.visible = state.showOrbits
})
els.labelsToggle.addEventListener('change', () => {
  state.showLabels = els.labelsToggle.checked
})
els.spinToggle.addEventListener('change', () => {
  state.spin = els.spinToggle.checked
})

els.soundBtn.addEventListener('click', () => {
  state.sound = !state.sound
  setSound(state.sound)
  if (state.sound) blip(560, 0.1, 'sine', 0.06)
})

els.helpBtn.addEventListener('click', () => els.help.classList.remove('hidden'))
els.helpClose.addEventListener('click', () => els.help.classList.add('hidden'))
els.help.addEventListener('click', e => {
  if (e.target === els.help) els.help.classList.add('hidden')
})

els.rail.addEventListener('click', e => {
  const btn = e.target.closest('button[data-id]')
  if (!btn) return
  const b = BODY_BY_ID[btn.dataset.id]
  if (b) focusBody(b)
})
els.fitAll.addEventListener('click', () => {
  const p = fitAllPreset()
  flyTo(p.pos, p.target, 900)
  blip(480, 0.07, 'sine', 0.05)
})
els.duelBtn.addEventListener('click', startDuel)
els.duelClose.addEventListener('click', () => {
  duel.active = false
  els.duel.classList.add('hidden')
})
els.duel.addEventListener('click', e => {
  if (e.target === els.duel) {
    duel.active = false
    els.duel.classList.add('hidden')
  }
})
for (const btn of els.duel.querySelectorAll('.duel-option')) {
  btn.addEventListener('click', () => answerDuel(btn.dataset.pick))
}
els.winClose.addEventListener('click', () => els.win.classList.add('hidden'))
els.winReset.addEventListener('click', resetCodex)

window.addEventListener('keydown', e => {
  if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return
  if (e.key === 'Escape') {
    if (!els.duel.classList.contains('hidden')) {
      duel.active = false
      els.duel.classList.add('hidden')
    } else if (!els.help.classList.contains('hidden')) {
      els.help.classList.add('hidden')
    } else if (!els.win.classList.contains('hidden')) {
      els.win.classList.add('hidden')
    } else if (!els.codex.classList.contains('hidden')) {
      els.codex.classList.add('hidden')
    } else {
      deselect()
    }
    return
  }
  if (e.code === 'Space') {
    e.preventDefault()
    state.playing = !state.playing
    updateSpeedUI()
    return
  }
  if (e.key === 's' || e.key === 'S') {
    scanBody()
    return
  }
  if (e.key === '1') switchMode('system', { clear: true })
  if (e.key === '2') switchMode('stars', { clear: true })
  if (e.key === '3') switchMode('lineup', { clear: true })
  if (e.key === 'h' || e.key === 'H') els.help.classList.remove('hidden')
})

// ---------------------------------------------------------------------------
// Resize + main loop
// ---------------------------------------------------------------------------

function resize() {
  const w = window.innerWidth
  const h = window.innerHeight
  camera.aspect = w / h
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75))
  renderer.setSize(w, h)
  labelRenderer.setSize(w, h)
}
window.addEventListener('resize', resize)
window.addEventListener('orientationchange', () => setTimeout(resize, 250))

let lastFrame = performance.now()
let elapsed = 0
let uiClock = 0
let frameCount = 0
let bootHidden = false

function animate(now) {
  requestAnimationFrame(animate)
  const rawDt = (now - lastFrame) / 1000
  lastFrame = now
  const dt = Math.min(rawDt, 0.1)
  elapsed += dt
  frameCount++

  updateFlight(now)

  const dps = daysPerSecond()
  if (state.playing) state.simDays += dt * dps

  if (state.mode === 'system') {
    for (const rec of records) {
      if (!rec.orbitR) continue
      const a = rec.angle0 + state.simDays * rec.angularSpeed
      rec.group.position.set(Math.cos(a) * rec.orbitR, 0, Math.sin(a) * rec.orbitR)
    }
    if (state.spin) {
      for (const rec of records) {
        if (rec.b.id === 'moon') continue
        const speed = rec.b.id === 'sun' ? 0.04 : 0.24
        rec.mesh.rotation.y += dt * speed
      }
    }
  } else if (state.mode === 'stars') {
    if (state.spin) {
      for (const rec of records) rec.mesh.rotation.y += dt * 0.03
    }
  }

  // Selection reticle
  if (state.selectedId) {
    const rec = findRecord(state.selectedId)
    if (rec) {
      rec.group.getWorldPosition(tmpVec)
      marker.position.copy(tmpVec)
      const base = Math.max(rec.radius * 3.2, state.mode === 'lineup' ? 0.03 : 0.12)
      const pulse = 1 + Math.sin(elapsed * 3.4) * 0.045
      marker.scale.set(base * pulse, base * pulse, 1)
      marker.material.opacity = 0.72 + Math.sin(elapsed * 3.4) * 0.16
    } else {
      marker.visible = false
    }
  }

  if (frameCount % 3 === 0) updateLabels()

  controls.update()
  renderer.render(scene, camera)
  labelRenderer.render(scene, camera)

  uiClock += dt
  if (uiClock > 0.2) {
    uiClock = 0
    if (state.mode === 'system') updateSimTimeUI()
  }

  if (!bootHidden) {
    bootHidden = true
    setTimeout(() => {
      els.boot.classList.add('off')
      setTimeout(() => els.boot.remove(), 900)
    }, 260)
  }
}

// ---------------------------------------------------------------------------
// Init
// ---------------------------------------------------------------------------

buildBackground()
buildRail()
buildSystem()
updateModeUI()
renderCodex()
updateProgressUI()
updateSpeedUI()
updateSimTimeUI()
refreshRail()

const startPreset = systemPreset()
camera.position.set(0, 160, 290)
controls.target.set(0, 0, 0)
camera.lookAt(controls.target)
flyTo(startPreset.pos, startPreset.target, 1500)

requestAnimationFrame(animate)

setTimeout(() => {
  els.hint.classList.add('fade')
}, 9000)

setTimeout(() => {
  if (state.discovered.size === 0) {
    toast('27 bodies to scan · click a world, then press <b>Scan body</b>')
  }
}, 2400)

// Warm the remaining textures during idle time so later mode switches are snappy.
const warmQueue = [...BODIES]
function warmTextures() {
  const b = warmQueue.shift()
  if (!b) return
  getTexture(b)
  setTimeout(warmTextures, 40)
}
setTimeout(warmTextures, 1400)

// Expose a tiny debug hook for automated checks.
window.__cosmic = { state, camera, controls, switchMode, selectBody, focusBody, setLineupTier, BODIES }
