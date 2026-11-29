import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import {
  BODIES, MOONS, EXOPLANETS, BY_ID, COMPARE_SETS, CATALOG_TABS, DUEL_POOL,
  TOUR_IDS, formatDiameter, getCompareObjects
} from './data.js'
import {
  generateSurfaceCanvas, generateCloudCanvas, generateRingCanvas,
  generateGlowCanvas, generateStarPointCanvas, generateNebulaCanvas
} from './textures.js'

const $ = (sel, root = document) => root.querySelector(sel)
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel))
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const easeInOutCubic = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2

const AXIAL_TILT = {
  mercury: 0.001, venus: 3.09, earth: 0.409, mars: 0.44, jupiter: 0.054,
  saturn: 0.466, uranus: 1.707, neptune: 0.494, pluto: 2.13, moon: 0.117,
  sun: 0.127, ceres: 0.07, eris: 0.3, makemake: 0.2, theia: 0.3
}

const CATEGORY_LABEL = {
  planet: 'Planet', moon: 'Moon', dwarf: 'Dwarf', star: 'Star',
  giant: 'Giant', exoplanet: 'Exoplanet', collection: 'Collection'
}

const dom = {
  canvas: $('#scene'),
  loading: $('#loading'),
  topbar: $('.topbar'),
  brand: $('.brand'),
  modeButtons: $$('.mode-btn'),
  catalog: $('#catalog'),
  catalogList: $('#catalog-list'),
  tabs: $('#tabs'),
  search: $('#search'),
  catalogToggle: $('#catalog-toggle'),
  catalogClose: $('#catalog-close'),
  info: $('#info'),
  infoHide: $('#info-hide'),
  infoKicker: $('#info-kicker'),
  infoBadge: $('#info-badge'),
  infoName: $('#info-name'),
  infoType: $('#info-type'),
  infoFact: $('#info-fact'),
  statDiameter: $('#stat-diameter'),
  statMass: $('#stat-mass'),
  statDistance: $('#stat-distance'),
  statTemp: $('#stat-temp'),
  ratioLabel: $('#ratio-label'),
  ratioFill: $('#ratio-fill'),
  infoDay: $('#info-day'),
  infoYear: $('#info-year'),
  infoCompare: $('#info-compare'),
  stageCaption: $('#stage-caption'),
  hintChip: $('#hint-chip'),
  compareUI: $('#compare-ui'),
  compareSetName: $('#compare-set-name'),
  compareChips: $('#compare-chips'),
  compareLabels: $('#compare-labels'),
  compareNote: $('#compare-note'),
  scaleToggle: $('#scale-toggle'),
  duelUI: $('#duel-ui'),
  duelRound: $('#duel-round'),
  duelScore: $('#duel-score'),
  duelStreak: $('#duel-streak'),
  duelBest: $('#duel-best'),
  duelTimer: $('.duel-timer'),
  duelTimerFill: $('#duel-timer-fill'),
  duelResult: $('#duel-result'),
  duelResultKicker: $('#duel-result-kicker'),
  duelResultTitle: $('#duel-result-title'),
  duelResultText: $('#duel-result-text'),
  duelNext: $('#duel-next'),
  duelPickA: $('#duel-pick-a'),
  duelPickB: $('#duel-pick-b'),
  duelAName: $('#duel-a-name'),
  duelBName: $('#duel-b-name'),
  duelTagA: $('#duel-tag-a'),
  duelTagB: $('#duel-tag-b'),
  tourBtn: $('#tour-btn'),
  tourBanner: $('#tour-banner'),
  tourName: $('#tour-name'),
  tourProgress: $('#tour-progress'),
  tourStop: $('#tour-stop'),
  soundBtn: $('#sound-btn'),
  fullscreenBtn: $('#fullscreen-btn'),
  toast: $('#toast')
}

const isMobile = () => window.innerWidth < 980

const state = {
  mode: 'sandbox',
  selectedId: 'earth',
  catalogTab: 'all',
  search: '',
  compareSet: 'planets',
  scaleMode: 'log',
  stageRadius: 1.4,
  compareItems: [],
  compareLayout: null,
  tour: false,
  tourIndex: 0,
  duel: {
    round: 0, score: 0, streak: 0, best: 0,
    pair: null, bodies: [], answered: false, active: false,
    timeLeft: 15, lastIds: []
  }
}

try {
  state.duel.best = Number(localStorage.getItem('cosmic-duel-best') || 0) || 0
} catch { /* storage can be unavailable */ }

/* ── Renderer / scene ─────────────────────────────────────────────── */

let renderer
try {
  renderer = new THREE.WebGLRenderer({
    canvas: dom.canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance'
  })
} catch (error) {
  dom.loading.innerHTML = '<span>WebGL is unavailable</span><small>Try a browser with hardware acceleration enabled.</small>'
  throw error
}

const mobile = window.innerWidth < 760
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.6 : 2))
renderer.setSize(window.innerWidth, window.innerHeight)
renderer.outputColorSpace = THREE.SRGBColorSpace
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.02

const scene = new THREE.Scene()
scene.background = new THREE.Color('#02030a')

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.08, 6000)
camera.position.set(0, 3.4, 18)

const controls = new OrbitControls(camera, renderer.domElement)
controls.enableDamping = true
controls.dampingFactor = 0.055
controls.enablePan = false
controls.rotateSpeed = 0.55
controls.zoomSpeed = 0.85
controls.minDistance = 2.1
controls.maxDistance = 260
controls.target.set(0, 0, 0)

const composer = new EffectComposer(renderer)
composer.addPass(new RenderPass(scene, camera))
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.62, 0.58, 0.79
)
composer.addPass(bloomPass)
composer.addPass(new OutputPass())

const hemisphere = new THREE.HemisphereLight(0x8fb4ff, 0x04050c, 0.5)
scene.add(hemisphere)

const keyLight = new THREE.DirectionalLight(0xfff4e2, 2.9)
keyLight.position.set(5, 3.2, 4.5)
scene.add(keyLight)

const rimLight = new THREE.DirectionalLight(0x6688ff, 1.45)
rimLight.position.set(-5.5, -2.2, -4)
scene.add(rimLight)

const warmFill = new THREE.DirectionalLight(0xffc98a, 0.55)
warmFill.position.set(-3, 4.5, 3)
scene.add(warmFill)

/* ── Shared textures & caches ─────────────────────────────────────── */

const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy())
const textureCache = new Map()
const cloudCache = new Map()
const ringCache = new Map()

function remember(cache, key, texture, limit) {
  cache.set(key, texture)
  while (cache.size > limit) {
    const oldest = cache.keys().next().value
    const tex = cache.get(oldest)
    cache.delete(oldest)
    tex?.dispose()
  }
}

