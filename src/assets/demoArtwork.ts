/**
 * Self-contained offline fantasy SVG artwork for the built-in Demo Campaign.
 * Prevents broken external Unsplash URLs / CORB errors and guarantees 100% offline rendering.
 */
const toSvgDataUrl = (svg: string): string =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;

export const DEMO_BG_TAVERN = toSvgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900">
  <defs>
    <radialGradient id="hearth" cx="50%" cy="68%" r="55%">
      <stop offset="0%" stop-color="#f59e0b" stop-opacity="0.72"/>
      <stop offset="45%" stop-color="#92400e" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="#140c08" stop-opacity="1"/>
    </radialGradient>
    <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#2c1810"/>
      <stop offset="100%" stop-color="#120906"/>
    </linearGradient>
  </defs>
  <rect width="1600" height="900" fill="#180e0a"/>
  <rect width="1600" height="900" fill="url(#hearth)"/>
  <rect y="640" width="1600" height="260" fill="url(#floor)"/>
  <g fill="#26140c" opacity="0.88">
    <rect x="0" y="0" width="90" height="900"/>
    <rect x="1510" y="0" width="90" height="900"/>
    <rect x="0" y="0" width="1600" height="72"/>
    <polygon points="90,72 340,72 90,260"/>
    <polygon points="1510,72 1260,72 1510,260"/>
  </g>
  <path d="M620 640 V450 Q800 320 980 450 V640 Z" fill="#1c0d08" stroke="#78350f" stroke-width="10"/>
  <ellipse cx="800" cy="610" rx="115" ry="48" fill="#fb923c" opacity="0.65"/>
  <path d="M740 620 Q775 500 800 560 Q828 475 860 620 Z" fill="#fde047" opacity="0.85"/>
  <g fill="#451a03" opacity="0.75">
    <rect x="210" y="590" width="240" height="22" rx="6"/>
    <rect x="240" y="612" width="20" height="90"/>
    <rect x="400" y="612" width="20" height="90"/>
    <rect x="1150" y="590" width="240" height="22" rx="6"/>
    <rect x="1180" y="612" width="20" height="90"/>
    <rect x="1340" y="612" width="20" height="90"/>
  </g>
  <circle cx="430" cy="210" r="24" fill="#fde68a" opacity="0.85"/>
  <circle cx="430" cy="210" r="80" fill="#f59e0b" opacity="0.18"/>
  <circle cx="1170" cy="210" r="24" fill="#fde68a" opacity="0.85"/>
  <circle cx="1170" cy="210" r="80" fill="#f59e0b" opacity="0.18"/>
</svg>
`);

export const DEMO_BG_FOREST = toSvgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#0b1026"/>
      <stop offset="55%" stop-color="#1e1b4b"/>
      <stop offset="100%" stop-color="#0f172a"/>
    </linearGradient>
    <radialGradient id="moon" cx="52%" cy="28%" r="36%">
      <stop offset="0%" stop-color="#c4b5fd" stop-opacity="0.6"/>
      <stop offset="45%" stop-color="#6366f1" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#0f172a" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1600" height="900" fill="url(#sky)"/>
  <rect width="1600" height="900" fill="url(#moon)"/>
  <circle cx="830" cy="235" r="78" fill="#ede9fe" opacity="0.88"/>
  <g fill="#0c1326" opacity="0.72">
    <polygon points="120,760 220,240 320,760"/>
    <polygon points="340,760 460,290 580,760"/>
    <polygon points="1030,760 1150,270 1270,760"/>
    <polygon points="1260,760 1390,220 1520,760"/>
  </g>
  <g fill="#060a14">
    <polygon points="-40,900 110,160 260,900"/>
    <polygon points="210,900 350,330 490,900"/>
    <polygon points="1120,900 1260,310 1400,900"/>
    <polygon points="1340,900 1490,150 1640,900"/>
    <rect y="710" width="1600" height="190"/>
  </g>
  <path d="M670 900 Q790 770 815 690 Q845 770 960 900 Z" fill="#1e293b" opacity="0.6"/>
  <g fill="#a78bfa" opacity="0.8">
    <circle cx="540" cy="590" r="5"/>
    <circle cx="660" cy="520" r="4"/>
    <circle cx="940" cy="540" r="5"/>
    <circle cx="1050" cy="610" r="4"/>
    <circle cx="780" cy="460" r="3"/>
  </g>
</svg>
`);

