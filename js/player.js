// Player sprite loading + rendering, Fox Fires trail, footprint trail, Aria companion
(function() {
  'use strict';

  const SPRITE_NAMES = [
    'idle_front', 'idle_left', 'idle_right', 'idle_back',
    'walk_left_0', 'walk_left_1', 'walk_left_2', 'walk_left_3',
    'walk_right_0', 'walk_right_1', 'walk_right_2', 'walk_right_3',
    'jump_launch', 'jump_apex', 'jump_land'
  ];

  Game.loadSprites = function() {
    let total = 0, loaded = 0;

    function onOne() {
      loaded++;
      if (Game.setLoadingProgress) Game.setLoadingProgress(loaded / total);
      if (loaded >= total && Game.markAllLoaded) Game.markAllLoaded();
    }

    const selectedChar = Game.getSelectedCharacter ? Game.getSelectedCharacter() : null;
    const selectedId = selectedChar ? selectedChar.id : 'mellumine';

    // All individual-sprite characters (includes mellumine now)
    const chars = (Game.CHARACTERS || []).filter(function(c) {
      return c.spriteMode === 'individual';
    });

    // Count all images upfront for accurate progress from the start
    total = chars.length * SPRITE_NAMES.length + Game.PLUSHIES.length + 2;

    if (total === 0) {
      if (Game.setLoadingProgress) Game.setLoadingProgress(1);
      if (Game.markAllLoaded) Game.markAllLoaded();
      return;
    }

    // Load all character sprites into CHAR_SPRS (single source of truth)
    Game.CHAR_SPRS = {};
    chars.forEach(function(char) {
      Game.CHAR_SPRS[char.id] = {};
      SPRITE_NAMES.forEach(function(n) {
        Game.CHAR_SPRS[char.id][n] = Game.loadImageSafe(
          char.spriteFolder + n + '.png', onOne
        );
      });
    });

    // Game.SPR aliases the locally selected character's sprite map
    Game.SPR = Game.CHAR_SPRS[selectedId] || Game.CHAR_SPRS['mellumine'] || {};

    Game.PLUSHIES.forEach(function(p) {
      Game.SELL_IMGS[p.id] = Game.loadImageSafe(p.img, onOne);
    });

    // NPC + Aria loaded here for accurate progress tracking
    Game._npcImg  = Game.loadImageSafe('images/sprites/mellu_gremelin.png', onOne);
    Game._ariaImg = Game.loadImageSafe('images/sprites/aria.png', onOne);
  };

  function pickSpriteKey() {
    const { player } = Game;
    const { state, frame, facing, jumpY, jumping } = player;
    if (jumping) {
      if (player.jumpVel < 0) return 'jump_launch';
      if (player.jumpVel > 0 && jumpY < 2) return 'jump_apex';
      return 'jump_land';
    }
    if (state === 'walk') {
      if (facing === 'back') return 'idle_back';
      if (facing === 'front') return 'idle_front';
      const fi = Math.floor(frame / 6) % 4;
      return player.left ? `walk_left_${fi}` : `walk_right_${fi}`;
    }
    if (facing === 'left') return 'idle_left';
    if (facing === 'right') return 'idle_right';
    if (facing === 'back') return 'idle_back';
    return 'idle_front';
  }

  function pickSprite() {
    const { player, FEET_PX, JUMP_SCALE, WALK_SCALE, IDLE_SCALE } = Game;
    const { state, frame, facing, jumpY, jumping } = player;

    if (jumping) {
      let key;
      if (player.jumpVel < 0) key = 'jump_launch';
      else if (player.jumpVel > 0 && jumpY < 2) key = 'jump_apex';
      else key = 'jump_land';
      return { key, feetPx: FEET_PX.jump, scale: JUMP_SCALE };
    }

    if (state === 'walk') {
      if (facing === 'back') return { key: 'idle_back', feetPx: FEET_PX.idle, scale: IDLE_SCALE };
      if (facing === 'front') return { key: 'idle_front', feetPx: FEET_PX.idle, scale: IDLE_SCALE };
      const f = Math.floor(frame / 6) % 4;
      const key = player.left ? `walk_left_${f}` : `walk_right_${f}`;
      return { key, feetPx: FEET_PX.walk, scale: WALK_SCALE };
    }

    // Idle
    let key = 'idle_front';
    if (facing === 'left') key = 'idle_left';
    else if (facing === 'right') key = 'idle_right';
    else if (facing === 'back') key = 'idle_back';
    return { key, feetPx: FEET_PX.idle, scale: IDLE_SCALE };
  }

  function drawAccessory(acc, x, headY, player) {
    const { ctx, T } = Game;

    // Derive player state locals
    const facing      = player ? player.facing    : 'front';
    const jumping     = player ? player.jumping   : false;
    // Treat jump as non-walk so offsets don't shift while airborne
    const walking     = player ? (player.state === 'walk' && !player.jumping) : false;
    const goLeft      = player ? player.left      : false;
    const jumpVel     = player ? player.jumpVel   : 0;
    const movingHoriz = facing === 'left' || facing === 'right';

    // Horizontal shift for left/right facing (subtle 3-D feel)
    const faceShift = facing === 'left' ? -3 : facing === 'right' ? 3 : 0;
    // Smooth tilt proportional to jumpVel (negative = launching up, positive = descending)
    const jumpTilt  = jumping ? Math.max(-0.15, Math.min(0.10, jumpVel * 0.016)) : 0;
    // Gentle walking sway
    const walkSway  = walking ? Math.sin(T * 0.12) * 0.04 : 0;

    // Per-state vertical offsets calibrated from sprite pixel analysis:
    //   idle sprites (IDLE_SCALE=140/446): neck ≈ headY+28, collar ≈ headY+36, chest ≈ headY+50
    //   walk sprites (WALK_SCALE=140/235): neck ≈ headY+37, collar ≈ headY+46, chest ≈ headY+55
    const neckOff    = walking ? 37 : 28;
    const collarOff  = walking ? 46 : 36;
    const bodyMidOff = walking ? 65 : 58;

    if (acc === 'hat') {
      ctx.save();
      ctx.translate(x + faceShift, headY + 2);
      ctx.rotate(jumpTilt + walkSway);
      ctx.fillStyle = '#3a5a20';
      ctx.beginPath();
      ctx.moveTo(-18, 0); ctx.lineTo(18, 0);
      ctx.lineTo(10, -8); ctx.lineTo(2, -24); ctx.lineTo(-10, -8);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#8bc862';
      ctx.beginPath(); ctx.ellipse(8, -16, 4, 2.5, 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#b88030'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-17, -2); ctx.lineTo(17, -2); ctx.stroke();
      ctx.restore();

    } else if (acc === 'halo') {
      const hx = x + faceShift;
      const floatY = jumping ? Math.sin(T * 0.1) * 3 : Math.sin(T * 0.05) * 1.5;
      const hy = headY - 20 + floatY;
      ctx.save();
      const gr = ctx.createRadialGradient(hx, hy, 2, hx, hy, 22);
      gr.addColorStop(0, 'rgba(255,230,130,0.9)');
      gr.addColorStop(1, 'transparent');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.arc(hx, hy, 22, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffd760'; ctx.lineWidth = 2.5;
      // Ring appears narrower from the side (perspective)
      const ringRx = movingHoriz ? 10 : 15;
      ctx.beginPath(); ctx.ellipse(hx, hy - 2, ringRx, 4, jumpTilt, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();

    } else if (acc === 'wings') {
      ctx.save();
      // Flap faster when walking, add jump stretch
      const flapSpeed = walking ? 0.22 : 0.15;
      const flapAmp   = jumping ? 0.45 : 0.3;
      const flap = Math.sin(T * flapSpeed) * flapAmp;
      const hue  = (T * 2) % 360;
      const wingY = headY + 35;
      // Far wing drawn first so the near wing overlaps it correctly
      const wingOrder = facing === 'right' ? [-1, 1] : [1, -1];
      wingOrder.forEach(side => {
        ctx.save();
        // Far wing strongly dimmed for perspective
        const alpha = facing === 'front' ? 1
          : facing === 'left'  ? (side === -1 ? 1.0 : 0.35)
          : /* right */           (side ===  1 ? 1.0 : 0.35);
        ctx.globalAlpha = alpha;
        ctx.translate(x + side * 14, wingY);
        ctx.rotate(side * (0.3 + flap));
        const wg = ctx.createLinearGradient(0, 0, side * 30, -15);
        wg.addColorStop(0, `hsla(${hue},80%,75%,0.9)`);
        wg.addColorStop(1, `hsla(${(hue + 60) % 360},80%,75%,0.3)`);
        ctx.fillStyle = wg;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(side * 25, -25, side * 32, -5);
        ctx.quadraticCurveTo(side * 22, 8, 0, 0);
        ctx.fill();
        ctx.strokeStyle = `hsla(${hue},80%,85%,0.7)`; ctx.lineWidth = 1; ctx.stroke();
        ctx.restore();
      });
      ctx.restore();

    } else if (acc === 'crown') {
      ctx.save();
      ctx.translate(x + faceShift, headY - 6);
      ctx.rotate(jumpTilt + walkSway);
      ctx.fillStyle = '#ffd760';
      ctx.beginPath();
      ctx.moveTo(-14, 0); ctx.lineTo(-10, -18); ctx.lineTo(-5, -8);
      ctx.lineTo(0, -22); ctx.lineTo(5, -8); ctx.lineTo(10, -18); ctx.lineTo(14, 0);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#78dcff';
      [[-10, -16], [0, -20], [10, -16]].forEach(([sx, sy]) => {
        ctx.beginPath(); ctx.arc(sx, sy, 2.5, 0, Math.PI * 2); ctx.fill();
      });
      ctx.fillStyle = '#b88030';
      ctx.fillRect(-14, -2, 28, 5);
      ctx.restore();

    } else if (acc === 'scarf') {
      ctx.save();
      // State-calibrated neck position
      const scarfY = headY + neckOff;
      // Tail direction: trails behind movement. When not moving horiz, hang down.
      const trailDir = movingHoriz ? (goLeft ? 1 : -1) : 0;
      const trailLen = walking && movingHoriz ? 18 : (movingHoriz ? 8 : 0);
      // Wave animation on the tail tip
      const wave = movingHoriz ? Math.sin(T * 0.09) * (walking ? 5 : 2) : 0;
      // Slight upward float when launching
      const jLift = jumping && jumpVel < 0 ? -4 : 0;
      // Collar band is slightly narrower in side view
      const bw = movingHoriz ? 11 : 14;

      const sg = ctx.createLinearGradient(x - bw, scarfY, x + bw, scarfY + 16);
      sg.addColorStop(0, '#78dcff');
      sg.addColorStop(0.3, '#c090ff');
      sg.addColorStop(0.6, '#60ffb0');
      sg.addColorStop(1, '#78dcff');
      ctx.fillStyle = sg;

      // ── Collar band ──
      ctx.beginPath();
      ctx.moveTo(x - bw, scarfY);
      ctx.quadraticCurveTo(x, scarfY + 5, x + bw, scarfY);
      ctx.quadraticCurveTo(x + bw, scarfY + 8, x + bw - 6, scarfY + 10);
      ctx.quadraticCurveTo(x, scarfY + 12, x - bw + 6, scarfY + 10);
      ctx.quadraticCurveTo(x - bw, scarfY + 8, x - bw, scarfY);
      ctx.fill();

      // ── Tail: horizontal trail when moving, vertical hang when still ──
      if (trailLen > 0) {
        const tailX = x + trailDir * (bw + trailLen) + wave;
        const tailY = scarfY + 8 + jLift;
        ctx.beginPath();
        ctx.moveTo(x + trailDir * (bw - 3), scarfY + 10);
        ctx.quadraticCurveTo(x + trailDir * (bw + 4), scarfY + 5, tailX, tailY);
        ctx.lineTo(tailX - trailDir * 4, tailY + 9);
        ctx.quadraticCurveTo(x + trailDir * 4, scarfY + 13, x + trailDir * 2, scarfY + 10);
        ctx.closePath();
        ctx.fill();
      } else {
        // Hanging tail — drapes straight down from one side of the collar
        const hx0 = x + 4;
        const hy0 = scarfY + 10;
        const hx1 = x + 6 + Math.sin(T * 0.07) * 2;
        const hy1 = scarfY + 26 + jLift;
        ctx.beginPath();
        ctx.moveTo(hx0 - 5, hy0);
        ctx.quadraticCurveTo(hx0, hy0 + 8, hx1, hy1);
        ctx.lineTo(hx1 + 6, hy1 - 2);
        ctx.quadraticCurveTo(hx0 + 7, hy0 + 7, hx0 + 5, hy0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

    } else if (acc === 'aura') {
      ctx.save();
      const pulse = 0.7 + 0.3 * Math.sin(T * 0.04);
      const r = 55 * pulse;
      // Center on body midpoint (not just near head)
      const auraY = headY + bodyMidOff;
      ctx.globalCompositeOperation = 'screen';
      const ag = ctx.createRadialGradient(x, auraY, 10, x, auraY, r);
      ag.addColorStop(0, 'rgba(120,180,255,0.25)');
      ag.addColorStop(0.5, 'rgba(180,120,255,0.15)');
      ag.addColorStop(1, 'transparent');
      ctx.fillStyle = ag;
      ctx.beginPath(); ctx.arc(x, auraY, r, 0, Math.PI * 2); ctx.fill();
      // Orbiting stars
      for (let i = 0; i < 5; i++) {
        const a = T * 0.03 + i * Math.PI * 2 / 5;
        const ox = x + Math.cos(a) * r * 0.7;
        const oy = auraY + Math.sin(a) * r * 0.5;
        ctx.fillStyle = `rgba(255,255,220,${0.5 + 0.3 * Math.sin(T * 0.08 + i)})`;
        ctx.beginPath(); ctx.arc(ox, oy, 1.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();

    } else if (acc === 'necklace') {
      ctx.save();
      // State-calibrated collar and chest positions
      const chainOX  = faceShift * 0.5;
      const chainCY  = headY + collarOff;
      const chainR   = movingHoriz ? 9 : 12;
      const pendantX = x + chainOX;
      // Pendant hangs below chain bottom, so link always goes downward
      const pendantY = chainCY + chainR + 12;
      // Chain arc (U-shape from left shoulder to right shoulder)
      ctx.strokeStyle = '#c0a0ff'; ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x + chainOX, chainCY, chainR, 0.2, Math.PI - 0.2);
      ctx.stroke();
      // Short link connecting chain bottom to pendant
      ctx.beginPath();
      ctx.moveTo(pendantX, chainCY + chainR);
      ctx.lineTo(pendantX, pendantY - 7);
      ctx.stroke();
      // Pendant gem
      const pg = ctx.createRadialGradient(pendantX, pendantY, 0, pendantX, pendantY, 8);
      pg.addColorStop(0, 'rgba(180,140,255,0.9)');
      pg.addColorStop(0.5, 'rgba(120,180,255,0.5)');
      pg.addColorStop(1, 'transparent');
      ctx.fillStyle = pg;
      ctx.beginPath(); ctx.arc(pendantX, pendantY, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e0d0ff';
      ctx.beginPath(); ctx.arc(pendantX, pendantY, 3, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
  Game.drawFoxFires = function() {
    const { ctx, foxFires } = Game;
    if (!foxFires || !foxFires.length) return;

    for (const f of foxFires) {
      ctx.save();
      ctx.globalAlpha = f.life * 0.8;

      // Outer glow
      const gr = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.size * 2.5);
      gr.addColorStop(0, `hsla(${f.hue},90%,70%,${f.life * 0.4})`);
      gr.addColorStop(1, 'transparent');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.size * 2.5, 0, Math.PI * 2);
      ctx.fill();

      // Core flame
      ctx.fillStyle = `hsla(${f.hue},85%,75%,${f.life})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.size * f.life, 0, Math.PI * 2);
      ctx.fill();

      // Bright center
      ctx.fillStyle = `hsla(${f.hue},60%,90%,${f.life * 0.7})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.size * 0.4 * f.life, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  };

  // Draw glowing footprint trail behind player while walking
  function drawFootprintTrail(playerX, playerY) {
    const { ctx, player, T } = Game;
    if (player.state !== 'walk') return;

    // Draw subtle fading footprints behind the player based on movement direction
    const dir = player.left ? 1 : -1;
    for (let i = 1; i <= 4; i++) {
      const alpha = (1 - i / 5) * 0.2;
      const offset = i * 14 * dir;
      const wobble = Math.sin(T * 0.1 + i * 1.5) * 3;
      ctx.save();
      ctx.globalAlpha = alpha;
      const fgr = ctx.createRadialGradient(
        playerX + offset + wobble, playerY + 6, 0,
        playerX + offset + wobble, playerY + 6, 6
      );
      fgr.addColorStop(0, 'rgba(120,200,255,0.5)');
      fgr.addColorStop(1, 'transparent');
      ctx.fillStyle = fgr;
      ctx.beginPath();
      ctx.arc(playerX + offset + wobble, playerY + 6, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Draw Aria companion orbiting the player
  function drawAria(ctx, playerX, playerY, T) {
    const aria = Game.aria;
    // Aria orbits the player
    aria.angle += 0.012 * Game.dt;
    const orbitR = 50 + Math.sin(T * 0.02) * 8;
    const ax = playerX + Math.cos(aria.angle) * orbitR;
    const ay = playerY - 60 + Math.sin(aria.angle * 1.5) * 20 + Math.sin(T * 0.06) * 5;
    aria.x = ax; aria.y = ay;

    ctx.save();
    // Glow
    const gr = ctx.createRadialGradient(ax, ay, 0, ax, ay, 18);
    gr.addColorStop(0, 'rgba(160,120,255,0.5)');
    gr.addColorStop(1, 'transparent');
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.arc(ax, ay, 18, 0, Math.PI * 2); ctx.fill();

    // drawAriaBody is kept for reference but is no longer called — Aria is now rendered
    // using the real aria.png sprite loaded in initAria.
    /* // Body: small round creature
    ctx.fillStyle = '#e0d0ff';
    ctx.beginPath(); ctx.ellipse(ax, ay, 8, 10, 0, 0, Math.PI * 2); ctx.fill();

    // Ears (pointed, fox-like)
    ctx.fillStyle = '#d0c0f0';
    ctx.beginPath(); ctx.moveTo(ax-6, ay-8); ctx.lineTo(ax-3, ay-16); ctx.lineTo(ax, ay-8); ctx.fill();
    ctx.beginPath(); ctx.moveTo(ax+6, ay-8); ctx.lineTo(ax+3, ay-16); ctx.lineTo(ax, ay-8); ctx.fill();

    // Eyes
    ctx.fillStyle = '#6040a0';
    ctx.beginPath(); ctx.arc(ax-3, ay-1, 1.5, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(ax+3, ay-1, 1.5, 0, Math.PI*2); ctx.fill();

    // Inner eye sparkle
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(ax-2.5, ay-1.5, 0.6, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(ax+3.5, ay-1.5, 0.6, 0, Math.PI*2); ctx.fill();

    // Small wings (faint, ethereal)
    ctx.globalAlpha = 0.4 + 0.2 * Math.sin(T * 0.1);
    ctx.fillStyle = 'rgba(180,160,255,0.6)';
    const wingFlap = Math.sin(T * 0.15) * 0.2;
    [-1, 1].forEach(s => {
      ctx.beginPath();
      ctx.moveTo(ax + s*6, ay);
      ctx.quadraticCurveTo(ax + s*18, ay - 12 + wingFlap*10, ax + s*14, ay + 4);
      ctx.quadraticCurveTo(ax + s*10, ay + 6, ax + s*6, ay);
      ctx.fill();
    });
    ctx.globalAlpha = 1; */

    // Draw sprite if loaded, otherwise skip silently
    const img = Game.ariaImg;
    if (img && img.complete && img.naturalWidth) {
      const IMG_H = 48;
      const scale = IMG_H / img.naturalHeight;
      const dw = img.naturalWidth * scale;
      ctx.drawImage(img, ax - dw / 2, ay - IMG_H / 2, dw, IMG_H);
    }

    // Star particles around Aria
    for (let i = 0; i < 3; i++) {
      const sa = T * 0.05 + i * Math.PI * 2 / 3;
      const sr = 14 + Math.sin(T * 0.08 + i) * 4;
      const sx = ax + Math.cos(sa) * sr;
      const sy = ay + Math.sin(sa) * sr * 0.6;
      ctx.fillStyle = `rgba(255,255,200,${0.4 + 0.3 * Math.sin(T * 0.1 + i)})`;
      ctx.beginPath(); ctx.arc(sx, sy, 1.2, 0, Math.PI*2); ctx.fill();
    }
    ctx.restore();
  }

  function drawPlayerSprite(ctx, x, y, dw, dh, feetOffset, vertOff, drawFn) {
    const { T, player } = Game;
    const { state, jumping } = player;
    const acc = Game.getEquippedAccessory && Game.getEquippedAccessory();
    const headY = y - feetOffset + vertOff + dh * 0.15;
    if (Game.drawChibiAura) Game.drawChibiAura(x, y);
    if (acc === 'wings' || acc === 'aura') drawAccessory(acc, x, headY, player);
    drawFn();
    if (acc === 'hat' || acc === 'halo' || acc === 'crown' || acc === 'scarf' || acc === 'necklace') drawAccessory(acc, x, headY, player);
    Game.drawFoxFires();
    if (Game.aria && Game.aria.visible) {
      drawAria(ctx, x, y, T);
      if (Game.aria.dialogue && Game.aria.dialogueAlpha > 0)
        drawAriaBubble(ctx, Game.aria.x, Game.aria.y, Game.aria.dialogue, Game.aria.dialogueAlpha);
    }
  }

  Game.drawPlayer = function() {
    const { ctx, player, T } = Game;
    const { x, y, state, jumpY, jumping } = player;

    // Shadow (shrinks during jump)
    const shadowScale = jumping ? Math.max(0.3, 1 - Math.abs(jumpY) / 60) : 1;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(x, y + 8, 22 * shadowScale, 6 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    drawFootprintTrail(x, y);

    const char = Game.getSelectedCharacter ? Game.getSelectedCharacter() : null;
    const charId = char ? char.id : 'mellumine';
    const key = pickSpriteKey();

    let spr, scale, feetOffset;

    if (charId !== 'mellumine' && Game.CHAR_SPRS && Game.CHAR_SPRS[charId]) {
      // Non-Mellumine character: auto-scale to BODY_H, feet at sprite bottom
      spr = Game.CHAR_SPRS[charId][key];
      if (!spr || !spr.complete || !spr.naturalWidth) return;
      scale = Game.BODY_H / spr.naturalHeight;
      feetOffset = Game.BODY_H;
    } else {
      // Mellumine: use calibrated constants, except for vertical sprites that
      // have different native dimensions (idle_back, idle_front) — auto-scale those.
      const picked = pickSprite();
      spr = Game.SPR[picked.key];
      if (!spr || !spr.complete || !spr.naturalWidth) return;
      if (picked.key === 'idle_back' || picked.key === 'idle_front') {
        scale = Game.BODY_H / spr.naturalHeight;
        feetOffset = Game.BODY_H;
      } else {
        scale = picked.scale;
        feetOffset = picked.feetPx * scale;
      }
    }

    const dh = spr.naturalHeight * scale;
    const dw = spr.naturalWidth * scale;
    // Subtle vertical bob synchronized with walk cycle (2 peaks per 4-frame cycle)
    const walkBob = state === 'walk' && !jumping
      ? -Math.abs(Math.sin(player.frame * Math.PI / 12)) * 2.5
      : 0;
    let vertOff = jumping ? jumpY : (state === 'idle' ? Math.sin(T * 0.05) * 2 : walkBob);

    drawPlayerSprite(ctx, x, y, dw, dh, feetOffset, vertOff, () => {
      const fur = Game.getFurColor ? Game.getFurColor() : null;
      ctx.save();
      if (fur && fur.id !== 'blanc') {
        ctx.filter = `hue-rotate(${fur.hue - 260}deg)`;
      }
      // Mirror jump sprite horizontally when facing left (no left-facing jump sprite exists)
      if (player.jumping && player.left) {
        ctx.translate(x, 0);
        ctx.scale(-1, 1);
        ctx.translate(-x, 0);
      }
      ctx.drawImage(spr, x - dw / 2, y - feetOffset + vertOff, dw, dh);
      ctx.restore();
    });
  };

  // Small purple-themed dialogue bubble for Aria
  function drawAriaBubble(ctx, x, y, text, alpha) {
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = alpha;

    ctx.font = '10px "Segoe UI",sans-serif';
    const metrics = ctx.measureText(text);
    const padX = 10, padY = 6;
    const w = metrics.width + padX * 2;
    const h = 20;
    const bx = x - w / 2;
    const by = y - h - 22;

    ctx.fillStyle = 'rgba(235,225,255,0.95)';
    ctx.strokeStyle = 'rgba(140,110,220,0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(bx, by, w, h, 8); ctx.fill(); ctx.stroke();

    // Tail pointing down
    ctx.beginPath();
    ctx.moveTo(x - 4, by + h);
    ctx.lineTo(x + 4, by + h);
    ctx.lineTo(x, by + h + 6);
    ctx.closePath();
    ctx.fillStyle = 'rgba(235,225,255,0.95)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(140,110,220,0.7)';
    ctx.beginPath(); ctx.moveTo(x - 4, by + h); ctx.lineTo(x, by + h + 6); ctx.lineTo(x + 4, by + h); ctx.stroke();

    ctx.fillStyle = '#5030a0';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, x, by + h / 2);

    ctx.restore();
  }

  // Export for remote player rendering in multiplayer
  Game.drawAccessory = drawAccessory;
})();
