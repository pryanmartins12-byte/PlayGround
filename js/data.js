// Static game content: nations, terrain, economy and unit definitions.

export const NATIONS = [
  {
    name: 'Valdoria', adjective: 'Valdorian', ideology: 'Constitutional Monarchy', trait: 'Industrial Heartland',
    color: '#c94f4f', emblem: 'cross', capital: 'Aurel', aggression: 0.55, expandWeight: 0.94,
    lore: 'Old money, older grudges. The Valdorian crown still commands the richest factories on the continent.'
  },
  {
    name: 'Karsland', adjective: 'Karslandic', ideology: 'Military Junta', trait: 'War Machine',
    color: '#4d7fbd', emblem: 'star', capital: 'Karsgrad', aggression: 0.92, expandWeight: 1.02,
    lore: 'A nation built around its general staff, Karsland measures diplomacy in artillery calibres.'
  },
  {
    name: 'Aurelia', adjective: 'Aurelian', ideology: 'Federal Republic', trait: 'Merchant Fleet',
    color: '#d2a33d', emblem: 'sun', capital: 'Solmara', aggression: 0.5, expandWeight: 1.04,
    lore: 'A restless republic of traders and inventors, rich in ports and short on patience.'
  },
  {
    name: 'Mirevale', adjective: 'Mirevalian', ideology: 'Agrarian League', trait: 'Breadbasket',
    color: '#5c9c6d', emblem: 'leaf', capital: 'Mirewatch', aggression: 0.35, expandWeight: 1.1,
    lore: 'Quiet farmsteads and vast grain fields feed half the world. Its farmers would rather be left alone.'
  },
  {
    name: 'Serevia', adjective: 'Serevian', ideology: 'Syndicalist Union', trait: 'Heavy Industry',
    color: '#9166be', emblem: 'gear', capital: 'Serev', aggression: 0.7, expandWeight: 0.98,
    lore: 'Smokestacks, union halls and a doctrine of liberation by the working class.'
  },
  {
    name: 'Tarsis', adjective: 'Tarsian', ideology: 'Autocracy', trait: 'Fortress State',
    color: '#3f9a9d', emblem: 'diamond', capital: 'Tars', aggression: 0.68, expandWeight: 1.03,
    lore: 'Mountain fortresses guard a regime that trusts walls more than words.'
  },
  {
    name: 'Belmora', adjective: 'Belmoran', ideology: 'Clerical State', trait: 'Holy Legions',
    color: '#cb7440', emblem: 'circle', capital: 'Belport', aggression: 0.58, expandWeight: 1.02,
    lore: 'A devout state where the army marches behind relics and choirs.'
  },
  {
    name: 'Ostmark', adjective: 'Ostmarker', ideology: 'Stratocracy', trait: 'General Staff',
    color: '#b45f83', emblem: 'chevron', capital: 'Ostmark', aggression: 0.8, expandWeight: 1.0,
    lore: 'Every citizen a soldier, every border a trench, every treaty a temporary ceasefire.'
  },
  {
    name: 'Cindral', adjective: 'Cindralese', ideology: 'Free Republic', trait: 'Volunteer Army',
    color: '#88964b', emblem: 'bars', capital: 'Cindra', aggression: 0.42, expandWeight: 1.08,
    lore: 'A young republic forged from colonies, held together by stubborn volunteers.'
  },
  {
    name: 'Vesperia', adjective: 'Vesperian', ideology: 'Merchant Republic', trait: 'Trade Wealth',
    color: '#7084a8', emblem: 'anchor', capital: 'Vesper', aggression: 0.46, expandWeight: 1.06,
    lore: 'Its fleets carry gold, grain and spies in roughly equal measure.'
  }
];