export const DEMO_BG_STORM_RUINS = toSvgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900">
  <defs>
    <linearGradient id="storm" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#070d19"/>
      <stop offset="50%" stop-color="#172554"/>
      <stop offset="100%" stop-color="#090d16"/>
    </linearGradient>
    <radialGradient id="flash" cx="65%" cy="22%" r="40%">
      <stop offset="0%" stop-color="#93c5fd" stop-opacity="0.55"/>
      <stop offset="100%" stop-color="#0f172a" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1600" height="900" fill="url(#storm)"/>
  <rect width="1600" height="900" fill="url(#flash)"/>
  <polyline points="1040,0 980,170 1030,190 940,390" fill="none" stroke="#dbeafe" stroke-width="5" opacity="0.8"/>
  <path d="M0 720 Q420 560 800 650 Q1200 540 1600 710 L1600 900 L0 900 Z" fill="#0f172a"/>
  <g fill="#1e293b" stroke="#334155" stroke-width="4">
    <polygon points="620,680 650,230 760,260 830,180 940,290 965,680"/>
    <rect x="330" y="450" width="90" height="230"/>
    <rect x="1160" y="490" width="110" height="200"/>
  </g>
  <rect x="755" y="470" width="90" height="210" rx="45" fill="#020617"/>
  <circle cx="800" cy="360" r="22" fill="#38bdf8" opacity="0.55"/>
</svg>
`);

export const DEMO_BG_DRAGON_LAIR = toSvgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900">
  <defs>
    <radialGradient id="magma" cx="50%" cy="76%" r="60%">
      <stop offset="0%" stop-color="#f97316" stop-opacity="0.88"/>
      <stop offset="40%" stop-color="#991b1b" stop-opacity="0.58"/>
      <stop offset="100%" stop-color="#120507" stop-opacity="1"/>
    </radialGradient>
  </defs>
  <rect width="1600" height="900" fill="#120507"/>
  <rect width="1600" height="900" fill="url(#magma)"/>
  <path d="M0 0 L1600 0 L1600 220 L1410 130 L1240 240 L1020 110 L810 210 L580 120 L340 230 L150 130 L0 210 Z" fill="#090305"/>
  <path d="M0 740 Q320 620 610 730 Q840 600 1120 730 Q1380 650 1600 760 L1600 900 L0 900 Z" fill="#1c0809"/>
  <ellipse cx="800" cy="760" rx="280" ry="62" fill="#f59e0b" opacity="0.32"/>
  <path d="M560 760 Q720 665 820 715 Q920 655 1040 760 Z" fill="#fbbf24" opacity="0.35"/>
</svg>
`);

const makePortrait = (opts: {
  bg1: string;
  bg2: string;
  accent: string;
  cloak: string;
  initials: string;
  rune: string;
}) =>
  toSvgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 520">
  <defs>
    <linearGradient id="pbg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${opts.bg1}"/>
      <stop offset="100%" stop-color="${opts.bg2}"/>
    </linearGradient>
    <radialGradient id="halo" cx="50%" cy="32%" r="48%">
      <stop offset="0%" stop-color="${opts.accent}" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="${opts.bg2}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="400" height="520" rx="24" fill="url(#pbg)"/>
  <rect width="400" height="520" rx="24" fill="url(#halo)"/>
  <circle cx="200" cy="175" r="96" fill="none" stroke="${opts.accent}" stroke-width="2.5" opacity="0.45"/>
  <path d="M68 520 Q95 330 200 320 Q305 330 332 520 Z" fill="${opts.cloak}"/>
  <circle cx="200" cy="185" r="68" fill="#1e293b" stroke="${opts.accent}" stroke-width="4"/>
  <text x="200" y="205" text-anchor="middle" fill="#f8fafc" font-family="Georgia, serif" font-size="56" font-weight="700">${opts.initials}</text>
  <text x="200" y="425" text-anchor="middle" fill="${opts.accent}" font-family="Georgia, serif" font-size="38" opacity="0.85">${opts.rune}</text>
</svg>
`);

export const DEMO_AVATAR_ELDRIN = makePortrait({
  bg1: '#064e3b',
  bg2: '#051a14',
  accent: '#34d399',
  cloak: '#0f2f24',
  initials: 'ES',
  rune: '✦',
});

export const DEMO_AVATAR_ELDRIN_ALERT = makePortrait({
  bg1: '#065f46',
  bg2: '#0b1120',
  accent: '#fbbf24',
  cloak: '#14332a',
  initials: 'ES',
  rune: '⚔',
});

export const DEMO_AVATAR_MORWEN = makePortrait({
  bg1: '#4c1d95',
  bg2: '#130724',
  accent: '#f472b6',
  cloak: '#2e1065',
  initials: 'MF',
  rune: '✧',
});

export const DEMO_AVATAR_MORWEN_CAST = makePortrait({
  bg1: '#7f1d1d',
  bg2: '#1e1b4b',
  accent: '#fb923c',
  cloak: '#3b0764',
  initials: 'MF',
  rune: '🔥',
});

export const DEMO_AVATAR_THORIN = makePortrait({
  bg1: '#334155',
  bg2: '#0f172a',
  accent: '#f59e0b',
  cloak: '#1e293b',
  initials: 'BR',
  rune: '🛡',
});

export const DEMO_AVATAR_TAVERNO = makePortrait({
  bg1: '#78350f',
  bg2: '#1c0f08',
  accent: '#fbbf24',
  cloak: '#451a03',
  initials: 'GT',
  rune: '🍺',
});

export const DEMO_AVATAR_DRAGON = makePortrait({
  bg1: '#7f1d1d',
  bg2: '#140406',
  accent: '#ef4444',
  cloak: '#450a0a',
  initials: 'VD',
  rune: '🐉',
});

export const DEMO_AVATAR_GOBLIN = makePortrait({
  bg1: '#365314',
  bg2: '#0f1a08',
  accent: '#a3e635',
  cloak: '#1a2e05',
  initials: 'GB',
  rune: '🗡',
});

export const DEMO_AVATAR_CULTIST = makePortrait({
  bg1: '#581c87',
  bg2: '#14081f',
  accent: '#c084fc',
  cloak: '#2e1065',
  initials: 'AC',
  rune: '☽',
});
