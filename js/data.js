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
  'Merchant Republic': '⚓'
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

export function flagSVG(nation, extraClass = '') {
  const c1 = nation.color;
  const c2 = shade(nation.color, -0.38);
  const c3 = shade(nation.color, 0.24);
  const layout = (nation.flagLayout ?? 0) % 4;
  let field = '';
  if (layout === 0) {
    field = `<rect width="60" height="40" fill="${c2}"/><rect y="10" width="60" height="20" fill="${c1}"/><rect y="16" width="60" height="8" fill="${c3}"/>`;
  } else if (layout === 1) {
    field = `<rect width="60" height="40" fill="${c1}"/><rect width="20" height="40" fill="${c2}"/><rect x="48" width="12" height="40" fill="${c2}"/>`;
  } else if (layout === 2) {
    field = `<rect width="60" height="40" fill="${c2}"/><path d="M0 0h60L0 40z" fill="${c1}"/><rect x="0" y="27" width="60" height="5" fill="${c3}" opacity=".8"/>`;
  } else {
    field = `<rect width="60" height="40" fill="${c1}"/><rect y="0" width="60" height="9" fill="${c2}"/><rect y="31" width="60" height="9" fill="${c2}"/>`;
  }
  const emblem = { color: '#f2ead2', opacity: 0.92 };
  let mark = '';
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
  return `<svg class="flag ${extraClass}" viewBox="0 0 60 40" aria-hidden="true">${field}<rect x=".5" y=".5" width="59" height="39" fill="none" stroke="rgba(0,0,0,.45)"/>${mark}</svg>`;
}

export function nationByName(name) {
  return NATIONS.find((n) => n.name === name) || null;
}
