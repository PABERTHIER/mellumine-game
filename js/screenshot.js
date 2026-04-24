/* js/screenshot.js — 🌌 Mellumine Shop 🌠
   Screenshot capture with boreal celestial frame + sparkles.
   IIFE attaching to global Game. */
;(function () {
  'use strict';

  var SHOP_NAME = '🌌 Mellumine Shop 🌠';

  var SCENE_LABELS = {
    shop: 'Boutique Boréale',
    forest: 'Forêt des Esprits',
    lake: 'Lac de Lune',
    portal: 'Portail des Astres'
  };

  /* ── Capture & frame ────────────────────────────────── */
  function takeScreenshot (gameCanvas) {
    if (!gameCanvas) return null;

    var pad = 60;
    var w = gameCanvas.width + pad * 2;
    var h = gameCanvas.height + pad * 2 + 60; // extra for caption

    var offscreen = document.createElement('canvas');
    offscreen.width = w;
    offscreen.height = h;
    var ctx = offscreen.getContext('2d');

    // Outer background gradient (boreal celestial)
    var bgGrad = ctx.createLinearGradient(0, 0, w, h);
    bgGrad.addColorStop(0, '#0a0820');
    bgGrad.addColorStop(0.5, '#1a1050');
    bgGrad.addColorStop(1, '#0a0820');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Sparkle accents (blue/purple hues)
    for (var i = 0; i < 30; i++) {
      var sx = Math.random() * w;
      var sy = Math.random() * h;
      var sr = Math.random() * 2 + 0.5;
      var hue = 200 + i * 25;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fillStyle = 'hsla(' + hue + ',70%,75%,' + (Math.random() * 0.6 + 0.2).toFixed(2) + ')';
      ctx.fill();
    }

    // Border
    ctx.strokeStyle = 'rgba(120,160,255,0.6)';
    ctx.lineWidth = 2;
    ctx.strokeRect(pad - 2, pad - 2, gameCanvas.width + 4, gameCanvas.height + 4);

    // Shadow behind game frame
    ctx.shadowColor = 'rgba(80,100,220,0.45)';
    ctx.shadowBlur = 30;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 4;

    // Game frame background
    ctx.fillStyle = '#050510';
    ctx.fillRect(pad, pad, gameCanvas.width, gameCanvas.height);

    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;

    // Render game frame fresh into a clean canvas.
    // This avoids canvas-taint issues entirely: we use drawing APIs rather
    // than copying a canvas that may have been flagged by the browser's
    // CORS/taint tracking (common with file:// or servers without CORS headers).
    var gameFrame = document.createElement('canvas');
    gameFrame.width  = gameCanvas.width;
    gameFrame.height = gameCanvas.height;

    if (Game.renderFrame) {
      // Temporarily redirect Game.ctx / Game.canvas so every drawing helper
      // (player, world, plushies, etc.) renders into our fresh canvas.
      var savedCtx    = Game.ctx;
      var savedCanvas = Game.canvas;
      Game.ctx    = gameFrame.getContext('2d');
      Game.canvas = gameFrame;
      Game.renderFrame();
      Game.ctx    = savedCtx;
      Game.canvas = savedCanvas;
    } else {
      // Fallback: direct copy (may fail if canvas is tainted)
      try { gameFrame.getContext('2d').drawImage(gameCanvas, 0, 0); } catch (_) {}
    }

    ctx.drawImage(gameFrame, pad, pad);

    // Caption area
    var captionY = pad + gameCanvas.height + 12;

    // Caption bg
    var capGrad = ctx.createLinearGradient(pad, captionY, w - pad, captionY + 50);
    capGrad.addColorStop(0, 'rgba(15,10,40,0.95)');
    capGrad.addColorStop(1, 'rgba(10,8,30,0.95)');
    ctx.fillStyle = capGrad;
    ctx.beginPath();
    ctx.roundRect(pad, captionY, gameCanvas.width, 48, 8);
    ctx.fill();

    // Title
    ctx.font = 'bold 15px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#D0E0FF';
    ctx.fillText(SHOP_NAME, w / 2, captionY + 20);

    // Subtitle (scene name)
    var sceneName = (Game.getCurrentScene ? Game.getCurrentScene() : null) || 'shop';
    var sceneLabel = SCENE_LABELS[sceneName] || sceneName;
    ctx.font = '11px "Segoe UI", sans-serif';
    ctx.fillStyle = 'rgba(180,200,255,0.75)';
    ctx.fillText(sceneLabel, w / 2, captionY + 38);

    try {
      return offscreen.toDataURL('image/png');
    } catch (e) {
      // Canvas is tainted — this happens when images are served without CORS
      // headers (typically file:// protocol). Serve the project via an HTTP
      // server (e.g. `python -m http.server`) to enable screenshots.
      console.warn('[Screenshot] toDataURL blocked (serve via HTTP to fix):', e);
      return null;
    }
  }

  /* ── Toast feedback ─────────────────────────────────── */
  var toastTimer = null;
  function showToast (msg) {
    var toast = document.getElementById('screenshot-toast');
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove('on'); }, 2200);
  }

  /* ── Download helper ────────────────────────────────── */
  function downloadScreenshot (gameCanvas) {
    var dataUrl = takeScreenshot(gameCanvas);
    if (!dataUrl) { showToast('❌ Lance via un serveur HTTP pour activer les captures'); return; }
    var a = document.createElement('a');
    a.href = dataUrl;
    a.download = 'mellumine-shop-' + Date.now() + '.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    showToast('📸 Capture enregistrée !');
  }

  /* ── Attach to Game ─────────────────────────────────── */
  Game.takeScreenshot  = takeScreenshot;
  Game.downloadScreenshot = downloadScreenshot;
  Game.SCREENSHOT_SCENE_LABELS = SCENE_LABELS;

  Game.initScreenshot = function() {
    const btn = document.getElementById('screenshot-btn');
    if (btn) btn.addEventListener('click', e => {
      e.stopPropagation();
      Game.downloadScreenshot(Game.canvas);
    });
  };
})();
