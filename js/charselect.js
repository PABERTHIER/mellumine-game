;(function() {
  'use strict';

  var STORAGE_KEY = 'chibi_selected_char';

  var CHARACTERS = [
    {
      id: 'mellumine',
      name: 'Mellumine',
      subtitle: 'Renarde Polaire des Astres',
      color: '#ff88b0',
      emoji: '🌟',
      spriteMode: 'individual',
      spriteFolder: 'images/sprites/mellumine/',
      previewImg: 'images/sprites/mellumine/idle_front.png'
    },
    {
      id: 'miel-crapouille',
      name: 'MielCrapouille',
      subtitle: 'Chat de l\'Aube et du Crépuscule',
      color: '#e87030',
      emoji: '🐈',
      spriteMode: 'individual',
      spriteFolder: 'images/sprites/miel-crapouille/',
      previewImg: 'images/sprites/miel-crapouille/idle_front.png'
    },
    {
      id: 'sol-hms',
      name: 'Sol_Hms',
      subtitle: 'Chat Phoenix',
      color: '#c07840',
      emoji: '🐦‍🔥',
      spriteMode: 'individual',
      spriteFolder: 'images/sprites/sol-hms/',
      previewImg: 'images/sprites/sol-hms/idle_front.png'
    }
  ];

  var selectedId = 'mellumine';

  function save() {
    try { localStorage.setItem(STORAGE_KEY, selectedId); } catch(_) {}
  }

  function load() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw && CHARACTERS.some(function(c) { return c.id === raw; })) {
        selectedId = raw;
        return true;
      }
    } catch(_) {}
    return false;
  }

  function getSelected() {
    return CHARACTERS.find(function(c) { return c.id === selectedId; }) || CHARACTERS[0];
  }

  function buildPreviewCanvas(char) {
    var cvs = document.createElement('canvas');
    cvs.width = 110; cvs.height = 145;
    cvs.className = 'cs-preview';
    var ctx2d = cvs.getContext('2d');

    function draw(img) {
      ctx2d.clearRect(0, 0, 110, 145);
      var sc = Math.min(110 / img.naturalWidth, 145 / img.naturalHeight);
      var dw = img.naturalWidth * sc, dh = img.naturalHeight * sc;
      ctx2d.drawImage(img, (110 - dw) / 2, (145 - dh) / 2, dw, dh);
    }

    var img = Game.loadImageSafe(char.previewImg, function() {
      if (img.naturalWidth) draw(img);
      else {
        ctx2d.fillStyle = char.color + '22';
        ctx2d.fillRect(0, 0, 110, 145);
        ctx2d.font = '48px serif';
        ctx2d.textAlign = 'center';
        ctx2d.textBaseline = 'middle';
        ctx2d.fillText(char.emoji, 55, 72);
      }
    });

    return cvs;
  }

  function show(onConfirm) {
    var existing = document.getElementById('cs-overlay');
    if (existing) existing.remove();

    var overlay = document.createElement('div');
    overlay.id = 'cs-overlay';

    var modal = document.createElement('div');
    modal.id = 'cs-modal';

    var title = document.createElement('h2');
    title.textContent = 'Choisis ton voyageur';
    modal.appendChild(title);

    var sub = document.createElement('p');
    sub.className = 'cs-subtitle';
    sub.textContent = 'Chaque voyageur a sa propre essence...';
    modal.appendChild(sub);

    var cards = document.createElement('div');
    cards.className = 'cs-cards';

    CHARACTERS.forEach(function(char) {
      var card = document.createElement('div');
      card.className = 'cs-card' + (char.id === selectedId ? ' selected' : '');
      card.style.setProperty('--cc', char.color);

      var wrap = document.createElement('div');
      wrap.className = 'cs-preview-wrap';
      wrap.appendChild(buildPreviewCanvas(char));
      card.appendChild(wrap);

      var nameEl = document.createElement('div');
      nameEl.className = 'cs-char-name';
      nameEl.textContent = char.name;
      card.appendChild(nameEl);

      var subEl = document.createElement('div');
      subEl.className = 'cs-char-sub';
      subEl.textContent = char.subtitle;
      card.appendChild(subEl);

      card.addEventListener('click', function() {
        selectedId = char.id;
        cards.querySelectorAll('.cs-card').forEach(function(c) { c.classList.remove('selected'); });
        card.classList.add('selected');
      });

      cards.appendChild(card);
    });

    modal.appendChild(cards);

    var btn = document.createElement('button');
    btn.id = 'cs-confirm';
    btn.textContent = "Commencer l'aventure \u2728";
    btn.addEventListener('click', function() {
      save();
      if (Game.CHAR_SPRS && Game.CHAR_SPRS[selectedId]) {
        Game.SPR = Game.CHAR_SPRS[selectedId];
      }
      overlay.classList.remove('visible');
      setTimeout(function() {
        overlay.remove();
        if (onConfirm) onConfirm();
      }, 250);
    });
    modal.appendChild(btn);

    overlay.appendChild(modal);
    document.body.appendChild(overlay);
    requestAnimationFrame(function() { overlay.classList.add('visible'); });
  }

  load();

  Game.CHARACTERS = CHARACTERS;
  Game.getSelectedCharacter = getSelected;
  Game.showCharSelect = show;

  Game.initCharSelect = function(onFirstLaunch) {
    var btn = document.getElementById('charselect-btn');
    if (btn) {
      btn.addEventListener('click', function(e) {
        e.stopPropagation();
        show(null);
      });
    }
    if (onFirstLaunch) {
      show(onFirstLaunch);
    }
  };
})();
