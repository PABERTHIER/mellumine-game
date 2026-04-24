/* js/customize.js — 🌌 Mellumine Shop 🌠
   Character customization: name, aura color, fur color.
   IIFE attaching to global Game. */
;(function () {
  'use strict';

  /* ── State ──────────────────────────────────────────── */
  const STORAGE_KEY = 'chibi_customize';

  const AURA_COLORS = [
    { id: 'rose',   name: 'Rose Boréal',  hex: '#ff88b0', hue: 340 },
    { id: 'cyan',   name: 'Cyan Étoilé',   hex: '#60e8ff', hue: 190 },
    { id: 'violet', name: 'Violet Cosmique', hex: '#c080ff', hue: 275 },
    { id: 'or',     name: 'Or Astral',     hex: '#ffd760', hue: 42 },
    { id: 'vert',   name: 'Émeraude',      hex: '#60ffb0', hue: 155 },
    { id: 'bleu',   name: 'Bleu Nuit',     hex: '#6090ff', hue: 225 }
  ];

  const FUR_COLORS = [
    { id: 'blanc',   name: 'Blanc boréal',   hex: '#f0ecff', hue: 260 },
    { id: 'bleu',    name: 'Bleu stellaire',  hex: '#b0d0ff', hue: 220 },
    { id: 'dore',    name: 'Or astral',       hex: '#ffe8b0', hue: 42 },
    { id: 'rose',    name: 'Rose pastel',     hex: '#ffb0d0', hue: 330 },
    { id: 'violet',  name: 'Violet cosmique', hex: '#d0b0ff', hue: 270 },
    { id: 'emerald', name: 'Émeraude',        hex: '#b0ffd8', hue: 145 }
  ];

  let state = {
    name: '',
    auraColorId: 'rose',
    furColorId: 'blanc'
  };

  /* ── Persistence ────────────────────────────────────── */
  function save () {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) {}
  }
  function load () {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      var parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        if (typeof parsed.name === 'string') state.name = parsed.name.slice(0, 20);
        if (typeof parsed.auraColorId === 'string' && AURA_COLORS.some(function(c) { return c.id === parsed.auraColorId; }))
          state.auraColorId = parsed.auraColorId;
        if (typeof parsed.furColorId === 'string' && FUR_COLORS.some(function(c) { return c.id === parsed.furColorId; }))
          state.furColorId = parsed.furColorId;
      }
      return true;
    } catch (_) { return false; }
  }

  /* ── Helpers ────────────────────────────────────────── */
  function getAuraColor () {
    return AURA_COLORS.find(c => c.id === state.auraColorId) || AURA_COLORS[0];
  }
  function getFurColor () {
    return FUR_COLORS.find(c => c.id === state.furColorId) || FUR_COLORS[0];
  }

  function applyThemeColor () {
    const c = getAuraColor();
    document.documentElement.style.setProperty('--theme-hue', c.hue);
    document.documentElement.style.setProperty('--theme-color', c.hex);
    if (Game.applySceneTint) Game.applySceneTint();
  }

  /* ── Render colour palettes ─────────────────────────── */
  function renderColorPalette (container, colors, currentId, onSelect) {
    if (!container) return;
    container.innerHTML = '';
    colors.forEach(function (c) {
      var swatch = document.createElement('button');
      swatch.type = 'button';
      swatch.className = 'swatch-btn' + (c.id === currentId ? ' active' : '');
      swatch.style.background = c.hex;
      swatch.title = c.name;
      swatch.setAttribute('data-id', c.id);
      swatch.addEventListener('click', function () { onSelect(c.id); });
      container.appendChild(swatch);
    });
  }

  function renderAuraPalette () {
    renderColorPalette(
      document.getElementById('custom-color-palette'),
      AURA_COLORS,
      state.auraColorId,
      function (id) {
        state.auraColorId = id;
        save();
        applyThemeColor();
        renderAuraPalette();
      }
    );
  }

  function renderFurPalette () {
    renderColorPalette(
      document.getElementById('custom-fur-palette'),
      FUR_COLORS,
      state.furColorId,
      function (id) {
        state.furColorId = id;
        save();
        renderFurPalette();
      }
    );
  }

  /* ── Modal open / close ─────────────────────────────── */
  function openModal () {
    var overlay = document.getElementById('custom-overlay');
    if (!overlay) return;
    var nameInput = document.getElementById('custom-name');
    if (nameInput) nameInput.value = state.name;
    renderAuraPalette();
    renderFurPalette();
    overlay.classList.add('on');
  }

  function closeModal () {
    var overlay = document.getElementById('custom-overlay');
    if (overlay) overlay.classList.remove('on');
    // Persist name on close
    var nameInput = document.getElementById('custom-name');
    if (nameInput) {
      state.name = nameInput.value.trim();
      save();
    }
  }

  function commitAndClose() {
    const input = document.getElementById('custom-name');
    if (input) state.name = input.value.trim().slice(0, 20);
    save();
    closeModal();
    if (Game.playSound) Game.playSound('chime');
  }

  Game.getChibiName = function() { return state.name || 'Voyageur'; };
  Game.getChibiColor = function() { return getAuraColor(); };

  // Draw a soft aura around the player using the accent color
  Game.drawChibiAura = function(x, y) {
    const { ctx, T } = Game;
    const col = getAuraColor();
    const pulse = 0.65 + 0.35 * Math.sin(T * 0.04);
    const r = 40 * pulse;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const gr = ctx.createRadialGradient(x, y - 15, 2, x, y - 15, r);
    gr.addColorStop(0, col.hex + '59');
    gr.addColorStop(1, 'transparent');
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.arc(x, y - 15, r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  };

  /* ── Attach to Game ─────────────────────────────────── */
  load();
  applyThemeColor();

  Game.getAuraColor = getAuraColor;
  Game.getFurColor  = getFurColor;
  Game.saveCustomize = save;
  Game.loadCustomize = load;
  Game.applyThemeColor = applyThemeColor;
  Game.openCustomModal = openModal;
  Game.closeCustomModal = closeModal;

  // Aliases expected by main.js and modal system
  Game.openCustomize = () => openModal();
  Game.closeCustomize = function() {
    closeModal();
  };

  Game.initCustomize = function() {
    const hadSaved = load();
    applyThemeColor();

    const overlay = document.getElementById('custom-overlay');
    const saveBtn = document.getElementById('custom-save');
    const skipBtn = document.getElementById('custom-skip');
    const closeBtn = document.getElementById('custom-close');
    const input = document.getElementById('custom-name');
    const btn = document.getElementById('customize-btn');

    if (btn) btn.addEventListener('click', e => {
      e.stopPropagation();
      openModal();
    });
    if (overlay) overlay.addEventListener('click', e => {
      if (e.target === overlay) closeModal();
    });
    if (saveBtn) saveBtn.addEventListener('click', commitAndClose);
    if (skipBtn) skipBtn.addEventListener('click', commitAndClose);
    if (closeBtn) closeBtn.addEventListener('click', () => closeModal());
    if (input) input.addEventListener('keydown', e => {
      if (e.key === 'Enter') commitAndClose();
    });

    openModal();
  };
})();
