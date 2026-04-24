// Local leaderboard: tracks each chibi (by name) across runs, persisted in localStorage
(function() {
  'use strict';
  const STORAGE_KEY = 'chibiShop.leaderboard.v1';
  const MAX_ENTRIES = 50;
  const DISPLAY_N = 10;

  let entries = [];

  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(entries)); }
    catch (e) { /* unavailable */ }
  }

  function load() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) { entries = []; return; }
      var parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) { entries = []; return; }
      // Validate each entry
      entries = parsed.filter(function(e) {
        return e && typeof e.name === 'string' && e.name.length <= 20
          && Number.isFinite(e.plushies) && e.plushies >= 0 && e.plushies <= 100000
          && Number.isFinite(e.lastSeen) && e.lastSeen > 0;
      }).slice(0, MAX_ENTRIES);
    } catch (e) { entries = []; }
  }

  function sorted() {
    return [...entries].sort((a, b) =>
      b.plushies - a.plushies || b.lastSeen - a.lastSeen
    );
  }

  function upsert(name, plushieDelta) {
    if (!name) return;
    const existing = entries.find(e => e.name === name);
    if (existing) {
      existing.plushies = (existing.plushies || 0) + plushieDelta;
      existing.lastSeen = Date.now();
    } else {
      entries.push({ name, plushies: plushieDelta, lastSeen: Date.now() });
      // Keep storage bounded
      if (entries.length > MAX_ENTRIES) {
        entries = sorted().slice(0, MAX_ENTRIES);
      }
    }
    save();
  }

  function medal(rank) {
    return rank === 0 ? '🥇' : rank === 1 ? '🥈' : rank === 2 ? '🥉' : `#${rank + 1}`;
  }

  function renderList(container) {
    container.textContent = '';
    const current = Game.getChibiName ? Game.getChibiName() : null;
    const ranked = sorted().slice(0, DISPLAY_N);

    if (ranked.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'lb-empty';
      empty.textContent = 'Pas encore de classement. Achète ta première peluche !';
      container.appendChild(empty);
      return;
    }

    ranked.forEach((entry, i) => {
      const row = document.createElement('div');
      row.className = 'lb-row';
      if (entry.name === current) row.classList.add('lb-self');

      const rank = document.createElement('span');
      rank.className = 'lb-rank'; rank.textContent = medal(i);

      const name = document.createElement('span');
      name.className = 'lb-name'; name.textContent = entry.name;

      const count = document.createElement('span');
      count.className = 'lb-score'; count.textContent = `${entry.plushies} 🧸`;
      // Badge "Voyageur des Astres" for 10+ plushies
      if (entry.plushies >= 10) {
        const badge = document.createElement('span');
        badge.className = 'lb-badge'; badge.textContent = '🌟 Voyageur des Astres';
        row.appendChild(rank); row.appendChild(name); row.appendChild(count); row.appendChild(badge);
      } else {
        row.appendChild(rank); row.appendChild(name); row.appendChild(count);
      }
      container.appendChild(row);
    });
  }

  function openModal() {
    const overlay = document.getElementById('lb-overlay');
    const list = document.getElementById('lb-list');
    if (!overlay || !list) return;
    renderList(list);
    overlay.classList.add('on');
  }

  function closeModal() {
    const overlay = document.getElementById('lb-overlay');
    if (overlay) overlay.classList.remove('on');
  }

  Game.recordPurchase = function(qty) {
    const name = Game.getChibiName ? Game.getChibiName() : null;
    if (!name) return;
    upsert(name, qty);
    // If the modal is open, refresh
    const overlay = document.getElementById('lb-overlay');
    if (overlay && overlay.classList.contains('on')) {
      renderList(document.getElementById('lb-list'));
    }
  };

  Game.openLeaderboard = openModal;
  Game.closeLeaderboard = closeModal;

  Game.initLeaderboard = function() {
    load();
    const btn = document.getElementById('leaderboard-btn');
    const overlay = document.getElementById('lb-overlay');
    const close = document.getElementById('lb-close');

    if (btn) btn.addEventListener('click', e => { e.stopPropagation(); openModal(); });
    if (close) close.addEventListener('click', closeModal);
    if (overlay) overlay.addEventListener('click', e => {
      if (e.target === overlay) closeModal();
    });
  };
})();
