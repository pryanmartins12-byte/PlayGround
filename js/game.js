import * as THREE from '../vendor/three.module.js'
import { mergeGeos, paint } from './geo.js'

const UP = new THREE.Vector3(0, 1, 0)

function buildPlayerModel() {
  const group = new THREE.Group()
  const skin = new THREE.MeshStandardMaterial({ color: 0xc08a62, roughness: 0.72 })
  const jacket = new THREE.MeshStandardMaterial({ color: 0x6d4a31, roughness: 0.76 })
  const jacketDark = new THREE.MeshStandardMaterial({ color: 0x3f291b, roughness: 0.82 })
  const jeans = new THREE.MeshStandardMaterial({ color: 0x2c3648, roughness: 0.9 })
  const shoe = new THREE.MeshStandardMaterial({ color: 0x17181b, roughness: 0.6 })
  const shirt = new THREE.MeshStandardMaterial({ color: 0xd8d2c4, roughness: 0.85 })

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.32, 4, 12), jacket)
  torso.scale.set(1.12, 1, 0.74)
  torso.position.y = 1.17
  torso.castShadow = true
  group.add(torso)
  const hem = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.08, 0.29), jacketDark)
  hem.position.y = 0.86
  hem.castShadow = true
  group.add(hem)
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.5, 0.05), shirt)
  chest.position.set(0, 1.18, 0.145)
  group.add(chest)
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.31), jacketDark)
  collar.position.y = 1.47
  collar.castShadow = true
  group.add(collar)

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.1, 8), skin)
  neck.position.y = 1.53
  group.add(neck)
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 12), skin)
  head.position.y = 1.65
  head.castShadow = true
  group.add(head)
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.152, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), new THREE.MeshStandardMaterial({ color: 0x2a2019, roughness: 0.95 }))
  hair.position.set(0, 1.67, -0.008)
  hair.castShadow = true
  group.add(hair)

  const limbs = {}
  const mkArm = (side) => {
    const pivot = new THREE.Group()
    pivot.position.set(side * 0.335, 1.42, 0)
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.36, 4, 8), jacket)
    arm.position.y = -0.24
    arm.castShadow = true
    pivot.add(arm)
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), skin)
    hand.position.y = -0.47
    pivot.add(hand)
    group.add(pivot)
    return pivot
  }
  const mkLeg = (side) => {
    const pivot = new THREE.Group()
    pivot.position.set(side * 0.11, 0.84, 0)
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.5, 4, 8), jeans)
    leg.position.y = -0.33
    leg.castShadow = true
    pivot.add(leg)
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.12, 0.3), shoe)
    boot.position.set(0, -0.66, 0.05)
    boot.castShadow = true
    pivot.add(boot)
    group.add(pivot)
    return pivot
  }
  limbs.armL = mkArm(-1)
  limbs.armR = mkArm(1)
  limbs.legL = mkLeg(-1)
  limbs.legR = mkLeg(1)
  group.traverse((o) => { if (o.isMesh) o.castShadow = true })
  return { group, limbs }
}

function markerMesh() {
  const g = new THREE.Group()
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xffd23a, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 18, 24, 1, true), beamMat)
  beam.position.y = 9
  g.add(beam)
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 26, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }))
  inner.position.y = 13
  g.add(inner)
  const ring = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.22, 8, 40), new THREE.MeshBasicMaterial({ color: 0xffd23a, transparent: true, opacity: 0.85 }))
  ring.rotation.x = Math.PI / 2
  ring.position.y = 0.15
  g.add(ring)
  const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.9), new THREE.MeshStandardMaterial({ color: 0xffcf33, emissive: 0xffaa00, emissiveIntensity: 1.6, metalness: 0.4, roughness: 0.3 }))
  diamond.position.y = 4.4
  g.add(diamond)
  g.userData = { ring, diamond, beam, inner }
  return g
}

