// Cosmic Scale Lab — object catalogue.
// Diameters are in kilometres. Values are rounded for readability.
// A few bodies (Vulcan, Theia, quasi-star) are hypothetical and marked as such.

const EXOPLANET_DATA = [
  {
    id: 'hd100546b', name: 'HD 100546 b', short: 'HD 100546 b',
    category: 'exoplanet', type: 'Exoplanet candidate',
    diameter: 964772, mass: '≈ 20 Jupiter masses',
    distance: '335 light-years away', temp: '≈ 1,000 °C',
    day: 'Unknown', year: '≈ 249 Earth years',
    color: '#e07a4f',
    fact: 'A colossal, still-forming world — possibly the largest exoplanet candidate known. Its size is debated.',
    texture: { kind: 'gas', seed: 201, bands: 9, palette: ['#5a2b25', '#b65334', '#e9a06a', '#f7d9b0', '#8d3c2c'] }
  },
  {
    id: 'hatp67b', name: 'HAT-P-67 b', short: 'HAT-P-67 b',
    category: 'exoplanet', type: 'Hot Jupiter',
    diameter: 303414, mass: '≈ 0.34 Jupiter masses',
    distance: '1,040 light-years away', temp: '≈ 1,700 °C',
    day: '≈ 4.8 Earth days', year: '4.8 Earth days',
    color: '#d98a63',
    fact: 'One of the puffiest planets known: nearly twice Jupiter’s width but only a third of its mass.',
    texture: { kind: 'gas', seed: 202, bands: 7, palette: ['#6d3125', '#c26a44', '#eab68d', '#f6ddc2', '#8f4b36'] }
  },
  {
    id: 'xo6b', name: 'XO-6 b', short: 'XO-6 b',
    category: 'exoplanet', type: 'Hot Jupiter',
    diameter: 289432, mass: '≈ 2.4 Jupiter masses',
    distance: '780 light-years away', temp: '≈ 1,800 °C',
    day: '≈ 3.8 Earth days', year: '3.8 Earth days',
    color: '#c97c52',
    fact: 'A bloated giant orbiting so close to its star that its year lasts under four Earth days.',
    texture: { kind: 'gas', seed: 203, bands: 8, palette: ['#54251c', '#a94f32', '#df9365', '#f2c9a4', '#733527'] }
  },
  {
    id: 'wasp17b', name: 'WASP-17 b', short: 'WASP-17 b',
    category: 'exoplanet', type: 'Hot Jupiter',
    diameter: 278246, mass: '≈ 0.49 Jupiter masses',
    distance: '1,310 light-years away', temp: '≈ 1,500 °C',
    day: '≈ 3.7 Earth days', year: '3.7 Earth days',
    color: '#d7a05e',
    fact: 'The first planet found orbiting backwards relative to its star’s spin — a cosmic collision relic.',
    texture: { kind: 'gas', seed: 204, bands: 10, palette: ['#5c3a1c', '#b67a3c', '#e6b86f', '#f7dfb4', '#7d5128'] }
  },
  {
    id: 'kelt9b', name: 'KELT-9 b', short: 'KELT-9 b',
    category: 'exoplanet', type: 'Ultra-hot Jupiter',
    diameter: 264264, mass: '≈ 2.9 Jupiter masses',
    distance: '670 light-years away', temp: '≈ 4,300 °C',
    day: '≈ 1.5 Earth days', year: '1.5 Earth days',
    color: '#7fa8e8',
    fact: 'The hottest planet known. Its dayside is hotter than many stars, and its atmosphere bleeds iron vapour.',
    texture: { kind: 'gas', seed: 205, bands: 6, palette: ['#1d2d55', '#4166a8', '#88b6f0', '#d8ebff', '#2c447a'] }
  },
  {
    id: 'wasp76b', name: 'WASP-76 b', short: 'WASP-76 b',
    category: 'exoplanet', type: 'Ultra-hot Jupiter',
    diameter: 258670, mass: '≈ 0.92 Jupiter masses',
    distance: '640 light-years away', temp: '≈ 2,400 °C',
    day: '≈ 1.8 Earth days', year: '1.8 Earth days',
    color: '#e06b5f',
    fact: 'It may rain molten iron on its night side, where vaporised metal condenses in the cooler air.',
    texture: { kind: 'gas', seed: 206, bands: 7, palette: ['#4b1f22', '#a13f3b', '#e37f6b', '#f6c3ae', '#6b2c2e'] }
  },
  {
    id: 'wasp12b', name: 'WASP-12 b', short: 'WASP-12 b',
    category: 'exoplanet', type: 'Hot Jupiter',
    diameter: 255874, mass: '≈ 1.5 Jupiter masses',
    distance: '870 light-years away', temp: '≈ 2,200 °C',
    day: '≈ 1.1 Earth days', year: '1.1 Earth days',
    color: '#d8a45c',
    fact: 'Being shredded by its star. The planet is egg-shaped and losing a cloud of gas every year.',
    texture: { kind: 'gas', seed: 207, bands: 9, palette: ['#4a2a18', '#9c6332', '#d9a45f', '#f3d7a2', '#6d4524'] }
  },
  {
    id: 'hatp32b', name: 'HAT-P-32 b', short: 'HAT-P-32 b',
    category: 'exoplanet', type: 'Hot Jupiter',
    diameter: 250282, mass: '≈ 0.86 Jupiter masses',
    distance: '950 light-years away', temp: '≈ 1,600 °C',
    day: '≈ 2.2 Earth days', year: '2.2 Earth days',
    color: '#c98a5e',
    fact: 'A puffy giant with a comet-like tail of escaping hydrogen stretching across its star system.',
    texture: { kind: 'gas', seed: 208, bands: 8, palette: ['#53301d', '#a7673c', '#dda671', '#f4d8b8', '#78492b'] }
  },
  {
    id: 'kepler12b', name: 'Kepler-12 b', short: 'Kepler-12 b',
    category: 'exoplanet', type: 'Hot Jupiter',
    diameter: 244688, mass: '≈ 0.43 Jupiter masses',
    distance: '2,700 light-years away', temp: '≈ 1,000 °C',
    day: '≈ 4.4 Earth days', year: '4.4 Earth days',
    color: '#c27955',
    fact: 'A low-density giant that helped show how planets can swell far beyond their expected size.',
    texture: { kind: 'gas', seed: 209, bands: 7, palette: ['#4e2b22', '#9c5a3e', '#d69a72', '#f0cfb4', '#6f4030'] }
  },
  {
    id: 'tres4b', name: 'TrES-4 b', short: 'TrES-4 b',
    category: 'exoplanet', type: 'Hot Jupiter',
    diameter: 239096, mass: '≈ 0.92 Jupiter masses',
    distance: '1,650 light-years away', temp: '≈ 1,300 °C',
    day: '≈ 3.5 Earth days', year: '3.5 Earth days',
    color: '#c98e63',
    fact: 'Once called the largest known planet: a low-density world barely held together by its own gravity.',
    texture: { kind: 'gas', seed: 210, bands: 8, palette: ['#583322', '#aa6a43', '#dfad7e', '#f5dcc0', '#7c4c32'] }
  }
]

