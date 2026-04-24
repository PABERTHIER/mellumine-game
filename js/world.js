// Shop background overlay: floor, banner, shelves — Mellumine Cosmic Edition
(function() {
  'use strict';
  const { W, H, FLOOR_Y } = Game;

  const SHELF_ITEMS = [
    [.15, .2, '#90B0FF'], [.5, .2, '#C080FF'], [.85, .2, '#80FFD0'],
    [.25, .54, '#FF80C0'], [.75, .54, '#80D0FF'], [.5, .82, '#FFD080']
  ];

  function drawSparkle(ctx, x, y, size) {
    ctx.beginPath();
    ctx.moveTo(x, y - size);
    ctx.lineTo(x + size * 0.25, y - size * 0.25);
    ctx.lineTo(x + size, y);
    ctx.lineTo(x + size * 0.25, y + size * 0.25);
    ctx.lineTo(x, y + size);
    ctx.lineTo(x - size * 0.25, y + size * 0.25);
    ctx.lineTo(x - size, y);
    ctx.lineTo(x - size * 0.25, y - size * 0.25);
    ctx.closePath();
  }

  function drawShelf(x, y, w, h) {
    const { ctx } = Game;
    // Cosmic purple/blue tinting
    ctx.fillStyle = 'rgba(20,15,40,0.75)'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(120,140,220,0.35)'; ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, w, h);

    [.33, .66].forEach(f => {
      ctx.fillStyle = 'rgba(40,30,80,0.9)';
      ctx.fillRect(x, y + h * f - 4, w, 8);
    });

    SHELF_ITEMS.forEach(([rx, ry, c]) => {
      const ix = x + w * rx, iy = y + h * ry;
      ctx.globalAlpha = 0.65; ctx.fillStyle = c;
      ctx.beginPath(); ctx.arc(ix, iy, 7, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.3; ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(ix - 2, iy - 2, 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    });
  }

  function drawFloor() {
    const { ctx } = Game;
    const wg = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
    wg.addColorStop(0, 'rgba(15,5,35,0.0)');
    wg.addColorStop(0.6, 'rgba(15,5,35,0.3)');
    wg.addColorStop(1, 'rgba(25,8,50,0.7)');
    ctx.fillStyle = wg; ctx.fillRect(0, 0, W, FLOOR_Y);

    // Cosmic purple/blue floor gradient
    const fg = ctx.createLinearGradient(0, FLOOR_Y, 0, H);
    fg.addColorStop(0, '#1a0838'); fg.addColorStop(1, '#0d0218');
    ctx.fillStyle = fg; ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);

    // Glowing floor line — cosmic blue
    const sg = ctx.createLinearGradient(0, 0, W, 0);
    sg.addColorStop(0, 'rgba(120,180,255,0)');
    sg.addColorStop(0.3, 'rgba(120,180,255,0.2)');
    sg.addColorStop(0.5, 'rgba(120,180,255,0.45)');
    sg.addColorStop(0.7, 'rgba(120,180,255,0.2)');
    sg.addColorStop(1, 'rgba(120,180,255,0)');
    ctx.fillStyle = sg; ctx.fillRect(0, FLOOR_Y - 2, W, 4);

    // Subtle floor grid — blue tint
    ctx.strokeStyle = 'rgba(120,140,200,0.025)'; ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 80) { ctx.beginPath(); ctx.moveTo(x, FLOOR_Y); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = FLOOR_Y; y < H; y += 42) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  }

  function drawBanner() {
    const { ctx, T } = Game;
    // Cosmic border line
    ctx.strokeStyle = 'rgba(120,160,255,0.35)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, 22); ctx.lineTo(W, 22); ctx.stroke();

    // Star/sparkle decorations instead of leaves
    for (let x = 30; x < W - 30; x += 55) {
      ctx.save();
      ctx.translate(x + 27, 36);
      ctx.rotate(Math.sin(x * 0.05 + T * 0.005) * 0.15);
      const hue = 220 + x * 0.06;
      const lightness = 45 + Math.sin(x) * 10;
      ctx.fillStyle = `hsl(${hue},55%,${lightness}%)`;
      ctx.globalAlpha = 0.5;
      drawSparkle(ctx, 0, 0, 6);
      ctx.fill();
      // Tiny highlight
      ctx.fillStyle = `hsla(${hue},70%,80%,0.4)`;
      ctx.beginPath(); ctx.arc(0, 0, 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Banner background — cosmic deep blue/purple
    ctx.fillStyle = 'rgba(10,10,35,0.88)';
    ctx.beginPath(); ctx.roundRect(W / 2 - 155, 50, 310, 44, 9); ctx.fill();
    // Banner border — cosmic blue
    ctx.strokeStyle = 'rgba(120,160,255,0.7)'; ctx.lineWidth = 2; ctx.stroke();

    // Banner text
    ctx.fillStyle = '#D0E0FF';
    ctx.font = 'bold 17px "Segoe UI",sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('🌌 Mellumine Shop 🌠', W / 2, 72);
  }

  Game.drawShopOverlay = function() {
    drawFloor();
    drawBanner();
    drawShelf(20, 180, 115, 190);
    drawShelf(W - 135, 180, 115, 190);
  };

  Game.drawPedestal = function(x, y, col) {
    const { ctx } = Game;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(x, y + 9, 33, 8, 0, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = col; ctx.globalAlpha = 0.78;
    ctx.beginPath();
    ctx.moveTo(x - 36, y); ctx.lineTo(x + 36, y);
    ctx.lineTo(x + 28, y - 26); ctx.lineTo(x - 28, y - 26);
    ctx.closePath(); ctx.fill();

    const tg = ctx.createLinearGradient(x - 30, y - 26, x + 30, y - 26);
    tg.addColorStop(0, Game.lighten(col, 25));
    tg.addColorStop(1, Game.lighten(col, 45));
    ctx.fillStyle = tg;
    ctx.beginPath(); ctx.ellipse(x, y - 26, 30, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;

    ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x - 22, y - 10); ctx.lineTo(x + 22, y - 10); ctx.stroke();
  };
})();