export class Game {
  constructor({ scene, camera, renderer, world, fleet, peds, audio, ui }) {
    this.scene = scene
    this.camera = camera
    this.renderer = renderer
    this.world = world
    this.fleet = fleet
    this.peds = peds
    this.audio = audio
    this.ui = ui

    const pm = buildPlayerModel()
    this.playerGroup = pm.group
    this.limbs = pm.limbs
    this.playerGroup.visible = false
    scene.add(this.playerGroup)

    this.player = {
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      heading: 0,
      phase: 0,
      health: 100,
      armor: 50,
    }
    this.car = null
    this.cameraYaw = world.spawn.yaw
    this.cameraPitch = 0.30
    this.cameraDist = 7.2
    this.camDist = 7.2
    this.camDistTarget = 7.2
    this.camPos = new THREE.Vector3()
    this.camLook = new THREE.Vector3()
    this.lastLook = 0
    this.joy = { x: 0, y: 0 }
    this.keys = new Set()
    this.running = false
    this.brakeHeld = false
    this.throttle = 0
    this.money = 0
    this.wanted = 0
    this.wantedTimer = 0
    this.mission = null
    this.pickups = []
    this.active = false
    this.paused = false
    this.hitCooldown = 0
    this.started = false
    this.time = 0
    this.distanceWalked = 0
    this.onEnterCar = null
    this.onExitCar = null
    this.district = ''
    this.mapOpen = false
    this.promptText = ''
    this.input = { x: 0, y: 0 }

    this.marker = markerMesh()
    this.marker.visible = false
    scene.add(this.marker)

    this.buildPickups()
    this.bindInput()
  }

  /* ------------------------------------------------------------ */
  /*  Setup                                                       */
  /* ------------------------------------------------------------ */
  buildPickups() {
    const spots = []
    const paths = this.world.paths
    for (let i = 0; i < 26; i++) {
      const path = paths[Math.floor(Math.random() * paths.length)]
      const p = path.points[Math.floor(Math.random() * path.points.length)]
      const x = p[0] + (Math.random() - 0.5) * 8
      const z = p[1] + (Math.random() - 0.5) * 8
      if (Math.hypot(x - this.world.spawn.position.x, z - this.world.spawn.position.z) < 20) continue
      if (this.world.isInsideBuilding(x, z, 1.2)) continue
      spots.push([x, z])
    }
    for (let i = 0; i < 8; i++) {
      spots.push([560 + Math.random() * 170, -460 + Math.random() * 920])
    }
    const geo = new THREE.OctahedronGeometry(0.62)
    const mat = new THREE.MeshStandardMaterial({ color: 0x4fe08a, emissive: 0x1f9a4e, emissiveIntensity: 1.4, metalness: 0.5, roughness: 0.25 })
    const glow = new THREE.SpriteMaterial({ map: null, color: 0x4fe08a, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false })
    for (const [x, z] of spots) {
      const m = new THREE.Mesh(geo, mat)
      m.position.set(x, 1.2, z)
      m.castShadow = true
      this.scene.add(m)
      const s = new THREE.Sprite(glow.clone())
      s.scale.setScalar(3.4)
      s.position.set(x, 1.2, z)
      this.scene.add(s)
      this.pickups.push({ mesh: m, glow: s, x, z, taken: false, phase: Math.random() * 6 })
    }
  }