function getSurfaceTexture(obj, size) {
  const key = `${obj.id}:${size}`
  if (textureCache.has(key)) {
    const tex = textureCache.get(key)
    textureCache.delete(key)
    textureCache.set(key, tex)
    return tex
  }
  const texture = new THREE.CanvasTexture(generateSurfaceCanvas(obj, size))
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = maxAniso
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.ClampToEdgeWrapping
  texture.needsUpdate = true
  remember(textureCache, key, texture, 28)
  return texture
}

function getCloudTexture(obj, size) {
  const key = `${obj.id}:${size}`
  if (cloudCache.has(key)) return cloudCache.get(key)
  const texture = new THREE.CanvasTexture(generateCloudCanvas(obj, size))
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = maxAniso
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.ClampToEdgeWrapping
  remember(cloudCache, key, texture, 5)
  return texture
}

function getRingTexture(obj) {
  if (ringCache.has(obj.id)) return ringCache.get(obj.id)
  const texture = new THREE.CanvasTexture(generateRingCanvas(obj, 1024))
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.ClampToEdgeWrapping
  texture.wrapT = THREE.ClampToEdgeWrapping
  texture.anisotropy = maxAniso
  remember(ringCache, obj.id, texture, 8)
  return texture
}

const glowTexture = new THREE.CanvasTexture(
  generateGlowCanvas(256, 'rgba(255,255,255,1)', 'rgba(255,255,255,0.48)')
)
glowTexture.colorSpace = THREE.SRGBColorSpace

const starPointTexture = new THREE.CanvasTexture(generateStarPointCanvas(64))
starPointTexture.colorSpace = THREE.SRGBColorSpace

/* ── Backdrop: stars, Milky Way, nebulae ──────────────────────────── */

const starMaterials = new Set()

const starVertexShader = `
  uniform float uTime;
  uniform float uPixelRatio;
  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aColor;
  varying vec3 vColor;
  varying float vTwinkle;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float tw = 0.66 + 0.34 * sin(uTime * (0.55 + aPhase * 1.6) + aPhase * 37.0);
    gl_PointSize = aSize * uPixelRatio * (620.0 / max(1.0, -mv.z)) * tw;
    vColor = aColor;
    vTwinkle = tw;
  }
`

const starFragmentShader = `
  uniform float uOpacity;
  varying vec3 vColor;
  varying float vTwinkle;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;
    float a = smoothstep(0.5, 0.0, d);
    a = pow(a, 1.5) * (0.55 + 0.45 * vTwinkle) * uOpacity;
    gl_FragColor = vec4(vColor, a);
  }
`

function makeStarPoints(count, radiusMin, radiusMax, sizeMin, sizeMax, band, opacity) {
  const geometry = new THREE.BufferGeometry()
  const positions = new Float32Array(count * 3)
  const colors = new Float32Array(count * 3)
  const sizes = new Float32Array(count)
  const phases = new Float32Array(count)
  const palette = [
    new THREE.Color('#ffffff'), new THREE.Color('#cfe2ff'), new THREE.Color('#9db8ff'),
    new THREE.Color('#ffe8c4'), new THREE.Color('#ffc59b'), new THREE.Color('#ff9e7a')
  ]
  for (let i = 0; i < count; i++) {
    let x, y, z
    if (band) {
      const angle = Math.random() * Math.PI * 2
      const radius = radiusMin + Math.random() * (radiusMax - radiusMin)
      x = Math.cos(angle) * radius
      z = Math.sin(angle) * radius
      const g = (Math.random() + Math.random() + Math.random() - 1.5) / 1.5
      y = g * 52 * (1 - (radius - radiusMin) / (radiusMax - radiusMin) * 0.4)
      const rx = 0.42, rz = -0.3
      const ny = y * Math.cos(rx) - z * Math.sin(rx)
      const nz = y * Math.sin(rx) + z * Math.cos(rx)
      y = ny
      z = nz
      const nx2 = x * Math.cos(rz) - y * Math.sin(rz)
      y = x * Math.sin(rz) + y * Math.cos(rz)
      x = nx2
    } else {
      const u = Math.random() * 2 - 1
      const theta = Math.random() * Math.PI * 2
      const s = Math.sqrt(1 - u * u)
      const radius = radiusMin + Math.pow(Math.random(), 0.7) * (radiusMax - radiusMin)
      x = Math.cos(theta) * s * radius
      y = u * radius
      z = Math.sin(theta) * s * radius
    }
    positions[i * 3] = x
    positions[i * 3 + 1] = y
    positions[i * 3 + 2] = z
    const c = palette[Math.floor(Math.pow(Math.random(), 1.8) * palette.length)] || palette[0]
    colors[i * 3] = c.r
    colors[i * 3 + 1] = c.g
    colors[i * 3 + 2] = c.b
    sizes[i] = sizeMin + Math.pow(Math.random(), 2.2) * (sizeMax - sizeMin)
    phases[i] = Math.random() * 10
  }
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3))
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1))
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: renderer.getPixelRatio() },
      uOpacity: { value: opacity }
    },
    vertexShader: starVertexShader,
    fragmentShader: starFragmentShader,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true
  })
  const points = new THREE.Points(geometry, material)
  points.frustumCulled = false
  scene.add(points)
  starMaterials.add(material)
  return points
}

const starfield = makeStarPoints(5400, 280, 900, 0.55, 2.4, false, 1.0)
const milkyWay = makeStarPoints(3200, 330, 760, 0.35, 1.2, true, 0.72)

function addNebulaSprites() {
  const tints = ['#536dff', '#8b5cff', '#2e8cff', '#b45cff']
  for (let i = 0; i < 4; i++) {
    const texture = new THREE.CanvasTexture(generateNebulaCanvas(512))
    texture.colorSpace = THREE.SRGBColorSpace
    const material = new THREE.SpriteMaterial({
      map: texture,
      color: new THREE.Color(tints[i]),
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true
    })
    const sprite = new THREE.Sprite(material)
    const angle = (i / 4) * Math.PI * 2 + 0.7
    const radius = 900 + i * 90
    sprite.position.set(Math.cos(angle) * radius, (i % 2 ? 1 : -1) * 150, Math.sin(angle) * radius)
    sprite.scale.setScalar(900 + i * 180)
    sprite.renderOrder = -10
    scene.add(sprite)
  }
}
addNebulaSprites()

/* ── Scene groups ────────────────────────────────────────────────── */

const stageGroup = new THREE.Group()
const compareGroup = new THREE.Group()
const duelGroup = new THREE.Group()
scene.add(stageGroup, compareGroup, duelGroup)

let currentStageBody = null

