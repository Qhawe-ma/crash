// ===================================================
// SKYWARD TRACKER — Hollywoodbets Navigator (Solidicon / Vegaszone)
// MAIN-world: canvas UI has no DOM history chips.
// Seed: InitialData / GetInitialMessage OddsHistory
// Live: ONLY GuiOddsHistoryArea.AddWithPreview (fires once per crash)
// ===================================================
(function () {
  'use strict';
  if (window.__sktNavigatorHookedV3) return;
  window.__sktNavigatorHookedV3 = true;
  window.__sktNavigatorHooked = true;

  const TYPE_GAME_STATE = 1;
  const TYPE_INITIAL = 2;
  const ROUND_POST = 3;

  let lastHistoryKey = '';
  let lastRound = null;
  let lastRoundId = null;
  let lastRoundAt = 0;
  let liveChips = [];
  let bootLogged = false;
  const seenRoundIds = new Set();

  function emit(type, payload) {
    const msg = { source: 'SKT_NAVIGATOR', type, ...payload };
    try {
      window.dispatchEvent(new CustomEvent('SKT_NAVIGATOR', { detail: msg }));
    } catch (e) {}
    try { window.postMessage(msg, '*'); } catch (e) {}
    try {
      if (window.parent && window.parent !== window) window.parent.postMessage(msg, '*');
    } catch (e) {}
    try {
      if (window.top && window.top !== window && window.top !== window.parent) {
        window.top.postMessage(msg, '*');
      }
    } catch (e) {}
    try {
      const el = document.documentElement;
      if (el) {
        el.setAttribute('data-skt-nav', JSON.stringify({ t: Date.now(), type, ...payload }));
      }
    } catch (e) {}
  }

  function looksLikeNavigatorPage() {
    try {
      const all = (
        (location.hostname || '') + ' ' +
        (location.href || '') + ' ' +
        (document.title || '') + ' ' +
        (document.referrer || '')
      ).toLowerCase();
      if (/vegaszone\.(net|app)/.test(all)) return true;
      if (/solidicon/.test(all)) return true;
      if (/\/101\//.test(all) || /gamecode=101\b/.test(all) || /[?&]game=101\b/.test(all)) return true;
      if (/navigator/.test(all) && /hollywoodbets|crash-games/.test(all)) return true;
      return false;
    } catch (e) {
      return false;
    }
  }

  function toMult(raw) {
    if (raw == null) return null;
    if (typeof raw === 'object') {
      if (raw.Odds != null) return toMult(raw.Odds);
      if (raw.odds != null) return toMult(raw.odds);
      if (raw.FinalOdds != null) return toMult(raw.FinalOdds);
      if (raw.finalOdds != null) return toMult(raw.finalOdds);
      if (raw.value != null) return toMult(raw.value);
      if (raw.multiplier != null) return toMult(raw.multiplier);
      try {
        if (typeof raw.toString === 'function') {
          const s = raw.toString();
          if (s && s !== '[object Object]') {
            const n = parseFloat(String(s).replace(/,/g, ''));
            if (isFinite(n) && n >= 1) return Math.round(n * 100) / 100;
          }
        }
      } catch (e) {}
      try {
        if (typeof Bridge !== 'undefined' && Bridge.toString) {
          const n = parseFloat(String(Bridge.toString(raw)).replace(/,/g, ''));
          if (isFinite(n) && n >= 1) return Math.round(n * 100) / 100;
        }
      } catch (e) {}
      return null;
    }
    if (typeof raw === 'string') {
      const m = raw.trim().replace(/,/g, '').match(/(-?\d+(?:\.\d+)?)/);
      if (!m) return null;
      raw = m[1];
    }
    const n = Number(raw);
    if (!isFinite(n) || n < 1 || n > 1000000) return null;
    return Math.round(n * 100) / 100;
  }

  function historyToChips(raw) {
    if (!raw) return [];
    let list = raw;
    if (typeof raw === 'object' && !Array.isArray(raw) && typeof raw.length === 'number') {
      list = Array.from(raw);
    }
    if (!Array.isArray(list) || !list.length) return [];
    const chips = [];
    for (const item of list) {
      const v = toMult(item);
      if (v != null && v >= 1) chips.push(v);
      if (chips.length >= 40) break;
    }
    return chips;
  }

  function emitHistory(chips) {
    if (!chips || chips.length < 2) return;
    const key = chips.slice(0, 12).map(v => v.toFixed(2)).join(',');
    if (key === lastHistoryKey) return;
    lastHistoryKey = key;
    liveChips = chips.slice(0, 40);
    emit('HISTORY', { chips: liveChips.slice() });
  }

  // Live crashes only — never re-emit full HISTORY (that was re-adding stale chips)
  function noteCrash(val, roundId) {
    const n = toMult(val);
    if (n == null) return false;

    if (roundId != null && roundId !== '') {
      const id = String(roundId);
      if (seenRoundIds.has(id)) return false;
      // Same id as last
      if (lastRoundId != null && id === String(lastRoundId)) return false;
    }

    // Reject echo of the same multiplier within 8s (stale FinalOdds / lane poll ghosts)
    const now = Date.now();
    if (lastRound != null && Math.abs(lastRound - n) < 0.001 && (now - lastRoundAt) < 8000) {
      return false;
    }
    // Stale value already sitting at head of seeded history, no new round id
    if ((roundId == null || roundId === '') && liveChips.length && Math.abs(liveChips[0] - n) < 0.001) {
      return false;
    }

    if (roundId != null && roundId !== '') {
      seenRoundIds.add(String(roundId));
      if (seenRoundIds.size > 80) {
        const first = seenRoundIds.values().next().value;
        seenRoundIds.delete(first);
      }
      lastRoundId = String(roundId);
    }
    lastRound = n;
    lastRoundAt = now;

    if (!liveChips.length || Math.abs(liveChips[0] - n) >= 0.001) {
      liveChips = [n].concat(liveChips).slice(0, 40);
    }

    emit('ROUND', { value: n, round: roundId != null && roundId !== '' ? roundId : undefined });
    return true;
  }

  function stripJsonPrefix(text) {
    if (!text || typeof text !== 'string') return text;
    const i = text.indexOf('{');
    const j = text.indexOf('[');
    let start = -1;
    if (i >= 0 && j >= 0) start = Math.min(i, j);
    else start = i >= 0 ? i : j;
    if (start > 0) return text.slice(start);
    return text;
  }

  function ingestMessage(obj, depth) {
    if (!obj || typeof obj !== 'object' || depth > 4) return;
    const type = obj.Type != null ? Number(obj.Type) : (obj.type != null ? Number(obj.type) : NaN);

    // Seed / refresh full bar only from InitialData
    if (type === TYPE_INITIAL || obj.HistoryData || obj.historyData) {
      const hd = obj.HistoryData || obj.historyData || {};
      const list = hd.OddsHistory || hd.oddsHistory ||
                   hd.OddsHistory_DEPRECATED || hd.oddsHistory_DEPRECATED;
      const chips = historyToChips(list);
      if (chips.length >= 2) emitHistory(chips);
    }

    // Live WS: ONLY explicit PostRound (3). Loose RoundState 0 + stale FinalOdds
    // was re-adding the last big crash (e.g. 4.10x) every new round.
    if (type === TYPE_GAME_STATE || obj.RoundState != null || obj.roundState != null) {
      const rs = obj.RoundState != null ? Number(obj.RoundState) : Number(obj.roundState);
      if (rs === ROUND_POST) {
        const finalOdds = obj.FinalOdds != null ? obj.FinalOdds : obj.finalOdds;
        const odds = obj.Odds != null ? obj.Odds : obj.odds;
        const roundId = obj.GameRoundId != null ? obj.GameRoundId : obj.gameRoundId;
        const v = toMult(finalOdds) != null ? toMult(finalOdds) : toMult(odds);
        if (v != null) noteCrash(v, roundId);
      }
    }
  }

  function ingestText(text) {
    if (!text || typeof text !== 'string') return;
    try {
      if (text.length > 2 && text.charCodeAt(2) === 65 && text.charCodeAt(0) !== 123) return;
    } catch (e) {}
    const cleaned = stripJsonPrefix(text);
    if (!/"Type"\s*:|"HistoryData"|"FinalOdds"|"OddsHistory"|"RoundState"|HistoryData|FinalOdds|OddsHistory|GameRoundId/i.test(cleaned)) {
      return;
    }
    let obj;
    try { obj = JSON.parse(cleaned); } catch (e) { return; }
    if (Array.isArray(obj)) {
      obj.forEach(o => ingestMessage(o, 0));
      return;
    }
    ingestMessage(obj, 0);
  }

  function wireSocket(ws) {
    if (!ws || ws.__sktNavWired) return;
    ws.__sktNavWired = true;
    let userHandler = ws.onmessage || null;

    try {
      Object.defineProperty(ws, 'onmessage', {
        configurable: true,
        enumerable: true,
        get() { return userHandler; },
        set(fn) { userHandler = fn; }
      });
    } catch (e) {}

    try {
      ws.addEventListener('message', (ev) => {
        try {
          const data = ev.data;
          if (typeof data === 'string') ingestText(data);
          else if (data && data.byteLength != null) {
            try {
              const u8 = new Uint8Array(data);
              let s = '';
              for (let i = 0; i < Math.min(u8.length, 200000); i++) s += String.fromCharCode(u8[i]);
              ingestText(s);
            } catch (e) {}
          }
        } catch (e) {}
        if (typeof userHandler === 'function') {
          try { return userHandler.call(ws, ev); } catch (e) {}
        }
      });
    } catch (e) {}
  }

  function hookNetwork() {
    try {
      const OrigWS = window.WebSocket;
      if (typeof OrigWS === 'function' && !OrigWS.__sktNavPatchedV3) {
        function Wrapped(url, protocols) {
          const ws = protocols !== undefined ? new OrigWS(url, protocols) : new OrigWS(url);
          wireSocket(ws);
          return ws;
        }
        Wrapped.prototype = OrigWS.prototype;
        Wrapped.__sktNavPatchedV3 = true;
        try {
          ['OPEN', 'CLOSED', 'CLOSING', 'CONNECTING'].forEach((k) => {
            if (OrigWS[k] != null) Wrapped[k] = OrigWS[k];
          });
        } catch (e) {}
        window.WebSocket = Wrapped;
      }
    } catch (e) {}
  }

  function hookLocalWebSocketClass() {
    try {
      const LWS = window.Solidicon && window.Solidicon.WebSocket && window.Solidicon.WebSocket.LocalWebSocket;
      if (!LWS || !LWS.prototype || LWS.prototype.__sktNavPatchedV3) return false;
      const origOnMessage = LWS.prototype.OnMessage;
      const origUpdate = LWS.prototype.Update;
      if (typeof origOnMessage === 'function') {
        LWS.prototype.OnMessage = function (msg) {
          try {
            const text = msg && (typeof msg.data === 'string' ? msg.data : msg);
            if (typeof text === 'string') ingestText(text);
          } catch (e) {}
          return origOnMessage.apply(this, arguments);
        };
      }
      if (typeof origUpdate === 'function') {
        LWS.prototype.Update = function () {
          try {
            const pkgs = this._packages;
            if (pkgs && pkgs.Count > 0) {
              for (let i = 0; i < pkgs.Count; i++) {
                try { ingestText(pkgs.getItem(i)); } catch (e) {}
              }
            }
          } catch (e) {}
          return origUpdate.apply(this, arguments);
        };
      }
      LWS.prototype.__sktNavPatchedV3 = true;
      return true;
    } catch (e) {
      return false;
    }
  }

  function hookHandleMessage() {
    try {
      const SC = window.CrashGamesLib && window.CrashGamesLib.Server &&
                 window.CrashGamesLib.Server.ServerCommunication;
      if (!SC || !SC.prototype || SC.prototype.__sktNavHMV3) return false;
      const proto = SC.prototype;
      const names = ['_HandleMessage', '_HandleInitialMessage', '_HandleGameStateMessage', '_PreHandleInitialMessage'];
      names.forEach((name) => {
        const orig = proto[name];
        if (typeof orig !== 'function') return;
        proto[name] = function (data) {
          try {
            if (typeof data === 'string') ingestText(data);
            else if (data && typeof data === 'object') ingestMessage(data, 0);
          } catch (e) {}
          return orig.apply(this, arguments);
        };
      });
      proto.__sktNavHMV3 = true;
      return true;
    } catch (e) {
      return false;
    }
  }

  // Gold path: game UI calls this once when a round crashes into the history bar
  function hookHistoryAdd() {
    try {
      const Gui = window.Solidicon && window.Solidicon.QuickGames &&
                  window.Solidicon.QuickGames.GrayEngine &&
                  window.Solidicon.QuickGames.GrayEngine.GuiOddsHistoryArea;
      if (!Gui || !Gui.prototype || Gui.prototype.__sktNavAddV3) return false;
      const proto = Gui.prototype;
      const wrap = (name) => {
        const orig = proto[name];
        if (typeof orig !== 'function') return;
        proto[name] = function (laneIdx, multiplier, gameRoundId) {
          try {
            noteCrash(multiplier, gameRoundId);
          } catch (e) {}
          return orig.apply(this, arguments);
        };
      };
      wrap('AddWithPreview');
      wrap('AddWithPreview$1');
      wrap('AddWithPreview$2');
      wrap('Solidicon$QuickGames$GrayEngine$IGuiOddsHistoryArea$AddWithPreview');
      wrap('Solidicon$QuickGames$GrayEngine$IGuiOddsHistoryArea$AddWithPreview$1');
      wrap('Solidicon$QuickGames$GrayEngine$IGuiOddsHistoryArea$AddWithPreview$2');
      proto.__sktNavAddV3 = true;
      return true;
    } catch (e) {
      return false;
    }
  }

  function pollInitialHistory() {
    try {
      const mgr = window.Solidicon && window.Solidicon.QuickGames &&
                  window.Solidicon.QuickGames.GrayEngine &&
                  window.Solidicon.QuickGames.GrayEngine.GameMgr;
      const server = mgr && mgr.server;
      if (!server || typeof server.GetInitialMessage !== 'function') return false;
      const msg = server.GetInitialMessage();
      if (!msg) return false;
      // Seed only — do not treat as live updates
      const hd = msg.HistoryData || msg.historyData;
      if (!hd) return false;
      const list = hd.OddsHistory || hd.oddsHistory ||
                   hd.OddsHistory_DEPRECATED || hd.oddsHistory_DEPRECATED;
      const chips = historyToChips(list);
      if (chips.length >= 2) {
        // Only seed once (or if bar clearly replaced). Never prepend ghosts.
        if (!lastHistoryKey) emitHistory(chips);
        return true;
      }
      return false;
    } catch (e) {
      return false;
    }
  }

  function boot() {
    if (!looksLikeNavigatorPage()) return;
    hookNetwork();
    if (!bootLogged) {
      bootLogged = true;
      emit('BOOT', { href: String(location.href || '').slice(0, 220) });
    }

    let tries = 0;
    const iv = setInterval(() => {
      tries++;
      hookLocalWebSocketClass();
      hookHandleMessage();
      hookHistoryAdd();
      pollInitialHistory();
      if (tries > 120) clearInterval(iv);
    }, 1000);

    // Keep AddWithPreview hooked; do NOT poll lanes (that re-added stale crashes)
    setInterval(() => { hookHistoryAdd(); }, 2000);

    [100, 300, 600, 1200, 2500, 5000, 10000].forEach((ms) => {
      setTimeout(() => {
        hookLocalWebSocketClass();
        hookHandleMessage();
        hookHistoryAdd();
        pollInitialHistory();
      }, ms);
    });
  }

  boot();
})();
