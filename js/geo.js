import * as THREE from '../vendor/three.module.js'

/* ------------------------------------------------------------------ */
/*  Geometry helpers                                                  */
/* ------------------------------------------------------------------ */
export function paint(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo
  const c = new THREE.Color(color)
  const n = g.getAttribute('position').count
  const arr = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r
    arr[i * 3 + 1] = c.g
    arr[i * 3 + 2] = c.b
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3))
  if (!g.getAttribute('uv')) {
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2))
  }
  return g
}

export function mergeGeos(list) {
  const geos = []
  for (const item of list) {
    if (!item) continue
    let g = item
    if (g.index) g = g.toNonIndexed()
    if (!g.getAttribute('color')) paint(g, 0xffffff)
    if (!g.getAttribute('uv')) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count * 2), 2))
    geos.push(g)
  }
  if (!geos.length) return null
  let total = 0
  for (const g of geos) total += g.getAttribute('position').count
  const pos = new Float32Array(total * 3)
  const nor = new Float32Array(total * 3)
  const uv = new Float32Array(total * 2)
  const col = new Float32Array(total * 3)
  let o = 0
  for (const g of geos) {
    const p = g.getAttribute('position')
    const n = g.getAttribute('normal')
    const u = g.getAttribute('uv')
    const c = g.getAttribute('color')
    pos.set(p.array, o * 3)
    if (n) nor.set(n.array, o * 3)
    if (u) uv.set(u.array, o * 2)
    col.set(c.array, o * 3)
    o += p.count
  }
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  out.setAttribute('color', new THREE.BufferAttribute(col, 3))
  out.computeBoundingSphere()
  return out
}

export function box(w, h, d, color, x = 0, y = 0, z = 0, ry = 0) {
  const g = paint(new THREE.BoxGeometry(w, h, d), color)
  if (ry) g.rotateY(ry)
  g.translate(x, y, z)
  return g
}

export function cyl(rt, rb, h, seg, color, x = 0, y = 0, z = 0, rx = 0, rz = 0) {
  const g = paint(new THREE.CylinderGeometry(rt, rb, h, seg), color)
  if (rx) g.rotateX(rx)
  if (rz) g.rotateZ(rz)
  g.translate(x, y, z)
  return g
}

export function sphere(r, color, x = 0, y = 0, z = 0, seg = 10) {
  const g = paint(new THREE.IcosahedronGeometry(r, 1), color)
  g.translate(x, y, z)
  return g
}

/* Facade UVs in world units so window size stays constant */
export function facadeBox(w, h, d, color, tile = 13.6, floor = 13.6) {
  const g = new THREE.BoxGeometry(w, h, d)
  const pos = g.getAttribute('position')
  const nor = g.getAttribute('normal')
  const uv = g.getAttribute('uv')
  for (let i = 0; i < pos.count; i++) {
    const nx = nor.getX(i), ny = nor.getY(i), nz = nor.getZ(i)
    const px = pos.getX(i), py = pos.getY(i) + h / 2, pz = pos.getZ(i)
    let u, v
    if (Math.abs(nx) > 0.5) { u = pz / tile; v = py / floor }
    else if (Math.abs(nz) > 0.5) { u = px / tile; v = py / floor }
    else { u = px / tile; v = pz / tile }
    uv.setXY(i, u, v)
  }
  return paint(g, color)
}

export function gableRoof(w, d, h, color, x = 0, y = 0, z = 0) {
  const hw = w / 2, hd = d / 2
  const verts = [
    // left slope
    -hw, 0, -hd, 0, h, -hd, 0, h, hd,
    -hw, 0, -hd, 0, h, hd, -hw, 0, hd,
    // right slope
    hw, 0, -hd, hw, 0, hd, 0, h, hd,
    hw, 0, -hd, 0, h, hd, 0, h, -hd,
    // gable end front (-z)
    -hw, 0, -hd, hw, 0, -hd, 0, h, -hd,
    // gable end back (+z)
    hw, 0, hd, -hw, 0, hd, 0, h, hd,
  ]
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3))
  g.computeVertexNormals()
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((verts.length / 3) * 2), 2))
  paint(g, color)
  g.translate(x, y, z)
  return g
}

