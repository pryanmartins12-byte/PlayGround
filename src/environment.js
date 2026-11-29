import * as THREE from 'three';
import { makeGlowTexture } from './textures.js';
import { clamp, lerp } from './utils.js';

const TAU = Math.PI * 2;
const DAY_NAMES = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

export const WEATHERS = {
  clear: {
    id: 'clear', label: 'CLEAR', icon: 'sun', temp: 79,
    cloud: 0.06, rain: 0, fog: 0.00105, turbidity: 1.4, rayleigh: 3.8,
    mie: 0.0022, wind: 0.45, lightning: 0, wet: 0,
  },
  partly: {
    id: 'partly', label: 'PARTLY CLOUDY', icon: 'partly', temp: 75,
    cloud: 0.38, rain: 0, fog: 0.00118, turbidity: 2.5, rayleigh: 3.3,
    mie: 0.0026, wind: 0.8, lightning: 0, wet: 0,
  },
  overcast: {
    id: 'overcast', label: 'OVERCAST', icon: 'cloud', temp: 70,
    cloud: 0.86, rain: 0, fog: 0.0019, turbidity: 5.4, rayleigh: 2.0,
    mie: 0.004, wind: 1.15, lightning: 0, wet: 0,
  },
  rain: {
    id: 'rain', label: 'RAIN', icon: 'rain', temp: 66,
    cloud: 0.96, rain: 0.72, fog: 0.0034, turbidity: 7.0, rayleigh: 1.5,
    mie: 0.0055, wind: 1.5, lightning: 0.05, wet: 0.9,
  },
  storm: {
    id: 'storm', label: 'THUNDERSTORM', icon: 'storm', temp: 63,
    cloud: 1.0, rain: 1.0, fog: 0.005, turbidity: 9.2, rayleigh: 1.1,
    mie: 0.007, wind: 2.3, lightning: 0.8, wet: 1,
  },
  fog: {
    id: 'fog', label: 'COASTAL FOG', icon: 'fog', temp: 61,
    cloud: 0.72, rain: 0, fog: 0.012, turbidity: 4.2, rayleigh: 1.7,
    mie: 0.003, wind: 0.18, lightning: 0, wet: 0.25,
  },
};

const WEATHER_ORDER = ['clear', 'partly', 'overcast', 'rain', 'storm', 'fog'];

const COL = {
  sunDay: new THREE.Color(0xfff2d8),
  sunDusk: new THREE.Color(0xff8f4c),
  skyDay: new THREE.Color(0xcfe5fb),
  skyNight: new THREE.Color(0x1b2b46),
  groundDay: new THREE.Color(0x746451),
  groundNight: new THREE.Color(0x141b22),
  ambDay: new THREE.Color(0xfff2df),
  ambNight: new THREE.Color(0x22344f),
  fogDay: new THREE.Color(0xc8d4d8),
  fogDusk: new THREE.Color(0xd99a6e),
  fogNight: new THREE.Color(0x0a1420),
  fogStorm: new THREE.Color(0x4a545a),
  cloudDay: new THREE.Color(0xffffff),
  cloudDusk: new THREE.Color(0xffc39b),
  cloudNight: new THREE.Color(0x2b3a4c),
  cloudStorm: new THREE.Color(0x525d63),
  deepDay: new THREE.Color(0x0d3e56),
  deepNight: new THREE.Color(0x03101a),
  shallowDay: new THREE.Color(0x2b8290),
  shallowNight: new THREE.Color(0x082731),
  roadDry: new THREE.Color(0xd6d6d1),
  roadWet: new THREE.Color(0x9ba4a4),
  fillDay: new THREE.Color(0x8fb4d6),
};

function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

function makeStars() {
  const count = 900;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const theta = Math.random() * TAU;
    const y = 0.04 + Math.random() * 0.96;
    const r = Math.sqrt(1 - y * y);
    positions[i * 3] = Math.cos(theta) * r * 1100;
    positions[i * 3 + 1] = y * 1100;
    positions[i * 3 + 2] = Math.sin(theta) * r * 1100;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xe8f1ff,
    size: 3.0,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const stars = new THREE.Points(geo, mat);
  stars.frustumCulled = false;
  return stars;
}