/* ── Object construction ─────────────────────────────────────────── */

function createStarMaterial(obj) {
  const color = new THREE.Color(obj.color)
  const temp = obj.star?.temp ?? 5778
  const whiten = temp < 4500 ? 0.16 : temp > 9000 ? 0.5 : 0.3
  const hot = color.clone().lerp(new THREE.Color('#ffffff'), whiten)
  const cool = color.clone().multiplyScalar(0.3).lerp(new THREE.Color('#1a0400'), 0.12)
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: Math.random() * 80 },
      uColor: { value: color },
      uHot: { value: hot },
      uCool: { value: cool },
      uSeed: { value: Math.random() * 20 }
    },
    vertexShader: `
      varying vec3 vPos;
      varying vec3 vNormalW;
      varying vec3 vWorld;
      void main() {
        vPos = position;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform vec3 uHot;
      uniform vec3 uCool;
      uniform float uSeed;
      varying vec3 vPos;
      varying vec3 vNormalW;
      varying vec3 vWorld;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }
      float noise(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
              mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
              mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
      }
      float fbm(vec3 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 5; i++) {
          v += a * noise(p);
          p = p * 2.04 + vec3(1.7, 3.1, 2.3);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 p = normalize(vPos);
        float t = uTime * 0.055;
        vec3 seed = vec3(uSeed);
        float n1 = fbm(p * 8.5 + seed + vec3(t * 0.45, t, -t * 0.3));
        float n2 = fbm(p * 24.0 - seed + vec3(-t * 1.1, t * 0.35, t * 0.8));
        float n3 = fbm(p * 46.0 + seed * 1.7 + vec3(t * 0.8, -t * 0.4, t * 0.2));
        float gran = smoothstep(0.40, 0.82, n1 + n2 * 0.35 + n3 * 0.14);
        float spots = smoothstep(0.70, 0.84, fbm(p * 2.6 + seed * 0.4 + vec3(t * 0.16)));
        vec3 col = mix(uCool, uColor, gran);
        col = mix(col, uHot, smoothstep(0.72, 0.98, gran) * 0.42);
        col *= 0.76 + 0.38 * n2;
        col *= 1.0 - spots * 0.30;
        float ndv = max(dot(normalize(vNormalW), normalize(cameraPosition - vWorld)), 0.0);
        col *= 0.32 + 0.68 * pow(ndv, 0.45);
        gl_FragColor = vec4(col * 0.88, 1.0);
      }
    `
  })
  material.userData.isStar = true
  starMaterials.add(material)
  return material
}

function addGlowSprite(group, obj, radiusScale, opacity, depthTest = false) {
  const material = new THREE.SpriteMaterial({
    map: glowTexture,
    color: new THREE.Color(obj.color),
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest
  })
  const sprite = new THREE.Sprite(material)
  sprite.scale.setScalar(radiusScale)
  sprite.renderOrder = 3
  group.add(sprite)
  return sprite
}

function buildBody(obj, radius, opts = {}) {
  const quality = opts.quality || 'stage'
  const segments = opts.segments || (quality === 'stage' ? 96 : 56)
  const group = new THREE.Group()
  const tilt = new THREE.Group()
  tilt.rotation.z = AXIAL_TILT[obj.id] ?? 0.2
  group.add(tilt)
  const spin = new THREE.Group()
  tilt.add(spin)

  let cloudMesh = null

  if (obj.star) {
    const material = createStarMaterial(obj)
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, segments, Math.floor(segments * 0.66)), material)
    spin.add(mesh)
    // The halo is depth-tested, so the star surface stays crisp while the corona
    // spills out beyond the limb.
    addGlowSprite(group, obj, 4.3, quality === 'compare' ? 0.3 : 0.36, true)
    addGlowSprite(group, obj, 7.4, quality === 'compare' ? 0.06 : 0.08, true)
  } else {
    const size = opts.texSize || (quality === 'stage' ? (mobile ? 768 : 1024) : quality === 'duel' ? 512 : 384)
    const texture = getSurfaceTexture(obj, size)
    const kind = obj.texture?.kind || 'rocky'
    const bumpy = kind === 'rocky' || kind === 'mars' || kind === 'icy' || kind === 'volcanic'
    const material = new THREE.MeshStandardMaterial({
      map: texture,
      roughness: bumpy ? 0.95 : 0.8,
      metalness: 0.02
    })
    if (bumpy) {
      material.bumpMap = texture
      material.bumpScale = 0.016
    }
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, segments, Math.floor(segments * 0.66)), material)
    spin.add(mesh)

    if (obj.clouds && quality !== 'compare') {
      const cloudTexture = getCloudTexture(obj, size)
      const cloudMaterial = new THREE.MeshStandardMaterial({
        map: cloudTexture,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        roughness: 1,
        metalness: 0
      })
      cloudMesh = new THREE.Mesh(new THREE.SphereGeometry(1.015, segments, Math.floor(segments * 0.66)), cloudMaterial)
      cloudMesh.renderOrder = 1
      spin.add(cloudMesh)
    }

    if (obj.atmosphere) {
      const atmosphere = new THREE.Mesh(
        new THREE.SphereGeometry(1.052, 64, 48),
        new THREE.ShaderMaterial({
          uniforms: {
            uColor: { value: new THREE.Color(obj.atmosphere.color) },
            uIntensity: { value: obj.atmosphere.intensity ?? 0.7 },
            uOpacity: { value: quality === 'compare' ? 0.34 : 0.55 }
          },
          vertexShader: `
            varying vec3 vN;
            varying vec3 vV;
            void main() {
              vN = normalize(normalMatrix * normal);
              vec4 mv = modelViewMatrix * vec4(position, 1.0);
              vV = normalize(-mv.xyz);
              gl_Position = projectionMatrix * mv;
            }
          `,
          fragmentShader: `
            uniform vec3 uColor;
            uniform float uIntensity;
            uniform float uOpacity;
            varying vec3 vN;
            varying vec3 vV;
            void main() {
              float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.7);
              gl_FragColor = vec4(uColor * f * uIntensity, f * uOpacity);
            }
          `,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.FrontSide
        })
      )
      atmosphere.renderOrder = 2
      spin.add(atmosphere)
    }

    if (obj.rings) {
      const inner = obj.rings.inner
      const outer = obj.rings.outer
      const geometry = new THREE.RingGeometry(inner, outer, 192, 2)
      const position = geometry.attributes.position
      const uv = geometry.attributes.uv
      for (let i = 0; i < position.count; i++) {
        const r = Math.hypot(position.getX(i), position.getY(i))
        uv.setXY(i, clamp((r - inner) / (outer - inner)), 0.5)
      }
      geometry.rotateX(-Math.PI / 2)
      const material = new THREE.MeshBasicMaterial({
        map: getRingTexture(obj),
        transparent: true,
        opacity: obj.rings.opacity ?? 0.8,
        side: THREE.DoubleSide,
        depthWrite: false
      })
      const ring = new THREE.Mesh(geometry, material)
      ring.renderOrder = 1
      tilt.add(ring)
    }
  }

  group.scale.setScalar(radius)
  group.userData = {
    obj,
    spin,
    clouds: cloudMesh,
    radius,
    spinSpeed: obj.star ? 0.055 : (obj.category === 'planet' ? 0.085 : 0.1),
    cloudSpeed: 0.018
  }
  return group
}