export const TERRAIN = {
  plains:    { label: 'Plains',    defense: 1.0,  move: 1.0,  base: '#54604a', detail: 'grass' },
  forest:    { label: 'Forest',    defense: 1.15, move: 0.88, base: '#3d4e3d', detail: 'trees' },
  hills:     { label: 'Hills',     defense: 1.28, move: 0.8,  base: '#5b5948', detail: 'hills' },
  mountains: { label: 'Mountains', defense: 1.55, move: 0.62, base: '#55524d', detail: 'peaks' },
  marsh:     { label: 'Marsh',     defense: 1.18, move: 0.7,  base: '#3f4f45', detail: 'marsh' },
  desert:    { label: 'Desert',    defense: 0.96, move: 0.82, base: '#6b5c40', detail: 'sand' },
  tundra:    { label: 'Tundra',    defense: 1.1,  move: 0.78, base: '#596263', detail: 'snow' },
  urban:     { label: 'Urban',     defense: 1.38, move: 0.9,  base: '#5b5750', detail: 'city' }
};

export const UNIT_TYPES = {
  infantry: { name: 'Infantry', short: 'INF', atk: 6, def: 9, speed: 0.225, cost: 40, manpower: 6, icon: 'inf' },
  armor:    { name: 'Armor',    short: 'ARM', atk: 13, def: 6, speed: 0.185, cost: 80, manpower: 9, icon: 'arm' },
  mech:     { name: 'Mechanized', short: 'MECH', atk: 9, def: 8, speed: 0.2, cost: 60, manpower: 8, icon: 'mech' }
};

export const PROVINCE_PREFIX = [
  'Alder', 'Bran', 'Cor', 'Dun', 'Eber', 'Fenn', 'Gal', 'Har', 'Isk', 'Jor', 'Kel', 'Lorn', 'Mar',
  'Nor', 'Oster', 'Pel', 'Quen', 'Rav', 'Sel', 'Tor', 'Ul', 'Val', 'Wend', 'Yar', 'Zel', 'Bram',
  'Cald', 'Dros', 'Esk', 'Fjord', 'Grim', 'Helm', 'Iron', 'Kald', 'Lark', 'Mist', 'North', 'Oak',
  'Pike', 'Roth', 'Storm', 'Thorn', 'Vale', 'West', 'Wild', 'Wolf', 'Ash', 'Black', 'Cold', 'Grey',
  'High', 'Red', 'Salt', 'Stone', 'White', 'Amber', 'Copper', 'Ember', 'Frost', 'Gold'
];

export const PROVINCE_SUFFIX = [
  'ford', 'haven', 'burg', 'mark', 'stead', 'reach', 'gate', 'fall', 'helm', 'wick', 'dale', 'moor',
  'crest', 'field', 'holm', 'strand', 'bridge', 'keep', 'watch', 'spire', 'hollow', 'ridge', 'vale',
  'port', 'shire', 'march', 'crag', 'fen', 'borne', 'worth', 'gard', 'stad', 'by', 'thorpe', 'ness'
];

export const IDEOLOGY_ICON = {
  'Constitutional Monarchy': '♛',
  'Military Junta': '★',
  'Federal Republic': '◈',
  'Agrarian League': '❧',
  'Syndicalist Union': '⚒',
  'Autocracy': '◆',
  'Clerical State': '✟',
  'Stratocracy': '⌖',
  'Free Republic': '◇',
  'Merchant Republic': '⚓',
  'Colonial Administration': '⌘',
  'New Order': '✦',
  'Revolutionary Front': '✶'
};

export function shade(hex, amt) {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  let r = (n >> 16) & 255;
  let g = (n >> 8) & 255;
  let b = n & 255;
  if (amt >= 0) {
    r = Math.round(r + (255 - r) * amt);
    g = Math.round(g + (255 - g) * amt);
    b = Math.round(b + (255 - b) * amt);
  } else {
    r = Math.round(r * (1 + amt));
    g = Math.round(g * (1 + amt));
    b = Math.round(b * (1 + amt));
  }
  return `rgb(${r},${g},${b})`;
}

