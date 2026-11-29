import * as THREE from '../vendor/three.module.js'
import { carParts } from './geo.js'
import { roadAt, GRID } from './world.js'

const TYPES = ['sedan', 'sports', 'taxi', 'van', 'police']
const LANE = 4.8

function mulberry32(seed) {
  let a = seed >>> 0
  return function () {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const COLORS = [0xc23a30, 0x2f4f7a, 0xe8e6de, 0x25282c, 0x7d8288, 0x8a6a2c, 0x3f6b52, 0x6a2f4d, 0xe0b23a, 0x3a6ea8, 0xd8d2c4]

export function createFleet(scene, world) {
  const rng = mulberry32(777)
  const rand = (a, b) => a + rng() * (b - a)
  const cars = []

  const makeCar = (type, x, z, heading, color, opts = {}) => {
    const car = {
      type,
      color: color ?? COLORS[Math.floor(rng() * COLORS.length)],
      pos: new THREE.Vector3(x, 0, z),
      heading,
      speed: 0,
      steer: 0,
      wheelSpin: 0,
      ai: opts.ai ?? false,
      player: false,
      occupied: opts.occupied ?? false,
      node: null,
      dir: null,
      target: null,
      colorObj: null,
    }
    cars.push(car)
    return car
  }

  // parked cars from world
  for (const p of world.parkedCars) {
    makeCar(p.type, p.x, p.z, p.heading, p.color)
  }

  // traffic
  const trafficCount = 18
  let tries = 0
  while (cars.filter((c) => c.ai).length < trafficCount && tries++ < 300) {
    const i = Math.floor(rand(1, GRID - 1))
    const j = Math.floor(rand(1, GRID - 1))
    const dirs = [[0, 1], [0, -1], [1, 0], [-1, 0]]
    const [di, dj] = dirs[Math.floor(rng() * 4)]
    const ti = i + di, tj = j + dj
    if (ti < 0 || tj < 0 || ti > GRID || tj > GRID) continue
    const right = { x: dj, z: -di }
    const x = roadAt(i) + right.x * LANE + rand(-1.5, 1.5)
    const z = roadAt(j) + right.z * LANE + rand(-1.5, 1.5)
    if (cars.some((c) => c.ai && Math.hypot(c.pos.x - x, c.pos.z - z) < 28)) continue
    if (Math.hypot(x - world.spawn.position.x, z - world.spawn.position.z) < 25) continue
    const type = TYPES[Math.floor(rng() * TYPES.length)]
    const car = makeCar(type, x, z, Math.atan2(right.x * 0 + di, dj), null, { ai: true, occupied: true })
    car.node = { i, j }
    car.dir = { i: di, j: dj }
    car.target = { i: ti, j: tj }
    car.speed = rand(7, 13)
  }

  // two guaranteed boulevard cars so the spawn view always has moving traffic
  const eastNorth = makeCar('taxi', roadAt(9) + LANE, roadAt(5), 0, 0xe0b23a, { ai: true, occupied: true })
  eastNorth.node = { i: 9, j: 5 }
  eastNorth.dir = { i: 0, j: 1 }
  eastNorth.target = { i: 9, j: 6 }
  eastNorth.speed = 11
  eastNorth.baseSpeed = 11
  const eastSouth = makeCar('sedan', roadAt(9) - LANE, roadAt(7), Math.PI, 0x2f4f7a, { ai: true, occupied: true })
  eastSouth.node = { i: 9, j: 7 }
  eastSouth.dir = { i: 0, j: -1 }
  eastSouth.target = { i: 9, j: 6 }
  eastSouth.speed = 9
  eastSouth.baseSpeed = 9

  // build instanced meshes per type
  const parts = {}
  for (const t of TYPES) parts[t] = carParts(t)

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, metalness: 0.48, roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.14, envMapIntensity: 1.35,
  })
  const trimMat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.45, roughness: 0.38, envMapIntensity: 1 })
  const wheelMat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.35, roughness: 0.6 })

  const groups = {}
  for (const t of TYPES) {
    const list = cars.filter((c) => c.type === t)
    if (!list.length) continue
    const paint = new THREE.InstancedMesh(parts[t].paint, paintMat, list.length)
    paint.frustumCulled = false
    paint.castShadow = true
    paint.receiveShadow = true
    const trim = new THREE.InstancedMesh(parts[t].trim, trimMat, list.length)
    trim.frustumCulled = false
    trim.castShadow = true
    const wheels = new THREE.InstancedMesh(parts[t].wheel, wheelMat, list.length * 4)
    wheels.frustumCulled = false
    wheels.castShadow = true
    scene.add(paint, trim, wheels)
    list.forEach((car, idx) => {
      car.colorObj = new THREE.Color(car.color)
      paint.setColorAt(idx, car.colorObj)
    })
    paint.instanceColor.needsUpdate = true
    groups[t] = { list, paint, trim, wheels }
  }

  const dummy = new THREE.Object3D()
  const wheelDummy = new THREE.Object3D()
  const tmp = new THREE.Vector3()
  const UP = new THREE.Vector3(0, 1, 0)

  function update(dt, time) {
    for (const car of cars) {
      if (car.ai) updateAI(car, dt)
      const gy = world.groundHeightAt(car.pos.x, car.pos.z)
      car.pos.y = gy + 0.015
      if (car.ai) car.wheelSpin += car.speed * dt / 0.36
      // ground clamp & building avoidance handled in main for player
    }
    for (const t of TYPES) {
      const g = groups[t]
      if (!g) continue
      g.list.forEach((car, idx) => {
        dummy.position.copy(car.pos)
        dummy.rotation.set(0, car.heading, 0)
        dummy.scale.setScalar(1)
        dummy.updateMatrix()
        g.paint.setMatrixAt(idx, dummy.matrix)
        g.trim.setMatrixAt(idx, dummy.matrix)
        for (let w = 0; w < 4; w++) {
          const off = parts[t].wheels[w]
          tmp.set(off.x, off.y, off.z).applyAxisAngle(UP, car.heading)
          wheelDummy.position.set(car.pos.x + tmp.x, car.pos.y + off.y, car.pos.z + tmp.z)
          wheelDummy.rotation.set(car.wheelSpin, car.heading + (w < 2 ? car.steer : 0), 0, 'YXZ')
          wheelDummy.scale.setScalar(1)
          wheelDummy.updateMatrix()
          g.wheels.setMatrixAt(idx * 4 + w, wheelDummy.matrix)
        }
      })
      g.paint.instanceMatrix.needsUpdate = true
      g.trim.instanceMatrix.needsUpdate = true
      g.wheels.instanceMatrix.needsUpdate = true
    }
  }

  function updateAI(car, dt) {
    if (!car.target) return
    const right = { x: car.dir.j, z: -car.dir.i }
    const laneX = roadAt(car.target.i) + right.x * LANE
    const laneZ = roadAt(car.target.j) + right.z * LANE
    const dx = laneX - car.pos.x
    const dz = laneZ - car.pos.z
    const dist = Math.hypot(dx, dz)
    const desired = Math.atan2(dx, dz)
    let diff = desired - car.heading
    while (diff > Math.PI) diff -= Math.PI * 2
    while (diff < -Math.PI) diff += Math.PI * 2
    car.heading += THREE.MathUtils.clamp(diff, -2.2 * dt, 2.2 * dt)
    car.steer = THREE.MathUtils.clamp(diff * 0.7, -0.5, 0.5)

    // slow down for player or other cars ahead
    let targetSpeed = car.baseSpeed ?? 10
    for (const other of cars) {
      if (other === car) continue
      const ox = other.pos.x - car.pos.x
      const oz = other.pos.z - car.pos.z
      const d = Math.hypot(ox, oz)
      if (d < 13 && d > 0.1) {
        const fwd = Math.sin(car.heading) * ox + Math.cos(car.heading) * oz
        if (fwd > 0) targetSpeed = Math.min(targetSpeed, Math.max(0, (d - 5) * 1.6))
      }
    }
    car.speed += (targetSpeed - car.speed) * Math.min(1, dt * 2)
    car.pos.x += Math.sin(car.heading) * car.speed * dt
    car.pos.z += Math.cos(car.heading) * car.speed * dt

    if (dist < 5.5) {
      car.node = car.target
      pickNext(car)
    }
  }

  function pickNext(car) {
    const opts = []
    const { i, j } = car.node
    const back = { i: -car.dir.i, j: -car.dir.j }
    const choices = [
      { di: car.dir.i, dj: car.dir.j, w: 5 },
      { di: car.dir.j, dj: -car.dir.i, w: 2.4 },
      { di: -car.dir.j, dj: car.dir.i, w: 2.4 },
      { di: back.i, dj: back.j, w: 0.35 },
    ]
    for (const c of choices) {
      const ni = i + c.di, nj = j + c.dj
      if (ni < 0 || nj < 0 || ni > GRID || nj > GRID) continue
      opts.push({ ...c, ni, nj })
    }
    if (!opts.length) {
      car.dir = { i: 0, j: 1 }
      car.target = { i, j: Math.min(GRID, j + 1) }
      return
    }
    let total = opts.reduce((s, o) => s + o.w, 0)
    let r = rng() * total
    let chosen = opts[0]
    for (const o of opts) { r -= o.w; if (r <= 0) { chosen = o; break } }
    car.dir = { i: chosen.di, j: chosen.dj }
    car.target = { i: chosen.ni, j: chosen.nj }
  }

  function nearest(x, z, radius, filter) {
    let best = null, bd = radius
    for (const car of cars) {
      if (filter && !filter(car)) continue
      const d = Math.hypot(car.pos.x - x, car.pos.z - z)
      if (d < bd) { bd = d; best = car }
    }
    return best
  }

  // initialize speeds
  for (const c of cars) if (c.ai) c.baseSpeed = c.speed

  return { cars, update, nearest, groups }
}
