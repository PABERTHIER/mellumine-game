// WebRTC multiplayer using native RTCPeerConnection + PeerJS public broker (WebSocket protocol).
// No external libs. Any player in the same "room" sees the others' chibis as ghosts.
(function() {
  'use strict';
  const BROKER_URL = 'wss://0.peerjs.com/peerjs';
  const BROKER_KEY = 'peerjs';
  const ICE = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };
  const SYNC_HZ = 10;
  const STALE_MS = 4000;
  const HEARTBEAT_MS = 20000;

  const state = {
    myId: null,
    roomId: null,
    isHost: false,
    ws: null,
    wsReady: false,
    peers: {},       // peerId -> { pc, channel }
    remotes: {},     // peerId -> { x, y, facing, scene, name, color, accessory, lastSeen }
    syncTimer: null,
    heartbeatTimer: null
  };

  // ── Utils ──
  const rand = () => Math.random().toString(36).slice(2, 11);

  function log(...args) {
    if (Game.MP_DEBUG) console.log('[MP]', ...args);
  }

  function wsSend(msg) {
    if (state.ws && state.wsReady) {
      state.ws.send(JSON.stringify(msg));
    }
  }

  function setStatus(text, kind) {
    const el = document.getElementById('mp-status');
    if (!el) return;
    el.textContent = text;
    el.className = 'mp-status ' + (kind || '');
  }

  function refreshPeerCountBadge() {
    const badge = document.getElementById('mp-count');
    if (!badge) return;
    const n = Object.keys(state.peers).length;
    if (n > 0) {
      badge.textContent = n + 1; // including self
      badge.style.display = 'flex';
    } else {
      badge.style.display = 'none';
    }
  }

  // ── Broker (PeerJS public cloud, spoken via raw WebSocket) ──
  function connectBroker() {
    return new Promise((resolve, reject) => {
      const myId = rand() + rand();
      const token = rand();
      const url = `${BROKER_URL}?key=${BROKER_KEY}&id=${myId}&token=${token}&version=1.5.4`;
      const ws = new WebSocket(url);
      state.myId = myId;
      state.ws = ws;

      ws.onopen = () => log('broker ws open');
      ws.onerror = e => { log('broker err', e); reject(e); };
      ws.onclose = () => {
        log('broker closed');
        state.wsReady = false;
      };
      ws.onmessage = e => {
        let msg;
        try { msg = JSON.parse(e.data); } catch (err) { return; }
        handleBrokerMessage(msg, resolve);
      };
    });
  }

  function handleBrokerMessage(msg, onOpen) {
    log('<-', msg.type, msg);
    switch (msg.type) {
      case 'OPEN':
        state.wsReady = true;
        startHeartbeat();
        onOpen && onOpen();
        break;
      case 'ID-TAKEN':
        setStatus('ID pris, réessaie', 'err');
        break;
      case 'OFFER':
        handleIncomingOffer(msg.src, msg.payload);
        break;
      case 'ANSWER':
        handleIncomingAnswer(msg.src, msg.payload);
        break;
      case 'CANDIDATE':
        handleIncomingCandidate(msg.src, msg.payload);
        break;
      case 'EXPIRE':
      case 'LEAVE':
        teardownPeer(msg.src);
        break;
    }
  }

  function startHeartbeat() {
    clearInterval(state.heartbeatTimer);
    state.heartbeatTimer = setInterval(() => wsSend({ type: 'HEARTBEAT' }), HEARTBEAT_MS);
  }

  // ── RTCPeerConnection per remote peer ──
  function createPeerConnection(remoteId, isInitiator) {
    log('create pc', remoteId, isInitiator ? '(initiator)' : '(receiver)');
    const pc = new RTCPeerConnection(ICE);
    const entry = { pc, channel: null };
    state.peers[remoteId] = entry;

    pc.onicecandidate = e => {
      if (e.candidate) {
        wsSend({
          type: 'CANDIDATE',
          src: state.myId,
          dst: remoteId,
          payload: { candidate: e.candidate, type: 'data', connectionId: 'dc_' + remoteId }
        });
      }
    };

    pc.onconnectionstatechange = () => {
      log('pc state', remoteId, pc.connectionState);
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed' || pc.connectionState === 'disconnected') {
        teardownPeer(remoteId);
      }
    };

    const bindChannel = ch => {
      entry.channel = ch;
      ch.onopen = () => {
        log('channel open', remoteId);
        setStatus(`${Object.keys(state.peers).length} voyageur(s) connecté(s)`, 'ok');
        refreshPeerCountBadge();
        // Send our handshake immediately
        sendState();
      };
      ch.onmessage = e => handleChannelMessage(remoteId, e.data);
      ch.onclose = () => teardownPeer(remoteId);
    };

    if (isInitiator) {
      const ch = pc.createDataChannel('chibi', { ordered: false, maxRetransmits: 0 });
      bindChannel(ch);
    } else {
      pc.ondatachannel = e => bindChannel(e.channel);
    }

    return pc;
  }

  async function initiateConnection(remoteId) {
    const pc = createPeerConnection(remoteId, true);
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    wsSend({
      type: 'OFFER',
      src: state.myId,
      dst: remoteId,
      payload: {
        sdp: pc.localDescription,
        type: 'data',
        connectionId: 'dc_' + remoteId,
        browser: 'vanilla',
        label: 'chibi',
        reliable: false,
        serialization: 'json'
      }
    });
  }

  async function handleIncomingOffer(remoteId, payload) {
    const pc = createPeerConnection(remoteId, false);
    await pc.setRemoteDescription(payload.sdp);
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    wsSend({
      type: 'ANSWER',
      src: state.myId,
      dst: remoteId,
      payload: {
        sdp: pc.localDescription,
        type: 'data',
        connectionId: payload.connectionId,
        browser: 'vanilla'
      }
    });
  }

  async function handleIncomingAnswer(remoteId, payload) {
    const entry = state.peers[remoteId];
    if (!entry) return;
    await entry.pc.setRemoteDescription(payload.sdp);
  }

  async function handleIncomingCandidate(remoteId, payload) {
    const entry = state.peers[remoteId];
    if (!entry) return;
    try { await entry.pc.addIceCandidate(payload.candidate); }
    catch (e) { log('addIceCandidate failed', e); }
  }

  function teardownPeer(remoteId) {
    const entry = state.peers[remoteId];
    if (!entry) return;
    try { entry.channel && entry.channel.close(); } catch (e) {}
    try { entry.pc.close(); } catch (e) {}
    delete state.peers[remoteId];
    delete state.remotes[remoteId];
    refreshPeerCountBadge();
    if (Object.keys(state.peers).length === 0) {
      setStatus('En attente de voyageurs...', '');
    } else {
      setStatus(`${Object.keys(state.peers).length} voyageur(s) connecté(s)`, 'ok');
    }
  }

  function broadcast(obj) {
    const payload = JSON.stringify(obj);
    Object.values(state.peers).forEach(entry => {
      if (entry.channel && entry.channel.readyState === 'open') {
        try { entry.channel.send(payload); } catch (e) {}
      }
    });
  }

  Game.mpBroadcast = function(obj) { broadcast(obj); };

  // ── Game state sync ──
  function sendState() {
    const p = Game.player;
    const color = Game.getChibiColor ? Game.getChibiColor() : null;
    const fur = Game.getFurColor ? Game.getFurColor() : null;
    broadcast({
      kind: 'state',
      id: state.myId,
      x: p.x, y: p.y,
      facing: p.facing,
      left: p.left,
      playerState: p.state,
      frame: p.frame,
      jumping: !!p.jumping,
      jumpVel: p.jumpVel || 0,
      jumpY: p.jumpY || 0,
      scene: Game.getCurrentScene ? Game.getCurrentScene() : 'shop',
      name: Game.getChibiName ? Game.getChibiName() : 'Voyageur',
      colorHue: color ? color.hue : 145,
      furHue: fur ? fur.hue : 260,
      accessory: Game.getEquippedAccessory ? Game.getEquippedAccessory() : null,
      charId: Game.getSelectedCharacter ? Game.getSelectedCharacter().id : 'mellumine',
      ariaVisible: !!(Game.aria && Game.aria.visible),
      peerList: Object.keys(state.peers)  // helps new joiners discover siblings
    });
  }

  function clampNum(v, lo, hi) {
    const n = Number(v);
    if (isNaN(n)) return lo;
    return Math.max(lo, Math.min(hi, n));
  }
  function safeStr(v, maxLen) {
    return typeof v === 'string' ? v.slice(0, maxLen) : '';
  }

  function handleChannelMessage(fromId, raw) {
    let msg;
    try { msg = JSON.parse(raw); } catch (e) { return; }
    if (msg.kind === 'state') {
      const existing = state.remotes[fromId];
      const nx = clampNum(msg.x, 0, 2000);
      const ny = clampNum(msg.y, 0, 1200);
      // Validate charId against known characters
      const knownIds = (Game.CHARACTERS || []).map(c => c.id);
      const rawCharId = safeStr(msg.charId, 30);
      const charId = knownIds.includes(rawCharId) ? rawCharId : 'mellumine';

      if (existing) {
        // Only update interpolation targets — let lerp in render do the smoothing
        existing.tx = nx;
        existing.ty = ny;
        existing.facing = safeStr(msg.facing, 10) || 'front';
        existing.left = !!msg.left;
        existing.playerState = safeStr(msg.playerState, 10) || 'idle';
        existing.frame = clampNum(msg.frame, 0, 100000);
        existing.jumping = !!msg.jumping;
        existing.jumpVel = clampNum(msg.jumpVel, -30, 30);
        existing.jumpY = clampNum(msg.jumpY, -200, 0);
        existing.scene = safeStr(msg.scene, 20) || 'shop';
        existing.name = safeStr(msg.name, 20) || 'Voyageur';
        existing.colorHue = clampNum(msg.colorHue, 0, 360);
        existing.furHue = clampNum(msg.furHue, 0, 360);
        existing.accessory = safeStr(msg.accessory, 30) || null;
        existing.charId = charId;
        existing.ariaVisible = !!msg.ariaVisible;
        existing.lastSeen = performance.now();
      } else {
        state.remotes[fromId] = {
          x: nx, y: ny,
          tx: nx, ty: ny,
          facing: safeStr(msg.facing, 10) || 'front',
          left: !!msg.left,
          playerState: safeStr(msg.playerState, 10) || 'idle',
          frame: clampNum(msg.frame, 0, 100000),
          jumping: !!msg.jumping,
          jumpVel: clampNum(msg.jumpVel, -30, 30),
          jumpY: clampNum(msg.jumpY, -200, 0),
          scene: safeStr(msg.scene, 20) || 'shop',
          name: safeStr(msg.name, 20) || 'Voyageur',
          colorHue: clampNum(msg.colorHue, 0, 360),
          furHue: clampNum(msg.furHue, 0, 360),
          accessory: safeStr(msg.accessory, 30) || null,
          charId,
          ariaVisible: !!msg.ariaVisible,
          lastSeen: performance.now()
        };
      }
      // Mesh: if another peer knows siblings we haven't connected to, connect
      if (Array.isArray(msg.peerList)) {
        const peerIds = msg.peerList.slice(0, 20); // cap to prevent spam
        peerIds.forEach(pid => {
          if (typeof pid !== 'string' || pid.length > 30 || !/^[a-z0-9]+$/i.test(pid)) return;
          if (pid !== state.myId && !state.peers[pid]) {
            if (state.myId < pid) initiateConnection(pid);
          }
        });
      }
    } else if (msg.kind === 'gem_spawn') {
      const TIER_MAP = {
        common:    { kind: 'common',    value: 3,  weight: 70, color: '#78dcff', hue: 200, label: 'boreale'  },
        rare:      { kind: 'rare',      value: 10, weight: 25, color: '#c090ff', hue: 280, label: 'cosmique' },
        legendary: { kind: 'legendary', value: 25, weight: 5,  color: '#ffd760', hue: 45,  label: 'sacre'    }
      };
      const tierKind = safeStr(msg.tierKind, 10);
      const tier = TIER_MAP[tierKind];
      const gemId = safeStr(msg.gemId, 15);
      if (tier && gemId && Game.gems && !Game.gems.find(g => g.id === gemId) && Game.gems.length < 12) {
        Game.gems.push({
          id: gemId,
          x: clampNum(msg.x, 0, 2000),
          y: clampNum(msg.y, 0, 1200),
          tier,
          rot: clampNum(msg.rot, 0, Math.PI * 2),
          bob: clampNum(msg.bob, 0, Math.PI * 2),
          life: 0, fading: 0
        });
      }
    } else if (msg.kind === 'gem_collected') {
      const gemId = safeStr(msg.gemId, 15);
      if (gemId && Game.gems) {
        const g = Game.gems.find(gem => gem.id === gemId && gem.fading === 0);
        if (g) {
          g.fading = 1;
          if (Game.spawnParticles) Game.spawnParticles(g.x, g.y, g.tier.color);
        }
      }
    }
  }

  // ── Remote rendering ──
  function pickWalkSpriteKey(r) {
    if (r.facing === 'back') return 'idle_back';
    if (r.facing === 'front') return 'idle_front';
    const f = Math.floor((r.frame || 0) / 6) % 4;
    return r.left ? `walk_left_${f}` : `walk_right_${f}`;
  }

  function pickIdleSpriteKey(r) {
    if (r.facing === 'left') return 'idle_left';
    if (r.facing === 'right') return 'idle_right';
    if (r.facing === 'back') return 'idle_back';
    return 'idle_front';
  }

  Game.drawRemotePlayers = function() {
    if (!Game.getCurrentScene) return;
    const myScene = Game.getCurrentScene();
    const { ctx, T } = Game;
    const now = performance.now();

    Object.entries(state.remotes).forEach(([pid, r]) => {
      if (now - r.lastSeen > STALE_MS) return;
      if (r.scene !== myScene) return;

      // Interpolate toward target for smoothness
      r.x += (r.tx - r.x) * 0.25;
      r.y += (r.ty - r.y) * 0.25;

      const x = r.x, y = r.y;
      const isJumping = !!r.jumping;
      const jumpYOff = isJumping ? (r.jumpY || 0) : 0;

      // Ghost aura (screen blend for visibility, colored by player's chosen aura hue)
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const gr = ctx.createRadialGradient(x, y - 20, 3, x, y - 20, 42);
      gr.addColorStop(0, `hsla(${r.colorHue || 145},80%,75%,0.7)`);
      gr.addColorStop(1, 'transparent');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.arc(x, y - 20, 42, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // Shadow (shrinks as player rises during jump)
      const shadowScale = isJumping ? Math.max(0.3, 1 - Math.abs(jumpYOff) / 60) : 1;
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath(); ctx.ellipse(x, y + 8, 20 * shadowScale, 5.5 * shadowScale, 0, 0, Math.PI * 2); ctx.fill();

      // Pick sprite key — jump takes priority over walk/idle
      const isWalking = !isJumping && r.playerState === 'walk';
      let key;
      if (isJumping) {
        if ((r.jumpVel || 0) < 0) key = 'jump_launch';
        else if ((r.jumpVel || 0) > 0 && (r.jumpY || 0) < 2) key = 'jump_apex';
        else key = 'jump_land';
      } else {
        key = isWalking ? pickWalkSpriteKey(r) : pickIdleSpriteKey(r);
      }

      // Resolve sprite for this remote player's character
      const remoteCharId = r.charId || 'mellumine';
      const charSprs = (Game.CHAR_SPRS && Game.CHAR_SPRS[remoteCharId])
        || (Game.CHAR_SPRS && Game.CHAR_SPRS['mellumine'])
        || Game.SPR;
      const spr = charSprs[key];

      // Pseudo-player object for accessory drawing
      const pseudoPlayer = {
        facing: r.facing || 'front',
        jumping: isJumping,
        state: r.playerState || 'idle',
        left: !!r.left,
        jumpVel: r.jumpVel || 0
      };

      let headY = y + jumpYOff - 121; // sensible default
      if (spr && spr.complete && spr.naturalWidth) {
        let scale, drawY;
        if (remoteCharId === 'mellumine') {
          // idle_back and idle_front have different native dimensions — auto-scale those
          if (key === 'idle_back' || key === 'idle_front') {
            scale = Game.BODY_H / spr.naturalHeight;
            drawY = y + jumpYOff - Game.BODY_H;
          } else {
            // Use calibrated Mellumine constants for correct feet placement
            scale = isJumping ? Game.JUMP_SCALE : (isWalking ? Game.WALK_SCALE : Game.IDLE_SCALE);
            const feetPx = isJumping ? Game.FEET_PX.jump : (isWalking ? Game.FEET_PX.walk : Game.FEET_PX.idle);
            drawY = y + jumpYOff - feetPx * scale;
          }
        } else {
          // Auto-scale other characters: sprite bottom aligns with ground
          scale = Game.BODY_H / spr.naturalHeight;
          drawY = y + jumpYOff - spr.naturalHeight * scale;
        }
        const dh = spr.naturalHeight * scale;
        const dw = spr.naturalWidth * scale;
        // Head is approximately 15% down from sprite top
        headY = drawY + dh * 0.15;
        ctx.save();
        ctx.globalAlpha = 0.82;
        const furHue = r.furHue || 260;
        if (furHue !== 260) ctx.filter = `hue-rotate(${furHue - 260}deg)`;
        // Mirror jump sprite horizontally when facing left (no left-facing jump sprite)
        if (isJumping && r.left) {
          ctx.translate(x, 0);
          ctx.scale(-1, 1);
          ctx.translate(-x, 0);
        }
        ctx.drawImage(spr, x - dw / 2, drawY, dw, dh);
        ctx.restore();
      }

      // Accessories (wings/aura drawn before sprite in local render, but here we simplify)
      if (r.accessory && Game.drawAccessory) {
        Game.drawAccessory(r.accessory, x, headY, pseudoPlayer);
      }

      // Aria companion (small sprite near remote player if they have it unlocked)
      if (r.ariaVisible && Game._ariaImg && Game._ariaImg.complete && Game._ariaImg.naturalWidth) {
        const ariaImg = Game._ariaImg;
        const ARIA_H = 40;
        const ariaScale = ARIA_H / ariaImg.naturalHeight;
        const ariaDw = ariaImg.naturalWidth * ariaScale;
        // Float gently beside the remote player
        const ariaX = x + 38;
        const ariaY = y - 50 + Math.sin(T * 0.05) * 4;
        ctx.save();
        ctx.globalAlpha = 0.85;
        ctx.drawImage(ariaImg, ariaX - ariaDw / 2, ariaY - ARIA_H / 2, ariaDw, ARIA_H);
        ctx.restore();
      }

      // Name tag (follows player vertically during jump)
      const label = r.name || 'Voyageur';
      ctx.save();
      ctx.font = 'bold 10.5px "Segoe UI",sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const w = ctx.measureText(label).width + 14;
      ctx.fillStyle = 'rgba(8,20,12,0.78)';
      ctx.beginPath(); ctx.roundRect(x - w / 2, y + jumpYOff - 150, w, 18, 9); ctx.fill();
      ctx.strokeStyle = `hsla(${r.colorHue || 145},80%,65%,0.7)`;
      ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.fillText(label, x, y + jumpYOff - 141);
      ctx.restore();
    });
  };

  // ── Public API: room management ──
  Game.mpCreateRoom = async function() {
    try {
      setStatus('Connexion au broker...', '');
      await connectBroker();
      state.roomId = state.myId;  // my broker id IS the room id for incoming connections
      state.isHost = true;
      setStatus('Salon créé. Partage le lien !', 'ok');
      startSyncLoop();
      return buildShareUrl(state.roomId);
    } catch (e) {
      setStatus('Échec de connexion au broker', 'err');
      throw e;
    }
  };

  Game.mpJoinRoom = async function(hostId) {
    try {
      setStatus('Connexion au broker...', '');
      await connectBroker();
      state.roomId = hostId;
      state.isHost = false;
      setStatus('Connexion au salon...', '');
      await initiateConnection(hostId);
      startSyncLoop();
    } catch (e) {
      setStatus('Échec de connexion', 'err');
      throw e;
    }
  };

  Game.mpLeave = function() {
    clearInterval(state.syncTimer);
    state.syncTimer = null;
    clearInterval(state.heartbeatTimer);
    Object.keys(state.peers).forEach(teardownPeer);
    if (state.ws) { try { state.ws.close(); } catch (e) {} state.ws = null; }
    state.wsReady = false;
    state.roomId = null;
    state.isHost = false;
    setStatus('Mode solo', '');
    refreshPeerCountBadge();
  };

  Game.mpIsActive = function() { return state.ws && state.wsReady; };
  Game.mpGetRoomId = function() { return state.roomId; };

  function buildShareUrl(roomId) {
    const base = location.origin + location.pathname;
    return `${base}#room=${roomId}`;
  }

  function startSyncLoop() {
    clearInterval(state.syncTimer);
    state.syncTimer = setInterval(sendState, 1000 / SYNC_HZ);
  }

  // Read room from URL hash on boot
  Game.mpGetHashRoom = function() {
    const m = location.hash.match(/room=([a-z0-9]+)/i);
    return m ? m[1] : null;
  };
})();