function disposeObject(root) {
  root.traverse(node => {
    if (node.geometry) node.geometry.dispose()
    if (node.material) {
      const materials = Array.isArray(node.material) ? node.material : [node.material]
      for (const material of materials) {
        if (material.userData?.isStar) starMaterials.delete(material)
        material.dispose()
      }
    }
  })
}

function clearGroup(group) {
  const children = group.children.slice()
  group.clear()
  for (const child of children) disposeObject(child)
}

/* ── Camera flight ───────────────────────────────────────────────── */

let camTween = null

function flyCamera(position, target, duration = 1.1) {
  if (duration <= 0) {
    camera.position.copy(position)
    controls.target.copy(target)
    controls.update()
    camTween = null
    controls.enabled = true
    return
  }
  camTween = {
    p0: camera.position.clone(),
    p1: position.clone(),
    t0: controls.target.clone(),
    t1: target.clone(),
    time: 0,
    duration
  }
  controls.enabled = false
}

function updateCameraTween(dt) {
  if (!camTween) return
  camTween.time += dt
  const k = clamp(camTween.time / camTween.duration)
  const e = easeInOutCubic(k)
  camera.position.lerpVectors(camTween.p0, camTween.p1, e)
  controls.target.lerpVectors(camTween.t0, camTween.t1, e)
  if (k >= 1) {
    camTween = null
    controls.enabled = true
  }
}

/* ── Stage ───────────────────────────────────────────────────────── */

function stageRadius(obj) {
  const log = Math.log10(obj.diameter)
  return clamp(1.0 + (log - 3.0) * 0.33, 1.0, 3.15)
}

function frameStage(obj, radius, immediate = false) {
  const vfov = THREE.MathUtils.degToRad(camera.fov)
  const hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect)
  const extent = obj.rings ? radius * obj.rings.outer : radius
  const horizontalFit = extent / Math.sin(hfov / 2) * 1.13
  const verticalFit = extent / Math.sin(vfov / 2) * 1.04
  const distance = Math.max(radius * (obj.star ? 3.55 : 3.15) + 1.7, horizontalFit, verticalFit)
  const position = new THREE.Vector3(radius * 0.42, radius * 0.58, distance)
  flyCamera(position, new THREE.Vector3(0, 0, 0), immediate ? 0 : 1.25)
}

function setStageObject(obj, opts = {}) {
  if (currentStageBody) {
    stageGroup.remove(currentStageBody)
    disposeObject(currentStageBody)
    currentStageBody = null
  }
  const radius = stageRadius(obj)
  const body = buildBody(obj, radius, { quality: 'stage' })
  stageGroup.add(body)
  currentStageBody = body
  state.stageRadius = radius
  frameStage(obj, radius, !!opts.immediate)
}

/* ── Info panel ──────────────────────────────────────────────────── */

function ratioLabel(km) {
  const ratio = km / 12742
  if (ratio >= 1000) return `${Math.round(ratio).toLocaleString('en-US')}×`
  if (ratio >= 100) return `${ratio.toFixed(0)}×`
  if (ratio >= 10) return `${ratio.toFixed(1)}×`
  if (ratio >= 1) return `${ratio.toFixed(2)}×`
  if (ratio >= 0.1) return `${ratio.toFixed(2)}×`
  return `${ratio.toFixed(3)}×`
}

function updateInfo(obj) {
  if (!obj) return
  const isStar = obj.category === 'star' || obj.category === 'giant'
  dom.infoKicker.textContent = obj.category === 'collection' ? 'Collection' : isStar ? 'Selected star' : 'Selected world'
  dom.infoBadge.textContent = obj.hypothetical ? 'Hypothetical' : (CATEGORY_LABEL[obj.category] || 'Object')
  dom.infoName.textContent = obj.name
  dom.infoType.textContent = obj.type
  dom.infoFact.textContent = obj.fact
  dom.statDiameter.textContent = formatDiameter(obj.diameter)
  dom.statMass.textContent = obj.mass
  dom.statDistance.textContent = obj.distance
  dom.statTemp.textContent = obj.temp
  dom.infoDay.textContent = obj.day
  dom.infoYear.textContent = obj.year

  const ratio = obj.diameter / 12742
  dom.ratioLabel.textContent = `${ratioLabel(obj.diameter)} Earth`
  const pct = clamp((Math.log10(ratio) + 2) / 5.6 * 100, 2.5, 100)
  dom.ratioFill.style.width = `${pct}%`
}

/* ── Catalogue ───────────────────────────────────────────────────── */

function allObjects() {
  return [...BODIES, ...MOONS, ...EXOPLANETS]
}

function catalogGroups() {
  const query = state.search.trim().toLowerCase()
  if (query) {
    const results = allObjects().filter(obj =>
      `${obj.name} ${obj.type} ${obj.category}`.toLowerCase().includes(query)
    )
    return [{ label: results.length ? 'Search results' : 'No matches', items: results }]
  }
  switch (state.catalogTab) {
    case 'planet':
      return [{ label: 'Planets', items: BODIES.filter(o => o.category === 'planet') }]
    case 'moon':
      return [{ label: 'Major moons', items: MOONS }]
    case 'dwarf':
      return [{ label: 'Dwarf planets & hypotheticals', items: BODIES.filter(o => o.category === 'dwarf') }]
    case 'star':
      return [{ label: 'Stars', items: BODIES.filter(o => o.category === 'star') }]
    case 'giant':
      return [{ label: 'Giants & supergiants', items: BODIES.filter(o => o.category === 'giant') }]
    case 'collection':
      return [{ label: 'Collections', items: BODIES.filter(o => o.category === 'collection') }]
    default:
      return [
        { label: 'Solar system', items: BODIES.filter(o => o.category === 'planet' || o.category === 'dwarf') },
        { label: 'Major moons', items: MOONS },
        { label: 'Nearby stars', items: BODIES.filter(o => o.category === 'star') },
        { label: 'Giants & supergiants', items: BODIES.filter(o => o.category === 'giant') },
        { label: 'Biggest exoplanets', items: EXOPLANETS },
        { label: 'Collections', items: BODIES.filter(o => o.category === 'collection') }
      ]
  }
}