  bindInput() {
    const canvas = this.renderer.domElement
    let dragging = false
    let lastX = 0, lastY = 0
    let pointerId = null

    canvas.addEventListener('pointerdown', (e) => {
      if (!this.active) return
      dragging = true
      pointerId = e.pointerId
      lastX = e.clientX
      lastY = e.clientY
      canvas.setPointerCapture?.(e.pointerId)
    })
    canvas.addEventListener('pointermove', (e) => {
      if (!dragging || e.pointerId !== pointerId) return
      const dx = e.clientX - lastX
      const dy = e.clientY - lastY
      lastX = e.clientX
      lastY = e.clientY
      this.cameraYaw -= dx * 0.0045
      this.cameraPitch = THREE.MathUtils.clamp(this.cameraPitch + dy * 0.0032, 0.04, 1.15)
      this.lastLook = this.time
    })
    const end = (e) => {
      if (e.pointerId === pointerId) { dragging = false; pointerId = null }
    }
    canvas.addEventListener('pointerup', end)
    canvas.addEventListener('pointercancel', end)
    canvas.addEventListener('wheel', (e) => {
      this.camDistTarget = THREE.MathUtils.clamp(this.camDistTarget + e.deltaY * 0.006, 3.4, 15)
    }, { passive: true })

    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase()
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault()
      if (this.keys.has(k)) return
      this.keys.add(k)
      if (!this.active) return
      if (k === 'e' || k === 'enter') this.toggleCar()
      if (k === 'h') this.audio.horn()
      if (k === 'm') this.toggleMap()
      if (k === 'p') this.togglePause()
      if (k === 'r') this.respawn()
      if (k === ' ') {
        if (this.car) this.brakeHeld = true
        else this.jump()
      }
    })
    window.addEventListener('keyup', (e) => {
      const k = e.key.toLowerCase()
      this.keys.delete(k)
      if (k === ' ') this.brakeHeld = false
    })
    window.addEventListener('blur', () => { this.keys.clear(); this.brakeHeld = false })

    // joystick
    const joy = document.getElementById('joystick')
    const knob = document.getElementById('stick-knob')
    if (joy && knob) {
      const setFromEvent = (e) => {
        const r = joy.getBoundingClientRect()
        const cx = r.left + r.width / 2
        const cy = r.top + r.height / 2
        let dx = e.clientX - cx
        let dy = e.clientY - cy
        const max = r.width * 0.38
        const d = Math.hypot(dx, dy)
        if (d > max) { dx = dx / d * max; dy = dy / d * max }
        knob.style.transform = `translate(${dx}px, ${dy}px)`
        this.joy.x = dx / max
        this.joy.y = -dy / max
      }
      let joyId = null
      joy.addEventListener('pointerdown', (e) => {
        joyId = e.pointerId
        joy.setPointerCapture(e.pointerId)
        setFromEvent(e)
        e.stopPropagation()
      })
      joy.addEventListener('pointermove', (e) => {
        if (e.pointerId !== joyId) return
        setFromEvent(e)
        e.stopPropagation()
      })
      const reset = (e) => {
        if (e.pointerId !== joyId) return
        joyId = null
        knob.style.transform = 'translate(0,0)'
        this.joy.x = 0
        this.joy.y = 0
      }
      joy.addEventListener('pointerup', reset)
      joy.addEventListener('pointercancel', reset)
    }

    const btn = (id, down, up) => {
      const el = document.getElementById(id)
      if (!el) return
      el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); down?.() })
      el.addEventListener('pointerup', (e) => { e.preventDefault(); e.stopPropagation(); up?.() })
      el.addEventListener('pointercancel', () => up?.())
      el.addEventListener('pointerleave', () => up?.())
    }
    btn('btn-car', () => this.toggleCar())
    btn('btn-run', () => { this.running = true }, () => { this.running = false })
    btn('btn-brake', () => { this.brakeHeld = true }, () => { this.brakeHeld = false })
    btn('btn-horn', () => this.audio.horn())
    const toggleMusic = () => { const on = this.audio.toggleMusic(); this.ui.setMusic(on) }
    btn('btn-music', toggleMusic)
    btn('btn-map', () => this.toggleMap())
    btn('btn-pause', () => this.togglePause())
    btn('btn-map-close', () => { if (this.mapOpen) this.toggleMap() })
  }

  /* ------------------------------------------------------------ */
  /*  Start / reset                                               */
  /* ------------------------------------------------------------ */
  start() {
    this.active = true
    this.started = true
    this.player.pos.copy(this.world.spawn.position)
    this.player.pos.y = this.world.groundHeightAt(this.player.pos.x, this.player.pos.z)
    this.player.heading = this.world.spawn.yaw + Math.PI
    this.cameraYaw = this.world.spawn.yaw
    this.cameraPitch = 0.25
    this.playerGroup.visible = true
    this.playerGroup.position.copy(this.player.pos)
    this.playerGroup.rotation.y = this.player.heading
    this.snapCamera()
    this.spawnMission(true)
    this.ui.showHud()
    this.updateHud()
  }

  snapCamera() {
    const target = this.cameraTarget()
    const cp = Math.cos(this.cameraPitch)
    const off = new THREE.Vector3(Math.sin(this.cameraYaw) * cp, Math.sin(this.cameraPitch), Math.cos(this.cameraYaw) * cp).multiplyScalar(this.camDistTarget)
    this.camPos.copy(target).add(off)
    this.camLook.copy(target)
    this.camera.position.copy(this.camPos)
    this.camera.lookAt(target)
  }

  cameraTarget() {
    const v = new THREE.Vector3()
    if (this.car) {
      v.set(this.car.pos.x, this.car.pos.y + 1.35, this.car.pos.z)
    } else {
      v.set(this.player.pos.x, this.player.pos.y + 1.5, this.player.pos.z)
    }
    return v
  }

  /* ------------------------------------------------------------ */
  /*  Actions                                                     */
  /* ------------------------------------------------------------ */
  toggleCar() {
    if (this.car) this.exitCar()
    else this.enterCar()
  }

  enterCar() {
    if (!this.active || this.car) return
    const near = this.fleet.nearest(this.player.pos.x, this.player.pos.z, 7.5, (c) => !c.player)
    if (!near) {
      this.ui.toast('NO VEHICLE NEARBY')
      return
    }
    near.player = true
    near.ai = false
    near.occupied = true
    near.speed = 0
    this.car = near
    this.playerGroup.visible = false
    this.camDistTarget = this.ui.isTouch ? 13.4 : 11.4
    this.cameraPitch = 0.24
    this.cameraYaw = near.heading + Math.PI
    this.audio.door()
    this.ui.setRadio('LIBERTY ROCK 97.8 — "LIBERTY THEME"')
    this.onEnterCar?.(near)
    this.ui.toast('VEHICLE ACQUIRED')
  }

  exitCar() {
    if (!this.car) return
    const car = this.car
    car.player = false
    car.ai = false
    car.speed = 0
    car.steer = 0
    const right = new THREE.Vector3(Math.cos(car.heading), 0, -Math.sin(car.heading))
    let placed = false
    for (const side of [1, -1]) {
      const px = car.pos.x + right.x * side * 2.6
      const pz = car.pos.z + right.z * side * 2.6
      if (!this.world.isInsideBuilding(px, pz, 0.6) && px < this.world.beachEnd - 2) {
        this.player.pos.set(px, this.world.groundHeightAt(px, pz), pz)
        placed = true
        break
      }
    }
    if (!placed) {
      this.player.pos.set(car.pos.x, car.pos.y, car.pos.z + 3)
    }
    this.player.heading = car.heading
    this.playerGroup.visible = true
    this.playerGroup.position.copy(this.player.pos)
    this.car = null
    this.camDistTarget = 7.2
    this.cameraPitch = 0.27
    this.audio.door()
    this.ui.setRadio(null)
    this.onExitCar?.(car)
  }

  jump() {
    if (this.car) return
    if (this.player.pos.y <= this.world.groundHeightAt(this.player.pos.x, this.player.pos.z) + 0.02) {
      this.player.vel.y = 6.2
    }
  }

  respawn() {
    if (this.car) this.exitCar()
    this.player.pos.copy(this.world.spawn.position)
    this.player.pos.y = this.world.groundHeightAt(this.player.pos.x, this.player.pos.z)
    this.player.vel.set(0, 0, 0)
    this.cameraYaw = this.world.spawn.yaw
    this.snapCamera()
    this.player.health = 100
    this.wanted = 0
    this.ui.toast('RETURNED TO HOVE BEACH')
  }

  toggleMap() {
    if (this.paused) return
    this.mapOpen = !this.mapOpen
    this.ui.setMap(this.mapOpen, this.mapState())
    if (this.mapOpen) this.audio.setEngine(false, 0, 0)
  }

  togglePause() {
    if (this.mapOpen) return
    this.paused = !this.paused
    this.ui.setPause(this.paused)
    if (this.paused) this.audio.setEngine(false, 0, 0)
  }

  mapState() {
    return {
      x: this.player.pos.x,
      z: this.player.pos.z,
      heading: this.car ? this.car.heading : this.player.heading,
      mission: this.mission,
      pickups: this.pickups,
      inCar: !!this.car,
    }
  }

  /* ------------------------------------------------------------ */
  /*  Update                                                      */
  /* ------------------------------------------------------------ */
  update(dt, time) {
    this.time = time
    if (!this.active || this.paused || this.mapOpen) return
    const k = this.keys
    let ix = (k.has('d') || k.has('arrowright') ? 1 : 0) - (k.has('a') || k.has('arrowleft') ? 1 : 0)
    let iy = (k.has('w') || k.has('arrowup') ? 1 : 0) - (k.has('s') || k.has('arrowdown') ? 1 : 0)
    ix += this.joy.x
    iy += this.joy.y
    const len = Math.hypot(ix, iy)
    if (len > 1) { ix /= len; iy /= len }
    this.input.x = ix
    this.input.y = iy
    const sprint = this.running || k.has('shift')

    if (this.car) this.updateCar(dt, ix, iy)
    else this.updateOnFoot(dt, ix, iy, sprint)

    // camera follow
    if (this.car) {
      const behind = this.car.heading + Math.PI
      let diff = behind - this.cameraYaw
      while (diff > Math.PI) diff -= Math.PI * 2
      while (diff < -Math.PI) diff += Math.PI * 2
      if (time - this.lastLook > 1.2) this.cameraYaw += diff * Math.min(1, dt * 1.8)
      const driveDist = this.ui.isTouch ? 13.4 : 11.4
      this.camDistTarget += (driveDist - this.camDistTarget) * Math.min(1, dt * 3)
    } else {
      this.camDistTarget += (7.2 - this.camDistTarget) * Math.min(1, dt * 3)
    }
    this.camDist += (this.camDistTarget - this.camDist) * Math.min(1, dt * 6)
    this.updateCamera(dt)

    // peds threat
    const threat = this.car
      ? { x: this.car.pos.x, z: this.car.pos.z, speed: Math.abs(this.car.speed) }
      : { x: this.player.pos.x, z: this.player.pos.z, speed: sprint ? 6.5 : 0 }
    this.peds.update(dt, threat)

    // pickups
    for (const p of this.pickups) {
      if (p.taken) continue
      p.phase += dt
      p.mesh.rotation.y += dt * 2
      p.mesh.position.y = 1.2 + Math.sin(p.phase * 2) * 0.18
      p.glow.position.y = p.mesh.position.y
      const d = Math.hypot(p.x - this.player.pos.x, p.z - this.player.pos.z)
      if (d < 2.4) {
        p.taken = true
        p.mesh.visible = false
        p.glow.visible = false
        this.money += 100
        this.audio.ding()
        this.ui.toast('+$100')
        this.updateHud()
      }
    }

    // mission marker
    if (this.mission) {
      const m = this.marker
      m.visible = true
      m.position.set(this.mission.x, this.world.groundHeightAt(this.mission.x, this.mission.z), this.mission.z)
      m.userData.ring.rotation.z += dt * 0.8
      m.userData.diamond.rotation.y += dt * 1.6
      m.userData.diamond.position.y = 4.4 + Math.sin(time * 2) * 0.35
      m.userData.beam.material.opacity = 0.12 + Math.sin(time * 2) * 0.04
      const d = Math.hypot(this.mission.x - this.player.pos.x, this.mission.z - this.player.pos.z)
      this.ui.setMission(d)
      if (d < 5.2) this.completeMission()
    }

    // wanted decay
    if (this.wanted > 0) {
      this.wantedTimer -= dt
      if (this.wantedTimer < 0) { this.wanted = 0; this.ui.setWanted(0) }
    }

    // district
    const dist = this.districtAt(this.player.pos.x, this.player.pos.z)
    if (dist !== this.district) {
      this.district = dist
      this.ui.setDistrict(dist)
    }

    // prompt
    let prompt = ''
    if (!this.car) {
      const near = this.fleet.nearest(this.player.pos.x, this.player.pos.z, 7.5)
      if (near) prompt = this.ui.isTouch ? 'CAR BUTTON — STEAL VEHICLE' : 'E / CAR — STEAL VEHICLE'
      else if (this.mission && Math.hypot(this.mission.x - this.player.pos.x, this.mission.z - this.player.pos.z) < 20) prompt = 'REACH THE MARKER'
    } else {
      prompt = ''
    }
    if (prompt !== this.promptText) {
      this.promptText = prompt
      this.ui.setPrompt(prompt)
    }

    this.audio.setEngine(!!this.car, this.car ? this.car.speed : 0, this.throttle)
    this.ui.setSpeed(this.car ? Math.abs(this.car.speed) * 2.237 : 0, !!this.car)
    this.ui.setHealth(this.player.health, this.player.armor)
    this.ui.setMoney(this.money)
    this.ui.setWanted(this.wanted)
    this.ui.updateMinimap({
      x: this.player.pos.x,
      z: this.player.pos.z,
      heading: this.car ? this.car.heading : this.player.heading,
      mission: this.mission,
      pickups: this.pickups,
      inCar: !!this.car,
    })
    this.player.health = Math.min(100, this.player.health + dt * 0.8)
  }

  updateOnFoot(dt, ix, iy, sprint) {
    const p = this.player
    const f = new THREE.Vector3(-Math.sin(this.cameraYaw), 0, -Math.cos(this.cameraYaw))
    const r = new THREE.Vector3(Math.cos(this.cameraYaw), 0, -Math.sin(this.cameraYaw))
    const wish = new THREE.Vector3().addScaledVector(f, iy).addScaledVector(r, ix)
    if (wish.lengthSq() > 1) wish.normalize()
    const speed = sprint ? 8.6 : 4.3
    const target = wish.multiplyScalar(speed)
    const accel = p.pos.y > this.world.groundHeightAt(p.pos.x, p.pos.z) + 0.05 ? 8 : 22
    p.vel.x += (target.x - p.vel.x) * Math.min(1, accel * dt)
    p.vel.z += (target.z - p.vel.z) * Math.min(1, accel * dt)
    p.vel.y -= 22 * dt
    p.pos.x += p.vel.x * dt
    p.pos.z += p.vel.z * dt
    p.pos.y += p.vel.y * dt
    const gy = this.world.groundHeightAt(p.pos.x, p.pos.z)
    if (p.pos.y <= gy) { p.pos.y = gy; p.vel.y = 0 }

    // building collision
    const hit = this.world.isInsideBuilding(p.pos.x, p.pos.z, 0.42)
    if (hit) {
      const cx = (hit.x1 + hit.x2) / 2, cz = (hit.z1 + hit.z2) / 2
      const dx = p.pos.x - cx, dz = p.pos.z - cz
      if (Math.abs(dx) / (hit.x2 - hit.x1) > Math.abs(dz) / (hit.z2 - hit.z1)) {
        p.pos.x = dx > 0 ? hit.x2 + 0.45 : hit.x1 - 0.45
      } else {
        p.pos.z = dz > 0 ? hit.z2 + 0.45 : hit.z1 - 0.45
      }
    }
    p.pos.x = THREE.MathUtils.clamp(p.pos.x, -this.world.cityHalf + 2, this.world.beachEnd - 2.5)
    p.pos.z = THREE.MathUtils.clamp(p.pos.z, -this.world.cityHalf + 2, this.world.cityHalf - 2)

    const moveLen = Math.hypot(p.vel.x, p.vel.z)
    if (moveLen > 0.2) {
      const targetHeading = Math.atan2(p.vel.x, p.vel.z)
      let diff = targetHeading - p.heading
      while (diff > Math.PI) diff -= Math.PI * 2
      while (diff < -Math.PI) diff += Math.PI * 2
      p.heading += diff * Math.min(1, dt * 12)
      p.phase += moveLen * dt * 3.2
      this.distanceWalked += moveLen * dt
    } else {
      p.phase += dt * 1.2
    }
    const swing = Math.sin(p.phase) * Math.min(0.9, moveLen * 0.16)
    this.limbs.legL.rotation.x = swing
    this.limbs.legR.rotation.x = -swing
    this.limbs.armL.rotation.x = -swing * 0.8
    this.limbs.armR.rotation.x = swing * 0.8
    this.playerGroup.position.set(p.pos.x, p.pos.y, p.pos.z)
    this.playerGroup.rotation.y = p.heading
    this.playerGroup.rotation.x = 0
  }

  updateCar(dt, ix, iy) {
    const car = this.car
    const forward = new THREE.Vector3(Math.sin(car.heading), 0, Math.cos(car.heading))
    const right = new THREE.Vector3(Math.cos(car.heading), 0, -Math.sin(car.heading))
    const throttle = iy
    this.throttle = throttle
    const maxSpeed = 52
    const reverseMax = 14
    const handbrake = this.brakeHeld
    let speed = car.speed
    const accel = 30
    if (throttle > 0.05) speed += accel * throttle * dt
    else if (throttle < -0.05) speed += accel * 0.7 * throttle * dt
    // drag / rolling resistance
    speed *= Math.exp(-(handbrake ? 2.6 : 0.55) * dt)
    if (Math.abs(speed) < 0.05) speed = 0
    speed = THREE.MathUtils.clamp(speed, -reverseMax, maxSpeed)
    car.speed = speed

    const steerInput = ix
    const speedFactor = THREE.MathUtils.clamp(Math.abs(speed) / 8, 0, 1)
    const steerRate = (handbrake ? 3.1 : 2.1) * (1 - Math.abs(speed) / maxSpeed * 0.45)
    car.heading += steerInput * steerRate * speedFactor * Math.sign(speed || 1) * dt
    car.steer += (steerInput * 0.5 - car.steer) * Math.min(1, dt * 8)
    car.wheelSpin += speed * dt / 0.36

    // drift
    car.lateral = (car.lateral || 0) - steerInput * speed * dt * 0.55
    car.lateral *= Math.exp(-(handbrake ? 1.1 : 3.2) * dt)
    car.lateral = THREE.MathUtils.clamp(car.lateral, -12, 12)

    car.pos.x += (forward.x * speed + right.x * car.lateral) * dt
    car.pos.z += (forward.z * speed + right.z * car.lateral) * dt
    car.pos.y = this.world.groundHeightAt(car.pos.x, car.pos.z) + 0.015

    // bounds
    if (car.pos.x < -this.world.cityHalf + 2) { car.pos.x = -this.world.cityHalf + 2; car.speed *= -0.2 }
    if (car.pos.x > this.world.beachEnd - 3) { car.pos.x = this.world.beachEnd - 3; car.speed *= -0.2 }
    if (car.pos.z < -this.world.cityHalf + 2) { car.pos.z = -this.world.cityHalf + 2; car.speed *= -0.2 }
    if (car.pos.z > this.world.cityHalf - 2) { car.pos.z = this.world.cityHalf - 2; car.speed *= -0.2 }

    // building collision
    const hit = this.world.isInsideBuilding(car.pos.x, car.pos.z, 1.15)
    if (hit) {
      const cx = (hit.x1 + hit.x2) / 2, cz = (hit.z1 + hit.z2) / 2
      const dx = car.pos.x - cx, dz = car.pos.z - cz
      if (Math.abs(dx) / (hit.x2 - hit.x1) > Math.abs(dz) / (hit.z2 - hit.z1)) {
        car.pos.x = dx > 0 ? hit.x2 + 1.2 : hit.x1 - 1.2
      } else {
        car.pos.z = dz > 0 ? hit.z2 + 1.2 : hit.z1 - 1.2
      }
      this.crashImpact(Math.abs(car.speed))
      car.speed *= -0.18
      car.lateral = 0
    }

    // traffic collisions
    for (const other of this.fleet.cars) {
      if (other === car) continue
      const dx = other.pos.x - car.pos.x
      const dz = other.pos.z - car.pos.z
      const d = Math.hypot(dx, dz)
      if (d < 3.4 && d > 0.01) {
        const push = (3.4 - d) / d
        car.pos.x -= dx * push * 0.6
        car.pos.z -= dz * push * 0.6
        other.pos.x += dx * push * 0.4
        other.pos.z += dz * push * 0.4
        if (Math.abs(car.speed) > 6) {
          other.speed = Math.min(8, other.speed + Math.abs(car.speed) * 0.2)
          this.crashImpact(Math.abs(car.speed) * 0.5)
          car.speed *= 0.55
        }
      }
    }

    // peds
    if (Math.abs(car.speed) > 4) {
      this.peds.knock(car.pos.x + forward.x * 2.2, car.pos.z + forward.z * 2.2, 2.6)
      if (Math.abs(car.speed) > 10 && this.hitCooldown <= 0) {
        const nearby = this.peds.list.some((p) => p.down > 0 && Math.hypot(p.x - car.pos.x, p.z - car.pos.z) < 6)
        if (nearby) {
          this.wanted = Math.min(5, this.wanted + 1)
          this.wantedTimer = 35
          this.hitCooldown = 4
          this.audio.crash()
        }
      }
    }
    this.hitCooldown -= dt

    // move player with car for systems
    this.player.pos.set(car.pos.x, car.pos.y, car.pos.z)
    this.player.heading = car.heading
    this.playerGroup.visible = false

    // visual roll
    car.roll = THREE.MathUtils.lerp(car.roll || 0, -car.steer * Math.min(1, Math.abs(car.speed) / 30) * 0.1, Math.min(1, dt * 6))
  }

  crashImpact(strength) {
    if (this.hitCooldown > 0) return
    this.hitCooldown = 0.35
    if (strength > 7) {
      this.audio.crash()
      this.player.health = Math.max(1, this.player.health - Math.min(12, (strength - 7) * 0.55))
      this.ui.shake(Math.min(1, strength / 30))
    }
  }

  updateCamera(dt) {
    const target = this.cameraTarget()
    if (this.car) {
      const f = new THREE.Vector3(Math.sin(this.car.heading), 0, Math.cos(this.car.heading))
      target.addScaledVector(f, this.ui.isTouch ? 4.0 : 3.2)
    }
    const cp = Math.cos(this.cameraPitch)
    const off = new THREE.Vector3(Math.sin(this.cameraYaw) * cp, Math.sin(this.cameraPitch), Math.cos(this.cameraYaw) * cp).multiplyScalar(this.camDist)
    let desired = target.clone().add(off)
    desired = this.clipCamera(target, desired)
    const gy = this.world.groundHeightAt(desired.x, desired.z)
    if (desired.y < gy + 0.6) desired.y = gy + 0.6
    const smooth = 1 - Math.exp(-9 * dt)
    this.camPos.lerp(desired, smooth)
    this.camLook.lerp(target, 1 - Math.exp(-14 * dt))
    this.camera.position.copy(this.camPos)
    this.camera.lookAt(this.camLook)
  }

  clipCamera(target, desired) {
    const dir = desired.clone().sub(target)
    const dist = dir.length()
    if (dist < 0.001) return desired
    dir.divideScalar(dist)
    let best = dist
    for (const c of this.world.colliders) {
      let tmin = 0, tmax = best
      for (const [o, d, lo, hi] of [
        [target.x, dir.x, c.x1 - 0.6, c.x2 + 0.6],
        [target.z, dir.z, c.z1 - 0.6, c.z2 + 0.6],
      ]) {
        if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) { tmin = 1; tmax = 0; break } continue }
        let t1 = (lo - o) / d, t2 = (hi - o) / d
        if (t1 > t2) [t1, t2] = [t2, t1]
        tmin = Math.max(tmin, t1)
        tmax = Math.min(tmax, t2)
        if (tmin > tmax) break
      }
      if (tmin <= tmax && tmin > 0.4) {
        const y = target.y + dir.y * tmin
        if (y < c.top + 1) best = Math.min(best, tmin)
      }
    }
    return target.clone().addScaledVector(dir, Math.max(1.2, best - 0.5))
  }

  /* ------------------------------------------------------------ */
  /*  Missions                                                    */
  /* ------------------------------------------------------------ */
  spawnMission(first = false) {
    const paths = this.world.paths
    let best = null
    let bestScore = -Infinity
    for (let i = 0; i < 40; i++) {
      const path = paths[Math.floor(Math.random() * paths.length)]
      const p = path.points[Math.floor(Math.random() * path.points.length)]
      const x = p[0] + (Math.random() - 0.5) * 20
      const z = p[1] + (Math.random() - 0.5) * 20
      const d = Math.hypot(x - this.player.pos.x, z - this.player.pos.z)
      if (d < 70 || d > 420) continue
      if (this.world.isInsideBuilding(x, z, 1.8)) continue
      const score = -Math.abs(d - 180) + Math.random() * 40
      if (score > bestScore) { bestScore = score; best = { x, z } }
    }
    if (!best) best = { x: this.world.spawn.position.x + 90, z: this.world.spawn.position.z - 90 }
    this.mission = best
    this.marker.visible = true
    if (!first) this.ui.banner('NEW MARKER SET')
  }

  completeMission() {
    this.money += 500
    this.audio.complete()
    this.ui.banner('MISSION COMPLETE  +$500')
    this.marker.visible = false
    this.mission = null
    this.updateHud()
    setTimeout(() => {
      if (this.active) this.spawnMission()
    }, 1800)
  }

  updateHud() {
    this.ui.setMoney(this.money)
    this.ui.setWanted(this.wanted)
    this.ui.setHealth(this.player.health, this.player.armor)
  }

  districtAt(x, z) {
    if (x > this.world.cityHalf + 2) return 'HOVE BEACH'
    const bx = Math.floor((x - this.world.roadAt(0)) / 116)
    const bz = Math.floor((z - this.world.roadAt(0)) / 116)
    if (bx < 0 || bz < 0 || bx >= 9 || bz >= 9) return 'HOVE BEACH'
    const t = this.world.blockTypes[bx]?.[bz]
    if (t === 'beach') return 'HOVE BEACH'
    if (t === 'park') return 'MIDDLE PARK'
    if (t === 'landmark') return 'ROTTERDAM TOWER'
    if (t === 'residential') return 'BOHAN'
    if (t === 'industrial') return 'BOABO'
    if (t === 'downtown') return 'DOWNTOWN BROKER'
    return 'BROKER'
  }
}
