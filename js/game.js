// Core simulation. Everything in this file is presentation-agnostic: it emits
// events and visual-effect descriptions consumed by the UI and renderer.
import { NATIONS, TERRAIN, UNIT_TYPES, shade } from './data.js';
import { mulberry32, clamp } from './rng.js';

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const WAR_KEY = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);

function hslShift(hex, deg, satAdj = 0, lightAdj = 0) {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  let r = parseInt(h.slice(0, 2), 16) / 255;
  let g = parseInt(h.slice(2, 4), 16) / 255;
  let b = parseInt(h.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let hue = 0;
  let sat = 0;
  const light = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    sat = light > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) hue = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) hue = (b - r) / d + 2;
    else hue = (r - g) / d + 4;
    hue /= 6;
  }
  hue = (hue + deg / 360 + 1) % 1;
  sat = clamp(sat + satAdj, 0, 1);
  const li = clamp(light + lightAdj, 0.2, 0.8);
  const q = li < 0.5 ? li * (1 + sat) : li + sat - li * sat;
  const p = 2 * li - q;
  const to = (t) => {
    t = (t + 1) % 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  r = Math.round(to(hue + 1 / 3) * 255);
  g = Math.round(to(hue) * 255);
  b = Math.round(to(hue - 1 / 3) * 255);
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

function shuffle(arr, rng) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export class Game {
  constructor(world) {
    this.world = world;
    this.provinces = world.provinces;
    this.landmasses = world.landmasses;
    this.width = world.width;
    this.height = world.height;
    this.rng = mulberry32(world.seed + 909);
    this.nations = [];
    this.nationById = {};
    this.units = [];
    this.unitSeq = 0;
    this.wars = new Map();
    this.events = [];
    this.eventSeq = 0;
    this.day = 0;
    this.tickCount = 0;
    this.speed = 4;
    this.paused = false;
    this.running = false;
    this.started = false;
    this.autoWar = true;
    this.autoExpand = true;
    this.playerId = null;
    this.spectating = false;
    this.selectedNationId = null;
    this.selectedProvinceId = null;
    this.selectedUnitId = null;
    this.tool = 'select';
    this.paintNationId = null;
    this.version = 0;
    this.victoryShown = false;
    this.playerFallen = false;
    this.onEvent = null;
    this.initialWars = [];
    this._buildNations();
    this._refreshStats();
    this._initialiseEconomyAndNukes();
    this._spawnStartingArmies();
    this._makeInitialWars();
    this.selectedNationId = this.nations[0].id;
    this.paintNationId = this.nations[0].id;
    this._refreshStats();
  }

  // ---------------------------------------------------------------- setup

  _buildNations() {
    this.nations = NATIONS.map((data, i) => ({
      ...data,
      id: `n${i}`,
      flagLayout: i % 4,
      treasury: 0,
      manpower: 0,
      manpowerCap: 0,
      stability: 60,
      warSupport: 55,
      nukes: 0,
      missiles: 0,
      infamy: 0,
      fallen: false,
      isCustom: false,
      capitalId: null,
      capitalName: data.capital,
      provinceCount: 0,
      industry: 0,
      pop: 0,
      divisions: 0,
      initialProvinceCount: 0,
      aiMode: 'auto'
    }));
    this.nations.forEach((n) => { this.nationById[n.id] = n; });

    const byLand = new Map();
    for (const p of this.provinces) {
      if (!byLand.has(p.landmass)) byLand.set(p.landmass, []);
      byLand.get(p.landmass).push(p);
    }
    const allocation = [[0, 4], [1, 3], [2, 1], [3, 1], [4, 1]];
    const seedAssignments = [];
    let nationIndex = 0;
    for (const [land, count] of allocation) {
      const pool = byLand.get(land) || [];
      if (!pool.length) continue;
      const chosen = [];
      let first = pool[Math.floor(this.rng() * pool.length)];
      chosen.push(first);
      while (chosen.length < count && chosen.length < pool.length) {
        let best = null;
        let bestD = -1;
        for (const p of pool) {
          if (chosen.includes(p)) continue;
          let minD = Infinity;
          for (const q of chosen) minD = Math.min(minD, (p.cx - q.cx) ** 2 + (p.cy - q.cy) ** 2);
          if (minD > bestD) { bestD = minD; best = p; }
        }
        if (!best) break;
        chosen.push(best);
      }
      for (const p of chosen) {
        if (nationIndex >= this.nations.length) break;
        seedAssignments.push({ province: p, nation: this.nations[nationIndex++] });
      }
    }
    this.seedAssignments = seedAssignments;

    // Weighted multi-source Dijkstra gives contiguous, organic borders.
    const dist = new Array(this.provinces.length).fill(Infinity);
    const owner = new Array(this.provinces.length).fill(null);
    const visited = new Array(this.provinces.length).fill(false);
    for (const { province, nation } of seedAssignments) {
      dist[province.id] = 0;
      owner[province.id] = nation.id;
    }
    for (let step = 0; step < this.provinces.length; step++) {
      let pick = -1;
      let pickCost = Infinity;
      for (let i = 0; i < this.provinces.length; i++) {
        if (!visited[i] && dist[i] < pickCost) { pickCost = dist[i]; pick = i; }
      }
      if (pick < 0) break;
      visited[pick] = true;
      const p = this.provinces[pick];
      const nation = this.nationById[owner[pick]];
      for (const link of p.links) {
        if (link.sea) continue;
        if (visited[link.id]) continue;
        const nextProv = this.provinces[link.id];
        const jitter = 0.82 + ((nextProv.id * 37) % 17) / 40;
        const cost = pickCost + (nation?.expandWeight ?? 1) * jitter;
        if (cost < dist[link.id]) {
          dist[link.id] = cost;
          owner[link.id] = nation.id;
        }
      }
    }
    // Any province missed by the land graph goes to the nearest seed.
    for (const p of this.provinces) {
      if (!owner[p.id]) {
        let best = seedAssignments[0];
        let bd = Infinity;
        for (const s of seedAssignments) {
          const d = (p.cx - s.province.cx) ** 2 + (p.cy - s.province.cy) ** 2;
          if (d < bd) { bd = d; best = s; }
        }
        owner[p.id] = best.nation.id;
        dist[p.id] = bd;
      }
      p.owner = owner[p.id];
    }

    // Capitals: prefer industry, population and a coastal position.
    for (const nation of this.nations) {
      const own = this.provinces.filter((p) => p.owner === nation.id);
      if (!own.length) continue;
      const cx = own.reduce((s, p) => s + p.cx, 0) / own.length;
      const cy = own.reduce((s, p) => s + p.cy, 0) / own.length;
      let best = own[0];
      let bestScore = -Infinity;
      for (const p of own) {
        const score = p.industry * 2.2 + p.pop * 2 + (p.coastal ? 2 : 0)
          - Math.hypot(p.cx - cx, p.cy - cy) * 0.012 + this.rng() * 1.4;
        if (score > bestScore) { bestScore = score; best = p; }
      }
      nation.capitalId = best.id;
      best.capitalOf = nation.id;
      best.terrain = 'urban';
      best.baseColor = TERRAIN.urban.base;
      best.industry += 2;
      best.pop = +(best.pop + 0.6).toFixed(2);
      best.name = nation.capitalName;
      best.fort = Math.max(best.fort, 1);
    }
  }

  _refreshStats() {
    for (const n of this.nations) {
      n.provinceCount = 0;
      n.industry = 0;
      n.pop = 0;
      n.divisions = 0;
      n.capitalHeld = false;
    }
    for (const p of this.provinces) {
      const n = this.nationById[p.owner];
      if (!n) continue;
      n.provinceCount++;
      n.industry += p.industry;
      n.pop += p.pop;
      if (n.capitalId === p.id) n.capitalHeld = true;
    }
    for (const u of this.units) {
      const n = this.nationById[u.nation];
      if (n) n.divisions++;
    }
    for (const n of this.nations) {
      n.manpowerCap = Math.round(n.pop * 45 + 20);
      if (n.provinceCount > 0 && n.fallen) n.fallen = false;
      if (n.provinceCount === 0 && !n.fallen && this.started && n.initialProvinceCount > 0) {
        n.fallen = true;
      }
      n.power = Math.round(n.industry * 2 + n.provinceCount * 1.5 + n.divisions * 3);
    }
    this.version++;
  }

  _initialiseEconomyAndNukes() {
    const ranked = [...this.nations].sort((a, b) => b.industry - a.industry);
    for (const n of this.nations) {
      n.treasury = Math.round(190 + n.industry * 2.4);
      n.manpower = Math.round(n.manpowerCap * 0.78);
      n.stability = Math.round(clamp(78 - n.aggression * 22 + this.rng() * 10, 38, 92));
      n.warSupport = Math.round(clamp(30 + n.aggression * 45 + this.rng() * 12, 25, 96));
      n.nukes = ranked.indexOf(n) < 3 ? 3 - ranked.indexOf(n) : 0;
      n.missiles = 3 + Math.floor(this.rng() * 4);
      n.initialProvinceCount = n.provinceCount;
    }
  }

  _spawnStartingArmies() {
    for (const n of this.nations) {
      const own = this.provinces.filter((p) => p.owner === n.id);
      if (!own.length) continue;
      const border = own.filter((p) => p.links.some((l) => !l.sea && this.provinces[l.id].owner !== n.id));
      const pool = shuffle([this.provinces[n.capitalId], ...border], this.rng).filter(Boolean);
      const count = clamp(4 + Math.floor(own.length / 9), 4, 9);
      for (let i = 0; i < count; i++) {
        const prov = pool[i % pool.length] || own[i % own.length];
        const roll = this.rng();
        const type = roll < 0.58 ? 'infantry' : roll < 0.82 ? 'armor' : 'mech';
        this._spawnUnit(n.id, prov.id, type, 88 + this.rng() * 12);
      }
    }
  }

  _makeInitialWars() {
    const border = new Map();
    for (const p of this.provinces) {
      for (const l of p.links) {
        if (l.sea) continue;
        const other = this.provinces[l.id];
        if (p.owner === other.owner) continue;
        const key = WAR_KEY(p.owner, other.owner);
        border.set(key, (border.get(key) || 0) + 1);
      }
    }
    const pairs = [...border.entries()]
      .map(([key, value]) => ({ key, value, rng: this.rng() * 8 }))
      .sort((a, b) => b.value + b.rng - (a.value + a.rng));
    const warsByNation = new Map();
    for (const pair of pairs) {
      if (this.initialWars.length >= 3) break;
      const [a, b] = pair.key.split('|');
      if ((warsByNation.get(a) || 0) >= 1 || (warsByNation.get(b) || 0) >= 1) continue;
      this.initialWars.push({ a, b });
      warsByNation.set(a, 1);
      warsByNation.set(b, 1);
    }
    for (const { a, b } of this.initialWars) {
      this.wars.set(WAR_KEY(a, b), { a, b, start: 0, initial: true });
    }
  }

  start(playerId) {
    if (this.started) return;
    this.started = true;
    this.running = true;
    this.paused = false;
    this.speed = 4;
    this.playerId = playerId || this.nations[0].id;
    this.selectedNationId = this.playerId;
    this.paintNationId = this.playerId;
    this._refreshStats();
    const player = this.nationById[this.playerId];
    for (const { a, b } of this.initialWars) {
      this._pushEvent('war', `${this.nationById[a].name} and ${this.nationById[b].name} are already at war.`, { important: false });
    }
    this._pushEvent('start', `You now command ${player.name}. The world is watching.`, { important: true, nationId: player.id });
  }

  // ---------------------------------------------------------------- helpers

  get activeNation() {
    return this.playerId ? this.nationById[this.playerId] : null;
  }

  get selectedNation() {
    return this.nationById[this.selectedNationId] || null;
  }

  get selectedProvince() {
    return this.provinces[this.selectedProvinceId] ?? null;
  }

  get selectedUnit() {
    return this.units.find((u) => u.id === this.selectedUnitId) || null;
  }

  dateString() {
    const d = new Date(Date.UTC(1936, 0, 1) + this.day * 86400000);
    return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  }

  shortDate() {
    const d = new Date(Date.UTC(1936, 0, 1) + this.day * 86400000);
    return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
  }

  warKey(a, b) { return WAR_KEY(a, b); }

  atWar(a, b) {
    return a !== b && this.wars.has(WAR_KEY(a, b));
  }

  warsOf(nationId) {
    const out = [];
    for (const w of this.wars.values()) if (w.a === nationId) out.push(this.nationById[w.b]); else if (w.b === nationId) out.push(this.nationById[w.a]);
    return out.filter(Boolean);
  }

  isNeighbor(a, b) {
    return this.provinces.some((p) => p.owner === a && p.links.some((l) => this.provinces[l.id].owner === b));
  }

  neighborsOf(nationId) {
    const set = new Set();
    for (const p of this.provinces) {
      if (p.owner !== nationId) continue;
      for (const l of p.links) {
        const o = this.provinces[l.id].owner;
        if (o !== nationId) set.add(o);
      }
    }
    return [...set].filter((id) => this.nationById[id]);
  }

  provincesOf(nationId) {
    return this.provinces.filter((p) => p.owner === nationId);
  }

  unitsOf(nationId) {
    return this.units.filter((u) => u.nation === nationId);
  }

  unitType(u) {
    return UNIT_TYPES[u.type] || UNIT_TYPES.infantry;
  }

  worldControl(nationId = this.playerId) {
    if (!nationId) return 0;
    const n = this.nationById[nationId];
    if (!n) return 0;
    return n.provinceCount / Math.max(1, this.provinces.length);
  }

  _pushEvent(type, text, opts = {}) {
    const ev = {
      id: ++this.eventSeq,
      type,
      text,
      day: this.day,
      date: this.shortDate(),
      important: !!opts.important,
      provinceId: opts.provinceId,
      nationId: opts.nationId,
      targetId: opts.targetId,
      color: opts.color,
      sourceProvinceId: opts.sourceProvinceId
    };
    this.events.push(ev);
    if (this.events.length > 120) this.events.splice(0, this.events.length - 120);
    this.onEvent?.(ev);
    return ev;
  }

  _nationName(id) {
    return this.nationById[id]?.name || 'Unknown';
  }

  _provinceName(id) {
    return this.provinces[id]?.name || 'Unknown';
  }

  // ---------------------------------------------------------------- player actions

  setTool(tool) {
    this.tool = tool;
    if (tool !== 'select') {
      this.selectedUnitId = null;
    }
  }

  selectNation(id) {
    if (!this.nationById[id]) return;
    this.selectedNationId = id;
    if (this.tool === 'paint') this.paintNationId = id;
  }

  selectProvince(id) {
    if (id == null || !this.provinces[id]) return;
    this.selectedProvinceId = id;
    const owner = this.provinces[id].owner;
    if (owner) this.selectedNationId = owner;
  }

  selectUnit(id) {
    const unit = this.units.find((u) => u.id === id);
    if (!unit) return;
    this.selectedUnitId = id;
    this.selectedProvinceId = unit.provinceId;
    this.selectedNationId = unit.nation;
  }

  clearSelection() {
    this.selectedUnitId = null;
    this.selectedProvinceId = null;
  }

  setPaintNation(id) {
    if (this.nationById[id]) this.paintNationId = id;
  }

  setSpeed(speed) {
    this.speed = speed;
    this.paused = speed === 0;
    if (speed > 0) this.running = true;
  }

  togglePause() {
    this.paused = !this.paused;
  }

  setAutoWar(v) { this.autoWar = !!v; }
  setAutoExpand(v) { this.autoExpand = !!v; }

  switchPlayer(id) {
    if (!this.nationById[id] || this.nationById[id].fallen) return false;
    this.playerId = id;
    this.spectating = false;
    this.selectedNationId = id;
    this.paintNationId = id;
    this.playerFallen = false;
    this._pushEvent('start', `High command transferred to ${this.nationById[id].name}.`, { important: true, nationId: id });
    return true;
  }

  paintProvince(pid, nationId = this.paintNationId) {
    const p = this.provinces[pid];
    const n = this.nationById[nationId];
    if (!p || !n) return false;
    if (p.owner === nationId) return false;
    this._setOwner(p, nationId);
    if (n.provinceCount > 0 && !n.capitalId) n.capitalId = p.id;
    this._refreshStats();
    this._checkExistence();
    return true;
  }

  declareWar(a, b, opts = {}) {
    if (!a || !b || a === b) return { ok: false, msg: 'Pick a foreign nation.' };
    const na = this.nationById[a];
    const nb = this.nationById[b];
    if (!na || !nb) return { ok: false, msg: 'Nation not found.' };
    if (na.fallen || nb.fallen) return { ok: false, msg: 'That nation has already fallen.' };
    if (this.atWar(a, b)) return { ok: false, msg: 'You are already at war with them.' };
    this.wars.set(WAR_KEY(a, b), { a, b, start: this.day, initial: false });
    this._refreshStats();
    this._pushEvent('war', `${na.name} declares war on ${nb.name}.`, {
      important: !opts.silent, nationId: a, targetId: b
    });
    return { ok: true };
  }

  addNation(name, color) {
    const clean = (name || '').trim().slice(0, 30) || 'New Nation';
    let finalName = clean;
    let suffix = 2;
    while (this.nations.some((n) => n.name === finalName)) finalName = `${clean} ${suffix++}`;
    const emblems = ['diamond', 'star', 'circle', 'bars', 'chevron', 'leaf'];
    const id = `c${this.nations.length}_${Date.now().toString(36).slice(-3)}`;
    const n = {
      name: finalName,
      adjective: `${finalName}n`,
      ideology: 'New Order',
      trait: 'Unwritten Future',
      color: color || '#c9a24b',
      emblem: emblems[Math.floor(this.rng() * emblems.length)],
      flagLayout: Math.floor(this.rng() * 4),
      capital: 'New Capital',
      aggression: 0.5,
      expandWeight: 1,
      id,
      treasury: 120,
      manpower: 40,
      manpowerCap: 40,
      stability: 60,
      warSupport: 50,
      nukes: 0,
      missiles: 0,
      infamy: 0,
      fallen: false,
      isCustom: true,
      capitalId: null,
      capitalName: 'New Capital',
      provinceCount: 0,
      industry: 0,
      pop: 0,
      divisions: 0,
      initialProvinceCount: 0,
      aiMode: 'auto'
    };
    this.nations.push(n);
    this.nationById[id] = n;
    this.selectedNationId = id;
    this.paintNationId = id;
    this._pushEvent('nation', `${n.name} is proclaimed. Paint its borders onto the map.`, {
      important: true, nationId: id, color
    });
    return n;
  }

  annex(targetId, byId = this.playerId, opts = {}) {
    const target = this.nationById[targetId];
    const owner = this.nationById[byId];
    if (!target || !owner || target.id === owner.id) return { ok: false, msg: 'Invalid annexation.' };
    if (target.fallen) return { ok: false, msg: 'That nation has already fallen.' };
    if (target.provinceCount === 0) return { ok: false, msg: 'They hold no territory.' };
    if (byId === this.playerId && target.id === this.playerId) return { ok: false, msg: 'You cannot annex yourself.' };
    for (const p of this.provinces) {
      if (p.owner === target.id) {
        p.owner = owner.id;
        p.occupier = null;
        p.occupation = 0;
        p.capitalOf = null;
        p.since = this.day;
      }
    }
    this.units = this.units.filter((u) => u.nation !== target.id);
    target.fallen = true;
    target.provinceCount = 0;
    target.industry = 0;
    target.pop = 0;
    target.divisions = 0;
    for (const key of [...this.wars.keys()]) {
      const w = this.wars.get(key);
      if (w.a === target.id || w.b === target.id) this.wars.delete(key);
    }
    this._refreshStats();
    this._pushEvent('annex', `${owner.name} annexes ${target.name}. The map is redrawn.`, {
      important: !opts.silent, nationId: owner.id, targetId: target.id, color: owner.color
    });
    if (target.id === this.playerId) {
      this.playerFallen = true;
      this._pushEvent('defeat', `${target.name} has fallen. Your government is in exile.`, {
        important: true, nationId: target.id
      });
    }
    if (this.atWar(owner.id, target.id)) this.wars.delete(WAR_KEY(owner.id, target.id));
    return { ok: true };
  }

  civilWar(nationId) {
    const nation = this.nationById[nationId];
    if (!nation || nation.fallen) return { ok: false, msg: 'That nation cannot be split.' };
    const own = this.provincesOf(nationId);
    if (own.length < 4) return { ok: false, msg: 'Too few provinces to split.' };
    const capital = this.provinces[nation.capitalId];
    const far = [...own].sort((a, b) => {
      const da = capital ? Math.hypot(a.cx - capital.cx, a.cy - capital.cy) : 0;
      const db = capital ? Math.hypot(b.cx - capital.cx, b.cy - capital.cy) : 0;
      return db - da;
    });
    const seed = far[Math.floor(this.rng() * Math.min(4, far.length))];
    // Grow a contiguous rebellion around the distant seed.
    const targetCount = clamp(Math.round(own.length * (0.4 + this.rng() * 0.12)), 2, own.length - 2);
    const chosen = new Set([seed.id]);
    const queue = [seed];
    while (queue.length && chosen.size < targetCount) {
      const p = queue.shift();
      const next = shuffle(p.links.map((l) => this.provinces[l.id]).filter((q) => q.owner === nationId), this.rng);
      for (const q of next) {
        if (chosen.size >= targetCount) break;
        if (!chosen.has(q.id)) { chosen.add(q.id); queue.push(q); }
      }
    }
    const rebelColor = hslShift(nation.color, 42 + this.rng() * 30, 0.05, -0.05);
    const baseName = `Free ${nation.name}`;
    let name = baseName;
    let n = 2;
    while (this.nations.some((x) => x.name === name)) name = `${baseName} ${n++}`;
    const id = `r${this.nations.length}_${Date.now().toString(36).slice(-3)}`;
    const rebel = {
      name,
      adjective: `${name}n`,
      ideology: 'Revolutionary Front',
      trait: 'Uprising',
      color: rebelColor,
      emblem: 'star',
      flagLayout: Math.floor(this.rng() * 4),
      capital: seed.name,
      aggression: 0.8,
      expandWeight: 1,
      id,
      treasury: Math.round(nation.treasury * 0.35),
      manpower: Math.round(nation.manpower * 0.4),
      manpowerCap: 50,
      stability: 68,
      warSupport: 80,
      nukes: 0,
      missiles: 1,
      infamy: 0,
      fallen: false,
      isCustom: true,
      capitalId: seed.id,
      capitalName: seed.name,
      provinceCount: 0,
      industry: 0,
      pop: 0,
      divisions: 0,
      initialProvinceCount: chosen.size,
      aiMode: 'auto'
    };
    this.nations.push(rebel);
    this.nationById[id] = rebel;
    for (const pid of chosen) {
      const p = this.provinces[pid];
      p.owner = id;
      p.occupier = null;
      p.occupation = 0;
      p.capitalOf = null;
    }
    seed.capitalOf = id;
    seed.terrain = 'urban';
    seed.baseColor = TERRAIN.urban.base;
    seed.name = seed.name;
    for (let i = 0; i < 3; i++) {
      const spot = [...chosen][Math.floor(this.rng() * chosen.size)];
      this._spawnUnit(id, spot, i === 0 ? 'infantry' : this.rng() < 0.5 ? 'infantry' : 'mech', 70 + this.rng() * 18);
    }
    this.wars.set(WAR_KEY(nationId, id), { a: nationId, b: id, start: this.day, initial: false });
    nation.stability = clamp(nation.stability - 12, 5, 100);
    this._refreshStats();
    this._pushEvent('civil', `Civil war erupts in ${nation.name}. ${rebel.name} seizes ${chosen.size} provinces.`, {
      important: true, nationId: id, targetId: nationId, color: rebelColor, provinceId: seed.id
    });
    return { ok: true, rebelId: id };
  }

  recruit(nationId, type, provinceId) {
    const n = this.nationById[nationId];
    const def = UNIT_TYPES[type];
    if (!n || !def || n.fallen) return { ok: false, msg: 'Cannot recruit here.' };
    if (n.treasury < def.cost) return { ok: false, msg: `Need ${def.cost} credits.` };
    if (n.manpower < def.manpower) return { ok: false, msg: 'Not enough manpower.' };
    let prov = provinceId != null ? this.provinces[provinceId] : null;
    if (!prov || prov.owner !== nationId) prov = this.provinces[n.capitalId];
    if (!prov || prov.owner !== nationId) {
      const own = this.provincesOf(nationId);
      if (!own.length) return { ok: false, msg: 'No territory to muster in.' };
      prov = own[Math.floor(this.rng() * own.length)];
    }
    n.treasury -= def.cost;
    n.manpower -= def.manpower;
    const unit = this._spawnUnit(nationId, prov.id, type, 82 + this.rng() * 18);
    this._refreshStats();
    return { ok: true, unit };
  }

  buildNuke(nationId = this.playerId) {
    const n = this.nationById[nationId];
    if (!n || n.fallen) return { ok: false, msg: 'No government.' };
    const cost = 300;
    if (n.treasury < cost) return { ok: false, msg: `Need ${cost} credits to build a warhead.` };
    n.treasury -= cost;
    n.nukes++;
    this._pushEvent('nuke-built', `${n.name} completes a new nuclear warhead.`, { important: false, nationId: n.id });
    this._refreshStats();
    return { ok: true };
  }

  buildMissile(nationId = this.playerId) {
    const n = this.nationById[nationId];
    if (!n || n.fallen) return { ok: false, msg: 'No government.' };
    const cost = 90;
    if (n.treasury < cost) return { ok: false, msg: `Need ${cost} credits to build a missile.` };
    n.treasury -= cost;
    n.missiles++;
    this._refreshStats();
    return { ok: true };
  }

  launchNuke(nationId = this.playerId, pid) {
    const n = this.nationById[nationId];
    const p = this.provinces[pid];
    if (!n || n.fallen) return { ok: false, msg: 'No government.' };
    if (!p) return { ok: false, msg: 'No target.' };
    if (n.nukes <= 0) return { ok: false, msg: 'No warheads in the stockpile. Build one first.' };
    if (this.atWar(nationId, p.owner) === false && p.owner === nationId) return { ok: false, msg: 'That is your own soil.' };
    n.nukes--;
    n.infamy += 18;
    p.industry = Math.max(0, Math.round(p.industry * 0.12));
    p.pop = +(p.pop * 0.42).toFixed(2);
    p.fallout = true;
    p.devastation = 1;
    p.occupier = null;
    p.occupation = 0;
    for (const u of this.units) {
      if (u.provinceId === pid) u.strength -= 92 + this.rng() * 30;
    }
    this._removeDeadUnits();
    const victim = this.nationById[p.owner];
    if (victim) {
      victim.stability = clamp(victim.stability - (p.capitalOf === victim.id ? 32 : 18), 1, 100);
      victim.warSupport = clamp(victim.warSupport + 8, 0, 100);
    }
    this._refreshStats();
    this._pushEvent('nuke', `☢ ${n.name} detonates a nuclear warhead over ${p.name}.`, {
      important: true, nationId: nationId, targetId: p.owner, provinceId: pid, color: '#ffb15c'
    });
    return { ok: true, province: p };
  }

  launchMissile(nationId = this.playerId, pid) {
    const n = this.nationById[nationId];
    const p = this.provinces[pid];
    if (!n || n.fallen) return { ok: false, msg: 'No government.' };
    if (!p) return { ok: false, msg: 'No target.' };
    if (n.missiles <= 0) return { ok: false, msg: 'No missiles in the stockpile.' };
    n.missiles--;
    const source = this.provinces[n.capitalId] || this.provincesOf(nationId)[0];
    p.industry = Math.max(0, Math.round(p.industry * 0.62));
    p.pop = +(p.pop * 0.9).toFixed(2);
    p.devastation = Math.max(p.devastation, 0.55);
    for (const u of this.units) {
      if (u.provinceId === pid) u.strength -= 48 + this.rng() * 38;
    }
    this._removeDeadUnits();
    this._refreshStats();
    this._pushEvent('missile', `${n.name} strikes ${p.name} with a ballistic missile.`, {
      important: true, nationId: nationId, targetId: p.owner, provinceId: pid,
      sourceProvinceId: source?.id, color: '#ff8a4c'
    });
    return { ok: true, province: p };
  }

  orderUnit(unitId, pid) {
    const unit = this.units.find((u) => u.id === unitId);
    const target = this.provinces[pid];
    if (!unit || !target) return { ok: false, msg: 'Invalid order.' };
    if (unit.provinceId === pid) {
      unit.path = [];
      return { ok: true };
    }
    const path = this.findPath(unit.provinceId, pid);
    if (!path) return { ok: false, msg: 'No route to that province.' };
    unit.path = path;
    unit.march = 0;
    return { ok: true };
  }

  orderSelectedUnit(pid) {
    if (!this.selectedUnitId) return { ok: false, msg: 'No unit selected.' };
    return this.orderUnit(this.selectedUnitId, pid);
  }

  // ---------------------------------------------------------------- pathing

  findPath(fromId, toId) {
    if (fromId === toId) return [];
    const dist = new Map();
    const prev = new Map();
    const visited = new Set();
    dist.set(fromId, 0);
    while (visited.size < this.provinces.length) {
      let pick = null;
      let pickD = Infinity;
      for (const [id, d] of dist) {
        if (!visited.has(id) && d < pickD) { pick = id; pickD = d; }
      }
      if (pick === null) break;
      if (pick === toId) break;
      visited.add(pick);
      const p = this.provinces[pick];
      for (const link of p.links) {
        if (visited.has(link.id)) continue;
        const q = this.provinces[link.id];
        if (!q) continue;
        let cost = link.sea ? 4.2 : 0.8 + 0.7 / TERRAIN[q.terrain].move;
        // Avoid crossing into another nation at peace when a land route exists.
        if (q.owner !== this.provinces[fromId].owner && !this.atWar(q.owner, this.provinces[fromId].owner)) cost += 1.1;
        const nd = pickD + cost;
        if (nd < (dist.get(link.id) ?? Infinity)) {
          dist.set(link.id, nd);
          prev.set(link.id, pick);
        }
      }
    }
    if (!prev.has(toId) && fromId !== toId) return null;
    const path = [];
    let cur = toId;
    while (cur !== fromId) {
      path.push(cur);
      cur = prev.get(cur);
      if (cur === undefined) return null;
      if (path.length > 80) return null;
    }
    return path.reverse();
  }

  _findNearestEnemy(nationId, fromId) {
    const queue = [fromId];
    const seen = new Set([fromId]);
    while (queue.length) {
      const id = queue.shift();
      const p = this.provinces[id];
      if (id !== fromId && p.owner !== nationId && this.atWar(nationId, p.owner)) return id;
      for (const l of p.links) {
        if (!seen.has(l.id)) {
          seen.add(l.id);
          queue.push(l.id);
        }
      }
      if (seen.size > 80) break;
    }
    return null;
  }

  // ---------------------------------------------------------------- simulation

  tick() {
    if (!this.running) return;
    this.tickCount++;
    this.day++;
    if (this.day % 5 === 0) this._economyTick();
    for (let i = 0; i < this.nations.length; i++) {
      const n = this.nations[i];
      if (n.fallen) continue;
      if ((this.tickCount + i * 11) % 15 === 0) this._aiNation(n);
    }
    for (const unit of [...this.units]) {
      if (unit.strength > 0) this._moveUnit(unit);
    }
    this._resolveBattles();
    if (this.tickCount % 12 === 0) this._decayBattles();
    if (this.tickCount % 45 === 0) this._checkCapitulations();
    if (this.autoWar && this.tickCount % 130 === 0) this._autoWarTick();
    if (this.tickCount % 10 === 0) this._refreshStats();
    if (this.tickCount % 30 === 0) this._checkExistence();
    this._checkVictory();
    this._syncSelected();
  }

  _syncSelected() {
    if (this.selectedUnitId && !this.units.some((u) => u.id === this.selectedUnitId)) this.selectedUnitId = null;
    if (this.selectedProvinceId != null && !this.provinces[this.selectedProvinceId]) this.selectedProvinceId = null;
  }

  _economyTick() {
    for (const n of this.nations) {
      if (n.fallen) continue;
      n.treasury = Math.min(9999, n.treasury + Math.round(n.industry * 1.3 + 2));
      n.manpower = Math.min(n.manpowerCap, n.manpower + Math.round(n.pop * 0.3));
      n.stability = clamp(n.stability + (n.stability < 55 ? 0.08 : -0.02), 1, 100);
    }
  }

  _spawnUnit(nationId, provinceId, type, strength = 100) {
    const unit = {
      id: `u${++this.unitSeq}`,
      nation: nationId,
      type,
      provinceId,
      strength: clamp(strength, 5, 100),
      path: [],
      march: 0,
      created: this.day
    };
    this.units.push(unit);
    return unit;
  }

  _linkBetween(a, b) {
    const p = this.provinces[a];
    if (!p) return null;
    return p.links.find((l) => l.id === b) || null;
  }

  _moveUnit(unit) {
    if (!unit.path.length) return;
    const nextId = unit.path[0];
    const link = this._linkBetween(unit.provinceId, nextId);
    if (!link) { unit.path = []; return; }
    const dest = this.provinces[nextId];
    const def = this.unitType(unit);
    const terrainMove = TERRAIN[dest.terrain].move;
    const speed = def.speed * (link.sea ? 0.34 : terrainMove) * (unit.strength < 40 ? 0.75 : 1);
    unit.march += speed;
    if (unit.march < 1) return;
    unit.march = 0;
    unit.provinceId = nextId;
    unit.path.shift();
    if (this.selectedUnitId === unit.id) this.selectedProvinceId = nextId;
    // Armies stop when they run into hostile ground; this forms front lines.
    if (dest.owner !== unit.nation && this.atWar(unit.nation, dest.owner)) {
      unit.path = [];
    }
    if (!unit.path.length) return;
  }

  _resolveBattles() {
    const byProvince = new Map();
    for (const u of this.units) {
      if (u.strength <= 0) continue;
      if (!byProvince.has(u.provinceId)) byProvince.set(u.provinceId, []);
      byProvince.get(u.provinceId).push(u);
    }
    for (const [pid, units] of byProvince) {
      const p = this.provinces[pid];
      if (!p) continue;
      const owner = p.owner;
      const attackers = units.filter((u) => u.nation !== owner && this.atWar(u.nation, owner));
      const defenders = units.filter((u) => u.nation === owner);
      if (attackers.length && defenders.length) {
        let atkPower = 0;
        let defPower = 0;
        for (const u of attackers) atkPower += this.unitType(u).atk * (0.45 + (u.strength / 100) * 0.55);
        for (const u of defenders) defPower += this.unitType(u).def * TERRAIN[p.terrain].defense * (1 + p.fort * 0.1) * (0.45 + (u.strength / 100) * 0.55);
        atkPower *= 0.9 + this.rng() * 0.2;
        defPower *= 0.9 + this.rng() * 0.2;
        for (const u of attackers) {
          u.strength -= (defPower * 0.2 / Math.max(1, attackers.length)) * (0.65 + this.rng() * 0.7);
        }
        for (const u of defenders) {
          u.strength -= (atkPower * 0.24 / Math.max(1, defenders.length)) * (0.65 + this.rng() * 0.7);
        }
        p.battleTicks = (p.battleTicks || 0) + 1;
        p.battle = {
          ticks: p.battleTicks,
          intensity: clamp(atkPower / 32, 0.25, 1),
          attacker: attackers[0].nation,
          defender: owner,
          active: true,
          lastTick: this.tickCount
        };
        p.occupier = null;
        // Hard fighting damages the province a little.
        if (p.battleTicks % 40 === 0) p.industry = Math.max(0, p.industry - 0);
      } else if (attackers.length) {
        const strByNation = new Map();
        for (const u of attackers) strByNation.set(u.nation, (strByNation.get(u.nation) || 0) + u.strength);
        let bestId = attackers[0].nation;
        let bestStr = -1;
        for (const [id, str] of strByNation) if (str > bestStr) { bestStr = str; bestId = id; }
        if (!p.occupier || p.occupier !== bestId) {
          p.occupier = bestId;
          p.occupation = Math.max(0, p.occupation * 0.4);
        }
        p.occupation += 2.6 + clamp(bestStr / 180, 0, 2.2);
        if (p.occupation >= 100) {
          const oldOwner = p.owner;
          p.occupation = 0;
          p.occupier = null;
          this._setOwner(p, bestId);
          p.battleTicks = 0;
          this._pushEvent('capture', `${this._nationName(bestId)} captures ${p.name} from ${this._nationName(oldOwner)}.`, {
            important: bestId === this.playerId || oldOwner === this.playerId,
            nationId: bestId, targetId: oldOwner, provinceId: p.id, color: this.nationById[bestId]?.color
          });
        }
      } else {
        if (p.occupation > 0) p.occupation = Math.max(0, p.occupation - 6);
        if (p.occupation === 0 && p.occupier) p.occupier = null;
      }
      if (p.battle && p.battle.lastTick !== this.tickCount) p.battle.active = false;
      if (!attackers.length && !defenders.length && p.occupation === 0) p.occupier = null;
    }
    // Occupation left behind by departed or destroyed armies bleeds away.
    for (const p of this.provinces) {
      if (!byProvince.has(p.id) && p.occupation > 0) {
        p.occupation = Math.max(0, p.occupation - 8);
        if (p.occupation === 0) p.occupier = null;
      }
    }
    this._removeDeadUnits();
  }

  _decayBattles() {
    for (const p of this.provinces) {
      if (p.battle && !p.battle.active) {
        p.battleTicks -= 12;
        if (p.battleTicks <= 0) { p.battle = null; p.battleTicks = 0; }
      }
    }
  }

  _removeDeadUnits() {
    const before = this.units.length;
    this.units = this.units.filter((u) => {
      if (u.strength > 0) return true;
      if (u.id === this.selectedUnitId) this.selectedUnitId = null;
      const n = this.nationById[u.nation];
      if (n) n.manpower = Math.min(n.manpowerCap, n.manpower + 2);
      return false;
    });
    if (before !== this.units.length) this.version++;
  }

  _setOwner(p, nationId) {
    if (!p || !this.nationById[nationId]) return;
    const old = p.owner;
    p.owner = nationId;
    p.occupier = null;
    p.occupation = 0;
    p.since = this.day;
    if (old === nationId) return;
    const n = this.nationById[nationId];
    if (n && !n.capitalId) {
      n.capitalId = p.id;
      p.capitalOf = nationId;
      p.terrain = 'urban';
      p.baseColor = TERRAIN.urban.base;
    }
    if (old) {
      const o = this.nationById[old];
      if (o && o.capitalId === p.id) o.capitalHeld = false;
    }
    this._refreshStats();
  }

  _checkExistence() {
    for (const n of this.nations) {
      if (n.fallen || n.provinceCount > 0) continue;
      n.fallen = true;
      n.divisions = 0;
      this.units = this.units.filter((u) => u.nation !== n.id);
      for (const key of [...this.wars.keys()]) {
        const w = this.wars.get(key);
        if (w.a === n.id || w.b === n.id) this.wars.delete(key);
      }
      if (n.id === this.playerId && !this.playerFallen) {
        this.playerFallen = true;
        this._pushEvent('defeat', `${n.name} has been wiped from the map.`, { important: true, nationId: n.id });
      }
    }
  }

  _checkCapitulations() {
    for (const n of [...this.nations]) {
      if (n.fallen || n.provinceCount === 0) continue;
      const enemies = this.warsOf(n.id);
      if (!enemies.length) continue;
      const cap = this.provinces[n.capitalId];
      const capitalLost = cap && cap.owner !== n.id;
      const ratio = n.provinceCount / Math.max(1, n.initialProvinceCount);
      if ((capitalLost && ratio <= 0.68) || n.provinceCount <= 1) {
        const strongest = enemies
          .map((e) => ({ e, score: e.provinceCount + e.divisions * 2 }))
          .sort((a, b) => b.score - a.score)[0]?.e;
        if (strongest) {
          this.annex(n.id, strongest.id, { silent: true });
        }
      }
    }
  }

  _aiNation(n) {
    if (n.fallen || n.provinceCount === 0) return;
    const own = this.provincesOf(n.id);
    const cap = this.provinces[n.capitalId];
    const divs = this.unitsOf(n.id);
    const targetDivs = clamp(3 + Math.floor(own.length / 5), 3, 22);
    if (divs.length < targetDivs && this.rng() < 0.42) {
      const roll = this.rng();
      const type = roll < 0.55 ? 'infantry' : roll < 0.8 ? 'mech' : 'armor';
      const def = UNIT_TYPES[type];
      if (n.treasury >= def.cost && n.manpower >= def.manpower) {
        n.treasury -= def.cost;
        n.manpower -= def.manpower;
        const spot = this.rng() < 0.7 && cap && cap.owner === n.id
          ? cap
          : own[Math.floor(this.rng() * own.length)];
        if (spot) this._spawnUnit(n.id, spot.id, type, 78 + this.rng() * 22);
      }
    }
    const atWar = this.warsOf(n.id).length > 0;
    const playerOwned = n.id === this.playerId;
    if (!atWar) {
      if (!playerOwned && this.autoExpand && n.aggression > 0.55 && this.rng() < 0.025) {
        const neighbors = this.neighborsOf(n.id).filter((id) => !this.nationById[id]?.fallen && !this.atWar(n.id, id));
        if (neighbors.length) {
          const target = neighbors[Math.floor(this.rng() * neighbors.length)];
          const tn = this.nationById[target];
          if (tn && n.divisions > tn.divisions + 1) this.declareWar(n.id, target, { silent: false });
        }
      }
      return;
    }
    if (!this.autoExpand && playerOwned) return;
    // Find up to two idle divisions and push them toward the nearest hostile province.
    const idle = divs.filter((u) => u.path.length === 0);
    let orders = 0;
    for (const unit of idle) {
      if (orders >= 2) break;
      const target = this._findNearestEnemy(n.id, unit.provinceId);
      if (target != null) {
        const path = this.findPath(unit.provinceId, target);
        if (path) {
          unit.path = path;
          unit.march = 0;
          orders++;
        }
      }
    }
    // Nukes are rare, dramatic punctuation.
    if (n.nukes > 0 && n.aggression > 0.7 && this.rng() < 0.0035) {
      const enemies = this.warsOf(n.id);
      if (enemies.length) {
        const foe = enemies[Math.floor(this.rng() * enemies.length)];
        const foeProvs = this.provincesOf(foe.id);
        if (foeProvs.length) {
          const target = foeProvs.sort((a, b) => b.industry - a.industry)[0];
          this.launchNuke(n.id, target.id);
        }
      }
    }
  }

  _autoWarTick() {
    const candidates = this.nations.filter((n) => !n.fallen && n.provinceCount > 1 && this.warsOf(n.id).length < 2);
    for (let attempt = 0; attempt < 14; attempt++) {
      const a = candidates[Math.floor(this.rng() * candidates.length)];
      if (!a) return;
      const neighbors = this.neighborsOf(a.id).filter((id) => {
        const b = this.nationById[id];
        return b && !b.fallen && id !== a.id && !this.atWar(a.id, id) && this.warsOf(id).length < 3;
      });
      if (!neighbors.length) continue;
      const b = neighbors[Math.floor(this.rng() * neighbors.length)];
      const target = this.nationById[b];
      if (!target) continue;
      if (this.rng() < 0.55 + a.aggression * 0.35) {
        this.declareWar(a.id, b, { silent: false });
        return;
      }
    }
  }

  _checkVictory() {
    if (!this.playerId || this.victoryShown) return;
    const control = this.worldControl(this.playerId);
    if (control >= 0.6) {
      this.victoryShown = true;
      const n = this.nationById[this.playerId];
      this._pushEvent('victory', `${n.name} controls ${Math.round(control * 100)}% of the world. The map is yours.`, {
        important: true, nationId: n.id, color: n.color
      });
    }
  }

  // ---------------------------------------------------------------- UI helpers

  hoverSummary(pid) {
    const p = this.provinces[pid];
    if (!p) return null;
    const n = this.nationById[p.owner];
    const units = this.units.filter((u) => u.provinceId === pid);
    return {
      province: p,
      nation: n,
      terrain: TERRAIN[p.terrain],
      units,
      atWar: units.some((u) => u.nation !== p.owner && this.atWar(u.nation, p.owner)),
      fallout: p.fallout
    };
  }
}