function bodyButtonHTML(obj) {
  const isStar = obj.category === 'star' || obj.category === 'giant'
  const ring = obj.rings ? ' ring' : ''
  const collection = obj.category === 'collection' ? ' collection' : ''
  const meta = obj.members ? `${obj.members.length} worlds` : obj.type
  return `
    <button class="body-btn" data-id="${obj.id}" type="button" title="${obj.name}">
      <span class="orb${isStar ? ' star' : ''}${ring}${collection}" style="--c:${obj.color}"></span>
      <span class="body-copy"><b>${obj.name}</b><span>${meta}</span></span>
    </button>
  `
}

function renderCatalog() {
  const groups = catalogGroups()
  dom.catalogList.innerHTML = groups.map(group => `
    <div class="group-title">${group.label}</div>
    ${group.items.map(bodyButtonHTML).join('')}
  `).join('')
  updateCatalogActive()
}

function renderTabs() {
  dom.tabs.innerHTML = CATALOG_TABS.map(tab => `
    <button class="tab${state.catalogTab === tab.id ? ' active' : ''}" data-tab="${tab.id}" type="button" role="tab">${tab.label}</button>
  `).join('')
}

function updateCatalogActive() {
  $$('.body-btn', dom.catalogList).forEach(button => {
    button.classList.toggle('active', button.dataset.id === state.selectedId)
  })
}

function updateCompareSelection() {
  $$('.compare-label', dom.compareLabels).forEach(label => {
    label.classList.toggle('selected', label.dataset.id === state.selectedId)
  })
}

/* ── Selection ───────────────────────────────────────────────────── */

function selectObject(id, opts = {}) {
  const obj = BY_ID.get(id)
  if (!obj) return
  if (!opts.fromTour && state.tour) stopTour()

  if (obj.category === 'collection') {
    state.selectedId = id
    updateCatalogActive()
    openCompare(obj.collection, obj)
    if (isMobile()) dom.catalog.classList.remove('open')
    return
  }

  state.selectedId = id
  if (state.mode !== 'sandbox') setMode('sandbox', { skipFrame: true })
  setStageObject(obj, opts)
  updateInfo(obj)
  updateCatalogActive()
  updateCompareSelection()
  if (!opts.silent) audio.click()
  if (isMobile()) dom.catalog.classList.remove('open')
}

/* ── Compare mode ────────────────────────────────────────────────── */

function compareRadius(obj, maxDiameter) {
  if (state.scaleMode === 'true') {
    return Math.max(0.012, 2.72 * (obj.diameter / maxDiameter))
  }
  return 0.24 + (Math.log10(obj.diameter) - 2.9) * 0.42
}

function buildCompare() {
  clearGroup(compareGroup)
  dom.compareLabels.innerHTML = ''
  state.compareItems = []
  updateCompareSelection()

  const objects = getCompareObjects(state.compareSet)
    .slice()
    .sort((a, b) => a.diameter - b.diameter)
  if (!objects.length) return

  const maxDiameter = Math.max(...objects.map(o => o.diameter))
  const radii = objects.map(o => compareRadius(o, maxDiameter))
  const gap = state.scaleMode === 'true' ? 0.38 : 0.34
  const xs = []
  let cursor = 0
  for (let i = 0; i < objects.length; i++) {
    if (i === 0) cursor = radii[0]
    else cursor += radii[i - 1] + gap + radii[i]
    xs.push(cursor)
  }
  const center = (xs[0] + xs[xs.length - 1]) / 2
  for (let i = 0; i < xs.length; i++) xs[i] -= center

  objects.forEach((obj, index) => {
    const body = buildBody(obj, radii[index], { quality: 'compare' })
    body.position.x = xs[index]
    compareGroup.add(body)

    const label = document.createElement('button')
    label.type = 'button'
    label.className = 'compare-label'
    label.dataset.id = obj.id
    label.innerHTML = `<b>${obj.name}</b><span>${formatDiameter(obj.diameter)}</span>`
    label.addEventListener('click', () => selectObject(obj.id))
    dom.compareLabels.appendChild(label)

    state.compareItems.push({
      obj, x: xs[index], radius: radii[index], index, el: label
    })
  })

  state.compareLayout = {
    minX: Math.min(...xs) - radii[0],
    maxX: Math.max(...xs) + radii[radii.length - 1],
    maxR: Math.max(...radii)
  }

  dom.compareSetName.textContent = COMPARE_SETS[state.compareSet]?.label || 'Comparison'
  dom.scaleToggle.textContent = `Scale: ${state.scaleMode === 'log' ? 'Log' : 'True'}`
  dom.compareNote.textContent = state.scaleMode === 'log'
    ? 'Logarithmic scale — every world stays visible. Click any body to inspect it.'
    : 'True linear scale — smaller worlds shrink to specks. Click any body to inspect it.'

  $$('.chip', dom.compareChips).forEach(chip => {
    chip.classList.toggle('active', chip.dataset.set === state.compareSet)
  })

  frameCompare(false)
  updateCompareSelection()
}

function frameCompare(immediate) {
  if (!state.compareLayout) return
  const { minX, maxX, maxR } = state.compareLayout
  const width = maxX - minX
  const vfov = THREE.MathUtils.degToRad(camera.fov)
  const hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect)
  let distance = (width / 2) / Math.tan(hfov / 2) * 1.18 + maxR * 1.15
  distance = Math.max(distance, 7.5)
  flyCamera(
    new THREE.Vector3(0, maxR * 0.14 + 0.25, distance),
    new THREE.Vector3(0, 0, 0),
    immediate ? 0 : 1.15
  )
}

function updateCompareLabels() {
  if (state.mode !== 'compare' || !state.compareItems.length) return
  const width = window.innerWidth
  const height = window.innerHeight
  const stagger = width < 760 ? 17 : 13
  const vector = new THREE.Vector3()
  for (const item of state.compareItems) {
    vector.set(item.x, -item.radius - 0.08, 0)
    vector.project(camera)
    if (vector.z > 1 || vector.z < -1) {
      item.el.style.opacity = '0'
      continue
    }
    const x = (vector.x * 0.5 + 0.5) * width
    const sy = (-vector.y * 0.5 + 0.5) * height + (item.index % 3) * stagger
    if (x < -80 || x > width + 80 || sy < -40 || sy > height + 40) {
      item.el.style.opacity = '0'
      continue
    }
    item.el.style.left = `${x}px`
    item.el.style.top = `${sy}px`
    item.el.style.opacity = '1'
  }
}

