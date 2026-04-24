// Multiplayer UI wiring: opens/closes the MP modal, handles create/join/leave, auto-join via URL hash
(function() {
  'use strict';
  const $ = id => document.getElementById(id);

  function openModal() {
    const overlay = $('mp-overlay');
    if (overlay) overlay.classList.add('on');
    syncLeaveVisibility();
  }

  function closeModal() {
    const overlay = $('mp-overlay');
    if (overlay) overlay.classList.remove('on');
  }

  function syncLeaveVisibility() {
    const leave = $('mp-leave');
    if (leave) leave.style.display = Game.mpIsActive() ? 'inline-block' : 'none';
  }

  function extractRoomId(raw) {
    if (!raw) return null;
    const m = raw.match(/room=([a-z0-9]+)/i);
    if (m) return m[1];
    // Allow pasting just the ID
    return raw.trim().replace(/[^a-z0-9]/gi, '') || null;
  }

  async function onCreate() {
    const btn = $('mp-create');
    btn.disabled = true;
    try {
      const url = await Game.mpCreateRoom();
      const input = $('mp-share-url');
      input.value = url;
      $('mp-share').style.display = 'flex';
      syncLeaveVisibility();
      if (history.replaceState) history.replaceState(null, '', `#room=${Game.mpGetRoomId()}`);
    } finally {
      btn.disabled = false;
    }
  }

  async function onJoin() {
    const input = $('mp-join-url');
    const id = extractRoomId(input.value);
    if (!id) return;
    const btn = $('mp-join');
    btn.disabled = true;
    try {
      await Game.mpJoinRoom(id);
      syncLeaveVisibility();
      if (history.replaceState) history.replaceState(null, '', `#room=${id}`);
    } finally {
      btn.disabled = false;
    }
  }

  function onCopy() {
    const input = $('mp-share-url');
    if (!input || !input.value) return;
    input.select();
    try { navigator.clipboard.writeText(input.value); }
    catch (e) { document.execCommand('copy'); }
    const btn = $('mp-copy');
    const old = btn.textContent;
    btn.textContent = '✓ Copié';
    setTimeout(() => btn.textContent = old, 1500);
  }

  function onLeave() {
    Game.mpLeave();
    $('mp-share').style.display = 'none';
    $('mp-share-url').value = '';
    syncLeaveVisibility();
    if (history.replaceState) history.replaceState(null, '', location.pathname);
  }

  Game.initMultiplayerUI = function() {
    const btn = $('mp-btn');
    const close = $('mp-close');
    const overlay = $('mp-overlay');
    if (btn) btn.addEventListener('click', e => { e.stopPropagation(); openModal(); });
    if (close) close.addEventListener('click', closeModal);
    if (overlay) overlay.addEventListener('click', e => {
      if (e.target === overlay) closeModal();
    });

    $('mp-create').addEventListener('click', onCreate);
    $('mp-join').addEventListener('click', onJoin);
    $('mp-copy').addEventListener('click', onCopy);
    $('mp-leave').addEventListener('click', onLeave);
    $('mp-join-url').addEventListener('keydown', e => {
      if (e.key === 'Enter') onJoin();
    });

    Game.closeMultiplayer = closeModal;

    // Auto-join if URL has #room=ID
    const autoRoom = Game.mpGetHashRoom();
    if (autoRoom) {
      openModal();
      $('mp-join-url').value = autoRoom;
      onJoin();
    }
  };
})();
