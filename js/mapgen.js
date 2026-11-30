// Procedural world generation: wobbly landmasses, Voronoi provinces,
// coastlines, terrain and travel links.
import {
  mulberry32, fbm, clamp, TAU, pointInPoly, polygonArea, polygonCentroid
} from './rng.js';
import { PROVINCE_PREFIX, PROVINCE_SUFFIX, TERRAIN } from './data.js';

export const WORLD_W = 2000;
export const WORLD_H = 1250;

const LANDMASSES = [
  { name: 'Westreach', cx: 570, cy: 690, rx: 425, ry: 342, rot: -0.14, seed: 111, sites: 76 },
  { name: 'Eastreach', cx: 1520, cy: 618, rx: 398, ry: 326, rot: 0.12, seed: 233, sites: 63 },
  { name: 'Nordheim', cx: 1035, cy: 244, rx: 240, ry: 150, rot: 0.04, seed: 337, sites: 20 },
  { name: 'Sunder Isles', cx: 884, cy: 1092, rx: 120, ry: 80, rot: 0.2, seed: 419, sites: 10 },
  { name: 'Ember Isle', cx: 1432, cy: 1050, rx: 112, ry: 78, rot: -0.25, seed: 521, sites: 9 }
];

function makeLandPolygon(cfg) {
  const rnd = mulberry32(cfg.seed);
  const harmonics = [
    [2, 0.15, rnd() * TAU],
    [3, 0.09, rnd() * TAU],
    [5, 0.065, rnd() * TAU],
    [8, 0.035, rnd() * TAU],
    [13, 0.018, rnd() * TAU]
  ];
  const points = [];
  const n = 96;
  const cos = Math.cos(cfg.rot);
  const sin = Math.sin(cfg.rot);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    let r = 1;
    for (const [f, amp, phase] of harmonics) r += Math.sin(a * f + phase) * amp;
    // A pair of soft bays gives the coast a less circular silhouette.
    r -= 0.09 * Math.exp(-Math.pow(angleDiff(a, 1.2 + cfg.seed * 0.01), 2) / 0.06);
    r -= 0.06 * Math.exp(-Math.pow(angleDiff(a, 4.1 + cfg.seed * 0.013), 2) / 0.05);
    const x = Math.cos(a) * cfg.rx * r;
    const y = Math.sin(a) * cfg.ry * r;
    points.push([cfg.cx + x * cos - y * sin, cfg.cy + x * sin + y * cos]);
  }
  return points;
}

function angleDiff(a, b) {
  let d = (a - b) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

function nearestBoundaryDistance(x, y, poly) {
  let best = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const ax = poly[j][0];
    const ay = poly[j][1];
    const bx = poly[i][0];
    const by = poly[i][1];
    const dx = bx - ax;
    const dy = by - ay;
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    best = Math.min(best, Math.hypot(x - (ax + dx * t), y - (ay + dy * t)));
  }
  return best;
}

