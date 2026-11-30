// Canvas renderer: dark command-table map, nation fills, animated fronts,
// counters, labels and dramatic strike effects.
import { TERRAIN, UNIT_TYPES, rgba, shade } from './data.js';
import { clamp, hash2, pointInPoly } from './rng.js';

const FONT = '"Bahnschrift", "DIN Alternate", "Arial Narrow", "Roboto Condensed", system-ui, sans-serif';
const BODY = '"Inter", "Segoe UI", system-ui, sans-serif';

function easeOut(t) { return 1 - (1 - clamp(t, 0, 1)) ** 3; }
function easeInOut(t) { t = clamp(t, 0, 1); return t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2; }

export class Renderer {
  constructor(canvas, game) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.game = game;
    this.width = 1;
    this.height = 1;
    this.dpr = 1;
    this.camera = { x: game.width / 2, y: game.height / 2, zoom: 0.5 };
    this.hoverProvince = null;
    this.hoverUnit = null;
    this.pointer = { x: 0, y: 0 };
    this.fx = [];
    this.shake = 0;
    this.redFlash = 0;
    this.goldFlash = 0;
    this.time = performance.now();
    this.lastNow = this.time;
    this.unitLayout = [];
    this.labelsVersion = -1;
    this.nationLabels = [];
    this.hasFit = false;
    this.userZoomed = false;
    this.battleRing = 0;

