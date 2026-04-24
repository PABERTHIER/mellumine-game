// Plushies displayed on pedestals in the world
(function() {
  'use strict';
  const PRODUCT_SIZE = 90;

  function drawGlow(p, intensity) {
    const { ctx } = Game;
    ctx.save();
    const gr = ctx.createRadialGradient(p.x, p.y - 40, 5, p.x, p.y - 40, 62);
    gr.addColorStop(0, p.glowCol); gr.addColorStop(1, 'transparent');
    ctx.globalAlpha = intensity * 0.6; ctx.fillStyle = gr;
    ctx.beginPath(); ctx.arc(p.x, p.y - 40, 62, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawProductImage(p) {
    const { ctx, T } = Game;
    const img = Game.SELL_IMGS[p.id];
    if (!img || !img.complete || !img.naturalWidth) return;
    const bob = Math.sin(T * 0.045 + p.id) * 3.5;
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.drawImage(img, p.x - PRODUCT_SIZE / 2, p.y - PRODUCT_SIZE - 32 + bob, PRODUCT_SIZE, PRODUCT_SIZE);
    ctx.restore();
  }

  function drawLabel(p, isNear) {
    const { ctx } = Game;
    ctx.globalAlpha = isNear ? 1 : 0.65;
    ctx.fillStyle = '#DCC8FF'; ctx.font = '11px "Segoe UI",sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.fillText(p.name, p.x, p.y + 14);
    ctx.globalAlpha = 1;
  }

  function drawBuyPrompt(p) {
    const { ctx, T } = Game;
    const by = p.y - 148 + Math.sin(T * 0.1) * 4;

    ctx.fillStyle = 'rgba(8,20,12,0.92)';
    ctx.beginPath(); ctx.roundRect(p.x - 46, by - 13, 92, 26, 13); ctx.fill();
    ctx.strokeStyle = 'rgba(80,200,120,0.8)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = 'rgba(8,20,12,0.92)';
    ctx.beginPath();
    ctx.moveTo(p.x - 5, by + 13); ctx.lineTo(p.x + 5, by + 13); ctx.lineTo(p.x, by + 21);
    ctx.fill();

    ctx.fillStyle = '#fff'; ctx.font = 'bold 11.5px "Segoe UI",sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('[ E ] Acheter', p.x, by);
  }

  Game.drawPlushies = function() {
    const { player, REACH, T } = Game;
    Game.PLUSHIES.forEach(p => {
      const dist = Math.hypot(player.x - p.x, player.y - p.y);
      const isNear = dist < REACH;
      const intensity = isNear ? 1 : 0.35 + 0.2 * Math.sin(T * 0.04);

      drawGlow(p, intensity);
      Game.drawPedestal(p.x, p.y, p.pedCol);
      drawProductImage(p);
      drawLabel(p, isNear);
      if (isNear) drawBuyPrompt(p);
    });
  };
})();
