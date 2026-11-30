// DOM controller: top bar, command sidebar, tools, dispatch feed, tooltips,
// start screen and modals. Keeps rendering concerns out of the simulation.
import { flagSVG, TERRAIN, UNIT_TYPES, IDEOLOGY_ICON } from './data.js';

const TOOLS = [
  { id: 'select', label: 'Select', key: 'Q', icon: '<path d="M5 3l14 8-6 1.3L10 19z" fill="currentColor"/>' },
  { id: 'paint', label: 'Paint', key: 'W', icon: '<path d="M4 20c2.2-.7 3.4-2.2 3.6-4.4L16 7.2l3 3-8.4 8.4C8.4 20.6 6 21 4 22z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M15 5.5l2-2 5 5-2 2z" fill="none" stroke="currentColor" stroke-width="1.6"/>' },
  { id: 'recruit', label: 'Recruit', key: 'E', icon: '<path d="M12 3l7 2v6c0 5-3 8-7 10-4-2-7-5-7-10V5z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 8v7M8.5 11.5h7" stroke="currentColor" stroke-width="1.6"/>' },
  { id: 'war', label: 'War', key: 'R', danger: true, icon: '<path d="M4 20l6-6M20 20l-6-6M14 4l6 6M10 4L4 10M7 3v4H3M17 21v-4h4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>' },
  { id: 'annex', label: 'Annex', key: 'T', danger: true, icon: '<path d="M6 21V4M6 4h11l-2.5 4L17 12H6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M3 21h7" stroke="currentColor" stroke-width="1.7"/>' },
  { id: 'civil', label: 'Civil', key: 'Y', danger: true, icon: '<path d="M12 3v18M4 8h4v9H4zM16 8h4v9h-4z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 12l4-4 4 4" fill="none" stroke="currentColor" stroke-width="1.6"/>' },
  { id: 'nuke', label: 'Nuke', key: 'U', danger: true, icon: '<circle cx="12" cy="12" r="2" fill="currentColor"/><path d="M12 3a9 9 0 0 1 7.8 4.5l-5.2 3A3 3 0 0 0 12 9z" fill="currentColor"/><path d="M3.5 17.3a9 9 0 0 1 0-9l5.2 3a3 3 0 0 0 0 3z" fill="currentColor"/><path d="M20.5 17.3a9 9 0 0 1-7.8 4.5v-6a3 3 0 0 0 2.6-1.5z" fill="currentColor"/>' },
  { id: 'missile', label: 'Missile', key: 'I', danger: true, icon: '<path d="M14 3c4 1 7 4 7 7-4 0-7-1-9-3s-3-5-3-9c3 0 4 2 5 5z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 12l-8 8M4 16l-1 5 5-1" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="16" cy="8" r="1.2" fill="currentColor"/>' }
];

const TOOL_HINTS = {
  select: 'SELECT — inspect provinces. Select a counter, then click a province to march.',
  paint: 'PAINT — click and drag to redraw borders with the selected nation.',
  recruit: 'RECRUIT — click a province you own to raise a division.',
  war: 'WAR — click a foreign province to declare war.',
  annex: 'ANNEX — click a nation\'s province to absorb it whole.',
  civil: 'CIVIL WAR — click a power to split it into a rebel state.',
  nuke: 'NUCLEAR STRIKE — click a target province to launch a warhead.',
  missile: 'MISSILE STRIKE — click a target province to fire a ballistic missile.'
};

const TOAST_ICONS = {
  war: '⚔', annex: '▣', civil: '✦', nuke: '☢', missile: '➤', victory: '★', defeat: '✖', start: '◆', nation: '✚'
};
const TOAST_TITLES = {
  war: 'DECLARATION OF WAR', annex: 'ANNEXATION', civil: 'CIVIL WAR', nuke: 'NUCLEAR STRIKE',
  missile: 'MISSILE STRIKE', victory: 'WORLD DOMINION', defeat: 'GOVERNMENT FALLEN',
  start: 'HIGH COMMAND', nation: 'NEW POWER'
};
const FEED_ICONS = {
  war: '⚔', annex: '▣', civil: '✦', nuke: '☢', missile: '➤', capture: '⌖', victory: '★', defeat: '✖',
  start: '◆', nation: '✚', economy: '$', 'nuke-built': '☢'
};