export function rgba(hex, alpha) {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

function starPath(cx, cy, outer, inner = outer * 0.42, points = 5) {
  const parts = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    parts.push(`${i ? 'L' : 'M'}${(cx + Math.cos(a) * r).toFixed(2)} ${(cy + Math.sin(a) * r).toFixed(2)}`);
  }
  return `${parts.join(' ')}Z`;
}

function designedFlag(spec) {
  const { type } = spec;
  if (type === 'horizontal' || type === 'vertical') {
    const colors = spec.colors;
    const n = colors.length;
    return colors.map((c, i) => type === 'horizontal'
      ? `<rect y="${(i * 40) / n}" width="60" height="${40 / n}" fill="${c}"/>`
      : `<rect x="${(i * 60) / n}" width="${60 / n}" height="40" fill="${c}"/>`).join('');
  }
  if (type === 'nordic') {
    const inner = spec.inner
      ? `<rect x="19" y="0" width="9" height="40" fill="${spec.inner}"/><rect x="0" y="16" width="60" height="8" fill="${spec.inner}"/>`
      : '';
    return `<rect width="60" height="40" fill="${spec.bg}"/><rect x="13" y="0" width="9" height="40" fill="${spec.cross}"/><rect x="0" y="16" width="60" height="8" fill="${spec.cross}"/>${inner}`;
  }
  if (type === 'cross') {
    return `<rect width="60" height="40" fill="${spec.bg}"/><rect x="25" y="9" width="10" height="22" fill="${spec.cross}"/><rect x="19" y="15" width="22" height="10" fill="${spec.cross}"/>`;
  }
  if (type === 'disc') {
    return `<rect width="60" height="40" fill="${spec.bg}"/><circle cx="30" cy="20" r="9.5" fill="${spec.disc}"/>`;
  }
  if (type === 'usa') {
    let stripes = '';
    for (let i = 0; i < 13; i++) {
      if (i % 2 === 0) stripes += `<rect y="${i * (40 / 13)}" width="60" height="${40 / 13}" fill="#b5322f"/>`;
    }
    let stars = '';
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 5; col++) {
        stars += `<circle cx="${4 + col * 4.6}" cy="${4 + row * 3.9}" r="1.05" fill="#f1efe4"/>`;
      }
    }
    return `<rect width="60" height="40" fill="#f1efe4"/>${stripes}<rect width="25" height="${40 * 7 / 13}" fill="#234d8f"/>${stars}`;
  }
  if (type === 'uk') {
    return `<rect width="60" height="40" fill="#1f3f77"/>
      <path d="M0 0L60 40M60 0L0 40" stroke="#f1efe4" stroke-width="8"/>
      <path d="M0 0L60 40M60 0L0 40" stroke="#b5322f" stroke-width="3"/>
      <rect x="25" width="10" height="40" fill="#f1efe4"/><rect y="15" width="60" height="10" fill="#f1efe4"/>
      <rect x="27" width="6" height="40" fill="#b5322f"/><rect y="17" width="60" height="6" fill="#b5322f"/>`;
  }
  if (type === 'czech') {
    return `<rect width="60" height="20" fill="#f1efe4"/><rect y="20" width="60" height="20" fill="#b5322f"/><path d="M0 0L28 20L0 40Z" fill="#234d8f"/>`;
  }
  if (type === 'greece') {
    let s = '';
    for (let i = 0; i < 9; i++) s += `<rect y="${i * (40 / 9)}" width="60" height="${40 / 9}" fill="${i % 2 ? '#f1efe4' : '#2f5f9c'}"/>`;
    return `${s}<rect width="24" height="${40 * 5 / 9}" fill="#2f5f9c"/><rect x="9.5" width="5" height="${40 * 5 / 9}" fill="#f1efe4"/><rect y="${(40 * 5 / 9) / 2 - 2.5}" width="24" height="5" fill="#f1efe4"/>`;
  }
  if (type === 'turkey') {
    return `<rect width="60" height="40" fill="#b5322f"/><circle cx="27" cy="20" r="9" fill="#f1efe4"/><circle cx="30.5" cy="18.5" r="8" fill="#b5322f"/><path d="${starPath(41, 20, 4.6)}" fill="#f1efe4"/>`;
  }
  if (type === 'china') {
    return `<rect width="60" height="40" fill="#b5322f"/><path d="${starPath(12, 11, 7.5)}" fill="#e0b33d"/>${[
      [22, 5, 2.4], [26, 10, 2.4], [26, 16, 2.4], [22, 20, 2.4]
    ].map(([x, y, r]) => `<path d="${starPath(x, y, r)}" fill="#e0b33d"/>`).join('')}`;
  }
  if (type === 'india') {
    return `<rect width="60" height="13.3" fill="#e08b3d"/><rect y="13.3" width="60" height="13.3" fill="#f1efe4"/><rect y="26.6" width="60" height="13.4" fill="#2f6b45"/><circle cx="30" cy="20" r="4.6" fill="none" stroke="#234d8f" stroke-width="1.3"/><circle cx="30" cy="20" r="1" fill="#234d8f"/>`;
  }
  if (type === 'brazil') {
    return `<rect width="60" height="40" fill="#2f7a4c"/><path d="M30 4L56 20L30 36L4 20Z" fill="#e0b33d"/><circle cx="30" cy="20" r="8" fill="#234d8f"/><path d="M23 18c4-2 10-2 14 1" stroke="#f1efe4" stroke-width="1.3" fill="none"/>`;
  }
  if (type === 'canada') {
    return `<rect width="60" height="40" fill="#f1efe4"/><rect width="15" height="40" fill="#b5322f"/><rect x="45" width="15" height="40" fill="#b5322f"/><path d="M30 7l2.4 5.4 5.2-1.6-2.2 5 4.6 2.6-5.2 3 .8 5.4-5.6-2.2-5.6 2.2.8-5.4-5.2-3 4.6-2.6-2.2-5 5.2 1.6z" fill="#b5322f"/>`;
  }
  if (type === 'israel') {
    return `<rect width="60" height="40" fill="#f1efe4"/><rect y="5" width="60" height="4.5" fill="#234d8f"/><rect y="30.5" width="60" height="4.5" fill="#234d8f"/><path d="${starPath(30, 20, 7, 1.7, 6)}" fill="none" stroke="#234d8f" stroke-width="1.6"/>`;
  }
  if (type === 'korea') {
    return `<rect width="60" height="40" fill="#f1efe4"/><circle cx="30" cy="20" r="9" fill="#b5322f"/><path d="M21 20a9 9 0 0 0 18 0z" fill="#234d8f"/><circle cx="25.5" cy="20" r="4.5" fill="#b5322f"/><g fill="#1c1c1c"><rect x="7" y="8" width="8" height="1.6"/><rect x="17" y="8" width="8" height="1.6"/><rect x="7" y="30" width="8" height="1.6"/><rect x="17" y="30" width="8" height="1.6"/></g>`;
  }
  if (type === 'australia') {
    return `<rect width="60" height="40" fill="#1f3f77"/><path d="M0 0L24 16M24 0L0 16" stroke="#f1efe4" stroke-width="3"/><path d="M12 0V16M0 8H24" stroke="#f1efe4" stroke-width="4"/><path d="M12 0V16M0 8H24" stroke="#b5322f" stroke-width="2"/><path d="${starPath(48, 8, 2.4)}" fill="#f1efe4"/><path d="${starPath(51, 24, 2.4)}" fill="#f1efe4"/><path d="${starPath(38, 32, 2.2)}" fill="#f1efe4"/><path d="${starPath(45, 17, 1.8)}" fill="#f1efe4"/><path d="${starPath(39, 20, 1.6)}" fill="#f1efe4"/>`;
  }
  if (type === 'southafrica') {
    return `<rect width="60" height="40" fill="#b5322f"/><rect y="20" width="60" height="20" fill="#234d8f"/><rect y="14" width="60" height="12" fill="#f1efe4"/><rect y="16" width="60" height="8" fill="#2f6b45"/><path d="M0 0L28 20L0 40Z" fill="#1c1c1c"/><path d="M0 6L20 20L0 34Z" fill="#e0b33d"/>`;
  }
  if (type === 'saudi') {
    return `<rect width="60" height="40" fill="#2f6b45"/><rect x="12" y="27" width="36" height="2.2" rx="1" fill="#f1efe4"/><path d="M12 24c5-3 10-3 15 0M33 24c4-2 8-2 12 0" stroke="#f1efe4" stroke-width="1.4" fill="none"/>`;
  }
  if (type === 'pakistan') {
    return `<rect width="60" height="40" fill="#2f6b45"/><rect width="13" height="40" fill="#f1efe4"/><circle cx="34" cy="20" r="9" fill="#f1efe4"/><circle cx="37.5" cy="18" r="8" fill="#2f6b45"/><path d="${starPath(45, 14, 3)}" fill="#f1efe4"/>`;
  }
  if (type === 'malaysia') {
    let s = '';
    for (let i = 0; i < 14; i++) s += `<rect y="${i * (40 / 14)}" width="60" height="${40 / 14}" fill="${i % 2 ? '#f1efe4' : '#b5322f'}"/>`;
    return `${s}<rect width="30" height="${40 * 8 / 14}" fill="#234d8f"/><circle cx="16" cy="11" r="6" fill="#e0b33d"/><circle cx="18.5" cy="10" r="5.2" fill="#234d8f"/><path d="${starPath(25, 10, 2.2)}" fill="#e0b33d"/>`;
  }
  if (type === 'philippines') {
    return `<rect width="60" height="20" fill="#234d8f"/><rect y="20" width="60" height="20" fill="#b5322f"/><path d="M0 0L24 20L0 40Z" fill="#f1efe4"/><circle cx="8" cy="20" r="4" fill="#e0b33d"/>`;
  }
  if (type === 'starfield') {
    return `<rect width="60" height="40" fill="${spec.bg}"/><path d="${starPath(30, 20, 9)}" fill="${spec.star}"/>`;
  }
  return '';
}