    this.provincesByPoly = new Map();
    for (const p of game.provinces) {
      if (!this.provincesByPoly.has(p.poly)) this.provincesByPoly.set(p.poly, []);
      this.provincesByPoly.get(p.poly).push(p);
    }
    this.polyRings = (game.world.polygons || []).map((p) => p.rings);
    this.polyPaths = this.polyRings.map((rings) => {
      const path = new Path2D();
      for (const ring of rings) {
        if (!ring.length) continue;
        path.moveTo(ring[0][0], ring[0][1]);
        for (let i = 1; i < ring.length; i++) path.lineTo(ring[i][0], ring[i][1]);
        path.closePath();
      }
      return path;
    });
    this.countryPaths = (game.world.countries || []).map((c) => {
      const path = new Path2D();
      for (const poly of c.polys) {
        for (const ring of poly.rings) {
          if (!ring.length) continue;
          path.moveTo(ring[0][0], ring[0][1]);
          for (let i = 1; i < ring.length; i++) path.lineTo(ring[i][0], ring[i][1]);
          path.closePath();
        }
      }
      return path;
    });
    this.landPath = new Path2D();
    for (const rings of this.polyRings) {
      for (const ring of rings) {
        if (!ring.length) continue;
        this.landPath.moveTo(ring[0][0], ring[0][1]);
        for (let i = 1; i < ring.length; i++) this.landPath.lineTo(ring[i][0], ring[i][1]);
        this.landPath.closePath();
      }
    }
    this.coastPath = new Path2D();
    for (const e of game.world.coastEdges || []) {
      this.coastPath.moveTo(e.ax, e.ay);
      this.coastPath.lineTo(e.bx, e.by);
    }
    this.borderEdges = game.world.borderEdges || [];
    this.provincePaths = game.provinces.map((p) => {
      const path = new Path2D();
      path.moveTo(p.cell[0][0], p.cell[0][1]);
      for (let i = 1; i < p.cell.length; i++) path.lineTo(p.cell[i][0], p.cell[i][1]);
      path.closePath();
      return path;
    });
    this.borderSegments = [];
    const seen = new Set();
    for (const p of game.provinces) {
      for (const l of p.links) {
        if (l.sea) continue;
        // Cross-country edges come from the real border topology below.
        if (game.provinces[l.id].country !== p.country) continue;
        const key = p.id < l.id ? `${p.id}|${l.id}` : `${l.id}|${p.id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        this.borderSegments.push({ a: p.id, b: l.id, ax: l.a[0], ay: l.a[1], bx: l.b[0], by: l.b[1] });
      }
    }
    this.seaLinks = [];
    for (const p of game.provinces) {
      for (const l of p.links) {
        if (!l.sea) continue;
        if (p.id < l.id) {
          this.seaLinks.push({ ax: p.cx, ay: p.cy, bx: game.provinces[l.id].cx, by: game.provinces[l.id].cy });
        }
      }
    }
    this.details = game.provinces.map((p) => this._makeDetails(p));
    this.baseColors = game.provinces.map((p) => shade(TERRAIN[p.terrain].base, ((p.id * 7) % 7 - 3) * 0.012));
    this._resize();
    window.addEventListener('resize', () => this._resize());
    if (window.ResizeObserver) new ResizeObserver(() => this._resize()).observe(canvas);
  }

  _inPoly(index, x, y) {
    const rings = this.polyRings[index];
    if (!rings || !rings.length) return false;
    if (!pointInPoly(x, y, rings[0])) return false;
    for (let i = 1; i < rings.length; i++) {
      if (pointInPoly(x, y, rings[i])) return false;
    }
    return true;
  }

  _makeDetails(p) {
    const marks = [];
    const kind = TERRAIN[p.terrain].detail;
    const count = kind === 'peaks' ? 4 : kind === 'trees' ? 5 : 3;
    for (let i = 0; i < count; i++) {
      const a = hash2(p.id, i, 8) * Math.PI * 2;
      const r = 6 + hash2(p.id, i, 21) * 25;
      const x = p.cx + Math.cos(a) * r;
      const y = p.cy + Math.sin(a) * r * 0.8;
      if (!pointInPoly(x, y, p.cell)) continue;
      if (!this._inPoly(p.poly, x, y)) continue;
      marks.push({ x, y, kind, s: 2.2 + hash2(p.id, i, 44) * 2.6 });
    }
    return marks;
  }

  _resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(1, rect.width);
    this.height = Math.max(1, rect.height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    if (!this.hasFit) {
      this.fit();
      this.hasFit = true;
    }
  }

  fit() {
    const pad = 26;
    this.camera.zoom = Math.min((this.width - pad * 2) / this.game.width, (this.height - pad * 2) / this.game.height);
    this.camera.zoom = clamp(this.camera.zoom, 0.24, 1.4);
    this.camera.x = this.game.width / 2;
    this.camera.y = this.game.height / 2;
    this.userZoomed = false;
  }

  zoomAt(factor, sx = this.width / 2, sy = this.height / 2) {
    const before = this.screenToWorld(sx, sy);
    this.camera.zoom = clamp(this.camera.zoom * factor, 0.26, 3.4);
    const after = this.screenToWorld(sx, sy);
    this.camera.x += before.x - after.x;
    this.camera.y += before.y - after.y;
    this.userZoomed = true;
  }

  pan(dx, dy) {
    this.camera.x -= dx / this.camera.zoom;
    this.camera.y -= dy / this.camera.zoom;
    this.camera.x = clamp(this.camera.x, -120, this.game.width + 120);
    this.camera.y = clamp(this.camera.y, -120, this.game.height + 120);
  }

  screenToWorld(sx, sy) {
    return {
      x: (sx - this.width / 2) / this.camera.zoom + this.camera.x,
      y: (sy - this.height / 2) / this.camera.zoom + this.camera.y
    };
  }

  project(x, y) {
    return {
      x: (x - this.camera.x) * this.camera.zoom + this.width / 2,
      y: (y - this.camera.y) * this.camera.zoom + this.height / 2
    };
  }

  provinceAt(sx, sy) {
    const w = this.screenToWorld(sx, sy);
    for (let i = 0; i < this.polyRings.length; i++) {
      if (!this._inPoly(i, w.x, w.y)) continue;
      const list = this.provincesByPoly.get(i) || [];
      for (const p of list) {
        if (pointInPoly(w.x, w.y, p.cell)) return p;
      }
    }
    return null;
  }

  unitAt(sx, sy) {
    for (const entry of this.unitLayout) {
      if (sx >= entry.x && sx <= entry.x + entry.w && sy >= entry.y && sy <= entry.y + entry.h) return entry;
    }
    return null;
  }

  addFx(fx) {
    this.fx.push({ ...fx, t0: performance.now() });
  }

  handleEvent(ev) {
    const p = ev.provinceId != null ? this.game.provinces[ev.provinceId] : null;
    if (ev.type === 'nuke' && p) {
      this.addFx({ type: 'nuke', x: p.cx, y: p.cy });
      this.shake = 1.2;
    } else if (ev.type === 'missile' && p) {
      const src = ev.sourceProvinceId != null ? this.game.provinces[ev.sourceProvinceId] : null;
      this.addFx({
        type: 'missile',
        fromX: src ? src.cx : p.cx - 220,
        fromY: src ? src.cy : p.cy - 160,
        x: p.cx,
        y: p.cy
      });
      this.shake = Math.max(this.shake, 0.25);
    } else if (ev.type === 'capture' && p) {
      this.addFx({ type: 'ring', x: p.cx, y: p.cy, color: ev.color || '#d6b46a', r: 40 });
    } else if (ev.type === 'civil' && p) {
      this.addFx({ type: 'ring', x: p.cx, y: p.cy, color: '#c58cff', r: 90 });
      this.addFx({ type: 'text', x: p.cx, y: p.cy, text: 'CIVIL WAR', color: '#d7a6ff' });
      this.redFlash = Math.max(this.redFlash, 0.45);
    } else if (ev.type === 'war') {
      this.redFlash = Math.max(this.redFlash, 0.45);
    } else if (ev.type === 'annex') {
      this.goldFlash = Math.max(this.goldFlash, 0.4);
      const n = this.game.nationById[ev.targetId];
      const cap = n ? this.game.provinces[n.capitalId] : null;
      if (cap) this.addFx({ type: 'ring', x: cap.cx, y: cap.cy, color: '#e9c46a', r: 110 });
    } else if (ev.type === 'victory') {
      this.goldFlash = 1;
    } else if (ev.type === 'defeat') {
      this.redFlash = 1;
    }
  }

  // ------------------------------------------------------------------ frame

  frame(now) {
    const dt = Math.min(0.05, (now - this.lastNow) / 1000);
    this.lastNow = now;
    this.time = now;
    this.shake = Math.max(0, this.shake - dt * 1.7);
    this.redFlash = Math.max(0, this.redFlash - dt * 0.6);
    this.goldFlash = Math.max(0, this.goldFlash - dt * 0.4);
    this.battleRing = (Math.sin(now / 210) + 1) / 2;

    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);
    this._drawOcean(ctx, now);

    const sh = this.shake * 13;
    ctx.save();
    if (sh > 0.1) ctx.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);

    const zoom = this.camera.zoom;
    ctx.save();
    ctx.translate(this.width / 2, this.height / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-this.camera.x, -this.camera.y);

    this._drawGrid(ctx);
    this._drawShelf(ctx);
    this._drawProvinces(ctx);
    this._drawBorders(ctx, now);
    this._drawCoast(ctx);
    this._drawSeaRoutes(ctx);
    this._drawSelection(ctx);
    this._drawToolHighlight(ctx, now);
    ctx.restore();

    this._drawCapitalMarkers(ctx);
    this._drawNationLabels(ctx);
    this._drawProvinceLabels(ctx);
    this._drawUnitPaths(ctx, now);
    this._drawUnits(ctx, now);
    this._drawFalloutSymbols(ctx);
    this._drawFx(ctx, now);

    ctx.restore();

    if (this.redFlash > 0.01 || this.goldFlash > 0.01) {
      const g = ctx.createRadialGradient(this.width / 2, this.height / 2, Math.min(this.width, this.height) * 0.25, this.width / 2, this.height / 2, Math.max(this.width, this.height) * 0.72);
      if (this.redFlash > 0.01) {
        g.addColorStop(0, 'rgba(120,10,10,0)');
        g.addColorStop(1, `rgba(150,18,14,${this.redFlash * 0.5})`);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, this.width, this.height);
      }
      if (this.goldFlash > 0.01) {
        ctx.fillStyle = `rgba(240,196,92,${this.goldFlash * 0.09})`;
        ctx.fillRect(0, 0, this.width, this.height);
      }
    }
  }

  _drawOcean(ctx, now) {
    const g = ctx.createLinearGradient(0, 0, this.width * 0.3, this.height);
    g.addColorStop(0, '#07141d');
    g.addColorStop(0.55, '#0a1a24');
    g.addColorStop(1, '#08141b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.width, this.height);
    // A faint radar sweep keeps the water from feeling dead.
    const sweep = ctx.createRadialGradient(this.width * 0.72, this.height * 0.2, 20, this.width * 0.72, this.height * 0.2, this.width * 0.7);
    sweep.addColorStop(0, 'rgba(74,134,148,0.06)');
    sweep.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sweep;
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.save();
    ctx.globalAlpha = 0.5;
    const t = now / 1000;
    ctx.strokeStyle = 'rgba(92,142,155,0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(this.width * 0.72, this.height * 0.2, 90 + (t % 8) * 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  _drawGrid(ctx) {
    const z = this.camera.zoom;
    ctx.save();
    ctx.lineWidth = 0.6 / z;
    ctx.strokeStyle = 'rgba(105,155,170,0.055)';
    ctx.beginPath();
    for (let x = 0; x <= this.game.width; x += 125) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.game.height);
    }
    for (let y = 0; y <= this.game.height; y += 125) {
      ctx.moveTo(0, y);
      ctx.lineTo(this.game.width, y);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(120,170,185,0.07)';
    ctx.lineWidth = 1 / z;
    ctx.beginPath();
    for (let x = 0; x <= this.game.width; x += 500) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.game.height);
    }
    for (let y = 0; y <= this.game.height; y += 500) {
      ctx.moveTo(0, y);
      ctx.lineTo(this.game.width, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  _drawShelf(ctx) {
    const z = this.camera.zoom;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(38,82,95,0.20)';
    ctx.lineWidth = 34 / z;
    ctx.stroke(this.coastPath);
    ctx.strokeStyle = 'rgba(64,118,130,0.16)';
    ctx.lineWidth = 14 / z;
    ctx.stroke(this.coastPath);
    ctx.strokeStyle = 'rgba(120,175,180,0.09)';
    ctx.lineWidth = 3 / z;
    ctx.stroke(this.coastPath);
    ctx.restore();
  }

  _drawProvinces(ctx) {
    const z = this.camera.zoom;
    const game = this.game;
    for (let i = 0; i < this.polyPaths.length; i++) {
      const list = this.provincesByPoly.get(i) || [];
      if (!list.length) continue;
      ctx.save();
      ctx.clip(this.polyPaths[i], 'evenodd');
      for (const p of list) {
        const path = this.provincePaths[p.id];
        const base = this.baseColors[p.id];
        ctx.fillStyle = base;
        ctx.fill(path);
        const n = game.nationById[p.owner];
        if (n) {
          ctx.globalAlpha = 0.72;
          ctx.fillStyle = n.color;
          ctx.fill(path);
          ctx.globalAlpha = 1;
        }
        if (p.devastation > 0) {
          ctx.fillStyle = `rgba(12,8,6,${0.18 + p.devastation * 0.42})`;
          ctx.fill(path);
        }
        if (p.occupation > 0 && p.occupier) {
          const occ = game.nationById[p.occupier];
          if (occ) {
            ctx.save();
            ctx.clip(path);
            ctx.strokeStyle = rgba(occ.color, 0.32);
            ctx.lineWidth = 2.2 / z;
            const step = 12 / z;
            for (let d = -40; d < 60; d += step) {
              ctx.beginPath();
              ctx.moveTo(p.cx + d, p.cy - 40);
              ctx.lineTo(p.cx + d + 50, p.cy + 45);
              ctx.stroke();
            }
            ctx.restore();
          }
        }
        if (z > 0.42) this._drawDetails(ctx, p, z);
      }
      ctx.restore();
    }
    // A soft inner shadow sells the land as raised above the sea.
    ctx.save();
    ctx.strokeStyle = 'rgba(4,10,12,0.35)';
    ctx.lineWidth = 7 / z;
    ctx.stroke(this.coastPath);
    ctx.restore();
  }

  _drawDetails(ctx, p, z) {
    const marks = this.details[p.id];
    if (!marks || !marks.length) return;
    const dark = 'rgba(9,15,14,0.25)';
    const light = 'rgba(238,236,214,0.10)';
    ctx.lineCap = 'round';
    for (const m of marks) {
      const s = m.s / z;
      if (m.kind === 'peaks') {
        ctx.strokeStyle = dark;
        ctx.lineWidth = 1.4 / z;
        ctx.beginPath();
        ctx.moveTo(m.x - s, m.y + s * 0.7);
        ctx.lineTo(m.x, m.y - s);
        ctx.lineTo(m.x + s, m.y + s * 0.7);
        ctx.stroke();
        ctx.strokeStyle = light;
        ctx.beginPath();
        ctx.moveTo(m.x, m.y - s);
        ctx.lineTo(m.x + s * 0.45, m.y + s * 0.15);
        ctx.stroke();
      } else if (m.kind === 'trees') {
        ctx.fillStyle = 'rgba(18,30,21,0.34)';
        ctx.beginPath();
        ctx.arc(m.x, m.y, s * 0.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(143,170,120,0.10)';
        ctx.beginPath();
        ctx.arc(m.x - s * 0.2, m.y - s * 0.2, s * 0.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (m.kind === 'hills') {
        ctx.strokeStyle = dark;
        ctx.lineWidth = 1.2 / z;
        ctx.beginPath();
        ctx.arc(m.x, m.y + s * 0.5, s, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      } else if (m.kind === 'sand') {
        ctx.fillStyle = dark;
        ctx.beginPath();
        ctx.arc(m.x, m.y, s * 0.38, 0, Math.PI * 2);
        ctx.fill();
      } else if (m.kind === 'city') {
        ctx.fillStyle = 'rgba(15,20,20,0.38)';
        ctx.fillRect(m.x - s * 0.6, m.y - s * 0.6, s * 1.1, s * 1.1);
        ctx.fillStyle = light;
        ctx.fillRect(m.x - s * 0.3, m.y - s * 0.3, s * 0.5, s * 0.5);
      } else if (m.kind === 'marsh') {
        ctx.strokeStyle = 'rgba(95,145,140,0.16)';
        ctx.lineWidth = 1 / z;
        ctx.beginPath();
        ctx.moveTo(m.x - s, m.y);
        ctx.lineTo(m.x + s, m.y);
        ctx.stroke();
      } else if (m.kind === 'snow') {
        ctx.fillStyle = 'rgba(230,240,240,0.13)';
        ctx.beginPath();
        ctx.arc(m.x, m.y, s * 0.4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.strokeStyle = 'rgba(170,190,140,0.12)';
        ctx.lineWidth = 1 / z;
        ctx.beginPath();
        ctx.moveTo(m.x, m.y + s * 0.5);
        ctx.lineTo(m.x, m.y - s * 0.2);
        ctx.stroke();
      }
    }
  }

  _drawBorders(ctx, now) {
    const z = this.camera.zoom;
    const game = this.game;
    ctx.save();
    // Thin internal province lines.
    ctx.strokeStyle = 'rgba(5,11,14,0.24)';
    ctx.lineWidth = 0.8 / z;
    ctx.beginPath();
    for (const s of this.borderSegments) {
      ctx.moveTo(s.ax, s.ay);
      ctx.lineTo(s.bx, s.by);
    }
    ctx.stroke();

    const frontSegments = [];
    const drawNational = (e) => {
      ctx.strokeStyle = 'rgba(5,10,13,0.88)';
      ctx.lineWidth = 3.6 / z;
      ctx.beginPath();
      ctx.moveTo(e.ax, e.ay);
      ctx.lineTo(e.bx, e.by);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(228,221,190,0.16)';
      ctx.lineWidth = 1.1 / z;
      ctx.beginPath();
      ctx.moveTo(e.ax, e.ay);
      ctx.lineTo(e.bx, e.by);
      ctx.stroke();
    };
    // Painted or annexed province borders inside a country.
    for (const s of this.borderSegments) {
      const pa = game.provinces[s.a];
      const pb = game.provinces[s.b];
      if (!pa || !pb || pa.owner === pb.owner) continue;
      if (game.atWar(pa.owner, pb.owner)) frontSegments.push(s);
      else drawNational(s);
    }
    // Real-world national borders.
    for (const e of this.borderEdges) {
      const pa = game.provinces[e.pa];
      const pb = game.provinces[e.pb];
      if (!pa || !pb || pa.owner === pb.owner) continue;
      if (game.atWar(pa.owner, pb.owner)) frontSegments.push(e);
      else drawNational(e);
    }

    if (frontSegments.length) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,88,68,0.9)';
      ctx.shadowColor = 'rgba(255,70,50,0.9)';
      ctx.shadowBlur = 9;
      ctx.lineWidth = 2.4 / z;
      ctx.setLineDash([7 / z, 5 / z]);
      ctx.lineDashOffset = -(now / 24) / z;
      ctx.beginPath();
      for (const s of frontSegments) {
        ctx.moveTo(s.ax, s.ay);
        ctx.lineTo(s.bx, s.by);
      }
      ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,190,140,0.7)';
      ctx.lineWidth = 0.7 / z;
      ctx.setLineDash([3 / z, 9 / z]);
      ctx.lineDashOffset = -(now / 18) / z;
      ctx.beginPath();
      for (const s of frontSegments) {
        ctx.moveTo(s.ax, s.ay);
        ctx.lineTo(s.bx, s.by);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  _drawCoast(ctx) {
    const z = this.camera.zoom;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(4,9,11,0.95)';
    ctx.lineWidth = 3.2 / z;
    ctx.stroke(this.coastPath);
    ctx.strokeStyle = 'rgba(226,211,175,0.32)';
    ctx.lineWidth = 1 / z;
    ctx.stroke(this.coastPath);
    ctx.restore();
  }

  _drawSeaRoutes(ctx) {
    const z = this.camera.zoom;
    if (z < 0.34) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(116,176,190,0.10)';
    ctx.lineWidth = 0.9 / z;
    ctx.setLineDash([2 / z, 6 / z]);
    ctx.beginPath();
    for (const s of this.seaLinks) {
      ctx.moveTo(s.ax, s.ay);
      ctx.lineTo(s.bx, s.by);
    }
    ctx.stroke();
    ctx.restore();
  }

  _clipProvince(ctx, p) {
    const path = this.polyPaths[p.poly];
    if (path) ctx.clip(path, 'evenodd');
  }

  _drawSelection(ctx) {
    const z = this.camera.zoom;
    const game = this.game;
    const hover = game.provinces[this.hoverProvince?.id];
    if (hover) {
      ctx.save();
      this._clipProvince(ctx, hover);
      ctx.strokeStyle = 'rgba(245,240,220,0.5)';
      ctx.lineWidth = 1.3 / z;
      ctx.stroke(this.provincePaths[hover.id]);
      ctx.fillStyle = 'rgba(255,255,255,0.045)';
      ctx.fill(this.provincePaths[hover.id]);
      ctx.restore();
    }
    const sel = game.selectedProvince;
    if (sel) {
      ctx.save();
      this._clipProvince(ctx, sel);
      const pulse = 0.55 + this.battleRing * 0.35;
      ctx.strokeStyle = `rgba(240,206,115,${pulse})`;
      ctx.lineWidth = 2.1 / z;
      ctx.shadowColor = 'rgba(240,206,115,0.7)';
      ctx.shadowBlur = 8;
      ctx.stroke(this.provincePaths[sel.id]);
      ctx.restore();
    }
  }

  _drawToolHighlight(ctx, now) {
    const game = this.game;
    const hover = game.provinces[this.hoverProvince?.id];
    if (!hover) return;
    const tool = game.tool;
    if (tool === 'paint') {
      const n = game.nationById[game.paintNationId];
      if (n && hover.owner !== n.id) {
        ctx.save();
        this._clipProvince(ctx, hover);
        ctx.strokeStyle = n.color;
        ctx.lineWidth = 2 / this.camera.zoom;
        ctx.setLineDash([5 / this.camera.zoom, 4 / this.camera.zoom]);
        ctx.stroke(this.provincePaths[hover.id]);
        ctx.restore();
      }
      return;
    }
    const needsNation = tool === 'war' || tool === 'annex' || tool === 'civil' || tool === 'nuke' || tool === 'missile';
    if (!needsNation) return;
    const color = tool === 'civil' ? '#c98bff' : tool === 'nuke' ? '#ffb15c' : '#ff5f4e';
    const pulse = 0.45 + (Math.sin(now / 230) + 1) * 0.22;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = pulse;
    ctx.lineWidth = 1.6 / this.camera.zoom;
    ctx.setLineDash([4 / this.camera.zoom, 5 / this.camera.zoom]);
    if (tool === 'nuke' || tool === 'missile') {
      this._clipProvince(ctx, hover);
      ctx.stroke(this.provincePaths[hover.id]);
    } else {
      for (const p of game.provinces) {
        if (p.owner !== hover.owner) continue;
        ctx.save();
        this._clipProvince(ctx, p);
        ctx.stroke(this.provincePaths[p.id]);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  _drawCapitalMarkers(ctx) {
    const z = this.camera.zoom;
    if (z < 0.3) return;
    const majorOnly = z < 0.7;
    for (const n of this.game.nations) {
      if (n.fallen) continue;
      if (majorOnly && !n.major && n.id !== this.game.playerId) continue;
      const p = this.game.provinces[n.capitalId];
      if (!p) continue;
      const pos = this.project(p.cx, p.cy);
      if (pos.x < -20 || pos.y < -20 || pos.x > this.width + 20 || pos.y > this.height + 20) continue;
      const held = p.owner === n.id;
      const size = majorOnly ? 2.6 : clamp(5.5, 5 + z * 2.4, 9);
      ctx.save();
      ctx.translate(pos.x, pos.y - 3);
      ctx.fillStyle = held ? 'rgba(8,13,16,0.75)' : 'rgba(80,12,12,0.8)';
      ctx.strokeStyle = held ? 'rgba(240,210,130,0.9)' : 'rgba(255,110,90,0.9)';
      ctx.lineWidth = majorOnly ? 0.9 : 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, size + (majorOnly ? 1.4 : 2.6), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      this._star(ctx, 0, 0, size, size * 0.45, 5, held ? '#f0d27e' : '#ff8a74');
      ctx.restore();
      if (z > 0.9) {
        ctx.font = `600 ${clamp(9, 8 + z * 2, 12)}px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        this._haloText(ctx, p.name.toUpperCase(), pos.x, pos.y + size + 4, 'rgba(240,235,215,0.86)', 'rgba(5,10,12,0.9)', 3);
      }
    }
  }

  _star(ctx, cx, cy, outer, inner, points, color) {
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  _drawNationLabels(ctx) {
    if (this.labelsVersion !== this.game.version) {
      this._buildNationLabels();
      this.labelsVersion = this.game.version;
    }
    const z = this.camera.zoom;
    const minProv = z < 0.36 ? 4 : z < 0.55 ? 2 : 1;
    const labels = [...this.nationLabels].sort((a, b) => b.nation.provinceCount - a.nation.provinceCount);
    const placed = [];
    for (const lab of labels) {
      const n = lab.nation;
      if (!n || n.fallen || n.provinceCount < minProv) continue;
      const pos = this.project(lab.x, lab.y);
      if (pos.x < -120 || pos.y < -60 || pos.x > this.width + 120 || pos.y > this.height + 60) continue;
      const size = clamp(6.5, 4 + Math.sqrt(n.provinceCount) * 1.7 * z + 2, 22) * (n.major ? 1.08 : 1);
      if (this.width < 700) continue;
      ctx.save();
      ctx.font = `700 ${size}px ${FONT}`;
      const text = n.name.toUpperCase();
      const w = ctx.measureText(text).width;
      const h = size * 1.05;
      const rect = { x: pos.x - w / 2 - 4, y: pos.y - h / 2 - 2, w: w + 8, h: h + 4 };
      let blocked = false;
      for (const r of placed) {
        if (rect.x < r.x + r.w && rect.x + rect.w > r.x && rect.y < r.y + r.h && rect.y + rect.h > r.y) {
          blocked = true;
          break;
        }
      }
      if (blocked) { ctx.restore(); continue; }
      placed.push(rect);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if ('letterSpacing' in ctx) ctx.letterSpacing = `${size * 0.06}px`;
      ctx.globalAlpha = n.major ? 0.82 : 0.64;
      this._haloText(ctx, text, pos.x, pos.y, 'rgba(250,246,230,0.82)', 'rgba(6,11,13,0.75)', 3.5);
      ctx.restore();
    }
  }

  _buildNationLabels() {
    const game = this.game;
    this.nationLabels = [];
    for (const n of game.nations) {
      if (n.fallen) continue;
      const own = game.provincesOf(n.id);
      if (!own.length) continue;
      // Largest connected land cluster, so split empires get a useful label spot.
      const set = new Set(own.map((p) => p.id));
      const seen = new Set();
      let bestCluster = [];
      for (const p of own) {
        if (seen.has(p.id)) continue;
        const cluster = [];
        const queue = [p];
        seen.add(p.id);
        while (queue.length) {
          const q = queue.shift();
          cluster.push(q);
          for (const l of q.links) {
            if (!l.sea && set.has(l.id) && !seen.has(l.id)) {
              seen.add(l.id);
              queue.push(game.provinces[l.id]);
            }
          }
        }
        if (cluster.length > bestCluster.length) bestCluster = cluster;
      }
      const pool = bestCluster.length ? bestCluster : own;
      let x = 0;
      let y = 0;
      let w = 0;
      for (const p of pool) {
        const weight = Math.sqrt(p.area || 1);
        x += p.cx * weight;
        y += p.cy * weight;
        w += weight;
      }
      this.nationLabels.push({ nation: n, x: x / Math.max(1, w), y: y / Math.max(1, w) });
    }
  }

  _drawProvinceLabels(ctx) {
    const z = this.camera.zoom;
    if (z < 1.18) return;
    ctx.save();
    ctx.font = `500 ${clamp(8, 6 + z * 2, 12)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const p of this.game.provinces) {
      if (p.capitalOf) continue;
      const pos = this.project(p.cx, p.cy);
      if (pos.x < 0 || pos.y < 0 || pos.x > this.width || pos.y > this.height) continue;
      ctx.globalAlpha = 0.55;
      this._haloText(ctx, p.name, pos.x, pos.y, 'rgba(240,236,220,0.75)', 'rgba(4,9,11,0.85)', 3);
    }
    ctx.restore();
  }

  _drawUnitPaths(ctx, now) {
    const z = this.camera.zoom;
    if (z < 0.3) return;
    const game = this.game;
    ctx.save();
    for (const unit of game.units) {
      if (!unit.path.length) continue;
      const n = game.nationById[unit.nation];
      if (!n) continue;
      const selected = game.selectedUnitId === unit.id;
      if (!selected && z < 0.5) continue;
      const points = [game.provinces[unit.provinceId], ...unit.path.map((id) => game.provinces[id])].filter(Boolean);
      if (points.length < 2) continue;
      ctx.strokeStyle = rgba(n.color, selected ? 0.85 : 0.38);
      ctx.lineWidth = (selected ? 2.2 : 1.2) / z;
      ctx.setLineDash(selected ? [6 / z, 4 / z] : [4 / z, 5 / z]);
      ctx.lineDashOffset = -(now / 40) / z;
      ctx.beginPath();
      points.forEach((p, i) => {
        const s = this.project(p.cx, p.cy);
        if (i === 0) ctx.moveTo(s.x, s.y);
        else ctx.lineTo(s.x, s.y);
      });
      ctx.stroke();
      // arrowhead
      const a = this.project(points[points.length - 2].cx, points[points.length - 2].cy);
      const b = this.project(points[points.length - 1].cx, points[points.length - 1].cy);
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      ctx.setLineDash([]);
      ctx.fillStyle = rgba(n.color, selected ? 0.95 : 0.55);
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x - Math.cos(ang - 0.42) * 9, b.y - Math.sin(ang - 0.42) * 9);
      ctx.lineTo(b.x - Math.cos(ang + 0.42) * 9, b.y - Math.sin(ang + 0.42) * 9);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  _drawUnits(ctx, now) {
    const game = this.game;
    const zoom = this.camera.zoom;
    const groups = new Map();
    for (const u of game.units) {
      if (u.strength <= 0) continue;
      const key = `${u.provinceId}|${u.nation}`;
      if (!groups.has(key)) groups.set(key, { provinceId: u.provinceId, nation: u.nation, units: [] });
      groups.get(key).units.push(u);
    }
    const byProvince = new Map();
    for (const g of groups.values()) {
      if (!byProvince.has(g.provinceId)) byProvince.set(g.provinceId, []);
      byProvince.get(g.provinceId).push(g);
    }
    // At theatre scale, only your own counters stay on the table; the rest of
    // the world is shown through front lines and battle markers.
    const showAll = zoom >= 0.62;
    const showPlayer = zoom >= 0.3;
    const scale = clamp(0.52, 0.32 + zoom * 0.72, 1.06);
    const cw = 44 * scale;
    const ch = 27 * scale;
    this.unitLayout = [];
    for (const [pid, gs] of byProvince) {
      const p = game.provinces[pid];
      if (!p) continue;
      const visible = showAll
        ? gs
        : gs.filter((g) => g.nation === game.playerId || g.units.some((u) => u.id === game.selectedUnitId));
      if (!visible.length || (!showPlayer && !showAll)) continue;
      const base = this.project(p.cx, p.cy);
      const sorted = visible.sort((a, b) => {
        const pa = a.nation === game.playerId ? 1 : 0;
        const pb = b.nation === game.playerId ? 1 : 0;
        return pb - pa || b.units.length - a.units.length;
      });
      const shown = sorted.slice(0, 4);
      const cols = shown.length === 1 ? 1 : 2;
      const gap = 4;
      const totalW = cols * cw + (cols - 1) * gap;
      for (let i = 0; i < shown.length; i++) {
        const g = shown[i];
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = base.x - totalW / 2 + col * (cw + gap);
        const y = base.y - (Math.ceil(shown.length / cols) * (ch + gap)) / 2 + row * (ch + gap) + 4;
        const n = game.nationById[g.nation];
        if (!n) continue;
        const avg = g.units.reduce((s, u) => s + u.strength, 0) / g.units.length;
        const type = g.units.slice().sort((a, b) => UNIT_TYPES[b.type].atk - UNIT_TYPES[a.type].atk)[0].type;
        this.unitLayout.push({
          x, y, w: cw, h: ch, provinceId: pid, nation: g.nation, units: g.units, count: g.units.length,
          strength: avg, type, unitId: g.units[0].id
        });
      }
    }
    for (const entry of this.unitLayout) {
      this._drawCounter(ctx, entry, scale, now);
    }
    // Battle markers sit above the stack.
    for (const p of game.provinces) {
      if (!p.battle) continue;
      const pos = this.project(p.cx, p.cy);
      const intensity = p.battle.intensity ?? 0.5;
      const r = (11 + this.battleRing * 4) * Math.max(0.75, scale) * (0.8 + intensity * 0.4);
      ctx.save();
      ctx.translate(pos.x, pos.y - 15);
      ctx.strokeStyle = `rgba(255,102,80,${0.5 + this.battleRing * 0.4})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,216,160,0.95)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-5, -5);
      ctx.lineTo(5, 5);
      ctx.moveTo(5, -5);
      ctx.lineTo(-5, 5);
      ctx.stroke();
      ctx.restore();
    }
    // Occupation progress above the stack.
    for (const p of game.provinces) {
      if (p.occupation <= 0) continue;
      const pos = this.project(p.cx, p.cy);
      const occ = game.nationById[p.occupier];
      const w = 30 * scale;
      const y = pos.y - (ch / 2) - 12;
      ctx.fillStyle = 'rgba(4,9,12,0.8)';
      ctx.fillRect(pos.x - w / 2, y, w, 3.5);
      ctx.fillStyle = occ ? occ.color : '#d7a84a';
      ctx.fillRect(pos.x - w / 2, y, (w * clamp(p.occupation / 100, 0, 1)), 3.5);
    }
  }

  _drawCounter(ctx, entry, scale, now) {
    const n = this.game.nationById[entry.nation];
    const selected = entry.units.some((u) => u.id === this.game.selectedUnitId);
    const player = entry.nation === this.game.playerId;
    const w = entry.w;
    const h = entry.h;
    ctx.save();
    ctx.translate(entry.x, entry.y);
    if (selected) {
      ctx.shadowColor = 'rgba(244,210,120,0.95)';
      ctx.shadowBlur = 14;
    } else {
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 5;
    }
    this._roundRect(ctx, 0, 0, w, h, 2.5 * scale);
    ctx.fillStyle = 'rgba(7,13,17,0.93)';
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = selected ? '#f2cf76' : n?.color || '#888';
    ctx.lineWidth = selected ? 2 : 1.2;
    ctx.stroke();
    // National stripe.
    ctx.fillStyle = n?.color || '#888';
    ctx.fillRect(1.2, 1.2, 3.2 * scale, h - 2.4);
    // Type glyph.
    ctx.save();
    ctx.translate(w * 0.47, h * 0.42);
    ctx.strokeStyle = 'rgba(242,238,222,0.92)';
    ctx.lineWidth = 1.5 * scale;
    this._typeGlyph(ctx, entry.type, 3.6 * scale);
    ctx.restore();
    // Stack count.
    if (entry.count > 1) {
      ctx.font = `700 ${7.5 * scale}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(240,236,220,0.95)';
      ctx.fillText(`×${entry.count}`, w - 8 * scale, 6.5 * scale);
    }
    if (player) {
      ctx.fillStyle = '#f0ce73';
      ctx.beginPath();
      ctx.arc(7.5 * scale, 6.5 * scale, 1.8 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
    // Strength bar.
    const barW = w - 7 * scale;
    const barY = h - 4 * scale;
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(5.5 * scale, barY, barW, 1.9 * scale);
    const s = clamp(entry.strength / 100, 0, 1);
    const color = s > 0.65 ? '#7fb47a' : s > 0.35 ? '#d9ab57' : '#d05a4b';
    ctx.fillStyle = color;
    ctx.fillRect(5.5 * scale, barY, barW * s, 1.9 * scale);
    ctx.restore();
  }

  _typeGlyph(ctx, type, s) {
    ctx.beginPath();
    if (type === 'armor') {
      ctx.ellipse(0, 0, s * 1.25, s * 0.75, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (type === 'mech') {
      ctx.moveTo(-s, -s);
      ctx.lineTo(s, s);
      ctx.moveTo(s, -s);
      ctx.lineTo(-s, s);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-s, -s);
      ctx.lineTo(s, s);
      ctx.stroke();
    } else {
      ctx.moveTo(-s, -s);
      ctx.lineTo(s, s);
      ctx.moveTo(s, -s);
      ctx.lineTo(-s, s);
      ctx.stroke();
    }
  }

  _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  _drawFalloutSymbols(ctx) {
    for (const p of this.game.provinces) {
      if (!p.fallout && p.devastation <= 0) continue;
      const pos = this.project(p.cx, p.cy);
      if (pos.x < -30 || pos.y < -30 || pos.x > this.width + 30 || pos.y > this.height + 30) continue;
      if (p.fallout) {
        ctx.save();
        ctx.translate(pos.x, pos.y);
        ctx.fillStyle = 'rgba(6,7,6,0.55)';
        ctx.beginPath();
        ctx.arc(0, 0, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,190,80,0.9)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, 17, 0, Math.PI * 2);
        ctx.stroke();
        this._radiationGlyph(ctx, 0, 0, 8.5, '#ffc25f');
        ctx.restore();
      }
    }
  }

  _radiationGlyph(ctx, x, y, r, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    for (let i = 0; i < 3; i++) {
      ctx.rotate((Math.PI * 2) / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r, -0.44, 0.44);
      ctx.closePath();
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(10,10,8,0.9)';
    ctx.fill();
    ctx.restore();
  }

  _drawFx(ctx, now) {
    let write = 0;
    for (let i = 0; i < this.fx.length; i++) {
      const fx = this.fx[i];
      const e = (now - fx.t0) / 1000;
      let alive = true;
      if (fx.type === 'nuke') alive = this._drawNuke(ctx, fx, e);
      else if (fx.type === 'missile') alive = this._drawMissile(ctx, fx, e);
      else if (fx.type === 'impact') alive = this._drawImpact(ctx, fx, e);
      else if (fx.type === 'ring') alive = this._drawRing(ctx, fx, e);
      else if (fx.type === 'text') alive = this._drawFloatText(ctx, fx, e);
      if (alive) this.fx[write++] = fx;
    }
    this.fx.length = write;
  }

  _drawNuke(ctx, fx, e) {
    if (e > 5.2) return false;
    const pos = this.project(fx.x, fx.y);
    // Full-screen blast flash.
    if (e < 0.32) {
      ctx.fillStyle = `rgba(255,247,222,${(1 - e / 0.32) * 0.82})`;
      ctx.fillRect(0, 0, this.width, this.height);
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const fireT = clamp(e / 1.15, 0, 1);
    const r = 8 + easeOut(fireT) * 78;
    const g = ctx.createRadialGradient(pos.x, pos.y, 0, pos.x, pos.y, r);
    g.addColorStop(0, `rgba(255,255,238,${1 - fireT * 0.4})`);
    g.addColorStop(0.3, `rgba(255,203,111,${0.95 - fireT * 0.3})`);
    g.addColorStop(0.7, `rgba(232,94,43,${0.7 - fireT * 0.4})`);
    g.addColorStop(1, 'rgba(120,20,4,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
    ctx.fill();
    // Shockwave rings.
    for (let k = 0; k < 3; k++) {
      const rt = easeOut(clamp((e - k * 0.13) / 1.7, 0, 1));
      if (rt <= 0) continue;
      ctx.strokeStyle = `rgba(255,196,128,${(1 - rt) * 0.55})`;
      ctx.lineWidth = (2.5 - k * 0.6) * (1 - rt * 0.7);
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 16 + rt * (270 + k * 40), 0, Math.PI * 2);
      ctx.stroke();
    }
    // Mushroom stem and cap.
    if (e > 0.18) {
      const rise = easeOut(clamp((e - 0.18) / 2.8, 0, 1));
      const capY = pos.y - 30 - rise * 95;
      const capR = 12 + rise * 34;
      const stemG = ctx.createLinearGradient(pos.x, pos.y, pos.x, capY);
      stemG.addColorStop(0, `rgba(110,52,32,${0.55 * (1 - rise * 0.5)})`);
      stemG.addColorStop(1, `rgba(200,120,70,${0.3 * (1 - rise * 0.5)})`);
      ctx.fillStyle = stemG;
      ctx.beginPath();
      ctx.moveTo(pos.x - 8 - rise * 7, pos.y);
      ctx.quadraticCurveTo(pos.x - 13 - rise * 10, (pos.y + capY) / 2, pos.x - capR * 0.7, capY);
      ctx.lineTo(pos.x + capR * 0.7, capY);
      ctx.quadraticCurveTo(pos.x + 13 + rise * 10, (pos.y + capY) / 2, pos.x + 8 + rise * 7, pos.y);
      ctx.closePath();
      ctx.fill();
      const capG = ctx.createRadialGradient(pos.x, capY, 2, pos.x, capY, capR);
      capG.addColorStop(0, `rgba(255,232,190,${0.8 * (1 - rise * 0.4)})`);
      capG.addColorStop(0.45, `rgba(255,158,78,${0.55 * (1 - rise * 0.4)})`);
      capG.addColorStop(1, 'rgba(90,30,12,0)');
      ctx.fillStyle = capG;
      ctx.beginPath();
      ctx.arc(pos.x, capY, capR, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + rise * 2;
        const rr = capR * (0.6 + (i % 4) * 0.13);
        ctx.fillStyle = `rgba(205,140,92,${0.22 * (1 - rise * 0.4)})`;
        ctx.beginPath();
        ctx.arc(pos.x + Math.cos(a) * rr, capY + Math.sin(a) * rr * 0.55 - rise * 8, 6 + (i % 3) * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Embers.
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2 + (i % 3);
      const spread = (20 + (i % 7) * 8) * easeOut(clamp(e / 1.6, 0, 1));
      const up = Math.min(1, e / 2.5) * (25 + (i % 5) * 12);
      ctx.fillStyle = `rgba(255,${150 + (i % 4) * 20},${70 + (i % 3) * 30},${Math.max(0, 0.75 - e * 0.17)})`;
      ctx.beginPath();
      ctx.arc(pos.x + Math.cos(a) * spread, pos.y + Math.sin(a) * spread * 0.55 - up, 1.4 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return true;
  }

  _drawMissile(ctx, fx, e) {
    const pos0 = this.project(fx.fromX, fx.fromY);
    const pos1 = this.project(fx.x, fx.y);
    const t = clamp(e / 1.05, 0, 1);
    const mx = pos0.x + (pos1.x - pos0.x) * t;
    const my = pos0.y + (pos1.y - pos0.y) * t - Math.sin(t * Math.PI) * (120 + Math.hypot(pos1.x - pos0.x, pos1.y - pos0.y) * 0.18);
    ctx.save();
    // Trail.
    for (let i = 0; i < 10; i++) {
      const tt = Math.max(0, t - i * 0.022);
      const tx = pos0.x + (pos1.x - pos0.x) * tt;
      const ty = pos0.y + (pos1.y - pos0.y) * tt - Math.sin(tt * Math.PI) * (120 + Math.hypot(pos1.x - pos0.x, pos1.y - pos0.y) * 0.18);
      ctx.fillStyle = `rgba(220,210,190,${0.4 * (1 - i / 10)})`;
      ctx.beginPath();
      ctx.arc(tx, ty, 3.5 * (1 - i / 12), 0, Math.PI * 2);
      ctx.fill();
    }
    // Rocket.
    const ang = Math.atan2(my - (pos0.y + (pos1.y - pos0.y) * Math.max(0, t - 0.02) - Math.sin(Math.max(0, t - 0.02) * Math.PI) * 0), mx - (pos0.x + (pos1.x - pos0.x) * Math.max(0, t - 0.02)));
    ctx.translate(mx, my);
    ctx.rotate(ang + Math.PI / 2);
    ctx.fillStyle = '#f2e6c8';
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(4, 5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-4, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    if (t >= 1 && !fx.done) {
      fx.done = true;
      this.addFx({ type: 'impact', x: fx.x, y: fx.y, t0: fx.t0 + 1050 });
    }
    return e < 1.15;
  }

  _drawImpact(ctx, fx, e) {
    if (e > 2.2) return false;
    // The impact was queued with a t0 offset; recompute local age.
    const age = Math.max(0, (performance.now() - fx.t0) / 1000);
    const pos = this.project(fx.x, fx.y);
    const r = 6 + easeOut(age / 0.6) * 46;
    ctx.save();
    const g = ctx.createRadialGradient(pos.x, pos.y, 0, pos.x, pos.y, r);
    g.addColorStop(0, `rgba(255,244,206,${Math.max(0, 0.95 - age * 0.7)})`);
    g.addColorStop(0.45, `rgba(255,156,74,${Math.max(0, 0.7 - age * 0.5)})`);
    g.addColorStop(1, 'rgba(120,30,8,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(255,190,120,${Math.max(0, 0.6 - age * 0.35)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 18 + age * 55, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const d = easeOut(age / 0.8) * (26 + (i % 4) * 9);
      ctx.fillStyle = `rgba(255,180,100,${Math.max(0, 0.8 - age * 0.5)})`;
      ctx.beginPath();
      ctx.arc(pos.x + Math.cos(a) * d, pos.y + Math.sin(a) * d - age * 10, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return true;
  }

  _drawRing(ctx, fx, e) {
    if (e > 1.3) return false;
    const pos = this.project(fx.x, fx.y);
    const r = 6 + easeOut(e / 0.9) * (fx.r || 55);
    ctx.save();
    ctx.strokeStyle = fx.color || '#d6b46a';
    ctx.globalAlpha = Math.max(0, 1 - e / 1.2);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha *= 0.5;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, r * 0.68, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return true;
  }

  _drawFloatText(ctx, fx, e) {
    if (e > 2) return false;
    const pos = this.project(fx.x, fx.y);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - e / 1.7);
    ctx.font = `700 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = fx.color || '#f0d27e';
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 5;
    ctx.fillText(fx.text, pos.x, pos.y - 26 - e * 18);
    ctx.restore();
    return true;
  }

  _haloText(ctx, text, x, y, fill, halo, width) {
    ctx.lineJoin = 'round';
    ctx.strokeStyle = halo;
    ctx.lineWidth = width;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = fill;
    ctx.fillText(text, x, y);
  }

  renderMinimap(canvas) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const sx = w / this.game.width;
    const sy = h / this.game.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(6,14,19,0.96)';
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.scale(sx, sy);
    // land silhouette
    ctx.fillStyle = 'rgba(58,72,66,0.9)';
    for (const path of this.polyPaths) ctx.fill(path, 'evenodd');
    // nation tints
    for (const p of this.game.provinces) {
      const n = this.game.nationById[p.owner];
      if (!n) continue;
      ctx.fillStyle = rgba(n.color, 0.82);
      ctx.fill(this.provincePaths[p.id]);
    }
    ctx.restore();
    // camera viewport
    const tl = this.screenToWorld(0, 0);
    const br = this.screenToWorld(this.width, this.height);
    ctx.strokeStyle = 'rgba(240,206,115,0.9)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(tl.x * sx, tl.y * sy, (br.x - tl.x) * sx, (br.y - tl.y) * sy);
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
  }
}