const MOON_DATA = [
  { id: 'ganymede', name: 'Ganymede', category: 'moon', type: 'Moon of Jupiter', diameter: 5268.2, mass: '2.0% of Earth', distance: '1.07 million km from Jupiter', temp: '−163 °C', day: '7.2 Earth days', year: '7.2 Earth days', color: '#b7a58c', fact: 'The largest moon in the Solar System — bigger than Mercury and the only moon with its own magnetic field.', texture: { kind: 'icy', seed: 301, palette: ['#6f6254', '#a99a84', '#d2c5ae', '#8a7a66'] } },
  { id: 'titan', name: 'Titan', category: 'moon', type: 'Moon of Saturn', diameter: 5149.5, mass: '2.2% of Earth', distance: '1.22 million km from Saturn', temp: '−179 °C', day: '15.9 Earth days', year: '15.9 Earth days', color: '#d8a95e', fact: 'The only moon with a thick atmosphere, and the only other world with rivers, lakes and seas — of liquid methane.', texture: { kind: 'cloud', seed: 302, palette: ['#7a4b20', '#c48a3e', '#e7bd72', '#f4dca6'] } },
  { id: 'callisto', name: 'Callisto', category: 'moon', type: 'Moon of Jupiter', diameter: 4820.6, mass: '1.8% of Earth', distance: '1.88 million km from Jupiter', temp: '−139 °C', day: '16.7 Earth days', year: '16.7 Earth days', color: '#9a8b79', fact: 'One of the most heavily cratered objects known — an ancient, unchanged record of the early Solar System.', texture: { kind: 'rocky', seed: 303, craters: 190, palette: ['#3f3933', '#6d6459', '#958a7b', '#b8ad9b'] } },
  { id: 'io', name: 'Io', category: 'moon', type: 'Moon of Jupiter', diameter: 3643.2, mass: '1.5% of Earth', distance: '422,000 km from Jupiter', temp: '−143 °C', day: '1.8 Earth days', year: '1.8 Earth days', color: '#e3c95d', fact: 'The most volcanically active world known, squeezed by Jupiter’s gravity until its surface turns inside out.', texture: { kind: 'volcanic', seed: 304, palette: ['#8a6a1e', '#d6b53a', '#f0dd74', '#c05a25'] } },
  { id: 'moon', name: 'Moon', category: 'moon', type: 'Moon of Earth', diameter: 3474.8, mass: '1.2% of Earth', distance: '384,400 km from Earth', temp: '−20 °C mean', day: '29.5 Earth days', year: '27.3 Earth days', color: '#b9b6ae', fact: 'Born from a giant impact, the Moon stabilises Earth’s axial tilt and drives the ocean tides.', texture: { kind: 'rocky', seed: 305, craters: 150, maria: true, palette: ['#4a4844', '#807d76', '#b0ada4', '#d4d1c8'] } },
  { id: 'europa', name: 'Europa', category: 'moon', type: 'Moon of Jupiter', diameter: 3121.6, mass: '0.8% of Earth', distance: '671,000 km from Jupiter', temp: '−160 °C', day: '3.6 Earth days', year: '3.6 Earth days', color: '#d8cbb4', fact: 'Beneath its cracked ice shell lies a global salt-water ocean — one of the best places to search for life.', texture: { kind: 'icy', seed: 306, cracks: true, palette: ['#9d8f7c', '#d8cdb9', '#f1e9d9', '#b5a58d'] } },
  { id: 'triton', name: 'Triton', category: 'moon', type: 'Moon of Neptune', diameter: 2706.8, mass: '0.3% of Earth', distance: '355,000 km from Neptune', temp: '−235 °C', day: '5.9 Earth days', year: '5.9 Earth days', color: '#d9c7c9', fact: 'A captured Kuiper Belt world orbiting backwards, with nitrogen geysers erupting from its frozen surface.', texture: { kind: 'icy', seed: 307, cracks: true, palette: ['#8e7d80', '#c7b2b5', '#e8d9da', '#a89094'] } },
  { id: 'titania', name: 'Titania', category: 'moon', type: 'Moon of Uranus', diameter: 1576.8, mass: '0.06% of Earth', distance: '436,000 km from Uranus', temp: '−203 °C', day: '8.7 Earth days', year: '8.7 Earth days', color: '#b9a9a0', fact: 'Uranus’s largest moon, scarred by enormous canyons that split its icy crust.', texture: { kind: 'rocky', seed: 308, craters: 100, palette: ['#514944', '#837670', '#ab9c92', '#c9bdb4'] } },
  { id: 'rhea', name: 'Rhea', category: 'moon', type: 'Moon of Saturn', diameter: 1527.6, mass: '0.04% of Earth', distance: '527,000 km from Saturn', temp: '−220 °C', day: '4.5 Earth days', year: '4.5 Earth days', color: '#c2c0ba', fact: 'A dirty snowball of water ice, so bright that it reflects most of the sunlight that reaches it.', texture: { kind: 'icy', seed: 309, craters: 130, palette: ['#6c6b66', '#a3a19b', '#cfcdc6', '#e8e6e0'] } },
  { id: 'oberon', name: 'Oberon', category: 'moon', type: 'Moon of Uranus', diameter: 1522.8, mass: '0.05% of Earth', distance: '584,000 km from Uranus', temp: '−203 °C', day: '13.5 Earth days', year: '13.5 Earth days', color: '#b3a39a', fact: 'The outermost major moon of Uranus, with a dark, ancient surface and mysterious bright deposits.', texture: { kind: 'rocky', seed: 310, craters: 120, palette: ['#4b433f', '#7b6e67', '#a39389', '#c2b4aa'] } }
]