/* ------------------------------------------------------------------ */
/*  Vegetation                                                        */
/* ------------------------------------------------------------------ */
export function streetTreeGeo(seed = 1) {
  const geos = []
  const rnd = (i) => (Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453) % 1
  geos.push(cyl(0.16, 0.26, 2.4, 5, 0x5a4432, 0, 1.2, 0))
  const greens = [0x3f6b2e, 0x4c7c36, 0x365d27]
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2
    const r = 0.75 + Math.abs(rnd(i)) * 0.5
    const s = 1.05 + Math.abs(rnd(i + 5)) * 0.55
    const g = paint(new THREE.IcosahedronGeometry(s, 0), greens[i % 3])
    g.translate(Math.cos(a) * r, 3.1 + Math.abs(rnd(i + 9)) * 1.1, Math.sin(a) * r)
    geos.push(g)
  }
  return mergeGeos(geos)
}

export function palmGeo(seed = 1) {
  const geos = []
  const rnd = (i) => Math.abs((Math.sin(seed * 7.31 + i * 45.19) * 1000) % 1)
  const h = 7 + rnd(1) * 4
  const bend = 1.4 + rnd(2) * 1.2
  // curved trunk from tube
  const pts = []
  for (let i = 0; i <= 5; i++) {
    const t = i / 5
    pts.push(new THREE.Vector3(Math.sin(t * 1.2) * bend, t * h, Math.cos(t * 0.7) * bend * 0.25))
  }
  const curve = new THREE.CatmullRomCurve3(pts)
  const trunk = paint(new THREE.TubeGeometry(curve, 8, 0.24, 6, false), 0x9c7c52)
  // taper illusion with darker base
  geos.push(trunk)
  const top = pts[pts.length - 1]
  // fronds
  const frondCount = 9
  for (let f = 0; f < frondCount; f++) {
    const ang = (f / frondCount) * Math.PI * 2 + rnd(f) * 0.5
    const len = 3.2 + rnd(f + 3) * 1.6
    const droop = 1.2 + rnd(f + 7) * 1.0
    const verts = []
    const segs = 5
    for (let s = 0; s < segs; s++) {
      const t0 = s / segs, t1 = (s + 1) / segs
      const p0 = frondPoint(t0, len, droop)
      const p1 = frondPoint(t1, len, droop)
      const w0 = 0.55 * (1 - t0 * 0.85)
      const w1 = 0.55 * (1 - t1 * 0.85)
      const cos = Math.cos(ang), sin = Math.sin(ang)
      // perpendicular width in horizontal plane
      const ax = -sin, az = cos
      const q = [
        [p0.x - ax * w0, p0.y, p0.z - az * w0],
        [p0.x + ax * w0, p0.y, p0.z + az * w0],
        [p1.x - ax * w1, p1.y, p1.z - az * w1],
        [p1.x + ax * w1, p1.y, p1.z + az * w1],
      ]
      // rotate the whole frond direction by ang: p already along x, rotate
      const rot = (p) => [p[0] * cos - p[2] * sin, p[1], p[0] * sin + p[2] * cos]
      const a0 = rot(q[0]), a1 = rot(q[1]), b0 = rot(q[2]), b1 = rot(q[3])
      verts.push(...a0, ...b0, ...a1, ...a1, ...b0, ...b1)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3))
    g.computeVertexNormals()
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((verts.length / 3) * 2), 2))
    paint(g, f % 2 ? 0x3e7a33 : 0x4f8f3c)
    g.translate(top.x, top.y, top.z)
    geos.push(g)
  }
  // coconut cluster
  for (let i = 0; i < 3; i++) {
    const g = sphere(0.22, 0x6b5232, top.x + (i - 1) * 0.28, top.y - 0.35, top.z + 0.1 * i, 5)
    geos.push(g)
  }
  return mergeGeos(geos)
}

function frondPoint(t, len, droop) {
  return new THREE.Vector3(t * len, -droop * t * t + Math.sin(t * Math.PI) * 0.5, 0)
}

