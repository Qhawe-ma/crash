// ===================================================
// SKYWARD TRACKER — BGaming crash (Top Eagle / Space XY)
// MAIN-world script: ActionCable CrashGames::GameChannel
// Canvas UI has no DOM history, so we subscribe to the live feed.
// ===================================================
(function () {
  'use strict';
  if (window.__sktBgamingHooked) return;
  window.__sktBgamingHooked = true;

  const CHANNEL = 'CrashGames::GameChannel';
  const PT = 100;
  let lastCoeff = null;
  let lastHistoryKey = '';
  let ws = null;
  let reconnectTimer = null;
  let started = false;

  function emit(type, payload) {
    try {
      window.dispatchEvent(new CustomEvent('SKT_BGAMING', { detail: { type, ...payload } }));
    } catch (e) {}
    try {
      window.postMessage({ source: 'SKT_BGAMING', type, ...payload }, '*');
    } catch (e) {}
  }

  function toMult(crashpointOrCoeff) {
    const n = Number(crashpointOrCoeff);
    if (!isFinite(n) || n <= 0) return null;
    // Server sends crashpoint/coefficient in cents (×100)
    return Math.round((n / PT) * 100) / 100;
  }

  function historyFromChanges(changes) {
    if (!Array.isArray(changes)) return [];
    return changes
      .map(row => toMult(row && row.crashpoint))
      .filter(v => v != null && v >= 1);
  }

  function handlePacket(state, changes) {
    if (state === 'history') {
      const chips = historyFromChanges(changes);
      if (chips.length >= 2) {
        const key = chips.slice(0, 8).map(v => v.toFixed(2)).join(',');
        if (key !== lastHistoryKey) {
          lastHistoryKey = key;
          emit('HISTORY', { chips }); // newest-first
        }
      }
      return;
    }

    if (state === 'game' && changes && changes.coefficient != null) {
      lastCoeff = toMult(changes.coefficient);
      return;
    }

    if (state === 'round' && changes) {
      const status = String(changes.status || '').toLowerCase();
      if ((status === 'finished' || status === 'crashed' || changes.finished_at) && lastCoeff != null) {
        emit('ROUND', { value: lastCoeff });
        lastCoeff = null;
      }
    }
  }

  function onCableMessage(raw) {
    let msg;
    try { msg = JSON.parse(raw); } catch (e) { return; }
    if (!msg || !msg.message) return;
    const data = msg.message.data;
    if (!Array.isArray(data)) return;
    data.forEach(item => {
      if (!item || item.action !== 'upsert') return;
      handlePacket(item.state, item.changes);
    });
  }

  function send(wsSock, obj) {
    try { wsSock.send(JSON.stringify(obj)); } catch (e) {}
  }

  function connect(url) {
    if (!url || typeof WebSocket === 'undefined') return;
    try { if (ws) ws.close(); } catch (e) {}

    try {
      ws = new WebSocket(url, ['actioncable-v1-json', 'actioncable-unsupported']);
    } catch (e) {
      emit('ERROR', { error: String(e) });
      scheduleReconnect(url);
      return;
    }

    ws.addEventListener('open', () => {});
    ws.addEventListener('close', () => scheduleReconnect(url));
    ws.addEventListener('error', () => {});
    ws.addEventListener('message', (ev) => {
      const raw = String(ev.data || '');
      let msg;
      try { msg = JSON.parse(raw); } catch (e) { return; }

      if (msg.type === 'welcome') {
        send(ws, {
          command: 'subscribe',
          identifier: JSON.stringify({ channel: CHANNEL })
        });
        return;
      }

      if (msg.type === 'confirm_subscription') {
        send(ws, {
          command: 'message',
          identifier: JSON.stringify({ channel: CHANNEL }),
          data: JSON.stringify({ command: 'game_info' })
        });
        emit('CONNECTED', {});
        return;
      }

      onCableMessage(raw);
    });
  }

  function scheduleReconnect(url) {
    clearTimeout(reconnectTimer);
    reconnectTimer = setTimeout(() => connect(url), 4000);
  }

  function looksLikeCrashGame(opt) {
    if (!opt) return false;
    const id = String(opt.identifier || '').toLowerCase();
    const game = String(opt.game || '').toLowerCase();
    const title = String(opt.title || '').toLowerCase();
    const href = String(location.href || '').toLowerCase();
    return (
      id === 'topeagle' ||
      id.includes('topeagle') ||
      id.includes('spacexy') ||
      game.includes('top_eagle') ||
      game.includes('topeagle') ||
      game.includes('space_xy') ||
      game.includes('spacexy') ||
      title.includes('top eagle') ||
      title.includes('space xy') ||
      href.includes('topeagle') ||
      href.includes('top-eagle') ||
      href.includes('spacexy') ||
      href.includes('space-xy')
    );
  }

  function tryStart() {
    if (started) return;
    const opt = window.__OPTIONS__;
    if (!opt || !opt.websocket_url) return;
    if (!looksLikeCrashGame(opt)) return;
    started = true;
    connect(opt.websocket_url);
  }

  // __OPTIONS__ appears after loader; poll briefly
  let tries = 0;
  const boot = setInterval(() => {
    tries++;
    tryStart();
    if (started || tries > 60) clearInterval(boot);
  }, 500);

  tryStart();
})();
