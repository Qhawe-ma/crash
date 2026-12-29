// ===================================================
// SKYWARD TRACKER — Games Global / Buck Stakes Sky Cash
// MAIN-world script: NitroFox canvas has no DOM history chips.
// History arrives in Titan packets at Slot.Crash.attributes.history
// and is mirrored by CrashHistoryService.getCrashHistory().
// ===================================================
(function () {
  'use strict';
  if (window.__sktSkyCashHooked) return;
  window.__sktSkyCashHooked = true;

  let lastHistoryKey = '';
  let lastRound = null;
  let serviceHooked = false;

  function emit(type, payload) {
    try {
      window.dispatchEvent(new CustomEvent('SKT_SKYCASH', { detail: { type, ...payload } }));
    } catch (e) {}
    try {
      window.postMessage({ source: 'SKT_SKYCASH', type, ...payload }, '*');
    } catch (e) {}
  }

  function looksLikeSkyCashPage() {
    try {
      const all = (
        (location.hostname || '') + ' ' +
        (location.href || '') + ' ' +
        (document.title || '')
      ).toLowerCase();
      if (/skycash|sky.?cash|sky cash/.test(all)) return true;
      if (/\/bse\/skycash|gamename=skycash|gamepath=.*skycash|externalgameid=skycash/.test(all)) return true;
      // Broad NitroFox BSE crash hosts — Sky Cash / FlyX family on GG
      if (/gameassists|gcontent\.eu|fh8labs|gamesglobal|risemi/.test(all) &&
          /bse|nitrofox|flyx|skycash|crash/.test(all)) return true;
      return false;
    } catch (e) {
      return false;
    }
  }

  function toMult(v) {
    if (v == null) return null;
    if (typeof v === 'object') {
      const n = v.crashPoint ?? v.multiplier ?? v.value ?? v.Value ?? v.amount ?? v._;
      return toMult(n);
    }
    if (typeof v === 'string') {
      const m = v.trim().replace(/,/g, '').match(/(\d+(?:\.\d+)?)/);
      if (!m) return null;
      v = m[1];
    }
    const n = Number(v);
    if (!isFinite(n) || n < 1) return null;
    // Guard against cents-style integers that are clearly not multipliers
    if (n > 100000) return null;
    return Math.round(n * 100) / 100;
  }

  function normalizeHistory(raw) {
    if (raw == null) return [];
    let list = raw;
    if (typeof raw === 'string') {
      const s = raw.trim();
      if (!s) return [];
      if (s.startsWith('[') || s.startsWith('{')) {
        try { list = JSON.parse(s); } catch (e) {
          list = s.split(/[,|;:\s]+/);
        }
      } else {
        list = s.split(/[,|;:\s]+/);
      }
    }
    if (!Array.isArray(list)) {
      if (typeof list === 'object') {
        // GG sometimes nests { Item: [...] } / { value: [...] }
        const inner = list.Item || list.item || list.value || list.Value || list.history;
        if (inner != null) return normalizeHistory(inner);
        return [];
      }
      return [];
    }
    return list.map(toMult).filter(v => v != null && v >= 1);
  }

  function emitHistory(chips) {
    if (!chips || chips.length < 2) return;
    const key = chips.slice(0, 12).map(v => v.toFixed(2)).join(',');
    if (key === lastHistoryKey) return;
    lastHistoryKey = key;
    emit('HISTORY', { chips }); // newest-first preferred; bridge tolerates either via overlap
  }

  function emitRound(val) {
    const n = toMult(val);
    if (n == null) return;
    if (lastRound != null && Math.abs(lastRound - n) < 0.001) return;
    lastRound = n;
    emit('ROUND', { value: n });
  }

  function digCrashHistory(node, depth) {
    if (!node || depth > 8) return null;
    if (typeof node !== 'object') return null;

    try {
      // Direct path used by NitroFox CrashHistoryDataModel
      const crash =
        (node.Pkt && node.Pkt.Response && node.Pkt.Response.Slot && node.Pkt.Response.Slot.Crash) ||
        (node.Response && node.Response.Slot && node.Response.Slot.Crash) ||
        (node.Slot && node.Slot.Crash) ||
        node.Crash;
      if (crash && crash.attributes && crash.attributes.history != null) {
        return normalizeHistory(crash.attributes.history);
      }
      if (crash && crash.history != null) {
        return normalizeHistory(crash.history);
      }
    } catch (e) {}

    if (Array.isArray(node)) {
      for (let i = 0; i < Math.min(node.length, 30); i++) {
        const hit = digCrashHistory(node[i], depth + 1);
        if (hit && hit.length >= 2) return hit;
      }
      return null;
    }

    const keys = Object.keys(node);
    for (let i = 0; i < Math.min(keys.length, 40); i++) {
      const k = keys[i];
      if (/password|token|auth|cookie/i.test(k)) continue;
      try {
        const hit = digCrashHistory(node[k], depth + 1);
        if (hit && hit.length >= 2) return hit;
      } catch (e) {}
    }
    return null;
  }

  function ingestPayload(text) {
    if (!text || typeof text !== 'string') return;
    if (!/Crash|history|skycash|flyx/i.test(text)) return;

    let obj = null;
    try { obj = JSON.parse(text); } catch (e) {}
    if (obj) {
      const chips = digCrashHistory(obj, 0);
      if (chips && chips.length >= 2) {
        // Server order is typically oldest→newest; UI service keeps newest-first.
        // Prefer newest-first for the bridge (same as BGaming).
        const newestFirst = chips.slice().reverse();
        emitHistory(newestFirst);
      }
      return;
    }

    // XML Titan packets
    if (/<Crash[\s>]|attributes[^>]*history=/i.test(text)) {
      const m =
        text.match(/history\s*=\s*"([^"]+)"/i) ||
        text.match(/history\s*=\s*'([^']+)'/i) ||
        text.match(/<history[^>]*>([^<]+)<\/history>/i);
      if (m) {
        const chips = normalizeHistory(m[1]);
        if (chips.length >= 2) emitHistory(chips.slice().reverse());
      }
    }
  }

  function hookNetwork() {
    try {
      const OrigParse = JSON.parse;
      JSON.parse = function (text) {
        const v = OrigParse.apply(this, arguments);
        try {
          if (typeof text === 'string' && /Crash|history/i.test(text)) ingestPayload(text);
        } catch (e) {}
        return v;
      };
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
            if (t) ingestPayload(t);
          } catch (e) {}
        });
        return xs.apply(this, arguments);
      };
    } catch (e) {}

    try {
      const ofetch = window.fetch;
      if (typeof ofetch === 'function') {
        window.fetch = async function () {
          const res = await ofetch.apply(this, arguments);
          try {
            const clone = res.clone();
            const t = await clone.text();
            ingestPayload(t);
          } catch (e) {}
          return res;
        };
      }
    } catch (e) {}
  }

  function tryHookService(svc) {
    if (!svc || serviceHooked) return false;
    if (typeof svc.getCrashHistory !== 'function') return false;
    serviceHooked = true;

    const wrapUpdate = svc.updateHistory;
    if (typeof wrapUpdate === 'function') {
      svc.updateHistory = function (mult) {
        try { emitRound(mult); } catch (e) {}
        return wrapUpdate.apply(this, arguments);
      };
    }

    const pull = () => {
      try {
        const hist = svc.getCrashHistory();
        const chips = normalizeHistory(hist);
        if (chips.length >= 2) emitHistory(chips);
      } catch (e) {}
    };
    pull();
    setInterval(pull, 1500);
    emit('CONNECTED', { via: 'CrashHistoryService' });
    return true;
  }

  function scanForService(root, depth, seen) {
    if (!root || depth > 5 || serviceHooked) return;
    if (typeof root !== 'object') return;
    if (seen.has(root)) return;
    seen.add(root);

    try {
      if (typeof root.getCrashHistory === 'function') {
        tryHookService(root);
        return;
      }
    } catch (e) {}

    let keys;
    try { keys = Object.keys(root); } catch (e) { return; }
    for (let i = 0; i < Math.min(keys.length, 50); i++) {
      const k = keys[i];
      if (/password|token|auth|cookie|password/i.test(k)) continue;
      let v;
      try { v = root[k]; } catch (e) { continue; }
      if (!v || typeof v !== 'object') continue;
      scanForService(v, depth + 1, seen);
      if (serviceHooked) return;
    }
  }

  function scanWebpack() {
    try {
      const chunks = window.webpackChunkskyCash || window.webpackChunkflyX || window.webpackChunknitrofox;
      if (!Array.isArray(chunks)) return;
      // Some builds expose a require cache via push trick
      let req;
      try {
        chunks.push([
          [Date.now()],
          {},
          function (r) { req = r; }
        ]);
      } catch (e) {}
      if (!req || typeof req !== 'function') return;
      const cache = req.c || req.cache;
      if (!cache) return;
      const seen = new Set();
      Object.keys(cache).forEach(id => {
        if (serviceHooked) return;
        try {
          const mod = cache[id] && cache[id].exports;
          scanForService(mod, 0, seen);
        } catch (e) {}
      });
    } catch (e) {}
  }

  function boot() {
    const host = (location.hostname || '').toLowerCase();
    const href = (location.href || '').toLowerCase();
    const onGgGameHost = /gameassists|gcontent\.eu|fh8labs|gamesglobal|risemi/.test(host);
    const onSkyPath = /skycash|sky.?cash|\/bse\/skycash|gamename=skycash|gamepath=.*skycash/.test(href);
    // WSB parent lobby is handled by content.js shell — only arm MAIN hook in game frames
    if (!looksLikeSkyCashPage() && !(onGgGameHost && (/bse|skycash|flyx|nitrofox|crash/i.test(href) || onSkyPath))) {
      if (!(onGgGameHost && /\/htmlgames\/game\/bse/i.test(href))) return;
    }

    hookNetwork();
    emit('BOOT', { href: String(location.href || '').slice(0, 180) });

    let tries = 0;
    const iv = setInterval(() => {
      tries++;
      scanWebpack();
      try { scanForService(window.nitrofox, 0, new Set()); } catch (e) {}
      // Avoid walking all of window every tick — only a few likely roots
      try {
        const roots = [
          window.__nf,
          window.__nitrofox,
          window.game,
          window.Game,
          window.skyCash,
          window.SkyCash
        ];
        roots.forEach(r => scanForService(r, 0, new Set()));
      } catch (e) {}
      if (serviceHooked || tries > 90) clearInterval(iv);
    }, 1000);
  }

  boot();
})();