const CUSTOM_COLORS = ['#c94f4f', '#4d7fbd', '#d2a33d', '#5c9c6d', '#9166be', '#3f9a9d', '#cb7440', '#b45f83', '#88964b', '#7084a8', '#d6d0b8', '#7c8b63'];

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function svgIcon(paths, cls = '') {
  return `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;
}

function fmtK(v) {
  if (v >= 1000) return `${(v / 1000).toFixed(1)}M`;
  return `${Math.round(v)}K`;
}

export class UI {
  constructor(game, renderer, audio) {
    this.game = game;
    this.renderer = renderer;
    this.audio = audio;
    this.pendingPlayer = game.nations[0]?.id;
    this.pointerDown = false;
    this.lastEventId = 0;
    this.lastFeedSig = '';
    this.lastRosterSig = '';
    this.lastSidebarSig = null;
    this.endShown = false;
    this.toolHintTimer = null;
    this.customColor = CUSTOM_COLORS[0];
    this.recentToastKeys = new Map();
    this._cache();
    this._buildToolbar();
    this._buildStartCards();
    this._buildSwatches();
    this._bind();
    this.update();
    setInterval(() => this.update(), 380);
  }

  _cache() {
    this.el = {
      start: document.getElementById('start-screen'),
      startNations: document.getElementById('start-nations'),
      startSearch: document.getElementById('start-search'),
      startBtn: document.getElementById('start-btn'),
      playerFlag: document.getElementById('player-flag'),
      playerName: document.getElementById('player-name'),
      playerSub: document.getElementById('player-sub'),
      date: document.getElementById('date-value'),
      resIndustry: document.getElementById('res-industry'),
      resManpower: document.getElementById('res-manpower'),
      resDivisions: document.getElementById('res-divisions'),
      resNukes: document.getElementById('res-nukes'),
      autoWar: document.getElementById('auto-war-toggle'),
      autoExpand: document.getElementById('auto-expand-toggle'),
      speed: document.getElementById('speed-control'),
      sound: document.getElementById('sound-btn'),
      sidebar: document.getElementById('sidebar'),
      sidebarContent: document.getElementById('sidebar-content'),
      sidebarScrim: document.getElementById('sidebar-scrim'),
      hq: document.getElementById('hq-btn'),
      feedItems: document.getElementById('feed-items'),
      minimap: document.getElementById('minimap'),
      tooltip: document.getElementById('tooltip'),
      toasts: document.getElementById('toasts'),
      help: document.getElementById('help-modal'),
      newNation: document.getElementById('new-nation-modal'),
      newNationName: document.getElementById('new-nation-name'),
      swatches: document.getElementById('color-swatches'),
      end: document.getElementById('end-modal'),
      endSeal: document.getElementById('end-seal'),
      endKicker: document.getElementById('end-kicker'),
      endTitle: document.getElementById('end-title'),
      endCopy: document.getElementById('end-copy'),
      endStats: document.getElementById('end-stats'),
      paintBanner: document.getElementById('paint-banner'),
      paintFlag: document.getElementById('paint-flag'),
      paintSub: document.getElementById('paint-sub'),
      toolHint: document.getElementById('tool-hint'),
      map: document.getElementById('map')
    };
  }

  _buildToolbar() {
    const bar = document.getElementById('toolbar');
    let html = '';
    for (const t of TOOLS) {
      html += `<button class="tool-btn${t.danger ? ' danger-tool' : ''}" data-tool="${t.id}" title="${t.label} (${t.key})">
        ${svgIcon(t.icon)}<span class="tool-label">${t.label}</span></button>`;
    }
    html += `<div class="tool-sep"></div>
      <button class="tool-btn small" data-map-action="zoom-in" title="Zoom in">${svgIcon('<path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2" fill="none"/>')}</button>
      <button class="tool-btn small" data-map-action="zoom-out" title="Zoom out">${svgIcon('<path d="M5 12h14" stroke="currentColor" stroke-width="2" fill="none"/>')}</button>
      <button class="tool-btn small" data-map-action="fit" title="Fit map (F)">${svgIcon('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" stroke="currentColor" stroke-width="1.7" fill="none"/>')}</button>`;
    bar.innerHTML = html;
  }

  _buildStartCards() {
    const provinces = this.game.provinces.length;
    const nations = this.game.nations.length;
    const provincesEl = document.getElementById('hero-provinces');
    const nationsEl = document.getElementById('hero-nations');
    if (provincesEl) provincesEl.textContent = provinces;
    if (nationsEl) nationsEl.textContent = nations;
    if (this.el.startSearch) this.el.startSearch.placeholder = `Search ${nations} nations…`;
    this.el.startNations.innerHTML = this.game.nations.map((n) => `
      <button class="start-card${n.id === this.pendingPlayer ? ' selected' : ''}" data-start-nation="${n.id}" data-name="${esc(n.name)}">
        ${flagSVG(n)}
        <div class="start-main">
          <div class="start-name">${esc(n.name)}</div>
          <div class="start-ideo">${IDEOLOGY_ICON[n.ideology] || '◇'} ${esc(n.ideology)}</div>
        </div>
        <div class="start-stats">
          <span><b>${n.provinceCount}</b> PROV</span>
          <span><b>${n.divisions}</b> DIV · <b>${n.nukes}</b> ☢</span>
        </div>
      </button>`).join('');
  }

  _filterStartCards(query) {
    if (!this.el.startNations) return;
    const q = query.trim().toLowerCase();
    for (const card of this.el.startNations.querySelectorAll('.start-card')) {
      const match = !q || (card.dataset.name || '').toLowerCase().includes(q);
      card.classList.toggle('hidden-card', !match);
    }
  }

  _buildSwatches() {
    this.el.swatches.innerHTML = CUSTOM_COLORS.map((c) => `<button class="swatch${c === this.customColor ? ' selected' : ''}" data-color="${c}" style="background:${c}" title="${c}" aria-label="Colour ${c}"></button>`).join('');
  }

  _bind() {
    document.addEventListener('pointerdown', () => { this.pointerDown = true; });
    document.addEventListener('pointerup', () => { this.pointerDown = false; });
    document.addEventListener('pointercancel', () => { this.pointerDown = false; });

    document.addEventListener('click', (e) => {
      const actionEl = e.target.closest('[data-action]');
      if (actionEl) {
        const action = actionEl.dataset.action;
        if (action === 'close-modal') {
          actionEl.closest('.modal')?.classList.add('hidden');
          return;
        }
        this._handleAction(action, actionEl);
        return;
      }
      const toolEl = e.target.closest('[data-tool]');
      if (toolEl) {
        this.setTool(toolEl.dataset.tool);
        return;
      }
      const mapAction = e.target.closest('[data-map-action]');
      if (mapAction) {
        const a = mapAction.dataset.mapAction;
        if (a === 'zoom-in') this.renderer.zoomAt(1.3);
        else if (a === 'zoom-out') this.renderer.zoomAt(1 / 1.3);
        else if (a === 'fit') this.renderer.fit();
        return;
      }
      const startCard = e.target.closest('[data-start-nation]');
      if (startCard) {
        this.pendingPlayer = startCard.dataset.startNation;
        this.el.startNations.querySelectorAll('.start-card').forEach((c) => c.classList.toggle('selected', c.dataset.startNation === this.pendingPlayer));
        this.audio.click();
        return;
      }
      if (e.target.closest('#start-btn')) {
        this.startGame();
        return;
      }
      const nationEl = e.target.closest('[data-select-nation]');
      if (nationEl) {
        const id = nationEl.dataset.selectNation;
        this.game.selectNation(id);
        this.game.setTool('select');
        this.audio.click();
        this.closeSidebar();
        this.update();
        return;
      }
      const colorEl = e.target.closest('[data-color]');
      if (colorEl) {
        this.customColor = colorEl.dataset.color;
        this.el.swatches.querySelectorAll('.swatch').forEach((s) => s.classList.toggle('selected', s.dataset.color === this.customColor));
        return;
      }
      if (e.target.closest('#auto-war-toggle')) {
        this.game.setAutoWar(!this.game.autoWar);
        this.audio.click();
        this.update();
        return;
      }
      if (e.target.closest('#auto-expand-toggle')) {
        this.game.setAutoExpand(!this.game.autoExpand);
        this.audio.click();
        this.update();
        return;
      }
      if (e.target.closest('#sound-btn')) {
        this.audio.toggle();
        this.update();
        return;
      }
      if (e.target.closest('#help-btn')) {
        this.el.help.classList.remove('hidden');
        return;
      }
      if (e.target.closest('#hq-btn')) {
        this.openSidebar();
        return;
      }
      if (e.target.closest('#sidebar-scrim')) {
        this.closeSidebar();
        return;
      }
      const speedEl = e.target.closest('.speed-btn');
      if (speedEl) {
        const speed = Number(speedEl.dataset.speed);
        if (speed === 0) this.game.togglePause();
        else this.game.setSpeed(speed);
        this.audio.click();
        this.update();
        return;
      }
      if (e.target.closest('#minimap-wrap')) {
        const rect = this.el.minimap.getBoundingClientRect();
        const fx = (e.clientX - rect.left) / rect.width;
        const fy = (e.clientY - rect.top) / rect.height;
        this.renderer.camera.x = fx * this.game.width;
        this.renderer.camera.y = fy * this.game.height;
        this.update();
        return;
      }
    });

    this.el.newNationName?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this._createNation();
    });
    this.el.startSearch?.addEventListener('input', (e) => {
      this._filterStartCards(e.target.value);
    });

    document.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      const key = e.key.toLowerCase();
      if (key === 'escape') {
        document.querySelectorAll('.modal').forEach((m) => m.classList.add('hidden'));
        this.closeSidebar();
        this.game.clearSelection();
        this.game.setTool('select');
        this.update();
        return;
      }
      if (key === ' ') { e.preventDefault(); this.game.togglePause(); this.update(); return; }
      if (key === 'h') { this.el.help.classList.toggle('hidden'); return; }
      if (key === 'f') { this.renderer.fit(); return; }
      if (key === '+' || key === '=') { this.renderer.zoomAt(1.3); return; }
      if (key === '-') { this.renderer.zoomAt(1 / 1.3); return; }
      const speedMap = { '1': 1, '2': 2, '3': 4, '4': 8, '5': 16, '6': 32 };
      if (speedMap[key]) { this.game.setSpeed(speedMap[key]); this.update(); return; }
      const toolMap = { q: 'select', w: 'paint', e: 'recruit', r: 'war', t: 'annex', y: 'civil', u: 'nuke', i: 'missile' };
      if (toolMap[key]) { this.setTool(toolMap[key]); return; }
    });
  }

  _handleAction(action, el) {
    const g = this.game;
    const n = g.selectedNation;
    switch (action) {
      case 'start':
        this.startGame();
        break;
      case 'open-help':
        this.el.help.classList.remove('hidden');
        break;
      case 'new-nation':
        this.el.newNationName.value = '';
        this.el.newNation.classList.remove('hidden');
        setTimeout(() => this.el.newNationName.focus(), 50);
        break;
      case 'random-nation-name': {
        const names = ['Novaria', 'Arcadia', 'Kestrel', 'Vantia', 'Solaria', 'Drakemoor', 'Asteria', 'Cinderfall', 'Lorvik', 'Meridia', 'Veyra', 'Northmark'];
        this.el.newNationName.value = names[Math.floor(Math.random() * names.length)];
        this.el.newNationName.focus();
        break;
      }
      case 'create-nation':
        this._createNation();
        break;
      case 'select-tool':
        this.setTool(el.dataset.tool || 'select');
        break;
      case 'recruit': {
        const type = el.dataset.type || 'infantry';
        const pid = g.selectedProvince && g.selectedProvince.owner === g.playerId ? g.selectedProvince.id : null;
        const res = g.recruit(g.playerId, type, pid);
        if (res.ok) {
          this.audio.recruit();
          this.toast({ type: 'nation', text: `${UNIT_TYPES[type].name} division raised.` });
        } else this.toast({ type: 'war', text: res.msg });
        this.update();
        break;
      }
      case 'build-nuke': {
        const res = g.buildNuke();
        if (res.ok) { this.audio.click(); this.toast({ type: 'nuke', text: 'A new warhead joins the stockpile.' }); }
        else this.toast({ type: 'war', text: res.msg });
        this.update();
        break;
      }
      case 'build-missile': {
        const res = g.buildMissile();
        if (res.ok) { this.audio.click(); this.toast({ type: 'missile', text: 'Missile delivered to the launch battery.' }); }
        else this.toast({ type: 'war', text: res.msg });
        this.update();
        break;
      }
      case 'declare-war': {
        if (!n || n.id === g.playerId) break;
        const res = g.declareWar(g.playerId, n.id);
        if (!res.ok) this.toast({ type: 'war', text: res.msg });
        this.update();
        break;
      }
      case 'annex': {
        if (!n || n.id === g.playerId) break;
        const res = g.annex(n.id, g.playerId);
        if (!res.ok) this.toast({ type: 'war', text: res.msg });
        this.update();
        break;
      }
      case 'civil-war': {
        if (!n) break;
        const res = g.civilWar(n.id);
        if (!res.ok) this.toast({ type: 'civil', text: res.msg });
        this.update();
        break;
      }
      case 'command-nation': {
        if (!n) break;
        if (g.switchPlayer(n.id)) {
          this.audio.click();
          this.toast({ type: 'start', text: `You now command ${n.name}.` });
          this.closeSidebar();
        }
        this.update();
        break;
      }
      case 'paint-nation': {
        if (!n) break;
        g.selectNation(n.id);
        g.setPaintNation(n.id);
        this.setTool('paint');
        this.closeSidebar();
        this.update();
        break;
      }
      case 'paint-tool':
        this.setTool('paint');
        break;
      case 'war-tool':
        this.setTool('war');
        break;
      case 'annex-tool':
        this.setTool('annex');
        break;
      case 'civil-tool':
        this.setTool('civil');
        break;
      case 'nuke-tool':
        this.setTool('nuke');
        break;
      case 'missile-tool':
        this.setTool('missile');
        break;
      case 'hold-unit': {
        const u = g.selectedUnit;
        if (u) { u.path = []; this.toast({ type: 'start', text: 'Division ordered to hold position.' }); }
        this.update();
        break;
      }
      case 'deselect-unit':
        g.clearSelection();
        this.update();
        break;
      case 'recruit-here': {
        const p = g.selectedProvince;
        const res = g.recruit(g.playerId, 'infantry', p?.id);
        if (res.ok) this.audio.recruit();
        else this.toast({ type: 'war', text: res.msg });
        this.update();
        break;
      }
      case 'end-observe':
        this.el.end.classList.add('hidden');
        this.endShown = true;
        g.spectating = true;
        this.closeSidebar();
        this.update();
        break;
      case 'reload':
        location.reload();
        break;
      default:
        break;
    }
  }

  startGame() {
    this.audio.init();
    this.audio.click();
    this.game.start(this.pendingPlayer);
    this.el.start.style.display = 'none';
    this.lastEventId = 0;
    this.update();
    this.showToolHint('Command is yours — select a nation or a province to begin.', 4500);
  }

  setTool(tool) {
    this.game.setTool(tool);
    if (tool === 'paint') {
      const n = this.game.nationById[this.game.paintNationId];
      if (n) this.el.paintFlag.innerHTML = flagSVG(n);
      this.el.paintBanner.classList.remove('hidden');
    } else {
      this.el.paintBanner.classList.add('hidden');
    }
    this.el.map.classList.remove('tool-select', 'tool-paint');
    if (tool === 'select') this.el.map.classList.add('tool-select');
    if (tool === 'paint') this.el.map.classList.add('tool-paint');
    const hint = TOOL_HINTS[tool];
    this.showToolHint(hint, 4200);
    this.audio.click();
    this.closeSidebar();
    this.update();
  }

  showToolHint(html, ms = 4000) {
    this.el.toolHint.innerHTML = html;
    this.el.toolHint.classList.add('show');
    clearTimeout(this.toolHintTimer);
    this.toolHintTimer = setTimeout(() => this.el.toolHint.classList.remove('show'), ms);
  }

  openSidebar() {
    this.el.sidebar.classList.add('open');
    this.el.sidebarScrim.classList.add('show');
  }

  closeSidebar() {
    this.el.sidebar.classList.remove('open');
    this.el.sidebarScrim.classList.remove('show');
  }

  _createNation() {
    const name = this.el.newNationName.value.trim();
    if (!name) {
      this.el.newNationName.focus();
      return;
    }
    const n = this.game.addNation(name, this.customColor);
    this.el.newNation.classList.add('hidden');
    this.setTool('paint');
    this.toast({ type: 'nation', text: `${n.name} proclaimed. Drag on the map to paint its territory.` });
    this.openSidebar();
    this.audio.click();
    this.update();
  }

  handleEvent(ev) {
    if (ev.important) this.toast(ev);
    if (ev.type === 'victory' && !this.endShown) {
      this.endShown = true;
      setTimeout(() => this.showEnd('victory'), 650);
    } else if (ev.type === 'defeat' && !this.endShown) {
      this.endShown = true;
      setTimeout(() => this.showEnd('defeat'), 650);
    }
  }

  toast(ev) {
    const type = ev.type || 'start';
    const key = `${type}:${ev.text}`;
    const last = this.recentToastKeys.get(key) || 0;
    if (performance.now() - last < 2200) return;
    this.recentToastKeys.set(key, performance.now());
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.innerHTML = `<div class="toast-icon">${TOAST_ICONS[type] || '◆'}</div>
      <div><div class="toast-title">${TOAST_TITLES[type] || 'FIELD REPORT'}</div><div class="toast-text">${esc(ev.text)}</div></div>`;
    this.el.toasts.appendChild(el);
    while (this.el.toasts.children.length > 3) this.el.toasts.firstElementChild.remove();
    setTimeout(() => {
      el.classList.add('out');
      setTimeout(() => el.remove(), 400);
    }, 4800);
  }

  showEnd(kind) {
    const g = this.game;
    const n = g.nationById[g.playerId];
    const control = Math.round(g.worldControl(g.playerId) * 100);
    this.el.end.classList.remove('hidden');
    if (kind === 'victory') {
      this.el.endSeal.textContent = '★';
      this.el.endKicker.textContent = 'CAMPAIGN COMPLETE';
      this.el.endTitle.textContent = 'WORLD DOMINION';
      this.el.endCopy.textContent = `${n?.name || 'Your nation'} controls ${control}% of the known world. The remaining powers are at your mercy — or your mercy is still being decided.`;
    } else {
      this.el.endSeal.textContent = '✖';
      this.el.endKicker.textContent = 'THE GOVERNMENT HAS FALLEN';
      this.el.endTitle.textContent = 'EXILE';
      this.el.endCopy.textContent = `${n?.name || 'Your nation'} has been wiped from the map. The guns fall silent — for now. You may continue observing the war you lost.`;
    }
    this.el.endStats.innerHTML = `
      <div><b>${control}%</b><span>WORLD CONTROL</span></div>
      <div><b>${n?.divisions ?? 0}</b><span>DIVISIONS LEFT</span></div>
      <div><b>${n?.provinceCount ?? 0}</b><span>PROVINCES</span></div>`;
  }

  // ---------------------------------------------------------------- update

  update() {
    const g = this.game;
    const p = g.activeNation;
    this.el.playerFlag.innerHTML = p ? flagSVG(p) : '';
    this.el.playerName.textContent = p ? p.name : 'OBSERVER';
    this.el.playerSub.textContent = p ? `${p.ideology} · ${p.trait}` : 'THE WAR CONTINUES WITHOUT YOU';
    this.el.date.textContent = g.dateString();
    this.el.resIndustry.textContent = p ? p.industry : '—';
    this.el.resManpower.textContent = p ? fmtK(p.manpower) : '—';
    this.el.resDivisions.textContent = p ? p.divisions : '—';
    this.el.resNukes.textContent = p ? p.nukes : '—';
    this.el.autoWar.classList.toggle('active', g.autoWar);
    this.el.autoExpand.classList.toggle('active', g.autoExpand);
    this.el.sound.classList.toggle('muted', !this.audio.enabled);
    this.el.sound.title = this.audio.enabled ? 'Mute sound' : 'Enable sound';
    this.el.speed.querySelectorAll('.speed-btn').forEach((b) => {
      const s = Number(b.dataset.speed);
      b.classList.toggle('active', s === 0 ? g.paused : (!g.paused && g.speed === s));
    });
    this.el.speed.querySelector('.pause-btn').title = g.paused ? 'Resume (Space)' : 'Pause (Space)';
    const paintNation = g.nationById[g.paintNationId];
    if (g.tool === 'paint' && paintNation) {
      this.el.paintFlag.innerHTML = flagSVG(paintNation);
      this.el.paintSub.textContent = `Brush: ${paintNation.name} — drag to paint`;
      this.el.paintBanner.classList.remove('hidden');
    } else this.el.paintBanner.classList.add('hidden');

    if (!this.pointerDown) {
      const html = this._sidebarHTML();
      if (html !== this.lastSidebarSig) {
        const scrollTop = this.el.sidebarContent.scrollTop;
        this.el.sidebarContent.innerHTML = html;
        this.el.sidebarContent.scrollTop = scrollTop;
        this.lastSidebarSig = html;
      }
    }
    this._renderFeed();
    try { this.renderer.renderMinimap(this.el.minimap); } catch {}
  }

  _sidebarHTML() {
    const g = this.game;
    const n = g.selectedNation;
    const player = g.activeNation;
    if (!n) return '';
    return [
      this._nationPanel(n, player),
      g.selectedUnit ? this._unitPanel(g.selectedUnit) : '',
      this._rosterPanel(),
      g.selectedProvince ? this._provincePanel(g.selectedProvince, player) : this._noProvincePanel(),
      player ? '' : `<div class="panel empty-panel"><b>Observer mode.</b> The world keeps turning. Pick a surviving nation from the roster and take command.</div>`
    ].join('');
  }

  _nationPanel(n, player) {
    const g = this.game;
    const isPlayer = n.id === g.playerId;
    const wars = g.warsOf(n.id);
    const fallen = n.fallen;
    const total = g.provinces.length;
    const control = ((n.provinceCount / total) * 100).toFixed(1);
    const warChips = wars.slice(0, 4).map((w) => `<button class="war-chip" data-select-nation="${w.id}" title="View ${esc(w.name)}">⚔ ${esc(w.name)}</button>`).join('');
    const stabilityClass = n.stability > 60 ? '' : n.stability > 30 ? 'amber' : 'red';
    const supportClass = n.warSupport > 65 ? '' : 'amber';
    const canRecruit = isPlayer && !fallen;
    const rich = isPlayer && !fallen;
    const actionRows = isPlayer ? `
      <div class="action-grid three">
        <button class="btn small" data-action="recruit" data-type="infantry" ${canRecruit && n.treasury >= 40 && n.manpower >= 6 ? '' : 'disabled'}>INF <span class="cost">40</span></button>
        <button class="btn small" data-action="recruit" data-type="armor" ${canRecruit && n.treasury >= 80 && n.manpower >= 9 ? '' : 'disabled'}>ARM <span class="cost">80</span></button>
        <button class="btn small" data-action="recruit" data-type="mech" ${canRecruit && n.treasury >= 60 && n.manpower >= 8 ? '' : 'disabled'}>MECH <span class="cost">60</span></button>
      </div>
      <div class="action-grid">
        <button class="btn small" data-action="build-nuke" ${rich && n.treasury >= 300 ? '' : 'disabled'}>☢ BUILD NUKE <span class="cost">300</span></button>
        <button class="btn small" data-action="build-missile" ${rich && n.treasury >= 90 ? '' : 'disabled'}>➤ MISSILE <span class="cost">90</span></button>
      </div>
      <div class="action-grid">
        <button class="btn small" data-action="war-tool">⚔ DECLARE WAR</button>
        <button class="btn small" data-action="annex-tool">▣ ANNEX</button>
        <button class="btn small" data-action="civil-tool">✦ CIVIL WAR</button>
        <button class="btn small" data-action="paint-tool">▤ PAINT BORDERS</button>
      </div>` : `
      <div class="action-grid">
        <button class="btn small danger" data-action="declare-war" ${fallen || !g.playerId || g.atWar(g.playerId, n.id) ? 'disabled' : ''}>⚔ DECLARE WAR</button>
        <button class="btn small danger" data-action="annex" ${fallen || !g.playerId ? 'disabled' : ''}>▣ ANNEX</button>
        <button class="btn small" data-action="civil-war" ${fallen || n.provinceCount < 4 ? 'disabled' : ''}>✦ CIVIL WAR</button>
        <button class="btn small" data-action="command-nation" ${fallen ? 'disabled' : ''}>◆ TAKE COMMAND</button>
        <button class="btn small" data-action="nuke-tool" ${fallen || !g.playerId ? 'disabled' : ''}>☢ NUKE TARGET</button>
        <button class="btn small" data-action="missile-tool" ${fallen || !g.playerId ? 'disabled' : ''}>➤ MISSILE</button>
        <button class="btn small full" data-action="paint-nation" ${fallen ? '' : ''}>▤ PAINT WITH ${esc(n.name).toUpperCase()}</button>
      </div>`;
    const badges = [
      isPlayer ? '<span class="badge">YOUR NATION</span>' : '',
      fallen ? '<span class="badge red">FALLEN</span>' : '',
      !isPlayer && g.playerId && g.atWar(g.playerId, n.id) ? '<span class="badge red">AT WAR WITH YOU</span>' : '',
      n.isCustom && !fallen ? '<span class="badge grey">NEW POWER</span>' : ''
    ].join('');
    return `<section class="panel nation-panel">
      <div class="eyebrow">${isPlayer ? 'YOUR COMMAND' : 'SELECTED POWER'}</div>
      <div class="nation-title">
        ${flagSVG(n)}
        <div class="nation-title-wrap">
          <div class="nation-title-line"><h2>${esc(n.name)}</h2>${badges}</div>
          <div class="nation-ideo">${IDEOLOGY_ICON[n.ideology] || '◇'} <b>${esc(n.ideology)}</b> · ${esc(n.trait)}</div>
        </div>
      </div>
      ${n.lore ? `<div class="nation-lore">${esc(n.lore)}</div>` : ''}
      <div class="stat-grid">
        <div class="stat-cell"><span class="stat-label">Provinces</span><span class="stat-value">${n.provinceCount}</span></div>
        <div class="stat-cell"><span class="stat-label">Divisions</span><span class="stat-value">${n.divisions}</span></div>
        <div class="stat-cell"><span class="stat-label">Industry</span><span class="stat-value">${n.industry}</span></div>
        <div class="stat-cell"><span class="stat-label">Manpower</span><span class="stat-value small">${fmtK(n.manpower)}</span></div>
        <div class="stat-cell"><span class="stat-label">Credits</span><span class="stat-value small gold">${Math.round(n.treasury)}</span></div>
        <div class="stat-cell"><span class="stat-label">Warheads</span><span class="stat-value small ${n.nukes ? 'gold' : ''}">${n.nukes} ☢</span></div>
      </div>
      <div class="meter-row"><span class="meter-label">Stability</span><div class="meter ${stabilityClass}"><i style="width:${Math.max(0, Math.min(100, n.stability))}%"></i></div><span class="meter-value">${Math.round(n.stability)}%</span></div>
      <div class="meter-row"><span class="meter-label">War support</span><div class="meter ${supportClass}"><i style="width:${Math.max(0, Math.min(100, n.warSupport))}%"></i></div><span class="meter-value">${Math.round(n.warSupport)}%</span></div>
      <div class="wars-line">
        ${wars.length ? `<span class="eyebrow">WARS</span>${warChips}${wars.length > 4 ? `<span class="peace-label">+${wars.length - 4}</span>` : ''}` : '<span class="peace-label"><b>At peace.</b> No active wars.</span>'}
      </div>
      ${actionRows}
      <div class="world-meter">
        <div class="world-meter-head"><span>WORLD CONTROL</span><b>${control}%</b></div>
        <div class="meter"><i style="width:${Math.min(100, Number(control))}%"></i></div>
      </div>
    </section>`;
  }

  _unitPanel(u) {
    const g = this.game;
    const def = UNIT_TYPES[u.type];
    const n = g.nationById[u.nation];
    const loc = g.provinces[u.provinceId];
    const path = u.path.length;
    return `<section class="panel unit-panel">
      <div class="eyebrow">SELECTED DIVISION</div>
      <div class="unit-top">
        <div class="unit-glyph">${def.short}</div>
        <div>
          <div class="unit-name">${def.name} Division</div>
          <div class="unit-sub"><span class="inline-flag">${flagSVG(n)}</span>${esc(n?.name || 'Unknown')} · ${esc(loc?.name || '—')}</div>
        </div>
      </div>
      <div class="unit-bars">
        <div class="unit-bar-row"><span>STRENGTH</span><div class="meter"><i style="width:${u.strength}%"></i></div><b>${Math.round(u.strength)}%</b></div>
        <div class="unit-bar-row"><span>ORDERS</span><div class="meter amber"><i style="width:${path ? 100 : 12}%"></i></div><b>${path ? `${path} hex` : 'HOLD'}</b></div>
      </div>
      <div class="province-actions">
        <button class="btn small" data-action="hold-unit">■ HOLD POSITION</button>
        <button class="btn small ghost" data-action="deselect-unit">DESELECT</button>
      </div>
      <div class="province-hint">${path ? 'Marching. Click another province to redirect.' : 'Click a province on the map to issue a march order.'}</div>
    </section>`;
  }

  _rosterPanel() {
    const g = this.game;
    const total = g.provinces.length;
    const sorted = [...g.nations].sort((a, b) => {
      if (a.id === g.playerId) return -1;
      if (b.id === g.playerId) return 1;
      if (a.fallen !== b.fallen) return a.fallen ? 1 : -1;
      return b.provinceCount - a.provinceCount;
    });
    const rows = sorted.map((n) => {
      const atWarWithPlayer = g.playerId && g.atWar(g.playerId, n.id);
      const wars = g.warsOf(n.id).length;
      const share = (n.provinceCount / total) * 100;
      return `<button class="roster-row${n.id === g.selectedNationId ? ' selected' : ''}${n.fallen ? ' fallen' : ''}" data-select-nation="${n.id}">
        ${flagSVG(n, 'roster-flag')}
        <div class="roster-main">
          <div class="roster-name"><span class="player-star">${n.id === g.playerId ? '★' : ''}</span>${esc(n.name)}</div>
          <div class="roster-sub">${n.fallen ? 'FALLEN' : `${n.provinceCount} PROV · ${n.divisions} DIV`} ${atWarWithPlayer ? '<span class="roster-war">WAR</span>' : wars ? `<span class="roster-war">${wars}W</span>` : ''}</div>
        </div>
        <div><div class="roster-bar"><i style="width:${Math.min(100, share * 2.2)}%;background:${n.color}"></i></div><div class="roster-pct">${share.toFixed(1)}%</div></div>
      </button>`;
    }).join('');
    return `<section class="panel roster-panel">
      <div class="roster-head"><span class="eyebrow">WORLD POWERS</span><button class="btn tiny" data-action="new-nation">+ NEW NATION</button></div>
      <div class="roster-list">${rows}</div>
    </section>`;
  }

  _provincePanel(p, player) {
    const g = this.game;
    const owner = g.nationById[p.owner];
    const units = g.units.filter((u) => u.provinceId === p.id);
    const atWar = player && g.playerId && g.atWar(g.playerId, p.owner);
    const isMine = player && p.owner === g.playerId;
    const status = p.fallout ? 'FALLOUT' : p.occupation > 0 ? `OCCUPIED ${Math.round(p.occupation)}%` : atWar ? 'FRONT LINE' : 'STABLE';
    const actions = [];
    if (isMine) actions.push('<button class="btn small" data-action="recruit-here">+ RECRUIT HERE</button>');
    if (player && !isMine && !owner?.fallen) {
      actions.push(`<button class="btn small danger" data-action="nuke-tool" ${g.atWar(g.playerId, p.owner) || true ? '' : ''}>☢ NUKE</button>`);
      actions.push('<button class="btn small danger" data-action="missile-tool">➤ MISSILE</button>');
      actions.push('<button class="btn small" data-action="declare-war" data-target="' + p.owner + '">⚔ WAR</button>');
    }
    return `<section class="panel province-panel">
      <div class="eyebrow">PROVINCE DOSSIER</div>
      <div class="province-head"><h3>${esc(p.name)}</h3><span class="badge ${atWar ? 'red' : 'grey'}">${status}</span></div>
      <div class="owner-line">${owner ? flagSVG(owner) : ''}<span class="owner-dot" style="background:${owner?.color || '#666'}"></span>${owner ? esc(owner.name) : 'Unclaimed'}${p.capitalOf === owner?.id ? ' · CAPITAL' : ''}</div>
      <div class="kv-grid">
        <div class="kv-cell"><span>Terrain</span><b>${TERRAIN[p.terrain].label}</b></div>
        <div class="kv-cell"><span>Defence</span><b>×${TERRAIN[p.terrain].defense.toFixed(2)}</b></div>
        <div class="kv-cell"><span>Fort</span><b>${p.fort ? `LV ${p.fort}` : '—'}</b></div>
        <div class="kv-cell"><span>Population</span><b>${p.pop.toFixed(1)}M</b></div>
        <div class="kv-cell"><span>Industry</span><b>${p.industry}</b></div>
        <div class="kv-cell"><span>Divisions</span><b>${units.length}</b></div>
      </div>
      ${p.fallout ? '<div class="province-hint" style="color:#e8b361">☢ Fallout blankets this province. Industry ruined, population scattered.</div>' : ''}
      ${p.occupation > 0 && p.occupier ? `<div class="province-hint" style="color:#e4a06b">Occupation by ${esc(g.nationById[p.occupier]?.name || 'unknown')} — ${Math.round(p.occupation)}%.</div>` : ''}
      <div class="province-actions">${actions.join('')}</div>
      ${units.length ? `<div class="province-hint">${units.length} division${units.length > 1 ? 's' : ''} present: ${[...new Set(units.map((u) => esc(g.nationById[u.nation]?.name || '')))].slice(0, 3).join(', ')}</div>` : ''}
    </section>`;
  }

  _noProvincePanel() {
    return `<section class="panel empty-panel"><b>No province selected.</b> Click the map to inspect terrain, industry and armies. Select a tool from the left rail to redraw the world.</section>`;
  }

  _renderFeed() {
    const events = this.game.events.slice(-6).reverse();
    const sig = events.map((e) => e.id).join(',');
    if (sig === this.lastFeedSig) return;
    this.lastFeedSig = sig;
    this.el.feedItems.innerHTML = events.map((e) => `
      <div class="feed-item">
        <span class="fi-icon fi-${e.type}">${FEED_ICONS[e.type] || '·'}</span>
        <span class="fi-text">${esc(e.text)}</span>
        <span class="fi-date">${e.date}</span>
      </div>`).join('') || '<div class="feed-item"><span class="fi-icon">·</span><span class="fi-text">The world waits.</span><span class="fi-date"></span></div>';
    if (events.length && events[0].id > this.lastEventId) this.lastEventId = events[0].id;
  }

  showTooltip(pid, x, y) {
    const g = this.game;
    const sum = g.hoverSummary(pid);
    if (!sum) { this.hideTooltip(); return; }
    const p = sum.province;
    const n = sum.nation;
    const unitCount = sum.units.length;
    const tool = g.tool;
    let hint = '';
    if (tool === 'war' && n) hint = `Click to declare war on ${n.name}`;
    else if (tool === 'annex' && n) hint = `Click to annex ${n.name}`;
    else if (tool === 'civil' && n) hint = `Click to split ${n.name} in civil war`;
    else if (tool === 'nuke') hint = `Click to launch a warhead at ${p.name}`;
    else if (tool === 'missile') hint = `Click to strike ${p.name} with a missile`;
    else if (tool === 'paint') hint = `Click to paint ${p.name} with ${g.nationById[g.paintNationId]?.name || 'brush'}`;
    else if (tool === 'recruit') hint = `Click to recruit in ${p.name}`;
    else if (g.selectedUnitId) hint = `Click to march to ${p.name}`;
    this.el.tooltip.innerHTML = `
      <div class="tt-name">${esc(p.name)}${sum.atWar ? '<span class="tt-war">BATTLE</span>' : ''}</div>
      <div class="tt-owner">${n ? flagSVG(n) : ''}${esc(n?.name || 'Unclaimed')}${p.capitalOf === n?.id ? ' · Capital' : ''}</div>
      <div class="tt-rows">
        <div class="tt-row"><span>Terrain</span><b>${sum.terrain.label}</b></div>
        <div class="tt-row"><span>Divisions</span><b>${unitCount}</b></div>
        <div class="tt-row"><span>Industry</span><b>${p.industry}</b></div>
        <div class="tt-row"><span>Defence</span><b>×${sum.terrain.defense.toFixed(2)}</b></div>
        <div class="tt-row"><span>Population</span><b>${p.pop.toFixed(1)}M</b></div>
        <div class="tt-row"><span>Status</span><b>${p.fallout ? 'Fallout' : p.occupation > 0 ? 'Occupied' : 'Stable'}</b></div>
      </div>
      ${hint ? `<div class="tt-hint">${esc(hint)}</div>` : ''}`;
    this.el.tooltip.classList.remove('hidden');
    const rect = this.el.tooltip.getBoundingClientRect();
    let left = x + 16;
    let top = y + 16;
    if (left + rect.width > window.innerWidth - 10) left = x - rect.width - 14;
    if (top + rect.height > window.innerHeight - 10) top = y - rect.height - 14;
    this.el.tooltip.style.left = `${Math.max(8, left)}px`;
    this.el.tooltip.style.top = `${Math.max(8, top)}px`;
  }

  hideTooltip() {
    this.el.tooltip.classList.add('hidden');
  }
}