/* ── Duel mode ───────────────────────────────────────────────────── */

function duelLayout() {
  return camera.aspect < 1.05 ? 'portrait' : 'desktop'
}

function saveBest() {
  try { localStorage.setItem('cosmic-duel-best', String(state.duel.best)) } catch { /* noop */ }
}

function updateDuelHud() {
  const d = state.duel
  dom.duelRound.textContent = d.round
  dom.duelScore.textContent = d.score
  dom.duelStreak.textContent = d.streak
  dom.duelBest.textContent = d.best
}

function pickDuelPair() {
  const pool = DUEL_POOL
  let a, b, tries = 0
  do {
    a = pool[Math.floor(Math.random() * pool.length)]
    b = pool[Math.floor(Math.random() * pool.length)]
    tries++
  } while (
    tries < 120 && (
      a.id === b.id ||
      a.diameter === b.diameter ||
      (state.duel.lastIds.includes(a.id) && state.duel.lastIds.includes(b.id))
    )
  )
  state.duel.lastIds = [a.id, b.id]
  return [a, b]
}

function layoutDuelBodies() {
  const d = state.duel
  if (!d.bodies.length) return
  const layout = duelLayout()
  const [a, b] = d.bodies
  if (layout === 'portrait') {
    a.position.set(0, 1.45, 0)
    b.position.set(0, -2.5, 0)
  } else {
    a.position.set(-2.75, 0, 0)
    b.position.set(2.75, 0, 0)
  }
}

function frameDuel(immediate = false) {
  const portrait = duelLayout() === 'portrait'
  const halfW = 4.55
  const halfH = 4.9
  const vfov = THREE.MathUtils.degToRad(camera.fov)
  let distance
  if (portrait) distance = halfH / Math.tan(vfov / 2) * 1.12
  else distance = halfW / (Math.tan(vfov / 2) * camera.aspect) * 1.1
  distance = Math.max(distance, 6.6)
  flyCamera(new THREE.Vector3(0, 0, distance), new THREE.Vector3(0, 0, 0), immediate ? 0 : 1.05)
}

function startDuelRound() {
  const d = state.duel
  d.round += 1
  const [a, b] = pickDuelPair()
  d.pair = [a, b]
  d.answered = false
  d.active = true
  d.timeLeft = 15
  d.bodies = []
  clearGroup(duelGroup)

  const bodyA = buildBody(a, 1.2, { quality: 'duel', texSize: 512 })
  const bodyB = buildBody(b, 1.2, { quality: 'duel', texSize: 512 })
  d.bodies = [bodyA, bodyB]
  duelGroup.add(bodyA, bodyB)

  // Soft coloured halo behind each contender.
  const haloA = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture, color: new THREE.Color(a.color), transparent: true,
    opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false
  }))
  haloA.scale.setScalar(4.2)
  haloA.position.z = -0.8
  bodyA.add(haloA)
  const haloB = haloA.clone()
  haloB.material = haloA.material.clone()
  haloB.material.color = new THREE.Color(b.color)
  bodyB.add(haloB)

  layoutDuelBodies()

  dom.duelAName.textContent = a.name
  dom.duelBName.textContent = b.name
  dom.duelResult.hidden = true
  dom.duelPickA.disabled = false
  dom.duelPickB.disabled = false
  dom.duelPickA.classList.remove('correct', 'wrong')
  dom.duelPickB.classList.remove('correct', 'wrong')
  dom.duelTimer.classList.remove('low')
  dom.duelTimerFill.style.width = '100%'
  updateDuelHud()
  frameDuel(false)
}

function answerDuel(pick) {
  const d = state.duel
  if (!d.active || d.answered || !d.pair) return
  d.answered = true
  d.active = false
  const [a, b] = d.pair
  const winner = a.diameter > b.diameter ? a : b
  const loser = winner === a ? b : a
  const correct = pick === 'a' ? a.diameter > b.diameter : pick === 'b' ? b.diameter > a.diameter : false
  const ratio = winner.diameter / loser.diameter

  if (correct) {
    const bonus = Math.min(d.streak, 10) * 2
    d.score += 10 + bonus
    d.streak += 1
    if (d.score > d.best) {
      d.best = d.score
      saveBest()
    }
    audio.correct()
  } else {
    d.streak = 0
    audio.wrong()
  }

  dom.duelPickA.disabled = true
  dom.duelPickB.disabled = true
  const pickButton = pick === 'a' ? dom.duelPickA : dom.duelPickB
  const correctButton = a.diameter > b.diameter ? dom.duelPickA : dom.duelPickB
  correctButton.classList.add('correct')
  if (pick && !correct) pickButton.classList.add('wrong')

  dom.duelResult.classList.remove('correct', 'wrong')
  dom.duelResult.classList.add(correct ? 'correct' : 'wrong')
  dom.duelResultKicker.textContent = pick === null ? 'Time’s up' : correct ? 'Correct' : 'Not quite'
  dom.duelResultTitle.textContent = `${winner.name} is larger`
  dom.duelResultText.textContent =
    `${winner.name} is ${ratio >= 10 ? ratio.toFixed(0) : ratio.toFixed(2)}× wider than ${loser.name}. ` +
    `${a.name}: ${formatDiameter(a.diameter)} · ${b.name}: ${formatDiameter(b.diameter)}.`
  dom.duelResult.hidden = false
  updateDuelHud()
}

function nextDuelRound() {
  if (!state.duel.answered) return
  audio.click()
  startDuelRound()
}

function updateDuelTags() {
  if (state.mode !== 'duel' || state.duel.bodies.length < 2) return
  const portrait = duelLayout() === 'portrait'
  const width = window.innerWidth
  const height = window.innerHeight
  const vector = new THREE.Vector3()
  state.duel.bodies.forEach((body, index) => {
    vector.set(
      body.position.x + (portrait ? -1.62 : 0),
      body.position.y + (portrait ? 0 : 1.68),
      0
    )
    vector.project(camera)
    const x = (vector.x * 0.5 + 0.5) * width
    const y = (-vector.y * 0.5 + 0.5) * height
    const tag = index === 0 ? dom.duelTagA : dom.duelTagB
    tag.style.left = `${x}px`
    tag.style.top = `${y}px`
    tag.style.opacity = vector.z > 1 ? '0' : '1'
  })
}

/* ── Mode switching ──────────────────────────────────────────────── */