export function flagSVG(nation, extraClass = '') {
  const c1 = nation.color;
  const c2 = shade(nation.color, -0.38);
  const c3 = shade(nation.color, 0.24);
  let field = nation.flag ? designedFlag(nation.flag) : '';
  if (!field) {
    const layout = (nation.flagLayout ?? 0) % 4;
    if (layout === 0) {
      field = `<rect width="60" height="40" fill="${c2}"/><rect y="10" width="60" height="20" fill="${c1}"/><rect y="16" width="60" height="8" fill="${c3}"/>`;
    } else if (layout === 1) {
      field = `<rect width="60" height="40" fill="${c1}"/><rect width="20" height="40" fill="${c2}"/><rect x="48" width="12" height="40" fill="${c2}"/>`;
    } else if (layout === 2) {
      field = `<rect width="60" height="40" fill="${c2}"/><path d="M0 0h60L0 40z" fill="${c1}"/><rect x="0" y="27" width="60" height="5" fill="${c3}" opacity=".8"/>`;
    } else {
      field = `<rect width="60" height="40" fill="${c1}"/><rect y="0" width="60" height="9" fill="${c2}"/><rect y="31" width="60" height="9" fill="${c2}"/>`;
    }
  }
  let mark = '';
  if (!nation.flag) {
    const emblem = { color: '#f2ead2', opacity: 0.92 };
    switch (nation.emblem) {
      case 'cross':
        mark = `<path d="M27 8h6v9h9v6h-9v9h-6v-9h-9v-6h9z" fill="${emblem.color}" opacity="${emblem.opacity}"/>`;
        break;
      case 'star':
        mark = `<path d="M30 8l3.2 6.7 7.3 1-5.3 5.2 1.3 7.3L30 24.8l-6.5 3.4 1.3-7.3-5.3-5.2 7.3-1z" fill="${emblem.color}" opacity="${emblem.opacity}"/>`;
        break;
      case 'sun':
        mark = `<circle cx="30" cy="20" r="6" fill="${emblem.color}" opacity="${emblem.opacity}"/><g stroke="${emblem.color}" stroke-width="1.7" opacity=".85">${Array.from({ length: 8 }, (_, i) => {
          const a = (i / 8) * Math.PI * 2;
          return `<line x1="${30 + Math.cos(a) * 8}" y1="${20 + Math.sin(a) * 8}" x2="${30 + Math.cos(a) * 12}" y2="${20 + Math.sin(a) * 12}"/>`;
        }).join('')}</g>`;
        break;
      case 'leaf':
        mark = `<path d="M30 9c8 3 10 9 8 15-6 2-12-1-14-7 1-4 3-7 6-8z" fill="${emblem.color}" opacity="${emblem.opacity}"/><path d="M30 10c-2 4-3 8-3 12" stroke="${c2}" stroke-width="1.4" fill="none"/>`;
        break;
      case 'gear':
        mark = `<circle cx="30" cy="20" r="8.5" fill="none" stroke="${emblem.color}" stroke-width="3" opacity=".9"/><circle cx="30" cy="20" r="2.6" fill="${emblem.color}"/><g stroke="${emblem.color}" stroke-width="2.4" opacity=".9">${Array.from({ length: 6 }, (_, i) => {
          const a = (i / 6) * Math.PI * 2;
          return `<line x1="${30 + Math.cos(a) * 8}" y1="${20 + Math.sin(a) * 8}" x2="${30 + Math.cos(a) * 11.5}" y2="${20 + Math.sin(a) * 11.5}"/>`;
        }).join('')}</g>`;
        break;
      case 'diamond':
        mark = `<path d="M30 7l11 13-11 13-11-13z" fill="none" stroke="${emblem.color}" stroke-width="2.4" opacity=".92"/><path d="M30 14l5 6-5 6-5-6z" fill="${emblem.color}" opacity=".9"/>`;
        break;
      case 'circle':
        mark = `<circle cx="30" cy="20" r="9" fill="none" stroke="${emblem.color}" stroke-width="2.6" opacity=".92"/><circle cx="30" cy="20" r="3.4" fill="${emblem.color}"/>`;
        break;
      case 'chevron':
        mark = `<path d="M17 26l13-13 13 13" fill="none" stroke="${emblem.color}" stroke-width="4" opacity=".92"/><path d="M21 32l9-9 9 9" fill="none" stroke="${c3}" stroke-width="2.4"/>`;
        break;
      case 'bars':
        mark = `<g fill="${emblem.color}" opacity=".9"><rect x="18" y="12" width="4" height="16"/><rect x="25" y="9" width="4" height="19"/><rect x="32" y="14" width="4" height="14"/><rect x="39" y="11" width="4" height="17"/></g>`;
        break;
      case 'anchor':
        mark = `<path d="M30 9v17m-7-10h14M19 25c2 7 5 8 11 8s9-1 11-8" fill="none" stroke="${emblem.color}" stroke-width="2.5" opacity=".92"/><circle cx="30" cy="11" r="3" fill="none" stroke="${emblem.color}" stroke-width="2"/>`;
        break;
      default:
        mark = `<circle cx="30" cy="20" r="6" fill="${emblem.color}" opacity=".9"/>`;
    }
  }
  return `<svg class="flag ${extraClass}" viewBox="0 0 60 40" aria-hidden="true">${field}<rect x=".5" y=".5" width="59" height="39" fill="none" stroke="rgba(0,0,0,.45)"/>${mark}</svg>`;
}

export function nationByName(name) {
  return NATIONS.find((n) => n.name === name) || null;
}
