import * as THREE from '../vendor/three.module.js'
import {
  paint, mergeGeos, box, cyl, sphere, facadeBox, gableRoof,
  streetTreeGeo, palmGeo, lampGeo, trafficLightGeo, benchGeo, hydrantGeo, umbrellaGeo,
  carParts,
} from './geo.js'
import {
  asphaltTexture, sidewalkTexture, grassTexture, sandTexture, lotTexture, woodTexture,
  officeTexture, glassTexture, residentialTexture, shopTexture,
  cloudTexture, glowTexture, foamTexture, adTexture, signTexture, mulberry32,
} from './textures.js'

export const GRID = 13
export const PITCH = 116
export const ROAD_W = 20
export const BLOCK_W = 96
export const CITY_HALF = (GRID * PITCH + ROAD_W) / 2
// The beach strip keeps the same width it always had, shifted out with the
// larger island. All beach-side authoring below goes through B().
export const BEACH_OFFSET = CITY_HALF - 532
export const BEACH_END = CITY_HALF + 228
export const B = (x) => x + BEACH_OFFSET
export const roadAt = (i) => (i - GRID / 2) * PITCH
export const blockCenter = (b) => (b - GRID / 2) * PITCH + PITCH / 2
export const SUN_DIR = new THREE.Vector3(0.52, 0.63, 0.58).normalize()

const PALETTES = {
  downtown: [0xb9c6d2, 0xa8b8c8, 0xcdd5dc, 0x9fb0bf, 0xd8d2c4, 0xbfc7ce, 0x8fa3b5],
  commercial: [0xd6c3a5, 0xc9b393, 0xbfc7c2, 0xd8cfc0, 0xb5a892, 0xc2b8ae, 0xa8b1b6],
  residential: [0xd9c7a7, 0xc8d3c4, 0xd8b8a8, 0xb9c6d6, 0xe2d6bd, 0xc7b6c9, 0xd3c2b0],
  industrial: [0x9aa0a2, 0x8d9294, 0xa7a291, 0x8a8f86],
  beach: [0xe4d8c4, 0xd9cfc2, 0xcfd8dc, 0xe0cdb4],
}

function uvBox(w, h, d, tile = 6) {
  const g = new THREE.BoxGeometry(w, h, d)
  const pos = g.getAttribute('position')
  const nor = g.getAttribute('normal')
  const uv = g.getAttribute('uv')
  for (let i = 0; i < pos.count; i++) {
    const nx = nor.getX(i), ny = nor.getY(i), nz = nor.getZ(i)
    const px = pos.getX(i), py = pos.getY(i) + h / 2, pz = pos.getZ(i)
    let u, v
    if (Math.abs(nx) > 0.5) { u = pz / tile; v = py / tile }
    else if (Math.abs(nz) > 0.5) { u = px / tile; v = py / tile }
    else { u = px / tile; v = pz / tile }
    uv.setXY(i, u, v)
  }
  return g
}

function groundPlane(w, d, x, z, y, tile) {
  const g = new THREE.PlaneGeometry(w, d)
  g.rotateX(-Math.PI / 2)
  const uv = g.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / tile, uv.getY(i) * d / tile)
  g.translate(x, y, z)
  return g
}

function flatRect(w, d, x, z, y, color) {
  const g = new THREE.PlaneGeometry(w, d)
  g.rotateX(-Math.PI / 2)
  paint(g, color)
  g.translate(x, y, z)
  return g
}