export const BODIES = [
  // ── The Solar System ──────────────────────────────────────────────
  {
    id: 'mercury', name: 'Mercury', category: 'planet', type: 'Terrestrial planet',
    diameter: 4879.4, mass: '0.055 Earths', distance: '57.9 million km from the Sun',
    temp: '167 °C mean', day: '58.6 Earth days', year: '88 Earth days',
    color: '#9a8f86',
    fact: 'Sun-scorched by day and frozen by night, Mercury has almost no atmosphere to hold its heat.',
    texture: { kind: 'rocky', seed: 11, craters: 110, palette: ['#4b4641', '#7d756d', '#a69c92', '#c6bdb2'] }
  },
  {
    id: 'vulcan', name: 'Vulcan', category: 'planet', type: 'Hypothetical planet', hypothetical: true,
    diameter: 4800, mass: 'Unknown', distance: 'Inside Mercury’s orbit (hypothetical)',
    temp: 'Hundreds of °C', day: 'Unknown', year: 'Days to weeks (hypothetical)',
    color: '#b7663f',
    fact: 'A planet proposed in the 19th century to explain Mercury’s orbital wobble. Einstein’s relativity explained it instead.',
    texture: { kind: 'rocky', seed: 12, craters: 80, palette: ['#4f2a1c', '#8c4b2f', '#c2764b', '#e0a173'] }
  },
  {
    id: 'venus', name: 'Venus', category: 'planet', type: 'Terrestrial planet',
    diameter: 12103.6, mass: '0.815 Earths', distance: '108.2 million km from the Sun',
    temp: '464 °C mean', day: '243 Earth days', year: '225 Earth days',
    color: '#e6c07a',
    fact: 'A runaway greenhouse world where it rains sulphuric acid and the surface pressure could crush a submarine.',
    texture: { kind: 'cloud', seed: 13, bands: 5, palette: ['#9a6b2e', '#d3a352', '#efcd82', '#f8e5b8'] }
  },
  {
    id: 'earth', name: 'Earth', category: 'planet', type: 'Terrestrial planet',
    diameter: 12742, mass: '5.97 × 10²⁴ kg', distance: '149.6 million km from the Sun',
    temp: '15 °C mean', day: '23.9 hours', year: '365.25 days',
    color: '#3d7fd6',
    fact: 'The only known world with liquid-water oceans, plate tectonics and life. A pale blue dot in a very large universe.',
    texture: { kind: 'earth', seed: 14 },
    clouds: true, atmosphere: { color: '#5fa8ff', intensity: 0.9 }
  },
  {
    id: 'mars', name: 'Mars', category: 'planet', type: 'Terrestrial planet',
    diameter: 6779, mass: '0.107 Earths', distance: '227.9 million km from the Sun',
    temp: '−65 °C mean', day: '24.6 hours', year: '687 Earth days',
    color: '#c1613c',
    fact: 'Home to Olympus Mons, the tallest volcano in the Solar System, and Valles Marineris, a canyon 4,000 km long.',
    texture: { kind: 'mars', seed: 15, craters: 60, palette: ['#5c2b1c', '#9c4a2d', '#c56c45', '#e0a077'] }
  },
  {
    id: 'jupiter', name: 'Jupiter', category: 'planet', type: 'Gas giant',
    diameter: 139820, mass: '317.8 Earths', distance: '778.5 million km from the Sun',
    temp: '−110 °C cloud tops', day: '9.9 hours', year: '11.9 Earth years',
    color: '#d3a06a',
    fact: 'A failed star with a storm — the Great Red Spot — wider than Earth that has raged for centuries.',
    texture: { kind: 'gas', seed: 16, bands: 14, redSpot: true, palette: ['#6b4328', '#a56b46', '#d9ad7c', '#f0dcb8', '#8b5636'] },
    atmosphere: { color: '#e8c08a', intensity: 0.35 }
  },
  {
    id: 'saturn', name: 'Saturn', category: 'planet', type: 'Gas giant',
    diameter: 116460, mass: '95.2 Earths', distance: '1.43 billion km from the Sun',
    temp: '−140 °C cloud tops', day: '10.7 hours', year: '29.4 Earth years',
    color: '#e3c98f',
    fact: 'Its rings are 99% water ice, yet on average only about 10 metres thick. A world less dense than water.',
    texture: { kind: 'gas', seed: 17, bands: 11, contrast: 0.72, palette: ['#8c7448', '#c4a86f', '#e5d2a2', '#f6eccf', '#a98d58'] },
    rings: { inner: 1.24, outer: 2.28, opacity: 0.88, tint: '#e0cda0' },
    atmosphere: { color: '#f0dfb0', intensity: 0.25 }
  },
  {
    id: 'uranus', name: 'Uranus', category: 'planet', type: 'Ice giant',
    diameter: 50724, mass: '14.5 Earths', distance: '2.87 billion km from the Sun',
    temp: '−195 °C cloud tops', day: '17.2 hours', year: '84 Earth years',
    color: '#9fdfe0',
    fact: 'Tipped on its side by an ancient collision, Uranus rolls around the Sun with 42-year-long polar seasons.',
    texture: { kind: 'gas', seed: 18, bands: 5, contrast: 0.55, palette: ['#5e9fa6', '#8fd0d2', '#b9e8e6', '#d7f2ee', '#77b8bd'] },
    rings: { inner: 1.64, outer: 2.0, opacity: 0.28, tint: '#a9d8d8' },
    atmosphere: { color: '#9fe8e8', intensity: 0.55 }
  },
  {
    id: 'neptune', name: 'Neptune', category: 'planet', type: 'Ice giant',
    diameter: 49244, mass: '17.1 Earths', distance: '4.50 billion km from the Sun',
    temp: '−200 °C cloud tops', day: '16.1 hours', year: '165 Earth years',
    color: '#4a6fe0',
    fact: 'The windiest world known, with supersonic storms over 2,000 km/h tearing through its deep blue atmosphere.',
    texture: { kind: 'gas', seed: 19, bands: 7, contrast: 0.85, darkSpot: true, palette: ['#1d2e72', '#3656b5', '#5b7ee0', '#93b0f4', '#263f91'] },
    rings: { inner: 1.7, outer: 2.4, opacity: 0.12, tint: '#6c88d8' },
    atmosphere: { color: '#6b8cff', intensity: 0.65 }
  },
  {
    id: 'pluto', name: 'Pluto', category: 'dwarf', type: 'Dwarf planet',
    diameter: 2376.6, mass: '0.0022 Earths', distance: '5.91 billion km from the Sun',
    temp: '−229 °C mean', day: '6.4 Earth days', year: '248 Earth years',
    color: '#c8b39b',
    fact: 'Its heart-shaped nitrogen glacier, Tombaugh Regio, is one of the most recognisable landscapes in the Solar System.',
    texture: { kind: 'icy', seed: 20, craters: 70, palette: ['#5a4c40', '#94806b', '#c3ad91', '#e6d7bd'] }
  },
  {
    id: 'ceres', name: 'Ceres', category: 'dwarf', type: 'Dwarf planet',
    diameter: 946, mass: '0.00016 Earths', distance: '414 million km from the Sun',
    temp: '−105 °C mean', day: '9 hours', year: '4.6 Earth years',
    color: '#8f8a80',
    fact: 'The largest object in the asteroid belt. Bright salt deposits in Occator Crater hint at a subsurface brine ocean.',
    texture: { kind: 'rocky', seed: 21, craters: 150, palette: ['#3f3c38', '#6d6862', '#9b958c', '#bdb7ad'] }
  },
  {
    id: 'eris', name: 'Eris', category: 'dwarf', type: 'Dwarf planet',
    diameter: 2326, mass: '0.0028 Earths', distance: '10.1 billion km from the Sun',
    temp: '−231 °C mean', day: '25.9 hours', year: '558 Earth years',
    color: '#d9d5cc',
    fact: 'Its discovery in 2005 forced astronomers to redefine “planet” — and demote Pluto. Eris is slightly more massive than Pluto.',
    texture: { kind: 'icy', seed: 22, craters: 80, palette: ['#6b6862', '#a29e96', '#ccc8bf', '#e9e6df'] }
  },
  {
    id: 'makemake', name: 'Makemake', category: 'dwarf', type: 'Dwarf planet',
    diameter: 1430, mass: '≈ 0.0005 Earths', distance: '6.85 billion km from the Sun',
    temp: '−239 °C mean', day: '22.5 hours', year: '306 Earth years',
    color: '#cfa98a',
    fact: 'A reddish Kuiper Belt world with no detected atmosphere, named after the creator god of the Rapa Nui people.',
    texture: { kind: 'icy', seed: 23, craters: 60, palette: ['#6b4c3a', '#a8785a', '#cf9f7a', '#e7c3a2'] }
  },
  {
    id: 'theia', name: 'Theia', category: 'dwarf', type: 'Hypothetical protoplanet', hypothetical: true,
    diameter: 6100, mass: '≈ 0.1 Earths', distance: 'Near early Earth (hypothetical)',
    temp: 'Molten', day: 'Unknown', year: 'Unknown',
    color: '#b06a4f',
    fact: 'A Mars-sized protoplanet thought to have struck the young Earth about 4.5 billion years ago, forging the Moon.',
    texture: { kind: 'rocky', seed: 24, craters: 40, palette: ['#4a2418', '#8f442c', '#c16d4a', '#e0a077'] }
  },
  {
    id: 'sun', name: 'Sun', category: 'star', type: 'G-type main-sequence star',
    diameter: 1392700, mass: '333,000 Earths', distance: '149.6 million km from Earth',
    temp: '5,505 °C surface', day: '25 days (equator)', year: '230 million years around the galaxy',
    color: '#ff9f2e', star: { temp: 5778, cls: 'G2V' },
    fact: 'The Sun holds 99.86% of the Solar System’s mass. Every second it converts 600 million tonnes of hydrogen into helium.',
    atmosphere: { color: '#ffb347', intensity: 1.0 }
  },

  // ── Nearby stars ─────────────────────────────────────────────────
  {
    id: 'proxima', name: 'Proxima Centauri', category: 'star', type: 'Red dwarf',
    diameter: 214754, mass: '0.122 Suns', distance: '4.24 light-years away',
    temp: '2,769 °C surface', day: '≈ 90 Earth days', year: 'Orbits Alpha Centauri in ~550,000 years',
    color: '#ff7b54', star: { temp: 3042, cls: 'M5.5Ve' },
    fact: 'The nearest star to the Sun. Its violent flares would strip the atmosphere from most orbiting planets.',
    atmosphere: { color: '#ff6b45', intensity: 0.85 }
  },
  {
    id: 'alpha-cen-a', name: 'Alpha Centauri A', category: 'star', type: 'G-type main-sequence star',
    diameter: 1703830, mass: '1.1 Suns', distance: '4.37 light-years away',
    temp: '5,517 °C surface', day: '≈ 22 Earth days', year: 'Orbits companion B in ~79 years',
    color: '#fff3c4', star: { temp: 5790, cls: 'G2V' },
    fact: 'The Sun’s near-twin and the brighter member of the closest star system. It is slightly larger and hotter than our star.',
    atmosphere: { color: '#ffe9a8', intensity: 0.9 }
  },
  {
    id: 'alpha-cen-b', name: 'Alpha Centauri B', category: 'star', type: 'K-type main-sequence star',
    diameter: 1202178, mass: '0.907 Suns', distance: '4.37 light-years away',
    temp: '4,987 °C surface', day: '≈ 36 Earth days', year: 'Orbits companion A in ~79 years',
    color: '#ffd9a0', star: { temp: 5260, cls: 'K1V' },
    fact: 'The orange companion of Alpha Centauri A. The two stars orbit each other at roughly the distance of Uranus from the Sun.',
    atmosphere: { color: '#ffcf8a', intensity: 0.8 }
  },
  {
    id: 'sirius-b', name: 'Sirius B', category: 'star', type: 'White dwarf',
    diameter: 11699, mass: '1.02 Suns', distance: '8.6 light-years away',
    temp: '24,927 °C surface', day: 'Unknown', year: 'Orbits Sirius A in ~50 years',
    color: '#cfe8ff', star: { temp: 25200, cls: 'DA2' },
    fact: 'A dead star the size of Earth with the mass of the Sun. A teaspoon of its matter would weigh several tonnes.',
    atmosphere: { color: '#d8ecff', intensity: 0.7 }
  },
  {
    id: 'sirius-a', name: 'Sirius A', category: 'star', type: 'A-type main-sequence star',
    diameter: 2383000, mass: '2.06 Suns', distance: '8.6 light-years away',
    temp: '9,667 °C surface', day: 'Unknown', year: 'Orbits Sirius B in ~50 years',
    color: '#d7ecff', star: { temp: 9940, cls: 'A1V' },
    fact: 'The brightest star in Earth’s night sky. Its blue-white glare outshines the Sun 25 times over.',
    atmosphere: { color: '#d0e8ff', intensity: 1.0 }
  },
  {
    id: 'pollux', name: 'Pollux', category: 'star', type: 'Orange giant',
    diameter: 12255760, mass: '1.91 Suns', distance: '33.8 light-years away',
    temp: '4,393 °C surface', day: 'Unknown', year: 'Unknown',
    color: '#ffc978', star: { temp: 4666, cls: 'K0III' },
    fact: 'The nearest giant star to Earth, and the brighter of the Gemini twins. It hosts a confirmed exoplanet.',
    atmosphere: { color: '#ffbf6a', intensity: 0.85 }
  },
  {
    id: 'arcturus', name: 'Arcturus', category: 'star', type: 'Red giant',
    diameter: 35374580, mass: '1.08 Suns', distance: '36.7 light-years away',
    temp: '4,013 °C surface', day: 'Unknown', year: 'Unknown',
    color: '#ffb066', star: { temp: 4286, cls: 'K1.5III' },
    fact: 'A luminous orange giant racing through the galaxy. It is about 25 times wider than the Sun.',
    atmosphere: { color: '#ffa552', intensity: 0.85 }
  },
  {
    id: 'vega', name: 'Vega', category: 'star', type: 'A-type main-sequence star',
    diameter: 3286772, mass: '2.14 Suns', distance: '25 light-years away',
    temp: '9,327 °C surface', day: '≈ 12.5 hours', year: 'Unknown',
    color: '#cfe6ff', star: { temp: 9602, cls: 'A0V' },
    fact: 'Once the pole star, Vega spins so fast it bulges at the equator. It is surrounded by a dusty debris disc.',
    atmosphere: { color: '#cfe8ff', intensity: 1.0 }
  },

  // ── Giants and supergiants ────────────────────────────────────────
  {
    id: 'aldebaran', name: 'Aldebaran', category: 'giant', type: 'Orange giant',
    diameter: 61278800, mass: '1.16 Suns', distance: '65 light-years away',
    temp: '3,637 °C surface', day: 'Unknown', year: 'Unknown',
    color: '#ffb066', star: { temp: 3910, cls: 'K5III' },
    fact: 'The fiery eye of Taurus. Its name means “the follower” — it appears to follow the Pleiades across the sky.',
    atmosphere: { color: '#ffa64d', intensity: 0.8 }
  },
  {
    id: 'rigel', name: 'Rigel', category: 'giant', type: 'Blue supergiant',
    diameter: 109884030, mass: '21 Suns', distance: '860 light-years away',
    temp: '11,727 °C surface', day: 'Unknown', year: 'Unknown',
    color: '#a8c8ff', star: { temp: 12100, cls: 'B8Ia' },
    fact: 'A blue supergiant burning through its fuel at a furious rate. It is roughly 120,000 times more luminous than the Sun.',
    atmosphere: { color: '#a8ccff', intensity: 1.0 }
  },
  {
    id: 'deneb', name: 'Deneb', category: 'giant', type: 'Blue-white supergiant',
    diameter: 282718100, mass: '19 Suns', distance: '2,615 light-years away',
    temp: '8,252 °C surface', day: 'Unknown', year: 'Unknown',
    color: '#cfe0ff', star: { temp: 8525, cls: 'A2Ia' },
    fact: 'One of the most luminous stars visible to the naked eye — so bright it can be seen from thousands of light-years away.',
    atmosphere: { color: '#c8ddff', intensity: 1.0 }
  },
  {
    id: 'betelgeuse', name: 'Betelgeuse', category: 'giant', type: 'Red supergiant',
    diameter: 1064022800, mass: '16.5 Suns', distance: '642 light-years away',
    temp: '3,327 °C surface', day: 'Unknown', year: 'Unknown',
    color: '#ff7a45', star: { temp: 3600, cls: 'M1-2Ia' },
    fact: 'If placed at the Sun’s position, its surface would swallow Mercury, Venus, Earth and Mars. It will one day explode.',
    atmosphere: { color: '#ff6a35', intensity: 0.9 }
  },
  {
    id: 'vy-cma', name: 'VY Canis Majoris', category: 'giant', type: 'Red hypergiant',
    diameter: 1977634000, mass: '17 Suns', distance: '3,900 light-years away',
    temp: '3,217 °C surface', day: 'Unknown', year: 'Unknown',
    color: '#ff5f3a', star: { temp: 3490, cls: 'M3-4.5' },
    fact: 'A dying hypergiant shedding vast clouds of dust. Its size is so extreme that light takes hours to cross it.',
    atmosphere: { color: '#ff5530', intensity: 0.95 }
  },
  {
    id: 'uy-scuti', name: 'UY Scuti', category: 'giant', type: 'Red hypergiant',
    diameter: 2378731600, mass: '7–10 Suns', distance: '5,100 light-years away',
    temp: '3,092 °C surface', day: 'Unknown', year: 'Unknown',
    color: '#ff6b3d', star: { temp: 3365, cls: 'M4Ia' },
    fact: 'Long crowned the largest known star, it is so vast that a jet flying at 900 km/h would need nearly 1,000 years to circle it.',
    atmosphere: { color: '#ff5d2e', intensity: 0.95 }
  },
  {
    id: 'stephenson', name: 'Stephenson 2-18', category: 'giant', type: 'Red supergiant',
    diameter: 2994305000, mass: '15–18 Suns', distance: '19,000 light-years away',
    temp: '2,927 °C surface', day: 'Unknown', year: 'Unknown',
    color: '#ff4f2e', star: { temp: 3200, cls: 'M6' },
    fact: 'A contender for the largest star known by radius — around 2,150 times wider than the Sun, near the theoretical limit.',
    atmosphere: { color: '#ff4526', intensity: 1.0 }
  },
  {
    id: 'pistol', name: 'Pistol Star', category: 'giant', type: 'Luminous blue variable',
    diameter: 426166200, mass: '25 Suns', distance: '25,000 light-years away',
    temp: '11,727 °C surface', day: 'Unknown', year: 'Unknown',
    color: '#cfe4ff', star: { temp: 11800, cls: 'B5Iab' },
    fact: 'One of the most luminous stars in the Milky Way. It unleashes as much energy in seconds as the Sun does in a year.',
    atmosphere: { color: '#cfe6ff', intensity: 1.0 }
  },
  {
    id: 'woh-g64', name: 'WOH G64', category: 'giant', type: 'Red hypergiant',
    diameter: 2144758000, mass: '25 Suns', distance: '160,000 light-years away',
    temp: '2,927 °C surface', day: 'Unknown', year: 'Unknown',
    color: '#ff5a3c', star: { temp: 3200, cls: 'M5I' },
    fact: 'A dying hypergiant in the Large Magellanic Cloud, wrapped in a thick cocoon of dust. It is shedding its outer layers.',
    atmosphere: { color: '#ff5232', intensity: 0.95 }
  },
  {
    id: 'quasi-star', name: 'Quasi-star', category: 'giant', type: 'Hypothetical object', hypothetical: true,
    diameter: 2800000000, mass: '1,000–10,000 Suns', distance: 'Early universe (hypothetical)',
    temp: '≈ 10,000 °C surface', day: 'Unknown', year: 'Unknown',
    color: '#ff8a3d', star: { temp: 10000, cls: 'Hypothetical' },
    fact: 'A theoretical early-universe monster: a black hole wrapped in a colossal hydrogen envelope, glowing like a star.',
    atmosphere: { color: '#ff8438', intensity: 1.0 }
  },

  // ── Collections ──────────────────────────────────────────────────
  {
    id: 'top-exoplanets', name: 'Top 10 Exoplanets', category: 'collection', collection: 'exoplanets',
    type: 'Collection · 10 largest exoplanets',
    diameter: 964772, mass: '0.34–20 Jupiter masses', distance: '335–2,700 light-years',
    temp: '1,000–4,300 °C', day: '1.1–4.8 Earth days', year: '1.1–4.8 Earth days',
    color: '#e07a4f',
    fact: 'The largest known exoplanets are puffy hot Jupiters — worlds so close to their stars that their atmospheres balloon outward.',
    members: EXOPLANET_DATA.map(o => o.id)
  },
  {
    id: 'top-moons', name: 'Top 10 Moons', category: 'collection', collection: 'moons',
    type: 'Collection · 10 largest moons',
    diameter: 5268.2, mass: '0.04–2% of Earth', distance: 'Orbits Jupiter, Saturn, Uranus, Neptune & Earth',
    temp: '−235 to −139 °C', day: '1.8–16.7 Earth days', year: '1.8–16.7 Earth days',
    color: '#b9b6ae',
    fact: 'Jupiter and Saturn dominate the moon rankings, but Earth’s Moon still makes the top five — and Uranus and Neptune each contribute.',
    members: MOON_DATA.map(o => o.id)
  }
]

