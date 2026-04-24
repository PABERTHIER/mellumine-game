// Game configuration and shared state — Mellumine Lore Edition
'use strict';

const Game = {
  W: 800, H: 480,
  FLOOR_Y: 480 * 0.63,
  SPEED: 3.4, REACH: 72, GRAVITY: 0.6, JUMP_VELOCITY: -9,
  BODY_H: 140,
  WALK_SCALE: 140 / 235, IDLE_SCALE: 140 / 446, JUMP_SCALE: 140 / 340,
  FEET_PX: { walk: 242, idle: 454, jump: 340 },
  PARALLAX_SPEEDS: [0.05, 0.12, 0.25, 0.4],

  T: 0, dt: 1, nearby: null, cartCount: 0, currentQty: 1, activePlushie: null,
  camX: 0, camY: 0, keys: {}, particles: [], foxFires: [],

  player: {
    x: 400, y: 400, left: false, facing: 'front',
    state: 'idle', frame: 0,
    jumpY: 0, jumpVel: 0, jumping: false
  },

  // ── Mellumine Lore Theme ──
  MEL: {
    name: 'Mellumine',
    title: 'Renarde Polaire des Astres',
    subtitle: 'Boreal Fox — Esprit céleste venu des étoiles',
    mascot: 'Aria',
    colors: {
      boreal: '#78dcff', cosmic: '#b68cff', starlight: '#fff8e0',
      aurora: '#60ffb0', deep: '#0a0420', portal: '#a040ff',
      fox: '#e8e0ff'
    }
  },

  // Star / constellation system
  starCount: 0, totalStars: 42, loreLevel: 0,

  // Constellation fox pattern (relative 0-1 coords)
  constellation: [
    {x:0.42,y:0.12},{x:0.44,y:0.10},{x:0.46,y:0.11},{x:0.43,y:0.14},{x:0.45,y:0.13},
    {x:0.40,y:0.08},{x:0.42,y:0.09},{x:0.48,y:0.08},{x:0.46,y:0.09},
    {x:0.47,y:0.16},{x:0.49,y:0.17},{x:0.51,y:0.18},{x:0.53,y:0.19},{x:0.55,y:0.20},
    {x:0.57,y:0.19},{x:0.59,y:0.17},{x:0.61,y:0.15},{x:0.62,y:0.13},{x:0.63,y:0.12},
    {x:0.48,y:0.21},{x:0.52,y:0.21},{x:0.50,y:0.22},{x:0.54,y:0.22},
    {x:0.38,y:0.06},{x:0.64,y:0.10},{x:0.50,y:0.24},{x:0.35,y:0.15},{x:0.65,y:0.18},
    {x:0.30,y:0.10},{x:0.68,y:0.08},{x:0.70,y:0.14},{x:0.28,y:0.18},{x:0.72,y:0.20},
    {x:0.33,y:0.22},{x:0.67,y:0.22},{x:0.55,y:0.06},{x:0.45,y:0.25},{x:0.60,y:0.25},
    {x:0.75,y:0.12},{x:0.25,y:0.12},{x:0.40,y:0.25},{x:0.50,y:0.16}
  ].map(s => ({ ...s, lit: false })),

  ctx: null, canvas: null, SPR: {}, SELL_IMGS: {},
  PX_LAYERS: [], fireflies: [], leaves: []
};

// Shared image loader — fetches as blob to keep canvas untainted (screenshots).
// Falls back to raw path on fetch failure (e.g. file:// protocol).
// Calls URL.revokeObjectURL after load to avoid memory leaks.
Game.loadImageSafe = function(path, onDone) {
  const img = new Image();
  const apply = function(src, isBlob) {
    img.addEventListener('load', function() {
      if (isBlob) URL.revokeObjectURL(src);
      onDone();
    });
    img.addEventListener('error', function() {
      if (isBlob) URL.revokeObjectURL(src);
      onDone();
    });
    img.src = src;
  };
  fetch(path)
    .then(function(r) { if (!r.ok) throw new Error(r.status); return r.blob(); })
    .then(function(blob) { apply(URL.createObjectURL(blob), true); })
    .catch(function() { apply(path, false); });
  return img;
};

// Product catalog — Mellumine Lore Edition
Game.PLUSHIES = [
  { id:1, x:200, y:333, name:'Peluche Voltali', badge:'Édition Originale', price:29.99,
    img:'images/sell/1.webp', gemCost: 30,
    desc:'La peluche mesure 25cm environ et a été réalisée avec du tissus Minky Kullaloo jaune, ainsi qu\'un tissus effet "fourrure blanche". La peluche est rembourrée avec du rembourrage anti acarien, ainsi qu\'un rembourrage ouate. Pour la broderie, elle est réalisée avec ma machine à broder et du fil New Brothread.',
    specs:[{l:'Matériau',v:'Peluche premium'},{l:'Taille',v:'25 cm'},{l:'Poids',v:'180 g'},{l:'Stock',v:'15 restants'}],
    glowCol:'rgba(120,220,255,0.55)', pedCol:'#4068a0' },
  { id:2, x:400, y:333, name:'Petite peluche chat rose', badge:'Édition Limitée', price:44.99,
    img:'images/sell/4.jpg', gemCost: 60,
    desc:'Cette peluche est réalisée avec du tissu minky Shannon Minky Cuddle et du fils spéciale broderie New Brothread.',
    specs:[{l:'Type',v:'Acrylique holo'},{l:'Taille',v:'15 cm'},{l:'Brillance',v:'Holographique'},{l:'Stock',v:'8 restants'}],
    glowCol:'rgba(180,120,255,0.55)', pedCol:'#6040a0' },
  { id:3, x:600, y:333, name:'Peluche flocon bleu', badge:'Édition Collector', price:59.99,
    img:'images/sell/6.png', gemCost: 100,
    desc:'Cette peluche est réalisée avec du tissu minky Kullaloo et du fils spéciale broderie New Brothread.',
    specs:[{l:'Contenu',v:'Coffret complet'},{l:'Taille',v:'30 cm'},{l:'Socle',v:'LED aurore'},{l:'Stock',v:'3 restants'}],
    glowCol:'rgba(255,230,100,0.55)', pedCol:'#a08020' }
];

Game.lighten = function(hex, amt) {
  const r = parseInt(hex.slice(1,3), 16);
  const g = parseInt(hex.slice(3,5), 16);
  const b = parseInt(hex.slice(5,7), 16);
  return `rgb(${Math.min(255,r+amt)},${Math.min(255,g+amt)},${Math.min(255,b+amt)})`;
};

// Light up next constellation star (called on purchase)
Game.lightConstellationStar = function() {
  const next = Game.constellation.find(function(s) { return !s.lit; });
  if (next) { next.lit = true; Game.starCount++; }
  // Unlock Aria at 5 stars
  if (Game.starCount >= 5 && Game.aria && !Game.aria.unlocked) {
    Game.aria.unlocked = true;
    Game.aria.visible = true;
  }
};
