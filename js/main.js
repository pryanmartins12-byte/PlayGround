import * as THREE from '../vendor/three.module.js'
import { buildWorld, SUN_DIR } from './world.js'
import { createFleet } from './vehicles.js'
import { createPeds } from './peds.js'
import { Game } from './game.js'
import { UI } from './ui.js'
import { AudioEngine } from './audio.js'

const canvas = document.getElementById('scene')
const loadingStatus = document.getElementById('load-status')

const ui = new UI({ paths: [], blockTypes: [] })
let world, fleet, peds, game, audio
let state = 'loading'
let introTime = 0

const isMobileLayout = () => window.innerWidth < 820 || matchMedia('(pointer: coarse)').matches
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobileLayout() ? 1.25 : 1.6))
renderer.setSize(window.innerWidth, window.innerHeight, false)
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFSoftShadowMap
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.08
renderer.outputColorSpace = THREE.SRGBColorSpace

const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.12, 9000)

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(window.innerWidth, window.innerHeight, false)
})

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)))

async function init() {
  ui.setLoad(8, 'SURVEYING BROKER ISLAND…')
  await nextFrame()
  ui.setLoad(24, 'RAISING DOWNTOWN…')
  await nextFrame()

  try {
    world = buildWorld(scene, renderer)
    ui.setLoad(62, 'PAVING ROADS & PLANTING PALMS…')
    await nextFrame()
    fleet = createFleet(scene, world)
    ui.setLoad(78, 'WAKING UP THE CITY…')
    await nextFrame()
    peds = createPeds(scene, world)
    audio = new AudioEngine()
    ui.world = world
    ui.drawMap()
    ui.onMusicToggle = () => { const on = audio.toggleMusic(); ui.setMusic(on) }
    game = new Game({ scene, camera, renderer, world, fleet, peds, audio, ui })
    game.active = false
    ui.setLoad(94, 'TUNING THE RADIO…')
    await nextFrame()
    await audio.load()
    ui.setLoad(100, 'WELCOME TO LIBERTY CITY')
  } catch (err) {
    console.error(err)
    loadingStatus.textContent = 'FAILED: ' + err.message
    return
  }

  // first cinematic frame
  introCamera(0)
  renderer.render(scene, camera)

  setTimeout(() => {
    ui.hideLoading()
    ui.showIntro()
    document.getElementById('start-btn').disabled = false
    state = 'intro'
  }, 240)
}

const startBtn = document.getElementById('start-btn')
startBtn.disabled = true
startBtn.addEventListener('click', startGame)

function startGame() {
  if (state !== 'intro') return
  state = 'playing'
  ui.hideIntro()
  ui.flash()
  audio.start()
  game.start()
  ui.setMusic(audio.musicOn)
  ui.setDistrict(game.districtAt(game.player.pos.x, game.player.pos.z))
  ui.toast('WELCOME TO LIBERTY CITY')
}

document.getElementById('resume-btn')?.addEventListener('click', () => game?.togglePause())
window.addEventListener('keydown', (e) => {
  if (state === 'intro' && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault()
    startGame()
  }
  if (e.key === 'Escape') {
    if (game?.mapOpen) game.toggleMap()
    else if (game?.paused) game.togglePause()
  }
})

/* ---------------------------------------------------------------- */
/*  Cinematic intro camera                                          */
/* ---------------------------------------------------------------- */
const introLook = new THREE.Vector3(-130, 92, -250)
function introCamera(t) {
  const x = 726 + Math.sin(t * 0.045) * 34
  const z = 342 + Math.cos(t * 0.038) * 26
  const y = 116 + Math.sin(t * 0.03) * 7
  camera.position.set(x, y, z)
  camera.lookAt(introLook)
}

/* ---------------------------------------------------------------- */
/*  Shadow focus                                                    */
/* ---------------------------------------------------------------- */
function updateSunFocus() {
  if (!world) return
  let focus
  if (state === 'playing' && game) {
    focus = game.car ? game.car.pos : game.player.pos
  } else {
    focus = introLook
  }
  world.sun.position.set(focus.x + SUN_DIR.x * 320, focus.y + SUN_DIR.y * 320, focus.z + SUN_DIR.z * 320)
  world.sun.target.position.set(focus.x, focus.y, focus.z)
  world.sun.target.updateMatrixWorld()
}

/* ---------------------------------------------------------------- */
/*  Loop                                                            */
/* ---------------------------------------------------------------- */
let last = performance.now()
let elapsed = 0
const clock = new THREE.Clock()

function animate(now) {
  requestAnimationFrame(animate)
  // Software renderers can dip below 20 fps; a slightly larger cap keeps
  // movement from turning into slow motion without allowing huge steps.
  const dt = Math.min(0.1, Math.max(0.0001, (now - last) / 1000))
  last = now
  elapsed += dt

  if (!world) {
    renderer.render(scene, camera)
    return
  }

  if (state === 'intro') {
    introTime += dt
    introCamera(introTime)
  }

  const frozen = game && (game.paused || game.mapOpen)
  if (!frozen) {
    world.update(elapsed, dt)
    if (fleet) fleet.update(dt, elapsed)
    if (peds) {
      peds.update(dt, state === 'playing' && game ? { x: game.player.pos.x, z: game.player.pos.z, speed: 0 } : { x: 0, z: 0, speed: 0 })
    }
    if (game && state === 'playing') game.update(dt, elapsed)
  }
  updateSunFocus()

  renderer.render(scene, camera)
}

/* ---------------------------------------------------------------- */
/*  Debug API (used by the build capture + manual checks)           */
/* ---------------------------------------------------------------- */
window.__liberty = {
  get game() { return game },
  get world() { return world },
  get fleet() { return fleet },
  get peds() { return peds },
  get state() { return state },
  start: startGame,
  teleport(x, z, yaw) {
    if (!game) return
    if (game.car) game.exitCar()
    game.player.pos.set(x, world.groundHeightAt(x, z), z)
    game.player.vel.set(0, 0, 0)
    if (yaw !== undefined) game.cameraYaw = yaw
    game.snapCamera()
  },
  setCamera(yaw, pitch, dist) {
    if (!game) return
    if (yaw !== undefined) game.cameraYaw = yaw
    if (pitch !== undefined) game.cameraPitch = pitch
    if (dist !== undefined) { game.camDistTarget = dist; game.camDist = dist }
    game.snapCamera()
  },
  drive() {
    if (!game || game.car) return
    game.enterCar()
  },
  money(n) {
    if (!game) return
    game.money = n
    game.updateHud()
  },
}

init()
requestAnimationFrame(animate)
