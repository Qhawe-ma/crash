// ===================================================
// SKYWARD TRACKER — Degen.com Crash Content Script
// Auto-detects crash history bar, continuous capture
// https://degen.com/casino/originals/crash
// ===================================================

(function () {
  'use strict';

  let capturedResults    = [];
  let lastSnapshot       = [];
  let seeded             = false;
  let resultsEl          = null;
  let highlightBox       = null;
  let selectorActive     = false;
  let autoDetectTimer    = null;
  let newestOnRight      = true;
  let wsReady            = false;   // true once WebSocket interception fires

  let pendingNewCount    = 0;
  let pendingStableScans = 0;

  const TICK_MS              = 800;
  const STABLE_NEEDED        = 1;
  const AUTO_DETECT_INTERVAL = 3000;

  // ── Inject WS interceptor into page scope ─────────
  function injectWSInterceptor() {
    const s = document.createElement('script');
    s.id = 'skt-ws-injector';
    s.textContent = `(function(){
  if (window.__sktWSInjectedDegen) return;
  window.__sktWSInjectedDegen = true;
  const _WS = window.WebSocket;
  function TrackedWS(url, proto) {
    const ws = proto ? new _WS(url, proto) : new _WS(url);
    ws.addEventListener('message', function(e) {
      try {
        var obj = null;
        try { obj = JSON.parse(e.data); } catch(_) {}
        if (!obj) return;
        var mult = null;
        if (obj.data && typeof obj.data === 'object') {
          mult = obj.data.point || obj.data.multiplier || obj.data.crash_point || obj.data.value || obj.data.rate || null;
        }
        if (!mult) { mult = obj.point || obj.multiplier || obj.crash_point || obj.rate || null; }
        if (!mult && (obj.type === 'crash' || obj.type === 'crashFinished' || obj.type === 'round_end' || obj.type === 'finish' || obj.type === 'end' || obj.type === 'game_over')) {
          var d = obj.data || obj.payload || obj;
          mult = d.point || d.multiplier || d.crash || d.value || d.rate || null;
        }
        if (mult !== null) {
          var v = parseFloat(mult);
          if (!isNaN(v) && v >= 1.0 && v <= 100000) {
            window.dispatchEvent(new CustomEvent('skt-degen-result', {detail:{value:v,ts:Date.now()}}));
          }
        }
      } catch(err) {}
    });
    return ws;
  }
  TrackedWS.prototype = _WS.prototype;
  TrackedWS.CONNECTING = _WS.CONNECTING; TrackedWS.OPEN = _WS.OPEN;
  TrackedWS.CLOSING = _WS.CLOSING; TrackedWS.CLOSED = _WS.CLOSED;
  window.WebSocket = TrackedWS;
  console.log('[SKT-Degen] WS interceptor active');
})();`;
    (document.head || document.documentElement).appendChild(s);
    s.remove();
  }

  function listenForWSEvents() {
    window.addEventListener('skt-degen-result', (e) => {
      const { value, ts } = e.detail;
      wsReady = true;
      seeded  = true;
      capturedResults.push({ value, timestamp: ts, category: categorize(value) });
      saveResults();
      showToast(`⚡ ${value.toFixed(2)}x`, 'info');
      console.log('[SKT-Degen] WS captured:', value);
    });
  }


  // ── Boot ──────────────────────────────────────────
  function init() {
    console.log('[SKT-Degen] Starting on:', location.href);
    loadStoredResults();
    createHighlightBox();
    document.getElementById('skt-selector-btn')?.remove();
    startWatching();
    // Try auto-detect immediately, then retry every 3s until locked
    tryAutoDetect();
    autoDetectTimer = setInterval(tryAutoDetect, AUTO_DETECT_INTERVAL);
  }

  // ── Auto-detect the history container ─────────────
  // Scans the entire DOM for an element containing the most multiplier values
  function tryAutoDetect() {
    if (seeded && resultsEl && document.body.contains(resultsEl)) {
      clearInterval(autoDetectTimer); // already locked, stop retrying
      return;
    }

    let bestEl = null, bestCount = 0;

    // Walk all elements — find the one with the most multiplier chips
    const allEls = document.querySelectorAll('*');
    for (const el of allEls) {
      // Only look at leaf-ish containers (not body, not html)
      if (el === document.body || el === document.documentElement) continue;
      // Skip script/style nodes
      if (['SCRIPT','STYLE','HEAD','META','LINK'].includes(el.tagName)) continue;
      // Only elements that are direct containers — not huge wrappers
      const rect = el.getBoundingClientRect();
      if (rect.height < 10 || rect.height > 120) continue; // history bar is thin
      if (rect.width < 100) continue;

      const nums = extractMultipliers(el);
      if (nums.length > bestCount && nums.length >= 5) {
        bestCount = nums.length;
        bestEl = el;
      }
    }

    if (bestEl && bestCount >= 5) {
      lockElement(bestEl, bestCount, true);
      clearInterval(autoDetectTimer);
    }
  }

  function lockElement(el, count, isAuto) {
    resultsEl = el;
    const nums = extractMultipliers(el);

    // Detect ordering: try to figure out if newest is left or right
    // We'll check if the leftmost number looks "newer" (harder to know without timestamps)
    // Default: newest on RIGHT for Degen (confirmed by React SPA pattern)
    newestOnRight = true;

    if (newestOnRight) {
      // oldest→newest: store as-is
      capturedResults = nums.map((val, i) => ({
        value: val,
        timestamp: Date.now() - (nums.length - 1 - i) * 5000,
        category: categorize(val)
      }));
    } else {
      // newest→oldest: reverse to get oldest→newest for storage
      capturedResults = nums.slice().reverse().map((val, i) => ({
        value: val,
        timestamp: Date.now() - (nums.length - 1 - i) * 5000,
        category: categorize(val)
      }));
    }

    lastSnapshot       = nums.slice();
    pendingNewCount    = 0;
    pendingStableScans = 0;
    seeded             = true;

    saveResults();
    const msg = isAuto
      ? `🤖 Auto-detected! Tracking ${count} Degen Crash rounds`
      : `✅ Tracking ${count} Degen Crash rounds! 🚀`;
    showToast(msg, 'success');
    console.log('[SKT-Degen] Locked to element:', el.tagName, el.className?.slice?.(0, 60));
  }

  // ── Storage ───────────────────────────────────────
  function loadStoredResults() {
    chrome.storage.local.get(['skywardResults', 'sktSeeded', 'sktSnapshot'], (d) => {
      capturedResults = d.skywardResults || [];
      seeded          = d.sktSeeded      || false;
      lastSnapshot    = d.sktSnapshot    || [];
    });
  }

  function saveResults() {
    chrome.storage.local.set({
      skywardResults: capturedResults,
      sktSeeded:      seeded,
      sktSnapshot:    lastSnapshot
    });
    chrome.runtime.sendMessage({ type: 'RESULTS_UPDATED', data: capturedResults }).catch(() => {});
  }

  // ── Watching ──────────────────────────────────────
  function startWatching() {
    // MutationObserver fires every time React updates the DOM (every new round)
    new MutationObserver(() => {
      debounceTick();
      // If not yet seeded, try auto-detect again on each DOM change
      if (!seeded) tryAutoDetect();
    }).observe(document.body || document.documentElement, {
      childList: true, subtree: true, characterData: true
    });
    setInterval(tick, TICK_MS);
  }

  let debounceTimer = null;
  function debounceTick() {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(tick, 350);
  }

  // ── Scrape ────────────────────────────────────────
  function scrapeResultsEl() {
    if (!resultsEl) return [];
    if (!document.body.contains(resultsEl)) {
      // Element was removed by React re-render — try to re-lock
      resultsEl = null;
      seeded = false;
      showToast('🔄 History element changed — re-detecting...', 'warn');
      setTimeout(tryAutoDetect, 500);
      return [];
    }
    return extractMultipliers(resultsEl);
  }

  // Extract all "1.23x", "18.41x", "100x" style multipliers from an element
  function extractMultipliers(el) {
    if (!el) return [];
    const out = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const text = (node.textContent || '').trim();
      const matches = [...text.matchAll(/\b(\d+\.?\d*)\s*[xX×]/g)];
      for (const m of matches) {
        const v = parseFloat(m[1]);
        if (!isNaN(v) && v >= 1.0 && v <= 100000) {
          out.push(v);
        }
      }
    }
    return out;
  }

  // Detect new items — supports both newest-left and newest-right
  function countNewItems(current, prev) {
    if (prev.length === 0) return 0;
    const maxNew = Math.min(6, current.length - 2);

    if (newestOnRight) {
      // New items appear at the END
      for (let n = 1; n <= maxNew; n++) {
        const checkLen = Math.min(prev.length - n, current.length - n);
        if (checkLen < 2) continue;
        let matches = true;
        for (let i = 0; i < checkLen; i++) {
          if (Math.abs(current[i] - prev[i + n]) >= 0.005) { matches = false; break; }
        }
        if (matches) return n;
      }
    } else {
      // New items appear at the START (newest on left)
      for (let n = 1; n <= maxNew; n++) {
        const checkLen = Math.min(prev.length, current.length - n);
        if (checkLen < 2) continue;
        let matches = true;
        for (let i = 0; i < checkLen; i++) {
          if (Math.abs(current[n + i] - prev[i]) >= 0.005) { matches = false; break; }
        }
        if (matches) return n;
      }
    }
    return 0;
  }

  // ── Main Tick ─────────────────────────────────────
  function tick() {
    if (!seeded || !resultsEl) return;
    const current = scrapeResultsEl();
    if (!current || current.length < 2) return;

    const newCount = countNewItems(current, lastSnapshot);
    if (newCount === 0) { pendingNewCount = 0; pendingStableScans = 0; return; }

    if (pendingNewCount === newCount) {
      pendingStableScans++;
    } else {
      pendingNewCount    = newCount;
      pendingStableScans = 1;
      return;
    }
    if (pendingStableScans < STABLE_NEEDED) return;

    let newItems;
    if (newestOnRight) {
      newItems = current.slice(current.length - newCount); // take from end
    } else {
      newItems = current.slice(0, newCount).reverse(); // take from start, oldest first
    }

    newItems.forEach(val => {
      capturedResults.push({ value: val, timestamp: Date.now(), category: categorize(val) });
    });

    lastSnapshot       = current.slice();
    pendingNewCount    = 0;
    pendingStableScans = 0;

    saveResults();
    const labels = newItems.map(v => v.toFixed(2) + 'x').join(', ');
    showToast(`+${newCount}: ${labels}`, 'info');
    console.log('[SKT-Degen] Captured:', newItems);
  }

  function categorize(val) {
    if (val >= 10) return 'mega';
    if (val >= 5)  return 'high';
    if (val >= 2)  return 'mid';
    return 'low';
  }

  // ── Manual selector (side panel Pick History only) ─
  function toggleSelector() {
    document.getElementById('skt-selector-btn')?.remove();
    selectorActive = !selectorActive;
    if (selectorActive) {
      document.addEventListener('mouseover', onHover);
      document.addEventListener('click', onClick, true);
      document.body.style.cursor = 'crosshair';
    } else {
      deactivate();
    }
  }

  function deactivate() {
    selectorActive = false;
    document.getElementById('skt-selector-btn')?.remove();
    document.removeEventListener('mouseover', onHover);
    document.removeEventListener('click', onClick, true);
    document.body.style.cursor = '';
    if (highlightBox) highlightBox.style.display = 'none';
  }

  function onHover(e) {
    if (!selectorActive) return;
    const el = e.target;
    if (!el || el.closest?.('#skt-selector-btn')) return;
    const nums = extractMultipliers(el);
    if (nums.length > 0) {
      const rect = el.getBoundingClientRect();
      highlightBox.style.display = 'block';
      highlightBox.style.top    = (rect.top  + window.scrollY) + 'px';
      highlightBox.style.left   = (rect.left + window.scrollX) + 'px';
      highlightBox.style.width  = rect.width  + 'px';
      highlightBox.style.height = rect.height + 'px';
    } else {
      highlightBox.style.display = 'none';
    }
  }

  function onClick(e) {
    if (!selectorActive) return;
    const el = e.target;
    if (!el || el.closest?.('#skt-selector-btn')) return;
    e.preventDefault();
    e.stopPropagation();

    const candidates = [
      el, el.parentElement,
      el.parentElement?.parentElement,
      el.parentElement?.parentElement?.parentElement,
      el.parentElement?.parentElement?.parentElement?.parentElement
    ].filter(Boolean);

    let bestEl = el, bestCount = 0;
    for (const c of candidates) {
      const n = extractMultipliers(c).length;
      if (n > bestCount) { bestCount = n; bestEl = c; }
    }

    if (bestCount < 2) {
      showToast('Too few values — click on the multiplier history bar', 'warn');
      deactivate(); return;
    }

    lockElement(bestEl, bestCount, false);
    deactivate();
  }

  // ── Highlight Box ─────────────────────────────────
  function createHighlightBox() {
    if (document.getElementById('skt-highlight')) return;
    highlightBox = document.createElement('div');
    highlightBox.id = 'skt-highlight';
    document.body.appendChild(highlightBox);
  }

  // ── Toast ─────────────────────────────────────────
  function showToast(msg, type = 'info') {
    let t = document.getElementById('skt-toast');
    if (t) t.remove();
    t = document.createElement('div');
    t.id = 'skt-toast'; t.className = `skt-toast skt-toast-${type}`; t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.classList.add('show'), 30);
    setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 400); }, 3500);
  }

  // ── Messages from side panel ──────────────────────
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.type === 'GET_RESULTS')     sendResponse({ data: capturedResults });
    else if (msg.type === 'FORCE_SCAN') { tick(); sendResponse({ data: capturedResults }); }
    else if (msg.type === 'CLEAR_RESULTS') {
      capturedResults = []; lastSnapshot = []; seeded = false; resultsEl = null;
      pendingNewCount = 0; pendingStableScans = 0; saveResults();
      // Restart auto-detect after clear
      autoDetectTimer = setInterval(tryAutoDetect, AUTO_DETECT_INTERVAL);
      setTimeout(tryAutoDetect, 1000);
    }
    else if (msg.type === 'TOGGLE_SELECTOR') toggleSelector();
    return true;
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