/* ------------------------------------------------------------------ */
/*  Street furniture                                                  */
/* ------------------------------------------------------------------ */
export function lampGeo() {
  const geos = []
  geos.push(cyl(0.09, 0.13, 6.2, 6, 0x2e3236, 0, 3.1, 0))
  geos.push(box(1.5, 0.09, 0.12, 0x2e3236, 0.7, 6.15, 0))
  geos.push(box(0.55, 0.16, 0.3, 0x454a4f, 1.35, 6.05, 0))
  geos.push(box(0.4, 0.05, 0.22, 0xfff3c4, 1.35, 5.95, 0))
  return mergeGeos(geos)
}

export function trafficLightGeo() {
  const geos = []
  geos.push(cyl(0.1, 0.13, 5.6, 6, 0x2c3034, 0, 2.8, 0))
  geos.push(box(2.4, 0.12, 0.12, 0x2c3034, 1.15, 5.55, 0))
  geos.push(box(0.42, 1.05, 0.3, 0x1f2326, 2.3, 5.0, 0))
  geos.push(sphere(0.12, 0xff3b2f, 2.3, 5.3, 0.16, 6))
  geos.push(sphere(0.12, 0x332a12, 2.3, 5.0, 0.16, 6))
  geos.push(sphere(0.12, 0x39d05a, 2.3, 4.7, 0.16, 6))
  return mergeGeos(geos)
}

export function benchGeo() {
  const geos = []
  geos.push(box(2.2, 0.1, 0.6, 0x6a4a2c, 0, 0.55, 0))
  geos.push(box(2.2, 0.5, 0.08, 0x6a4a2c, 0, 0.85, -0.28))
  geos.push(box(0.1, 0.55, 0.55, 0x30343a, -0.95, 0.28, 0))
  geos.push(box(0.1, 0.55, 0.55, 0x30343a, 0.95, 0.28, 0))
  return mergeGeos(geos)
}

export function hydrantGeo() {
  const geos = []
  geos.push(cyl(0.18, 0.22, 0.7, 8, 0xc8332c, 0, 0.35, 0))
  geos.push(cyl(0.12, 0.12, 0.22, 8, 0xc8332c, 0, 0.78, 0))
  geos.push(box(0.62, 0.14, 0.14, 0xa82822, 0, 0.5, 0))
  return mergeGeos(geos)
}

export function umbrellaGeo() {
  const geos = []
  geos.push(cyl(0.05, 0.05, 2.6, 6, 0xe8e8e8, 0, 1.3, 0))
  const canopy = paint(new THREE.ConeGeometry(2.0, 0.55, 10, 1, true), 0xffffff)
  canopy.translate(0, 2.6, 0)
  geos.push(canopy)
  return mergeGeos(geos)
}

/* ------------------------------------------------------------------ */
/*  Cars                                                              */
/* ------------------------------------------------------------------ */
const CAR_TYPES = {
  sedan: { L: 4.6, W: 1.92, bodyH: 0.66, cabinL: 2.2, cabinH: 0.56, cabinOff: -0.1, wheelR: 0.36, wheelZ: 1.42, wheelX: 0.96, van: false },
  sports: { L: 4.35, W: 2.02, bodyH: 0.56, cabinL: 1.85, cabinH: 0.44, cabinOff: -0.28, wheelR: 0.39, wheelZ: 1.38, wheelX: 1.0, spoiler: true },
  taxi: { L: 4.7, W: 1.94, bodyH: 0.68, cabinL: 2.25, cabinH: 0.58, cabinOff: -0.05, wheelR: 0.37, wheelZ: 1.45, wheelX: 0.97, taxi: true },
  van: { L: 5.2, W: 2.06, bodyH: 0.95, cabinL: 3.2, cabinH: 0.85, cabinOff: -0.3, wheelR: 0.4, wheelZ: 1.65, wheelX: 1.0, van: true },
  police: { L: 4.7, W: 1.96, bodyH: 0.67, cabinL: 2.3, cabinH: 0.56, cabinOff: -0.08, wheelR: 0.37, wheelZ: 1.45, wheelX: 0.98, police: true },
}

export function carDims(type) { return CAR_TYPES[type] || CAR_TYPES.sedan }

function roundedRectShape(w, h, r) {
  const s = new THREE.Shape()
  const x = -w / 2, y = 0
  s.moveTo(x + r, y)
  s.lineTo(x + w - r, y)
  s.quadraticCurveTo(x + w, y, x + w, y + r)
  s.lineTo(x + w, y + h - r)
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  s.lineTo(x + r, y + h)
  s.quadraticCurveTo(x, y + h, x, y + h - r)
  s.lineTo(x, y + r)
  s.quadraticCurveTo(x, y, x + r, y)
  return s
}