export const EXOPLANETS = EXOPLANET_DATA
export const MOONS = MOON_DATA
export const ALL_OBJECTS = [...BODIES, ...EXOPLANET_DATA, ...MOON_DATA]

export const BY_ID = new Map(ALL_OBJECTS.map(o => [o.id, o]))

export const COMPARE_SETS = {
  planets: {
    label: 'Planets',
    ids: ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune']
  },
  small: {
    label: 'Small worlds',
    ids: ['moon', 'ceres', 'pluto', 'eris', 'makemake', 'theia', 'vulcan']
  },
  moons: {
    label: 'Moons',
    ids: MOON_DATA.map(o => o.id)
  },
  stars: {
    label: 'Nearby stars',
    ids: ['sun', 'proxima', 'alpha-cen-a', 'alpha-cen-b', 'sirius-b', 'sirius-a', 'pollux', 'arcturus', 'vega']
  },
  giants: {
    label: 'Giants',
    ids: ['aldebaran', 'rigel', 'deneb', 'betelgeuse', 'vy-cma', 'uy-scuti', 'stephenson', 'pistol', 'woh-g64', 'quasi-star']
  },
  exoplanets: {
    label: 'Exoplanets',
    ids: EXOPLANET_DATA.map(o => o.id)
  }
}

export const CATALOG_TABS = [
  { id: 'all', label: 'All' },
  { id: 'planet', label: 'Planets' },
  { id: 'moon', label: 'Moons' },
  { id: 'dwarf', label: 'Dwarfs' },
  { id: 'star', label: 'Stars' },
  { id: 'giant', label: 'Giants' },
  { id: 'collection', label: 'Collections' }
]

