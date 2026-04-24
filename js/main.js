// Main loop, input, update, particles, Fox Fires spawning, Aria integration
(function() {
  'use strict';
  const { W, H, FLOOR_Y, SPEED, REACH, GRAVITY, JUMP_VELOCITY } = Game;

  // Fox Fires array on Game
  Game.foxFires = [];

  Game.spawnParticles = function(x, y, col) {
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 1.2 + Math.random() * 2.5;
      Game.particles.push({
        x, y, kind: 'spark',
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 1.5,
        life: 1, col,
        sz: 2.5 + Math.random() * 3
      });
    }
  };

  // Sparkle trail behind player while walking
  Game.spawnFootstepSparkle = function(x, y) {
    const hues = [180, 220, 280, 320];
    for (let i = 0; i < 3; i++) {
      Game.particles.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + 2 + Math.random() * 4,
        kind: 'spark',
        vx: (Math.random() - 0.5) * 0.6,
        vy: -0.3 - Math.random() * 0.5,
        life: 0.7 + Math.random() * 0.3,
        col: `hsla(${hues[Math.floor(Math.random() * hues.length)]},80%,70%,0.9)`,
        sz: 1 + Math.random() * 1.8
      });
    }
  };

  // Falling petals on landing
  Game.spawnLandingPetals = function(x, y) {
    for (let i = 0; i < 10; i++) {
      const a = Math.PI + (Math.random() - 0.5) * Math.PI * 0.7;
      const s = 1.5 + Math.random() * 2.2;
      Game.particles.push({
        x, y, kind: 'petal',
        vx: Math.cos(a) * s * (Math.random() < 0.5 ? -1 : 1),
        vy: Math.sin(a) * s - 0.5,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.2,
        life: 1,
        hue: 320 + Math.random() * 40,
        sz: 3 + Math.random() * 3
      });
    }
  };

  function drawParticles() {
    const { ctx } = Game;
    Game.particles.forEach(p => {
      if (p.kind === 'petal') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = p.life;
        ctx.fillStyle = `hsl(${p.hue},70%,70%)`;
        ctx.beginPath();
        ctx.moveTo(0, -p.sz);
        ctx.quadraticCurveTo(p.sz, 0, 0, p.sz);
        ctx.quadraticCurveTo(-p.sz, 0, 0, -p.sz);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.globalAlpha = p.life * 0.9;
        ctx.fillStyle = p.col;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.sz * p.life, 0, Math.PI * 2); ctx.fill();
      }
    });
    ctx.globalAlpha = 1;
  }

  function updatePlayer() {
    const { keys, player, dt } = Game;
    let dx = 0, dy = 0;
    if (keys['arrowleft'] || keys['q']) dx -= SPEED;
    if (keys['arrowright'] || keys['d']) dx += SPEED;
    if (keys['arrowup'] || keys['z']) dy -= SPEED;
    if (keys['arrowdown'] || keys['s']) dy += SPEED;
    if (dx && dy) { dx *= 0.707; dy *= 0.707; }

    player.x = Math.max(28, Math.min(W - 28, player.x + dx * dt));
    player.y = Math.max(FLOOR_Y + 10, Math.min(H - 18, player.y + dy * dt));

    if (dx) {
      player.left = dx < 0;
      player.facing = dx < 0 ? 'left' : 'right';
    } else if (dy < 0) player.facing = 'back';
    else if (dy > 0) player.facing = 'front';

    if (dx || dy) {
      player.state = 'walk';
      const prevFloor = Math.floor(player.frame / 12);
      player.frame += dt;
      if (!player.jumping && Math.floor(player.frame / 12) > prevFloor) {
        Game.spawnFootstepSparkle(player.x, player.y);
        if (Game.playSound) Game.playSound('footstep');
      }
    } else player.state = 'idle';

    if (player.jumping) {
      player.jumpY += player.jumpVel * dt;
      player.jumpVel += GRAVITY * dt;
      if (player.jumpY >= 0) {
        player.jumpY = 0;
        player.jumpVel = 0;
        player.jumping = false;
        Game.spawnParticles(player.x, player.y, 'rgba(120,200,160,0.6)');
        Game.spawnLandingPetals(player.x, player.y);
        if (Game.playSound) Game.playSound('land');
      }
    }
  }

  function updateParticles() {
    const { particles, dt } = Game;
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.kind === 'petal') {
        p.vy += 0.04 * dt;
        p.vx *= (1 - 0.02 * dt);
        p.rot += p.rotSpeed * dt;
        p.life -= 0.012 * dt;
      } else {
        p.vy += 0.09 * dt;
        p.life -= 0.024 * dt;
      }
      if (p.life <= 0) particles.splice(i, 1);
    }

    // Update Fox Fires
    const foxFires = Game.foxFires;
    for (let i = foxFires.length - 1; i >= 0; i--) {
      const f = foxFires[i];
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.life -= 0.02 * dt;
      if (f.life <= 0) foxFires.splice(i, 1);
    }
  }

  function update() {
    Game.T += Game.dt;
    if (!(Game.isTransitioning && Game.isTransitioning())) updatePlayer();
    const inShop = !Game.getCurrentScene || Game.getCurrentScene() === 'shop';
    if (inShop && Game.updateNPC) Game.updateNPC();
    if (Game.updateGems) Game.updateGems();
    if (Game.updateAria) Game.updateAria();
    Game.nearby = inShop
      ? (Game.PLUSHIES.find(p => Math.hypot(Game.player.x - p.x, Game.player.y - p.y) < REACH) ?? null)
      : null;
    updateParticles();

    // Spawn Fox Fires when player is walking (dt-independent, every ~3 ticks at 60fps)
    const { player } = Game;
    Game._foxFireTimer = (Game._foxFireTimer || 0) + Game.dt;
    if (player.state === 'walk' && Game._foxFireTimer >= 3) {
      Game._foxFireTimer -= 3;
      Game.foxFires.push({
        x: player.x - (player.left ? 10 : -10),
        y: player.y + 5,
        vx: (player.left ? 0.5 : -0.5),
        vy: -0.3 - Math.random() * 0.5,
        life: 1,
        size: 2 + Math.random() * 3,
        hue: 180 + Math.random() * 40
      });
    }

    // Trigger Aria flying emotion when player jumps
    if (player.jumping && Game.aria && Game.aria.visible) {
      if (Game.triggerAriaEmotion) Game.triggerAriaEmotion('flying');
    }
  }

  function render() {
    const { ctx } = Game;
    ctx.clearRect(0, 0, W, H);
    if (Game.drawSceneBG) Game.drawSceneBG();
    else Game.drawShopOverlay && Game.drawShopOverlay();
    Game.drawDayNightOverlay();
    if (Game.drawGems) Game.drawGems();
    const inShop = !Game.getCurrentScene || Game.getCurrentScene() === 'shop';
    if (inShop) {
      Game.drawPlushies();
      if (Game.drawNPC) Game.drawNPC();
    }
    if (Game.drawRemotePlayers) Game.drawRemotePlayers();
    Game.drawPlayer();
    drawParticles();
    // Fox Fires are drawn inside Game.drawPlayer after the sprite
    if (Game.drawSceneTransition) Game.drawSceneTransition();
  }

  Game.renderFrame = render;

  function isInputFocused() {
    const el = document.activeElement;
    if (!el) return false;
    const tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
  }

  function isAnyModalOpen() {
    const ids = ['overlay', 'custom-overlay', 'inv-overlay', 'lb-overlay', 'mp-overlay'];
    for (let i = 0; i < ids.length; i++) {
      const el = document.getElementById(ids[i]);
      if (el && el.classList.contains('on')) return true;
    }
    // Char select uses .visible instead of .on
    const cs = document.getElementById('cs-overlay');
    if (cs && cs.classList.contains('visible')) return true;
    return false;
  }

  function setupInput() {
    const overlay = document.getElementById('overlay');

    addEventListener('keydown', function(e) {
      // Skip game key handling when user is typing in an input
      if (isInputFocused()) {
        if (e.key === 'Escape') {
          e.target.blur();
          Game.closeCustomize && Game.closeCustomize();
          Game.closeMultiplayer && Game.closeMultiplayer();
        }
        return;
      }

      // When any modal/overlay is open, only allow Escape (to close it)
      const modalOpen = isAnyModalOpen();

      if (e.key === 'Escape') {
        Game.closeModal();
        Game.closeInventory && Game.closeInventory();
        Game.closeLeaderboard && Game.closeLeaderboard();
        Game.closeCustomize && Game.closeCustomize();
        Game.closeMultiplayer && Game.closeMultiplayer();
        // Clear movement keys so player doesn't keep moving after closing
        Game.keys = {};
        return;
      }

      if (modalOpen) return;

      Game.keys[e.key.toLowerCase()] = true;

      if (e.key === 'e' && Game.nearby && !overlay.classList.contains('on')) {
        e.preventDefault();
        Game.openModal(Game.nearby);
      } else if (e.key === 'e' && !overlay.classList.contains('on') && Game.tryEnterExit) {
        if (Game.tryEnterExit()) e.preventDefault();
      }
      if ((e.key === 'i' || e.key === 'I') && !overlay.classList.contains('on')) {
        e.preventDefault();
        if (Game.toggleInventory) Game.toggleInventory();
      }
      if (e.key === ' ' && !Game.player.jumping) {
        e.preventDefault();
        Game.player.jumping = true;
        Game.player.jumpVel = JUMP_VELOCITY;
      }
    });
    addEventListener('keyup', function(e) { Game.keys[e.key.toLowerCase()] = false; });
  }

  function init() {
    Game.canvas = document.getElementById('gameCanvas');
    Game.ctx = Game.canvas.getContext('2d');
    Game.canvas.width = W;
    Game.canvas.height = H;

    Game.initParallax();
    Game.initModal();
    if (Game.initAudio) Game.initAudio();
    if (Game.initGems) Game.initGems();
    if (Game.initInventory) Game.initInventory();
    if (Game.initScreenshot) Game.initScreenshot();
    if (Game.initCustomize) Game.initCustomize();
    if (Game.initLeaderboard) Game.initLeaderboard();
    if (Game.initMultiplayerUI) Game.initMultiplayerUI();
    setupInput();

    let _lastFrameTime = 0;
    const startGame = () => {
      _lastFrameTime = 0;
      requestAnimationFrame(function loop(now) {
        Game.dt = _lastFrameTime > 0 ? Math.min(3, (now - _lastFrameTime) / 16.667) : 1;
        _lastFrameTime = now;
        update(); render(); requestAnimationFrame(loop);
      });
    };

    const launch = () => {
      // Load sprites for the now-confirmed character selection,
      // then init NPC/Aria which depend on the loaded image refs.
      Game.loadSprites();
      if (Game.initNPC) Game.initNPC();
      if (Game.initAria) Game.initAria();

      const safetyTimeout = setTimeout(() => {
        const loadingDiv = document.getElementById('loading');
        if (loadingDiv && loadingDiv.style.display !== 'none') {
          loadingDiv.style.display = 'none';
          if (Game.T === 0) startGame();
        }
      }, 10000);

      if (Game.runLoadingScreen) {
        Game.runLoadingScreen(() => {
          clearTimeout(safetyTimeout);
          startGame();
        });
      } else {
        clearTimeout(safetyTimeout);
        startGame();
      }
    };

    if (Game.initCharSelect) Game.initCharSelect(launch);
    else launch();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
