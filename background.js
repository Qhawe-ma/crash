// Background service worker
// Opens the side panel when the extension icon is clicked

chrome.runtime.onInstalled.addListener(() => {
  console.log('[SkywardTracker] Extension installed');
  chrome.storage.local.set({ skywardResults: [] });

  // Allow the side panel to open on action click
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
});

// Keep side panel open on action click
chrome.action.onClicked.addListener((tab) => {
  chrome.sidePanel.open({ tabId: tab.id });
});

// Forward result updates to the side panel
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'RESULTS_UPDATED') {
    chrome.runtime.sendMessage({ type: 'RESULTS_SYNC', data: msg.data }).catch(() => {});
  }
  return true;
});

// Nudge SmartSoft / CricketX frames every few seconds so capture doesn't
// throttle away when the Brave tab is backgrounded beside the side panel.
chrome.alarms.create('skt-smartsoft-ping', { periodInMinutes: 0.5 });

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== 'skt-smartsoft-ping') return;
  try {
    const tabs = await chrome.tabs.query({});
    for (const tab of tabs) {
      const u = (tab.url || '').toLowerCase();
      if (!tab.id) continue;
      if (!/hollywoodbets\.net\/lobby\/crash-games|ssgportal|cricketx|jetx|gamevy|bornlucky|crash-2|vegaszone|navigator|dicey\.com|chipsgg|chips\.gg|betpanda|thrill\.com/i.test(u)) continue;
      chrome.tabs.sendMessage(tab.id, { type: 'FORCE_SCAN' }).catch(() => {});
      // Keep Navigator MAIN hook alive / re-inject after extension reload
      if (/vegaszone|navigator|crash-games/i.test(u)) {
        injectNavigator(tab.id, undefined).catch(() => {});
      }
    }
  } catch (e) {}
});

// Ensure Air Boss MAIN hook lands in Platipus / BC game frames (incl. late iframes).
// BC redirects the iframe to rotating mirror hosts (e.g. 20261109quohxaad.com/airboss/...).
function isAirBossFrameUrl(url) {
  if (!url || !/^https?:/i.test(url)) return false;
  const u = url.toLowerCase();
  if (/\/airboss\//.test(u)) return true;
  if (/[?&](?:game|servergame)=airboss\b/.test(u)) return true;
  if (/platipusgaming\.(cloud|com)/.test(u)) return true;
  if (/bc\.game|bcgame\.(im|top)|bc\.(fun|app)/.test(u) && /air-boss|airboss|platipus/.test(u)) return true;
  return false;
}

async function injectAirBoss(tabId, frameId) {
  try {
    await chrome.scripting.executeScript({
      target: { tabId, frameIds: frameId != null ? [frameId] : undefined },
      files: ['content_airboss.js'],
      world: 'MAIN',
      injectImmediately: true
    });
  } catch (e) {
    // Frame may be restricted / gone — ignore
  }
}

chrome.webNavigation.onCommitted.addListener((details) => {
  if (!isAirBossFrameUrl(details.url)) return;
  injectAirBoss(details.tabId, details.frameId);
});

chrome.webNavigation.onCompleted.addListener((details) => {
  if (!isAirBossFrameUrl(details.url)) return;
  injectAirBoss(details.tabId, details.frameId);
});

chrome.webNavigation.onHistoryStateUpdated.addListener((details) => {
  if (!isAirBossFrameUrl(details.url)) return;
  injectAirBoss(details.tabId, details.frameId);
});

// Navigator (Solidicon / Vegaszone) MAIN-world WS hook
function isNavigatorFrameUrl(url) {
  if (!url || !/^https?:/i.test(url)) return false;
  const u = url.toLowerCase();
  if (/vegaszone\.(net|app)/.test(u)) return true;
  if (/solidicon\.com/.test(u)) return true;
  if (/gamecode=101\b/.test(u) || /[?&]game=101\b/.test(u)) return true;
  if (/hollywoodbets\.net\/lobby\/crash-games/.test(u) && /navigator/.test(u)) return true;
  return false;
}

async function injectNavigator(tabId, frameId) {
  try {
    await chrome.scripting.executeScript({
      target: { tabId, frameIds: frameId != null ? [frameId] : undefined },
      files: ['content_navigator.js'],
      world: 'MAIN',
      injectImmediately: true
    });
  } catch (e) {}
}

chrome.webNavigation.onCommitted.addListener((details) => {
  if (!isNavigatorFrameUrl(details.url)) return;
  injectNavigator(details.tabId, details.frameId);
});
chrome.webNavigation.onCompleted.addListener((details) => {
  if (!isNavigatorFrameUrl(details.url)) return;
  injectNavigator(details.tabId, details.frameId);
});
chrome.webNavigation.onHistoryStateUpdated.addListener((details) => {
  if (!isNavigatorFrameUrl(details.url)) return;
  injectNavigator(details.tabId, details.frameId);
});
