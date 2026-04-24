/* js/audio.js — 🌌 Mellumine Shop 🌠
   Sound effects + zone-dependent ambient BGM.
   IIFE attaching to global Game. */
;(function () {
  'use strict';

  var ctx = null;
  var masterGain = null;
  var muted = false;
  var started = false;
  var currentZone = null;
  var switchSeq = 0;      // incremented on every zone switch to cancel stale timers
  var zoneGain = null;    // per-zone gain node for clean crossfading

  // Active ambient nodes (for cleanup on zone switch)
  var ambientNodes = [];
  var ambientGain = null;

  /* ── Init ───────────────────────────────────────────── */
  function ensureStarted () {
    if (started) return;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      masterGain = ctx.createGain();
      masterGain.gain.value = 0.6;
      masterGain.connect(ctx.destination);

      ambientGain = ctx.createGain();
      ambientGain.gain.value = 0.25;
      ambientGain.connect(masterGain);

      started = true;
    } catch (_) {}
  }

  /* ── Mute toggle ────────────────────────────────────── */
  function toggleMute () {
    muted = !muted;
    if (masterGain) {
      masterGain.gain.setTargetAtTime(muted ? 0 : 0.6, ctx.currentTime, 0.05);
    }
    return muted;
  }

  /* ── Helper: noise buffer (SFX only) ────────────────── */
  function createNoiseBuffer (duration) {
    var len = ctx.sampleRate * duration;
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  /* ── Helper: detuned-trio pad with slow fade-in ─────── */
  // Three oscillators detuned at -3/0/+3 cents blend into a warm, living tone.
  // `dest` is the zone gain node; `reverbIn` is optional reverb send.
  function addPad (baseFreq, gain, dest, reverbIn, attackTime) {
    var at = attackTime || 2.0;
    [-3, 0, 3].forEach(function (cents) {
      var osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = baseFreq * Math.pow(2, cents / 1200);
      var g = ctx.createGain();
      g.gain.setValueAtTime(0, ctx.currentTime);
      g.gain.linearRampToValueAtTime(gain / 3, ctx.currentTime + at);
      osc.connect(g);
      g.connect(dest);
      if (reverbIn) g.connect(reverbIn);
      osc.start();
      ambientNodes.push(osc, g);
    });
  }

  /* ── Helper: feedback reverb chain ──────────────────── */
  // Returns the delay input node. Connect audio here to add reverb tail.
  // Output flows to `dest` through a wet gain.
  function createReverb (delayTime, feedbackAmt, filterFreq, dest) {
    var delay = ctx.createDelay(2.5);
    delay.delayTime.value = delayTime;
    var fb = ctx.createGain();
    fb.gain.value = feedbackAmt;
    var filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = filterFreq;
    var wet = ctx.createGain();
    wet.gain.value = 0.38;
    delay.connect(filt);
    filt.connect(fb);
    fb.connect(delay);
    delay.connect(wet);
    wet.connect(dest);
    ambientNodes.push(delay, fb, filt, wet);
    return delay;
  }

  /* ── Zone BGM: Shop — "Lumière Douce" ───────────────── */
  // Calm celestial pad: A3–E4–B4 open 5th voicing, occasional soft bells.
  function startShopBGM (seq) {
    var zg = ctx.createGain();
    zg.gain.setValueAtTime(0, ctx.currentTime);
    zg.gain.linearRampToValueAtTime(1.0, ctx.currentTime + 1.8);
    zg.connect(ambientGain);
    zoneGain = zg;
    ambientNodes.push(zg);

    var rev = createReverb(0.80, 0.30, 700, zg);
    addPad(220,  0.055, zg, rev, 2.5);  // A3
    addPad(330,  0.045, zg, rev, 3.0);  // E4
    addPad(494,  0.035, zg, rev, 3.5);  // B4
    addPad(880,  0.012, zg, rev, 4.5);  // A5 shimmer

    function bell () {
      if (!started || switchSeq !== seq) return;
      var tones = [880, 1108.7, 1320];
      var osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = tones[Math.floor(Math.random() * tones.length)];
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.028, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 4.0);
      osc.connect(g);
      g.connect(zg);
      g.connect(rev);
      osc.start();
      osc.stop(ctx.currentTime + 4.0);
      setTimeout(bell, 7000 + Math.random() * 10000);
    }
    setTimeout(bell, 3000 + Math.random() * 4000);
  }

  /* ── Zone BGM: Forest — "Murmure Sylvain" ───────────── */
  // Deep earthy pad D2–A2–D3, very quiet; distant fairy shimmer F#4–B4.
  function startForestBGM (seq) {
    var zg = ctx.createGain();
    zg.gain.setValueAtTime(0, ctx.currentTime);
    zg.gain.linearRampToValueAtTime(1.0, ctx.currentTime + 2.2);
    zg.connect(ambientGain);
    zoneGain = zg;
    ambientNodes.push(zg);

    var rev = createReverb(1.10, 0.28, 600, zg);
    addPad(73.4, 0.038, zg, rev, 3.0);  // D2 — grounding bass
    addPad(110,  0.032, zg, rev, 3.8);  // A2
    addPad(147,  0.028, zg, rev, 4.5);  // D3
    addPad(370,  0.012, zg, rev, 5.5);  // F#4 shimmer
    addPad(494,  0.009, zg, rev, 6.0);  // B4 shimmer

    function forestBell () {
      if (!started || switchSeq !== seq) return;
      var tones = [740, 880, 988];
      var osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = tones[Math.floor(Math.random() * tones.length)];
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.014, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 5.0);
      osc.connect(g);
      g.connect(zg);
      g.connect(rev);
      osc.start();
      osc.stop(ctx.currentTime + 5.0);
      setTimeout(forestBell, 14000 + Math.random() * 18000);
    }
    setTimeout(forestBell, 6000 + Math.random() * 6000);
  }

  /* ── Zone BGM: Lake — "Reflets Stellaires" ──────────── */
  // Crystalline E-major pad E4–G#4–B4, water-crystal pings.
  function startLakeBGM (seq) {
    var zg = ctx.createGain();
    zg.gain.setValueAtTime(0, ctx.currentTime);
    zg.gain.linearRampToValueAtTime(1.0, ctx.currentTime + 1.5);
    zg.connect(ambientGain);
    zoneGain = zg;
    ambientNodes.push(zg);

    var rev = createReverb(0.90, 0.38, 1200, zg);
    addPad(330,   0.042, zg, rev, 2.0);  // E4
    addPad(415.3, 0.038, zg, rev, 2.5);  // G#4
    addPad(494,   0.032, zg, rev, 3.0);  // B4
    addPad(988,   0.010, zg, rev, 4.0);  // B5 shimmer

    function waterPing () {
      if (!started || switchSeq !== seq) return;
      var tones = [1320, 1568, 1760, 1980, 2093];
      var osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = tones[Math.floor(Math.random() * tones.length)];
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.016, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 2.8);
      osc.connect(g);
      g.connect(zg);
      g.connect(rev);
      osc.start();
      osc.stop(ctx.currentTime + 2.8);
      setTimeout(waterPing, 2500 + Math.random() * 4500);
    }
    setTimeout(waterPing, 1000);
  }

  /* ── Zone BGM: Portal — "Voix des Étoiles" ──────────── */
  // Ethereal A-major-9 chord with cosmic sparkle pings and long reverb tail.
  function startPortalBGM (seq) {
    var zg = ctx.createGain();
    zg.gain.setValueAtTime(0, ctx.currentTime);
    zg.gain.linearRampToValueAtTime(1.0, ctx.currentTime + 2.0);
    zg.connect(ambientGain);
    zoneGain = zg;
    ambientNodes.push(zg);

    var rev = createReverb(1.20, 0.42, 1500, zg);
    addPad(220,   0.040, zg, rev, 2.0);  // A3
    addPad(277.2, 0.035, zg, rev, 2.5);  // C#4
    addPad(330,   0.032, zg, rev, 3.0);  // E4
    addPad(415.3, 0.026, zg, rev, 3.5);  // G#4
    addPad(440,   0.022, zg, rev, 4.0);  // A4
    addPad(660,   0.015, zg, rev, 4.5);  // E5

    function sparkle () {
      if (!started || switchSeq !== seq) return;
      var osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = 1760 + Math.random() * 1320;
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.020, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.5);
      osc.connect(g);
      g.connect(zg);
      g.connect(rev);
      osc.start();
      osc.stop(ctx.currentTime + 1.5);
      setTimeout(sparkle, 1000 + Math.random() * 2800);
    }
    setTimeout(sparkle, 600);
  }

  /* ── Switch zone BGM (smooth crossfade) ─────────────── */
  function switchZoneBGM (sceneName) {
    if (!started) return;
    if (currentZone === sceneName) return;

    currentZone = sceneName;
    var seq = ++switchSeq;

    var oldNodes = ambientNodes.slice();
    var oldZg = zoneGain;
    ambientNodes = [];
    zoneGain = null;

    function startNewBGM () {
      if (seq !== switchSeq) return;
      switch (sceneName) {
        case 'forest':  startForestBGM(seq); break;
        case 'lake':    startLakeBGM(seq);   break;
        case 'portal':  startPortalBGM(seq); break;
        case 'shop':
        default:        startShopBGM(seq);   break;
      }
    }

    if (oldZg && oldNodes.length > 0) {
      // Fade out old zone, then kill nodes and start new zone
      oldZg.gain.cancelScheduledValues(ctx.currentTime);
      oldZg.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
      setTimeout(function () {
        oldNodes.forEach(function (n) {
          try { if (n.stop) n.stop(ctx.currentTime); n.disconnect(); } catch (_) {}
        });
        startNewBGM();
      }, 500);
    } else {
      // No prior zone — start immediately
      startNewBGM();
    }
  }

  /* ── Sound effects ──────────────────────────────────── */
  function playSound (id) {
    ensureStarted();
    if (!ctx || muted) return;

    var now = ctx.currentTime;

    switch (id) {
      case 'footstep': {
        var o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.value = 120 + Math.random() * 40;
        var g = ctx.createGain();
        g.gain.setValueAtTime(0.08, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        o.connect(g); g.connect(masterGain);
        o.start(now); o.stop(now + 0.08);
        break;
      }
      case 'land': {
        var o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(300, now);
        o.frequency.exponentialRampToValueAtTime(60, now + 0.15);
        var g = ctx.createGain();
        g.gain.setValueAtTime(0.12, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        o.connect(g); g.connect(masterGain);
        o.start(now); o.stop(now + 0.15);
        break;
      }
      case 'chime': {
        var o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.value = 880 + Math.random() * 200;
        var g = ctx.createGain();
        g.gain.setValueAtTime(0.1, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
        o.connect(g); g.connect(masterGain);
        o.start(now); o.stop(now + 0.6);
        break;
      }
      case 'cart': {
        var o = ctx.createOscillator();
        o.type = 'square';
        o.frequency.setValueAtTime(440, now);
        o.frequency.setValueAtTime(550, now + 0.05);
        o.frequency.setValueAtTime(660, now + 0.1);
        var g = ctx.createGain();
        g.gain.setValueAtTime(0.06, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        o.connect(g); g.connect(masterGain);
        o.start(now); o.stop(now + 0.2);
        break;
      }
      case 'portal': {
        // Whoosh + shimmer
        var n = ctx.createBufferSource();
        n.buffer = createNoiseBuffer(0.8);
        var f = ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.setValueAtTime(200, now);
        f.frequency.exponentialRampToValueAtTime(4000, now + 0.3);
        f.frequency.exponentialRampToValueAtTime(800, now + 0.6);
        f.Q.value = 2;
        var g = ctx.createGain();
        g.gain.setValueAtTime(0.15, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
        n.connect(f); f.connect(g); g.connect(masterGain);
        n.start(now); n.stop(now + 0.8);
        // Shimmer overlay
        var s = ctx.createOscillator();
        s.type = 'sine';
        s.frequency.setValueAtTime(600, now);
        s.frequency.exponentialRampToValueAtTime(2000, now + 0.4);
        var sg = ctx.createGain();
        sg.gain.setValueAtTime(0.06, now);
        sg.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
        s.connect(sg); sg.connect(masterGain);
        s.start(now); s.stop(now + 0.5);
        break;
      }
      case 'star': {
        // Bright ping
        var o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.value = 1200 + Math.random() * 600;
        var g = ctx.createGain();
        g.gain.setValueAtTime(0.12, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
        o.connect(g); g.connect(masterGain);
        o.start(now); o.stop(now + 0.4);
        // Harmonic
        var o2 = ctx.createOscillator();
        o2.type = 'sine';
        o2.frequency.value = 2400 + Math.random() * 800;
        var g2 = ctx.createGain();
        g2.gain.setValueAtTime(0.04, now);
        g2.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        o2.connect(g2); g2.connect(masterGain);
        o2.start(now); o2.stop(now + 0.25);
        break;
      }
      case 'aria': {
        // Soft chime melody (3 notes)
        var notes = [660, 880, 1100];
        notes.forEach(function (freq, i) {
          var o = ctx.createOscillator();
          o.type = 'sine';
          o.frequency.value = freq;
          var g = ctx.createGain();
          var t = now + i * 0.2;
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(0.08, t + 0.05);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.8);
          o.connect(g); g.connect(masterGain);
          o.start(t); o.stop(t + 0.8);
        });
        break;
      }
    }
  }

  /* ── Autoplay policy ────────────────────────────────── */
  function initAudio () {
    // On first non-toggle interaction, start audio context and zone BGM
    var handler = function () {
      ensureStarted();
      document.removeEventListener('click', handler);
      document.removeEventListener('keydown', handler);
      document.removeEventListener('touchstart', handler);
      var startBGM = function () {
        switchZoneBGM(Game.getCurrentScene ? Game.getCurrentScene() : 'shop');
      };
      if (ctx) {
        if (ctx.state === 'suspended') ctx.resume().then(startBGM);
        else startBGM();
      }
    };
    document.addEventListener('click', handler);
    document.addEventListener('keydown', handler);
    document.addEventListener('touchstart', handler);

    var btn = document.getElementById('audio-toggle');
    if (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        ensureStarted();
        var doToggle = function () {
          var isMuted = toggleMute();
          btn.textContent = isMuted ? '🔇' : '🔊';
          // Start BGM only when unmuting for the first time
          if (!isMuted && !currentZone) {
            switchZoneBGM(Game.getCurrentScene ? Game.getCurrentScene() : 'shop');
          }
        };
        if (ctx && ctx.state === 'suspended') ctx.resume().then(doToggle);
        else doToggle();
      });
    }
  }

  /* ── Attach to Game ─────────────────────────────────── */
  Game.ensureStarted   = ensureStarted;
  Game.playSound       = playSound;
  Game.toggleMute      = toggleMute;
  Game.initAudio       = initAudio;
  Game.switchZoneBGM   = switchZoneBGM;
})();