function setMode(mode, opts = {}) {
  state.mode = mode
  dom.modeButtons.forEach(button => button.classList.toggle('active', button.dataset.mode === mode))
  dom.compareUI.hidden = mode !== 'compare'
  dom.duelUI.hidden = mode !== 'duel'
  dom.catalog.hidden = mode !== 'sandbox'
  dom.info.hidden = mode !== 'sandbox'
  dom.stageCaption.hidden = mode !== 'sandbox'
  dom.hintChip.hidden = mode !== 'sandbox'
  stageGroup.visible = mode === 'sandbox'
  compareGroup.visible = mode === 'compare'
  duelGroup.visible = mode === 'duel'
  if (mode !== 'sandbox') dom.catalog.classList.remove('open')

  if (mode === 'compare') {
    buildCompare()
  } else if (mode === 'duel') {
    if (!state.duel.pair) startDuelRound()
    else {
      layoutDuelBodies()
      frameDuel(false)
      updateDuelHud()
    }
  } else if (mode === 'sandbox') {
    if (currentStageBody && !opts.skipFrame) {
      frameStage(currentStageBody.userData.obj, state.stageRadius, false)
    }
  }
}

function openCompare(setKey, collectionObj) {
  state.compareSet = setKey
  if (collectionObj) state.selectedId = collectionObj.id
  setMode('compare')
  updateCompareSelection()
}

/* ── Tour ────────────────────────────────────────────────────────── */

let tourTimer = null

function tourList() {
  return TOUR_IDS.filter(id => BY_ID.get(id)?.category !== 'collection')
}

function startTour() {
  if (state.tour) return stopTour()
  state.tour = true
  state.tourIndex = 0
  dom.tourBanner.hidden = false
  dom.tourBtn.classList.add('active')
  tourStep()
}

function tourStep() {
  if (!state.tour) return
  const list = tourList()
  const id = list[state.tourIndex % list.length]
  const obj = BY_ID.get(id)
  selectObject(id, { fromTour: true, silent: true })
  dom.tourName.textContent = obj.name
  dom.tourProgress.style.width = `${((state.tourIndex + 1) / list.length) * 100}%`
  state.tourIndex += 1
  tourTimer = setTimeout(tourStep, 6500)
}

function stopTour() {
  state.tour = false
  clearTimeout(tourTimer)
  dom.tourBanner.hidden = true
  dom.tourBtn.classList.remove('active')
}

/* ── Sound ───────────────────────────────────────────────────────── */

class AudioEngine {
  constructor() {
    this.ctx = null
    this.master = null
    this.enabled = false
    this.ambientNodes = []
  }

  async enable() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext
      if (!Ctx) return false
      this.ctx = new Ctx()
      this.master = this.ctx.createGain()
      this.master.gain.value = 0.0001
      this.master.connect(this.ctx.destination)
      this.buildAmbient()
    }
    await this.ctx.resume()
    this.enabled = true
    this.master.gain.setTargetAtTime(0.55, this.ctx.currentTime, 0.6)
    return true
  }

  disable() {
    this.enabled = false
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.25)
    }
  }

  buildAmbient() {
    const ctx = this.ctx
    const bus = ctx.createGain()
    bus.gain.value = 0.055
    bus.connect(this.master)

    const frequencies = [55, 82.41, 110.02]
    frequencies.forEach((frequency, index) => {
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.value = frequency
      const gain = ctx.createGain()
      gain.gain.value = index === 0 ? 0.5 : 0.18
      const lfo = ctx.createOscillator()
      lfo.frequency.value = 0.04 + index * 0.017
      const lfoGain = ctx.createGain()
      lfoGain.gain.value = 0.12
      lfo.connect(lfoGain).connect(gain.gain)
      osc.connect(gain).connect(bus)
      osc.start()
      lfo.start()
      this.ambientNodes.push(osc, lfo)
    })

    const length = ctx.sampleRate * 4
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    let last = 0
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1
      last = last * 0.985 + white * 0.015
      data[i] = last * 3.2
    }
    const noise = ctx.createBufferSource()
    noise.buffer = buffer
    noise.loop = true
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 420
    const noiseGain = ctx.createGain()
    noiseGain.gain.value = 0.16
    noise.connect(filter).connect(noiseGain).connect(bus)
    noise.start()
    this.ambientNodes.push(noise)
  }

  blip(frequency, duration, type = 'sine', volume = 0.055, delay = 0) {
    if (!this.enabled || !this.ctx) return
    const t0 = this.ctx.currentTime + delay
    const osc = this.ctx.createOscillator()
    const gain = this.ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(frequency, t0)
    gain.gain.setValueAtTime(0.0001, t0)
    gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration)
    osc.connect(gain).connect(this.master)
    osc.start(t0)
    osc.stop(t0 + duration + 0.02)
  }

  click() {
    this.blip(680, 0.11, 'sine', 0.04)
    this.blip(1020, 0.07, 'sine', 0.02, 0.03)
  }

  correct() {
    this.blip(523.25, 0.18, 'triangle', 0.05)
    this.blip(659.25, 0.22, 'triangle', 0.045, 0.08)
    this.blip(783.99, 0.34, 'triangle', 0.04, 0.16)
  }

  wrong() {
    this.blip(190, 0.22, 'sawtooth', 0.035)
    this.blip(126, 0.36, 'sawtooth', 0.03, 0.07)
  }
}

const audio = new AudioEngine()

/* ── UI wiring ───────────────────────────────────────────────────── */

function showToast(message, duration = 2200) {
  dom.toast.textContent = message
  dom.toast.classList.add('show')
  clearTimeout(showToast.timer)
  showToast.timer = setTimeout(() => dom.toast.classList.remove('show'), duration)
}

function updateSoundButton() {
  dom.soundBtn.classList.toggle('active', audio.enabled)
  dom.soundBtn.setAttribute('aria-label', audio.enabled ? 'Disable sound' : 'Enable sound')
  dom.soundBtn.title = audio.enabled ? 'Sound on' : 'Sound off'
}

dom.modeButtons.forEach(button => {
  button.addEventListener('click', () => {
    const mode = button.dataset.mode
    if (mode === 'sandbox') {
      if (!currentStageBody && state.selectedId) selectObject(state.selectedId)
      setMode('sandbox')
      audio.click()
    } else if (mode === 'compare') {
      openCompare(state.compareSet)
      audio.click()
    } else if (mode === 'duel') {
      setMode('duel')
      audio.click()
    }
  })
})

dom.tabs.addEventListener('click', event => {
  const button = event.target.closest('.tab')
  if (!button) return
  state.catalogTab = button.dataset.tab
  renderTabs()
  renderCatalog()
  audio.click()
})

dom.catalogList.addEventListener('click', event => {
  const button = event.target.closest('.body-btn')
  if (!button) return
  selectObject(button.dataset.id)
})

dom.search.addEventListener('input', () => {
  state.search = dom.search.value
  renderCatalog()
})