export function carParts(type) {
  const d = CAR_TYPES[type] || CAR_TYPES.sedan
  const paintGeos = []
  const trimGeos = []

  const bodyShape = roundedRectShape(d.L, d.bodyH, 0.2)
  const body = new THREE.ExtrudeGeometry(bodyShape, {
    depth: d.W, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.07, bevelSegments: 2, steps: 1, curveSegments: 4,
  })
  body.translate(0, 0, -d.W / 2)
  body.rotateY(-Math.PI / 2)
  body.translate(0, 0.28, 0)
  paintGeos.push(paint(body, 0xffffff))

  // cabin
  const cabH = d.cabinH
  const shape = new THREE.Shape()
  const cl = d.cabinL
  shape.moveTo(-cl / 2, 0)
  shape.lineTo(cl / 2, 0)
  shape.lineTo(cl / 2 - 0.55, cabH)
  shape.lineTo(-cl / 2 + 0.5, cabH)
  shape.closePath()
  const cab = new THREE.ExtrudeGeometry(shape, {
    depth: d.W - 0.28, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 1, steps: 1,
  })
  cab.translate(0, 0, -(d.W - 0.28) / 2)
  cab.rotateY(-Math.PI / 2)
  cab.translate(0, 0.28 + d.bodyH - 0.06, d.cabinOff)
  trimGeos.push(paint(cab, 0x1a2530))

  // roof
  const roof = box(d.W - 0.42, 0.09, cl * 0.52, 0xffffff, 0, 0.28 + d.bodyH + cabH - 0.03, d.cabinOff - 0.02)
  paintGeos.push(roof)

  // bumpers / skirts
  trimGeos.push(box(d.W + 0.04, 0.18, 0.24, 0x24262a, 0, 0.38, d.L / 2 - 0.06))
  trimGeos.push(box(d.W + 0.04, 0.18, 0.24, 0x24262a, 0, 0.38, -d.L / 2 + 0.06))
  trimGeos.push(box(d.W + 0.02, 0.1, d.L * 0.6, 0x202226, 0, 0.3, 0))

  // fender flares keep the wheels readable from the chase camera
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      trimGeos.push(box(0.16, 0.2, 0.92, 0x1d1f23, sx * (d.W / 2 + 0.04), 0.56, sz * d.wheelZ))
    }
  }
  // grille, plates, mirrors and door handles
  trimGeos.push(box(d.W * 0.46, 0.2, 0.08, 0x181a1d, 0, 0.62, d.L / 2 + 0.02))
  trimGeos.push(box(0.52, 0.16, 0.04, 0xe8e4d8, 0, 0.5, d.L / 2 + 0.055))
  trimGeos.push(box(0.52, 0.16, 0.04, 0xe8e4d8, 0, 0.5, -d.L / 2 - 0.055))
  for (const sx of [-1, 1]) {
    trimGeos.push(box(0.14, 0.11, 0.22, 0x24262a, sx * (d.W / 2 + 0.1), 0.28 + d.bodyH + d.cabinH * 0.58, d.cabinOff + cl * 0.42))
    trimGeos.push(box(0.05, 0.05, 0.26, 0xb9bcc0, sx * (d.W / 2 + 0.02), 0.28 + d.bodyH * 0.62, d.cabinOff + 0.12))
  }

  // lights
  trimGeos.push(box(0.4, 0.13, 0.08, 0xfff6d8, -d.W / 2 + 0.36, 0.62, d.L / 2 + 0.01))
  trimGeos.push(box(0.4, 0.13, 0.08, 0xfff6d8, d.W / 2 - 0.36, 0.62, d.L / 2 + 0.01))
  trimGeos.push(box(0.36, 0.11, 0.07, 0xd42a22, -d.W / 2 + 0.32, 0.63, -d.L / 2 - 0.01))
  trimGeos.push(box(0.36, 0.11, 0.07, 0xd42a22, d.W / 2 - 0.32, 0.63, -d.L / 2 - 0.01))

  if (d.spoiler) {
    paintGeos.push(box(d.W - 0.3, 0.08, 0.42, 0xffffff, 0, 0.28 + d.bodyH + 0.16, -d.L / 2 + 0.3))
    trimGeos.push(box(0.08, 0.24, 0.1, 0x202226, -d.W / 2 + 0.3, 0.28 + d.bodyH + 0.02, -d.L / 2 + 0.3))
    trimGeos.push(box(0.08, 0.24, 0.1, 0x202226, d.W / 2 - 0.3, 0.28 + d.bodyH + 0.02, -d.L / 2 + 0.3))
  }
  if (d.taxi) {
    paintGeos.push(box(0.85, 0.22, 0.34, 0xffd21e, 0, 0.28 + d.bodyH + cabH + 0.14, d.cabinOff))
  }
  if (d.police) {
    trimGeos.push(box(1.2, 0.14, 0.34, 0x1b1e22, 0, 0.28 + d.bodyH + cabH + 0.12, d.cabinOff))
    trimGeos.push(box(0.42, 0.16, 0.26, 0xff2a2a, -0.32, 0.28 + d.bodyH + cabH + 0.22, d.cabinOff))
    trimGeos.push(box(0.42, 0.16, 0.26, 0x2a6bff, 0.32, 0.28 + d.bodyH + cabH + 0.22, d.cabinOff))
  }

  const wheelGeo = (() => {
    const tire = paint(new THREE.CylinderGeometry(d.wheelR, d.wheelR, 0.27, 14), 0x181a1c)
    tire.rotateZ(Math.PI / 2)
    const rim = paint(new THREE.CylinderGeometry(d.wheelR * 0.55, d.wheelR * 0.55, 0.29, 10), 0xb9bcc0)
    rim.rotateZ(Math.PI / 2)
    const hub = paint(new THREE.CylinderGeometry(d.wheelR * 0.18, d.wheelR * 0.18, 0.31, 8), 0x6b6f74)
    hub.rotateZ(Math.PI / 2)
    return mergeGeos([tire, rim, hub])
  })()

  return {
    paint: mergeGeos(paintGeos),
    trim: mergeGeos(trimGeos),
    wheel: wheelGeo,
    dims: d,
    wheels: [
      new THREE.Vector3(-d.wheelX - 0.16, d.wheelR, d.wheelZ),
      new THREE.Vector3(d.wheelX + 0.16, d.wheelR, d.wheelZ),
      new THREE.Vector3(-d.wheelX - 0.16, d.wheelR, -d.wheelZ),
      new THREE.Vector3(d.wheelX + 0.16, d.wheelR, -d.wheelZ),
    ],
  }
}

