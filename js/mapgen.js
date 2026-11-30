// Earth world generation: real Natural Earth country outlines, Voronoi
// provinces inside each country, coastline and border topology, and terrain.
import {
  WORLD_WIDTH, WORLD_HEIGHT, COUNTRIES, CITY_NAMES
} from './worlddata.js';
import {
  mulberry32, fbm, clamp, TAU, pointInPoly, polygonCentroid
} from './rng.js';
import { TERRAIN } from './data.js';

export const WORLD_W = WORLD_WIDTH;
export const WORLD_H = WORLD_HEIGHT;

// ------------------------------------------------------------------ geometry

function bboxOfRings(rings) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const ring of rings) {
    for (const [x, y] of ring) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  return [minX, minY, maxX, maxY];
}

function pointInRings(x, y, rings) {
  if (!pointInPoly(x, y, rings[0])) return false;
  for (let i = 1; i < rings.length; i++) {
    if (pointInPoly(x, y, rings[i])) return false;
  }
  return true;
}

function distToEdges(x, y, ring) {
  let best = Infinity;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const ax = ring[j][0];
    const ay = ring[j][1];
    const bx = ring[i][0];
    const by = ring[i][1];
    const dx = bx - ax;
    const dy = by - ay;
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    const d = Math.hypot(x - (ax + dx * t), y - (ay + dy * t));
    if (d < best) best = d;
  }
  return best;
}

