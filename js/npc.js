// Elf merchant NPC (Mellumine lore), Aria dialogue system
(function() {
  'use strict';

  let npcImg = null;
  let ariaImg = null;
  const DIALOGUES = [
    'Les astres t\'appellent, voyageur...',
    'Bienvenue dans la boutique de Mellumine.',
    'Aria veille sur chaque trésor ici.',
    'Ouiii le fric fric !',
    'La Renarde Polaire te sourit.',
    'Chaque étoile raconte une histoire...',
    'D\'un monde d\'étoiles, elle est venue.',
    'Quand passe la lumière, les rêves s\'éveillent.',
    'Les constellations du renard brillent pour toi.'
  ];

  const DIALOGUE_MS = 5000;
  const FADE_MS = 600;
  const PATROL = { min: 230, max: 570 };

  const npc = {
    x: 260,
    y: 355,
    dir: 1,        // 1 = right, -1 = left
    speed: 0.4,
    bob: 0,
    dialogueIdx: 0,
    dialogueStart: 0
  };

  // ── Aria dialogue system ──
  const ARIA_DIALOGUES = [
    '✨ Les étoiles brillent pour toi...',
    '🌙 Mellumine veille...',
    '💫 Je sens une présence cosmique...',
    '🌟 Chaque lumière est un rêve éveillé.',
    '🔮 Les constellations murmurent ton nom.',
    '⭐ La Renarde Polaire est fière de toi.',
    '🌌 D\'un monde d\'étoiles, je suis venue.',
    '✦ Les esprits sont avec nous ce soir.',
    '☽ La lumière de Mellumine guide nos pas.',
    '❋ Tu portes la bénédiction des astres.'
  ];

  function bubbleAlpha(now) {
    const t = now - npc.dialogueStart;
    if (t < FADE_MS) return t / FADE_MS;
    if (t > DIALOGUE_MS - FADE_MS) return Math.max(0, (DIALOGUE_MS - t) / FADE_MS);
    return 1;
  }

  function drawBubble(c, x, y, text, alpha) {
    if (alpha <= 0) return;
    c.save();
    c.globalAlpha = alpha;

    c.font = '11px "Segoe UI",sans-serif';
    const metrics = c.measureText(text);
    const padX = 12, padY = 7;
    const w = metrics.width + padX * 2;
    const h = 22;
    const bx = x - w / 2;
    const by = y - h - 54;

    c.fillStyle = 'rgba(245,250,240,0.95)';
    c.strokeStyle = 'rgba(80,160,110,0.7)'; c.lineWidth = 1.2;
    c.beginPath(); c.roundRect(bx, by, w, h, 10); c.fill(); c.stroke();

    // Tail pointing down
    c.beginPath();
    c.moveTo(x - 5, by + h);
    c.lineTo(x + 5, by + h);
    c.lineTo(x, by + h + 7);
    c.closePath();
    c.fillStyle = 'rgba(245,250,240,0.95)';
    c.fill();
    c.strokeStyle = 'rgba(80,160,110,0.7)';
    c.beginPath(); c.moveTo(x - 5, by + h); c.lineTo(x, by + h + 7); c.lineTo(x + 5, by + h); c.stroke();

    c.fillStyle = '#164a2d';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(text, x, by + h / 2);

    c.restore();
  }

  Game.updateNPC = function() {
    npc.x += npc.dir * npc.speed * Game.dt;
    if (npc.x >= PATROL.max) { npc.x = PATROL.max; npc.dir = -1; }
    if (npc.x <= PATROL.min) { npc.x = PATROL.min; npc.dir = 1; }
    npc.bob = Math.sin(Game.T * 0.08) * 1.5;

    const now = performance.now();
    if (now - npc.dialogueStart > DIALOGUE_MS) {
      npc.dialogueIdx = (npc.dialogueIdx + 1) % DIALOGUES.length;
      npc.dialogueStart = now;
    }
  };

  Game.drawNPC = function() {
    const ctx = Game.ctx;

    // Draw shadow
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(npc.x, npc.y + npc.bob + 8, 15, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Draw sprite if loaded, otherwise skip silently
    if (npcImg && npcImg.complete && npcImg.naturalWidth) {
      const IMG_H = 64;
      const scale = IMG_H / npcImg.naturalHeight;
      const dw = npcImg.naturalWidth * scale;
      ctx.drawImage(npcImg, npc.x - dw / 2, npc.y + npc.bob + 8 - IMG_H, dw, IMG_H);
    }

    const now = performance.now();
    const alpha = bubbleAlpha(now);
    drawBubble(ctx, npc.x, npc.y, DIALOGUES[npc.dialogueIdx], alpha);
  };

  Game.initNPC = function() {
    npc.dialogueStart = performance.now();
    // Use images already loaded in player.js (included in loading progress)
    npcImg = Game._npcImg || null;
  };

  // ── Aria companion state (single source of truth) ──
  Game.aria = {
    visible: false,
    angle: 0,
    x: 0,
    y: 0,
    targetX: 0,
    targetY: 0,
    bobPhase: 0,
    radius: 40,
    emotion: 'idle',
    emotionTimer: 0,
    dialogue: null,
    dialogueStart: 0,
    dialogueAlpha: 0,
    dialogueIdx: 0,
    dialogueActive: false,
    unlocked: false
  };

  const ARIA_EMOTIONS = ['idle', 'dancing'];
  const ARIA_DIALOGUE_MS = 4000;
  const ARIA_DIALOGUE_FADE = 400;
  const ARIA_EMOTION_MS = 7000;

  // Initialize Aria (loads assets, restores visibility from saved inventory)
  Game.initAria = function() {
    ariaImg = Game._ariaImg || null;
    Game.ariaImg = ariaImg;
    Game.aria.angle = 0;
    Game.aria.emotionTimer = performance.now();
    Game.aria.dialogueIdx = 0;
    // Restore visibility if necklace was previously purchased
    if (Game.ownsAccessory && Game.ownsAccessory('necklace')) {
      Game.aria.unlocked = true;
      Game.aria.visible = true;
    }
  };

  // Update Aria's emotion cycle and dialogue rotation
  Game.updateAria = function() {
    const aria = Game.aria;
    if (!aria.visible) return;

    const now = performance.now();

    // Rotate emotion every ARIA_EMOTION_MS unless a triggered emotion is active
    const emotionElapsed = now - aria.emotionTimer;
    if (emotionElapsed > ARIA_EMOTION_MS) {
      // Cycle between idle and dancing
      const idx = ARIA_EMOTIONS.indexOf(aria.emotion);
      aria.emotion = ARIA_EMOTIONS[(idx + 1) % ARIA_EMOTIONS.length];
      aria.emotionTimer = now;

      // Show a rotating dialogue
      aria.dialogue = ARIA_DIALOGUES[aria.dialogueIdx];
      aria.dialogueIdx = (aria.dialogueIdx + 1) % ARIA_DIALOGUES.length;
      aria.dialogueStart = now;
    }

    // Fade dialogue in/out
    const dElapsed = now - aria.dialogueStart;
    if (dElapsed < ARIA_DIALOGUE_FADE) {
      aria.dialogueAlpha = dElapsed / ARIA_DIALOGUE_FADE;
    } else if (dElapsed > ARIA_DIALOGUE_MS - ARIA_DIALOGUE_FADE) {
      aria.dialogueAlpha = Math.max(0, (ARIA_DIALOGUE_MS - dElapsed) / ARIA_DIALOGUE_FADE);
    } else {
      aria.dialogueAlpha = 1;
    }
  };

  // Show a specific dialogue bubble on Aria for ARIA_DIALOGUE_MS
  Game.showAriaDialogue = function(text) {
    const aria = Game.aria;
    aria.dialogue = text;
    aria.dialogueStart = performance.now();
    aria.dialogueAlpha = 0;
  };

  // Trigger a specific emotion on Aria (overrides the cycle temporarily)
  Game.triggerAriaEmotion = function(emo) {
    const aria = Game.aria;
    aria.emotion = emo;
    aria.emotionTimer = performance.now();
  };
})();