/* ------------------------------------------------------------------ */
/*  Pedestrians                                                       */
/* ------------------------------------------------------------------ */
export function pedParts() {
  const torso = paint(new THREE.BoxGeometry(0.44, 0.62, 0.26), 0xffffff)
  torso.translate(0, 1.16, 0)
  const shoulders = paint(new THREE.CapsuleGeometry(0.09, 0.26, 3, 6), 0xffffff)
  shoulders.rotateZ(Math.PI / 2)
  shoulders.translate(0, 1.42, 0)
  const armL = paint(new THREE.CapsuleGeometry(0.068, 0.4, 3, 6), 0xffffff)
  armL.translate(-0.275, 1.12, 0)
  const armR = paint(new THREE.CapsuleGeometry(0.068, 0.4, 3, 6), 0xffffff)
  armR.translate(0.275, 1.12, 0)
  const shirt = mergeGeos([torso, shoulders, armL, armR])

  const head = paint(new THREE.SphereGeometry(0.14, 10, 8), 0xffffff)
  head.translate(0, 1.63, 0)
  const hair = paint(new THREE.SphereGeometry(0.145, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), 0x3a2e24)
  hair.translate(0, 1.65, -0.01)
  const skin = mergeGeos([head, hair])

  const leg = paint(new THREE.CapsuleGeometry(0.085, 0.62, 3, 6), 0xffffff)
  leg.translate(0, -0.37, 0)
  const arm = paint(new THREE.CapsuleGeometry(0.07, 0.42, 3, 6), 0xffffff)
  arm.translate(0, -0.26, 0)

  return { shirt, skin, leg, arm }
}