// Best-candidate sampling gives provinces a natural, fairly even spread.
function sampleSites(rings, box, count, rnd) {
  const [minX, minY, maxX, maxY] = box;
  const sites = [];
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  for (let i = 0; i < count; i++) {
    let best = null;
    let bestScore = -Infinity;
    for (let attempt = 0; attempt < 46; attempt++) {
      const x = minX + rnd() * (maxX - minX);
      const y = minY + rnd() * (maxY - minY);
      if (!pointInRings(x, y, rings)) continue;
      let score;
      if (!sites.length) {
        score = -((x - cx) ** 2 + (y - cy) ** 2);
      } else {
        score = Infinity;
        for (const s of sites) score = Math.min(score, (x - s[0]) ** 2 + (y - s[1]) ** 2);
      }
      if (score > bestScore) {
        bestScore = score;
        best = [x, y];
      }
    }
    if (best) sites.push(best);
  }
  if (!sites.length) {
    // Fallback: polygon centroid, then a grid nudge toward the interior.
    const c = polygonCentroid(rings[0]);
    if (pointInRings(c[0], c[1], rings)) sites.push(c);
    else {
      for (let r = 2; r < 90 && !sites.length; r += 3) {
        for (let a = 0; a < TAU; a += Math.PI / 10) {
          const x = cx + Math.cos(a) * r;
          const y = cy + Math.sin(a) * r;
          if (pointInRings(x, y, rings)) { sites.push([x, y]); break; }
        }
      }
    }
    if (!sites.length) sites.push([cx, cy]);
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
      .slice(0, 54);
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

// ------------------------------------------------------------------ climate

function terrainFor(x, y, seed, coastal) {
  const lat = 90 - (y / WORLD_H) * 180;
  // Longitude helps place the great desert belts where they belong.
  const lon = (x / WORLD_W) * 360 - 180;
  const elev = fbm(x * 0.0055, y * 0.0055, seed + 4, 4);
  const ridge = 1 - Math.abs(fbm(x * 0.0095, y * 0.0095, seed + 9, 3) * 2 - 1);
  const moist = fbm(x * 0.0042 + 41, y * 0.0042 - 17, seed + 17, 3);
  const absLat = Math.abs(lat);
  if (absLat > 66 && elev < 0.62) return 'tundra';
  if (absLat > 58 && moist < 0.42 && elev < 0.5) return 'tundra';
  const desertBelt = absLat > 14 && absLat < 34 && moist < 0.56;
  const drySouth = lat < -18 && lat > -34 && moist < 0.47;
  const sahara = lon > -18 && lon < 58 && lat > 15 && lat < 32;
  const arabia = lon > 34 && lon < 60 && lat > 13 && lat < 30;
  const australia = lon > 113 && lon < 145 && lat < -18 && lat > -33;
  if (desertBelt || drySouth || (sahara || arabia) && moist < 0.7 || (australia && moist < 0.62)) {
    if (ridge > 0.78 && elev > 0.55) return 'mountains';
    return elev > 0.6 ? 'hills' : 'desert';
  }
  if (ridge > 0.77 && elev > 0.51) return 'mountains';
  if (elev > 0.6) return 'hills';
  if (coastal && moist > 0.64 && elev < 0.42) return 'marsh';
  if (moist > 0.56) return 'forest';
  return 'plains';
}

// ------------------------------------------------------------------ names

function makeNameFactory(rnd) {
  const used = new Set();
  const fallback = [];
  return {
    reserve(name) {
      if (name) used.add(name);
    },
    forProvince(x, y, capitalName) {
      if (capitalName) return capitalName;
      let best = null;
      let bestD = Infinity;
      for (const [name, cx, cy] of CITY_NAMES) {
        if (used.has(name)) continue;
        const d = (cx - x) ** 2 + (cy - y) ** 2;
        if (d < bestD) { bestD = d; best = name; }
      }
      if (best && bestD < 165 * 165) {
        used.add(best);
        return best;
      }
      for (let guard = 0; guard < 80; guard++) {
        const name = fallbackName(rnd);
        if (!used.has(name)) { used.add(name); return name; }
      }
      const name = `Province ${used.size + 1}`;
      used.add(name);
      return name;
    }
  };
}

import { PROVINCE_PREFIX, PROVINCE_SUFFIX } from './data.js';
function fallbackName(rnd) {
  const a = PROVINCE_PREFIX[Math.floor(rnd() * PROVINCE_PREFIX.length)];
  const b = PROVINCE_SUFFIX[Math.floor(rnd() * PROVINCE_SUFFIX.length)];
  return a + b;
}

// ------------------------------------------------------------------ generation

export function generateWorld(seed = 20260417) {
  const rnd = mulberry32(seed);
  const nameFactory = makeNameFactory(mulberry32(seed + 88));
  for (const c of COUNTRIES) nameFactory.reserve(c.capital);

  const polygons = [];
  const countries = COUNTRIES.map((data, index) => {
    const country = {
      index,
      name: data.name,
      ne: data.ne,
      iso2: data.iso2,
      capital: data.capital,
      capitalLL: data.capitalLL,
      color: data.color,
      ideology: data.ideology,
      trait: data.trait,
      emblem: data.emblem,
      flag: data.flag,
      aggression: data.aggression,
      expandWeight: data.expandWeight,
      major: data.major,
      lore: data.lore,
      area: data.area,
      targetProvinces: data.prov,
      population: data.population,
      polys: [],
      provinces: []
    };
    data.polys.forEach((rings) => {
      if (!rings.length || rings[0].length < 3) return;
      const box = bboxOfRings(rings);
      const poly = {
        index: polygons.length,
        country: index,
        rings,
        outer: rings[0],
        bbox: box,
        area: Math.abs(polyAreaOf(rings[0])) - rings.slice(1).reduce((s, r) => s + Math.abs(polyAreaOf(r)), 0),
        provinces: []
      };
      polygons.push(poly);
      country.polys.push(poly);
    });
    return country;
  });

  // Allocate province slots across each country's landmass components.
  for (const country of countries) {
    const polys = [...country.polys].sort((a, b) => b.area - a.area).filter((p) => p.area > 4);
    if (!polys.length) continue;
    const target = Math.max(1, country.targetProvinces);
    const alloc = new Array(polys.length).fill(0);
    alloc[0] = 1;
    let spare = target - 1;
    // Give detached islands a province before splitting the mainland further.
    for (let i = 1; i < polys.length && spare > 0; i++) {
      if (polys[i].area > 55) { alloc[i] = 1; spare--; }
    }
    const weights = polys.map((p) => Math.pow(p.area, 0.72));
    const wsum = weights.reduce((s, w) => s + w, 0) || 1;
    const shares = weights.map((w) => (w / wsum) * spare);
    for (let pass = 0; pass < 2 && spare > 0; pass++) {
      polys.forEach((p, i) => {
        const add = Math.min(Math.floor(shares[i]), spare);
        if (add > 0) { alloc[i] += add; spare -= add; shares[i] -= add; }
      });
    }
    let guard = 0;
    while (spare > 0 && guard++ < 200) {
      let best = 0;
      for (let i = 1; i < polys.length; i++) if (shares[i] > shares[best]) best = i;
      alloc[best]++;
      shares[best] -= 1;
      spare--;
    }
    country.alloc = polys.map((p, i) => ({ poly: p, count: alloc[i] })).filter((a) => a.count > 0);
  }

  // Build province slots and Voronoi cells per landmass component.
  const provinces = [];
  for (const country of countries) {
    for (const { poly, count } of country.alloc || []) {
      const sites = sampleSites(poly.rings, poly.bbox, count, rnd);
      const cells = computeVoronoiCells(sites);
      for (let i = 0; i < sites.length; i++) {
        const site = sites[i];
        const cell = cells[i];
        const coastal = distToEdges(site[0], site[1], poly.outer) < 26;
        const terrain = terrainFor(site[0], site[1], seed, coastal);
        const t = TERRAIN[terrain];
        const dev = clamp(Math.log10((country.population || 1e6) / 1e6 + 2) / 3.2, 0, 1);
        const density = clamp((country.targetProvinces || 1) / 14, 0.08, 1);
        const prosperity = rnd();
        const pop = +(0.25 + dev * 0.9 + density * 0.7 + prosperity * 0.8
          + (terrain === 'plains' ? 0.35 : 0) + (terrain === 'desert' ? -0.15 : 0)).toFixed(2);
        const p = {
          id: provinces.length,
          name: '',
          cell,
          poly: poly.index,
          country: country.index,
          cx: site[0],
          cy: site[1],
          area: poly.area / Math.max(1, count),
          terrain,
          baseColor: t.base,
          pop: Math.max(0.1, pop),
          industry: Math.max(1, Math.round(1 + dev * 2.4 + prosperity * 2 + (terrain === 'mountains' ? 0.3 : 0))),
          fort: rnd() < 0.14 ? 1 : 0,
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
        provinces.push(p);
        poly.provinces.push(p.id);
        country.provinces.push(p.id);
      }
    }
  }

  // Province names: nearest unused real city, or a generated fallback.
  for (const p of provinces) {
    p.name = nameFactory.forProvince(p.cx, p.cy, null);
  }

  // ---------------------------------------------------------------- adjacency
  const vertexMap = new Map();
  for (const p of provinces) {
    for (const v of p.cell) {
      const key = `${p.poly}:${Math.round(v[0] * 100)},${Math.round(v[1] * 100)}`;
      if (!vertexMap.has(key)) vertexMap.set(key, []);
      vertexMap.get(key).push(p.id);
    }
  }
  const vKeyCoords = new Map();
  for (const key of vertexMap.keys()) {
    const [x, y] = key.split(':')[1].split(',').map((v) => Number(v) / 100);
    vKeyCoords.set(key, [x, y]);
  }
  const pairPts = new Map();
  for (const [key, ids] of vertexMap.entries()) {
    for (let a = 0; a < ids.length; a++) {
      for (let b = a + 1; b < ids.length; b++) {
        const pa = provinces[ids[a]];
        const pb = provinces[ids[b]];
        if (pa.poly !== pb.poly) continue;
        const pairKey = ids[a] < ids[b] ? `${ids[a]}|${ids[b]}` : `${ids[b]}|${ids[a]}`;
        if (!pairPts.has(pairKey)) pairPts.set(pairKey, { a: Math.min(ids[a], ids[b]), b: Math.max(ids[a], ids[b]), pts: [] });
        pairPts.get(pairKey).pts.push(vKeyCoords.get(key));
      }
    }
  }
  for (const entry of pairPts.values()) {
    if (entry.pts.length < 2) continue;
    let best = [entry.pts[0], entry.pts[1]];
    let bestD = -1;
    for (let i = 0; i < entry.pts.length; i++) {
      for (let j = i + 1; j < entry.pts.length; j++) {
        const d = (entry.pts[i][0] - entry.pts[j][0]) ** 2 + (entry.pts[i][1] - entry.pts[j][1]) ** 2;
        if (d > bestD) { bestD = d; best = [entry.pts[i], entry.pts[j]]; }
      }
    }
    const pa = provinces[entry.a];
    const pb = provinces[entry.b];
    pa.links.push({ id: pb.id, sea: false, a: best[0], b: best[1] });
    pb.links.push({ id: pa.id, sea: false, a: best[0], b: best[1] });
  }

  // ---------------------------------------------------------------- coast/borders
  const edgeKey = (a, b) => {
    const ka = `${a[0].toFixed(2)},${a[1].toFixed(2)}`;
    const kb = `${b[0].toFixed(2)},${b[1].toFixed(2)}`;
    return ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
  };
  const edgeMap = new Map();
  for (const poly of polygons) {
    const ring = poly.outer;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i];
      const b = ring[(i + 1) % ring.length];
      const key = edgeKey(a, b);
      if (!edgeMap.has(key)) edgeMap.set(key, { a, b, countries: new Set(), polys: [] });
      const rec = edgeMap.get(key);
      rec.countries.add(poly.country);
      rec.polys.push(poly.index);
    }
  }
  const coastEdges = [];
  const borderEdges = [];
  for (const rec of edgeMap.values()) {
    if (rec.countries.size < 2) {
      coastEdges.push({ ax: rec.a[0], ay: rec.a[1], bx: rec.b[0], by: rec.b[1] });
    }
  }
  // Border edges need the nearest province on each side for ownership checks.
  for (const rec of edgeMap.values()) {
    if (rec.countries.size < 2) continue;
    const [ca, cb] = [...rec.countries];
    const mx = (rec.a[0] + rec.b[0]) / 2;
    const my = (rec.a[1] + rec.b[1]) / 2;
    const pa = nearestProvinceOfCountry(countries[ca], mx, my, provinces);
    const pb = nearestProvinceOfCountry(countries[cb], mx, my, provinces);
    if (pa == null || pb == null) continue;
    borderEdges.push({ ax: rec.a[0], ay: rec.a[1], bx: rec.b[0], by: rec.b[1], ca, cb, pa, pb });
  }

  // Cross-border land links between the provinces closest to shared borders.
  const linkPairs = new Map();
  for (const e of borderEdges) {
    const key = e.pa < e.pb ? `${e.pa}|${e.pb}` : `${e.pb}|${e.pa}`;
    if (linkPairs.has(key)) continue;
    linkPairs.set(key, e);
    const pa = provinces[e.pa];
    const pb = provinces[e.pb];
    pa.links.push({ id: pb.id, sea: false, a: [e.ax, e.ay], b: [e.bx, e.by] });
    pb.links.push({ id: pa.id, sea: false, a: [e.ax, e.ay], b: [e.bx, e.by] });
  }

  // ---------------------------------------------------------------- sea routes
  const linked = (a, b) => a.links.some((l) => l.id === b.id);
  const candidates = [];
  for (let i = 0; i < provinces.length; i++) {
    const a = provinces[i];
    if (!a.coastal) continue;
    for (let j = i + 1; j < provinces.length; j++) {
      const b = provinces[j];
      if (!b.coastal || a.country === b.country && a.poly === b.poly) continue;
      if (linked(a, b)) continue;
      const d = Math.hypot(a.cx - b.cx, a.cy - b.cy);
      if (d < 150) candidates.push({ a, b, d });
    }
  }
  candidates.sort((p, q) => p.d - q.d);
  const seaCount = new Map();
  for (const { a, b } of candidates) {
    const ca = seaCount.get(a.id) || 0;
    const cb = seaCount.get(b.id) || 0;
    if (ca >= 2 || cb >= 2) continue;
    a.links.push({ id: b.id, sea: true, a: [a.cx, a.cy], b: [b.cx, b.cy], crossing: true });
    b.links.push({ id: a.id, sea: true, a: [a.cx, a.cy], b: [b.cx, b.cy], crossing: true });
    seaCount.set(a.id, ca + 1);
    seaCount.set(b.id, cb + 1);
  }

  return {
    width: WORLD_W,
    height: WORLD_H,
    provinces,
    countries,
    polygons,
    coastEdges,
    borderEdges,
    landmasses: countries,
    seed
  };
}

function polyAreaOf(ring) {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    a += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  }
  return a / 2;
}

function nearestProvinceOfCountry(country, x, y, provinces) {
  let best = null;
  let bestD = Infinity;
  for (const id of country.provinces) {
    const p = provinces[id];
    if (!p) continue;
    const d = (p.cx - x) ** 2 + (p.cy - y) ** 2;
    if (d < bestD) { bestD = d; best = id; }
  }
  return best;
}
