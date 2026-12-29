// ===================================================
// SKYWARD TRACKER — Platipus Air Boss
// MAIN-world: canvas UI; crash coeffs arrive on WS as
//   { e: "Init"|"FlewAway", d: { c, history, f:{coefficient} } }
// Platipus assigns ws.onmessage (not addEventListener) — wrap that.
// Also postMessage to parent/top so BC.Game lobby bridge can save.
// ===================================================
(function () {
  'use strict';
  if (window.__sktAirBossHooked) return;
  window.__sktAirBossHooked = true;

  const PT = 100;
  let lastHistoryKey = '';
  let lastRound = null;
  let lastRoundId = null;

  function emit(type, payload) {
    const msg = { source: 'SKT_AIRBOSS', type, ...payload };
    try {
      window.dispatchEvent(new CustomEvent('SKT_AIRBOSS', { detail: msg }));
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
  }

  function looksLikeAirBossPage() {
    try {
      const href = (location.href || '').toLowerCase();
      const path = (location.pathname || '').toLowerCase();
      const host = (location.hostname || '').toLowerCase();
      const title = (document.title || '').toLowerCase();
      const ref = (document.referrer || '').toLowerCase();
      const all = host + ' ' + href + ' ' + title + ' ' + ref;
      // BC.Game (and others) redirect Platipus into rotating mirror hosts
      // e.g. https://20261109quohxaad.com/airboss/420/index.html?...&serverGame=airboss
      if (/\/airboss\//.test(path) || /\/airboss\//.test(href)) return true;
      if (/[?&](?:game|servergame)=airboss\b/.test(href)) return true;
      if (/airboss|air-boss|air_boss/.test(all)) return true;
      if (/platipusgaming\.(cloud|com)/.test(host)) return true;
      return false;
    } catch (e) {
      return false;
    }
  }

  function fromCents(raw) {
    const n = Number(raw);
    if (!isFinite(n) || n <= 0) return null;
    const mult = n / PT;
    if (mult < 1 || mult > 100000) return null;
    return Math.round(mult * 100) / 100;
  }

  function asMult(raw) {
    const n = Number(raw);
    if (!isFinite(n) || n < 1 || n > 100000) return null;
    return Math.round(n * 100) / 100;
  }

  function chipFromHistoryItem(item) {
    if (item == null) return null;
    if (typeof item !== 'object') {
      const n = Number(item);
      if (!isFinite(n)) return null;
      if (Number.isInteger(n) && n >= 100) return fromCents(n);
      return asMult(n);
    }
    if (item.fairtech && item.fairtech.coefficient != null) {
      return fromCents(item.fairtech.coefficient);
    }
    if (item.f && item.f.coefficient != null) {
      return fromCents(item.f.coefficient);
    }
    if (item.coefficient != null) {
      const n = Number(item.coefficient);
      if (!isFinite(n)) return null;
      if (Number.isInteger(n) && n >= 100) return fromCents(n);
      return asMult(n);
    }
    if (item.c != null) return fromCents(item.c);
    return null;
  }

  function historyToChips(raw) {
    if (!Array.isArray(raw) || !raw.length) return [];
    return raw.map(chipFromHistoryItem).filter(v => v != null && v >= 1);
  }

  function emitHistory(chips) {
    if (!chips || chips.length < 2) return;
    const key = chips.slice(0, 12).map(v => v.toFixed(2)).join(',');
    if (key === lastHistoryKey) return;
    lastHistoryKey = key;
    emit('HISTORY', { chips });
  }

  function emitRoundCents(coeff, roundId) {
    const n = fromCents(coeff);
    if (n == null) return;
    if (roundId != null && lastRoundId != null && Number(roundId) === Number(lastRoundId)) return;
    lastRound = n;
    if (roundId != null) lastRoundId = Number(roundId);
    emit('ROUND', { value: n, round: roundId != null ? Number(roundId) : undefined });
  }

  function ingestEvent(eName, data) {
    if (!data || typeof data !== 'object') return;
    const name = String(eName || '');

    if (/^Init$/i.test(name)) {
      let chips = historyToChips(data.history);
      if (chips.length >= 2) {
        chips = chips.slice().reverse();
        emitHistory(chips);
      }
      return;
    }

    if (/^FlewAway$/i.test(name)) {
      const coeff = (data.f && data.f.coefficient != null) ? data.f.coefficient : data.c;
      const round = (data.f && data.f.round != null) ? data.f.round : data.r;
      emitRoundCents(coeff, round);
      return;
    }

    if (Array.isArray(data.history) && data.history.length >= 2) {
      let chips = historyToChips(data.history);
      if (chips.length >= 2) emitHistory(chips.slice().reverse());
    }
  }

  function ingestObject(obj, depth) {
    if (!obj || typeof obj !== 'object' || depth > 5) return;

    if (typeof obj.e === 'string' && obj.d != null) {
      ingestEvent(obj.e, obj.d);
      return;
    }

    const alt = obj.cmd || obj.event || obj.type || obj.name;
    if (typeof alt === 'string') {
      const body = obj.d || obj.data || obj.payload || obj;
      if (body && typeof body === 'object') ingestEvent(alt, body);
      if (Array.isArray(obj.history)) ingestEvent('Init', obj);
      return;
    }

    if (Array.isArray(obj.history) && obj.history.length >= 2) {
      ingestEvent('Init', obj);
      return;
    }

    if (Array.isArray(obj)) {
      for (let i = 0; i < Math.min(obj.length, 30); i++) ingestObject(obj[i], depth + 1);
    }
  }

  const nativeParse = JSON.parse.bind(JSON);

  function ingestText(text) {
    if (!text || typeof text !== 'string') return;
    if (!/FlewAway|NextRound|"Init"|history|coefficient|fairtech|"e"\s*:/i.test(text)) return;
    let obj = null;
    try { obj = nativeParse(text); } catch (e) { return; }
    ingestObject(obj, 0);
  }

  function wireSocket(ws) {
    if (!ws || ws.__sktAirBossWired) return;
    ws.__sktAirBossWired = true;

    let userHandler = null;

    // Platipus does: this.ws.onmessage = t => { JSON.parse(t.data); ... }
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
          if (typeof ev.data === 'string') ingestText(ev.data);
        } catch (e) {}
        if (typeof userHandler === 'function') {
          try { return userHandler.call(ws, ev); } catch (e) {}
        }
      });
    } catch (e) {}
  }

  function hookNetwork() {
    try {
      JSON.parse = function (text) {
        const v = nativeParse.apply(null, arguments);
        try {
          if (typeof text === 'string' &&
              /FlewAway|NextRound|"Init"|history|coefficient|fairtech|"e"\s*:/i.test(text)) {
            ingestObject(v, 0);
          }
        } catch (e) {}
        return v;
      };
    } catch (e) {}

    try {
      const OrigWS = window.WebSocket;
      if (typeof OrigWS === 'function' && !OrigWS.__sktAirBossPatched) {
        const Wrapped = function (...args) {
          const ws = new OrigWS(...args);
          wireSocket(ws);
          return ws;
        };
        Wrapped.prototype = OrigWS.prototype;
        Wrapped.__sktAirBossPatched = true;
        try {
          ['OPEN', 'CLOSED', 'CLOSING', 'CONNECTING'].forEach((k) => {
            if (OrigWS[k] != null) Wrapped[k] = OrigWS[k];
          });
        } catch (e) {}
        window.WebSocket = Wrapped;
      }
    } catch (e) {}

    try {
      const xo = XMLHttpRequest.prototype.open;
      const xs = XMLHttpRequest.prototype.send;
      XMLHttpRequest.prototype.open = function (method, url) {
        this.__sktUrl = url;
        return xo.apply(this, arguments);
      };
      XMLHttpRequest.prototype.send = function () {
        this.addEventListener('load', function () {
          try {
            const t = this.responseText || '';
            if (t) ingestText(t);
          } catch (e) {}
        });
        return xs.apply(this, arguments);
      };
    } catch (e) {}

    try {
      const ofetch = window.fetch;
      if (typeof ofetch === 'function' && !ofetch.__sktAirBoss) {
        const wrapped = async function () {
          const res = await ofetch.apply(this, arguments);
          try {
            const t = await res.clone().text();
            ingestText(t);
          } catch (e) {}
          return res;
        };
        wrapped.__sktAirBoss = true;
        window.fetch = wrapped;
      }
    } catch (e) {}
  }

  function pollServerData() {
    try {
      const roots = [];
      try { if (window.GAME) roots.push(window.GAME); } catch (e) {}
      const seen = new Set();
      function walk(node, depth) {
        if (!node || depth > 6 || seen.has(node)) return false;
        if (typeof node !== 'object') return false;
        seen.add(node);
        try {
          const hist = node.historyCoefficients;
          if (Array.isArray(hist) && hist.length >= 2) {
            const chips = hist.map(chipFromHistoryItem).filter(v => v != null && v >= 1);
            if (chips.length >= 2) {
              emitHistory(chips);
              return true;
            }
          }
        } catch (e) {}
        let keys;
        try { keys = Object.keys(node); } catch (e) { return false; }
        for (let i = 0; i < Math.min(keys.length, 50); i++) {
          const k = keys[i];
          if (/password|token|auth|cookie/i.test(k)) continue;
          let v;
          try { v = node[k]; } catch (e) { continue; }
          if (!v || typeof v !== 'object') continue;
          if (/common|serverData|server|game|data|store|facade|mediator/i.test(k) || depth < 3) {
            if (walk(v, depth + 1)) return true;
          }
        }
        return false;
      }
      roots.forEach(r => walk(r, 0));
    } catch (e) {}
  }

  function boot() {
    if (!looksLikeAirBossPage()) return;
    hookNetwork();
    emit('BOOT', { href: String(location.href || '').slice(0, 200) });
    let tries = 0;
    const iv = setInterval(() => {
      tries++;
      pollServerData();
      if (tries > 60) clearInterval(iv);
    }, 1200);
  }

  boot();
})();
