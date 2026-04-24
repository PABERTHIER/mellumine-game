// Inventory: purchased plushies + equippable accessories. Toggled with "I".
(function() {
  'use strict';

  var STORAGE_KEY = 'chibiShop.inventory.v2';

  var ACCESSORIES = [
    { id: 'hat',      emoji: '🎩', name: 'Chapeau sylvestre',    cost: 40,
      desc: "Un chapeau tressé en feuilles d'érable." },
    { id: 'halo',     emoji: '😇', name: 'Halo des Astres',      cost: 80,
      desc: 'Une auréole céleste offerte par les étoiles.' },
    { id: 'crown',    emoji: '👑', name: "Couronne d'Étoiles",   cost: 60,
      desc: 'Une couronne de constellations qui brille comme le ciel boréal.' },
    { id: 'wings',    emoji: '🦋', name: 'Ailes Boréales',       cost: 100,
      desc: "Des ailes iridescentes aux couleurs de l'aurore boréale." },
    { id: 'scarf',    emoji: '🧣', name: 'Écharpe Boréale',      cost: 50,
      desc: "Une écharpe aux couleurs de l'aurore, tissée par les esprits." },
    { id: 'aura',     emoji: '✨', name: 'Aura Cosmique',         cost: 150,
      desc: 'Un halo de lumière stellaire qui entoure le voyageur.' },
    { id: 'necklace', emoji: '🔮', name: "Collier d'Aria",       cost: 80,
      desc: "Le collier magique qui relie Aria à son voyageur. Débloque Aria !" }
  ];

  var state = {
    plushies: {},   // { plushId: quantity }
    owned: [],      // array of accessory ids owned
    equipped: null  // single accessory id currently worn
  };

  /* ── Persistence ────────────────────────────────────── */
  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        plushies: state.plushies,
        owned: state.owned,
        equipped: state.equipped
      }));
    } catch (_) {}
  }

  function load() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      var data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return;
      // Validate plushies map
      if (data.plushies && typeof data.plushies === 'object' && !Array.isArray(data.plushies)) {
        state.plushies = {};
        Object.keys(data.plushies).forEach(function(k) {
          var v = data.plushies[k];
          if (typeof v === 'number' && v > 0) state.plushies[k] = v;
        });
      }
      // Validate owned accessories
      var validIds = ACCESSORIES.map(function(a) { return a.id; });
      if (Array.isArray(data.owned)) {
        state.owned = data.owned.filter(function(id) { return validIds.indexOf(id) !== -1; });
      }
      // Validate equipped
      if (typeof data.equipped === 'string' && validIds.indexOf(data.equipped) !== -1 && state.owned.indexOf(data.equipped) !== -1) {
        state.equipped = data.equipped;
      } else {
        state.equipped = null;
      }
    } catch (_) {}
  }

  /* ── Helpers ────────────────────────────────────────── */
  function owns(id) {
    return state.owned.indexOf(id) !== -1;
  }

  function clearEl(el) {
    while (el.firstChild) el.removeChild(el.firstChild);
  }

  /* ── Rendering ──────────────────────────────────────── */
  function renderPlushies(container) {
    clearEl(container);
    var ids = Object.keys(state.plushies);
    if (!ids.length) {
      var empty = document.createElement('div');
      empty.className = 'inv-empty';
      empty.textContent = 'Aucune peluche encore. Collecte des gemmes et achète ta première !';
      container.appendChild(empty);
      return;
    }
    ids.forEach(function(id) {
      var qty = state.plushies[id];
      var p = Game.PLUSHIES.find(function(x) { return String(x.id) === String(id); });
      if (!p) return;
      var card = document.createElement('div');
      card.className = 'inv-card';

      var img = document.createElement('img');
      img.src = p.img; img.alt = p.name;

      var title = document.createElement('div');
      title.className = 'inv-card-title';
      title.textContent = p.name;

      var badge = document.createElement('div');
      badge.className = 'inv-qty';
      badge.textContent = '\u00d7' + qty;

      card.appendChild(img);
      card.appendChild(title);
      card.appendChild(badge);
      container.appendChild(card);
    });
  }

  function renderAccessories(container) {
    clearEl(container);
    ACCESSORIES.forEach(function(acc) {
      var isOwned    = owns(acc.id);
      var isEquipped = state.equipped === acc.id;

      var card = document.createElement('div');
      card.className = 'inv-card acc' + (isEquipped ? ' equipped-card' : '');

      var emojiEl = document.createElement('div');
      emojiEl.className = 'inv-emoji';
      emojiEl.textContent = acc.emoji;

      var title = document.createElement('div');
      title.className = 'inv-card-title';
      title.textContent = acc.name;

      var desc = document.createElement('div');
      desc.className = 'inv-desc';
      desc.textContent = acc.desc;

      var btn = document.createElement('button');
      btn.className = 'inv-btn';

      if (isEquipped) {
        btn.textContent = '\u2713 Équipé';
        btn.classList.add('equipped');
        btn.onclick = function() { state.equipped = null; save(); renderAll(); };
      } else if (isOwned) {
        btn.textContent = 'Équiper';
        btn.onclick = function() { state.equipped = acc.id; save(); renderAll(); };
      } else {
        var gems = Game.gemCount || 0;
        var canBuy = gems >= acc.cost;
        btn.textContent = canBuy
          ? 'Acheter (' + acc.cost + ' \u2b50)'
          : acc.cost + ' \u2b50 requis';
        btn.disabled = !canBuy;
        (function(accId, accCost) {
          btn.onclick = function() {
            if (!Game.spendGems || !Game.spendGems(accCost)) return;
            state.owned.push(accId);
            state.equipped = accId;
            save();
            if (accId === 'necklace' && Game.aria) {
              Game.aria.unlocked = true;
              Game.aria.visible  = true;
            }
            if (Game.playSound) Game.playSound('cart');
            renderAll();
          };
        })(acc.id, acc.cost);
      }

      card.appendChild(emojiEl);
      card.appendChild(title);
      card.appendChild(desc);
      card.appendChild(btn);
      container.appendChild(card);
    });
  }

  function renderAll() {
    var plushiesGrid = document.getElementById('inv-plushies');
    var accGrid      = document.getElementById('inv-accessories');
    if (plushiesGrid) renderPlushies(plushiesGrid);
    if (accGrid)      renderAccessories(accGrid);
  }

  /* ── Public API ─────────────────────────────────────── */
  Game.addPlushieToInventory = function(plushieId, qty) {
    state.plushies[plushieId] = (state.plushies[plushieId] || 0) + (qty || 1);
    save();
    renderAll();
  };

  Game.getEquippedAccessory = function() {
    return state.equipped;
  };

  Game.ownsAccessory = function(id) {
    return state.owned.indexOf(id) !== -1;
  };

  Game.toggleInventory = function() {
    var overlay = document.getElementById('inv-overlay');
    if (!overlay) return;
    var opening = !overlay.classList.contains('on');
    if (opening) renderAll();
    overlay.classList.toggle('on');
  };

  Game.closeInventory = function() {
    var overlay = document.getElementById('inv-overlay');
    if (overlay) overlay.classList.remove('on');
  };

  Game.renderInventoryUI = renderAll;

  Game.initInventory = function() {
    load();

    var overlay = document.getElementById('inv-overlay');
    if (overlay) {
      overlay.addEventListener('click', function(e) {
        if (e.target === overlay) Game.closeInventory();
      });
    }

    var closeBtn = document.getElementById('inv-close');
    if (closeBtn) closeBtn.addEventListener('click', Game.closeInventory);

    document.querySelectorAll('.inv-tab').forEach(function(tab) {
      tab.addEventListener('click', function() {
        document.querySelectorAll('.inv-tab').forEach(function(t) { t.classList.remove('active'); });
        document.querySelectorAll('.inv-panel').forEach(function(p) { p.classList.remove('active'); });
        tab.classList.add('active');
        var target = document.getElementById(tab.dataset.target);
        if (target) target.classList.add('active');
      });
    });

    renderAll();
  };
})();