export const DUEL_POOL = ALL_OBJECTS.filter(o => o.category !== 'collection')

export const TOUR_IDS = [
  'earth', 'moon', 'mars', 'jupiter', 'saturn', 'neptune', 'pluto',
  'sun', 'proxima', 'sirius-a', 'sirius-b', 'vega', 'pollux', 'arcturus',
  'aldebaran', 'rigel', 'deneb', 'betelgeuse', 'vy-cma', 'uy-scuti',
  'stephenson', 'woh-g64', 'quasi-star', 'top-exoplanets', 'top-moons'
]

export function formatDiameter(km) {
  if (km >= 1e9) return `${(km / 1e9).toFixed(2)} billion km`
  if (km >= 1e6) return `${(km / 1e6).toFixed(2)} million km`
  return `${Math.round(km).toLocaleString('en-US')} km`
}

export function diameterRatio(km) {
  const r = km / 12742
  if (r >= 1000) return `${Math.round(r).toLocaleString('en-US')}×`
  if (r >= 100) return `${r.toFixed(0)}×`
  if (r >= 10) return `${r.toFixed(1)}×`
  if (r >= 1) return `${r.toFixed(2)}×`
  return `${r.toFixed(3)}×`
}

export function getCompareObjects(key) {
  const set = COMPARE_SETS[key] || COMPARE_SETS.planets
  return set.ids.map(id => BY_ID.get(id)).filter(Boolean)
}