export function buildWorld(scene, renderer) {
  const rng = mulberry32(90210)
  const colliders = []
  const blockTypes = []
  const paths = []
  const parkedCars = []
  const facade = { office: [], glass: [], residential: [] }
  const detail = { roof: [], trim: [], metal: [], awning: [], shop: [] }
  const lots = { grass: [], concrete: [], sand: [], wood: [] }
  const sidewalks = []
  const roads = []
  const markYellow = []
  const markWhite = []
  const signMeshes = []
  const treeSpots = []
  const palmSpots = []
  const lampSpots = []
  const signalSpots = []
  const benchSpots = []
  const hydrantSpots = []
  const umbrellas = []
  const towels = []
  const doors = []
  const boats = []
  const nightLights = []
  const litWindows = []

  const rand = (a, b) => a + rng() * (b - a)
  const pick = (arr) => arr[Math.floor(rng() * arr.length)]
  const addCollider = (x, z, w, d, top = 30) => colliders.push({ x1: x - w / 2, x2: x + w / 2, z1: z - d / 2, z2: z + d / 2, top })

  /* ================================================================ */
  /*  SKY, LIGHT, OCEAN                                               */
  /* ================================================================ */
  scene.background = new THREE.Color(0xb9d6ea)
  scene.fog = new THREE.Fog(0xc3dcec, 420, 2300)

  const skyGeo = new THREE.SphereGeometry(4200, 32, 20)
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uSun: { value: SUN_DIR.clone() },
      uTop: { value: new THREE.Color(0x2a6fc4) },
      uMid: { value: new THREE.Color(0x7fb6e4) },
      uHorizon: { value: new THREE.Color(0xd7e8f3) },
    },
    vertexShader: `
      varying vec3 vWorld;
      void main(){
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uSun; uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHorizon;
      varying vec3 vWorld;
      void main(){
        vec3 dir = normalize(vWorld - cameraPosition);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.22, h));
        col = mix(col, uTop, smoothstep(0.18, 0.85, h));
        float sd = max(dot(dir, uSun), 0.0);
        float disc = smoothstep(0.9992, 0.99965, sd);
        float glow = pow(sd, 18.0) * 0.55 + pow(sd, 90.0) * 0.7;
        col += vec3(1.0, 0.93, 0.76) * glow;
        col += vec3(1.0, 0.97, 0.88) * disc * 3.0;
        // horizon warm haze
        col = mix(col, vec3(0.94, 0.93, 0.87), pow(1.0 - h, 18.0) * 0.5);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
  const sky = new THREE.Mesh(skyGeo, skyMat)
  sky.frustumCulled = false
  scene.add(sky)

  // sun glow sprites
  const glowTex = glowTexture()
  const sunGroup = new THREE.Group()
  for (const [scale, opacity] of [[1150, 0.55], [420, 0.85], [130, 1]]) {
    const m = new THREE.SpriteMaterial({
      map: glowTex, transparent: true, opacity, blending: THREE.AdditiveBlending,
      depthWrite: false, depthTest: true, fog: false,
    })
    const s = new THREE.Sprite(m)
    s.scale.setScalar(scale)
    sunGroup.add(s)
  }
  sunGroup.position.copy(SUN_DIR).multiplyScalar(3200)
  sunGroup.renderOrder = 2
  scene.add(sunGroup)

  // environment reflections
  try {
    const pmrem = new THREE.PMREMGenerator(renderer)
    const envScene = new THREE.Scene()
    envScene.add(new THREE.Mesh(new THREE.SphereGeometry(500, 24, 16), skyMat.clone()))
    const rt = pmrem.fromScene(envScene, 0.02)
    scene.environment = rt.texture
    pmrem.dispose()
  } catch (e) { /* non-fatal */ }

  const hemi = new THREE.HemisphereLight(0xa9cff0, 0x6f6754, 1.08)
  scene.add(hemi)
  const sun = new THREE.DirectionalLight(0xfff0d2, 3.3)
  sun.position.copy(SUN_DIR).multiplyScalar(300)
  sun.castShadow = true
  const shadowSize = (window.innerWidth < 820 || matchMedia('(pointer: coarse)').matches) ? 1024 : 2048
  sun.shadow.mapSize.set(shadowSize, shadowSize)
  sun.shadow.camera.near = 20
  sun.shadow.camera.far = 900
  sun.shadow.camera.left = -130
  sun.shadow.camera.right = 130
  sun.shadow.camera.top = 130
  sun.shadow.camera.bottom = -130
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 0.35
  scene.add(sun)
  scene.add(sun.target)
  const fill = new THREE.DirectionalLight(0xbfd8ee, 0.85)
  fill.position.set(-300, 160, -400)
  scene.add(fill)
  // warm bounce from the beach side keeps character backs and car paint readable
  const bounce = new THREE.DirectionalLight(0xffe3bd, 0.42)
  bounce.position.set(-240, 70, 360)
  scene.add(bounce)

  /* ---------------- ocean ---------------- */
  const waterMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSun: { value: SUN_DIR.clone() },
      uDeep: { value: new THREE.Color(0x0a4d68) },
      uShallow: { value: new THREE.Color(0x2f9ab0) },
    },
    vertexShader: `
      varying vec3 vWorld;
      void main(){
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime; uniform vec3 uSun; uniform vec3 uDeep; uniform vec3 uShallow;
      varying vec3 vWorld;
      void main(){
        float dist = length(vWorld.xz - cameraPosition.xz);
        vec3 col = mix(uShallow, uDeep, smoothstep(30.0, 1100.0, dist));
        float w1 = sin(vWorld.x * 0.21 + uTime * 1.1) * sin(vWorld.z * 0.17 - uTime * 0.9);
        float w2 = sin(vWorld.x * 0.85 - uTime * 2.2 + sin(vWorld.z * 0.35 + uTime * 0.6));
        float w3 = sin(vWorld.z * 1.35 + uTime * 2.8 + sin(vWorld.x * 0.5));
        float glint = smoothstep(0.72, 1.0, w2 * 0.5 + 0.5) * smoothstep(0.6, 1.0, w3 * 0.5 + 0.5);
        col += vec3(0.75, 0.88, 0.92) * glint * 0.55;
        col += vec3(0.35, 0.6, 0.7) * w1 * 0.08;
        col = mix(col, vec3(0.62, 0.78, 0.88), smoothstep(500.0, 3200.0, dist) * 0.65);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
  const water = new THREE.Mesh(new THREE.PlaneGeometry(8000, 8000, 1, 1), waterMat)
  water.rotation.x = -Math.PI / 2
  water.position.y = -0.75
  scene.add(water)

  // shoreline foam
  const foamTex = foamTexture()
  foamTex.repeat.set(8, 1)
  const foam = new THREE.Mesh(
    new THREE.PlaneGeometry(12, CITY_HALF * 2 + 400),
    new THREE.MeshBasicMaterial({ map: foamTex, transparent: true, opacity: 0.75, depthWrite: false })
  )
  foam.rotation.x = -Math.PI / 2
  foam.position.set(BEACH_END + 1, 0.04, 0)
  scene.add(foam)

  // distant hills across the water
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x7e93a0, roughness: 1, metalness: 0 })
  for (let i = 0; i < 12; i++) {
    const a = rand(Math.PI * 0.55, Math.PI * 1.45)
    const r = rand(2100, 3000)
    const h = rand(90, 260)
    const g = new THREE.SphereGeometry(1, 12, 8)
    g.scale(rand(260, 620), h, rand(260, 620))
    const m = new THREE.Mesh(g, hillMat)
    m.position.set(Math.cos(a) * r, -20, Math.sin(a) * r)
    scene.add(m)
  }

  /* ---------------- clouds ---------------- */
  const cloudPts = []
  const cloudSizes = []
  const cloudTints = []
  const cloudAlpha = []
  const cloudRng = mulberry32(4242)
  function addCloudCluster(cx, cz, cy, spread, count, puffMin, puffMax, tintBottom) {
    for (let i = 0; i < count; i++) {
      const a = cloudRng() * Math.PI * 2
      const r = Math.sqrt(cloudRng()) * spread
      const x = cx + Math.cos(a) * r
      const z = cz + Math.sin(a) * r
      const y = cy + (cloudRng() - 0.35) * spread * 0.32
      cloudPts.push(x, y, z)
      cloudSizes.push(puffMin + cloudRng() * (puffMax - puffMin))
      const b = cloudRng()
      const v = tintBottom ? 0.90 + b * 0.1 : 0.97 + b * 0.03
      cloudTints.push(v, v + 0.008, v + 0.02)
      cloudAlpha.push(0.5 + cloudRng() * 0.45)
    }
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + cloudRng() * 0.4
    const r = 420 + cloudRng() * 1700
    addCloudCluster(Math.cos(a) * r, Math.sin(a) * r, 260 + cloudRng() * 180, 55 + cloudRng() * 60, 12 + Math.floor(cloudRng() * 8), 55, 130, false)
  }
  // three big superclusters
  addCloudCluster(-900, -1200, 430, 310, 48, 95, 195, false)
  addCloudCluster(1300, -400, 380, 280, 44, 85, 175, false)
  addCloudCluster(-200, 1500, 470, 320, 46, 95, 200, false)

  const cloudGeo = new THREE.BufferGeometry()
  cloudGeo.setAttribute('position', new THREE.Float32BufferAttribute(cloudPts, 3))
  cloudGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(cloudSizes, 1))
  cloudGeo.setAttribute('aTint', new THREE.Float32BufferAttribute(cloudTints, 3))
  cloudGeo.setAttribute('aAlpha', new THREE.Float32BufferAttribute(cloudAlpha, 1))
  const cloudMat = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: cloudTexture() }, uFog: { value: new THREE.Color(0xc3dcec) } },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute float aSize; attribute vec3 aTint; attribute float aAlpha;
      varying vec3 vTint; varying float vAlpha;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(aSize * (700.0 / max(1.0, -mv.z)), 2.0, 340.0);
        gl_Position = projectionMatrix * mv;
        vTint = aTint; vAlpha = aAlpha;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap; uniform vec3 uFog;
      varying vec3 vTint; varying float vAlpha;
      void main(){
        vec4 t = texture2D(uMap, gl_PointCoord);
        if (t.a < 0.01) discard;
        vec3 col = mix(vTint, uFog, 0.10);
        gl_FragColor = vec4(col, t.a * vAlpha);
      }
    `,
  })
  const clouds = new THREE.Points(cloudGeo, cloudMat)
  clouds.frustumCulled = false
  scene.add(clouds)

  /* ================================================================ */
  /*  GROUND / ROADS                                                  */
  /* ================================================================ */
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(CITY_HALF * 2 + 4, 1.2, CITY_HALF * 2 + 4),
    new THREE.MeshStandardMaterial({ color: 0x3c3f42, roughness: 1 })
  )
  base.position.y = -0.6
  base.receiveShadow = true
  scene.add(base)

  // beach
  const beachGeo = groundPlane(BEACH_END - CITY_HALF, CITY_HALF * 2, (CITY_HALF + BEACH_END) / 2, 0, 0.03, 8)
  const beach = new THREE.Mesh(beachGeo, new THREE.MeshStandardMaterial({ map: sandTexture(), roughness: 1, color: 0xf0e3c2 }))
  beach.receiveShadow = true
  scene.add(beach)
  const beachBase = new THREE.Mesh(
    new THREE.BoxGeometry(BEACH_END - CITY_HALF, 1.4, CITY_HALF * 2),
    new THREE.MeshStandardMaterial({ color: 0xb9a173, roughness: 1 })
  )
  beachBase.position.set((CITY_HALF + BEACH_END) / 2, -0.68, 0)
  scene.add(beachBase)

  // seawall edges (west/north/south)
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x8e8c85, roughness: 0.95 })
  for (const [x, z, w, d] of [
    [-CITY_HALF - 0.6, 0, 1.2, CITY_HALF * 2],
    [0, -CITY_HALF - 0.6, CITY_HALF * 2, 1.2],
    [0, CITY_HALF + 0.6, CITY_HALF * 2, 1.2],
  ]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 1.8, d), wallMat)
    m.position.set(x, -0.2, z)
    m.receiveShadow = true
    scene.add(m)
  }

  // roads
  for (let i = 0; i <= GRID; i++) {
    const x = roadAt(i)
    roads.push(groundPlane(ROAD_W, CITY_HALF * 2, x, 0, 0.02, 12))
    roads.push(groundPlane(CITY_HALF * 2, ROAD_W, 0, x, 0.021, 12))
  }

  // centre lines + edge lines
  for (let i = 0; i <= GRID; i++) {
    const c = roadAt(i)
    for (let s = -CITY_HALF + 14; s < CITY_HALF - 14; s += 12) {
      markYellow.push(flatRect(0.34, 5, c, s, 0.045, 0xe8c53c))
      markYellow.push(flatRect(5, 0.34, s, c, 0.045, 0xe8c53c))
    }
    markWhite.push(flatRect(0.26, CITY_HALF * 2 - 20, c - 8.4, 0, 0.046, 0xdcdcd2))
    markWhite.push(flatRect(0.26, CITY_HALF * 2 - 20, c + 8.4, 0, 0.046, 0xdcdcd2))
    markWhite.push(flatRect(CITY_HALF * 2 - 20, 0.26, 0, c - 8.4, 0.046, 0xdcdcd2))
    markWhite.push(flatRect(CITY_HALF * 2 - 20, 0.26, 0, c + 8.4, 0.046, 0xdcdcd2))
  }
  // crosswalks + stop lines
  for (let i = 0; i <= GRID; i++) {
    for (let j = 0; j <= GRID; j++) {
      const cx = roadAt(i), cz = roadAt(j)
      for (let k = -4; k <= 4; k++) {
        const off = k * 2.15
        markWhite.push(flatRect(1.0, 3.0, cx + off, cz - 13.0, 0.047, 0xe6e6de))
        markWhite.push(flatRect(1.0, 3.0, cx + off, cz + 13.0, 0.047, 0xe6e6de))
        markWhite.push(flatRect(3.0, 1.0, cx - 13.0, cz + off, 0.047, 0xe6e6de))
        markWhite.push(flatRect(3.0, 1.0, cx + 13.0, cz + off, 0.047, 0xe6e6de))
      }
    }
  }

  /* ================================================================ */
  /*  BLOCK SURFACES                                                  */
  /* ================================================================ */
  const blockTypeAt = (bx, bz) => {
    const x = blockCenter(bx), z = blockCenter(bz)
    // signature districts and landmark lots
    if (bx === GRID - 1) return 'beach'
    if (bx === 9 && bz === 3) return 'burj'
    if (bx === 5 && bz === 9) return 'eiffel'
    if (bx === 8 && bz === 8) return 'hospital'
    if (bx === 7 && bz === 9) return 'mcdonalds'
    if (bx === 10 && bz === 7) return 'mcdonalds'
    if (bx === 1 && bz === 10) return 'poolcluster'
    if (bx === 2 && bz === 8) return 'housecluster'
    if (bx === 3 && bz === 6) return 'doorhouse'
    if (bx === 4 && bz === 9) return 'basement'
    if (bx === 6 && bz === 6) return 'park'
    if (bx === 6 && bz === 7) return 'pool'
    // broad zoning
    if (bx <= 3 && bz >= 6) return 'residential'
    if (bz >= GRID - 2) return 'industrial'
    const dx = x - blockCenter(9), dz = z - blockCenter(3)
    if (Math.sqrt(dx * dx + dz * dz) < 330) return 'downtown'
    return 'commercial'
  }

  for (let bx = 0; bx < GRID; bx++) {
    blockTypes[bx] = []
    for (let bz = 0; bz < GRID; bz++) {
      const type = blockTypeAt(bx, bz)
      blockTypes[bx][bz] = type
      const cx = blockCenter(bx), cz = blockCenter(bz)
      // sidewalk slab
      const slab = uvBox(BLOCK_W, 0.16, BLOCK_W, 6)
      slab.translate(cx, 0.08, cz)
      sidewalks.push(slab)
      // interior lot
      const lotMat = type === 'park' || type === 'residential' ? 'grass' : type === 'beach' ? 'sand' : 'concrete'
      lots[lotMat].push(groundPlane(BLOCK_W - 10, BLOCK_W - 10, cx, cz, 0.165, 8))

      const path = []
      const inset = 2.6
      path.push([cx - BLOCK_W / 2 + inset, cz - BLOCK_W / 2 + inset])
      path.push([cx + BLOCK_W / 2 - inset, cz - BLOCK_W / 2 + inset])
      path.push([cx + BLOCK_W / 2 - inset, cz + BLOCK_W / 2 - inset])
      path.push([cx - BLOCK_W / 2 + inset, cz + BLOCK_W / 2 - inset])
      paths.push({ points: path, type })

      if (type === 'park') buildPark(cx, cz, bx, bz)
      else if (type === 'landmark') buildLandmark(cx, cz)
      else if (type === 'residential') buildResidential(cx, cz)
      else if (type === 'industrial') buildIndustrial(cx, cz)
      else if (type === 'beach') buildBeachBlock(cx, cz)
      else if (type === 'burj') buildBurj(cx, cz)
      else if (type === 'eiffel') buildEiffel(cx, cz)
      else if (type === 'hospital') buildHospital(cx, cz)
      else if (type === 'mcdonalds') buildMcDonalds(cx, cz)
      else if (type === 'poolcluster') buildPoolCluster(cx, cz)
      else if (type === 'pool') buildPoolHouse(cx, cz)
      else if (type === 'housecluster') buildHouseCluster(cx, cz)
      else if (type === 'doorhouse') buildDoorHouse(cx, cz)
      else if (type === 'basement') buildBasementHouse(cx, cz)
      else buildCommercial(cx, cz, type, bx, bz)
    }
  }

  /* ---------------- district builders ---------------- */
  function addTower(x, z, w, d, h, style, color) {
    const tint = color ?? pick(PALETTES.downtown)
    const tile = style === 'glass' ? 12 : 13.6
    // stone plinth
    const plinthH = Math.min(7, h * 0.15)
    const plinth = facadeBox(w + 2.4, plinthH, d + 2.4, 0x8d8577, 8, 8)
    plinth.translate(x, plinthH / 2 + 0.16, z)
    facade.office.push(plinth)
    // main shaft (setbacks for tall)
    let y = plinthH
    const levels = h > 90 ? 3 : h > 40 ? 2 : 1
    let cw = w, cd = d
    for (let l = 0; l < levels; l++) {
      const lh = l === levels - 1 ? h - y : (h - plinthH) * (levels === 3 ? [0.55, 0.27][l] : 0.6)
      if (lh <= 0.5) break
      const g = facadeBox(cw, lh, cd, tint, tile, style === 'glass' ? 10.5 : 13.6)
      g.translate(x, y + lh / 2 + 0.16, z)
      ;(style === 'glass' ? facade.glass : facade.office).push(g)
      // parapet
      const cap = box(cw + 0.8, 0.55, cd + 0.8, 0x6e6a61, x, y + lh + 0.16, z)
      detail.roof.push(cap)
      // AC units
      if (rng() > 0.35) {
        const n = 1 + Math.floor(rng() * 3)
        for (let k = 0; k < n; k++) {
          const ax = x + rand(-cw / 2 + 2, cw / 2 - 2)
          const az = z + rand(-cd / 2 + 2, cd / 2 - 2)
          detail.metal.push(box(rand(2, 4), rand(1, 2.2), rand(2, 4), 0x9a9fa3, ax, y + lh + 0.7, az))
        }
      }
      y += lh
      if (l < levels - 1) { cw *= 0.78; cd *= 0.78 }
    }
    if (h > 120) {
      detail.metal.push(cyl(0.28, 0.55, 16, 6, 0x8a8f94, x, y + 8, z))
      detail.metal.push(sphere(0.8, 0xd23b30, x, y + 16.4, z, 6))
    }
    addCollider(x, z, w, d, h)
    // shopfronts + awning
    if (h > 12) {
      const aw = rand(4, 8)
      const side = Math.floor(rng() * 4)
      const dirs = [[0, -1], [0, 1], [-1, 0], [1, 0]]
      const [dx, dz] = dirs[side]
      const ax = x + dx * (w / 2 + 0.9)
      const az = z + dz * (d / 2 + 0.9)
      const awn = box(dx === 0 ? aw : 1.8, 0.22, dz === 0 ? aw : 1.8, pick([0xa8332c, 0x2e6b4a, 0x2b4d7a, 0x8a6b28]), ax, 3.6, az)
      detail.awning.push(awn)
    }
    // rooftop billboard
    if (h > 35 && rng() > 0.72) {
      addBillboard(x + rand(-w / 4, w / 4), z + rand(-d / 4, d / 4), y + 2, Math.floor(rng() * 6))
    }
  }

  function addBillboard(x, z, y, idx) {
    const w = 15, h = 7
    const frame = box(w + 1, h + 1, 0.35, 0x2b2f33, x, y + h / 2, z)
    detail.metal.push(frame)
    const plane = new THREE.PlaneGeometry(w, h)
    const mat = new THREE.MeshStandardMaterial({ map: adTexture(idx), roughness: 0.55, metalness: 0.05 })
    const mesh = new THREE.Mesh(plane, mat)
    mesh.position.set(x, y + h / 2, z + 0.2)
    signMeshes.push(mesh)
    const pole1 = box(0.3, y, 0.3, 0x4b4f52, x - w / 3, y / 2, z)
    const pole2 = box(0.3, y, 0.3, 0x4b4f52, x + w / 3, y / 2, z)
    detail.metal.push(pole1, pole2)
  }

  function addShopSign(x, z, ry) {
    const names = ['BROKER DELI', 'HOVE BEACH', 'PAWN SHOP', '24/7', 'LIQUOR', 'LAUNDROMAT', 'PIZZA', 'BAR']
    const texts = ['BROKER DELI', 'HOVE BEACH', 'PAWN', '24/7', 'LIQUOR', 'LAUNDRY', 'PIZZA', 'BAR']
    const idx = Math.floor(rng() * texts.length)
    const mat = new THREE.MeshStandardMaterial({
      map: signTexture(texts[idx], pick(['#171a1e', '#3a1d1a', '#1d2c24', '#242a3a']), pick(['#ffd66b', '#f2f2f2', '#ff9d5c', '#7fe3a1'])),
      roughness: 0.6,
    })
    const m = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.5), mat)
    m.position.set(x, 4.6, z)
    m.rotation.y = ry
    signMeshes.push(m)
  }

  function buildCommercial(cx, cz, type, bx, bz) {
    const downtown = type === 'downtown'
    const n = downtown ? 2 : (rng() > 0.55 ? 2 : 1)
    const slots = n === 1 ? [[0, 0]] : [[-22, 0], [22, 0]]
    for (let i = 0; i < n; i++) {
      const [ox, oz] = n === 2 ? (rng() > 0.5 ? [slots[i][0], slots[i][1]] : [slots[i][1], slots[i][0]]) : slots[0]
      const w = downtown ? rand(26, 36) : rand(24, 36)
      const d = downtown ? rand(26, 36) : rand(24, 36)
      const h = downtown ? rand(46, 168) : rand(13, 46)
      const style = downtown && rng() > 0.42 ? 'glass' : 'office'
      const x = cx + ox + rand(-2, 2)
      const z = cz + oz + rand(-2, 2)
      addTower(x, z, w, d, h, style)
      // low annex
      if (rng() > 0.6) {
        const ax = cx + (ox > 0 ? -30 : 30), az = cz + rand(-22, 22)
        const ah = rand(7, 14)
        const g = facadeBox(18, ah, 20, pick(PALETTES.commercial))
        g.translate(ax, ah / 2 + 0.16, az)
        facade.office.push(g)
        detail.roof.push(box(19, 0.6, 21, 0x6e6a61, ax, ah + 0.16, az))
        addCollider(ax, az, 18, 20, ah)
      }
    }
    // corner signs
    if (rng() > 0.45) addShopSign(cx + rand(-40, 40), cz + (rng() > 0.5 ? 44 : -44), rng() > 0.5 ? 0 : Math.PI)
  }

  function buildResidential(cx, cz) {
    for (let i = 0; i < 2; i++) {
      for (let j = 0; j < 2; j++) {
        const lx = cx + (i ? 21 : -21)
        const lz = cz + (j ? 21 : -21)
        addHouse(lx + rand(-1.5, 1.5), lz + rand(-1.5, 1.5), rng() > 0.5 ? 0 : Math.PI / 2)
      }
    }
  }

  function addHouse(x, z, ry) {
    const w = rand(12, 16), d = rand(10, 13), h = rand(4.4, 6.2)
    const color = pick(PALETTES.residential)
    const body = facadeBox(w, h, d, color, 10, 10)
    body.rotateY(ry)
    body.translate(x, h / 2 + 0.16, z)
    facade.residential.push(body)
    const roof = gableRoof(w + 1.6, d + 1.6, rand(2.6, 3.8), pick([0x6b5544, 0x4d4a48, 0x7a4c3d, 0x555b5e]), 0, 0, 0)
    if (ry) roof.rotateY(ry)
    roof.translate(x, h + 0.16, z)
    detail.roof.push(roof)
    // door
    const doorSide = ry ? 0 : 1
    if (doorSide) detail.trim.push(box(1.2, 2.2, 0.18, 0x4a3324, x, 1.26, z + d / 2 + 0.02))
    else detail.trim.push(box(0.18, 2.2, 1.2, 0x4a3324, x + w / 2 + 0.02, 1.26, z))
    addCollider(x, z, Math.max(w, d), Math.max(w, d) * 0.82, h + 3)
    // yard tree
    if (rng() > 0.3) treeSpots.push({ x: x + rand(-16, 16), z: z + rand(-16, 16), s: rand(0.8, 1.35) })
    // fence around lot
    if (rng() > 0.35) addFence(x, z, 36, 36)
    // driveway
    if (rng() > 0.5) {
      const dx = x + (rng() > 0.5 ? 12 : -12)
      lots.concrete.push(groundPlane(7, 14, dx, z + 17, 0.175, 6))
    }
  }

  function addFence(x, z, w, d) {
    const col = pick([0xd8d5cc, 0xb9b4a8, 0x8d7b62])
    const t = 0.14
    const half = w / 2
    for (let s = -half; s <= half; s += 1.5) {
      detail.trim.push(box(t, 1.15, t, col, x + s, 0.75, z - d / 2))
      detail.trim.push(box(t, 1.15, t, col, x + s, 0.75, z + d / 2))
      detail.trim.push(box(t, 1.15, t, col, x - w / 2, 0.75, z + s))
      detail.trim.push(box(t, 1.15, t, col, x + w / 2, 0.75, z + s))
    }
    detail.trim.push(box(w, 0.09, 0.12, col, x, 1.2, z - d / 2))
    detail.trim.push(box(w, 0.09, 0.12, col, x, 1.2, z + d / 2))
    detail.trim.push(box(0.12, 0.09, d, col, x - w / 2, 1.2, z))
    detail.trim.push(box(0.12, 0.09, d, col, x + w / 2, 1.2, z))
  }

  function buildIndustrial(cx, cz) {
    for (let i = 0; i < 2; i++) {
      const x = cx + (i ? 24 : -24)
      const w = rand(28, 36), d = rand(30, 42), h = rand(8, 13)
      const g = facadeBox(w, h, d, pick(PALETTES.industrial), 12, 8)
      g.translate(x, h / 2 + 0.16, cz + rand(-6, 6))
      facade.office.push(g)
      const z = cz + rand(-6, 6)
      detail.roof.push(box(w + 1, 0.5, d + 1, 0x6f7275, x, h + 0.16, z))
      // skylights
      for (let k = 0; k < 3; k++) {
        detail.metal.push(box(w * 0.7, 0.5, 2, 0x9fc7d8, x, h + 0.5, z - d / 4 + k * (d / 4)))
      }
      // loading doors
      for (let k = 0; k < 2; k++) {
        detail.trim.push(box(5, 5, 0.2, 0x4a4e52, x - 7 + k * 14, 2.6, z + d / 2 + 0.05))
      }
      addCollider(x, z, w, d, h)
    }
    // containers
    for (let k = 0; k < 5; k++) {
      const x = cx + rand(-30, 30), z = cz + rand(18, 34)
      if (Math.abs(x - cx) < 8) continue
      detail.metal.push(box(12, 2.6, 2.6, pick([0x9c3a2e, 0x2e5d8a, 0x3d7a4a, 0xb8842c]), x, 1.3, z))
    }
  }

  function buildBeachBlock(cx, cz) {
    // low art-deco hotels with balconies
    for (let i = 0; i < 2; i++) {
      const z = cz + (i ? 22 : -22)
      const x = cx + rand(-2, 2)
      const w = rand(24, 32), d = rand(20, 28), h = rand(14, 26)
      const tint = pick(PALETTES.beach)
      const g = facadeBox(w, h, d, tint, 12, 10)
      g.translate(x, h / 2 + 0.16, z)
      facade.office.push(g)
      detail.roof.push(box(w + 1, 0.7, d + 1, 0xd8d2c2, x, h + 0.16, z))
      // balconies facing the ocean (+x)
      for (let f = 1; f < Math.floor(h / 3.2); f++) {
        detail.trim.push(box(1.8, 0.22, d - 2, 0xe8e2d2, x + w / 2 + 0.7, 0.16 + f * 3.2, z))
      }
      addCollider(x, z, w, d, h)
      // pool
      if (rng() > 0.5) {
        const pool = flatRect(10, 6, x + w / 2 + 8, z + rand(-6, 6), 0.18, 0x3aa7bd)
        lots.concrete.push(pool)
      }
      palmSpots.push({ x: x + w / 2 + rand(3, 9), z: z + rand(-d / 2, d / 2), s: rand(0.9, 1.3) })
    }
    addShopSign(cx + rand(-30, 30), cz + 44, 0)
  }

  function buildLandmark(cx, cz) {
    const baseW = 46, baseH = 13
    const b = facadeBox(baseW, baseH, baseW, 0x8f8778, 8, 8)
    b.translate(cx, baseH / 2 + 0.16, cz)
    facade.office.push(b)
    const shaftW = 34
    const shaft = facadeBox(shaftW, 132, shaftW, 0xa9c3d6, 12, 10.5)
    shaft.translate(cx, 13 + 66 + 0.16, cz)
    facade.glass.push(shaft)
    // vertical fins
    for (const [ox, oz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      detail.metal.push(box(1.1, 132, 1.1, 0xc9d6de, cx + ox * (shaftW / 2 - 0.2), 79, cz + oz * (shaftW / 2 - 0.2)))
    }
    const midW = 26
    const mid = facadeBox(midW, 46, midW, 0xb9cfdd, 11, 10.5)
    mid.translate(cx, 145 + 23 + 0.16, cz)
    facade.glass.push(mid)
    const crown = facadeBox(17, 20, 17, 0xd6d2c6, 9, 9)
    crown.translate(cx, 191 + 10 + 0.16, cz)
    facade.office.push(crown)
    detail.roof.push(box(midW + 1.2, 0.8, midW + 1.2, 0x6f6b62, cx, 191.6, cz))
    detail.roof.push(box(18, 0.7, 18, 0x6f6b62, cx, 211.6, cz))
    // spire
    detail.metal.push(cyl(0.35, 1.6, 38, 8, 0x9aa4ab, cx, 230, cz))
    detail.metal.push(sphere(1.2, 0xd63a30, cx, 249.4, cz, 8))
    detail.metal.push(box(4, 0.5, 0.5, 0x9aa4ab, cx, 245, cz))
    addCollider(cx, cz, baseW, baseW, 220)
    // plaza ring
    lots.concrete.push(groundPlane(84, 84, cx, cz, 0.168, 8))
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      treeSpots.push({ x: cx + Math.cos(a) * 38, z: cz + Math.sin(a) * 38, s: 0.95 })
    }
  }

  /* ---------------- signature landmarks ---------------- */
  function buildBurj(cx, cz) {
    lots.concrete.push(groundPlane(88, 88, cx, cz, 0.168, 8))
    const baseW = 52, baseH = 16
    const base = facadeBox(baseW, baseH, baseW, 0xc8d4dc, 10, 10)
    base.translate(cx, baseH / 2 + 0.16, cz)
    facade.office.push(base)
    let y = baseH, w = 42
    for (let i = 0; i < 9; i++) {
      const h = i < 3 ? 27 : 21 - i * 1.1
      const g = facadeBox(w, h, w, 0xd6e2ea, 12, 10.5)
      g.translate(cx, y + h / 2 + 0.16, cz)
      facade.glass.push(g)
      detail.metal.push(box(w + 1.2, 0.35, w + 1.2, 0xc3d2dc, cx, y + h + 0.16, cz))
      y += h
      w *= 0.885
    }
    detail.metal.push(cyl(0.45, 2.1, 44, 8, 0xbfd0dc, cx, y + 22, cz))
    detail.metal.push(sphere(1.2, 0xffd36a, cx, y + 45, cz, 8))
    addCollider(cx, cz, baseW, baseW, y + 8)
    // lobby sign + plaza palms
    addSignPlane('BURJ KHALIFA', cx, 7.2, cz + baseW / 2 + 0.12, 0, 18, 3.2, '#0c1824', '#ffe6a0')
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      palmSpots.push({ x: cx + Math.cos(a) * 39, z: cz + Math.sin(a) * 39, s: 0.95 })
    }
    for (let i = 0; i < 26; i++) litWindows.push({ x: cx + rand(-18, 18), y: rand(18, y), z: cz + rand(-18, 18) })
  }

  function buildEiffel(cx, cz) {
    lots.concrete.push(groundPlane(86, 86, cx, cz, 0.168, 8))
    const iron = 0x6d4a33
    // four stepped legs
    for (const [ox, oz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      for (let s = 0; s < 5; s++) {
        const off = 17 - s * 2.9
        detail.metal.push(box(2.5, 10, 2.5, iron, cx + ox * off, s * 10 + 5.16, cz + oz * off))
        detail.metal.push(box(1.2, 0.5, 1.2, 0x8a654a, cx + ox * (off - 1.2), s * 10 + 10.1, cz + oz * (off - 1.2)))
      }
      // curved-ish leg lean upper section
      for (let s = 0; s < 4; s++) {
        const off = 3.5 - s * 0.55
        detail.metal.push(box(1.4, 10, 1.4, iron, cx + ox * off, 55 + s * 10, cz + oz * off))
      }
      detail.metal.push(box(0.7, 26, 0.7, iron, cx + ox * 1.1, 118, cz + oz * 1.1))
    }
    // horizontal braces and platforms
    for (let s = 0; s < 5; s++) {
      const off = 17 - s * 2.9
      detail.metal.push(box(off * 2, 0.5, 0.5, iron, cx, s * 10 + 2.2, cz - off))
      detail.metal.push(box(off * 2, 0.5, 0.5, iron, cx, s * 10 + 2.2, cz + off))
      detail.metal.push(box(0.5, 0.5, off * 2, iron, cx - off, s * 10 + 2.2, cz))
      detail.metal.push(box(0.5, 0.5, off * 2, iron, cx + off, s * 10 + 2.2, cz))
    }
    detail.trim.push(box(30, 1.5, 30, 0x8a6a4a, cx, 50.5, cz))
    detail.trim.push(box(18, 1.4, 18, 0x8a6a4a, cx, 92.5, cz))
    detail.trim.push(box(9, 1.2, 9, 0x8a6a4a, cx, 116.5, cz))
    detail.metal.push(cyl(0.2, 0.6, 22, 6, 0x8a654a, cx, 139, cz))
    detail.metal.push(sphere(0.9, 0xffd36a, cx, 150.5, cz, 8))
    addCollider(cx, cz, 44, 44, 150)
    addSignPlane('TOUR EIFFEL', cx, 6.5, cz + 42, 0, 16, 3, '#1a120b', '#ffe0a0')
    // gardens
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2
      treeSpots.push({ x: cx + Math.cos(a) * 38, z: cz + Math.sin(a) * 38, s: rand(0.8, 1.2) })
    }
  }

  function buildHospital(cx, cz) {
    lots.concrete.push(groundPlane(84, 84, cx, cz, 0.168, 8))
    const w = 36, d = 26, h = 22
    const g = facadeBox(w, h, d, 0xe8ecec, 12, 12)
    g.translate(cx, h / 2 + 0.16, cz)
    facade.office.push(g)
    detail.roof.push(box(w + 1, 0.8, d + 1, 0xb9bebc, cx, h + 0.16, cz))
    // red cross on the street facade
    const crossMat = new THREE.MeshStandardMaterial({ color: 0xd42a2a, emissive: 0x7a0d0d, emissiveIntensity: 0.35, roughness: 0.6 })
    for (const [cw, ch] of [[7, 2.1], [2.1, 7]]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, 0.3), crossMat)
      m.position.set(cx, 16.5, cz + d / 2 + 0.18)
      m.castShadow = true
      scene.add(m)
    }
    // entrance canopy
    detail.trim.push(box(16, 0.45, 7, 0xd8dedd, cx, 4.4, cz + d / 2 + 3.4))
    detail.trim.push(box(0.5, 4.4, 0.5, 0xc2c8c6, cx - 7, 2.2, cz + d / 2 + 6.5))
    detail.trim.push(box(0.5, 4.4, 0.5, 0xc2c8c6, cx + 7, 2.2, cz + d / 2 + 6.5))
    addSignPlane('BROKER HOSPITAL', cx, 5.5, cz + d / 2 + 0.12, 0, 20, 3, '#1a2226', '#ff6b6b')
    // helipad
    const pad = new THREE.Mesh(new THREE.CircleGeometry(8, 28), new THREE.MeshStandardMaterial({ color: 0x4d5557, roughness: 0.9 }))
    pad.rotation.x = -Math.PI / 2
    pad.position.set(cx + 2, h + 0.62, cz - 2)
    scene.add(pad)
    detail.trim.push(box(4.5, 0.12, 1.1, 0xf2f2f2, cx + 2, h + 0.7, cz - 2))
    detail.trim.push(box(1.1, 0.12, 4.5, 0xf2f2f2, cx + 2, h + 0.7, cz - 2))
    // ambulance parked by the entrance
    parkedCars.push({ type: 'van', x: cx + 20, z: cz + 30, heading: Math.PI, color: 0xf2f2f2 })
    detail.trim.push(box(0.5, 2.2, 1.2, 0xd42a2a, cx + 20, 1.8, cz + 30))
    detail.trim.push(box(1.2, 2.2, 0.5, 0xd42a2a, cx + 20, 1.8, cz + 30))
    for (let i = 0; i < 6; i++) treeSpots.push({ x: cx - 30 + i * 12, z: cz + 38, s: 0.9 })
  }

  function buildMcDonalds(cx, cz) {
    lots.concrete.push(groundPlane(84, 84, cx, cz, 0.168, 8))
    const w = 30, d = 20, h = 9
    const g = facadeBox(w, h, d, 0xd8c9a8, 12, 12)
    g.translate(cx, h / 2 + 0.16, cz)
    facade.office.push(g)
    // glass front
    const glass = facadeBox(w - 8, 5.4, 0.5, 0x8fc4d8, 9, 9)
    glass.translate(cx, 3.1, cz + d / 2 + 0.18)
    facade.glass.push(glass)
    detail.roof.push(box(w + 2, 0.9, d + 2, 0xb8352c, cx, h + 0.16, cz))
    // golden arches
    const archMat = new THREE.MeshStandardMaterial({ color: 0xffc21a, emissive: 0x6a4400, emissiveIntensity: 0.5, metalness: 0.55, roughness: 0.25 })
    for (const ox of [-4.2, 4.2]) {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.62, 8, 24, Math.PI), archMat)
      arch.position.set(cx + ox, h + 2.2, cz + d / 2 + 1.2)
      arch.castShadow = true
      scene.add(arch)
    }
    detail.metal.push(box(1.1, 6.4, 1.1, 0x8a8f94, cx, h + 3.2, cz + d / 2 + 1.2))
    addSignPlane("McDONALD'S", cx, 6.4, cz + d / 2 + 0.38, 0, 17, 2.6, '#201512', '#ffd34a')
    // sliding entrance doors
    addDoor(cx - 1.3, cz + d / 2 + 0.5, 0, { w: 2.4, h: 3.2, slide: true, glass: true })
    addDoor(cx + 1.3, cz + d / 2 + 0.5, 0, { w: 2.4, h: 3.2, slide: true, glass: true })
    // drive-thru lane + menu board
    lots.concrete.push(groundPlane(30, 9, cx + 24, cz + 18, 0.178, 6))
    detail.trim.push(box(0.5, 3.2, 0.5, 0x8a8f94, cx + 34, 1.6, cz + 20))
    addSignPlane('DRIVE-THRU', cx + 34, 3.4, cz + 20, Math.PI / 2, 7, 2.2, '#201512', '#ffd34a')
    // tables outside
    for (let i = 0; i < 3; i++) {
      detail.trim.push(cyl(0.9, 0.9, 0.18, 10, 0xe8e2d2, cx - 10 + i * 8, 1.35, cz + 28))
      detail.trim.push(cyl(0.15, 0.15, 1.2, 6, 0x6a6f73, cx - 10 + i * 8, 0.75, cz + 28))
    }
    addCollider(cx, cz, w, d, h)
  }

  function buildPool(cx, cz, w, d, ox = 0, oz = 0) {
    const x = cx + ox, z = cz + oz
    lots.wood.push(groundPlane(w + 10, d + 10, x, z, 0.19, 5))
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshStandardMaterial({ color: 0x2fa8c4, roughness: 0.08, metalness: 0.35, transparent: true, opacity: 0.92 })
    )
    water.rotation.x = -Math.PI / 2
    water.position.set(x, 0.24, z)
    scene.add(water)
    // coping
    detail.trim.push(box(w + 1.2, 0.28, 0.6, 0xe8e2d2, x, 0.22, z - d / 2 - 0.3))
    detail.trim.push(box(w + 1.2, 0.28, 0.6, 0xe8e2d2, x, 0.22, z + d / 2 + 0.3))
    detail.trim.push(box(0.6, 0.28, d + 1.2, 0xe8e2d2, x - w / 2 - 0.3, 0.22, z))
    detail.trim.push(box(0.6, 0.28, d + 1.2, 0xe8e2d2, x + w / 2 + 0.3, 0.22, z))
    // loungers
    for (let i = 0; i < 3; i++) {
      detail.trim.push(box(1.4, 0.25, 3.2, 0xf0ece0, x - w / 2 + 2 + i * 4.2, 0.55, z - d / 2 - 2.4))
      detail.trim.push(box(1.4, 0.25, 3.2, 0xf0ece0, x - w / 2 + 2 + i * 4.2, 0.55, z + d / 2 + 2.4))
    }
    umbrellas.push({ x: x + w / 2 - 3, z: z - d / 2 - 2, c: 0xe8b53a })
    umbrellas.push({ x: x - w / 2 + 2, z: z + d / 2 + 2, c: 0x2f7fc1 })
  }

  function buildPoolHouse(cx, cz) {
    lots.grass.push(groundPlane(84, 84, cx, cz, 0.17, 8))
    const hx = cx - 18, hz = cz - 14
    const w = 22, d = 14, h = 6.4
    const body = facadeBox(w, h, d, 0xe2ddd0, 10, 10)
    body.translate(hx, h / 2 + 0.16, hz)
    facade.residential.push(body)
    detail.roof.push(box(w + 1.6, 0.5, d + 1.6, 0x6e6a61, hx, h + 0.16, hz))
    // glass wall facing the pool
    const gl = facadeBox(w - 3, 4.2, 0.35, 0x9ed0dd, 9, 9)
    gl.translate(hx, 2.4, hz + d / 2 + 0.2)
    facade.glass.push(gl)
    addCollider(hx, hz, w, d, h)
    buildPool(cx, cz, 24, 12, 14, 10)
    // pergola
    for (const [ox, oz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      detail.trim.push(box(0.35, 3.2, 0.35, 0xe8e2d2, hx + 14 + ox * 6, 1.7, hz + 18 + oz * 5))
    }
    detail.roof.push(box(14, 0.3, 12, 0xb43a30, hx + 14, 3.4, hz + 18))
    for (let i = 0; i < 7; i++) palmSpots.push({ x: cx + rand(-38, 38), z: cz + rand(-38, 38), s: rand(0.8, 1.2) })
    if (rng() > 0.4) addFence(cx, cz, 66, 66)
  }

  function buildPoolCluster(cx, cz) {
    lots.grass.push(groundPlane(84, 84, cx, cz, 0.17, 8))
    buildPool(cx, cz, 26, 16)
    const houses = [[-28, -24, 0], [28, -24, Math.PI], [0, 28, Math.PI]]
    for (const [ox, oz, ry] of houses) {
      const hx = cx + ox, hz = cz + oz
      const w = 18, d = 12, h = 5.8
      const body = facadeBox(w, h, d, pick(PALETTES.residential), 10, 10)
      body.rotateY(ry)
      body.translate(hx, h / 2 + 0.16, hz)
      facade.residential.push(body)
      const roof = gableRoof(w + 1.6, d + 1.6, 3, pick([0x6b5544, 0x7a4c3d, 0x555b5e]), 0, 0, 0)
      if (ry) roof.rotateY(ry)
      roof.translate(hx, h + 0.16, hz)
      detail.roof.push(roof)
      addCollider(hx, hz, w, d, h + 3)
      detail.trim.push(box(1.2, 2.2, 0.18, 0x4a3324, hx, 1.26, hz + d / 2 + 0.02))
    }
    for (let i = 0; i < 10; i++) palmSpots.push({ x: cx + rand(-38, 38), z: cz + rand(-38, 38), s: rand(0.8, 1.3) })
  }

  function buildHouseCluster(cx, cz) {
    lots.grass.push(groundPlane(84, 84, cx, cz, 0.17, 8))
    const ring = [[-28, -26, 0], [0, -30, 0], [28, -26, 0], [-30, 14, Math.PI / 2], [30, 14, -Math.PI / 2], [0, 28, Math.PI]]
    for (const [ox, oz, ry] of ring) {
      addHouse(cx + ox, cz + oz, ry)
    }
    lots.concrete.push(groundPlane(70, 8, cx, cz, 0.178, 6))
    for (let i = 0; i < 8; i++) treeSpots.push({ x: cx + rand(-40, 40), z: cz + rand(-40, 40), s: rand(0.8, 1.2) })
  }

  function buildDoorHouse(cx, cz) {
    lots.grass.push(groundPlane(84, 84, cx, cz, 0.17, 8))
    const w = 18, d = 14, h = 6.6
    const body = facadeBox(w, h, d, 0xd8c7a8, 10, 10)
    body.translate(cx, h / 2 + 0.16, cz)
    facade.residential.push(body)
    const roof = gableRoof(w + 1.8, d + 1.8, 3.6, 0x6b5544, 0, 0, 0)
    roof.translate(cx, h + 0.16, cz)
    detail.roof.push(roof)
    // porch
    detail.trim.push(box(9, 0.4, 5, 0xc9b894, cx, 1.0, cz + d / 2 + 2.5))
    for (const ox of [-4, 4]) detail.trim.push(box(0.35, 3, 0.35, 0xe8e2d2, cx + ox, 2.4, cz + d / 2 + 4.8))
    detail.roof.push(box(10, 0.35, 6, 0x7a4c3d, cx, 4.2, cz + d / 2 + 2.5))
    // working front door
    addDoor(cx, cz + d / 2 + 0.18, 0, { w: 1.7, h: 2.6, wood: true })
    // walkway, mailbox, fence
    lots.concrete.push(groundPlane(3.2, 16, cx, cz + d / 2 + 12, 0.178, 5))
    detail.trim.push(box(0.22, 1.3, 0.22, 0x4a3a2c, cx + 5, 0.8, cz + d / 2 + 12))
    detail.trim.push(box(1.2, 0.9, 0.8, 0x8a3a2c, cx + 5, 1.6, cz + d / 2 + 12))
    addFence(cx, cz, 50, 50)
    addCollider(cx, cz, w, d, h + 3)
    for (let i = 0; i < 5; i++) treeSpots.push({ x: cx + rand(-36, 36), z: cz + rand(-36, 36), s: rand(0.8, 1.2) })
  }

  function buildBasementHouse(cx, cz) {
    lots.grass.push(groundPlane(84, 84, cx, cz, 0.17, 8))
    const w = 20, d = 15
    // raised plinth with an exposed walk-out basement level
    const plinth = facadeBox(w + 3, 2.8, d + 3, 0x9a9184, 9, 9)
    plinth.translate(cx, 1.4 + 0.16, cz)
    facade.office.push(plinth)
    // dark basement windows and a door at grade
    for (let i = 0; i < 4; i++) {
      detail.metal.push(box(2.2, 1.5, 0.22, 0x24313a, cx - 7 + i * 4.6, 1.7, cz + (d + 3) / 2 + 0.14))
    }
    addDoor(cx + 6.4, cz + (d + 3) / 2 + 0.22, 0, { w: 1.4, h: 2.2, wood: true, y: 0.2 })
    // upper house
    const body = facadeBox(w, 4.6, d, 0xd3c4a6, 10, 10)
    body.translate(cx, 2.8 + 2.3 + 0.16, cz)
    facade.residential.push(body)
    const roof = gableRoof(w + 1.8, d + 1.8, 3.4, 0x6b5544, 0, 0, 0)
    roof.translate(cx, 7.4 + 0.16, cz)
    detail.roof.push(roof)
    // stairs up to the main level
    for (let i = 0; i < 7; i++) {
      detail.trim.push(box(4.4, 0.4, 1.1, 0xb8ae9e, cx - 2, 0.35 + i * 0.36, cz + (d + 3) / 2 + 1.8 + i * 0.95))
    }
    detail.trim.push(box(4.6, 0.9, 0.16, 0x6a5a44, cx - 4.3, 3.4, cz + (d + 3) / 2 + 8))
    detail.trim.push(box(4.6, 0.9, 0.16, 0x6a5a44, cx + 0.3, 3.4, cz + (d + 3) / 2 + 8))
    addCollider(cx, cz, w + 3, d + 3, 10)
    for (let i = 0; i < 6; i++) treeSpots.push({ x: cx + rand(-38, 38), z: cz + rand(-38, 38), s: rand(0.8, 1.2) })
  }

  /* ---------------- doors, signs, boats ---------------- */
  const woodDoorMat = new THREE.MeshStandardMaterial({ color: 0x5a3b24, roughness: 0.78 })
  const glassDoorMat = new THREE.MeshPhysicalMaterial({ color: 0x9fd4e0, roughness: 0.08, metalness: 0.1, transmission: 0.35, transparent: true, opacity: 0.75 })
  function addDoor(x, z, ry, opts = {}) {
    const w = opts.w ?? 1.6, h = opts.h ?? 2.4
    const pivot = new THREE.Group()
    pivot.position.set(x, opts.y ?? 0.17, z)
    pivot.rotation.y = ry
    const mat = opts.glass ? glassDoorMat : woodDoorMat
    const panel = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.14), mat)
    panel.castShadow = true
    if (opts.slide) panel.position.set(0, h / 2, 0)
    else panel.position.set(w / 2, h / 2, 0)
    pivot.add(panel)
    scene.add(pivot)
    doors.push({ pivot, panel, baseRy: ry, baseX: panel.position.x, slide: !!opts.slide, open: 0, target: 0 })
    return pivot
  }

  function addSignPlane(text, x, y, z, ry, w, h, bg, fg) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({ map: signTexture(text, bg, fg), roughness: 0.55, metalness: 0.1 })
    )
    m.position.set(x, y, z)
    m.rotation.y = ry
    signMeshes.push(m)
    return m
  }

  function buildTitanic(x, z) {
    const ship = new THREE.Group()
    const black = new THREE.MeshStandardMaterial({ color: 0x14181c, roughness: 0.55, metalness: 0.35 })
    const white = new THREE.MeshStandardMaterial({ color: 0xf0ece0, roughness: 0.6, metalness: 0.08 })
    const buff = new THREE.MeshStandardMaterial({ color: 0xd8a85a, roughness: 0.65 })
    const red = new THREE.MeshStandardMaterial({ color: 0x8a2a24, roughness: 0.7 })
    const add = (geo, mat, px, py, pz, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(geo, mat)
      m.position.set(px, py, pz)
      m.rotation.set(rx, ry, rz)
      m.castShadow = true
      m.receiveShadow = true
      ship.add(m)
      return m
    }
    // hull: long black body with a white upper strake and a pointed bow
    add(new THREE.BoxGeometry(26, 8, 138), black, 0, 3.4, 0)
    add(new THREE.BoxGeometry(26.4, 3.2, 136), white, 0, 8.6, 0)
    add(new THREE.BoxGeometry(26.6, 0.7, 136), red, 0, 1.2, 0)
    const bow = add(new THREE.ConeGeometry(13, 28, 4), black, 0, 3.4, 82, Math.PI / 2, Math.PI / 4, 0)
    bow.scale.set(1, 1, 0.55)
    add(new THREE.BoxGeometry(26, 1.2, 12), white, 0, 10.8, -62)
    // superstructure decks
    for (let i = 0; i < 4; i++) {
      const len = 92 - i * 12
      add(new THREE.BoxGeometry(20 - i * 1.4, 2.6, len), white, 0, 11.6 + i * 2.6, -6)
    }
    // four funnels
    for (let i = 0; i < 4; i++) {
      const fz = -34 + i * 22
      add(new THREE.CylinderGeometry(3.4, 3.7, 15, 14), buff, 0, 24.5, fz, 0.1, 0, 0)
      add(new THREE.CylinderGeometry(3.55, 3.55, 2.2, 14), black, 0, 31, fz)
    }
    // masts
    add(new THREE.CylinderGeometry(0.18, 0.28, 24, 6), white, 0, 25, -54)
    add(new THREE.CylinderGeometry(0.18, 0.28, 20, 6), white, 0, 23, 42)
    // lifeboats
    for (let i = 0; i < 8; i++) {
      add(new THREE.BoxGeometry(2.2, 1.1, 4.4), white, i % 2 ? 10.4 : -10.4, 14.5, -40 + i * 11)
    }
    // lit portholes
    const litMat = new THREE.MeshBasicMaterial({ color: 0xffd58a })
    for (let i = 0; i < 46; i++) {
      add(new THREE.BoxGeometry(0.55, 0.55, 0.1), litMat, i % 2 ? 13.2 : -13.2, 6.2 + (i % 3) * 1.5, -62 + (i * 2.7) % 124)
    }
    // name boards
    const nameMat = new THREE.MeshStandardMaterial({ map: signTexture('TITANIC', '#14181c', '#f4ead0'), roughness: 0.6 })
    for (const side of [-1, 1]) {
      const nm = new THREE.Mesh(new THREE.PlaneGeometry(13, 2.4), nameMat)
      nm.position.set(side * 13.4, 7.6, -48)
      nm.rotation.y = side * Math.PI / 2
      ship.add(nm)
    }
    ship.position.set(x, -0.6, z)
    ship.rotation.y = Math.PI * 0.5
    scene.add(ship)
    return ship
  }

  function addBoat(x, z, ry, color, scale = 1) {
    const g = new THREE.Group()
    const hullMat = new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.25 })
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.55 })
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x2a3036, roughness: 0.6 })
    const hull = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.5, 11), hullMat)
    hull.position.y = 0.75
    hull.castShadow = true
    g.add(hull)
    const bow = new THREE.Mesh(new THREE.ConeGeometry(2.3, 4, 4), hullMat)
    bow.rotation.x = Math.PI / 2
    bow.position.set(0, 0.75, 7.2)
    bow.scale.y = 0.55
    g.add(bow)
    const deck = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.25, 10), whiteMat)
    deck.position.y = 1.6
    g.add(deck)
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(3, 1.6, 3.6), whiteMat)
    cabin.position.set(0, 2.4, -1.4)
    cabin.castShadow = true
    g.add(cabin)
    const windscreen = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 0.15), darkMat)
    windscreen.position.set(0, 2.7, 0.42)
    g.add(windscreen)
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 5.5, 6), darkMat)
    mast.position.set(0, 4.8, 1.8)
    g.add(mast)
    // an NPC aboard every boat
    const npc = new THREE.Group()
    const shirt = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.5, 4, 8), new THREE.MeshStandardMaterial({ color: pick([0xd94a3d, 0x2f6fb0, 0xe8d8b0, 0x3a8a5a]), roughness: 0.85 }))
    shirt.position.y = 2.5
    npc.add(shirt)
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshStandardMaterial({ color: 0xd8a97e, roughness: 0.75 }))
    head.position.y = 3.0
    npc.add(head)
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.34, 4, 6), new THREE.MeshStandardMaterial({ color: 0xd8a97e, roughness: 0.75 }))
    arm.position.set(0.32, 2.72, 0)
    arm.rotation.z = -0.8
    npc.add(arm)
    npc.position.set(0, 0.4, 2.4)
    g.add(npc)
    g.position.set(x, 0.1, z)
    g.rotation.y = ry
    g.scale.setScalar(scale)
    scene.add(g)
    boats.push({ g, baseY: 0.1, phase: rand(0, Math.PI * 2), arm })
    return g
  }

  function buildMarina(x, z) {
    // dock finger
    lots.wood.push(groundPlane(58, 9, x + 20, z, 0.65, 5))
    for (let i = 0; i < 8; i++) {
      for (const oz of [-3.6, 3.6]) {
        detail.trim.push(cyl(0.28, 0.34, 5.6, 6, 0x6d5334, x - 8 + i * 8, -1.8, z + oz))
      }
    }
    for (let i = 0; i < 8; i++) detail.trim.push(box(0.16, 1.0, 0.16, 0xe0d8c6, x - 8 + i * 8, 1.4, z - 4.4))
    const boatColors = [0x2f6fb0, 0xc23a30, 0xf2efe6, 0x2f8a72]
    for (let i = 0; i < 4; i++) {
      addBoat(x + 8 + (i % 2) * 18, z + (i < 2 ? -14 : 14) + (i % 2) * 4, i < 2 ? 0.08 : Math.PI + 0.08, boatColors[i], 0.95 + i * 0.03)
    }
    addSignPlane('MARINA', x + 12, 4.2, z - 4.8, Math.PI, 9, 2, '#10242c', '#ffe08a')
  }

  function buildPark(cx, cz, bx, bz) {    // pond
    if (bx === 4 && bz === 4) {
      const pond = new THREE.Mesh(
        new THREE.CircleGeometry(22, 24),
        new THREE.MeshStandardMaterial({ color: 0x2f7f95, roughness: 0.12, metalness: 0.55 })
      )
      pond.rotation.x = -Math.PI / 2
      pond.position.set(cx, 0.185, cz)
      scene.add(pond)
      // rim
      const rim = new THREE.Mesh(new THREE.TorusGeometry(22.4, 0.5, 6, 28), new THREE.MeshStandardMaterial({ color: 0x8f8b80, roughness: 0.9 }))
      rim.rotation.x = -Math.PI / 2
      rim.position.set(cx, 0.2, cz)
      scene.add(rim)
    }
    // paths
    lots.concrete.push(groundPlane(8, 84, cx, cz, 0.172, 6))
    lots.concrete.push(groundPlane(84, 8, cx, cz, 0.172, 6))
    // trees cluster
    for (let i = 0; i < 22; i++) {
      const a = rng() * Math.PI * 2
      const r = rand(10, 40)
      const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r
      if (Math.hypot(x - cx, z - cz) < 26 && bx === 4 && bz === 4) continue
      treeSpots.push({ x, z, s: rand(0.9, 1.5) })
    }
    for (let i = 0; i < 4; i++) {
      benchSpots.push({ x: cx + rand(-30, 30), z: cz + rand(-30, 30), r: rng() * Math.PI * 2 })
    }
  }

  /* ================================================================ */
  /*  BEACH, PALMS, PIER                                              */
  /* ================================================================ */
  // boardwalk
  lots.wood.push(groundPlane(14, CITY_HALF * 2, CITY_HALF + 7, 0, 0.2, 5))
  // parking lot at spawn
  lots.concrete.push(groundPlane(80, 80, B(588), 138, 0.19, 6))
  for (let i = 0; i < 4; i++) {
    markWhite.push(flatRect(0.18, 7, B(552 + i * 10), 168, 0.2, 0xe8e8e0))
  }
  // curb around lot
  detail.trim.push(box(80, 0.28, 0.6, 0xb6b2a8, B(588), 0.16, 98))
  detail.trim.push(box(80, 0.28, 0.6, 0xb6b2a8, B(588), 0.16, 178))
  detail.trim.push(box(0.6, 0.28, 80, 0xb6b2a8, B(548), 0.16, 138))
  detail.trim.push(box(0.6, 0.28, 80, 0xb6b2a8, B(628), 0.16, 138))

  // beachfront kiosk and boardwalk seating beside the spawn lot
  detail.trim.push(box(8.4, 3.2, 5.2, 0x2f6f6a, B(612), 1.78, 112))
  detail.trim.push(box(9.2, 0.34, 0.3, 0xe8e2d2, B(612), 3.16, 114.7))
  detail.roof.push(box(9.8, 0.42, 6.4, 0xb43a30, B(612), 3.62, 112))
  const kioskSign = new THREE.Mesh(
    new THREE.PlaneGeometry(6.2, 1.3),
    new THREE.MeshStandardMaterial({ map: signTexture('HOVE BEACH', '#123039', '#ffe08a'), roughness: 0.62 })
  )
  kioskSign.position.set(B(612), 2.85, 114.68)
  signMeshes.push(kioskSign)
  benchSpots.push({ x: B(552), z: 118, r: 0 })
  benchSpots.push({ x: B(552), z: 158, r: 0 })
  benchSpots.push({ x: B(624), z: 118, r: Math.PI })
  benchSpots.push({ x: B(624), z: 158, r: Math.PI })

  // palm clusters on beach
  const clusterCenters = [
    [585, 200], [640, 90], [700, 250], [570, 20], [660, 330], [620, -60],
    [700, -200], [575, -300], [640, -420], [710, 420], [590, 470], [690, 40],
  ]
  for (const [px, pz] of clusterCenters) {
    const n = 3 + Math.floor(rng() * 5)
    for (let i = 0; i < n; i++) {
      palmSpots.push({ x: B(px) + rand(-15, 15), z: pz + rand(-15, 15), s: rand(0.85, 1.35) })
    }
  }
  for (let i = 0; i < 26; i++) {
    palmSpots.push({ x: rand(B(552), B(735)), z: rand(-CITY_HALF + 20, CITY_HALF - 20), s: rand(0.7, 1.4) })
  }
  // street palms along boulevard
  for (let z = -CITY_HALF + 20; z < CITY_HALF - 20; z += 42) {
    palmSpots.push({ x: B(543), z, s: rand(0.8, 1.1) })
    palmSpots.push({ x: B(627), z: z + 21, s: rand(0.8, 1.1) })
  }

  // umbrellas and towels
  for (let i = 0; i < 26; i++) {
    const x = rand(B(645), B(735)), z = rand(-CITY_HALF + 40, CITY_HALF - 40)
    umbrellas.push({ x, z, c: pick([0xd94a3d, 0x2f7fc1, 0xe8b53a, 0x3aa06a, 0xd76fa8]) })
    if (rng() > 0.4) towels.push({ x: x + rand(-2, 2), z: z + rand(1, 4), c: pick([0xe8e0c8, 0xd94a3d, 0x2f7fc1, 0xe8b53a]) })
  }
  for (let i = 0; i < 8; i++) {
    const x = rand(B(640), B(730)), z = rand(-CITY_HALF + 40, CITY_HALF - 40)
    hydrantSpots.push({ x, z })
  }
  // lifeguard tower
  addLifeguard(B(690), 300)
  // pier + ferris wheel
  const ferris = addPier(B(770), -170)
  // lighthouse
  addLighthouse(B(726), 452)
  // marina with four NPC-crewed boats
  buildMarina(BEACH_END + 6, 250)
  // the Titanic anchored offshore
  buildTitanic(BEACH_END + 210, -260)

  function addLifeguard(x, z) {
    const legMat = 0xd9d5ca
    for (const [ox, oz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) {
      detail.trim.push(box(0.4, 3, 0.4, legMat, x + ox, 1.6, z + oz))
    }
    detail.trim.push(box(6, 0.4, 6, 0xffffff, x, 3.2, z))
    detail.trim.push(box(5, 2.4, 5, 0xe8dfc8, x, 4.6, z))
    detail.roof.push(box(6, 0.3, 6, 0xd94a3d, x, 5.9, z))
    detail.metal.push(box(0.15, 3, 0.15, 0xffffff, x + 2.2, 7.3, z))
    detail.metal.push(box(2.4, 0.6, 0.1, 0xd94a3d, x + 1.2, 8.5, z))
  }

  function addLighthouse(x, z) {
    const h = 26
    for (let i = 0; i < 6; i++) {
      const r0 = 3.2 - i * 0.22
      detail.trim.push(cyl(r0 - 0.2, r0, h / 6, 12, i % 2 ? 0xd63a30 : 0xf2efe6, x, (i + 0.5) * (h / 6), z))
    }
    detail.metal.push(cyl(2.6, 2.9, 1.2, 12, 0x3a3e42, x, h + 0.6, z))
    detail.metal.push(cyl(2.0, 2.2, 2.2, 12, 0x2c3034, x, h + 2.2, z))
    detail.metal.push(sphere(0.8, 0xfff3b0, x, h + 3.4, z, 8))
    detail.metal.push(cyl(0.1, 2.6, 2.2, 8, 0x3a3e42, x, h + 4.4, z))
  }

  function addPier(x, z) {
    const len = 190, wid = 18
    lots.wood.push(groundPlane(len, wid, x + len / 2 - 20, z, 1.15, 5))
    // posts
    for (let i = 0; i < 12; i++) {
      for (const oz of [-wid / 2 + 1.5, wid / 2 - 1.5]) {
        detail.trim.push(cyl(0.4, 0.5, 7, 6, 0x6d5334, x - 15 + i * 16, -1.5, z + oz))
      }
    }
    // railings
    for (let i = 0; i < 12; i++) {
      for (const oz of [-wid / 2 + 0.6, wid / 2 - 0.6]) {
        detail.trim.push(box(0.16, 1.1, 0.16, 0xe0d8c6, x - 15 + i * 16, 1.7, z + oz))
      }
    }
    detail.trim.push(box(len, 0.12, 0.12, 0xe0d8c6, x + len / 2 - 20, 2.25, z - wid / 2 + 0.6))
    detail.trim.push(box(len, 0.12, 0.12, 0xe0d8c6, x + len / 2 - 20, 2.25, z + wid / 2 - 0.6))
    // pavilion
    detail.trim.push(box(26, 0.4, 22, 0x8a6a45, x + 155, 1.4, z))
    for (const [ox, oz] of [[-10, -8], [10, -8], [-10, 8], [10, 8]]) {
      detail.trim.push(cyl(0.28, 0.28, 5, 6, 0xe8e2d2, x + 155 + ox, 4, z + oz))
    }
    detail.roof.push(gableRoof(28, 24, 4.5, 0xb43a30, x + 155, 6.4, z))

    // ferris wheel
    const wheel = new THREE.Group()
    const fx = x + 205, fz = z, fy = 24
    const rimGeo = new THREE.TorusGeometry(20, 0.55, 6, 40)
    const rim = new THREE.Mesh(rimGeo, new THREE.MeshStandardMaterial({ color: 0xe8e2d2, roughness: 0.5, metalness: 0.3 }))
    rim.rotation.y = Math.PI / 2
    wheel.add(rim)
    const spokeGeo = new THREE.BoxGeometry(0.28, 39.6, 0.28)
    for (let i = 0; i < 8; i++) {
      const s = new THREE.Mesh(spokeGeo, rim.material)
      s.rotation.x = (i / 8) * Math.PI
      wheel.add(s)
    }
    const gondolaMat = new THREE.MeshStandardMaterial({ color: 0x2f7fc1, roughness: 0.6 })
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2
      const g = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, 2.6), i % 2 ? gondolaMat : new THREE.MeshStandardMaterial({ color: 0xd94a3d, roughness: 0.6 }))
      g.position.set(0, Math.cos(a) * 20, Math.sin(a) * 20)
      wheel.add(g)
    }
    wheel.position.set(fx, fy, fz)
    scene.add(wheel)
    // supports
    const legGeo = new THREE.CylinderGeometry(0.6, 0.9, 30, 6)
    const legMat2 = new THREE.MeshStandardMaterial({ color: 0xd8d2c2, roughness: 0.6 })
    for (const oz of [-1, 1]) {
      const l1 = new THREE.Mesh(legGeo, legMat2)
      l1.position.set(fx, fy / 2, fz + oz * 7)
      l1.rotation.x = oz * 0.24
      scene.add(l1)
    }
    return wheel
  }

  /* ================================================================ */
  /*  PROPS                                                           */
  /* ================================================================ */
  // street trees on block corners
  for (let bx = 0; bx < GRID; bx++) {
    for (let bz = 0; bz < GRID; bz++) {
      const type = blockTypes[bx][bz]
      if (type === 'park') continue
      const cx = blockCenter(bx), cz = blockCenter(bz)
      const n = type === 'residential' ? 2 : 3
      for (let k = 0; k < n; k++) {
        const side = Math.floor(rng() * 4)
        let x = cx, z = cz
        if (side === 0) { x = cx + rand(-42, 42); z = cz - 44.5 }
        else if (side === 1) { x = cx + rand(-42, 42); z = cz + 44.5 }
        else if (side === 2) { x = cx - 44.5; z = cz + rand(-42, 42) }
        else { x = cx + 44.5; z = cz + rand(-42, 42) }
        if (type === 'beach' && side === 3) continue
        treeSpots.push({ x, z, s: rand(0.75, 1.15) })
      }
    }
  }

  // lamps along streets
  for (let i = 0; i <= GRID; i++) {
    for (let s = -CITY_HALF + 30; s < CITY_HALF - 20; s += 58) {
      lampSpots.push({ x: roadAt(i) + 11.4, z: s, ry: Math.PI })
      lampSpots.push({ x: s, z: roadAt(i) + 11.4, ry: Math.PI / 2 })
    }
  }
  // traffic signals
  for (let i = 0; i < GRID; i += 2) {
    for (let j = 0; j < GRID; j += 3) {
      signalSpots.push({ x: roadAt(i) + 12, z: roadAt(j) + 12, ry: rng() > 0.5 ? 0 : Math.PI / 2 })
    }
  }
  // hydrants
  for (let i = 0; i < 40; i++) {
    const bx = Math.floor(rng() * GRID), bz = Math.floor(rng() * GRID)
    hydrantSpots.push({ x: blockCenter(bx) + rand(-45, 45), z: blockCenter(bz) + (rng() > 0.5 ? 44 : -44) })
  }
  // benches on boardwalk
  for (let z = -CITY_HALF + 40; z < CITY_HALF - 20; z += 74) {
    benchSpots.push({ x: CITY_HALF + 6, z, r: Math.PI / 2 })
  }

  /* ================================================================ */
  /*  PARKED CARS                                                     */
  /* ================================================================ */
  const carColors = [0xb8362f, 0x2a4d78, 0xd8d8d2, 0x2c2f33, 0x7a7f86, 0x8a6a2c, 0x3f6b52, 0x6a2f4d, 0xe0b23a]
  const types = ['sedan', 'sedan', 'taxi', 'sports', 'van', 'sedan', 'police']
  function parkCar(x, z, heading, type, color) {
    parkedCars.push({ type, x, z, heading, color: color ?? pick(carColors) })
  }
  // spawn hero car — bright red so it reads instantly against the sand and concrete
  parkCar(B(561.5), 137.6, 4.2, 'sports', 0xc23a30)
  parkCar(B(555), 147, 1.9, 'sedan', 0x2f4f7a)
  parkCar(B(583), 151, 1.9, 'taxi', 0xe0b23a)
  // parking lot
  for (let i = 0; i < 3; i++) parkCar(B(556) + i * 10, 162, Math.PI, pick(['sedan', 'sports', 'taxi']))
  // street parking
  for (let k = 0; k < 40; k++) {
    const i = Math.floor(rng() * (GRID + 1))
    const j = Math.floor(rng() * GRID)
    const side = rng() > 0.5 ? 1 : -1
    const x = roadAt(i) + side * 8.4
    const z = blockCenter(j) + rand(-30, 30)
    parkCar(x, z, side > 0 ? Math.PI : 0, pick(types))
  }
  for (let k = 0; k < 16; k++) {
    const i = Math.floor(rng() * GRID)
    const j = Math.floor(rng() * (GRID + 1))
    const side = rng() > 0.5 ? 1 : -1
    const x = blockCenter(i) + rand(-30, 30)
    const z = roadAt(j) + side * 8.4
    parkCar(x, z, side > 0 ? -Math.PI / 2 : Math.PI / 2, pick(types))
  }
  // police near downtown
  parkCar(roadAt(3) + 8.4, -150, 0, 'police')

  /* ================================================================ */
  /*  BUILD MESHES                                                    */
  /* ================================================================ */
  const cityGroup = new THREE.Group()
  scene.add(cityGroup)

  const matOffice = new THREE.MeshStandardMaterial({ map: officeTexture(), vertexColors: true, roughness: 0.66, metalness: 0.18, envMapIntensity: 0.55 })
  const matGlass = new THREE.MeshStandardMaterial({ map: glassTexture(), vertexColors: true, roughness: 0.16, metalness: 0.82, envMapIntensity: 1.35 })
  const matRes = new THREE.MeshStandardMaterial({ map: residentialTexture(), vertexColors: true, roughness: 0.82, metalness: 0.05 })
  const matRoof = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.05 })
  const matTrim = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.15 })
  const matMetal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.55, envMapIntensity: 0.9 })
  const matAwning = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.02 })
  const matSidewalk = new THREE.MeshStandardMaterial({ map: sidewalkTexture(), roughness: 0.92, metalness: 0.02 })
  const matRoad = new THREE.MeshStandardMaterial({ map: asphaltTexture(), roughness: 0.96, metalness: 0.02 })
  const matGrass = new THREE.MeshStandardMaterial({ map: grassTexture(), roughness: 1, color: 0xb9d0a0 })
  const matSand = new THREE.MeshStandardMaterial({ map: sandTexture(), roughness: 1, color: 0xf2e6c8 })
  const matConcrete = new THREE.MeshStandardMaterial({ map: lotTexture(), roughness: 0.94 })
  const matWood = new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.9 })

  const addMerged = (geos, material, shadows = true) => {
    if (!geos.length) return null
    const g = mergeGeos(geos)
    if (!g) return null
    const m = new THREE.Mesh(g, material)
    m.castShadow = shadows
    m.receiveShadow = true
    cityGroup.add(m)
    return m
  }

  addMerged(facade.office, matOffice)
  addMerged(facade.glass, matGlass)
  addMerged(facade.residential, matRes)
  addMerged(detail.roof, matRoof)
  addMerged(detail.trim, matTrim)
  addMerged(detail.metal, matMetal)
  addMerged(detail.awning, matAwning)
  addMerged(sidewalks, matSidewalk)
  addMerged(roads, matRoad, false)
  addMerged(lots.grass, matGrass, false)
  addMerged(lots.concrete, matConcrete, false)
  addMerged(lots.sand, matSand, false)
  addMerged(lots.wood, matWood, false)
  const yellowMesh = addMerged(markYellow, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, metalness: 0.05 }), false)
  const whiteMesh = addMerged(markWhite, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, metalness: 0.05 }), false)
  if (yellowMesh) yellowMesh.renderOrder = 1
  if (whiteMesh) whiteMesh.renderOrder = 1

  for (const s of signMeshes) {
    s.castShadow = true
    scene.add(s)
  }

  // instanced vegetation
  const treeGeo = streetTreeGeo(3)
  const palmGeos = [palmGeo(1), palmGeo(2), palmGeo(3), palmGeo(4)]
  const dummy = new THREE.Object3D()
  const treeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.02 })
  const trees = new THREE.InstancedMesh(treeGeo, treeMat, treeSpots.length)
  trees.castShadow = true
  trees.receiveShadow = true
  trees.frustumCulled = false
  treeSpots.forEach((t, i) => {
    dummy.position.set(t.x, 0.17, t.z)
    dummy.rotation.set(0, rng() * Math.PI * 2, 0)
    dummy.scale.setScalar(t.s)
    dummy.updateMatrix()
    trees.setMatrixAt(i, dummy.matrix)
  })
  cityGroup.add(trees)

  const palmsPerType = Math.ceil(palmSpots.length / palmGeos.length)
  const palmMeshes = palmGeos.map((geo, gi) => {
    const list = palmSpots.filter((_, i) => i % palmGeos.length === gi)
    const mesh = new THREE.InstancedMesh(geo, treeMat, list.length)
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.frustumCulled = false
    list.forEach((t, i) => {
      dummy.position.set(t.x, t.x > CITY_HALF ? 0.045 : 0.17, t.z)
      dummy.rotation.set(0, rng() * Math.PI * 2, 0)
      dummy.scale.setScalar(t.s)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    })
    cityGroup.add(mesh)
    return mesh
  })

  const lampMesh = new THREE.InstancedMesh(lampGeo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.5 }), lampSpots.length)
  lampSpots.forEach((l, i) => {
    dummy.position.set(l.x, 0.17, l.z)
    dummy.rotation.set(0, l.ry, 0)
    dummy.scale.setScalar(1)
    dummy.updateMatrix()
    lampMesh.setMatrixAt(i, dummy.matrix)
  })
  lampMesh.castShadow = true
  lampMesh.frustumCulled = false
  cityGroup.add(lampMesh)

  const signalMesh = new THREE.InstancedMesh(trafficLightGeo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.35 }), signalSpots.length)
  signalSpots.forEach((l, i) => {
    dummy.position.set(l.x, 0.17, l.z)
    dummy.rotation.set(0, l.ry, 0)
    dummy.scale.setScalar(1)
    dummy.updateMatrix()
    signalMesh.setMatrixAt(i, dummy.matrix)
  })
  signalMesh.castShadow = true
  signalMesh.frustumCulled = false
  cityGroup.add(signalMesh)

  const benchMesh = new THREE.InstancedMesh(benchGeo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), benchSpots.length)
  benchSpots.forEach((b, i) => {
    dummy.position.set(b.x, 0.17, b.z)
    dummy.rotation.set(0, b.r, 0)
    dummy.scale.setScalar(1)
    dummy.updateMatrix()
    benchMesh.setMatrixAt(i, dummy.matrix)
  })
  benchMesh.castShadow = true
  benchMesh.frustumCulled = false
  cityGroup.add(benchMesh)

  const hydrantMesh = new THREE.InstancedMesh(hydrantGeo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.3 }), hydrantSpots.length)
  hydrantSpots.forEach((b, i) => {
    dummy.position.set(b.x, 0.17, b.z)
    dummy.rotation.set(0, 0, 0)
    dummy.scale.setScalar(1)
    dummy.updateMatrix()
    hydrantMesh.setMatrixAt(i, dummy.matrix)
  })
  hydrantMesh.frustumCulled = false
  cityGroup.add(hydrantMesh)

  const umbrellaMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide })
  const umbrellaMesh = new THREE.InstancedMesh(umbrellaGeo(), umbrellaMat, umbrellas.length)
  umbrellas.forEach((u, i) => {
    dummy.position.set(u.x, 0.045, u.z)
    dummy.rotation.set(0, rng() * Math.PI, 0)
    dummy.scale.setScalar(rand(0.85, 1.15))
    dummy.updateMatrix()
    umbrellaMesh.setMatrixAt(i, dummy.matrix)
    umbrellaMesh.setColorAt(i, new THREE.Color(u.c))
  })
  umbrellaMesh.castShadow = true
  umbrellaMesh.frustumCulled = false
  cityGroup.add(umbrellaMesh)

  // towels
  const towelGeos = towels.map((t) => flatRect(1.8, 3.4, t.x, t.z, 0.055, t.c))
  if (towelGeos.length) addMerged(towelGeos, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), false)

  /* ================================================================ */
  /*  SPAWN                                                           */
  /* ================================================================ */
  const spawn = {
    position: new THREE.Vector3(B(566), 0.17, 140),
    yaw: 1.06,
    car: { x: B(561.5), z: 137.6, heading: 4.2 },
  }

  /* ---------------- collision helpers ---------------- */
  function groundHeightAt(x, z) {
    if (x > CITY_HALF + 4) {
      if (x > B(548) && x < B(628) && z > 98 && z < 178) return 0.195
      if (x < B(548)) return 0.205
      return 0.045
    }
    const bx = Math.floor((x - roadAt(0)) / PITCH)
    const bz = Math.floor((z - roadAt(0)) / PITCH)
    if (bx < 0 || bz < 0 || bx >= GRID || bz >= GRID) return 0.03
    const lx = x - (roadAt(bx) + ROAD_W / 2)
    const lz = z - (roadAt(bz) + ROAD_W / 2)
    if (lx > 0 && lx < BLOCK_W && lz > 0 && lz < BLOCK_W) return 0.175
    return 0.035
  }

  function isInsideBuilding(x, z, radius) {
    for (const c of colliders) {
      if (x > c.x1 - radius && x < c.x2 + radius && z > c.z1 - radius && z < c.z2 + radius) return c
    }
    return null
  }

  return {
    colliders,
    blockTypes,
    paths,
    parkedCars,
    spawn,
    sun,
    sunDir: SUN_DIR.clone(),
    sky,
    water,
    waterMat,
    clouds,
    ferris,
    beachEnd: BEACH_END,
    cityHalf: CITY_HALF,
    roadAt,
    blockCenter,
    groundHeightAt,
    isInsideBuilding,
    update(t, dt) {
      waterMat.uniforms.uTime.value = t
      clouds.rotation.y = t * 0.0016
      ferris.rotation.x = t * 0.12
      foamTex.offset.x = (foamTex.offset.x + dt * 0.03) % 1
      sky.position.set(0, 0, 0)
      sunGroup.position.set(0, 0, 0)
    },
  }
}
