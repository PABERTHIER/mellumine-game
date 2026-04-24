// Day/night cycle: tints the pre-rendered parallax + modulates dynamic elements
(function() {
  'use strict';
  const CYCLE_MS = 120000; // 2 minute full cycle
  const START = performance.now();

  // Keyframes: t∈[0,1], overlay color + alpha, ambient hints
  // 0.00 day, 0.25 sunset, 0.50 night, 0.75 dawn, 1.00 day
  const KEYFRAMES = [
    { t: 0.00, overlay: [255, 220, 180], alpha: 0.00, glow: 0.0, label: 'day' },
    { t: 0.22, overlay: [255, 140,  80], alpha: 0.22, glow: 0.3, label: 'sunset' },
    { t: 0.35, overlay: [120,  60, 140], alpha: 0.45, glow: 0.7, label: 'dusk' },
    { t: 0.55, overlay: [ 20,  15,  55], alpha: 0.55, glow: 1.0, label: 'night' },
    { t: 0.78, overlay: [160, 120, 200], alpha: 0.35, glow: 0.6, label: 'dawn' },
    { t: 1.00, overlay: [255, 220, 180], alpha: 0.00, glow: 0.0, label: 'day' }
  ];

  function lerp(a, b, k) { return a + (b - a) * k; }

  function sample(t) {
    for (let i = 0; i < KEYFRAMES.length - 1; i++) {
      const a = KEYFRAMES[i], b = KEYFRAMES[i + 1];
      if (t >= a.t && t <= b.t) {
        const k = (t - a.t) / (b.t - a.t);
        return {
          r: lerp(a.overlay[0], b.overlay[0], k),
          g: lerp(a.overlay[1], b.overlay[1], k),
          b: lerp(a.overlay[2], b.overlay[2], k),
          alpha: lerp(a.alpha, b.alpha, k),
          glow: lerp(a.glow, b.glow, k)
        };
      }
    }
    return { r: 255, g: 220, b: 180, alpha: 0, glow: 0 };
  }

  Game.getDayNight = function() {
    const t = ((performance.now() - START) % CYCLE_MS) / CYCLE_MS;
    const s = sample(t);
    s.phase = t;
    return s;
  };

  Game.drawDayNightOverlay = function() {
    const { ctx, W, H } = Game;
    const s = Game.getDayNight();
    if (s.alpha < 0.01) return;
    ctx.save();
    ctx.globalCompositeOperation = 'overlay';
    ctx.fillStyle = `rgba(${s.r|0},${s.g|0},${s.b|0},${s.alpha})`;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  };
})();