dom.catalogToggle.addEventListener('click', () => {
  if (state.mode !== 'sandbox') setMode('sandbox')
  dom.catalog.hidden = false
  dom.catalog.classList.toggle('open')
  audio.click()
})

dom.catalogClose.addEventListener('click', () => {
  dom.catalog.classList.remove('open')
})

dom.infoHide.addEventListener('click', event => {
  event.stopPropagation()
  dom.info.classList.toggle('collapsed')
})

dom.info.addEventListener('click', event => {
  if (isMobile() && dom.info.classList.contains('collapsed') && !event.target.closest('button')) {
    dom.info.classList.remove('collapsed')
  }
})

dom.infoCompare.addEventListener('click', () => {
  const obj = BY_ID.get(state.selectedId)
  if (!obj) return
  const setKey =
    obj.category === 'planet' ? 'planets' :
    obj.category === 'star' ? 'stars' :
    obj.category === 'giant' ? 'giants' :
    obj.category === 'exoplanet' ? 'exoplanets' :
    obj.category === 'moon' ? 'moons' : 'small'
  openCompare(setKey)
  audio.click()
})

dom.compareChips.innerHTML = Object.entries(COMPARE_SETS).map(([key, set]) => `
  <button class="chip${key === state.compareSet ? ' active' : ''}" data-set="${key}" type="button">${set.label}</button>
`).join('')

dom.compareChips.addEventListener('click', event => {
  const chip = event.target.closest('.chip')
  if (!chip) return
  state.compareSet = chip.dataset.set
  buildCompare()
  audio.click()
})

dom.scaleToggle.addEventListener('click', () => {
  state.scaleMode = state.scaleMode === 'log' ? 'true' : 'log'
  buildCompare()
  showToast(state.scaleMode === 'log' ? 'Logarithmic scale' : 'True linear scale')
  audio.click()
})

dom.duelPickA.addEventListener('click', () => answerDuel('a'))
dom.duelPickB.addEventListener('click', () => answerDuel('b'))
dom.duelNext.addEventListener('click', nextDuelRound)

dom.tourBtn.addEventListener('click', () => {
  startTour()
  audio.click()
})
dom.tourStop.addEventListener('click', () => {
  stopTour()
  audio.click()
})

dom.soundBtn.addEventListener('click', async () => {
  if (audio.enabled) {
    audio.disable()
    updateSoundButton()
    showToast('Sound off')
  } else {
    const ok = await audio.enable()
    updateSoundButton()
    showToast(ok ? 'Ambient sound on' : 'Audio unavailable')
  }
})

dom.fullscreenBtn.addEventListener('click', async () => {
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen()
    else await document.exitFullscreen()
  } catch {
    showToast('Fullscreen unavailable')
  }
})

renderer.domElement.addEventListener('pointerdown', () => {
  if (camTween) {
    camTween = null
    controls.enabled = true
  }
  dom.hintChip.classList.add('gone')
  if (dom.catalog.classList.contains('open')) dom.catalog.classList.remove('open')
})

window.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    dom.catalog.classList.remove('open')
    if (state.tour) stopTour()
    return
  }
  if (state.mode === 'duel' && (event.key === 'Enter' || event.key === ' ')) {
    if (state.duel.answered) {
      event.preventDefault()
      nextDuelRound()
    }
    return
  }
  if (event.key === '1') { setMode('sandbox'); return }
  if (event.key === '2') { openCompare(state.compareSet); return }
  if (event.key === '3') { setMode('duel'); return }
  if (state.mode !== 'sandbox') return
  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
    const list = allObjects()
    const index = list.findIndex(o => o.id === state.selectedId)
    const delta = event.key === 'ArrowRight' ? 1 : -1
    const next = list[(index + delta + list.length) % list.length]
    selectObject(next.id)
  }
})

window.addEventListener('resize', () => {
  const width = window.innerWidth
  const height = window.innerHeight
  camera.aspect = width / height
  camera.updateProjectionMatrix()
  renderer.setSize(width, height)
  composer.setSize(width, height)
  starMaterials.forEach(material => {
    if (material.uniforms?.uPixelRatio) material.uniforms.uPixelRatio.value = renderer.getPixelRatio()
  })
  if (state.mode === 'compare') frameCompare(true)
  if (state.mode === 'duel') {
    layoutDuelBodies()
    frameDuel(true)
  }
  if (state.mode === 'sandbox' && currentStageBody) {
    frameStage(currentStageBody.userData.obj, state.stageRadius, true)
  }
})

/* ── Animation loop ──────────────────────────────────────────────── */

const clock = new THREE.Clock()
const compareVector = new THREE.Vector3()

function animate() {
  requestAnimationFrame(animate)
  const dt = Math.min(clock.getDelta(), 0.05)
  const time = clock.elapsedTime

  updateCameraTween(dt)
  controls.update()

  starMaterials.forEach(material => {
    if (material.uniforms?.uTime) material.uniforms.uTime.value = time
  })

  const spinBodies = (group) => {
    group.children.forEach(child => {
      const data = child.userData
      if (data?.spin) {
        data.spin.rotation.y += dt * (data.spinSpeed || 0.08)
        if (data.clouds) data.clouds.rotation.y += dt * (data.cloudSpeed || 0.015)
      }
    })
  }
  spinBodies(stageGroup)
  spinBodies(compareGroup)
  spinBodies(duelGroup)

  if (state.mode === 'compare') updateCompareLabels()
  if (state.mode === 'duel') {
    updateDuelTags()
    if (state.duel.active && !state.duel.answered) {
      state.duel.timeLeft = Math.max(0, state.duel.timeLeft - dt)
      const pct = (state.duel.timeLeft / 15) * 100
      dom.duelTimerFill.style.width = `${pct}%`
      dom.duelTimer.classList.toggle('low', state.duel.timeLeft <= 5)
      if (state.duel.timeLeft <= 0) answerDuel(null)
    }
  }

  composer.render()
}

/* ── Boot ────────────────────────────────────────────────────────── */

function boot() {
  renderTabs()
  renderCatalog()
  updateSoundButton()
  updateDuelHud()
  dom.duelBest.textContent = state.duel.best

  if (isMobile()) dom.info.classList.add('collapsed')

  camera.position.set(0, 3.6, 19)
  selectObject('earth', { immediate: false, silent: true })
  animate()

  requestAnimationFrame(() => requestAnimationFrame(() => {
    dom.loading.classList.add('hidden')
  }))

  // A tiny delay keeps the intro flight legible after the loader fades.
  setTimeout(() => {
    if (state.selectedId === 'earth' && state.mode === 'sandbox') {
      const earth = BY_ID.get('earth')
      frameStage(earth, state.stageRadius, false)
    }
  }, 380)
}

boot()