function makeRain() {
  const count = 2100;
  const positions = new Float32Array(count * 6);
  const offsets = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    offsets[i * 3] = (Math.random() - 0.5) * 92;
    offsets[i * 3 + 1] = Math.random() * 46;
    offsets[i * 3 + 2] = (Math.random() - 0.5) * 92;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.LineBasicMaterial({
    color: 0xc3dceb,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const rain = new THREE.LineSegments(geo, mat);
  rain.frustumCulled = false;
  rain.visible = false;
  return { rain, positions, offsets, count };
}

function makeNightSky() {
  const geo = new THREE.SphereGeometry(1380, 32, 20);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uOpacity: { value: 0 },
      uTop: { value: new THREE.Color(0x050b1a) },
      uBottom: { value: new THREE.Color(0x1d3a50) },
    },
    vertexShader: /* glsl */`
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uOpacity;
      uniform vec3 uTop;
      uniform vec3 uBottom;
      varying vec3 vPos;
      void main() {
        float h = clamp(normalize(vPos).y * 1.5 + 0.18, 0.0, 1.0);
        vec3 c = mix(uBottom, uTop, pow(h, 0.75));
        float cityGlow = pow(1.0 - h, 7.0);
        c += vec3(0.42, 0.22, 0.08) * cityGlow;
        gl_FragColor = vec4(c, uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    fog: false,
    toneMapped: false,
  });
  const sky = new THREE.Mesh(geo, mat);
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  return sky;
}

export function createEnvironment(scene, world, renderer, { audio = null, onWeatherChange = null } = {}) {
  const state = {
    minutes: 17 * 60 + 25,
    day: 3,
    timeSpeed: 1.2, // game-minutes per real second -> a full day in 20 minutes
    weatherId: 'clear',
    weather: WEATHERS.clear,
    weatherTimer: 100,
    night: 0,
    twilight: 0,
    flash: 0,
    lightningTimer: 9,
    temp: 72,
    lampOn: 0,
    wetness: 0,
  };

  const cur = {
    cloud: WEATHERS.clear.cloud,
    rain: 0,
    fog: WEATHERS.clear.fog,
    turbidity: WEATHERS.clear.turbidity,
    rayleigh: WEATHERS.clear.rayleigh,
    mie: WEATHERS.clear.mie,
    wind: WEATHERS.clear.wind,
    lightning: 0,
    wet: 0,
    temp: WEATHERS.clear.temp,
  };

  // Extra lights / celestial bodies live here so world.js stays focused on geometry.
  const moonLight = new THREE.DirectionalLight(0xa9c3ff, 0);
  moonLight.position.set(-120, 140, 80);
  scene.add(moonLight, moonLight.target);

  const moonGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeGlowTexture(),
    color: 0xdbe9ff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  }));
  moonGlow.scale.set(58, 58, 1);
  scene.add(moonGlow);

  const stars = makeStars();
  scene.add(stars);

  const nightSky = makeNightSky();
  scene.add(nightSky);

  const rainFx = makeRain();
  scene.add(rainFx.rain);

  // A small pool of real point lights follows the nearest street lamps so the
  // road, cars and characters are genuinely lit after dusk instead of just
  // having glowing sprites in the distance.
  const lampLights = [];
  for (let i = 0; i < 6; i++) {
    const light = new THREE.PointLight(0xffb765, 0, 30, 1.8);
    light.castShadow = false;
    scene.add(light);
    lampLights.push(light);
  }
  const playerLight = new THREE.PointLight(0xffd7a1, 0, 16, 1.9);
  scene.add(playerLight);

  // Headlight pool for the car the player is currently driving.
  const carLight = new THREE.SpotLight(0xfff0c8, 0, 68, 0.62, 0.82, 1.3);
  carLight.castShadow = false;
  carLight.visible = false;
  scene.add(carLight, carLight.target);

  const fogColor = new THREE.Color();
  const moonDir = new THREE.Vector3();
  const carForward = new THREE.Vector3();

  function announce() {
    if (onWeatherChange) onWeatherChange(state.weather);
  }

  function setWeather(id, { immediate = false, quiet = false } = {}) {
    const next = WEATHERS[id] || WEATHERS.clear;
    state.weatherId = next.id;
    state.weather = next;
    state.weatherTimer = 95 + Math.random() * 75;
    if (immediate) {
      cur.cloud = next.cloud;
      cur.rain = next.rain;
      cur.fog = next.fog;
      cur.turbidity = next.turbidity;
      cur.rayleigh = next.rayleigh;
      cur.mie = next.mie;
      cur.wind = next.wind;
      cur.lightning = next.lightning;
      cur.wet = next.wet;
      cur.temp = next.temp;
    }
    if (!quiet) announce();
    return next;
  }

  function cycleWeather() {
    const index = WEATHER_ORDER.indexOf(state.weatherId);
    const next = WEATHER_ORDER[(index + 1) % WEATHER_ORDER.length];
    return setWeather(next);
  }

  function skipTime(hours = 2) {
    const prev = state.minutes;
    state.minutes += hours * 60;
    while (state.minutes >= 1440) {
      state.minutes -= 1440;
      state.day = (state.day + 1) % 7;
    }
    return prev;
  }

  function setTime(hours, minutes = 0) {
    state.minutes = ((hours % 24) + 24) % 24 * 60 + clamp(minutes, 0, 59);
  }

  function triggerLightning() {
    state.flash = 1;
    state.lightningTimer = 5 + Math.random() * 8;
    audio?.thunder?.();
  }

  function getInfo() {
    const mins = Math.floor(state.minutes);
    const hh = String(Math.floor(mins / 60) % 24).padStart(2, '0');
    const mm = String(mins % 60).padStart(2, '0');
    const phase = state.night > 0.8 ? 'night' : state.night > 0.22 ? 'dusk' : 'day';
    let icon = state.weather.icon;
    if (state.night > 0.62 && icon === 'sun') icon = 'moon';
    if (state.night > 0.62 && icon === 'partly') icon = 'partlyNight';
    return {
      clock: `${hh}:${mm}`,
      dayName: DAY_NAMES[state.day],
      phase,
      weatherId: state.weatherId,
      label: state.weather.label,
      icon,
      temp: state.temp,
      night: state.night,
      rain: cur.rain,
      wind: cur.wind,
      flash: state.flash,
    };
  }

  function update(dt, { playerPos, playerCar = null, cars = [], camera = null } = {}) {
    const pos = playerPos || new THREE.Vector3();

    // --- Clock -------------------------------------------------------------
    state.minutes += dt * state.timeSpeed;
    while (state.minutes >= 1440) {
      state.minutes -= 1440;
      state.day = (state.day + 1) % 7;
    }

    // --- Weather blend -----------------------------------------------------
    const target = state.weather;
    const blend = 1 - Math.exp(-dt / 4.5);
    cur.cloud = lerp(cur.cloud, target.cloud, blend);
    cur.rain = lerp(cur.rain, target.rain, blend);
    cur.fog = lerp(cur.fog, target.fog, blend);
    cur.turbidity = lerp(cur.turbidity, target.turbidity, blend);
    cur.rayleigh = lerp(cur.rayleigh, target.rayleigh, blend);
    cur.mie = lerp(cur.mie, target.mie, blend);
    cur.wind = lerp(cur.wind, target.wind, blend);
    cur.lightning = lerp(cur.lightning, target.lightning, blend);
    cur.wet = lerp(cur.wet, target.wet, blend);
    cur.temp = lerp(cur.temp, target.temp, blend);

    state.weatherTimer -= dt;
    if (state.weatherTimer <= 0) {
      const index = WEATHER_ORDER.indexOf(state.weatherId);
      const next = WEATHER_ORDER[(index + 1 + Math.floor(Math.random() * 2)) % WEATHER_ORDER.length];
      setWeather(next);
    }

    // --- Solar position ----------------------------------------------------
    const h = state.minutes / 60;
    const altitude = Math.sin(((h - 6) / 24) * TAU);
    const theta = Math.PI / 2 - ((h - 6) / 12) * Math.PI;
    const phi = Math.PI / 2 - Math.asin(clamp(altitude, -1, 1));
    world.sunDir.setFromSphericalCoords(1, phi, theta);

    const night = 1 - smoothstep(-0.38, 0.08, altitude);
    const twilight = 1 - smoothstep(0.0, 0.45, Math.abs(altitude));
    state.night = night;
    state.twilight = twilight;

    const dayUp = smoothstep(-0.04, 0.22, altitude);
    const weatherDim = 1 - cur.cloud * 0.52 - cur.rain * 0.16;
    const flash = state.flash;

    // --- Lights ------------------------------------------------------------
    world.sun.color.copy(COL.sunDusk).lerp(COL.sunDay, smoothstep(0.0, 0.34, altitude));
    world.sun.intensity = dayUp * 3.9 * weatherDim + flash * 1.8;
    world.sun.position.copy(world.sunDir).multiplyScalar(210);
    world.sun.position.y += 30;

    moonDir.copy(world.sunDir).multiplyScalar(-1);
    moonLight.position.copy(moonDir).multiplyScalar(190);
    moonLight.target.position.set(pos.x, 0, pos.z);
    moonLight.intensity = night * 1.95 * (1 - cur.cloud * 0.55) + flash * 0.6;
    moonLight.target.updateMatrixWorld();

    const daylight = 1 - night;
    world.hemi.intensity = lerp(1.12, 1.62, daylight) * (1 - cur.cloud * 0.18) + flash * 0.4;
    world.hemi.color.copy(COL.skyNight).lerp(COL.skyDay, daylight);
    world.hemi.groundColor.copy(COL.groundNight).lerp(COL.groundDay, daylight);
    world.ambient.intensity = lerp(0.24, 0.21, daylight) + flash * 0.5;
    world.ambient.color.copy(COL.ambNight).lerp(COL.ambDay, daylight);
    world.fill.intensity = lerp(0.3, 0.58, daylight) * (1 - cur.cloud * 0.4);
    world.fill.color.copy(COL.skyNight).lerp(COL.fillDay, daylight);

    // --- Sky / fog / exposure ---------------------------------------------
    if (world.skyUniforms) {
      world.skyUniforms.sunPosition.value.copy(world.sunDir);
      world.skyUniforms.turbidity.value = cur.turbidity;
      world.skyUniforms.rayleigh.value = lerp(cur.rayleigh, cur.rayleigh * 0.45, night);
      world.skyUniforms.mieCoefficient.value = cur.mie;
      world.skyUniforms.mieDirectionalG.value = 0.8;
    }

    fogColor.copy(COL.fogDay)
      .lerp(COL.fogDusk, twilight * 0.75)
      .lerp(COL.fogNight, night)
      .lerp(COL.fogStorm, clamp(cur.cloud * 0.55 + cur.rain * 0.35, 0, 0.8));
    world.fog.color.copy(fogColor);
    world.fog.density = cur.fog + night * 0.00022;

    renderer.toneMappingExposure = clamp(lerp(1.16, 1.05, night) * (1 - cur.cloud * 0.1) + flash * 0.12, 0.72, 1.3);
    const nightSkyOpacity = smoothstep(0.12, 0.8, night) * 0.9;
    nightSky.material.uniforms.uOpacity.value = nightSkyOpacity;
    nightSky.visible = nightSkyOpacity > 0.01;

    // --- Ocean / clouds ----------------------------------------------------
    const oceanU = world.ocean?.userData?.uniforms;
    if (oceanU) {
      oceanU.uDeep.value.copy(COL.deepDay).lerp(COL.deepNight, night);
      oceanU.uShallow.value.copy(COL.shallowDay).lerp(COL.shallowNight, night);
      oceanU.uFog.value.copy(fogColor);
      oceanU.uSunDir.value.copy(world.sunDir);
    }

    if (world.cloudMat) {
      world.cloudMat.opacity = lerp(0.12, 0.92, cur.cloud) * (1 - night * 0.4);
      world.cloudMat.color.copy(COL.cloudDay)
        .lerp(COL.cloudDusk, twilight * 0.55)
        .lerp(COL.cloudNight, night * 0.82)
        .lerp(COL.cloudStorm, clamp(cur.cloud * 0.55, 0, 0.7));
    }
    world.wind = 1 + cur.wind * 2.2;

    // --- Streetlights, windows, wet roads ---------------------------------
    const lampOn = clamp(night * 1.5 + cur.rain * 0.18, 0, 1);
    state.lampOn = lampOn;
    if (world.streetlights) {
      world.streetlights.headMat.emissiveIntensity = lerp(0.18, 2.7, lampOn);
      world.streetlights.lampMat.opacity = lampOn * 0.72;
    }
    if (world.windowLights) {
      world.windowLights.material.opacity = clamp(lampOn * 0.6 + cur.cloud * 0.05, 0, 0.7);
    }

    // Move the real point-light pool to the lamps closest to the player.
    const lamps = world.streetlights?.lampPositions;
    if (lamps && lampOn > 0.02) {
      const nearby = [];
      for (let i = 0; i < lamps.length; i += 3) {
        const dx = lamps[i] - pos.x;
        const dz = lamps[i + 2] - pos.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < 38 * 38) nearby.push({ i, d2 });
      }
      nearby.sort((a, b) => a.d2 - b.d2);
      for (let k = 0; k < lampLights.length; k++) {
        const light = lampLights[k];
        const n = nearby[k];
        if (n) {
          light.position.set(lamps[n.i], lamps[n.i + 1], lamps[n.i + 2]);
          light.intensity = lampOn * 82;
        } else {
          light.intensity = 0;
        }
      }
    } else {
      for (const light of lampLights) light.intensity = 0;
    }
    playerLight.position.set(pos.x, pos.y + 3.1, pos.z);
    playerLight.intensity = lampOn * 20;

    state.wetness = cur.wet;
    for (const mat of [world.roadMatNS, world.roadMatEW]) {
      if (!mat) continue;
      mat.roughness = lerp(0.92, 0.34, cur.wet);
      mat.color.copy(COL.roadDry).lerp(COL.roadWet, cur.wet);
    }

    // --- Celestial sprites -------------------------------------------------
    world.sunSprite.position.copy(world.sunDir).multiplyScalar(900);
    world.sunSprite.material.opacity = dayUp * 0.6 * (1 - cur.cloud * 0.8) + flash * 0.3;
    world.sunSprite.material.color.copy(COL.sunDusk).lerp(COL.sunDay, smoothstep(0.0, 0.3, altitude));

    moonGlow.position.copy(moonDir).multiplyScalar(940);
    moonGlow.material.opacity = night * (1 - cur.cloud * 0.72) * 0.9;
    moonGlow.visible = moonGlow.material.opacity > 0.01;
    stars.material.opacity = night * (1 - cur.cloud * 0.9) * (1 - flash * 0.5);
    stars.visible = stars.material.opacity > 0.01;
    stars.rotation.y += dt * 0.0015;

    // --- Rain --------------------------------------------------------------
    const rainAmount = cur.rain;
    rainFx.rain.visible = rainAmount > 0.02;
    if (rainFx.rain.visible) {
      const fall = 26 + cur.wind * 7;
      const slant = cur.wind * 0.18;
      const { positions, offsets, count } = rainFx;
      for (let i = 0; i < count; i++) {
        let oy = offsets[i * 3 + 1] - fall * dt;
        if (oy < 0) {
          oy += 46;
          offsets[i * 3] = (Math.random() - 0.5) * 92;
          offsets[i * 3 + 2] = (Math.random() - 0.5) * 92;
        }
        offsets[i * 3 + 1] = oy;
        const x = pos.x + offsets[i * 3];
        const y = pos.y + oy;
        const z = pos.z + offsets[i * 3 + 2];
        const idx = i * 6;
        positions[idx] = x;
        positions[idx + 1] = y;
        positions[idx + 2] = z;
        positions[idx + 3] = x + slant;
        positions[idx + 4] = y + 1.35;
        positions[idx + 5] = z + slant * 0.35;
      }
      rainFx.rain.geometry.attributes.position.needsUpdate = true;
      rainFx.rain.material.opacity = rainAmount * 0.72;
    }

    // --- Lightning ---------------------------------------------------------
    state.lightningTimer -= dt;
    if (cur.lightning > 0.2 && state.lightningTimer <= 0) {
      state.flash = 1;
      state.lightningTimer = 4 + Math.random() * 9;
      audio?.thunder?.();
    }
    state.flash = Math.max(0, state.flash - dt * 2.2);

    // --- Car lights --------------------------------------------------------
    const headOn = clamp(lampOn * 1.15 + cur.rain * 0.25, 0, 1);
    for (const car of cars) {
      const glow = car?.userData?.glow;
      if (!glow) continue;
      const parked = car.userData.parked && car !== playerCar;
      const moving = Math.abs(car.userData.speed || 0) > 0.5;
      glow.headMat.opacity = parked ? 0 : headOn * 0.95;
      glow.tailMat.opacity = parked ? 0 : headOn * (moving ? 0.72 : 0.4);
    }

    if (playerCar && headOn > 0.02) {
      const heading = playerCar.userData.heading || 0;
      carForward.set(-Math.sin(heading), 0, -Math.cos(heading));
      carLight.visible = true;
      carLight.intensity = headOn * 145;
      carLight.position.copy(playerCar.position).addScaledVector(carForward, 1.8);
      carLight.position.y += 0.95;
      carLight.target.position.copy(playerCar.position).addScaledVector(carForward, 30);
      carLight.target.position.y = 0.2;
      carLight.target.updateMatrixWorld();
    } else {
      carLight.visible = false;
      carLight.intensity = 0;
    }

    // --- Temperature -------------------------------------------------------
    state.temp = Math.round(cur.temp - night * 7 - cur.rain * 2.5);

    if (audio) {
      audio.setRain?.(cur.rain);
      audio.setWind?.(cur.wind);
    }

    return state;
  }

  return {
    state,
    cur,
    setWeather,
    cycleWeather,
    skipTime,
    setTime,
    triggerLightning,
    getInfo,
    update,
    get rain() { return cur.rain; },
    get night() { return state.night; },
  };
}