function sampleSites(poly, count, rnd) {
  const xs = poly.map((p) => p[0]);
  const ys = poly.map((p) => p[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const sites = [];
  for (let i = 0; i < count; i++) {
    let best = null;
    let bestScore = -1;
    for (let a = 0; a < 34; a++) {
      const x = minX + rnd() * (maxX - minX);
      const y = minY + rnd() * (maxY - minY);
      if (!pointInPoly(x, y, poly)) continue;
      if (nearestBoundaryDistance(x, y, poly) < 9) continue;
      let score = Infinity;
      for (const s of sites) score = Math.min(score, (x - s[0]) ** 2 + (y - s[1]) ** 2);
      if (score > bestScore) {
        bestScore = score;
        best = [x, y];
      }
    }
    if (best) sites.push(best);
  }
  return sites;
}

function clipHalfPlane(poly, nx, ny, c) {
  if (poly.length < 3) return poly;
  const out = [];
  const eps = 1e-9;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    const dp = nx * p[0] + ny * p[1] - c;
    const dq = nx * q[0] + ny * q[1] - c;
    if (dp <= eps) out.push(p);
    if ((dp > eps && dq < -eps) || (dp < -eps && dq > eps)) {
      const t = dp / (dp - dq);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  }
  return out;
}

function computeVoronoiCells(sites) {
  return sites.map((p) => {
    let cell = [
      [-1800, -1600],
      [WORLD_W + 1800, -1600],
      [WORLD_W + 1800, WORLD_H + 1600],
      [-1800, WORLD_H + 1600]
    ];
    const others = sites
      .filter((q) => q !== p)
      .map((q) => ({ q, d: (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 48);
    for (const { q } of others) {
      const nx = q[0] - p[0];
      const ny = q[1] - p[1];
      const c = nx * ((p[0] + q[0]) / 2) + ny * ((p[1] + q[1]) / 2);
      cell = clipHalfPlane(cell, nx, ny, c);
      if (cell.length < 3) break;
    }
    return cell;
  });
}

function visualCenter(cell, landPoly) {
  const xs = cell.map((p) => p[0]);
  const ys = cell.map((p) => p[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const step = Math.max(5, Math.min(10, Math.sqrt((maxX - minX) * (maxY - minY)) / 9));
  let sx = 0;
  let sy = 0;
  let n = 0;
  const pts = [];
  for (let y = minY; y <= maxY; y += step) {
    for (let x = minX; x <= maxX; x += step) {
      if (pointInPoly(x, y, cell) && pointInPoly(x, y, landPoly)) {
        sx += x;
        sy += y;
        n++;
        pts.push([x, y]);
      }
    }
  }
  if (!n) return polygonCentroid(cell);
  const ax = sx / n;
  const ay = sy / n;
  let best = ptFallback(ax, ay, cell, landPoly);
  let bd = Infinity;
  for (const p of pts) {
    const d = (p[0] - ax) ** 2 + (p[1] - ay) ** 2;
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  return best;
}

function ptFallback(x, y, cell, land) {
  if (pointInPoly(x, y, cell) && pointInPoly(x, y, land)) return [x, y];
  for (let r = 2; r < 80; r += 2) {
    for (let a = 0; a < TAU; a += Math.PI / 8) {
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (pointInPoly(px, py, cell) && pointInPoly(px, py, land)) return [px, py];
    }
  }
  return [x, y];
}

function buildNames(count, rnd) {
  const names = new Set();
  let guard = 0;
  while (names.size < count && guard++ < 20000) {
    const a = PROVINCE_PREFIX[Math.floor(rnd() * PROVINCE_PREFIX.length)];
    const b = PROVINCE_SUFFIX[Math.floor(rnd() * PROVINCE_SUFFIX.length)];
    const name = a + b;
    names.add(name);
  }
  const arr = [...names];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function terrainFor(x, y, seed, coastal) {
  const elev = fbm(x * 0.0052, y * 0.0052, seed + 4, 4);
  const ridge = 1 - Math.abs(fbm(x * 0.0085, y * 0.0085, seed + 9, 3) * 2 - 1);
  const moist = fbm(x * 0.004 + 41, y * 0.004 - 17, seed + 17, 3);
  const north = clamp(1 - y / 430, 0, 1);
  const south = clamp((y - 940) / 260, 0, 1);
  if (ridge > 0.76 && elev > 0.52) return 'mountains';
  if (north > 0.55 && elev < 0.52 && moist < 0.64) return 'tundra';
  if (south > 0.35 && moist < 0.5) return 'desert';
  if (elev > 0.585) return 'hills';
  if (coastal && moist > 0.63 && elev < 0.45) return 'marsh';
  if (moist > 0.55) return 'forest';
  return 'plains';
}

export function generateWorld(seed = 20260417) {
  const rnd = mulberry32(seed);
  const landmasses = [];
  const allSites = [];
  const siteMeta = [];

  LANDMASSES.forEach((cfg, index) => {
    const poly = makeLandPolygon(cfg);
    const centroid = polygonCentroid(poly);
    const sites = sampleSites(poly, cfg.sites, rnd);
    const lm = { index, name: cfg.name, poly, center: centroid, sites: [] };
    landmasses.push(lm);
    sites.forEach((s) => {
      const siteIndex = allSites.length;
      allSites.push(s);
      siteMeta.push({ landmass: index, index: siteIndex });
      lm.sites.push(siteIndex);
    });
  });

  const cells = computeVoronoiCells(allSites);
  const names = buildNames(allSites.length + 30, mulberry32(seed + 88));
  const provinces = allSites.map((site, i) => {
    const meta = siteMeta[i];
    const land = landmasses[meta.landmass];
    const cell = cells[i];
    const center = visualCenter(cell, land.poly);
    const coastal = cell.some((p) => !pointInPoly(p[0], p[1], land.poly));
    const terrain = terrainFor(center[0], center[1], seed, coastal);
    const t = TERRAIN[terrain];
    const prosperity = rnd();
    const pop = +(0.35 + prosperity * 1.55 + (terrain === 'plains' ? 0.5 : 0) + (terrain === 'urban' ? 0.8 : 0)).toFixed(2);
    const industry = Math.max(1, Math.round(1 + rnd() * 3 + prosperity * 2 + (terrain === 'mountains' ? 0.4 : 0)));
    const fort = rnd() < 0.17 ? 1 : 0;
    return {
      id: i,
      name: names[i % names.length],
      cell,
      landmass: meta.landmass,
      cx: center[0],
      cy: center[1],
      area: polygonArea(cell),
      terrain,
      baseColor: t.base,
      pop,
      industry,
      fort,
      coastal,
      links: [],
      owner: null,
      occupier: null,
      occupation: 0,
      battle: null,
      battleTicks: 0,
      fallout: false,
      devastation: 0,
      capitalOf: null,
      since: 0
    };
  });

  // Build adjacency from shared Voronoi vertices (two shared corners = shared edge).
  const vertexMap = new Map();
  for (const p of provinces) {
    for (const v of p.cell) {
      const key = `${Math.round(v[0] * 10)},${Math.round(v[1] * 10)}`;
      if (!vertexMap.has(key)) vertexMap.set(key, []);
      const list = vertexMap.get(key);
      if (!list.includes(p.id)) list.push(p.id);
    }
  }
  // Map rounded vertex keys to coordinates, then collect shared corners per pair.
  const vKeyCoords = new Map();
  for (const key of vertexMap.keys()) {
    if (!vKeyCoords.has(key)) {
      const [x, y] = key.split(',').map((v) => Number(v) / 10);
      vKeyCoords.set(key, [x, y]);
    }
  }
  const pairPts = new Map();
  for (const [key, ids] of vertexMap.entries()) {
    for (let a = 0; a < ids.length; a++) {
      for (let b = a + 1; b < ids.length; b++) {
        const pairKey = ids[a] < ids[b] ? `${ids[a]}|${ids[b]}` : `${ids[b]}|${ids[a]}`;
        if (!pairPts.has(pairKey)) pairPts.set(pairKey, { a: Math.min(ids[a], ids[b]), b: Math.max(ids[a], ids[b]), pts: [] });
        pairPts.get(pairKey).pts.push(vKeyCoords.get(key));
      }
    }
  }
  for (const entry of pairPts.values()) {
    if (entry.pts.length < 2) continue;
    if (provinces[entry.a].landmass !== provinces[entry.b].landmass) continue;
    // Pick the two farthest shared vertices as the shared border segment.
    let best = [entry.pts[0], entry.pts[1]];
    let bestD = -1;
    for (let i = 0; i < entry.pts.length; i++) {
      for (let j = i + 1; j < entry.pts.length; j++) {
        const d = (entry.pts[i][0] - entry.pts[j][0]) ** 2 + (entry.pts[i][1] - entry.pts[j][1]) ** 2;
        if (d > bestD) {
          bestD = d;
          best = [entry.pts[i], entry.pts[j]];
        }
      }
    }
    const pa = provinces[entry.a];
    const pb = provinces[entry.b];
    pa.links.push({ id: pb.id, sea: false, a: best[0], b: best[1] });
    pb.links.push({ id: pa.id, sea: false, a: best[0], b: best[1] });
  }

  // Add short naval crossings between separate landmasses (and a few tight straits).
  const seaCandidates = [];
  for (const a of provinces) {
    for (const b of provinces) {
      if (a.id >= b.id) continue;
      if (a.landmass === b.landmass) continue;
      const d = Math.hypot(a.cx - b.cx, a.cy - b.cy);
      if (d < 258) seaCandidates.push({ a, b, d });
    }
  }
  seaCandidates.sort((p, q) => p.d - q.d);
  const seaCount = new Map();
  for (const cand of seaCandidates) {
    const ca = seaCount.get(cand.a.id) || 0;
    const cb = seaCount.get(cand.b.id) || 0;
    if (ca >= 2 || cb >= 2) continue;
    cand.a.links.push({ id: cand.b.id, sea: true, a: [cand.a.cx, cand.a.cy], b: [cand.b.cx, cand.b.cy], crossing: true });
    cand.b.links.push({ id: cand.a.id, sea: true, a: [cand.a.cx, cand.a.cy], b: [cand.b.cx, cand.b.cy], crossing: true });
    seaCount.set(cand.a.id, ca + 1);
    seaCount.set(cand.b.id, cb + 1);
  }

  // Mark provinces adjacent to water.
  for (const p of provinces) {
    if (p.links.some((l) => l.sea)) p.coastal = true;
  }

  return {
    width: WORLD_W,
    height: WORLD_H,
    provinces,
    landmasses,
    seed
  };
}
