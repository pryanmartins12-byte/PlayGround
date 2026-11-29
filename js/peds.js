import * as THREE from '../vendor/three.module.js'
import { pedParts } from './geo.js'

const SHIRTS = [0xd94a3d, 0x2f6fb0, 0xe8d8b0, 0x3a8a5a, 0x8a3a6a, 0x2c2f33, 0xd8a02a, 0xf2f2f2, 0x6a4a2c, 0x4a6a8a, 0xc26a9a, 0x7a8a3a]
const PANTS = [0x2f3642, 0x3a3a3a, 0x4a5568, 0x6a5a48, 0x1e2228, 0x4a3a2c]
const SKINS = [0xf1c9a5, 0xe0ae84, 0xc58a5c, 0xa86e44, 0x7a4b2c, 0xe8b98f]

function mulberry32(seed) {
  let a = seed >>> 0
  return function () {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function preparePath(points) {
  const segs = []
  let total = 0
  for (let i = 0; i < points.length; i++) {
    const a = points[i]
    const b = points[(i + 1) % points.length]
    const len = Math.hypot(b[0] - a[0], b[1] - a[1])
    segs.push({ a, b, len, start: total, dirX: (b[0] - a[0]) / len, dirZ: (b[1] - a[1]) / len })
    total += len
  }
  return { segs, total }
}

export function createPeds(scene, world) {
  const rng = mulberry32(31337)
  const parts = pedParts()
  const pedList = []

  const paths = world.paths.map((p) => preparePath(p.points))
  // boardwalk loop
  const boardwalk = preparePath([[540, -505], [546, -505], [546, 505], [540, 505]])
  // loop around the spawn parking lot so there is life right where the player starts
  const spawnLot = preparePath([[552, 104], [624, 104], [624, 172], [552, 172]])

  const spawnPed = (path, s) => {
    const dir = rng() > 0.5 ? 1 : -1
    pedList.push({
      path,
      s,
      dir,
      speed: 1.1 + rng() * 0.9,
      phase: rng() * Math.PI * 2,
      idle: rng() > 0.78,
      idleT: rng() * 5,
      scared: 0,
      down: 0,
      heading: 0,
      x: 0,
      z: 0,
      shirt: SHIRTS[Math.floor(rng() * SHIRTS.length)],
      pants: PANTS[Math.floor(rng() * PANTS.length)],
      skin: SKINS[Math.floor(rng() * SKINS.length)],
      scale: 0.92 + rng() * 0.16,
      ground: 0.17,
    })
  }

  // distribute around block paths
  for (let i = 0; i < 58; i++) {
    const path = paths[Math.floor(rng() * paths.length)]
    spawnPed(path, rng() * path.total)
  }
  for (let i = 0; i < 14; i++) spawnPed(boardwalk, rng() * boardwalk.total)
  for (let i = 0; i < 8; i++) spawnPed(spawnLot, rng() * spawnLot.total)

  const count = pedList.length
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0.02 })
  const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.75, metalness: 0.02 })
  const legMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0.02 })

  const shirts = new THREE.InstancedMesh(parts.shirt, shirtMat, count)
  const heads = new THREE.InstancedMesh(parts.skin, headMat, count)
  const legL = new THREE.InstancedMesh(parts.leg, legMat, count)
  const legR = new THREE.InstancedMesh(parts.leg, legMat, count)
  for (const m of [shirts, heads, legL, legR]) {
    m.frustumCulled = false
    m.castShadow = true
    m.receiveShadow = true
    scene.add(m)
  }

  const c = new THREE.Color()
  pedList.forEach((p, i) => {
    shirts.setColorAt(i, c.setHex(p.shirt))
    heads.setColorAt(i, c.setHex(p.skin))
    legL.setColorAt(i, c.setHex(p.pants))
    legR.setColorAt(i, c.setHex(p.pants))
  })
  for (const m of [shirts, heads, legL, legR]) if (m.instanceColor) m.instanceColor.needsUpdate = true

  const dummy = new THREE.Object3D()
  const mL = new THREE.Matrix4()
  const mR = new THREE.Matrix4()
  const tmpT = new THREE.Matrix4()
  const tmpR = new THREE.Matrix4()
  const tmpS = new THREE.Matrix4()

  function sample(path, s) {
    let t = ((s % path.total) + path.total) % path.total
    let seg = path.segs[path.segs.length - 1]
    for (const g of path.segs) { if (t < g.start + g.len) { seg = g; break } }
    const local = t - seg.start
    const x = seg.a[0] + seg.dirX * local
    const z = seg.a[1] + seg.dirZ * local
    return { x, z, dirX: seg.dirX, dirZ: seg.dirZ }
  }

  function update(dt, threat) {
    for (let i = 0; i < pedList.length; i++) {
      const p = pedList[i]
      if (p.down > 0) {
        p.down -= dt
        p.ground = world.groundHeightAt(p.x, p.z)
        const m = dummy.matrix
        m.makeRotationY(p.heading)
        m.multiply(tmpR.makeRotationZ(Math.PI / 2))
        m.setPosition(p.x, p.ground + 0.28, p.z)
        shirts.setMatrixAt(i, m)
        heads.setMatrixAt(i, m)
        tmpS.makeScale(0.001, 0.001, 0.001)
        legL.setMatrixAt(i, tmpS)
        legR.setMatrixAt(i, tmpS)
        continue
      }
      // fear response
      if (threat) {
        const dx = p.x - threat.x, dz = p.z - threat.z
        const d = Math.hypot(dx, dz)
        if (d < 11 && threat.speed > 6) p.scared = Math.max(p.scared, 2.2)
        else if (d < 6 && threat.speed > 2) p.scared = Math.max(p.scared, 1.2)
      }
      if (p.scared > 0) p.scared -= dt
      if (p.idle && p.scared <= 0) {
        p.idleT -= dt
        if (p.idleT < 0) { p.idle = false; p.idleT = 3 + rng() * 6 }
      } else if (!p.idle && p.scared <= 0 && rng() < dt * 0.03) {
        p.idle = true
        p.idleT = 2 + rng() * 5
      }

      const running = p.scared > 0
      const spd = p.idle ? 0 : p.speed * (running ? 2.7 : 1)
      if (spd > 0) {
        p.s += p.dir * spd * dt
        p.phase += spd * dt * 3.2
      }
      const s = sample(p.path, p.s)
      p.x = s.x
      p.z = s.z
      const targetHeading = Math.atan2(s.dirX * p.dir, s.dirZ * p.dir)
      let diff = targetHeading - p.heading
      while (diff > Math.PI) diff -= Math.PI * 2
      while (diff < -Math.PI) diff += Math.PI * 2
      p.heading += THREE.MathUtils.clamp(diff, -6 * dt, 6 * dt)
      p.ground = world.groundHeightAt(p.x, p.z)

      const bob = spd > 0 ? Math.abs(Math.sin(p.phase)) * 0.045 : Math.sin(p.phase * 0.6) * 0.008
      const swing = spd > 0 ? Math.sin(p.phase) * (running ? 0.85 : 0.55) : 0
      const scale = p.scale

      dummy.position.set(p.x, p.ground + bob, p.z)
      dummy.rotation.set(0, p.heading, 0)
      dummy.scale.setScalar(scale)
      dummy.updateMatrix()
      shirts.setMatrixAt(i, dummy.matrix)
      heads.setMatrixAt(i, dummy.matrix)

      for (const [mesh, side, sw] of [[legL, -0.105, swing], [legR, 0.105, -swing]]) {
        mL.makeRotationY(p.heading)
        mL.setPosition(p.x, p.ground + bob + 0.82 * scale, p.z)
        mL.multiply(tmpT.makeTranslation(side * scale, 0, 0))
        mL.multiply(tmpR.makeRotationX(sw))
        mL.multiply(tmpS.makeScale(scale, scale, scale))
        mesh.setMatrixAt(i, mL)
      }
    }
    shirts.instanceMatrix.needsUpdate = true
    heads.instanceMatrix.needsUpdate = true
    legL.instanceMatrix.needsUpdate = true
    legR.instanceMatrix.needsUpdate = true
  }

  function knock(x, z, radius, power = 1) {
    for (const p of pedList) {
      if (p.down > 0) continue
      const d = Math.hypot(p.x - x, p.z - z)
      if (d < radius) {
        p.down = 2.4 + Math.random() * 2
        p.scared = 4
      }
    }
  }

  return { update, knock, list: pedList }
}
