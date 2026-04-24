/* js/loading.js — 🌌 Mellumine Shop 🌠
   Cinematic loading screen with fox silhouette, stars, and text.
   IIFE attaching to global Game. */
;(function () {
  'use strict';

  var canvas, ctx, W, H;
  var running = false;
  var progress = 0;
  var allLoaded = false;
  var fadeOutStart = 0;
  var FADE_OUT_MS = 900;
  var MIN_DISPLAY_S = 5;   // let the full text animation play
  var MAX_DISPLAY_S = 8;
  var startTime = 0;
  var stars = [];
  var foxDots = [];
  var foxY = -200;
  var foxTargetY = 0;
  var textPhase = 0;       // 0=none, 1=first line, 2=title
  var walkX = 0;
  var walkDir = 1;
  var _onDone = null;  // callback when loading completes

  /* ── Star field ─────────────────────────────────────── */
  function initStars () {
    stars = [];
    for (var i = 0; i < 120; i++) {
      stars.push({
        x: Math.random() * W,
        y: Math.random() * H,
        r: Math.random() * 1.8 + 0.3,
        twinkleSpeed: Math.random() * 2 + 1,
        twinkleOffset: Math.random() * Math.PI * 2,
        brightness: Math.random() * 0.5 + 0.5
      });
    }
  }

  /* ── Fox silhouette (procedural fox head from dots) ── */
  function initFoxDots () {
    foxDots = [];
    var cx = 0, cy = 0, s = 1;
    // Fox head outline: simple connected points
    // Ears
    foxDots.push({ dx: -22 * s, dy: -30 * s });  // left ear tip
    foxDots.push({ dx: -12 * s, dy: -15 * s });  // left ear inner
    foxDots.push({ dx: -16 * s, dy: -10 * s });  // between ears left
    foxDots.push({ dx: 0,     dy: -18 * s });    // top center dip
    foxDots.push({ dx: 16 * s,  dy: -10 * s });  // between ears right
    foxDots.push({ dx: 12 * s,  dy: -15 * s });  // right ear inner
    foxDots.push({ dx: 22 * s,  dy: -30 * s });  // right ear tip
    // Right side of head
    foxDots.push({ dx: 24 * s,  dy: -5 * s });
    foxDots.push({ dx: 20 * s,  dy: 5 * s });
    // Cheek
    foxDots.push({ dx: 22 * s,  dy: 10 * s });
    foxDots.push({ dx: 15 * s,  dy: 14 * s });
    // Chin
    foxDots.push({ dx: 6 * s,   dy: 18 * s });
    foxDots.push({ dx: 0,       dy: 20 * s });
    foxDots.push({ dx: -6 * s,  dy: 18 * s });
    // Left cheek
    foxDots.push({ dx: -15 * s, dy: 14 * s });
    foxDots.push({ dx: -22 * s, dy: 10 * s });
    foxDots.push({ dx: -20 * s, dy: 5 * s });
    foxDots.push({ dx: -24 * s, dy: -5 * s });
    // Eyes (small extra dots)
    foxDots.push({ dx: -8 * s, dy: -2 * s, eye: true });
    foxDots.push({ dx: 8 * s,  dy: -2 * s, eye: true });
    // Nose
    foxDots.push({ dx: 0, dy: 10 * s, nose: true });
  }

  /* ── Drawing helpers ────────────────────────────────── */
  function drawBackground (t) {
    var grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#050510');
    grad.addColorStop(0.4, '#0c0825');
    grad.addColorStop(0.7, '#150e35');
    grad.addColorStop(1, '#0a0820');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  }

  function drawStars (t) {
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var alpha = s.brightness * (0.5 + 0.5 * Math.sin(t * s.twinkleSpeed + s.twinkleOffset));
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(200,210,255,' + alpha.toFixed(2) + ')';
      ctx.fill();
    }
  }

  function drawFox (t) {
    var cx = W / 2;
    var cy = foxY;
    var scale = 2.2;

    // Glow behind fox
    var glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, 80 * scale);
    glow.addColorStop(0, 'rgba(160,130,255,0.25)');
    glow.addColorStop(0.5, 'rgba(100,80,200,0.08)');
    glow.addColorStop(1, 'rgba(60,40,160,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - 100 * scale, cy - 80 * scale, 200 * scale, 160 * scale);

    // Draw connecting lines
    ctx.strokeStyle = 'rgba(200,180,255,0.4)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (var i = 0; i < foxDots.length; i++) {
      var d = foxDots[i];
      var px = cx + d.dx * scale;
      var py = cy + d.dy * scale;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();

    // Draw dots
    for (var i = 0; i < foxDots.length; i++) {
      var d = foxDots[i];
      var px = cx + d.dx * scale;
      var py = cy + d.dy * scale;
      var r = d.eye ? 2.5 : d.nose ? 3 : 2;
      var alpha = 0.6 + 0.4 * Math.sin(t * 3 + i * 0.5);

      if (d.eye) {
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,200,255,' + alpha.toFixed(2) + ')';
        ctx.fill();
      } else if (d.nose) {
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,180,220,' + alpha.toFixed(2) + ')';
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(180,170,255,' + alpha.toFixed(2) + ')';
        ctx.fill();
        // Tiny glow
        ctx.beginPath();
        ctx.arc(px, py, r + 2, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(140,120,255,' + (alpha * 0.2).toFixed(2) + ')';
        ctx.fill();
      }
    }
  }

  function drawText (t) {
    var elapsed = (Date.now() - startTime) / 1000;

    // Phase 1: first line at 1.5s
    if (elapsed > 1.5) {
      var a1 = Math.min(1, (elapsed - 1.5) / 1.5);
      ctx.save();
      ctx.globalAlpha = a1;
      ctx.font = '18px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#c0b8e8';
      ctx.fillText("D'un monde d'étoiles, elle est venue...", W / 2, H * 0.72);
      ctx.restore();
    }

    // Phase 2: title at 3s
    if (elapsed > 3) {
      var a2 = Math.min(1, (elapsed - 3) / 1.5);
      ctx.save();
      ctx.globalAlpha = a2;
      ctx.font = 'bold 22px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      // Gradient fill
      var tg = ctx.createLinearGradient(W / 2 - 160, 0, W / 2 + 160, 0);
      tg.addColorStop(0, '#b0a0ff');
      tg.addColorStop(0.5, '#d0c0ff');
      tg.addColorStop(1, '#a0c0ff');
      ctx.fillStyle = tg;
      ctx.fillText('🌟 Mellumine Shop 🌠', W / 2, H * 0.78);
      ctx.restore();
    }
  }

  function drawProgressBar () {
    var barW = 280;
    var barH = 6;
    var bx = (W - barW) / 2;
    var by = H * 0.86;

    // Background
    ctx.fillStyle = 'rgba(40,30,80,0.6)';
    ctx.beginPath();
    ctx.roundRect(bx, by, barW, barH, 3);
    ctx.fill();

    // Fill
    var fillW = barW * Math.min(1, progress);
    if (fillW > 0) {
      var pg = ctx.createLinearGradient(bx, 0, bx + barW, 0);
      pg.addColorStop(0, '#6040c0');
      pg.addColorStop(0.5, '#8060e0');
      pg.addColorStop(1, '#4060c0');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.roundRect(bx, by, fillW, barH, 3);
      ctx.fill();
    }

    // Label
    ctx.font = '12px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(160,150,210,0.7)';
    ctx.fillText('Les esprits se réveillent...', W / 2, by + 22);
  }

  /* Walking chibi at bottom */
  let lastFrameTime = 0;
  function drawWalkingChibi (t) {
    const now = Date.now();
    const frameDt = lastFrameTime > 0 ? Math.min(50, now - lastFrameTime) / 16.667 : 1;
    lastFrameTime = now;

    walkX += walkDir * 0.8 * frameDt;
    if (walkX > W + 30) { walkX = W + 30; walkDir = -1; }
    if (walkX < -30) { walkX = -30; walkDir = 1; }

    var cy = H - 35;
    var cx = walkX;
    var bob = Math.sin(t * 6) * 2;
    var legSwing = Math.sin(t * 8) * 4;

    ctx.save();
    ctx.translate(cx, cy + bob);
    ctx.scale(0.6, 0.6);

    // Body
    ctx.fillStyle = '#c0b0e8';
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Head
    ctx.fillStyle = '#d0c0f0';
    ctx.beginPath();
    ctx.arc(0, -16, 9, 0, Math.PI * 2);
    ctx.fill();

    // Legs
    ctx.strokeStyle = '#a090d0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-4, 10); ctx.lineTo(-4 + legSwing, 22);
    ctx.moveTo(4, 10);  ctx.lineTo(4 - legSwing, 22);
    ctx.stroke();

    // Eyes
    ctx.fillStyle = '#403080';
    ctx.beginPath();
    ctx.arc(-3, -17, 1.5, 0, Math.PI * 2);
    ctx.arc(3, -17, 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /* ── Main loop ──────────────────────────────────────── */
  function frame () {
    if (!running) return;

    var t = (Date.now() - startTime) / 1000;

    // Fox falls to center
    if (foxY < foxTargetY) {
      foxY += (foxTargetY - foxY) * 0.02;
      if (Math.abs(foxY - foxTargetY) < 0.5) foxY = foxTargetY;
    }

    drawBackground(t);
    drawStars(t);
    drawFox(t);
    drawText(t);
    drawProgressBar();
    drawWalkingChibi(t);

    // Start fade-out when ready (minimum display time for full animation)
    if (!fadeOutStart && ((allLoaded && progress >= 1 && t > MIN_DISPLAY_S) || t > MAX_DISPLAY_S)) {
      fadeOutStart = Date.now();
    }

    // Fade-out phase
    if (fadeOutStart) {
      const fadeElapsed = Date.now() - fadeOutStart;
      const fadeAlpha = 1 - Math.min(1, fadeElapsed / FADE_OUT_MS);
      const loadingDiv = document.getElementById('loading');
      if (loadingDiv) loadingDiv.style.opacity = fadeAlpha;

      if (fadeElapsed >= FADE_OUT_MS) {
        running = false;
        if (loadingDiv) {
          loadingDiv.style.display = 'none';
          loadingDiv.style.opacity = '1';
        }
        if (_onDone) _onDone();
        return;
      }
    }

    requestAnimationFrame(frame);
  }

  /* ── Public API ─────────────────────────────────────── */
  function runLoadingScreen (onDone) {
    canvas = document.getElementById('loadingCanvas');
    _onDone = onDone || null;
    if (!canvas) { if (_onDone) _onDone(); return; }
    ctx = canvas.getContext('2d');
    W = canvas.width = (Game && Game.W) || 800;
    H = canvas.height = (Game && Game.H) || 480;

    foxTargetY = H * 0.45;
    startTime = Date.now();
    running = true;
    // Don't reset progress/allLoaded — sprites may have already started loading
    fadeOutStart = 0;
    walkX = W * 0.3;
    walkDir = 1;

    initStars();
    initFoxDots();

    frame();
  }

  function setProgress (p) {
    progress = Math.min(1, Math.max(0, p));
  }

  function setAllLoaded () {
    allLoaded = true;
  }

  /* ── Attach ─────────────────────────────────────────── */
  Game.runLoadingScreen = runLoadingScreen;
  Game.setLoadingProgress = setProgress;
  Game.markAllLoaded = setAllLoaded;
})();
