// Scene system: shop (center), forest (left), lake (right), portal (up from shop)
// Each scene declares its background draw fn and its exits.
(function() {
  'use strict';
  const scenes = {};
  let current = 'shop';
  let transition = null;  // { phase: 'out'|'in', startMs, targetScene, fromEdge }
  const FADE_MS = 320;

  // ── Portal scene collectible stars ──
  let portalStars = [];
  let portalSpawnTimer = 80;
  const PORTAL_MAX = 3;
  const PORTAL_SPAWN_INTERVAL = 180;

  // ── Lake fish ──
  const lakeFish = [];
  for (let i = 0; i < 4; i++) {
    lakeFish.push({
      x: 100 + Math.random() * 600,
      y: 0.68 + Math.random() * 0.22,
      speed: 0.4 + Math.random() * 0.8,
      dir: Math.random() < 0.5 ? 1 : -1,
      hue: 160 + Math.random() * 80,
      size: 6 + Math.random() * 7,
      phase: Math.random() * Math.PI * 2
    });
  }

  // ── SHOP SCENE ──
  function drawShopBG() {
    Game.drawParallax();
    Game.drawShopOverlay();
    // Subtle constellation overlay
    if (Game.drawConstellationSky) Game.drawConstellationSky(Game.ctx, Game.W, Game.H, Game.T);
  }

  // ── FOREST SCENE ──
  function drawForestBG() {
    const { ctx, W, H, T, FLOOR_Y } = Game;

    // Dense darker sky
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#050912');
    sky.addColorStop(0.5, '#0a1828');
    sky.addColorStop(1, '#0a1510');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Far trees (dense pine)
    for (let i = 0; i < 30; i++) {
      const x = (i * 35 + (T * 0.02) % 35) % W;
      const baseY = H * 0.4 + Math.sin(i * 1.7) * 20;
      const th = 90 + (i * 13) % 60;
      ctx.fillStyle = `rgba(${12 + (i % 3) * 4},${20 + (i % 4) * 5},${18 + (i % 3) * 4},0.95)`;
      for (let j = 0; j < 4; j++) {
        const ly = baseY - j * th * 0.2;
        const lw = 18 - j * 3;
        ctx.beginPath();
        ctx.moveTo(x, ly - th * 0.3);
        ctx.lineTo(x + lw, ly);
        ctx.lineTo(x - lw, ly);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = 'rgba(15,10,5,0.9)';
      ctx.fillRect(x - 1.5, baseY, 3, th * 0.15);
    }

    // Mid mystical trees with twisted trunks
    for (let i = 0; i < 12; i++) {
      const x = 40 + i * 72 + Math.sin(i * 2.3) * 20;
      const baseY = H * 0.68;
      const trunkH = 120 + (i * 17) % 40;
      ctx.strokeStyle = '#1a1208';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, baseY);
      ctx.quadraticCurveTo(x + Math.sin(i) * 18, baseY - trunkH * 0.5, x + Math.cos(i) * 10, baseY - trunkH);
      ctx.stroke();
      // Foliage clump
      ctx.fillStyle = `rgba(${20 + (i % 3) * 8},${55 + (i % 4) * 10},${30 + (i % 3) * 5},0.92)`;
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(i) * 10, baseY - trunkH, 32, 38, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ground fog
    const mist = ctx.createLinearGradient(0, H * 0.55, 0, H);
    mist.addColorStop(0, 'rgba(40,60,50,0)');
    mist.addColorStop(0.4, 'rgba(60,80,65,0.25)');
    mist.addColorStop(1, 'rgba(15,25,20,0.85)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, H * 0.55, W, H * 0.45);

    // Ground
    const floor = ctx.createLinearGradient(0, FLOOR_Y, 0, H);
    floor.addColorStop(0, '#0c1812');
    floor.addColorStop(1, '#050a08');
    ctx.fillStyle = floor;
    ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);

    // Path hint
    ctx.strokeStyle = 'rgba(100,180,130,0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, FLOOR_Y + 4);
    ctx.lineTo(W, FLOOR_Y + 4);
    ctx.stroke();

    // Constellation overlay
    if (Game.drawConstellationSky) Game.drawConstellationSky(ctx, W, H, T);

    // Label
    ctx.fillStyle = 'rgba(180,230,200,0.7)';
    ctx.font = 'bold 13px "Segoe UI",sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🌲 Forêt Boréale', W / 2, 30);
  }

  // ── LAKE SCENE (enhanced with aurora & glowing fish) ──
  function drawLakeBG() {
    const { ctx, W, H, T, FLOOR_Y } = Game;

    // Sky with moon
    const sky = ctx.createLinearGradient(0, 0, 0, H * 0.6);
    sky.addColorStop(0, '#0a0420');
    sky.addColorStop(1, '#1a2050');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H * 0.6);

    // Aurora borealis ribbons in sky
    const auroraColors = ['#60ffb0', '#78dcff', '#b68cff'];
    ctx.save();
    ctx.globalAlpha = 0.3;
    for (let i = 0; i < 3; i++) {
      const yBase = H * 0.06 + i * 28;
      ctx.strokeStyle = auroraColors[i];
      ctx.lineWidth = 14 - i * 3;
      ctx.beginPath();
      for (let x = 0; x <= W; x += 4) {
        const y = yBase + Math.sin(x * 0.006 + T * 0.008 + i * 1.5) * 22 + Math.sin(x * 0.003 + T * 0.004 + i) * 14;
        x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();

    // Moon
    const moonX = W * 0.75, moonY = H * 0.2;
    const mg = ctx.createRadialGradient(moonX, moonY, 10, moonX, moonY, 60);
    mg.addColorStop(0, 'rgba(255,250,220,0.95)');
    mg.addColorStop(0.3, 'rgba(200,220,255,0.5)');
    mg.addColorStop(1, 'transparent');
    ctx.fillStyle = mg;
    ctx.beginPath(); ctx.arc(moonX, moonY, 60, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f8f2d8';
    ctx.beginPath(); ctx.arc(moonX, moonY, 22, 0, Math.PI * 2); ctx.fill();

    // Stars
    for (let i = 0; i < 40; i++) {
      const sx = (i * 79) % W, sy = (i * 43) % (H * 0.55);
      const tw = 0.5 + 0.5 * Math.abs(Math.sin(T * 0.03 + i));
      ctx.fillStyle = `rgba(220,230,255,${tw * 0.8})`;
      ctx.beginPath(); ctx.arc(sx, sy, 1, 0, Math.PI * 2); ctx.fill();
    }

    // Distant shoreline silhouette
    ctx.fillStyle = '#061018';
    ctx.beginPath();
    ctx.moveTo(0, H * 0.58);
    for (let x = 0; x <= W; x += 40) {
      ctx.lineTo(x, H * 0.55 + Math.sin(x * 0.01) * 10);
    }
    ctx.lineTo(W, H * 0.6); ctx.lineTo(0, H * 0.6); ctx.fill();

    // Lake water
    const water = ctx.createLinearGradient(0, H * 0.6, 0, H);
    water.addColorStop(0, '#1a3858');
    water.addColorStop(0.5, '#0a2040');
    water.addColorStop(1, '#050a18');
    ctx.fillStyle = water;
    ctx.fillRect(0, H * 0.6, W, H * 0.4);

    // Aurora reflection in water
    ctx.save();
    ctx.globalAlpha = 0.12;
    for (let i = 0; i < 3; i++) {
      const yBase = H * 0.65 + i * 22;
      ctx.strokeStyle = auroraColors[i];
      ctx.lineWidth = 10 - i * 2;
      ctx.beginPath();
      for (let x = 0; x <= W; x += 5) {
        const y = yBase + Math.sin(x * 0.005 + T * 0.006 + i * 2) * 6 + Math.sin(x * 0.01 + T * 0.01 + i) * 4;
        x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();

    // Water ripples
    ctx.strokeStyle = 'rgba(180,220,255,0.15)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 12; i++) {
      const y = H * 0.62 + i * 15;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= W; x += 30) {
        ctx.lineTo(x, y + Math.sin(x * 0.04 + T * 0.02 + i) * 1.5);
      }
      ctx.stroke();
    }

    // Moon reflection on water
    ctx.save();
    ctx.globalAlpha = 0.35;
    const reflGrad = ctx.createLinearGradient(moonX, H * 0.6, moonX, H);
    reflGrad.addColorStop(0, 'rgba(255,250,220,0.8)');
    reflGrad.addColorStop(1, 'transparent');
    ctx.fillStyle = reflGrad;
    ctx.fillRect(moonX - 20, H * 0.6, 40, H * 0.4);
    ctx.restore();

    // Glowing fish swimming in water
    lakeFish.forEach(fish => {
      fish.x += fish.speed * fish.dir * Game.dt;
      if (fish.x < 40 || fish.x > W - 40) fish.dir *= -1;

      const fy = fish.y * H;
      const wobble = Math.sin(T * 0.03 + fish.phase) * 3;

      // Fish glow
      const gr = ctx.createRadialGradient(fish.x, fy + wobble, 0, fish.x, fy + wobble, fish.size * 2.5);
      gr.addColorStop(0, `hsla(${fish.hue},80%,70%,0.35)`);
      gr.addColorStop(1, 'transparent');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.arc(fish.x, fy + wobble, fish.size * 2.5, 0, Math.PI * 2); ctx.fill();

      // Fish body
      ctx.save();
      ctx.translate(fish.x, fy + wobble);
      ctx.scale(fish.dir > 0 ? 1 : -1, 1);
      ctx.fillStyle = `hsla(${fish.hue},70%,65%,0.8)`;
      ctx.beginPath();
      ctx.ellipse(0, 0, fish.size, fish.size * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
      // Tail
      ctx.beginPath();
      ctx.moveTo(-fish.size, 0);
      ctx.lineTo(-fish.size - 5, -4);
      ctx.lineTo(-fish.size - 5, 4);
      ctx.closePath(); ctx.fill();
      // Eye
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(fish.size * 0.5, -1, 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#222';
      ctx.beginPath(); ctx.arc(fish.size * 0.55, -1, 0.8, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });

    // Lily pads
    for (let i = 0; i < 5; i++) {
      const lx = 80 + i * 160 + Math.sin(T * 0.01 + i) * 6;
      const ly = H * 0.78 + i * 5;
      ctx.fillStyle = '#1a4028';
      ctx.beginPath(); ctx.ellipse(lx, ly, 18, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2a6040';
      ctx.beginPath(); ctx.ellipse(lx - 3, ly - 1, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
    }

    // Constellation overlay
    if (Game.drawConstellationSky) Game.drawConstellationSky(ctx, W, H, T);

    // Label
    ctx.fillStyle = 'rgba(200,230,255,0.75)';
    ctx.font = 'bold 13px "Segoe UI",sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🌊 Lac Boréal', W / 2, 30);
  }

  // ── PORTAL SCENE (Portail des Astres) ──
  function spawnPortalStar() {
    portalStars.push({
      x: 80 + Math.random() * (Game.W - 160),
      y: Game.FLOOR_Y + 25 + Math.random() * (Game.H - Game.FLOOR_Y - 50),
      life: 0,
      fading: 0,
      phase: Math.random() * Math.PI * 2
    });
  }

  function updatePortalStars() {
    portalSpawnTimer -= Game.dt;
    if (portalSpawnTimer <= 0 && portalStars.length < PORTAL_MAX) {
      spawnPortalStar();
      portalSpawnTimer = PORTAL_SPAWN_INTERVAL + Math.floor(Math.random() * 120);
    }

    const p = Game.player;
    for (let i = portalStars.length - 1; i >= 0; i--) {
      const s = portalStars[i];
      s.life += Game.dt;
      if (s.fading > 0) {
        s.fading += Game.dt;
        if (s.fading > 15) portalStars.splice(i, 1);
        continue;
      }
      const dist = Math.hypot(p.x - s.x, p.y - s.y);
      if (dist < 30) {
        Game.lightConstellationStar();
        s.fading = 1;
        Game.spawnParticles(s.x, s.y, '#78dcff');
        if (Game.playSound) Game.playSound('chime');
      }
    }
  }

  function drawPortalStars() {
    const { ctx, T } = Game;
    portalStars.forEach(s => {
      const yOff = Math.sin((T + s.phase * 30) * 0.06) * 4;
      const scale = s.life < 20 ? s.life / 20 : 1;
      const alpha = s.fading > 0 ? Math.max(0, 1 - s.fading / 15) : 1;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(s.x, s.y + yOff);
      ctx.scale(scale, scale);

      // Outer glow
      const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, 22);
      gr.addColorStop(0, 'rgba(120,220,255,0.7)');
      gr.addColorStop(0.4, 'rgba(180,140,255,0.35)');
      gr.addColorStop(1, 'transparent');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill();

      // 6-pointed star shape
      const pulse = 0.8 + 0.2 * Math.sin(T * 0.06 + s.phase);
      ctx.fillStyle = `rgba(255,248,224,${pulse})`;
      ctx.beginPath();
      for (let k = 0; k < 12; k++) {
        const angle = (k / 12) * Math.PI * 2 - Math.PI / 2;
        const r = k % 2 === 0 ? 10 : 5;
        if (k === 0) ctx.moveTo(Math.cos(angle) * r, Math.sin(angle) * r);
        else ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
      }
      ctx.closePath(); ctx.fill();

      // Bright core
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill();

      ctx.restore();
    });
  }

  function drawPortalBG() {
    const { ctx, W, H, T, FLOOR_Y } = Game;

    // Deep cosmic gradient
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#020010');
    sky.addColorStop(0.4, '#0a0428');
    sky.addColorStop(0.7, '#140838');
    sky.addColorStop(1, '#1a0840');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Nebula patches (radial gradients in purple/blue/pink)
    const nebulae = [
      { x: W * 0.2, y: H * 0.22, r: 120, h: 280, s: 60, l: 30 },
      { x: W * 0.75, y: H * 0.15, r: 100, h: 220, s: 55, l: 25 },
      { x: W * 0.5, y: H * 0.45, r: 150, h: 320, s: 50, l: 22 },
      { x: W * 0.85, y: H * 0.55, r: 90, h: 200, s: 60, l: 28 },
      { x: W * 0.15, y: H * 0.65, r: 110, h: 260, s: 45, l: 20 }
    ];
    nebulae.forEach((n, i) => {
      const nx = n.x + Math.sin(T * 0.002 + i * 1.3) * 12;
      const ny = n.y + Math.cos(T * 0.0015 + i * 0.9) * 8;
      const gr = ctx.createRadialGradient(nx, ny, 0, nx, ny, n.r);
      gr.addColorStop(0, `hsla(${n.h},${n.s}%,${n.l}%,0.18)`);
      gr.addColorStop(0.6, `hsla(${n.h},${n.s - 15}%,${n.l - 8}%,0.06)`);
      gr.addColorStop(1, 'transparent');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.arc(nx, ny, n.r, 0, Math.PI * 2); ctx.fill();
    });

    // Background stars (dense, twinkling)
    for (let i = 0; i < 100; i++) {
      const sx = (i * 97 + 13) % W;
      const sy = (i * 53 + 7) % (H * 0.85);
      const tw = 0.2 + 0.8 * Math.abs(Math.sin(T * 0.02 + i * 1.7));
      const sz = 0.4 + (i % 4) * 0.6;
      const hue = (i * 47) % 360;
      ctx.fillStyle = `hsla(${hue},${30 + (i % 3) * 20}%,80%,${tw * 0.7})`;
      ctx.beginPath(); ctx.arc(sx, sy, sz, 0, Math.PI * 2); ctx.fill();
    }

    // Floating cosmic dust particles
    ctx.save();
    for (let i = 0; i < 35; i++) {
      const dx = ((i * 127 + T * 0.2) % (W + 40)) - 20;
      const dy = ((i * 83 + T * 0.12) % (H + 40)) - 20;
      const sz = 0.8 + (i % 3) * 0.8;
      const hue = 200 + (i * 37) % 120;
      ctx.globalAlpha = 0.12 + 0.08 * Math.sin(T * 0.02 + i);
      ctx.fillStyle = `hsl(${hue},60%,65%)`;
      ctx.beginPath(); ctx.arc(dx, dy, sz, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // ── Cosmic portal ring in center ──
    const cx = W / 2, cy = H * 0.36;
    const portalR = 58;

    // Large outer glow
    const pgr = ctx.createRadialGradient(cx, cy, portalR * 0.4, cx, cy, portalR * 2.2);
    pgr.addColorStop(0, 'rgba(160,100,255,0.18)');
    pgr.addColorStop(0.4, 'rgba(100,40,200,0.08)');
    pgr.addColorStop(1, 'transparent');
    ctx.fillStyle = pgr;
    ctx.beginPath(); ctx.arc(cx, cy, portalR * 2.2, 0, Math.PI * 2); ctx.fill();

    // Portal ring (outer)
    ctx.save();
    const ringPulse = 0.5 + 0.3 * Math.sin(T * 0.03);
    ctx.strokeStyle = `rgba(160,100,255,${ringPulse})`;
    ctx.lineWidth = 4;
    ctx.shadowColor = '#a040ff';
    ctx.shadowBlur = 25;
    ctx.beginPath(); ctx.arc(cx, cy, portalR, 0, Math.PI * 2); ctx.stroke();

    // Inner ring
    ctx.strokeStyle = `rgba(120,220,255,${0.3 + 0.2 * Math.sin(T * 0.04 + 1)})`;
    ctx.lineWidth = 2;
    ctx.shadowColor = '#78dcff';
    ctx.shadowBlur = 18;
    ctx.beginPath(); ctx.arc(cx, cy, portalR * 0.65, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();

    // Portal swirl particles orbiting
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2 + T * 0.018;
      const dist = portalR * (0.25 + 0.55 * ((i % 4) / 4));
      const px = cx + Math.cos(angle) * dist;
      const py = cy + Math.sin(angle) * dist;
      const gr = ctx.createRadialGradient(px, py, 0, px, py, 4);
      const pAlpha = 0.4 + 0.3 * Math.sin(T * 0.05 + i * 0.8);
      gr.addColorStop(0, `rgba(180,140,255,${pAlpha})`);
      gr.addColorStop(1, 'transparent');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.arc(px, py, 4, 0, Math.PI * 2); ctx.fill();
    }

    // Portal center glow
    const cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, portalR * 0.45);
    const centerPulse = 0.15 + 0.1 * Math.sin(T * 0.025);
    cg.addColorStop(0, `rgba(200,170,255,${centerPulse})`);
    cg.addColorStop(1, 'transparent');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.arc(cx, cy, portalR * 0.45, 0, Math.PI * 2); ctx.fill();

    // Portal text
    ctx.save();
    ctx.fillStyle = 'rgba(200,180,255,0.5)';
    ctx.font = 'italic 11px "Segoe UI",sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Portail des Astres', cx, cy + portalR + 20);
    ctx.restore();

    // Floor area (subtle cosmic ground)
    const fg = ctx.createLinearGradient(0, FLOOR_Y, 0, H);
    fg.addColorStop(0, 'rgba(20,8,50,0.5)');
    fg.addColorStop(1, '#0a0420');
    ctx.fillStyle = fg;
    ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);

    // Floor line
    const sg = ctx.createLinearGradient(0, 0, W, 0);
    sg.addColorStop(0, 'rgba(160,100,255,0)');
    sg.addColorStop(0.3, 'rgba(160,100,255,0.15)');
    sg.addColorStop(0.5, 'rgba(160,100,255,0.35)');
    sg.addColorStop(0.7, 'rgba(160,100,255,0.15)');
    sg.addColorStop(1, 'rgba(160,100,255,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, FLOOR_Y - 1, W, 2);

    // Subtle floor grid
    ctx.strokeStyle = 'rgba(120,100,200,0.025)';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 80) { ctx.beginPath(); ctx.moveTo(x, FLOOR_Y); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = FLOOR_Y; y < H; y += 42) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    // Update and draw portal stars (collectibles)
    updatePortalStars();
    drawPortalStars();

    // Star count display
    ctx.fillStyle = 'rgba(200,200,255,0.6)';
    ctx.font = '12px "Segoe UI",sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`⭐ ${Game.starCount}/${Game.totalStars}`, W - 20, 30);

    // Label
    ctx.fillStyle = 'rgba(200,180,255,0.8)';
    ctx.font = 'bold 13px "Segoe UI",sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('💫 Portail des Astres', W / 2, 30);
  }

  // ── Scene definitions ──
  scenes.shop = {
    draw: drawShopBG,
    exits: [
      { edge: 'left', label: '🌲 Forêt', target: 'forest' },
      { edge: 'right', label: '🌊 Lac', target: 'lake' },
      { edge: 'up', label: '💫 Portail', target: 'portal' }
    ]
  };

  scenes.forest = {
    draw: drawForestBG,
    exits: [
      { edge: 'right', label: '🌟 Boutique', target: 'shop' }
    ]
  };

  scenes.lake = {
    draw: drawLakeBG,
    exits: [
      { edge: 'left', label: '🌟 Boutique', target: 'shop' }
    ]
  };

  scenes.portal = {
    draw: drawPortalBG,
    exits: [
      { edge: 'down', label: '🌟 Boutique', target: 'shop' }
    ]
  };

  // ── Exit markers ──
  function drawExitMarkers() {
    const { ctx, W, H, FLOOR_Y, T } = Game;
    const scene = scenes[current];
    if (!scene) return;

    scene.exits.forEach(exit => {
      const pulse = 0.7 + 0.3 * Math.sin(T * 0.06);
      let x, y, arrow;

      switch (exit.edge) {
        case 'left':
          x = 30; y = FLOOR_Y + (H - FLOOR_Y) * 0.4; arrow = '◀';
          break;
        case 'right':
          x = W - 30; y = FLOOR_Y + (H - FLOOR_Y) * 0.4; arrow = '▶';
          break;
        case 'up':
          x = W / 2; y = FLOOR_Y + 14; arrow = '▲';
          break;
        case 'down':
          x = W / 2; y = H - 28; arrow = '▼';
          break;
      }

      // Portal glow
      const gr = ctx.createRadialGradient(x, y, 2, x, y, 32);
      gr.addColorStop(0, `rgba(140,180,255,${0.35 * pulse})`);
      gr.addColorStop(1, 'transparent');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.arc(x, y, 32, 0, Math.PI * 2); ctx.fill();

      // Arrow
      ctx.fillStyle = `rgba(220,230,255,${pulse})`;
      ctx.font = 'bold 22px "Segoe UI",sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(arrow, x, y);

      // Label
      ctx.font = 'bold 11px "Segoe UI",sans-serif';
      ctx.fillStyle = 'rgba(220,230,255,0.85)';
      if (exit.edge === 'up') {
        ctx.fillText(exit.label, x, y - 28);
      } else if (exit.edge === 'down') {
        ctx.fillText(exit.label, x, y + 24);
      } else {
        ctx.fillText(exit.label, x, y + 26);
      }
    });
  }

  // ── Exit detection (supports left, right, up, down) ──
  function playerAtExit() {
    const { player, W, H, FLOOR_Y } = Game;
    const scene = scenes[current];
    if (!scene) return null;
    for (const exit of scene.exits) {
      if (exit.edge === 'left' && player.x <= 36) return exit;
      if (exit.edge === 'right' && player.x >= W - 36) return exit;
      if (exit.edge === 'up' && player.y <= FLOOR_Y + 16) return exit;
      if (exit.edge === 'down' && player.y >= H - 32) return exit;
    }
    return null;
  }

  Game.tryEnterExit = function() {
    const exit = playerAtExit();
    if (!exit || transition) return false;
    transition = {
      phase: 'out',
      startMs: performance.now(),
      targetScene: exit.target,
      fromEdge: exit.edge
    };
    if (Game.playSound) Game.playSound('chime');
    return true;
  };

  Game.drawSceneBG = function() {
    const scene = scenes[current];
    if (scene) scene.draw();
    drawExitMarkers();
  };

  Game.drawSceneTransition = function() {
    if (!transition) return;
    const { ctx, W, H, FLOOR_Y } = Game;
    const elapsed = performance.now() - transition.startMs;

    let alpha;
    if (transition.phase === 'out') {
      alpha = Math.min(1, elapsed / FADE_MS);
      if (elapsed >= FADE_MS) {
        // Swap scene and position player at opposite edge
        current = transition.targetScene;
        const from = transition.fromEdge;
        let enterFrom;

        if (from === 'left') enterFrom = 'right';
        else if (from === 'right') enterFrom = 'left';
        else if (from === 'up') enterFrom = 'down';
        else enterFrom = 'up';

        switch (enterFrom) {
          case 'left':
            Game.player.x = 60;
            Game.player.y = FLOOR_Y + (H - FLOOR_Y) * 0.4;
            break;
          case 'right':
            Game.player.x = W - 60;
            Game.player.y = FLOOR_Y + (H - FLOOR_Y) * 0.4;
            break;
          case 'up':
            Game.player.x = W / 2;
            Game.player.y = FLOOR_Y + 15;
            break;
          case 'down':
            Game.player.x = W / 2;
            Game.player.y = H - 40;
            break;
        }

        // Clear gems for new zone
        if (Game.gems) Game.gems.length = 0;
        // Reset portal stars on scene change
        portalStars = [];
        portalSpawnTimer = 80;
        // Switch zone ambient BGM
        if (Game.switchZoneBGM) Game.switchZoneBGM(current);

        transition.phase = 'in';
        transition.startMs = performance.now();
      }
    } else {
      alpha = Math.max(0, 1 - elapsed / FADE_MS);
      if (elapsed >= FADE_MS) transition = null;
    }

    ctx.save();
    ctx.fillStyle = `rgba(5,5,15,${alpha})`;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  };

  Game.getCurrentScene = function() { return current; };
  Game.isTransitioning = function() { return transition !== null; };
})();
