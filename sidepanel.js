// Skyward Tracker — Side Panel (round capture + stats)

let results = [];

document.addEventListener('DOMContentLoaded', () => {
  chrome.storage.local.get(['skywardResults'], d => {
    results = d.skywardResults || [];
    render();
  });
  bindButtons();

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.skywardResults) {
      results = changes.skywardResults.newValue || [];
      render();
    }
  });
  chrome.runtime.onMessage.addListener(msg => {
    if (msg.type === 'RESULTS_UPDATED' || msg.type === 'RESULTS_SYNC') {
      chrome.storage.local.get(['skywardResults'], d => {
        results = d.skywardResults || [];
        render();
      });
    }
  });
});

function byId(id) {
  return document.getElementById(id);
}

function toast(msg, kind) {
  const el = byId('toast');
  if (!el) return;
  el.textContent = msg;
  el.className = 'toast show' + (kind ? ' ' + kind : '');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { el.className = 'toast'; }, 2200);
}

function isCrashGameTab(tab) {
  const u = (tab && tab.url) || '';
  return /cricketx|ssgportal|crash-games|crash-2|gamevy|bornlucky|vegaszone|navigator|hollywoodbets|jetx|skydot|aviator|skyward|housebets|housegames|hubie|tequity|unoriginals|thrill|betpanda|blink|chips\.gg|chipsgg|dicey/i.test(u);
}

function allFramesMsg(msg) {
  // Prefer the open CricketX / crash tab so the panel stays locked on that game
  chrome.tabs.query({}, tabs => {
    const list = tabs || [];
    const preferred =
      list.find(t => t.active && isCrashGameTab(t)) ||
      list.find(t => isCrashGameTab(t)) ||
      list.find(t => t.active);
    if (!preferred?.id) return;
    chrome.tabs.sendMessage(preferred.id, msg).catch(() => {});
  });
}

function bindButtons() {
  byId('btn-select').onclick = () => {
    allFramesMsg({ type: 'TOGGLE_SELECTOR' });
    toast('👆 Click the row of coloured multipliers in the game');
  };
  byId('btn-flip').onclick = () => {
    if (!results.length) return;
    results.reverse();
    chrome.storage.local.set({ skywardResults: results });
    allFramesMsg({ type: 'FLIP_RESULTS' });
    render();
    toast('⇄ History order reversed');
  };
  byId('btn-clear').onclick = () => {
    if (!confirm('Clear all history?')) return;
    results = [];
    chrome.storage.local.set({ skywardResults: [], sktSeeded: false, sktSnapshot: [] });
    allFramesMsg({ type: 'CLEAR_RESULTS' });
    render();
    toast('🗑️ Cleared');
  };

  byId('btn-csv').onclick = exportCSV;
  byId('btn-json').onclick = () => {
    const data = {
      exportTime: new Date().toISOString(),
      totalRounds: results.length,
      results: results.map((r, i) => ({
        roundIndex: i,
        value: r.value,
        category: r.category || cat(r.value),
        timestamp: r.timestamp
      }))
    };
    navigator.clipboard.writeText(JSON.stringify(data, null, 2))
      .then(() => toast('📋 Copied!', 'ok'))
      .catch(() => {
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const a = Object.assign(document.createElement('a'), {
          href: URL.createObjectURL(blob),
          download: `skyward-${Date.now()}.json`
        });
        a.click();
        URL.revokeObjectURL(a.href);
        toast('📥 Downloaded!', 'ok');
      });
  };
}

function cat(v) {
  if (v >= 10) return 'mega';
  if (v >= 5) return 'high';
  if (v >= 2) return 'mid';
  return 'low';
}

function exportCSV() {
  const rows = ['round,value,category,timestamp'];
  results.forEach((r, i) => {
    rows.push([i, r.value, r.category || cat(r.value), r.timestamp || ''].join(','));
  });
  const blob = new Blob([rows.join('\n')], { type: 'text/csv' });
  const a = Object.assign(document.createElement('a'), {
    href: URL.createObjectURL(blob),
    download: `skyward-${Date.now()}.csv`
  });
  a.click();
  URL.revokeObjectURL(a.href);
  toast('📥 CSV downloaded', 'ok');
}

function render() {
  const total = results.length;
  byId('subtitle').textContent = `${total} rounds captured`;

  const low = results.filter(r => (r.category || cat(r.value)) === 'low').length;
  const mid = results.filter(r => (r.category || cat(r.value)) === 'mid').length;
  const high = results.filter(r => (r.category || cat(r.value)) === 'high').length;
  const mega = results.filter(r => (r.category || cat(r.value)) === 'mega').length;

  byId('s-total').textContent = total;
  byId('s-low').textContent = low;
  byId('s-mid').textContent = mid;
  byId('s-high').textContent = high;
  byId('s-mega').textContent = mega;

  const live = byId('live-dot');
  if (live) live.classList.toggle('on', total > 0);

  if (total > 0) {
    const last = results[total - 1];
    const lastCat = last.category || cat(last.value);
    let streak = 0;
    for (let i = total - 1; i >= 0; i--) {
      if ((results[i].category || cat(results[i].value)) === lastCat) streak++;
      else break;
    }
    const marks = { low: '🔵', mid: '🟡', high: '🟠', mega: '🔴' };

    let maxLow = 0, currentLowRun = 0;
    for (let i = 0; i < total; i++) {
      if ((results[i].category || cat(results[i].value)) === 'low') {
        currentLowRun++;
        if (currentLowRun > maxLow) maxLow = currentLowRun;
      } else {
        currentLowRun = 0;
      }
    }

    const above2xCount = results.filter(r => r.value >= 2.0).length;
    const above2xPct = Math.round((above2xCount / total) * 100);

    byId('i-last').textContent = last.value.toFixed(2) + 'x';
    byId('i-streak').textContent = `${streak}× ${marks[lastCat]}`;
    byId('i-max-low').textContent = `${maxLow}× 🔵`;
    byId('i-above2x').textContent = `${above2xPct}%`;
  } else {
    byId('i-last').textContent = '—';
    byId('i-streak').textContent = '—';
    byId('i-max-low').textContent = '—';
    byId('i-above2x').textContent = '—';
  }

  byId('h-count').textContent = total > 0 ? `${total} rounds` : '';
  const wrap = byId('chips-wrap');
  if (total === 0) {
    wrap.innerHTML = '<div class="empty-msg">No rounds yet — open the crash game and click Pick History, or wait for auto-detect.</div>';
    return;
  }
  wrap.innerHTML = results.slice().reverse().map(r => {
    const c = r.category || cat(r.value);
    return `<span class="chip ${c}">${r.value.toFixed(2)}x</span>`;
  }).join('');
  wrap.scrollTop = 0;
}
