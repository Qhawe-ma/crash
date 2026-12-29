// ===================================================
// SKYWARD TRACKER — BetFury Crash / LiteCrash  v6
// Reads chips by VISUAL POSITION (left→right) not DOM
// order — immune to Vue recreating elements.
// ===================================================

(function () {
  'use strict';

  let capturedResults = [];
  let lastSnapshot    = [];
  let resultsEl       = null;
  let highlightBox    = null;
  let selectorActive  = false;
  let seeded          = false;
  let lastCapTime     = 0;

  // ─────────────────────────────────────────────────
  // READ CHIPS BY VISUAL LEFT POSITION
  // Finds every element that contains exactly ONE
  // multiplier value, sorts left→right, deduplicates.
  // This is consistent regardless of DOM structure or
  // CSS flex-direction.
  // ─────────────────────────────────────────────────
  function readBarVisual(el) {
    if (!el || !document.body || !document.body.contains(el)) return [];

    const chips = [];
    const seen  = new Set();

    el.querySelectorAll('*').forEach(child => {
      const text = (child.textContent || '').trim();
      const hits = [...text.matchAll(/\b((?:\d{1,3}(?:,\d{3})+|\d+)\.?\d*)\s*[xX×]/g)];
      if (hits.length !== 1) return; // must be a single-chip element
      const v = parseFloat(hits[0][1].replace(/,/g, ''));
      if (isNaN(v) || v < 1.0 || v > 100000) return;

      const rect = child.getBoundingClientRect();
      // Deduplicate by position (nested elements show same value/position)
      const key = `${rect.left.toFixed(0)}_${v.toFixed(2)}`;
      if (seen.has(key)) return;
      seen.add(key);
      chips.push({ v, x: rect.left });
    });

    // Sort left→right (oldest on left, newest on right — universal)
    chips.sort((a, b) => a.x - b.x);
    return chips.map(c => c.v);
  }

  // Legacy walker fallback (if visual approach returns nothing)
  function readBarWalker(el) {
    if (!el) return [];
    const out    = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const hits = [...(node.textContent || '').matchAll(/\b((?:\d{1,3}(?:,\d{3})+|\d+)\.?\d*)\s*[xX×]/g)];
      for (const m of hits) {
        const v = parseFloat(m[1].replace(/,/g, ''));
        if (!isNaN(v) && v >= 1.0 && v <= 100000) out.push(v);
      }
    }
    return out;
  }

  function readBar(el) {
    const vis = readBarVisual(el);
    return vis.length >= 3 ? vis : readBarWalker(el);
  }

  // ─────────────────────────────────────────────────
  // FIND BAR ELEMENT
  // ─────────────────────────────────────────────────
  function findBar() {
    if (!document.body) return null;
    let best = null, bestN = 0;
    document.querySelectorAll('*').forEach(el => {
      const tag = el.tagName;
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'BODY' || tag === 'HTML') return;
      const rect = el.getBoundingClientRect();
      if (rect.width < 150 || rect.height < 6 || rect.height > 90) return;
      const n = readBar(el).length;
      if (n > bestN && n >= 4) { bestN = n; best = el; }
    });
    return best;
  }

  // ─────────────────────────────────────────────────
  // FIND SEQUENCE HELPER
  // ─────────────────────────────────────────────────
  function findSeq(arr, seq) {
    if (!seq.length || arr.length < seq.length) return -1;
    // Search from right-to-left so we match the most recent occurrence
    for (let i = arr.length - seq.length; i >= 0; i--) {
      let ok = true;
      for (let j = 0; j < seq.length; j++) {
        if (Math.abs(arr[i + j] - seq[j]) >= 0.005) { ok = false; break; }
      }
      if (ok) return i;
    }
    return -1;
  }

  // ─────────────────────────────────────────────────
  // FIND NEW ROUNDS
  // Compares current bar with lastSnapshot using the
  // tail of lastSnapshot (last 4, 3, or 2 items).
  // Any items in current bar after the tail are NEW.
  // ─────────────────────────────────────────────────
  function findNewRounds(current) {
    if (!lastSnapshot.length || !current.length) return [];

    // Exact same bar — nothing new
    if (current.length === lastSnapshot.length &&
        current.every((v, i) => Math.abs(v - lastSnapshot[i]) < 0.005)) {
      return [];
    }

    // Try matching the tail of lastSnapshot in the current bar
    // Try tail length 4, then 3, then 2 (NEVER 1 to avoid duplicate collisions)
    const maxTail = Math.min(4, lastSnapshot.length);
    for (let tLen = maxTail; tLen >= 2; tLen--) {
      const tail = lastSnapshot.slice(-tLen);
      const pos = findSeq(current, tail);

      if (pos >= 0) {
        // The tail ends at pos + tLen
        const newItems = current.slice(pos + tLen);

        // Safety: only 1-5 rounds could realistically happen between 1s polls
        if (newItems.length > 0 && newItems.length <= 5) {
          console.log(`[SKT-BetFury] Tail(${tLen}) matched at ${pos}. +${newItems.length} new:`, newItems);
          return newItems;
        } else if (newItems.length === 0) {
          // Bar shifted or resized but no new items at right
          return [];
        }
      }
    }

    // If tail didn't match (e.g. user navigated away and came back after 10+ rounds),
    // update snapshot silently so next poll can track cleanly from here
    console.log('[SKT-BetFury] Tail did not match (gap too large). Re-aligning snapshot.');
    lastSnapshot = current.slice();
    return [];
  }

  // ─────────────────────────────────────────────────
  // MAIN POLL — every 1 second
  // ─────────────────────────────────────────────────
  function poll() {
    if (!resultsEl || !document.body || !document.body.contains(resultsEl)) {
      resultsEl = findBar();
    }
    if (!resultsEl) return;

    const bar = readBar(resultsEl);
    if (!bar || bar.length < 3) { resultsEl = null; return; }

    // First time: seed
    if (!seeded) {
      seeded       = true;
      lastSnapshot = bar.slice();
      capturedResults = bar.map((val, i) => ({
        value:     val,
        timestamp: Date.now() - (bar.length - 1 - i) * 5000,
        category:  cat(val)
      }));
      saveResults();
      showToast(`🔒 Tracking ${bar.length} rounds`, 'success');
      console.log('[SKT-BetFury] Seeded with', bar.length, 'rounds:', bar);
      return;
    }

    const newRounds = findNewRounds(bar);
    if (!newRounds || newRounds.length === 0) return;

    const now = Date.now();
    if (now - lastCapTime < 400) return;
    lastCapTime = now;

    newRounds.forEach(val => {
      capturedResults.push({ value: val, timestamp: now, category: cat(val) });
      showToast(`⚡ ${val.toFixed(2)}x`, 'info');
      console.log('[SKT-BetFury] Captured:', val + 'x | total:', capturedResults.length);
    });
    lastSnapshot = bar.slice();
    saveResults();
  }

  // ─────────────────────────────────────────────────
  // STORAGE
  // ─────────────────────────────────────────────────
  function loadStored() {
    chrome.storage.local.get(['skywardResults', 'sktSnapshot', 'sktSeeded'], (d) => {
      capturedResults = d.skywardResults || [];
      lastSnapshot    = d.sktSnapshot    || [];
      seeded          = (d.sktSeeded && lastSnapshot.length > 0) ? true : false;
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

  // ─────────────────────────────────────────────────
  // SELECTOR BUTTON
  // ─────────────────────────────────────────────────
  function injectUI() {
    if (!document.getElementById('skt-highlight')) {
      highlightBox = document.createElement('div');
      highlightBox.id = 'skt-highlight';
      document.body.appendChild(highlightBox);
    } else { highlightBox = document.getElementById('skt-highlight'); }

    document.getElementById('skt-selector-btn')?.remove();
  }

  function toggleSelector() {
    document.getElementById('skt-selector-btn')?.remove();
    selectorActive = !selectorActive;
    if (selectorActive) {
      document.addEventListener('mouseover', onHover);
      document.addEventListener('click', onClickSel, true);
      document.body.style.cursor = 'crosshair';
    } else { deactivate(); }
  }

  function deactivate() {
    selectorActive = false;
    document.getElementById('skt-selector-btn')?.remove();
    document.removeEventListener('mouseover', onHover);
    document.removeEventListener('click', onClickSel, true);
    document.body.style.cursor = '';
    if (highlightBox) highlightBox.style.display = 'none';
  }

  function onHover(e) {
    if (!selectorActive || !highlightBox) return;
    const el = e.target;
    if (!el || el.closest?.('#skt-selector-btn')) return;
    if (readBar(el).length >= 2) {
      const r = el.getBoundingClientRect();
      Object.assign(highlightBox.style, { display:'block', top:(r.top+scrollY)+'px', left:(r.left+scrollX)+'px', width:r.width+'px', height:r.height+'px' });
    } else { highlightBox.style.display = 'none'; }
  }

  function onClickSel(e) {
    if (!selectorActive) return;
    const el = e.target;
    if (!el || el.closest?.('#skt-selector-btn')) return;
    e.preventDefault(); e.stopPropagation();
    const cands = [el, el.parentElement, el.parentElement?.parentElement,
      el.parentElement?.parentElement?.parentElement].filter(Boolean);
    let best = el, bestN = 0;
    for (const c of cands) { const n = readBar(c).length; if (n > bestN) { bestN = n; best = c; } }
    if (bestN < 2) { showToast('Too few values — click on the multiplier bar', 'warn'); deactivate(); return; }
    resultsEl = best; capturedResults = []; lastSnapshot = []; seeded = false;
    poll();
    deactivate();
  }

  // ─────────────────────────────────────────────────
  // MESSAGES
  // ─────────────────────────────────────────────────
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.type === 'GET_RESULTS')     sendResponse({ data: capturedResults });
    else if (msg.type === 'FORCE_SCAN') { poll(); sendResponse({ data: capturedResults }); }
    else if (msg.type === 'CLEAR_RESULTS') {
      capturedResults = []; lastSnapshot = []; seeded = false; resultsEl = null;
      chrome.storage.local.set({ skywardResults: [], sktSeeded: false, sktSnapshot: [] });
      chrome.runtime.sendMessage({ type: 'RESULTS_UPDATED', data: [] }).catch(() => {});
    }
    else if (msg.type === 'TOGGLE_SELECTOR') toggleSelector();
    return true;
  });

  function showToast(msg, type = 'info') {
    if (!document.body) return;
    let t = document.getElementById('skt-toast');
    if (t) t.remove();
    t = document.createElement('div');
    t.id = 'skt-toast'; t.className = `skt-toast skt-toast-${type}`; t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.classList.add('show'), 30);
    setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 400); }, 3000);
  }

  function cat(v) { return v >= 10 ? 'mega' : v >= 5 ? 'high' : v >= 2 ? 'mid' : 'low'; }

  function boot() {
    loadStored();
    setInterval(poll, 1000);
    setTimeout(poll, 2500);
    setTimeout(poll, 6000);
    injectUI();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
