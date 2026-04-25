// Collectible stars (visually stars, API still uses gem names for backward compat)
(function() {
  'use strict';
  const MAX_ACTIVE = 6;
  const SPAWN_INTERVAL = 240;     // frames between spawn attempts
  const COLLECT_RADIUS = 24;

  const TIERS = [
    { kind: 'common',    value: 3,  weight: 70, color: '#78dcff', hue: 200, label: 'boreale'   },
    { kind: 'rare',      value: 10, weight: 25, color: '#c090ff', hue: 280, label: 'cosmique'  },
    { kind: 'legendary', value: 25, weight: 5,  color: '#ffd760', hue: 45,  label: 'sacre'     }
  ];

  function pickTier() {
    const total = TIERS.reduce((s, t) => s + t.weight, 0);
    let r = Math.random() * total;
    for (const t of TIERS) {
      if ((r -= t.weight) <= 0) return t;
    }
    return TIERS[0];
  }

  // Draw a 5-pointed star path
  function starPath(ctx, cx, cy, outerR, innerR, points) {
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const angle = (Math.PI * 2 * i) / (points * 2) - Math.PI / 2;
      const x = cx + Math.cos(angle) * r;
      const y = cy + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  function spawnGem() {
    const tier = pickTier();
    const gem = {
      id: Math.random().toString(36).slice(2, 11),
      x: 60 + Math.random() * (Game.W - 120),
      y: Game.FLOOR_Y + 20 + Math.random() * (Game.H - Game.FLOOR_Y - 40),
      tier,
      rot: Math.random() * Math.PI * 2,
      bob: Math.random() * Math.PI * 2,
      life: 0,
      fading: 0
    };
    Game.gems.push(gem);
    if (Game.mpBroadcast) {
      Game.mpBroadcast({
        kind: 'gem_spawn',
        gemId: gem.id,
        x: gem.x, y: gem.y,
        tierKind: tier.kind,
        rot: gem.rot, bob: gem.bob
      });
    }
  }

  function drawStar(g) {
    const { ctx, T } = Game;
    const yOff = Math.sin((T + g.bob * 30) * 0.06) * 3;
    const rot = g.rot + T * 0.02;
    const scale = g.life < 20 ? g.life / 20 : 1;
    const alpha = g.fading > 0 ? Math.max(0, 1 - g.fading / 10) : 1;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(g.x, g.y + yOff);
    ctx.rotate(rot * 0.3);
    ctx.scale(scale, scale);

    // Outer glow
    const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, 24);
    gr.addColorStop(0, `hsla(${g.tier.hue},90%,70%,0.5)`);
    gr.addColorStop(1, 'transparent');
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.arc(0, 0, 24, 0, Math.PI * 2); ctx.fill();

    // Star body (5-pointed)
    ctx.fillStyle = g.tier.color;
    starPath(ctx, 0, 0, 10, 4.5, 5);
    ctx.fill();

    // Highlight facet (upper-left)
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.save();
    ctx.translate(-1, -1);
    ctx.rotate(0.1);
    starPath(ctx, 0, 0, 6, 3, 5);
    ctx.fill();
    ctx.restore();

    // Rim
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1;
    starPath(ctx, 0, 0, 10, 4.5, 5);
    ctx.stroke();

    // Sparkle dots orbiting around the star
    for (let i = 0; i < 4; i++) {
      const sa = T * 0.08 + i * Math.PI * 0.5;
      const sr = 13 + Math.sin(T * 0.1 + i * 1.3) * 3;
      const sx = Math.cos(sa) * sr;
      const sy = Math.sin(sa) * sr;
      const sparkleAlpha = 0.5 + 0.4 * Math.sin(T * 0.12 + i * 2);
      ctx.fillStyle = `rgba(255,255,255,${sparkleAlpha * alpha})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  Game.gems = [];
  Game.gemCount = 0;
  let spawnTimer = 120;

  Game.updateGems = function() {
    spawnTimer -= Game.dt;
    if (spawnTimer <= 0 && Game.gems.length < MAX_ACTIVE) {
      spawnGem();
      spawnTimer += SPAWN_INTERVAL + Math.random() * 120;
    }

    const p = Game.player;
    for (let i = Game.gems.length - 1; i >= 0; i--) {
      const g = Game.gems[i];
      g.life += Game.dt;
      if (g.fading > 0) {
        g.fading += Game.dt;
        if (g.fading > 10) Game.gems.splice(i, 1);
        continue;
      }
      const dist = Math.hypot(p.x - g.x, p.y - g.y);
      if (dist < COLLECT_RADIUS) {
        Game.gemCount += g.tier.value;
        g.fading = 1;
        if (Game.mpBroadcast) Game.mpBroadcast({ kind: 'gem_collected', gemId: g.id });
        Game.updateGemHUD();
        if (Game.playSound) Game.playSound('chime');
        Game.spawnParticles(g.x, g.y, g.tier.color);

        // Trigger Aria happy emotion on star collection
        if (Game.triggerAriaEmotion) Game.triggerAriaEmotion('happy');
        if (Game.showAriaDialogue) {
          const phrases = [
            '⭐ Belle capture !',
            '✨ Une étoile de plus !',
            '🌟 Magnifique !',
            '💫 Les astres te récompensent !'
          ];
          Game.showAriaDialogue(phrases[Math.floor(Math.random() * phrases.length)]);
        }
      }
    }
  };

  Game.drawGems = function() {
    Game.gems.forEach(drawStar);
  };

  Game.updateGemHUD = function() {
    const el = document.getElementById('gem-count');
    if (el) el.textContent = Game.gemCount;
    const badge = document.getElementById('gem-badge');
    if (badge) {
      badge.style.display = 'flex';
      // Update badge safely (no innerHTML with dynamic content)
      badge.textContent = '';
      badge.appendChild(document.createTextNode('⭐ '));
      const countSpan = document.createElement('span');
      countSpan.id = 'gem-count';
      countSpan.textContent = Game.gemCount;
      badge.appendChild(countSpan);
    }
  };

  Game.spendGems = function(amount) {
    if (Game.gemCount < amount) return false;
    Game.gemCount -= amount;
    Game.updateGemHUD();
    return true;
  };

  // Convert euro price to gem cost (rough bands)
  Game.gemPrice = function(plushie) {
    if (plushie.gemCost != null) return plushie.gemCost;
    if (plushie.price < 35) return 30;
    if (plushie.price < 50) return 60;
    return 100;
  };

  Game.initGems = function() {
    Game.updateGemHUD();
  };
})();
