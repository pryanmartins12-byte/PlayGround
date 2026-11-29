// Real radii in kilometres. Sizes are rendered on a logarithmic scale.
export const OBJECTS = [
  {
    id: 'makemake', name: 'Makemake', radius: 715, type: 'Dwarf planet', style: 'rocky',
    color: '#c9b7a4', accent: '#8d7761',
    fact: 'A dwarf planet in the Kuiper Belt, discovered in 2005. It has one tiny known moon.'
  },
  {
    id: 'eris', name: 'Eris', radius: 1163, type: 'Dwarf planet', style: 'rocky',
    color: '#d8dee5', accent: '#93a2b3',
    fact: 'The most massive dwarf planet known. Its discovery led astronomers to reclassify Pluto.'
  },
  {
    id: 'pluto', name: 'Pluto', radius: 1188.3, type: 'Dwarf planet', style: 'rocky',
    color: '#d9b48f', accent: '#8f6a4a',
    fact: 'Home to Sputnik Planitia, a 1,000 km heart-shaped glacier of nitrogen ice.'
  },
  {
    id: 'moon', name: 'The Moon', radius: 1737.4, type: 'Moon', style: 'rocky',
    color: '#c3c2bc', accent: '#7c7b76',
    fact: 'Earth\u2019s only natural satellite, likely born from a giant impact 4.5 billion years ago.'
  },
  {
    id: 'io', name: 'Io', radius: 1821.6, type: 'Moon', style: 'lava',
    color: '#e8d36a', accent: '#a45f25',
    fact: 'The most volcanically active world in the Solar System, with 400+ active volcanoes.'
  },
  {
    id: 'mercury', name: 'Mercury', radius: 2439.7, type: 'Terrestrial planet', style: 'rocky',
    color: '#9c948c', accent: '#5f5953',
    fact: 'The smallest planet. A single Mercury day lasts longer than its entire year.'
  },
  {
    id: 'titan', name: 'Titan', radius: 2574.7, type: 'Moon', style: 'haze',
    color: '#e0a34a', accent: '#9a5f1e',
    fact: 'Saturn\u2019s largest moon has rivers, rain and lakes made of liquid methane.'
  },
  {
    id: 'ganymede', name: 'Ganymede', radius: 2634.1, type: 'Moon', style: 'rocky',
    color: '#a89a86', accent: '#6f6354',
    fact: 'The largest moon in the Solar System \u2014 wider than the planet Mercury.'
  },
  {
    id: 'vulcan', name: 'Vulcan', radius: 3000, type: 'Hypothetical planet', style: 'lava',
    color: '#b06a4a', accent: '#6d2f22', hypothetical: true,
    fact: 'A planet once proposed between Mercury and the Sun. Relativity explained the orbit instead.'
  },
  {
    id: 'mars', name: 'Mars', radius: 3389.5, type: 'Terrestrial planet', style: 'rocky',
    color: '#c1593c', accent: '#7c3122',
    fact: 'Home to Olympus Mons, a volcano almost three times the height of Mount Everest.'
  },
  {
    id: 'theia', name: 'Theia', radius: 3390, type: 'Hypothetical planet', style: 'rocky',
    color: '#8f6b5e', accent: '#5c4239', hypothetical: true,
    fact: 'A Mars-sized impactor thought to have smashed into early Earth, forming the Moon.'
  },
  {
    id: 'venus', name: 'Venus', radius: 6051.8, type: 'Terrestrial planet', style: 'clouds',
    color: '#e6c07a', accent: '#a87a3d',
    fact: 'The hottest planet, wrapped in a runaway greenhouse atmosphere of carbon dioxide.'
  },
  {
    id: 'siriusb', name: 'Sirius B', radius: 5850, type: 'White dwarf', style: 'star',
    color: '#d6ecff', accent: '#8fc4ff',
    fact: 'A white dwarf the size of Earth \u2014 the exposed core of a dead Sun-like star.'
  },
  {
    id: 'earth', name: 'Earth', radius: 6371, type: 'Terrestrial planet', style: 'ocean',
    color: '#3f7fd6', accent: '#2d6a3e',
    fact: 'The only world known to host life. 12,742 km across, with one large moon.'
  },
  {
    id: 'planet9', name: 'Planet Nine', radius: 15928, type: 'Hypothetical planet', style: 'ice',
    color: '#4a6f8a', accent: '#2d4c63', hypothetical: true,
    fact: 'A hypothetical super-Earth proposed to explain the odd orbits of distant Kuiper Belt objects.'
  },
  {
    id: 'neptune', name: 'Neptune', radius: 24622, type: 'Ice giant', style: 'ice',
    color: '#3b5fd0', accent: '#223f9c',
    fact: 'The windiest planet, with storms that tear across the atmosphere at 2,100 km/h.'
  },
  {
    id: 'uranus', name: 'Uranus', radius: 25362, type: 'Ice giant', style: 'ice',
    color: '#7fd8dd', accent: '#4b9fa8',
    fact: 'An ice giant tipped on its side, rolling around the Sun at a 98\u00b0 angle.'
  },
  {
    id: 'saturn', name: 'Saturn', radius: 58232, type: 'Gas giant', style: 'gas',
    color: '#e3c98a', accent: '#b08a4a', ring: 'saturn',
    fact: 'Its rings span 280,000 km but are mostly less than 10 metres thick.'
  },
  {
    id: 'jupiter', name: 'Jupiter', radius: 69911, type: 'Gas giant', style: 'gas',
    color: '#d8a878', accent: '#9a6440', spot: true,
    fact: 'The largest planet. Its Great Red Spot is a storm wider than Earth, centuries old.'
  },
  {
    id: 'wasp79b', name: 'WASP-79 b', radius: 104400, type: 'Exoplanet', style: 'gas',
    color: '#c98d7a', accent: '#7d4a3d',
    fact: 'A puffy hot Jupiter with a hazy, cloud-streaked atmosphere orbiting a bright star.'
  },
  {
    id: 'kepler12b', name: 'Kepler-12 b', radius: 125500, type: 'Exoplanet', style: 'gas',
    color: '#c8a878', accent: '#7c5f3c',
    fact: 'A low-density gas giant orbiting a Sun-like star about 900 light-years away.'
  },
  {
    id: 'tres4b', name: 'TrES-4 b', radius: 128700, type: 'Exoplanet', style: 'gas',
    color: '#d6b98a', accent: '#8c6a3e',
    fact: 'One of the least dense exoplanets known \u2014 a cosmic cotton ball of hot gas.'
  },
  {
    id: 'kelt9b', name: 'KELT-9 b', radius: 135200, type: 'Exoplanet', style: 'gas',
    color: '#e8a06a', accent: '#a04f2d',
    fact: 'The hottest known exoplanet, with dayside temperatures near 4,300 \u00b0C \u2014 hotter than most stars.'
  },
  {
    id: 'wasp17b', name: 'WASP-17 b', radius: 142400, type: 'Exoplanet', style: 'gas',
    color: '#c9a2c8', accent: '#7b527d',
    fact: 'A hot Jupiter that orbits backwards relative to the spin of its host star.'
  },
  {
    id: 'hatp67b', name: 'HAT-P-67 b', radius: 154900, type: 'Exoplanet', style: 'gas',
    color: '#d0a06a', accent: '#8a5a2c',
    fact: 'One of the largest known planets by radius, nearly twice as wide as Jupiter.'
  },
  {
    id: 'ctchab', name: 'CT Cha b', radius: 157400, type: 'Exoplanet', style: 'gas',
    color: '#c47a5a', accent: '#743f2c',
    fact: 'A young, still-glowing protoplanet orbiting a T Tauri star in the Chamaeleon clouds.'
  },
  {
    id: 'roxs42bb', name: 'ROXs 42B b', radius: 178800, type: 'Exoplanet', style: 'gas',
    color: '#b98a6a', accent: '#6c4a33',
    fact: 'A giant companion to a young binary star, about 2.5 times Jupiter\u2019s width.'
  },
  {
    id: 'dhtaub', name: 'DH Tauri b', radius: 193000, type: 'Exoplanet', style: 'gas',
    color: '#b07a6a', accent: '#623f36',
    fact: 'A young super-Jupiter that may still be surrounded by its own planet-forming disk.'
  },
  {
    id: 'gqlupb', name: 'GQ Lup b', radius: 214600, type: 'Exoplanet', style: 'gas',
    color: '#a87888', accent: '#5f3d4c',
    fact: 'One of the first directly imaged exoplanets, roughly three Jupiter radii wide.'
  },
  {
    id: 'hd100546b', name: 'HD 100546 b', radius: 482000, type: 'Exoplanet', style: 'gas',
    color: '#d68a5a', accent: '#8a4a2a',
    fact: 'A young gas-giant candidate with a possible circumplanetary disk, still forming.'
  },
  {
    id: 'sun', name: 'The Sun', radius: 696340, type: 'Star', style: 'star',
    color: '#ffb84d', accent: '#ff7a1a',
    fact: '99.86% of the Solar System\u2019s mass. About 109 Earths fit across its diameter.'
  },
  {
    id: 'proxima', name: 'Proxima Centauri', radius: 107000, type: 'Red dwarf', style: 'star',
    color: '#ff7a5c', accent: '#d63d1f',
    fact: 'The closest star to the Sun at 4.24 light-years, hosting at least three planets.'
  },
  {
    id: 'alphacenb', name: 'Alpha Centauri B', radius: 601000, type: 'Orange dwarf', style: 'star',
    color: '#ffb070', accent: '#e0722a',
    fact: 'An orange dwarf in the nearest star system, locked in orbit with Alpha Centauri A.'
  },
  {
    id: 'alphacena', name: 'Alpha Centauri A', radius: 851000, type: 'Star', style: 'star',
    color: '#fff0c0', accent: '#ffc45c',
    fact: 'A Sun-like star in the closest stellar system, 4.37 light-years from Earth.'
  },
  {
    id: 'siriusa', name: 'Sirius A', radius: 1191000, type: 'Star', style: 'star',
    color: '#dceeff', accent: '#8fc4ff',
    fact: 'The brightest star in Earth\u2019s night sky, 25 times more luminous than the Sun.'
  },
  {
    id: 'vega', name: 'Vega', radius: 1643000, type: 'Star', style: 'star',
    color: '#cfe2ff', accent: '#7fa8ff',
    fact: 'A young, rapidly spinning star that was once the pole star of Earth\u2019s sky.'
  },
  {
    id: 'pollux', name: 'Pollux', radius: 6309000, type: 'Orange giant', style: 'star',
    color: '#ffc078', accent: '#e08a32',
    fact: 'An orange giant in Gemini with a confirmed exoplanet, 34 light-years away.'
  },
  {
    id: 'arcturus', name: 'Arcturus', radius: 17687000, type: 'Red giant', style: 'star',
    color: '#ffb060', accent: '#e07820',
    fact: 'A red giant racing through the galaxy at 122 km/s, 25 times wider than the Sun.'
  },
  {
    id: 'rigel', name: 'Rigel', radius: 54941000, type: 'Blue supergiant', style: 'star',
    color: '#b9d6ff', accent: '#5f8fe8',
    fact: 'A blue supergiant shining 120,000 times brighter than the Sun.'
  },
  {
    id: 'deneb', name: 'Deneb', radius: 141357000, type: 'Blue-white supergiant', style: 'star',
    color: '#e8f2ff', accent: '#9fb8ff',
    fact: 'One of the most luminous stars visible to the naked eye, ~2,600 light-years away.'
  },
  {
    id: 'betelgeuse', name: 'Betelgeuse', radius: 532000000, type: 'Red supergiant', style: 'star',
    color: '#ff8a4a', accent: '#d8441a',
    fact: 'A red supergiant that will one day collapse and explode as a supernova.'
  },
  {
    id: 'vycma', name: 'VY Canis Majoris', radius: 988800000, type: 'Red hypergiant', style: 'star',
    color: '#ff6a3a', accent: '#c92f14',
    fact: 'A red hypergiant so large it would swallow the orbit of Saturn.'
  },
  {
    id: 'uyscuti', name: 'UY Scuti', radius: 1189350000, type: 'Red supergiant', style: 'star',
    color: '#ff5a30', accent: '#bf2a10',
    fact: 'Once crowned the largest known star by radius, later measurements shrank it considerably.'
  },
  {
    id: 'stephenson', name: 'Stephenson 2-18', radius: 1497131000, type: 'Red supergiant', style: 'star',
    color: '#ff4a28', accent: '#b8240c',
    fact: 'A red supergiant among the largest stars known, roughly 2,150 times the Sun\u2019s radius.'
  },
  {
    id: 'quasistar', name: 'Quasi-star', radius: 1645978570, type: 'Hypothetical object', style: 'quasi',
    color: '#ff9a40', accent: '#c2530c', hypothetical: true,
    fact: 'A hypothetical early-universe monster: a huge gas envelope powered by a black hole core.'
  },
  {
    id: 'ton618', name: 'TON 618', radius: 194900000000, type: 'Black hole', style: 'blackhole',
    color: '#ff9a3c', accent: '#ff5a1a',
    fact: 'An ultramassive black hole with a 66-billion-solar-mass engine. Its shadow spans ~1,300 AU.'
  },
  {
    id: 'phoenixa', name: 'Phoenix A', radius: 295300000000, type: 'Black hole', style: 'blackhole',
    color: '#ffc06a', accent: '#ff7a24',
    fact: 'One of the most massive black holes known, sitting at the heart of a galaxy cluster.'
  }
];

export const ROUNDS = 10;
export const ROUND_TIME = 45;
export const EARTH_RADIUS = 6371;
