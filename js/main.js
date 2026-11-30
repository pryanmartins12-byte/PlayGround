// Bootstrap, main loop and map input.
import { generateWorld } from './mapgen.js';
import { Game } from './game.js';
import { Renderer } from './render.js';
import { UI } from './ui.js';
import { AudioEngine } from './audio.js';

const params = new URLSearchParams(location.search);
const rawSeed = params.get('seed');
const seed = rawSeed ? (Number.isFinite(Number(rawSeed)) ? Number(rawSeed) : 20260417) : 20260417;

const canvas = document.getElementById('map');
const world = generateWorld(seed);
const game = new Game(world);
const renderer = new Renderer(canvas, game);
const audio = new AudioEngine();
const ui = new UI(game, renderer, audio);

game.onEvent = (ev) => {
  renderer.handleEvent(ev);
  ui.handleEvent(ev);
  audio.handleEvent(ev);
};

window.__iron = { game, renderer, ui, world };

// ------------------------------------------------------------------ input
const pointers = new Map();
let panning = false;
let painting = false;
let moved = false;
let suppressClick = false;
let lastPos = null;
let downPos = null;
let lastPaintId = null;
let pinch = null;

function localPos(e) {
  const rect = canvas.getBoundingClientRect();
  return { x: e.clientX - rect.left, y: e.clientY - rect.top, cx: e.clientX, cy: e.clientY };
}

function paintAt(pos) {
  const p = renderer.provinceAt(pos.x, pos.y);
  if (!p) return;
  if (p.id === lastPaintId) return;
  lastPaintId = p.id;
  const changed = game.paintProvince(p.id, game.paintNationId);
  if (changed) {
    game.selectProvince(p.id);
    renderer.hoverProvince = p;
  }
}

function updateHover(pos) {
  const p = renderer.provinceAt(pos.x, pos.y);
  renderer.hoverProvince = p;
  renderer.hoverUnit = p ? renderer.unitAt(pos.x, pos.y) : null;
  if (p && !panning && !painting) ui.showTooltip(p.id, pos.cx, pos.cy);
  else ui.hideTooltip();
}

function cycleUnit(entry) {
  const stack = game.units.filter((u) => u.provinceId === entry.provinceId && u.nation === entry.nation);
  if (!stack.length) return;
  const idx = stack.findIndex((u) => u.id === game.selectedUnitId);
  const next = stack[(idx + 1) % stack.length];
  game.selectUnit(next.id);
}

function handleMapClick(pos) {
  const prov = renderer.provinceAt(pos.x, pos.y);
  const tool = game.tool;
  if (tool === 'select') {
    const hit = renderer.unitAt(pos.x, pos.y);
    if (hit) {
      if (game.playerId && hit.nation !== game.playerId) {
        game.selectProvince(hit.provinceId);
        ui.update();
        return;
      }
      cycleUnit(hit);
      ui.update();
      return;
    }
    if (game.selectedUnitId) {
      if (!prov) { game.clearSelection(); ui.update(); return; }
      const res = game.orderSelectedUnit(prov.id);
      if (!res.ok) ui.toast({ type: 'war', text: res.msg });
      else ui.showToolHint(`MARCH ORDER — ${game.provinces[prov.id].name}.`, 1800);
      ui.update();
      return;
    }
    if (prov) game.selectProvince(prov.id);
    else game.clearSelection();
    ui.update();
    return;
  }
  if (!prov) return;
  game.selectProvince(prov.id);
  switch (tool) {
    case 'paint':
      paintAt(pos);
      break;
    case 'recruit': {
      if (!game.playerId) { ui.toast({ type: 'war', text: 'Observer mode: take command of a nation first.' }); break; }
      const res = game.recruit(game.playerId, 'infantry', prov.id);
      if (res.ok) audio.recruit();
      else ui.toast({ type: 'war', text: res.msg });
      break;
    }
    case 'war': {
      if (!game.playerId) { ui.toast({ type: 'war', text: 'Observer mode: take command of a nation first.' }); break; }
      if (prov.owner === game.playerId) { ui.toast({ type: 'war', text: 'That is your own soil.' }); break; }
      const res = game.declareWar(game.playerId, prov.owner);
      if (!res.ok) ui.toast({ type: 'war', text: res.msg });
      break;
    }
    case 'annex': {
      if (!game.playerId) { ui.toast({ type: 'war', text: 'Observer mode: take command of a nation first.' }); break; }
      if (prov.owner === game.playerId) { ui.toast({ type: 'war', text: 'You cannot annex yourself.' }); break; }
      const res = game.annex(prov.owner, game.playerId);
      if (!res.ok) ui.toast({ type: 'war', text: res.msg });
      break;
    }
    case 'civil': {
      const res = game.civilWar(prov.owner);
      if (!res.ok) ui.toast({ type: 'civil', text: res.msg });
      break;
    }
    case 'nuke': {
      if (!game.playerId) { ui.toast({ type: 'war', text: 'Observer mode: take command of a nation first.' }); break; }
      const res = game.launchNuke(game.playerId, prov.id);
      if (!res.ok) ui.toast({ type: 'war', text: res.msg });
      break;
    }
    case 'missile': {
      if (!game.playerId) { ui.toast({ type: 'war', text: 'Observer mode: take command of a nation first.' }); break; }
      const res = game.launchMissile(game.playerId, prov.id);
      if (!res.ok) ui.toast({ type: 'war', text: res.msg });
      break;
    }
    default:
      break;
  }
  ui.update();
}

canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' && e.button === 2) e.preventDefault();
  canvas.setPointerCapture?.(e.pointerId);
  const pos = localPos(e);
  pointers.set(e.pointerId, { x: pos.x, y: pos.y, startX: pos.x, startY: pos.y, button: e.button, type: e.pointerType });
  audio.init();
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinch = {
      dist: Math.hypot(a.x - b.x, a.y - b.y),
      midX: (a.x + b.x) / 2,
      midY: (a.y + b.y) / 2
    };
    painting = false;
    panning = false;
    suppressClick = true;
    ui.hideTooltip();
    return;
  }
  if (e.button === 1 || e.button === 2) {
    panning = true;
    lastPos = pos;
    suppressClick = true;
    canvas.classList.add('panning');
    return;
  }
  if (game.tool === 'paint') {
    painting = true;
    lastPaintId = null;
    paintAt(pos);
    return;
  }
  downPos = pos;
  lastPos = pos;
  moved = false;
  suppressClick = false;
});

canvas.addEventListener('pointermove', (e) => {
  const pos = localPos(e);
  const st = pointers.get(e.pointerId);
  if (st) {
    st.x = pos.x;
    st.y = pos.y;
  }
  if (pointers.size === 2 && pinch) {
    const [a, b] = [...pointers.values()];
    const dist = Math.hypot(a.x - b.x, a.y - b.y);
    const midX = (a.x + b.x) / 2;
    const midY = (a.y + b.y) / 2;
    if (dist > 0) this;
    const ratio = dist / Math.max(1, pinch.dist);
    if (Math.abs(ratio - 1) > 0.006) renderer.zoomAt(ratio, midX, midY);
    renderer.pan(midX - pinch.midX, midY - pinch.midY);
    pinch = { dist, midX, midY };
    return;
  }
  if (painting && st) {
    paintAt(pos);
    return;
  }
  if (panning && lastPos) {
    renderer.pan(pos.x - lastPos.x, pos.y - lastPos.y);
    lastPos = pos;
    if (st) moved = true;
    ui.hideTooltip();
    return;
  }
  if (st && st.button === 0 && !panning) {
    const dx = pos.x - st.startX;
    const dy = pos.y - st.startY;
    if (Math.hypot(dx, dy) > 6) {
      moved = true;
      panning = true;
      canvas.classList.add('panning');
      lastPos = pos;
      ui.hideTooltip();
      return;
    }
  }
  if (e.pointerType !== 'touch') updateHover(pos);
});

function endPointer(e) {
  const wasPainting = painting;
  const st = pointers.get(e.pointerId);
  pointers.delete(e.pointerId);
  if (pointers.size < 2) pinch = null;
  if (wasPainting && pointers.size === 0) {
    painting = false;
    lastPaintId = null;
    ui.update();
    return;
  }
  if (panning) {
    panning = false;
    canvas.classList.remove('panning');
    suppressClick = true;
  }
  if (st && !moved && !suppressClick && st.button === 0 && pointers.size === 0) {
    const pos = localPos(e);
    if (st.button === 2) {
      game.clearSelection();
      ui.update();
    } else {
      handleMapClick(pos);
    }
  } else if (st && st.button === 2 && !moved && !suppressClick) {
    game.clearSelection();
    ui.update();
  }
  if (pointers.size === 0) {
    downPos = null;
    lastPos = null;
    moved = false;
    suppressClick = false;
    canvas.classList.remove('panning');
  }
}

canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('pointerleave', () => {
  if (!panning && !painting) {
    renderer.hoverProvince = null;
    renderer.hoverUnit = null;
    ui.hideTooltip();
  }
});

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const pos = localPos(e);
  renderer.zoomAt(Math.exp(-e.deltaY * 0.0014), pos.x, pos.y);
  ui.hideTooltip();
}, { passive: false });

canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('dblclick', (e) => {
  const pos = localPos(e);
  renderer.zoomAt(1.6, pos.x, pos.y);
});

// ------------------------------------------------------------------ loop
let last = performance.now();
let acc = 0;
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (game.running && game.started && !game.paused) {
    acc += dt * 3 * game.speed;
    let steps = 0;
    while (acc >= 1 && steps < 48) {
      game.tick();
      acc -= 1;
      steps++;
    }
    if (acc > 12) acc = 0;
  } else {
    acc = 0;
  }
  renderer.frame(now);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

document.addEventListener('visibilitychange', () => {
  last = performance.now();
  acc = 0;
});
