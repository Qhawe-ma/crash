// ===================================================
// SKYWARD TRACKER — Universal Crash Content Script
// Supports Cloudbet, Hollywoodbets (CricketX / Skydot / Taxi / Aviatrix),
// World Sports Betting, Betgames, Aviator (Spribe), SmartSoft JetX, etc.
// Works inside iframes & top windows (all_frames: true)
// ===================================================

(function () {
  'use strict';

  let capturedResults   = [];
  let lastSnapshot      = [];
  let seeded            = false;
  let resultsEl            = null;
  let resultsSelector      = null;
  let detectedDirection    = null; // 'left' or 'right'
  let initialSeedDirection = null;

  let highlightBox      = null;
  let selectorActive    = false;
  let bodyObserver      = null;

  const TICK_MS = 1000;
  let lastPostedBalance = null;

  function isRelevantPage() {
    try {
      if (window.self !== window.top) return true; // always check iframes
      const h = (window.location.hostname || '').toLowerCase();
      const href = (window.location.href || '').toLowerCase();
      const ref = (document.referrer || '').toLowerCase();
      const all = h + ' ' + href + ' ' + ref;
      return (
        all.includes('castle') ||
        all.includes('gamba') ||
        all.includes('qzino') ||
        all.includes('navigator') ||
        all.includes('solidicon') ||
        all.includes('moneyplane') ||
        all.includes('bail2win') ||
        all.includes('money-plane') ||
        all.includes('hacksaw') ||
        all.includes('rollbit') ||
        all.includes('bc.game') ||
        all.includes('bcgame') ||
        all.includes('bc.fun') ||
        all.includes('bc.app') ||
        all.includes('shuffle') ||
        all.includes('gamdom') ||
        all.includes('housebets') ||
        all.includes('tequity') ||
        all.includes('unoriginals') ||
        all.includes('thrill') ||
        all.includes('thrill-games') ||
        all.includes('thrill-crash') ||
        all.includes('betpanda') ||
        all.includes('blink-launcher') ||
        all.includes('blink.run') ||
        all.includes('chips.gg') ||
        all.includes('chipsgg') ||
        all.includes('dicey.com') ||
        all.includes('dicey') ||
        all.includes('roobet') ||
        all.includes('lottostar') ||
        all.includes('playtech') ||
        all.includes('ptang') ||
        all.includes('cash-it') ||
        all.includes('cashit') ||
        all.includes('multiplayer') ||
        all.includes('stake') ||
        all.includes('duel') ||
        all.includes('cloudbet') ||
        all.includes('hollywoodbets') ||
        all.includes('skydot') ||
        all.includes('beongaming') ||
        all.includes('splitthepot') ||
        all.includes('taxicrash') ||
        all.includes('taxi-ride') ||
        all.includes('metawin') ||
        all.includes('bgaming') ||
        all.includes('topeagle') ||
        all.includes('top-eagle') ||
        all.includes('vegaszone') ||
        all.includes('vegaszone.app') ||
        all.includes('solidicon') ||
        all.includes('worldsportsbetting') ||
        all.includes('betgames') ||
        all.includes('kiron') ||
        all.includes('playbetman') ||
        all.includes('rodeo') ||
        all.includes('spribe') ||
        all.includes('aviatrix') ||
        all.includes('smartsoft') ||
        all.includes('ssgportal') ||
        all.includes('ssgcontent') ||
        all.includes('cricketx') ||
        all.includes('cricket-x') ||
        all.includes('xgames') ||
        all.includes('pragmatic') ||
        all.includes('turbogames') ||
        all.includes('darwin') ||
        all.includes('evolution') ||
        all.includes('gaming-stats') ||
        all.includes('degen') ||
        all.includes('betfury') ||
        all.includes('crash') ||
        all.includes('aviator') ||
        all.includes('skyward') ||
        all.includes('jetx') ||
        all.includes('jetx3') ||
        all.includes('footballx') ||
        all.includes('helicopterx') ||
        all.includes('spaceman') ||
        all.includes('skycash') ||
        all.includes('sky-cash') ||
        all.includes('gamesglobal') ||
        all.includes('gameassists') ||
        all.includes('gcontent') ||
        all.includes('fh8labs') ||
        all.includes('risemi') ||
        all.includes('buckstakes') ||
        all.includes('500.casino') ||
        all.includes('duelbits') ||
        all.includes('playson') ||
        all.includes('spribegaming') ||
        all.includes('platipus') ||
        all.includes('airboss') ||
        all.includes('air-boss') ||
        all.includes('gamevy') ||
        all.includes('bornlucky') ||
        all.includes('crash-2') ||
        all.includes('gameid=crash')
      );
    } catch (e) {}
    return false;
  }

  function isSkyward() {
    const h = (window.location.hostname || '').toLowerCase();
    const href = (window.location.href || '').toLowerCase();
    return h.includes('worldsportsbetting') || h.includes('betgames') || href.includes('skyward');
  }

  function pageBlob() {
    try {
      const h = (window.location.hostname || '').toLowerCase();
      const href = (window.location.href || '').toLowerCase();
      const ref = (document.referrer || '').toLowerCase();
      return h + ' ' + href + ' ' + ref;
    } catch (e) {
      return '';
    }
  }

  function isGamdom() {
    return pageBlob().includes('gamdom');
  }

  // Deep query — House Games Crash lives inside open Shadow DOM
  function queryDeep(selector, root) {
    const start = root || document;
    try {
      const hit = start.querySelector(selector);
      if (hit) return hit;
    } catch (e) {}
    try {
      const all = start.querySelectorAll('*');
      for (let i = 0; i < all.length; i++) {
        const el = all[i];
        if (!el.shadowRoot) continue;
        const nested = queryDeep(selector, el.shadowRoot);
        if (nested) return nested;
      }
    } catch (e) {}
    return null;
  }

  function queryDeepAll(selector, root, out) {
    const acc = out || [];
    const start = root || document;
    try {
      start.querySelectorAll(selector).forEach(el => acc.push(el));
    } catch (e) {}
    try {
      const all = start.querySelectorAll('*');
      for (let i = 0; i < all.length; i++) {
        if (all[i].shadowRoot) queryDeepAll(selector, all[i].shadowRoot, acc);
      }
    } catch (e) {}
    return acc;
  }

  // Tequity Originals (cdn-*.tequity.ventures) — e.g. unoriginals-crash
  function isTequityCrash() {
    const all = pageBlob();
    return all.includes('tequity') || all.includes('unoriginals-crash');
  }

  function isTequityBoard() {
    try {
      return !!document.querySelector('.past-results button[data-testid="result"], .past-results button.win, .past-results button.lose');
    } catch (e) {
      return false;
    }
  }

  // Thrill Originals Crash — gt-thrill-crash open shadow + #multipliers-history
  function isThrillCrash() {
    const all = pageBlob();
    if (/thrill\.com|thrill-games\.com|thrill-crash/i.test(all)) return true;
    try {
      return !!queryDeep('gt-thrill-crash, gt-game-loader, #multipliers-history, [data-testid="multipliers-history"]');
    } catch (e) {
      return false;
    }
  }

  function isThrillBoard() {
    try {
      const hist = queryDeep('#multipliers-history, [data-testid="multipliers-history"]');
      if (!hist) return false;
      return readThrillChips(hist).length >= 2 || !!hist;
    } catch (e) {
      return false;
    }
  }

  // Betpanda / Blink Crash — blink-launcher shadow, history strip min-h-[44px]
  // history array newest-first → DOM left = newest
  // NOTE: do NOT match bare /originals/crash — that false-positives Dicey/Degen/etc.
  function isBlinkCrash() {
    const all = pageBlob();
    if (/betpanda|blink\.run|blink-launcher|betpanda\.cloud/i.test(all)) return true;
    try {
      return !!queryDeep('blink-launcher, .blink-crash-stage, .blink-crash-chart');
    } catch (e) {
      return false;
    }
  }

  // Dicey Originals Crash — dicey.com/casino/originals/crash
  // History strip top-left, newest on LEFT; mega pills (30x+) are wider than normal
  function isDiceyCrash() {
    try {
      const host = (location.hostname || '').toLowerCase();
      const href = (location.href || '').toLowerCase();
      if (!host.includes('dicey.com')) return false;
      return /originals\/crash|\/casino\/[^?\s]*crash/i.test(href);
    } catch (e) {
      return false;
    }
  }

  function isBlinkBoard() {
    try {
      return !!queryDeep('.blink-crash-stage, blink-launcher .blink-game-shell, .blink-game-board-inner');
    } catch (e) {
      return false;
    }
  }

  // Chips.gg Originals Crash — history = a[href*="BetValidateMultiplayer"][href*="game=crash"]
  // flex-direction: row-reverse; new rounds append in DOM → visual newest on LEFT
  function isChipsCrash() {
    const all = pageBlob();
    if (/chips\.gg|chipsgg-crash/i.test(all)) return true;
    try {
      return !!document.querySelector('a[href*="BetValidateMultiplayer"][href*="game=crash"], a[href*="gc=chipsgg-crash"]');
    } catch (e) {
      return false;
    }
  }

  function isChipsBoard() {
    try {
      return document.querySelectorAll('a[href*="BetValidateMultiplayer"][href*="game=crash"]').length >= 2;
    } catch (e) {
      return false;
    }
  }

  // Housebets House Games Crash = Hubie Crash web component (shadow DOM #hist.pill)
  function isHubieCrash() {
    const all = pageBlob();
    if (/housegames-crash|hubie-crash|house-games/i.test(all)) return true;
    try {
      return !!queryDeep('hubie-crash-game, #hist.hist, .hist#hist');
    } catch (e) {
      return false;
    }
  }

  function isHubieBoard() {
    try {
      const hist = queryDeep('#hist.hist, .hist#hist, hubie-crash-game #hist');
      if (!hist) return false;
      return queryDeepAll('.pill', hist).length >= 2 || !!hist;
    } catch (e) {
      return false;
    }
  }

  // housebets.com lobby chrome with no playable board yet
  function isHousebetsLobbyShell() {
    try {
      if (window.self !== window.top) return false;
      const h = (window.location.hostname || '').toLowerCase();
      if (!/housebets\.com$/.test(h) && !h.endsWith('.housebets.com')) return false;
      if (isTequityBoard() || isHubieBoard() || queryDeep('hubie-crash-game')) return false;
      // Game routes that embed Hubie/Tequity — don't treat as empty shell forever
      if (/\/games\/(housegames-crash|unoriginals-crash)/i.test(location.href)) return false;
      return true;
    } catch (e) {
      return false;
    }
  }

  function isRoobet() {
    return pageBlob().includes('roobet');
  }

  // Hollywoodbets Skydot — Beon Gaming game frame (CloudFront / beongaming)
  function isSkydot() {
    const all = pageBlob();
    return all.includes('skydot') ||
           (all.includes('beongaming') && all.includes('skydot')) ||
           /gameName=skydot/i.test(all);
  }

  // SmartSoft X-games (CricketX / JetX / JetX3 / FootballX) on ssgportal.com
  // History: #last100Spins.history > .row.win|.row.lose with bare decimals (newest on TOP)
  function isSmartSoftHost() {
    const all = pageBlob() + ' ' + ((document.title || '').toLowerCase());
    return /ssgportal|ssgcontent|smartsoft|cricketx|cricket.?x|jetx3?|footballx|helicopterx|xgames/i.test(all);
  }

  function isSmartSoftBoard() {
    try {
      return !!document.querySelector('#last100Spins');
    } catch (e) {
      return false;
    }
  }

  function isSmartSoftX() {
    return isSmartSoftBoard() || (isSmartSoftHost() && isSmartSoftBoard());
  }

  // GameLauncher / outer Loader hosts the board iframe — do NOT scrape here
  // (clock digits 16:54:07 were being misread as multipliers and overwriting history)
  function isSmartSoftShell() {
    if (!isSmartSoftHost()) return false;
    if (isSmartSoftBoard()) return false;
    try {
      if (document.getElementById('game-frame')) return true;
    } catch (e) {}
    const href = (location.href || '').toLowerCase();
    if (/gamelauncher|loader\.aspx/i.test(href) && !/board\.aspx/i.test(href)) return true;
    if (/ssgportal/.test(href) && !/board\.aspx/i.test(href)) return true;
    return false;
  }

  // Hollywoodbets Crash 2 — Gamevy / Born Lucky (games.gamevy.com)
  // History: .multipliers-wrapper > span.multiplier ("7.22x"), newest on LEFT
  // Skip "IN PLAY" placeholder and auto-cashout 2.00x controls
  function isGamevyCrash() {
    const all = pageBlob() + ' ' + ((document.title || '').toLowerCase());
    if (/gamevy|bornlucky|crash-2|gameid=crash\b/i.test(all)) return true;
    try {
      return !!document.querySelector('.multipliers-wrapper .multiplier, .multipliers-history .multiplier');
    } catch (e) {
      return false;
    }
  }

  function isGamevyCrashBoard() {
    try {
      return !!document.querySelector('.multipliers-wrapper, .multipliers-history');
    } catch (e) {
      return false;
    }
  }

  // Hollywoodbets Taxi Ride Deluxe — Split The Pot (splitthepot.games / taxicrash-deluxe)
  function isSplitThePot() {
    const all = pageBlob();
    if (all.includes('splitthepot') || all.includes('taxicrash') || all.includes('taxi-ride-deluxe')) {
      return true;
    }
    try {
      return !!document.querySelector(
        'stp-ultimate-crash-mini-history, stp-ultimate-crash-game-area, .results .result'
      );
    } catch (e) {
      return false;
    }
  }

  // Hollywoodbets Aviatrix — game.aviatrixgb.bet / aviatrix.bet
  function isAviatrix() {
    const all = pageBlob();
    if (all.includes('aviatrix') || all.includes('aviatrixgb')) return true;
    try {
      return !!document.querySelector('.bottom-odds-history, .history .bottom-odds-history');
    } catch (e) {
      return false;
    }
  }

  // Duel Crash — duel.com/crash (Zero Edge mode)
  function isDuel() {
    const all = pageBlob();
    // Do NOT match duelbits.io here — different UI / direction
    if (all.includes('duelbits')) return false;
    if (all.includes('duel.com') || /duel\.com\/crash/i.test(all)) return true;
    try {
      return !!document.querySelector('.previous-rounds-fade');
    } catch (e) {
      return false;
    }
  }

  // Duelbits Originals Crash — duelbits.io/en/originals/crash (newest on LEFT)
  function isDuelbits() {
    const all = pageBlob();
    if (all.includes('duelbits') || /duelbits\.(io|com)/i.test(all)) return true;
    try {
      // History pills: h-[29px] min-w-[61px] buttons in the masked top strip
      const pills = document.querySelectorAll('button.min-w-\\[61px\\], button.h-\\[29px\\]');
      if (pills.length >= 3) return true;
      return [...document.querySelectorAll('button')].filter(b => {
        const cls = String(b.className || '');
        return cls.includes('min-w-[61px]') && cls.includes('h-[29px]');
      }).length >= 3;
    } catch (e) {
      return false;
    }
  }

  // Shuffle Crash — shuffle.com/games/originals/crash
  function isShuffle() {
    const all = pageBlob();
    if (all.includes('shuffle.com') || /shuffle\.com\/games\/originals\/crash/i.test(all)) return true;
    try {
      return !!document.querySelector(
        '[class*="RecentResultList"], [class*="CrashGameResults"], [class*="RecentResultBadge"]'
      );
    } catch (e) {
      return false;
    }
  }

  // BC.Game CrashX — bc.game/game/crashx (flex-row-reverse history strip, newest on right)
  function isCrashX() {
    const all = pageBlob();
    if (/crashx/i.test(all) || /\/game\/crashx/i.test(all)) return true;
    try {
      return !!document.querySelector('.crashx-root, .crashx-chart, .crashx-history-entry');
    } catch (e) {
      return false;
    }
  }

  // 500.casino Crash — /crash top-bar rounds (newest on left)
  function isFiveHundredCasino() {
    const all = pageBlob();
    if (all.includes('500.casino') || /500\.casino\/crash/i.test(all)) return true;
    try {
      return !!document.querySelector('.crash-top-bar-rounds, .crash-top-bar-round, .crash-game-top-bar');
    } catch (e) {
      return false;
    }
  }

  // Kiron Rodeo — WSB /casino/Kiron/515 embeds crash-games.playbetman.com
  function isKironRodeo() {
    const all = pageBlob();
    if (all.includes('playbetman') || all.includes('kiron') ||
        /\/casino\/kiron/i.test(all) || all.includes('rodeo')) {
      // Avoid false positives on unrelated "rodeo" pages without game chrome
      try {
        if (document.querySelector('.history.scroll, .history-panel, #rodeo-canvas, span.bounce-in-bck')) {
          return true;
        }
      } catch (e) {}
      return all.includes('playbetman') || /\/casino\/kiron/i.test(all);
    }
    try {
      return !!document.querySelector('.history-panel .history.scroll, #rodeo-canvas, span.bounce-in-bck.Range-1');
    } catch (e) {
      return false;
    }
  }

  // Parent lobby page that only embeds the game iframe — do not scrape here
  function isHollywoodCrashLobbyShell() {
    try {
      if (window.self !== window.top) return false;
      const h = (window.location.hostname || '').toLowerCase();
      const href = (window.location.href || '').toLowerCase();
      return h.includes('hollywoodbets') && href.includes('crash-games');
    } catch (e) {
      return false;
    }
  }

  // WSB Kiron lobby — game runs in playbetman iframe
  function isWsbKironLobbyShell() {
    try {
      if (window.self !== window.top) return false;
      const h = (window.location.hostname || '').toLowerCase();
      const href = (window.location.href || '').toLowerCase();
      return h.includes('worldsportsbetting') && /\/casino\/kiron/i.test(href);
    } catch (e) {
      return false;
    }
  }

  // WSB Games Global Sky Cash lobby — game runs in gameassists / gcontent iframe
  function isWsbSkyCashLobbyShell() {
    try {
      if (window.self !== window.top) return false;
      const h = (window.location.hostname || '').toLowerCase();
      const href = (window.location.href || '').toLowerCase();
      return h.includes('worldsportsbetting') &&
        (/\/casino\/gamesglobal\/skycash/i.test(href) || /skycash/i.test(href));
    } catch (e) {
      return false;
    }
  }

  // WSB Aviator lobby — URL is /casino/playson/1100; game runs in Spribe iframe
  function isWsbAviatorLobbyShell() {
    try {
      if (window.self !== window.top) return false;
      const h = (window.location.hostname || '').toLowerCase();
      const href = (window.location.href || '').toLowerCase();
      return h.includes('worldsportsbetting') &&
        (/\/casino\/playson/i.test(href) || /\/casino\/.*aviator/i.test(href));
    } catch (e) {
      return false;
    }
  }

  // Spribe Aviator — .result-history / .payouts-block .payout chips (newest on left)
  function isAviatorSpribe() {
    const all = pageBlob() + ' ' + ((document.title || '').toLowerCase());
    if (all.includes('spribegaming') || all.includes('spribe.io') || all.includes('spribe.co')) return true;
    if (/aviator/i.test(all) && (all.includes('spribe') || all.includes('playson') || all.includes('worldsportsbetting'))) return true;
    try {
      return !!document.querySelector('.result-history .payout, .payouts-block .payout, .payouts-wrapper .payout');
    } catch (e) {
      return false;
    }
  }

  function isSkyCash() {
    const all = pageBlob() + ' ' + ((document.title || '').toLowerCase());
    if (/skycash|sky.?cash|sky cash/.test(all)) return true;
    if (/\/bse\/skycash|gamename=skycash|gamepath=.*skycash|externalgameid=skycash/.test(all)) return true;
    try {
      return !!(window.__sktSkyCashHooked);
    } catch (e) {
      return false;
    }
  }

  // Platipus Air Boss — canvas history; live feed via MAIN-world hook
  // BC embeds via rotating mirror hosts (…/airboss/420/…), not only platipusgaming.*
  function isAirBoss() {
    const all = pageBlob() + ' ' + ((document.title || '').toLowerCase());
    if (/\/airboss\//.test(all)) return true;
    if (/[?&](?:game|servergame)=airboss\b/.test(all)) return true;
    if (/airboss|air-boss|air_boss/.test(all)) return true;
    if (/platipusgaming\.(cloud|com)/.test(all)) return true;
    try {
      return !!(window.__sktAirBossHooked);
    } catch (e) {
      return false;
    }
  }

  // BC.Game Air Boss lobby — game runs in platipusgaming iframe
  function isBcAirBossLobbyShell() {
    try {
      if (window.self !== window.top) return false;
      const h = (window.location.hostname || '').toLowerCase();
      const href = (window.location.href || '').toLowerCase();
      const onBc = /(?:^|\.)bc\.game$|(?:^|\.)bcgame\.(im|top)$|(?:^|\.)bc\.(fun|app)$/.test(h) ||
        h.includes('bc.game') || h.includes('bcgame');
      return onBc && /air-boss|airboss|air_boss|platipus/.test(href);
    } catch (e) {
      return false;
    }
  }

  // Gamdom/Roobet/Aviatrix history chips are often bare decimals ("1.40") with no "x".
  // Skyward also omits "x" in some embeds.
  function allowsBareMultipliers() {
    // Only the real SmartSoft BOARD (has #last100Spins) — never the launcher shell
    return isSkyward() || isGamdom() || isRoobet() || isAviatrix() || isSmartSoftBoard();
  }

  // History pill buttons:
  // - Tequity/Housebets: class win|lose
  // - Roobet: class won|lost (bare or "1.12x"), ~40×52
  // - Skydot: tiny buttons with "1.78x" text (~17×34)
  // Still reject large control buttons (Gamdom Cashout At 44×44, Roobet "2X").
  function isHistoryPillButton(el) {
    if (!el || el.tagName !== 'BUTTON') return false;
    const cls = (el.className || '').toString();
    if (/\b(win|won|lose|lost)\b/i.test(cls)) return true;
    if (el.closest && el.closest('.past-results, [class*="past-results"]')) return true;
    const rect = el.getBoundingClientRect();
    const text = (el.textContent || '').trim();
    // Exact multiplier pill (Skydot / CrashX / Dicey history) — allow unicode ×
    // Width up to 140 so mega values like 30.87x are not dropped
    if (/^\d+(?:\.\d+)?\s*[x×]$/i.test(text) && rect.height > 0 && rect.height <= 48 && rect.width >= 14 && rect.width <= 140) {
      return true;
    }
    // CrashX pills: round id + multiplier ("41857\n1.27×")
    if (isCrashX() && /^\d{3,}\s+\d+(?:\.\d+)?\s*[x×]$/i.test(text.replace(/\n/g, ' ')) &&
        rect.height > 0 && rect.height <= 48 && rect.width >= 16 && rect.width <= 120) {
      return true;
    }
    // Duelbits history pills
    if (typeof isDuelbitsHistoryPill === 'function' && isDuelbitsHistoryPill(el)) return true;
    // Size fallback only for decimal chips (rejects "2X" / "Max")
    const looksLikeChip = /\d+\.\d+/.test(text);
    return looksLikeChip && rect.height > 0 && rect.height <= 48 && rect.width >= 16 && rect.width <= 120;
  }

  function isNavigator() {
    const h = (window.location.hostname || '').toLowerCase();
    const href = (window.location.href || '').toLowerCase();
    const ref = (document.referrer || '').toLowerCase();
    const all = h + ' ' + href + ' ' + ref;
    return all.includes('navigator') || all.includes('solidicon') ||
           all.includes('vegaszone') || /gamecode=101\b/.test(all) || /[?&]game=101\b/.test(all);
  }

  // ── Direction Helper ──────────────────────────────
  function isNewestOnRight() {
    if (detectedDirection) return detectedDirection === 'right';
    const h = (window.location.hostname || '').toLowerCase();
    const href = (window.location.href || '').toLowerCase();
    const ref = (document.referrer || '').toLowerCase();
    const all = h + ' ' + href + ' ' + ref;

    // Check games where newest rounds appear on the LEFT first
    if (all.includes('navigator') || all.includes('solidicon') ||
        all.includes('moneyplane') || all.includes('bail2win') || all.includes('money-plane') ||
        all.includes('gamdom') || all.includes('roobet') || all.includes('hollywoodbets') ||
        all.includes('skydot') || all.includes('beongaming') ||
        all.includes('worldsportsbetting') || all.includes('betgames') || all.includes('skyward') ||
        all.includes('spribe') || all.includes('aviator') || all.includes('aviatrix') ||
        all.includes('aviatrixgb') || all.includes('splitthepot') ||
        all.includes('hacksaw') || all.includes('smartsoft') ||
        all.includes('ssgportal') || all.includes('ssgcontent') ||
        all.includes('cricketx') || all.includes('jetx') || all.includes('xgames') ||
        all.includes('footballx') || all.includes('helicopterx') ||
        all.includes('gamevy') || all.includes('bornlucky') || all.includes('crash-2') ||
        all.includes('shuffle') ||
        all.includes('playbetman') || all.includes('kiron') || all.includes('rodeo') ||
        all.includes('skycash') || all.includes('sky-cash') || all.includes('gameassists') ||
        all.includes('gcontent') || all.includes('fh8labs') || all.includes('nitrofox') ||
        all.includes('flyx') || all.includes('buckstakes') ||
        all.includes('500.casino') || all.includes('duelbits') ||
        all.includes('playson') || all.includes('spribegaming') ||
        all.includes('platipus') || all.includes('airboss') || all.includes('air-boss')) {
      // Shuffle / Kiron / Sky Cash / 500.casino / Duelbits / Aviator / Air Boss / SmartSoft — newest on the LEFT/TOP
      return false;
    }

    if (all.includes('castle') || all.includes('gamba') || all.includes('qzino') ||
        all.includes('rollbit') || all.includes('bc.game') || all.includes('bcgame') ||
        all.includes('lottostar') || all.includes('playtech') ||
        all.includes('stake') || all.includes('duel.com') || all.includes('cloudbet') ||
        all.includes('betfury') || all.includes('degen') || all.includes('crash_cloud') ||
        all.includes('tequity') || all.includes('unoriginals') ||
        all.includes('thrill') || all.includes('thrill-games') || all.includes('thrill-crash')) {
      return true;
    }

    // Hubie / House Games Crash — newest on LEFT (#hist pills, index 0 = newest)
    // Blink / Betpanda Crash — history prepended, newest on LEFT
    if (all.includes('housebets') || all.includes('housegames') || all.includes('hubie') ||
        all.includes('betpanda') || all.includes('blink')) {
      return false;
    }

    // Default for crash games with 'x' chips is newest on right
    return true;
  }

  // ── Boot ──────────────────────────────────────────
  function init() {
    loadStoredResults();
    createHighlightBox();
    setupFrameMessaging();
    setupBgamingBridge();
    setupSkycashBridge();
    setupAirbossBridge();
    setupNavigatorBridge();
    injectAirbossMainHook();
    injectNavigatorMainHook();

    if (!isRelevantPage()) return;
    // No floating "Select History" button — use Pick History in the side panel
    removeFloatingSelectorBtn();

    // Lobby pages only host the iframe — capture runs inside game frame
    if (isHousebetsLobbyShell()) {
      console.log('[SKT] Housebets lobby shell — waiting for game board');
      return;
    }
    if (isHollywoodCrashLobbyShell()) {
      console.log('[SKT] Hollywoodbets lobby shell — waiting for game iframe capture');
      return;
    }
    if (isSmartSoftShell()) {
      console.log('[SKT] SmartSoft launcher shell — waiting for CricketX/JetX board iframe');
      return;
    }
    if (isWsbKironLobbyShell()) {
      console.log('[SKT] WSB Kiron lobby shell — waiting for playbetman iframe capture');
      return;
    }
    if (isWsbSkyCashLobbyShell()) {
      console.log('[SKT] WSB Sky Cash lobby shell — waiting for Games Global iframe capture');
      return;
    }
    if (isWsbAviatorLobbyShell()) {
      console.log('[SKT] WSB Aviator lobby shell — waiting for Spribe iframe capture');
      return;
    }
    if (isBcAirBossLobbyShell()) {
      console.log('[SKT] BC Air Boss lobby shell — listening for Platipus iframe postMessage');
      // Keep bridge alive; MAIN hook in iframe posts HISTORY/ROUND to parent
      return;
    }

    startWatching();
    startBalanceWatch();

    // Auto-detect attempts on load (provider iframes need longer)
    const delays = (isSkydot() || isSplitThePot() || isAviatrix() || isDuel() || isDuelbits() || isShuffle() || isKironRodeo() || isSkyCash() || isCrashX() || isFiveHundredCasino() || isAviatorSpribe() || isAirBoss() || isSmartSoftBoard() || isSmartSoftHost() || isGamevyCrash() || isTequityCrash() || isTequityBoard() || isHubieCrash() || isThrillCrash() || isBlinkCrash() || isChipsCrash() || isDiceyCrash())
      ? [800, 2000, 4000, 7000, 12000, 20000]
      : [1500, 4000, 8000];
    delays.forEach(ms => setTimeout(tryAutoDetect, ms));
  }

  // ── Live wallet balance (Duel header / Wallet chip) ──
  function parseMoneyText(raw) {
    if (!raw) return null;
    const m = String(raw).replace(/,/g, '').match(/\$?\s*(-?\d+(?:\.\d+)?)/);
    if (!m) return null;
    const n = parseFloat(m[1]);
    return Number.isFinite(n) ? n : null;
  }

  function scrapeSiteBalance() {
    try {
      if (window.self !== window.top) return null;
      const host = (location.hostname || '').toLowerCase();
      if (!host.includes('duel.com')) return null;

      const amounts = Array.from(document.querySelectorAll('[data-testid="currency-amount"]'));
      const scored = [];

      for (const el of amounts) {
        if (!el || el.closest('[data-testid="chat-rps-embed"]')) continue;
        if (el.closest('[class*="players"], [class*="Players"]')) continue;
        const rect = el.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) continue;
        // Skip off-screen chat / feed
        if (rect.top < -20 || rect.top > window.innerHeight) continue;

        let nearWallet = false;
        let p = el;
        for (let i = 0; i < 8 && p; i++) {
          const txt = (p.innerText || '').replace(/\s+/g, ' ');
          if (/\bWallet\b/i.test(txt) && txt.length < 80) {
            nearWallet = true;
            break;
          }
          p = p.parentElement;
        }

        const val = parseMoneyText(el.textContent);
        if (val === null) continue;

        let score = 0;
        if (nearWallet) score += 100;
        if (rect.top >= 0 && rect.top < 72) score += 50;
        if (rect.left > window.innerWidth * 0.45) score += 20;
        // Prefer header amounts over mid-page bet profit / player payouts
        if (rect.top > 120) score -= 40;
        scored.push({ val, score, top: rect.top, left: rect.left });
      }

      // Fallback: any top-right $X.XX near a Wallet label
      if (!scored.length) {
        const nodes = Array.from(document.querySelectorAll('button, a, div, span'));
        for (const el of nodes) {
          const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
          if (!/Wallet/i.test(t) || t.length > 60) continue;
          const rect = el.getBoundingClientRect();
          if (rect.top < 0 || rect.top > 80 || rect.width <= 0) continue;
          const val = parseMoneyText(t);
          if (val === null) continue;
          scored.push({ val, score: 80, top: rect.top, left: rect.left });
        }
      }

      if (!scored.length) return null;
      scored.sort((a, b) => b.score - a.score || a.top - b.top);
      return scored[0].val;
    } catch (e) {
      return null;
    }
  }

  function postBalance(val) {
    if (val === null || val === undefined) return;
    if (lastPostedBalance !== null && Math.abs(lastPostedBalance - val) < 0.0005) return;
    lastPostedBalance = val;
    chrome.storage.local.set({
      sktLiveBalance: val,
      sktLiveBalanceAt: Date.now(),
      sktLiveBalanceHost: (location.hostname || '').toLowerCase()
    });
    chrome.runtime.sendMessage({ type: 'BALANCE_UPDATED', balance: val }).catch(() => {});
  }

  function startBalanceWatch() {
    try {
      if (window.self !== window.top) return;
      if (!(location.hostname || '').toLowerCase().includes('duel.com')) return;
    } catch (e) {
      return;
    }
    const poll = () => postBalance(scrapeSiteBalance());
    poll();
    setInterval(poll, 2000);
  }

  // ── Storage ───────────────────────────────────────
  function loadStoredResults() {
    chrome.storage.local.get(['skywardResults', 'sktSeeded', 'sktSnapshot'], (data) => {
      capturedResults = data.skywardResults || [];
      seeded          = data.sktSeeded      || false;
      lastSnapshot    = data.sktSnapshot    || [];
    });
  }

  function saveResults(source) {
    const payload = {
      skywardResults: capturedResults,
      sktSeeded:      seeded,
      sktSnapshot:    lastSnapshot
    };
    if (source) payload.sktSource = source;
    chrome.storage.local.set(payload);
    chrome.runtime.sendMessage({ type: 'RESULTS_UPDATED', data: capturedResults }).catch(() => {});
  }

  // ── Watching ──────────────────────────────────────
  function startWatching() {
    if (bodyObserver) return;
    bodyObserver = new MutationObserver(() => debounceTick());
    bodyObserver.observe(document.body || document.documentElement, {
      childList: true, subtree: true, characterData: true
    });
    setInterval(tick, TICK_MS);
    // Keep CricketX warm even when the Brave tab is in the background
    try {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') tick();
      });
    } catch (e) {}
    try {
      window.addEventListener('focus', () => tick());
    } catch (e) {}
  }

  let debounceTimer = null;
  function debounceTick() {
    clearTimeout(debounceTimer);
    // Faster on SmartSoft so new .row prepends aren't missed / half-applied
    const ms = (isSmartSoftBoard() || isGamevyCrashBoard()) ? 120 : 350;
    debounceTimer = setTimeout(tick, ms);
  }

  // ── Kiron Rodeo: .history.scroll spans (DOM order = newest left; rects often 0) ──
  function readKironChips(el) {
    if (!el) return [];
    const root = el.classList?.contains('history')
      ? el
      : (el.querySelector('.history.scroll, .history') || el);
    const spans = [...root.querySelectorAll('span.bounce-in-bck, span[class*="Range-"]')];
    const vals = [];
    for (const s of spans) {
      const m = (s.textContent || '').trim().match(/^(\d+(?:\.\d+)?)\s*[xX×]$/);
      if (!m) continue;
      const v = parseFloat(m[1]);
      if (!isNaN(v) && v >= 1 && v <= 100000) vals.push(v);
    }

    // Collapse consecutive duplicates in the strip (live chip + settled chip)
    const deduped = [];
    for (const v of vals) {
      if (!deduped.length || Math.abs(deduped[deduped.length - 1] - v) >= 0.005) {
        deduped.push(v);
      }
    }
    if (deduped.length < 2) return deduped;

    // While in flight, live .multiplier mirrors into the leftmost history chip
    const liveEl =
      document.querySelector('.viewer.crash .multiplier') ||
      document.querySelector('.multiplier');
    const viewer = document.querySelector('.viewer.crash, .viewer');
    const inFlight = !!(viewer && /crash/i.test(viewer.className || '') && !/loading/i.test(viewer.className || ''));
    if (liveEl && inFlight) {
      const live = parseFloat((liveEl.textContent || '').trim().replace(/[xX×]/g, ''));
      if (!isNaN(live) && Math.abs(deduped[0] - live) < 0.08) {
        return deduped.slice(1);
      }
    }
    return deduped;
  }

  /** Skip live-mirror double-captures (same crash recorded twice within a few seconds). */
  function pushCapturedRound(val, now) {
    const last = capturedResults[capturedResults.length - 1];
    if (last && Math.abs(last.value - val) < 0.005 && (now - (last.timestamp || 0)) < 6000) {
      console.log('[SKT] Skip duplicate', val + 'x (within 6s of last)');
      return false;
    }
    capturedResults.push({ value: val, timestamp: now, category: categorize(val) });
    console.log('[SKT] Captured:', val + 'x | total:', capturedResults.length);
    return true;
  }

  function findKironHistoryEl() {
    const selectors = ['.history.scroll', '.history-panel .history', '.history-panel'];
    for (const sel of selectors) {
      try {
        const el = document.querySelector(sel);
        if (!el) continue;
        if (readKironChips(el).length >= 3) return el.classList?.contains('history')
          ? el
          : (el.querySelector('.history.scroll, .history') || el);
      } catch (e) {}
    }
    return null;
  }

  // ── BC.Game CrashX: multiplier spans inside flex-row-reverse strip (newest on right) ──
  function readCrashXChips(el) {
    if (!el) return [];
    const root = el.classList?.contains('crashx-root')
      ? el
      : (el.closest?.('.crashx-root') || el);

    // Only take explicit multiplier labels ("1.27×"), never bare round ids
    const spans = [...root.querySelectorAll('span')].filter(s => {
      const t = (s.textContent || '').trim();
      if (!/^\d+(?:\.\d+)?\s*[x×]$/i.test(t)) return false;
      // Stay inside the top history bar — skip stats / bet controls
      if (s.closest('.crashx-fade, .crashx-chart, form, [class*="button-input"]')) return false;
      const r = s.getBoundingClientRect();
      return r.width >= 8 && r.height >= 8 && r.height <= 40 && r.width <= 80;
    });

    const chips = [];
    const seen = new Set();
    for (const s of spans) {
      const t = (s.textContent || '').trim().replace(/[x×]/gi, '').trim();
      const v = parseFloat(t);
      if (isNaN(v) || v < 1 || v > 100000) continue;
      const r = s.getBoundingClientRect();
      const key = `${Math.round(r.left)}_${v.toFixed(2)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      chips.push({ v, x: r.left, y: r.top });
    }
    if (chips.length < 2) return [];

    // Prefer the densest horizontal row (history bar)
    const yGroups = [];
    chips.forEach(c => {
      let g = yGroups.find(grp => Math.abs(grp.y - c.y) <= 20);
      if (!g) { g = { y: c.y, items: [] }; yGroups.push(g); }
      g.items.push(c);
    });
    yGroups.sort((a, b) => b.items.length - a.items.length);
    const row = yGroups[0].items;
    row.sort((a, b) => a.x - b.x); // left → right = oldest → newest (flex-row-reverse visual)
    return row.map(c => c.v);
  }

  function findCrashXHistoryEl() {
    const root = document.querySelector('.crashx-root');
    if (!root) return null;

    // Prefer the flex-row-reverse strip that holds the round pills
    const candidates = [...root.querySelectorAll('div')].filter(d => {
      const cls = String(d.className || '');
      if (!/flex-row-reverse/i.test(cls) && !/overflow-hidden/i.test(cls)) return false;
      return readCrashXChips(d).length >= 3;
    });
    if (candidates.length) {
      candidates.sort((a, b) => readCrashXChips(b).length - readCrashXChips(a).length);
      return candidates[0];
    }

    // Fallback: outer history bar with gap/rounded layer
    const bars = [...root.querySelectorAll('div')].filter(d => {
      const cls = String(d.className || '');
      return /bg-layer4|rounded-lg|h-10/i.test(cls) && readCrashXChips(d).length >= 3;
    });
    if (bars.length) {
      bars.sort((a, b) => a.getBoundingClientRect().height - b.getBoundingClientRect().height);
      return bars[0];
    }

    return readCrashXChips(root).length >= 3 ? root : null;
  }

  // ── 500.casino Crash: ul.crash-top-bar-rounds > li.crash-top-bar-round (newest left) ──
  function readFiveHundredChips(el) {
    if (!el) return [];
    const root = el.classList?.contains('crash-top-bar-rounds')
      ? el
      : (el.querySelector?.('.crash-top-bar-rounds') ||
         el.closest?.('.crash-top-bar-rounds') ||
         el);
    const items = [...root.querySelectorAll('.crash-top-bar-round, li.crash-top-bar-round')];
    const vals = [];
    for (const item of items) {
      // Skip axis / controls if somehow nested
      if (item.closest('.crash-game-labels, .crash-bet-amount, .crash-bet-button, form')) continue;
      const t = (item.textContent || '').trim();
      const m = t.match(/^(\d+(?:\.\d+)?)\s*[x×]$/i);
      if (!m) continue;
      const v = parseFloat(m[1]);
      if (isNaN(v) || v < 1 || v > 100000) continue;
      vals.push(v);
    }
    // Collapse consecutive duplicates
    const deduped = [];
    for (const v of vals) {
      if (!deduped.length || Math.abs(deduped[deduped.length - 1] - v) >= 0.005) deduped.push(v);
    }
    return deduped;
  }

  function findFiveHundredHistoryEl() {
    const selectors = [
      '.crash-top-bar-rounds',
      '.crash-top-bar-chips',
      '.crash-top-bar-results',
      '.crash-top-bar.crash-game-top-bar',
      '.crash-game-top-bar'
    ];
    for (const sel of selectors) {
      try {
        const el = document.querySelector(sel);
        if (!el) continue;
        if (readFiveHundredChips(el).length >= 3) {
          return el.classList?.contains('crash-top-bar-rounds')
            ? el
            : (el.querySelector('.crash-top-bar-rounds') || el);
        }
      } catch (e) {}
    }
    return null;
  }

  // ── Spribe Aviator: .payouts-block > .payout (newest on LEFT) ──
  function readAviatorChips(el) {
    if (!el) return [];
    const root = el.classList?.contains('payouts-block') || el.classList?.contains('payouts-wrapper')
      ? el
      : (el.querySelector?.('.payouts-block, .payouts-wrapper') ||
         el.closest?.('.payouts-block, .payouts-wrapper, .result-history') ||
         el);
    // Only official history pills — never All Bets cashout column
    const items = [...root.querySelectorAll('.payout')];
    const vals = [];
    for (const item of items) {
      if (item.closest('.bets-widget, .all-bets, .bet-controls, .navigation-wrapper')) continue;
      const t = (item.textContent || '').trim();
      const m = t.match(/^(\d+(?:\.\d+)?)\s*[x×]$/i);
      if (!m) continue;
      const v = parseFloat(m[1]);
      if (isNaN(v) || v < 1 || v > 100000) continue;
      vals.push(v);
    }
    const deduped = [];
    for (const v of vals) {
      if (!deduped.length || Math.abs(deduped[deduped.length - 1] - v) >= 0.005) deduped.push(v);
    }
    return deduped;
  }

  function findAviatorHistoryEl() {
    const selectors = [
      '.payouts-block',
      '.payouts-wrapper',
      '.result-history .payouts-wrapper',
      '.result-history'
    ];
    for (const sel of selectors) {
      try {
        const el = document.querySelector(sel);
        if (!el) continue;
        if (readAviatorChips(el).length >= 3) {
          return el.querySelector?.('.payouts-block, .payouts-wrapper') || el;
        }
      } catch (e) {}
    }
    return null;
  }

  // ── Duelbits Crash: h-[29px] min-w-[61px] history buttons (newest on LEFT) ──
  function isDuelbitsHistoryPill(btn) {
    if (!btn || btn.tagName !== 'BUTTON') return false;
    const cls = String(btn.className || '');
    const t = (btn.textContent || '').trim();
    if (!/^\d+(?:\.\d+)?\s*[x×]$/i.test(t)) return false;
    // Stable Tailwind markers from the live history strip
    if (cls.includes('min-w-[61px]') && cls.includes('h-[29px]')) return true;
    const r = btn.getBoundingClientRect();
    // Size fallback only inside the masked history strip parent
    const inStrip = !!(btn.parentElement && /mask-\[linear-gradient|isolate flex h-7/i.test(String(btn.parentElement.className || '')));
    return inStrip && r.height >= 24 && r.height <= 36 && r.width >= 50 && r.width <= 100;
  }

  function readDuelbitsChips(el) {
    if (!el) return [];
    const root = el;
    const btns = [...root.querySelectorAll('button')].filter(isDuelbitsHistoryPill);
    // Skip live overlay / bet controls / positions list if nested under a wider root
    const vals = [];
    for (const btn of btns) {
      if (btn.closest('form, [class*="input"], aside')) continue;
      // Live center multiplier sits in absolute overlay, not the top strip
      const parentCls = String((btn.parentElement && btn.parentElement.className) || '');
      if (/absolute inset-0|pointer-events-none absolute/i.test(parentCls)) continue;
      const t = (btn.textContent || '').trim();
      const m = t.match(/^(\d+(?:\.\d+)?)\s*[x×]$/i);
      if (!m) continue;
      const v = parseFloat(m[1]);
      if (isNaN(v) || v < 1 || v > 100000) continue;
      vals.push(v);
    }
    const deduped = [];
    for (const v of vals) {
      if (!deduped.length || Math.abs(deduped[deduped.length - 1] - v) >= 0.005) deduped.push(v);
    }
    // DOM order in the strip is newest → oldest (prepends on the left)
    return deduped;
  }

  function findDuelbitsHistoryEl() {
    // Prefer the masked flex strip that owns the history pills
    const pills = [...document.querySelectorAll('button')].filter(isDuelbitsHistoryPill);
    if (pills.length < 3) return null;
    const strip = pills[0].parentElement;
    if (strip && readDuelbitsChips(strip).length >= 3) return strip;
    // Walk up until we still get a clean pill-only chip set
    let p = strip;
    for (let i = 0; i < 4 && p; i++) {
      const n = readDuelbitsChips(p).length;
      if (n >= 3 && n <= 40) return p;
      p = p.parentElement;
    }
    return strip || null;
  }

  // ── Clean Chip Scraper (Rejects Currency and Stray Numbers like 10.01 USD) ──
  function readChips(el) {
    if (!el || !document.body.contains(el)) return [];

    // Kiron Rodeo history chips often report 0×0 rects — use DOM-order reader
    if (isKironRodeo() || (el.querySelector && el.querySelector('span.bounce-in-bck'))) {
      const kiron = readKironChips(el);
      if (kiron.length >= 2) return kiron;
    }

    // CrashX: round ids sit next to multipliers — dedicated reader avoids scraping 41857 as a chip
    if (isCrashX() || (el.querySelector && el.querySelector('.crashx-root, .crashx-history-entry'))) {
      const cx = readCrashXChips(el);
      if (cx.length >= 2) return cx;
    }

    // 500.casino: wrapped flex row — use DOM order (newest first), not x/y alone
    if (isFiveHundredCasino() || (el.querySelector && el.querySelector('.crash-top-bar-round, .crash-top-bar-rounds'))) {
      const five = readFiveHundredChips(el);
      if (five.length >= 2) return five;
    }

    // Duelbits: top history pills — DOM order newest-first; skip live overlay / axis / bet 2x
    if (isDuelbits() || (el.querySelector && [...(el.querySelectorAll?.('button') || [])].some(b => String(b.className || '').includes('min-w-[61px]')))) {
      const db = readDuelbitsChips(el);
      if (db.length >= 2) return db;
    }

    // Spribe Aviator: only .payout pills inside result-history (skip All Bets board)
    if (isAviatorSpribe() || (el.querySelector && el.querySelector('.payouts-block .payout, .payouts-wrapper .payout'))) {
      const avi = readAviatorChips(el);
      if (avi.length >= 2) return avi;
    }

    // SmartSoft CricketX / JetX: vertical #last100Spins bare decimals (newest on top)
    if (isSmartSoftX() || (el.id === 'last100Spins') || (el.querySelector && el.querySelector('.row.win, .row.lose'))) {
      const ssg = readSmartSoftChips(el);
      if (ssg.length >= 2) return ssg;
    }

    // Gamevy Crash 2: .multipliers-wrapper span.multiplier (skip IN PLAY)
    if (isGamevyCrashBoard() ||
        (el.classList && el.classList.contains('multipliers-wrapper')) ||
        (el.querySelector && el.querySelector('.multipliers-wrapper .multiplier, .multipliers-history .multiplier'))) {
      const gv = readGamevyChips(el);
      if (gv.length >= 2) return gv;
    }

    const chips = [];
    const seen = new Set();

    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const parent = node.parentElement;
      if (!parent) continue;
      const tag = parent.tagName;
      // Skip inputs / scripts. Allow tiny history pill buttons (Tequity win/lose);
      // still reject big control buttons (Gamdom Cashout At 1.2x/2.5x/5.0x).
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'SCRIPT' || tag === 'STYLE') continue;
      if (tag === 'BUTTON') {
        if (!isHistoryPillButton(parent)) continue;
      } else if (parent.closest && parent.closest('button')) {
        const btn = parent.closest('button');
        if (!isHistoryPillButton(btn)) continue;
      }

      const raw = (node.textContent || '').trim();
      if (!raw) continue;

      // Filter out currency symbols or letters other than multiplier 'x'
      // This strictly rejects "10.01 USD", "11.80 mBTC", "$5000", "Total 16s"
      const rawNoX = raw.replace(/[xX×]/g, '');
      if (/[A-Za-z$€£R]/.test(rawNoX)) continue;

      // Also grab parent element's full text content (catches split nodes like <span>1.46</span><span>x</span>)
      const parentText = (parent.textContent || '').trim();
      const grandText  = (parent.parentElement?.textContent || '').trim();

      // Match multiplier pattern (e.g. 1.66x, 44.85x, 1x, 2,000.65x, 10,000x)
      const hits = [...raw.matchAll(/(?:[xX×]\s*)?((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)\s*([xX×])?/g)];
      for (const m of hits) {
        const numStr = m[1].replace(/,/g, '');
        const v = parseFloat(numStr);

        // hasX: check the raw match itself OR the parent/grandparent element text
        // This handles split-DOM patterns like <span>1.46</span><span>x</span>
        const hasX = !!m[2] ||
                     m[0].includes('x') || m[0].includes('X') || m[0].includes('×') ||
                     /[xX×]/.test(parentText.replace(/[\d,]+(?:\.\d+)?/g, '')) ||
                     (grandText.length <= 30 && /[xX×]/.test(grandText));

        // Multiplier value range check
        if (isNaN(v) || v < 1.0 || v > 100000) continue;

        // Most sites require an "x" suffix. Gamdom history chips are bare ("1.40").
        if (!hasX && !allowsBareMultipliers()) continue;

        // On Gamdom/Roobet, prefer real history pills over stray bare decimals.
        if ((isGamdom() || isRoobet()) && !hasX) {
          const cls = (parent.className || '').toString() + ' ' +
                      ((parent.parentElement && parent.parentElement.className) || '').toString();
          const looksLikeHistory =
            /LastGameItem|LatestGame|BadgesWrapper|LatestGames|\b(won|lost|win|lose)\b/i.test(cls) ||
            (resultsEl && resultsEl.contains(parent));
          if (!looksLikeHistory) continue;
        }

        const rect = parent.getBoundingClientRect();
        // Chip dimension constraints: chips are small pill elements
        // Skydot history text spans are ~11px tall
        if (rect.width < 8 || rect.height < 8) continue;
        if (rect.height > 115 || rect.width > 250) continue;

        const key = `${rect.left.toFixed(0)}_${rect.top.toFixed(0)}_${v.toFixed(2)}`;
        if (seen.has(key)) continue;
        seen.add(key);
        chips.push({ v, x: rect.left, y: rect.top });
      }
    }

    if (!chips.length) return [];

    // Group by Y-coordinate: history chips all share the same horizontal row
    const yGroups = [];
    chips.forEach(c => {
      let grp = yGroups.find(g => Math.abs(g.y - c.y) <= 24);
      if (!grp) { grp = { y: c.y, items: [] }; yGroups.push(grp); }
      grp.items.push(c);
    });

    yGroups.sort((a, b) => b.items.length - a.items.length);
    const mainGroup = yGroups[0].items;

    // Deduplicate stacked multipliers in the same column (e.g. Shuffle/Stake/BC.Game displays official crash multiplier on top and personal cashout below)
    const xCols = [];
    mainGroup.forEach(c => {
      let col = xCols.find(col => Math.abs(col.x - c.x) <= 18);
      if (!col) { col = { x: c.x, items: [] }; xCols.push(col); }
      col.items.push(c);
    });

    // For each column, keep the topmost number (smallest Y = official crash multiplier)
    const cleanChips = xCols.map(col => {
      col.items.sort((a, b) => a.y - b.y);
      return col.items[0];
    });

    // Sort left to right
    cleanChips.sort((a, b) => a.x - b.x);

    let finalChips = cleanChips.map(c => c.v);

    // On Navigator (Hollywoodbets Solidicon), an unstarted round displays '1.00x' or '1x'
    // at the far left as a waiting/pending placeholder. Ignore that unstarted first chip!
    if (isNavigator() && finalChips.length >= 2) {
      if (Math.abs(finalChips[0] - 1.00) < 0.005) {
        finalChips = finalChips.slice(1);
      }
    }

    // Skydot mirrors the LIVE climbing multiplier into the leftmost history chip
    // while the round is in flight. Drop that chip until the round explodes —
    // otherwise we "capture" 1.01 → 1.02 → 1.58 as fake completed rounds.
    if ((isSkydot() || /skydot/i.test(location.href)) && finalChips.length >= 2) {
      const liveEl = document.querySelector('[class*="_container_172eh"]');
      if (liveEl) {
        const liveCls = (liveEl.className || '').toString();
        const exploded = /_exploded_/i.test(liveCls);
        if (!exploded) {
          const live = parseFloat((liveEl.textContent || '').trim().replace(/x$/i, ''));
          if (!isNaN(live) && Math.abs(finalChips[0] - live) < 0.06) {
            finalChips = finalChips.slice(1);
          }
        }
      }
    }

    return finalChips;
  }

  function getSelector(el) {
    if (!el) return null;
    if (el.id) return '#' + el.id;
    if (el.className && typeof el.className === 'string') {
      const parts = el.className.trim().split(/\s+/).filter(c => c && !c.startsWith('skt-'));
      if (parts.length > 0) return el.tagName.toLowerCase() + '.' + parts.slice(0, 2).join('.');
    }
    return el.tagName.toLowerCase();
  }

  function isValidHistoryRect(rect) {
    if (rect.width < 30 || rect.height < 6) return false;
    // Only reject if BOTH width and height are near-full-page (it's probably the page wrapper)
    if (rect.width > window.innerWidth * 0.98 && rect.height > window.innerHeight * 0.5) return false;
    return rect.height >= 6 && rect.height <= 115;
  }

  // ── Gamdom: prefer Latest Games badge strip ───────
  function findGamdomHistoryEl() {
    const selectors = [
      '[class*="LatestGamesstyled__BadgesWrapper"]',
      '[class*="BadgesWrapper"]',
      '[class*="LatestGamesstyled__Container"]',
      '[class*="LatestGames"]'
    ];
    for (const sel of selectors) {
      try {
        const nodes = document.querySelectorAll(sel);
        for (const el of nodes) {
          const rect = el.getBoundingClientRect();
          if (!isValidHistoryRect(rect) && !(rect.height >= 6 && rect.height <= 120 && rect.width >= 80)) continue;
          const chips = readChips(el);
          if (chips.length >= 3) return el;
        }
      } catch (e) {}
    }

    // Fallback: parent of the densest LastGameItem cluster
    const items = document.querySelectorAll('[class*="LastGameItem"], [class*="LatestGameLink"]');
    if (items.length >= 3) {
      const parent = items[0].parentElement;
      if (parent && readChips(parent).length >= 3) return parent;
    }
    return null;
  }

  // ── Hubie Crash (Housebets House Games) — #hist .pill inside shadow DOM ──
  // history[0] = newest; flex row → newest on LEFT; text like "1.56×"
  function findHubieHistoryEl() {
    const hist = queryDeep('#hist.hist, .hist#hist, #hist[role="list"]');
    if (hist) return hist;
    const game = queryDeep('hubie-crash-game');
    if (game && game.shadowRoot) {
      const h = game.shadowRoot.querySelector('#hist, .hist');
      if (h) return h;
    }
    return null;
  }

  function readHubieChips(el) {
    const root = el || findHubieHistoryEl();
    if (!root) return [];
    let pills = [];
    try {
      pills = [...root.querySelectorAll('.pill, button.pill, span.pill, [role="listitem"]')];
    } catch (e) {}
    if (!pills.length) {
      // Fallback: any direct children with multiplier text
      pills = [...root.children];
    }
    const chips = [];
    for (const p of pills) {
      if (p.style && p.style.visibility === 'hidden') continue;
      let v = null;
      if (p.dataset && p.dataset.x != null && p.dataset.x !== '') {
        v = parseFloat(p.dataset.x);
      }
      if (v == null || !isFinite(v)) {
        const t = (p.textContent || '').trim().replace(/,/g, '');
        const m = t.match(/(\d+(?:\.\d+)?)\s*[x×]?/i);
        if (!m) continue;
        v = parseFloat(m[1]);
      }
      if (!isFinite(v) || v < 1 || v > 1000000) continue;
      chips.push(Math.round(v * 100) / 100);
      if (chips.length >= 40) break;
    }
    // DOM order is newest-first
    return chips;
  }

  function seedHubieFromChips(chips, toastMsg) {
    detectedDirection = 'left';
    initialSeedDirection = 'left';
    seeded = true;
    lastSnapshot = chips.slice();
    const ordered = chips.slice().reverse(); // oldest → newest for storage
    capturedResults = ordered.map((val, i) => ({
      value: val,
      timestamp: Date.now() - (ordered.length - 1 - i) * 3000,
      category: categorize(val)
    }));
    saveResults('hubie');
    showToast(toastMsg || `🔒 House Games Crash locked ${chips.length} rounds`, 'success');
    console.log('[SKT] Hubie/House Games history seed:', chips);
  }

  function tickHubie() {
    let el = resultsEl && document.body.contains(resultsEl) ? resultsEl : null;
    // Shadow hosts can detach; always re-resolve if read fails
    if (!el || readHubieChips(el).length < 2) {
      el = findHubieHistoryEl();
      if (el) {
        resultsEl = el;
        resultsSelector = '#hist';
      }
    }
    if (!el) return;

    const chips = readHubieChips(el);
    if (chips.length < 2) return;

    if (!seeded || !capturedResults.length || !historyOverlaps(chips, capturedResults)) {
      seedHubieFromChips(chips);
      return;
    }

    const newItems = findNewRounds(chips);
    if (newItems && newItems.length) {
      const now = Date.now();
      const added = [];
      newItems.forEach(val => {
        if (pushCapturedRound(val, now)) added.push(val);
      });
      lastSnapshot = chips.slice();
      if (added.length) {
        saveResults('hubie');
        showToast(`⚡ ${added.map(v => v.toFixed(2) + 'x').join(', ')}`, 'info');
      }
    } else {
      lastSnapshot = chips.slice();
    }
  }

  // ── Thrill Originals Crash — #multipliers-history in gt-thrill-crash shadow ──
  // flex-row-reverse + history.toReversed() → visual newest on RIGHT
  function findThrillHistoryEl() {
    return queryDeep('#multipliers-history, [data-testid="multipliers-history"]');
  }

  function readThrillChips(el) {
    const root = el || findThrillHistoryEl();
    if (!root) return [];
    const items = [];
    const seen = new Set();

    // Prefer leaf nodes whose own text is exactly a multiplier (avoid parent duplicates)
    const nodes = queryDeepAll('button, span, div, a', root);
    for (const p of nodes) {
      // Skip containers that wrap multiple chips
      if (p.children && p.children.length > 0) {
        const own = (p.childNodes && [...p.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('') || '').trim();
        if (!own) continue;
      }
      let t = (p.textContent || '').trim().replace(/,/g, '');
      // If element has nested children, only accept short exact multiplier text
      if (p.children && p.children.length > 0 && t.length > 16) continue;
      const m = t.match(/^(\d+(?:\.\d+)?)\s*[x×]$/i);
      if (!m) continue;
      const v = parseFloat(m[1]);
      if (!isFinite(v) || v < 1 || v > 1000000) continue;
      const r = p.getBoundingClientRect();
      if (r.width < 8 || r.height < 8 || r.height > 56 || r.width > 120) continue;
      if (r.top > 280) continue; // history is the top strip
      const key = `${Math.round(r.left)}_${v.toFixed(2)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      items.push({ v, x: r.left });
    }

    // Fallback: tree-walk text nodes if button/span scan failed
    if (items.length < 2) {
      try {
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode())) {
          const t = (node.textContent || '').trim().replace(/,/g, '');
          const m = t.match(/^(\d+(?:\.\d+)?)\s*[x×]$/i);
          if (!m) continue;
          const v = parseFloat(m[1]);
          if (!isFinite(v) || v < 1 || v > 1000000) continue;
          const p = node.parentElement;
          if (!p) continue;
          const r = p.getBoundingClientRect();
          if (r.width < 8 || r.height < 8 || r.height > 56) continue;
          const key = `${Math.round(r.left)}_${v.toFixed(2)}`;
          if (seen.has(key)) continue;
          seen.add(key);
          items.push({ v, x: r.left });
        }
      } catch (e) {}
    }

    items.sort((a, b) => a.x - b.x); // left → right = oldest → newest
    return items.map(i => i.v);
  }

  function seedThrillFromChips(chips, toastMsg) {
    detectedDirection = 'right';
    initialSeedDirection = 'right';
    seeded = true;
    lastSnapshot = chips.slice();
    // chips already oldest → newest
    capturedResults = chips.map((val, i) => ({
      value: val,
      timestamp: Date.now() - (chips.length - 1 - i) * 3000,
      category: categorize(val)
    }));
    saveResults('thrill');
    showToast(toastMsg || `🔒 Thrill Crash locked ${chips.length} rounds`, 'success');
    console.log('[SKT] Thrill Crash history seed:', chips);
  }

  function tickThrill() {
    let el = resultsEl;
    if (!el || readThrillChips(el).length < 2) {
      el = findThrillHistoryEl();
      if (el) {
        resultsEl = el;
        resultsSelector = '#multipliers-history';
      }
    }
    if (!el) return;

    const chips = readThrillChips(el);
    if (chips.length < 2) return;

    if (!seeded || !capturedResults.length || !historyOverlaps(chips, capturedResults)) {
      seedThrillFromChips(chips);
      return;
    }

    const newItems = findNewRounds(chips);
    if (newItems && newItems.length) {
      const now = Date.now();
      const added = [];
      newItems.forEach(val => {
        if (pushCapturedRound(val, now)) added.push(val);
      });
      lastSnapshot = chips.slice();
      if (added.length) {
        saveResults('thrill');
        showToast(`⚡ ${added.map(v => v.toFixed(2) + 'x').join(', ')}`, 'info');
      }
    } else {
      lastSnapshot = chips.slice();
    }
  }

  // ── Dicey Originals Crash — top history strip, newest on LEFT ──
  // Pills are often <button><span>2.66x</span></button> each in its own wrapper,
  // so we cluster by shared ancestor + Y row (not direct parent only).
  function collectDiceyPillNodes(root) {
    const scope = root || document;
    const pills = [];
    let nodes;
    try {
      nodes = scope.querySelectorAll ? scope.querySelectorAll('button, a, span, div') : [];
    } catch (e) {
      return pills;
    }
    const topLimit = Math.max(280, Math.floor(window.innerHeight * 0.55));
    for (const el of nodes) {
      const t = (el.textContent || '').trim().replace(/,/g, '');
      if (!/^(\d+(?:\.\d+)?)\s*[x×]$/i.test(t) || t.length > 14) continue;
      if (el.children && el.children.length > 0) {
        const childX = [...el.children].some(c =>
          /^(\d+(?:\.\d+)?)\s*[x×]$/i.test((c.textContent || '').trim().replace(/,/g, ''))
        );
        if (childX) continue;
      }
      const r = el.getBoundingClientRect();
      if (r.width < 10 || r.height < 10 || r.height > 48 || r.width > 160) continue;
      // Skip huge live crash number in the chart center
      if (r.height >= 40 && r.width >= 90) continue;
      if (root == null) {
        if (r.top < 0 || r.top > topLimit) continue;
      }
      pills.push({ el, v: Math.round(parseFloat(t) * 100) / 100, x: r.left, y: r.top });
    }
    return pills;
  }

  function findDiceyHistoryEl() {
    const pills = collectDiceyPillNodes(null);
    if (pills.length < 2) return null;

    // Score ancestors that contain a horizontal row of pills
    const scores = new Map();
    for (const p of pills) {
      let node = p.el.parentElement;
      for (let depth = 0; depth < 8 && node && node !== document.body; depth++) {
        if (!scores.has(node)) scores.set(node, []);
        scores.get(node).push(p);
        node = node.parentElement;
      }
    }

    let best = null;
    let bestScore = -1;
    for (const [node, list] of scores) {
      // Unique pills under this ancestor
      const uniq = [];
      const seen = new Set();
      for (const p of list) {
        const key = `${Math.round(p.x)}_${p.v.toFixed(2)}`;
        if (seen.has(key)) continue;
        seen.add(key);
        uniq.push(p);
      }
      if (uniq.length < 2) continue;
      const ys = uniq.map(i => i.y);
      const ySpan = Math.max(...ys) - Math.min(...ys);
      if (ySpan > 44) continue; // one row
      const xs = uniq.map(i => i.x).sort((a, b) => a - b);
      const xSpan = xs[xs.length - 1] - xs[0];
      if (xSpan < 40) continue;
      // Prefer tight history strips over giant page wrappers
      const childCount = node.children ? node.children.length : 99;
      const score = uniq.length * 20 - ySpan - Math.min(childCount, 40) - (depthPenalty(node));
      if (score > bestScore) {
        bestScore = score;
        best = node;
      }
    }
    return best;

    function depthPenalty(node) {
      // Penalize very tall containers (whole game shell)
      try {
        const h = node.getBoundingClientRect().height;
        return h > 200 ? Math.min(80, (h - 200) / 10) : 0;
      } catch (e) {
        return 0;
      }
    }
  }

  function readDiceyChips(el) {
    const root = el || findDiceyHistoryEl();
    if (!root) return [];
    const pills = collectDiceyPillNodes(root);
    if (pills.length < 2) return [];
    // Keep the densest horizontal band (history row), drop stray live/axis labels
    const byY = new Map();
    for (const p of pills) {
      const yKey = Math.round(p.y / 6) * 6;
      if (!byY.has(yKey)) byY.set(yKey, []);
      byY.get(yKey).push(p);
    }
    let row = [];
    for (const list of byY.values()) {
      if (list.length > row.length) row = list;
    }
    if (row.length < 2) row = pills;
    row.sort((a, b) => a.x - b.x); // left = newest
    const out = [];
    const seen = new Set();
    for (const p of row) {
      if (!isFinite(p.v) || p.v < 1) continue;
      const key = p.v.toFixed(2) + '@' + Math.round(p.x);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(p.v);
      if (out.length >= 40) break;
    }
    return out;
  }

  function seedDiceyFromChips(chips, toastMsg) {
    if (!chips || chips.length < 2) return false;
    detectedDirection = 'left';
    initialSeedDirection = 'left';
    seeded = true;
    lastSnapshot = chips.slice();
    const ordered = chips.slice().reverse();
    capturedResults = ordered.map((val, i) => ({
      value: val,
      timestamp: Date.now() - (ordered.length - 1 - i) * 3000,
      category: categorize(val)
    }));
    saveResults('dicey');
    showToast(toastMsg || `🔒 Dicey Crash locked ${chips.length} rounds`, 'success');
    console.log('[SKT] Dicey Crash history seed:', chips);
    return true;
  }

  function tickDicey() {
    let el = resultsEl && document.body.contains(resultsEl) ? resultsEl : null;
    let chips = el ? readDiceyChips(el) : [];
    if (chips.length < 2) {
      el = findDiceyHistoryEl();
      if (el) {
        resultsEl = el;
        resultsSelector = '.dicey-history';
        chips = readDiceyChips(el);
      }
    }
    // Manual Pick History fallback
    if (chips.length < 2 && resultsEl) {
      try {
        const generic = readChips(resultsEl);
        if (generic.length >= 2) chips = generic;
      } catch (e) {}
    }
    if (!el && chips.length < 2) return;
    if (chips.length < 2) return;

    if (!seeded || !capturedResults.length) {
      seedDiceyFromChips(chips);
      return;
    }

    if (!lastSnapshot.length) {
      lastSnapshot = chips.slice();
      return;
    }

    if (Math.abs(chips[0] - lastSnapshot[0]) < 0.005) {
      lastSnapshot = chips.slice();
      return;
    }

    let idx = -1;
    const probe = Math.min(6, lastSnapshot.length);
    for (let n = probe; n >= 1; n--) {
      const head = lastSnapshot.slice(0, n);
      for (let i = 1; i <= 8; i++) {
        let ok = true;
        for (let j = 0; j < n; j++) {
          if (i + j >= chips.length || Math.abs(chips[i + j] - head[j]) >= 0.005) {
            ok = false;
            break;
          }
        }
        if (ok) { idx = i; break; }
      }
      if (idx > 0) break;
    }

    let news = null;
    if (idx > 0 && idx <= 8) {
      news = chips.slice(0, idx).reverse();
    } else {
      const lastVal = capturedResults[capturedResults.length - 1]?.value;
      const leading = [];
      for (let i = 0; i < chips.length; i++) {
        if (lastVal != null && Math.abs(chips[i] - lastVal) < 0.005) break;
        leading.push(chips[i]);
      }
      if (leading.length && leading.length <= 8) {
        news = leading.slice().reverse();
      }
    }

    if (news && news.length) {
      const now = Date.now();
      const added = [];
      news.forEach(val => {
        if (pushCapturedRound(val, now)) added.push(val);
      });
      lastSnapshot = chips.slice();
      detectedDirection = 'left';
      if (added.length) {
        saveResults('dicey');
        showToast(`⚡ ${added.map(v => v.toFixed(2) + 'x').join(', ')}`, 'info');
      }
      return;
    }

    console.log('[SKT] Dicey soft realign', { prev: lastSnapshot.slice(0, 6), now: chips.slice(0, 6) });
    lastSnapshot = chips.slice();
  }

  // ── Chips.gg Crash — BetValidateMultiplayer history links ──
  // row-reverse + DOM append → visual newest on LEFT
  function findChipsHistoryEl() {
    const links = [...document.querySelectorAll(
      'a[href*="BetValidateMultiplayer"][href*="game=crash"], a[href*="BetValidateMultiplayer"][href*="gc=chipsgg-crash"]'
    )];
    if (links.length < 2) return null;
    // Prefer the shared flex parent that holds the history strip
    const parent = links[0].parentElement;
    if (parent && parent.querySelectorAll('a[href*="BetValidateMultiplayer"]').length >= 2) return parent;
    return links[0].parentElement || links[0];
  }

  function readChipsGgChips(el) {
    const root = el || findChipsHistoryEl();
    if (!root) return [];
    const scope = root.matches?.('a[href*="BetValidateMultiplayer"]') ? (root.parentElement || root) : root;
    const links = [...scope.querySelectorAll(
      'a[href*="BetValidateMultiplayer"][href*="game=crash"], a[href*="BetValidateMultiplayer"][href*="gc=chipsgg-crash"]'
    )];
    const items = [];
    const seenHref = new Set();
    for (const a of links) {
      const href = a.getAttribute('href') || '';
      if (seenHref.has(href)) continue;
      seenHref.add(href);
      const t = (a.textContent || '').trim().replace(/,/g, '');
      const m = t.match(/^(\d+(?:\.\d+)?)\s*[x×]$/i);
      if (!m) continue;
      const v = Math.round(parseFloat(m[1]) * 100) / 100;
      if (!isFinite(v) || v < 1 || v > 1000000) continue;
      const r = a.getBoundingClientRect();
      // Keep zero-size (off-screen overflow:hidden) via DOM fallback below
      items.push({ v, x: r.width > 0 ? r.left : 1e9, href });
    }
    if (items.length < 2) return [];
    // Visual left → right = newest → oldest (docs + live check)
    items.sort((a, b) => a.x - b.x);
    // If many share bogus x (hidden), fall back to DOM reverse (append = newest)
    const allSameX = items.every(i => Math.abs(i.x - items[0].x) < 1);
    if (allSameX) {
      return items.map(i => i.v).reverse();
    }
    return items.map(i => i.v);
  }

  function seedChipsFromChips(chips, toastMsg) {
    if (!chips || chips.length < 2) return false;
    detectedDirection = 'left';
    initialSeedDirection = 'left';
    seeded = true;
    lastSnapshot = chips.slice();
    const ordered = chips.slice().reverse(); // oldest → newest for storage
    capturedResults = ordered.map((val, i) => ({
      value: val,
      timestamp: Date.now() - (ordered.length - 1 - i) * 3000,
      category: categorize(val)
    }));
    saveResults('chips');
    showToast(toastMsg || `🔒 Chips.gg Crash locked ${chips.length} rounds`, 'success');
    console.log('[SKT] Chips.gg history seed:', chips);
    return true;
  }

  function tickChips() {
    let el = resultsEl;
    if (!el || readChipsGgChips(el).length < 2) {
      el = findChipsHistoryEl();
      if (el) {
        resultsEl = el;
        resultsSelector = 'a[href*="BetValidateMultiplayer"]';
      }
    }
    if (!el) return;

    const chips = readChipsGgChips(el);
    if (chips.length < 2) return;

    // Only initial seed — never wipe on short 4-pill strip rotation
    if (!seeded || !capturedResults.length) {
      seedChipsFromChips(chips);
      return;
    }

    if (!lastSnapshot.length) {
      lastSnapshot = chips.slice();
      return;
    }

    if (Math.abs(chips[0] - lastSnapshot[0]) < 0.005) {
      lastSnapshot = chips.slice();
      return;
    }

    // New round(s) on the left — previous head shifted right
    let idx = -1;
    const probe = Math.min(4, lastSnapshot.length);
    for (let n = probe; n >= 1; n--) {
      const head = lastSnapshot.slice(0, n);
      for (let i = 1; i <= 6; i++) {
        let ok = true;
        for (let j = 0; j < n; j++) {
          if (i + j >= chips.length || Math.abs(chips[i + j] - head[j]) >= 0.005) {
            ok = false;
            break;
          }
        }
        if (ok) { idx = i; break; }
      }
      if (idx > 0) break;
    }

    let news = null;
    if (idx > 0 && idx <= 6) {
      news = chips.slice(0, idx).reverse();
    } else {
      // Strip fully rotated (only ~4 visible) — take newest until we hit last captured
      const lastVal = capturedResults[capturedResults.length - 1]?.value;
      const leading = [];
      for (let i = 0; i < chips.length; i++) {
        if (lastVal != null && Math.abs(chips[i] - lastVal) < 0.005) break;
        leading.push(chips[i]);
      }
      if (leading.length && leading.length < chips.length) {
        news = leading.slice().reverse();
      } else if (leading.length === chips.length && lastVal != null) {
        // last captured scrolled off — all visible are new
        news = leading.slice().reverse();
      }
    }

    if (news && news.length) {
      const now = Date.now();
      const added = [];
      news.forEach(val => {
        if (pushCapturedRound(val, now)) added.push(val);
      });
      lastSnapshot = chips.slice();
      detectedDirection = 'left';
      if (added.length) {
        saveResults('chips');
        showToast(`⚡ ${added.map(v => v.toFixed(2) + 'x').join(', ')}`, 'info');
      }
      return;
    }

    // Soft realign — keep captured history
    console.log('[SKT] Chips.gg soft realign', { prev: lastSnapshot.slice(0, 4), now: chips.slice(0, 4) });
    lastSnapshot = chips.slice();
  }

  // ── Betpanda / Blink Crash — blink-launcher shadow history strip ──
  // history prepended newest-first → visual newest on LEFT
  // Pills: flex-shrink-0 h-7 font-oxanium text like "1.56x"
  function findBlinkHistoryEl() {
    // Prefer history strip inside blink-launcher shadow
    const launch = queryDeep('blink-launcher');
    const roots = [];
    if (launch && launch.shadowRoot) roots.push(launch.shadowRoot);
    roots.push(document);

    for (const root of roots) {
      try {
        for (const el of root.querySelectorAll('div')) {
          const cls = String(el.className || '');
          if (!cls.includes('min-h-[44px]') || !cls.includes('overflow-x-auto')) continue;
          // Must sit on the crash board (not lobby chrome)
          if (!el.closest?.('.blink-game-board-inner, .blink-game-shell, .blink-crash-stage')) {
            // Still OK if parent chain is inside blink-launcher shadow
            const rn = el.getRootNode && el.getRootNode();
            if (!(rn && rn.host && /blink-launcher/i.test(rn.host.tagName || ''))) continue;
          }
          return el;
        }
      } catch (e) {}
    }
    return null;
  }

  function readBlinkChips(el) {
    const root = el || findBlinkHistoryEl();
    if (!root) return [];
    // Empty state
    const empty = (root.textContent || '').includes('No game history');
    if (empty && root.querySelectorAll('.flex-shrink-0, .font-oxanium').length < 2) return [];

    // Prefer leaf pills — Blink prepends into the strip, so DOM order = newest → oldest.
    // Do NOT sort by getBoundingClientRect: Framer Motion slides scramble x mid-animation
    // and that used to make findNewRounds silently drop the new round.
    const chips = [];
    const candidates = [...root.querySelectorAll('.flex-shrink-0, .font-oxanium, span, button, div')];
    for (const p of candidates) {
      if (p === root) continue;
      if (p.closest && p.closest('.blink-crash-stage, .blink-crash-chart-wrap')) continue;
      // Leaf text only — skip parents that wrap a child pill (avoids dupes)
      if (p.children && p.children.length > 0) {
        const childHasX = [...p.children].some(c =>
          /^(\d+(?:\.\d+)?)\s*[x×]$/i.test((c.textContent || '').trim().replace(/,/g, ''))
        );
        if (childHasX) continue;
      }
      let t = (p.textContent || '').trim().replace(/,/g, '');
      if (!t || t.length > 12) continue;
      const m = t.match(/^(\d+(?:\.\d+)?)\s*[x×]$/i);
      if (!m) continue;
      const v = Math.round(parseFloat(m[1]) * 100) / 100;
      if (!isFinite(v) || v < 1 || v > 1000000) continue;
      // Skip immediate duplicate from nested matching
      if (chips.length && Math.abs(chips[chips.length - 1] - v) < 0.005) continue;
      chips.push(v);
      if (chips.length >= 40) break;
    }
    return chips;
  }

  function seedBlinkFromChips(chips, toastMsg) {
    if (!chips || chips.length < 2) return false;
    detectedDirection = 'left';
    initialSeedDirection = 'left';
    seeded = true;
    lastSnapshot = chips.slice();
    const ordered = chips.slice().reverse(); // oldest → newest for storage
    capturedResults = ordered.map((val, i) => ({
      value: val,
      timestamp: Date.now() - (ordered.length - 1 - i) * 3000,
      category: categorize(val)
    }));
    saveResults('blink');
    showToast(toastMsg || `🔒 Betpanda Crash locked ${chips.length} rounds`, 'success');
    console.log('[SKT] Blink/Betpanda history seed:', chips);
    return true;
  }

  // Strict left-prepend tick (same idea as Crash 2 / CricketX). Never use findNewRounds
  // here — its silent re-align was swallowing new Blink rounds during pill animation.
  function tickBlink() {
    let el = resultsEl;
    if (!el || readBlinkChips(el).length < 2) {
      el = findBlinkHistoryEl();
      if (el) {
        resultsEl = el;
        resultsSelector = '.blink-history';
      }
    }
    if (!el) return;

    const chips = readBlinkChips(el);
    if (chips.length < 2) return;

    if (!seeded || !capturedResults.length || !historyOverlaps(chips, capturedResults)) {
      seedBlinkFromChips(chips);
      return;
    }

    if (!lastSnapshot.length) {
      lastSnapshot = chips.slice();
      return;
    }

    // Same newest chip → refresh snapshot only
    if (Math.abs(chips[0] - lastSnapshot[0]) < 0.005) {
      lastSnapshot = chips.slice();
      return;
    }

    // New round(s) prepended: previous head should appear shifted right in the array
    let idx = -1;
    const probe = Math.min(6, lastSnapshot.length);
    for (let n = probe; n >= 1; n--) {
      const head = lastSnapshot.slice(0, n);
      for (let i = 1; i <= 8; i++) {
        let ok = true;
        for (let j = 0; j < n; j++) {
          if (i + j >= chips.length || Math.abs(chips[i + j] - head[j]) >= 0.005) {
            ok = false;
            break;
          }
        }
        if (ok) { idx = i; break; }
      }
      if (idx > 0) break;
    }

    if (idx > 0 && idx <= 8) {
      const news = chips.slice(0, idx).reverse(); // chronological
      const now = Date.now();
      const added = [];
      news.forEach(val => {
        if (pushCapturedRound(val, now)) added.push(val);
      });
      lastSnapshot = chips.slice();
      detectedDirection = 'left';
      if (added.length) {
        saveResults('blink');
        showToast(`⚡ ${added.map(v => v.toFixed(2) + 'x').join(', ')}`, 'info');
      }
      return;
    }

    // Drift / animation glitch — hard resync from the live bar (don't silently drop)
    console.log('[SKT] Blink drift — resyncing history strip', { prev: lastSnapshot.slice(0, 6), now: chips.slice(0, 6) });
    seedBlinkFromChips(chips, '🔄 Betpanda Crash re-synced');
  }

  // ── Tequity Originals: .past-results win/lose pills ──
  // flex-direction: row-reverse → DOM newest-first, visual newest on RIGHT
  function findTequityHistoryEl() {
    const selectors = [
      '.past-results.full',
      '.past-results',
      '[class*="past-results"]'
    ];
    for (const sel of selectors) {
      try {
        const nodes = document.querySelectorAll(sel);
        for (const el of nodes) {
          if (readTequityChips(el).length >= 3) return el;
        }
      } catch (e) {}
    }

    const pills = document.querySelectorAll(
      '.past-results button[data-testid="result"], button.win[data-testid="result"], button.lose[data-testid="result"], button.win, button.lose'
    );
    if (pills.length >= 3) {
      const parent = pills[0].closest('.past-results, [class*="past-results"]') || pills[0].parentElement;
      if (parent && readTequityChips(parent).length >= 3) return parent;
    }
    return null;
  }

  function readTequityChips(el) {
    if (!el) return [];
    const root = el.classList?.contains('past-results') || (el.className && String(el.className).includes('past-results'))
      ? el
      : (el.closest?.('.past-results, [class*="past-results"]') || el);

    let pills = [...root.querySelectorAll('button[data-testid="result"]')];
    if (pills.length < 3) {
      pills = [...root.querySelectorAll('button.win, button.lose')];
    }
    const items = [];
    const seen = new Set();
    for (const p of pills) {
      const t = (p.textContent || '').trim().replace(/,/g, '');
      const m = t.match(/^(\d+(?:\.\d+)?)\s*[x×]?$/i);
      if (!m) continue;
      const v = parseFloat(m[1]);
      if (!isFinite(v) || v < 1 || v > 1000000) continue;
      const r = p.getBoundingClientRect();
      if (r.width < 8 || r.height < 6 || r.height > 48) continue;
      const key = `${Math.round(r.left)}_${v.toFixed(2)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      items.push({ v, x: r.left });
    }
    // Visual left → right = oldest → newest (row-reverse bar)
    items.sort((a, b) => a.x - b.x);
    return items.map(i => i.v);
  }

  function seedTequityFromChips(chips, toastMsg) {
    detectedDirection = 'right';
    initialSeedDirection = 'right';
    seeded = true;
    lastSnapshot = chips.slice();
    // chips already oldest → newest
    capturedResults = chips.map((val, i) => ({
      value: val,
      timestamp: Date.now() - (chips.length - 1 - i) * 3000,
      category: categorize(val)
    }));
    saveResults('tequity');
    showToast(toastMsg || `🔒 Housebets Crash locked ${chips.length} rounds`, 'success');
    console.log('[SKT] Tequity/Housebets history seed:', chips);
  }

  function tickTequity() {
    let el = resultsEl && document.body.contains(resultsEl) ? resultsEl : null;
    if (!el || readTequityChips(el).length < 2) {
      el = findTequityHistoryEl();
      if (el) {
        resultsEl = el;
        resultsSelector = '.past-results';
      }
    }
    if (!el) return;

    const chips = readTequityChips(el);
    if (chips.length < 2) return;

    if (!seeded || !capturedResults.length || !historyOverlaps(chips, capturedResults)) {
      seedTequityFromChips(chips);
      return;
    }

    const newItems = findNewRounds(chips);
    if (newItems && newItems.length) {
      const now = Date.now();
      const added = [];
      newItems.forEach(val => {
        if (pushCapturedRound(val, now)) added.push(val);
      });
      lastSnapshot = chips.slice();
      if (added.length) {
        saveResults('tequity');
        showToast(`⚡ ${added.map(v => v.toFixed(2) + 'x').join(', ')}`, 'info');
      }
    } else {
      lastSnapshot = chips.slice();
    }
  }

  // ── Roobet: horizontal row of button.won / button.lost ──
  function findRoobetHistoryEl() {
    const pills = document.querySelectorAll('button.won, button.lost');
    if (pills.length < 3) return null;

    // Pick the parent that holds the densest horizontal chip row
    let best = null, bestCount = 0;
    const parents = new Set();
    pills.forEach(p => { if (p.parentElement) parents.add(p.parentElement); });
    parents.forEach(el => {
      const chips = readChips(el);
      if (chips.length > bestCount) {
        bestCount = chips.length;
        best = el;
      }
    });
    return bestCount >= 3 ? best : null;
  }

  // ── Skydot (Beon): top row of tiny "1.78x" buttons ──
  function findSkydotHistoryEl() {
    const multBtns = [...document.querySelectorAll('button')].filter(b => {
      const t = (b.textContent || '').trim();
      if (!/^\d+(?:\.\d+)?x$/i.test(t)) return false;
      const r = b.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && r.height <= 40 && r.top < Math.max(160, window.innerHeight * 0.25);
    });
    if (multBtns.length < 5) return null;

    const parents = new Map();
    multBtns.forEach(b => {
      const p = b.parentElement;
      if (!p) return;
      if (!parents.has(p)) parents.set(p, 0);
      parents.set(p, parents.get(p) + 1);
    });

    let best = null, bestN = 0;
    parents.forEach((n, el) => {
      if (n > bestN) {
        bestN = n;
        best = el;
      }
    });
    if (!best || bestN < 5) return null;

    const chips = readChips(best);
    return chips.length >= 5 ? best : null;
  }

  // ── Duel Crash: .previous-rounds-fade (flex-row-reverse, newest on right) ──
  function findDuelHistoryEl() {
    const selectors = [
      '.previous-rounds-fade',
      '[class*="previous-rounds"]'
    ];
    for (const sel of selectors) {
      try {
        const nodes = document.querySelectorAll(sel);
        for (const el of nodes) {
          const chips = readChips(el);
          if (chips.length >= 5) return el;
        }
      } catch (e) {}
    }
    return null;
  }

  // ── Shuffle Crash: RecentResultList / CrashGameResults (newest on left) ──
  function findShuffleHistoryEl() {
    const selectors = [
      '[class*="RecentResultList"]',
      '[class*="CrashGameResults"]',
      '[class*="RecentResultBadge"]'
    ];
    for (const sel of selectors) {
      try {
        const nodes = document.querySelectorAll(sel);
        for (const el of nodes) {
          // Prefer the list container, not a single badge
          const target = (el.className && String(el.className).includes('RecentResultBadge'))
            ? (el.parentElement || el)
            : el;
          // Skip graph axis / live overlay
          if (target.closest && (
            target.closest('[class*="CrashGameAxis"]') ||
            target.closest('[class*="MultiplierOverlay"]')
          )) continue;
          const chips = readChips(target);
          if (chips.length >= 3) return target;
        }
      } catch (e) {}
    }
    return null;
  }

  // ── Aviatrix: bottom bar .bottom-odds-history (bare decimals, newest left) ──
  function findAviatrixHistoryEl() {
    const selectors = [
      '.bottom-odds-history',
      '.history .bottom-odds-history',
      'div.history'
    ];
    for (const sel of selectors) {
      try {
        const nodes = document.querySelectorAll(sel);
        for (const el of nodes) {
          // Prefer the inner strip that holds .px-1 chips
          const strip = el.classList?.contains('bottom-odds-history')
            ? el
            : (el.querySelector('.bottom-odds-history') || el);
          const chips = readChips(strip);
          if (chips.length >= 5) return strip;
        }
      } catch (e) {}
    }

    const pills = [...document.querySelectorAll('.bottom-odds-history .px-1, .history .px-1')].filter(el => {
      const t = (el.textContent || '').trim();
      if (!/^\d+(?:\.\d+)?$/.test(t)) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && r.height <= 40;
    });
    if (pills.length < 5) return null;
    const parent = pills[0].closest('.bottom-odds-history') || pills[0].parentElement;
    return parent && readChips(parent).length >= 5 ? parent : null;
  }

  // ── Gamevy Crash 2: .multipliers-wrapper > span.multiplier (newest on LEFT) ──
  function readGamevyChips(el) {
    if (!el) return [];
    const root =
      (el.classList && (el.classList.contains('multipliers-wrapper') || el.classList.contains('multipliers-history')))
        ? el
        : (el.querySelector?.('.multipliers-wrapper, .multipliers-history') ||
           el.closest?.('.multipliers-wrapper, .multipliers-history') ||
           el);
    const nodes = [...root.querySelectorAll('span.multiplier, .multiplier')];
    const chips = [];
    for (const node of nodes) {
      // Skip placeholder / live chrome / bet controls
      const cls = String(node.className || '');
      const t = (node.textContent || '').trim();
      if (/in.?play|waiting|soared/i.test(t)) continue;
      if (node.closest && node.closest('.auto_cashout_multiplier, .cashout-multiplier, .ongoing-multiplier, button, .button')) continue;
      if (!/x\d*multiplier/i.test(cls) && !/^\d+(?:\.\d+)?\s*[xX×]$/i.test(t)) continue;
      const m = t.match(/^(\d+(?:\.\d+)?)\s*[xX×]$/i);
      if (!m) continue;
      const v = Math.round(parseFloat(m[1]) * 100) / 100;
      if (!isFinite(v) || v < 1 || v > 100000) continue;
      chips.push(v);
      if (chips.length >= 40) break;
    }
    return chips;
  }

  function findGamevyHistoryEl() {
    const selectors = ['.multipliers-wrapper', '.multipliers-history'];
    for (const sel of selectors) {
      try {
        const el = document.querySelector(sel);
        if (el && readGamevyChips(el).length >= 3) return el;
      } catch (e) {}
    }
    return null;
  }

  function seedGamevyFromChips(chips, toastMsg) {
    if (!chips || chips.length < 3) return false;
    detectedDirection = 'left';
    initialSeedDirection = 'left';
    seeded = true;
    lastSnapshot = chips.slice();
    const ordered = chips.slice().reverse();
    capturedResults = ordered.map((val, i) => ({
      value: val,
      timestamp: Date.now() - (ordered.length - 1 - i) * 3000,
      category: categorize(val)
    }));
    saveResults('gamevy');
    if (toastMsg) showToast(toastMsg, 'success');
    console.log('[SKT] Gamevy Crash seed:', chips.slice(0, 12));
    return true;
  }

  function tickGamevy() {
    const el = findGamevyHistoryEl();
    if (!el) return;
    resultsEl = el;
    resultsSelector = '.multipliers-wrapper';

    const chips = readGamevyChips(el);
    if (chips.length < 3) return;

    if (!seeded || !capturedResults.length || !historyOverlaps(chips, capturedResults)) {
      seedGamevyFromChips(chips, `🔒 Crash 2 locked ${chips.length} rounds`);
      return;
    }

    if (!lastSnapshot.length) {
      lastSnapshot = chips.slice();
      return;
    }

    if (Math.abs(chips[0] - lastSnapshot[0]) < 0.005) {
      lastSnapshot = chips.slice();
      return;
    }

    let idx = -1;
    const probe = Math.min(6, lastSnapshot.length);
    for (let n = probe; n >= 1; n--) {
      const head = lastSnapshot.slice(0, n);
      for (let i = 1; i <= 5; i++) {
        let ok = true;
        for (let j = 0; j < n; j++) {
          if (i + j >= chips.length || Math.abs(chips[i + j] - head[j]) >= 0.005) {
            ok = false;
            break;
          }
        }
        if (ok) { idx = i; break; }
      }
      if (idx > 0) break;
    }

    if (idx > 0 && idx <= 5) {
      const news = chips.slice(0, idx).reverse();
      const now = Date.now();
      const added = [];
      news.forEach(val => {
        if (pushCapturedRound(val, now)) added.push(val);
      });
      lastSnapshot = chips.slice();
      detectedDirection = 'left';
      if (added.length) {
        saveResults('gamevy');
        showToast(`⚡ ${added.map(v => v.toFixed(2) + 'x').join(', ')}`, 'info');
      }
      return;
    }

    console.log('[SKT] Gamevy drift — resyncing from .multipliers-wrapper');
    seedGamevyFromChips(chips, '🔄 Crash 2 re-synced');
  }

  // ── SmartSoft CricketX / JetX: #last100Spins.history > .row (newest on TOP) ──
  function readSmartSoftChips(el) {
    if (!el) return [];
    const root = el.id === 'last100Spins'
      ? el
      : (el.querySelector?.('#last100Spins') ||
         ((el.classList && el.classList.contains('history')) ? el : null) ||
         el.querySelector?.('.history') ||
         el);
    // Only real history rows — never clock / bet / collect text
    const rows = [...root.querySelectorAll(':scope > .row, .row.win, .row.lose')];
    const chips = [];
    const seen = new Set();
    for (const row of rows) {
      if (row.closest && row.closest('#last100Spins') == null && root.id !== 'last100Spins') {
        // If we're not inside last100Spins, still require .row.win/.row.lose
        if (!/\b(win|lose)\b/i.test(String(row.className || ''))) continue;
      }
      const t = (row.textContent || '').trim().replace(/,/g, '');
      const m = t.match(/^(\d+(?:\.\d+)?)$/);
      if (!m) continue;
      const v = Math.round(parseFloat(m[1]) * 100) / 100;
      if (!isFinite(v) || v < 1 || v > 100000) continue;
      const key = v.toFixed(2) + '@' + chips.length;
      if (seen.has(key)) continue;
      seen.add(key);
      chips.push(v);
      if (chips.length >= 40) break;
    }
    return chips;
  }

  function findSmartSoftHistoryEl() {
    const el = document.getElementById('last100Spins');
    if (el && readSmartSoftChips(el).length >= 3) return el;
    return null;
  }

  function seedSmartSoftFromChips(chips, toastMsg) {
    if (!chips || chips.length < 3) return false;
    detectedDirection = 'left';
    initialSeedDirection = 'left';
    seeded = true;
    lastSnapshot = chips.slice();
    const ordered = chips.slice().reverse(); // oldest → newest for storage
    capturedResults = ordered.map((val, i) => ({
      value: val,
      timestamp: Date.now() - (ordered.length - 1 - i) * 3000,
      category: categorize(val)
    }));
    saveResults('smartsoft');
    if (toastMsg) showToast(toastMsg, 'success');
    console.log('[SKT] SmartSoft seed:', chips.slice(0, 12));
    return true;
  }

  // Strict CricketX/JetX tick: only #last100Spins, resync if drift, 1–few new rounds at top
  function tickSmartSoft() {
    const el = findSmartSoftHistoryEl();
    if (!el) return;
    resultsEl = el;
    resultsSelector = '#last100Spins';

    const chips = readSmartSoftChips(el);
    if (chips.length < 3) return;

    // First lock / storage from wrong frame (clock junk) → hard reseeds from live bar
    if (!seeded || !capturedResults.length || !historyOverlaps(chips, capturedResults)) {
      seedSmartSoftFromChips(chips, `🔒 CricketX locked ${chips.length} rounds`);
      return;
    }

    if (!lastSnapshot.length) {
      lastSnapshot = chips.slice();
      return;
    }

    // Same head → just refresh snapshot (keeps focus, no drift)
    if (Math.abs(chips[0] - lastSnapshot[0]) < 0.005) {
      lastSnapshot = chips.slice();
      return;
    }

    // Expected: new round(s) prepended; previous head should appear shifted down
    let idx = -1;
    const probe = Math.min(6, lastSnapshot.length);
    for (let n = probe; n >= 1; n--) {
      const head = lastSnapshot.slice(0, n);
      for (let i = 1; i <= 5; i++) {
        let ok = true;
        for (let j = 0; j < n; j++) {
          if (i + j >= chips.length || Math.abs(chips[i + j] - head[j]) >= 0.005) {
            ok = false;
            break;
          }
        }
        if (ok) { idx = i; break; }
      }
      if (idx > 0) break;
    }

    if (idx > 0 && idx <= 5) {
      const news = chips.slice(0, idx).reverse(); // chronological
      const now = Date.now();
      const added = [];
      news.forEach(val => {
        if (pushCapturedRound(val, now)) added.push(val);
      });
      lastSnapshot = chips.slice();
      detectedDirection = 'left';
      if (added.length) {
        saveResults('smartsoft');
        showToast(`⚡ ${added.map(v => v.toFixed(2) + 'x').join(', ')}`, 'info');
      }
      return;
    }

    // Drift / partial DOM update — snap back to live bar instead of inventing junk
    console.log('[SKT] SmartSoft drift — resyncing from #last100Spins');
    seedSmartSoftFromChips(chips, '🔄 CricketX re-synced');
  }

  // ── Split The Pot / Taxi Ride Deluxe: .results > .result (not .dummy) ──
  function findSplitThePotHistoryEl() {
    const selectors = [
      'stp-ultimate-crash-mini-history .results',
      '.results.overflow-clip',
      '.results'
    ];
    for (const sel of selectors) {
      try {
        const nodes = document.querySelectorAll(sel);
        for (const el of nodes) {
          const filled = el.querySelectorAll('.result:not(.dummy)');
          if (filled.length < 2) continue;
          const chips = readChips(el);
          if (chips.length >= 2) return el;
        }
      } catch (e) {}
    }

    // Fallback: densest cluster of filled .result chips
    const pills = [...document.querySelectorAll('.result:not(.dummy)')].filter(el => {
      const t = (el.textContent || '').trim();
      if (!/^x?\s*\d+(?:\.\d+)?x?$/i.test(t)) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && r.height <= 40 && r.top < Math.max(180, window.innerHeight * 0.3);
    });
    if (pills.length < 2) return null;

    let best = null, bestN = 0;
    const parents = new Set();
    pills.forEach(p => {
      if (p.parentElement) parents.add(p.parentElement);
      const grand = p.parentElement?.parentElement;
      if (grand) parents.add(grand);
      const results = p.closest?.('.results');
      if (results) parents.add(results);
    });
    parents.forEach(el => {
      const chips = readChips(el);
      if (chips.length > bestN) {
        bestN = chips.length;
        best = el;
      }
    });
    return bestN >= 2 ? best : null;
  }

  // ── Auto-Detect History Bar ───────────────────────
  function tryAutoDetect() {
    if (resultsEl && document.body.contains(resultsEl) && readChips(resultsEl).length >= 3) return;
    if (!document.body) return;

    let best = null, bestCount = 0;

    if (isGamdom()) {
      const gamdomEl = findGamdomHistoryEl();
      if (gamdomEl) {
        best = gamdomEl;
        bestCount = readChips(gamdomEl).length;
      }
    }

    // Thrill Originals Crash — shadow #multipliers-history
    if (isThrillCrash() || queryDeep('gt-thrill-crash, #multipliers-history, [data-testid="multipliers-history"]')) {
      const thrEl = findThrillHistoryEl();
      if (thrEl) {
        resultsEl = thrEl;
        resultsSelector = '#multipliers-history';
        const chips = readThrillChips(thrEl);
        if (chips.length >= 3) {
          const shouldReseed = !seeded || !capturedResults.length || !historyOverlaps(chips, capturedResults);
          if (shouldReseed) seedThrillFromChips(chips);
          else lastSnapshot = chips.slice();
        }
        return;
      }
      if (isThrillCrash()) return; // wait for signed-in game board
    }

    // Dicey Originals Crash — top history strip (newest left)
    if (isDiceyCrash()) {
      const diceyEl = findDiceyHistoryEl();
      if (diceyEl) {
        resultsEl = diceyEl;
        resultsSelector = '.dicey-history';
        const chips = readDiceyChips(diceyEl);
        if (chips.length >= 2 && (!seeded || !capturedResults.length)) {
          seedDiceyFromChips(chips);
        }
        return;
      }
      // Board not mounted yet (login / loading) — keep waiting, don't scrape page chrome
      return;
    }

    // Chips.gg Crash — BetValidateMultiplayer history links
    if (isChipsCrash() || isChipsBoard()) {
      const chipsEl = findChipsHistoryEl();
      if (chipsEl) {
        resultsEl = chipsEl;
        resultsSelector = 'a[href*="BetValidateMultiplayer"]';
        const chips = readChipsGgChips(chipsEl);
        // Short strip — only seed once; tickChips owns live updates
        if (chips.length >= 2 && (!seeded || !capturedResults.length)) {
          seedChipsFromChips(chips);
        }
        return;
      }
      if (isChipsCrash()) return;
    }

    // Betpanda / Blink Crash — blink-launcher shadow history strip
    if (isBlinkCrash() || queryDeep('blink-launcher, .blink-crash-stage')) {
      const blinkEl = findBlinkHistoryEl();
      if (blinkEl) {
        resultsEl = blinkEl;
        resultsSelector = '.blink-history';
        const chips = readBlinkChips(blinkEl);
        if (chips.length >= 3) {
          const shouldReseed = !seeded || !capturedResults.length || !historyOverlaps(chips, capturedResults);
          // Only seed/reseed here — never refresh lastSnapshot (that swallowed new rounds)
          if (shouldReseed) seedBlinkFromChips(chips);
        }
        return;
      }
      if (isBlinkCrash()) return; // wait for history pills (login / live rounds)
    }

    // Hubie Crash (Housebets House Games) — shadow DOM #hist
    if (isHubieCrash() || queryDeep('hubie-crash-game, #hist.hist')) {
      const hubEl = findHubieHistoryEl();
      if (hubEl) {
        resultsEl = hubEl;
        resultsSelector = '#hist';
        const chips = readHubieChips(hubEl);
        if (chips.length >= 3) {
          const shouldReseed = !seeded || !capturedResults.length || !historyOverlaps(chips, capturedResults);
          if (shouldReseed) seedHubieFromChips(chips);
          else lastSnapshot = chips.slice();
        }
        return;
      }
      if (isHubieCrash()) return; // wait for board — never scrape lobby junk
    }

    // Tequity Originals — only .past-results
    if (isTequityBoard() || isTequityCrash() || document.querySelector('.past-results button[data-testid="result"], .past-results button.win')) {
      const teqEl = findTequityHistoryEl();
      if (teqEl) {
        resultsEl = teqEl;
        resultsSelector = '.past-results';
        const chips = readTequityChips(teqEl);
        if (chips.length >= 3) {
          const shouldReseed = !seeded || !capturedResults.length || !historyOverlaps(chips, capturedResults);
          if (shouldReseed) seedTequityFromChips(chips);
          else lastSnapshot = chips.slice();
        }
        return;
      }
      if (isTequityCrash() && !isHousebetsLobbyShell()) {
        return;
      }
    }

    if (!best && (isRoobet() || document.querySelector('button.won, button.lost'))) {
      const rooEl = findRoobetHistoryEl();
      if (rooEl) {
        best = rooEl;
        bestCount = readChips(rooEl).length;
      }
    }

    if (!best && (isSkydot() || /skydot/i.test(location.href))) {
      const skyEl = findSkydotHistoryEl();
      if (skyEl) {
        best = skyEl;
        bestCount = readChips(skyEl).length;
      }
    }

    if (!best && (isSplitThePot() || /splitthepot|taxicrash/i.test(location.href) ||
                  document.querySelector('stp-ultimate-crash-mini-history, .results .result'))) {
      const stpEl = findSplitThePotHistoryEl();
      if (stpEl) {
        best = stpEl;
        bestCount = readChips(stpEl).length;
      }
    }

    if (!best && (isAviatrix() || /aviatrix/i.test(location.href) ||
                  document.querySelector('.bottom-odds-history'))) {
      const aviEl = findAviatrixHistoryEl();
      if (aviEl) {
        best = aviEl;
        bestCount = readChips(aviEl).length;
      }
    }

    if (!best && (isDuel() || /duel\.com\/crash/i.test(location.href) ||
                  document.querySelector('.previous-rounds-fade'))) {
      const duelEl = findDuelHistoryEl();
      if (duelEl) {
        best = duelEl;
        bestCount = readChips(duelEl).length;
      }
    }

    if (!best && (isShuffle() || /shuffle\.com\/.*crash/i.test(location.href) ||
                  document.querySelector('[class*="RecentResultList"], [class*="CrashGameResults"]'))) {
      const shEl = findShuffleHistoryEl();
      if (shEl) {
        best = shEl;
        bestCount = readChips(shEl).length;
      }
    }

    if (!best && (isKironRodeo() || /playbetman|\/casino\/kiron/i.test(location.href) ||
                  document.querySelector('.history.scroll, span.bounce-in-bck'))) {
      const kironEl = findKironHistoryEl();
      if (kironEl) {
        best = kironEl;
        bestCount = readKironChips(kironEl).length;
      }
    }

    if (!best && (isCrashX() || /\/game\/crashx/i.test(location.href) ||
                  document.querySelector('.crashx-root, .crashx-history-entry'))) {
      const cxEl = findCrashXHistoryEl();
      if (cxEl) {
        best = cxEl;
        bestCount = readCrashXChips(cxEl).length;
      }
    }

    if (!best && (isFiveHundredCasino() || /500\.casino\/crash/i.test(location.href) ||
                  document.querySelector('.crash-top-bar-rounds, .crash-top-bar-round'))) {
      const fiveEl = findFiveHundredHistoryEl();
      if (fiveEl) {
        best = fiveEl;
        bestCount = readFiveHundredChips(fiveEl).length;
      }
    }

    if (!best && (isDuelbits() || /duelbits\.(io|com)/i.test(location.href))) {
      const dbEl = findDuelbitsHistoryEl();
      if (dbEl) {
        best = dbEl;
        bestCount = readDuelbitsChips(dbEl).length;
      }
    }

    if (!best && (isAviatorSpribe() || /spribegaming|spribe\.(io|co|games)|\/casino\/playson/i.test(location.href) ||
                  document.querySelector('.result-history .payout, .payouts-block .payout'))) {
      const aviEl = findAviatorHistoryEl();
      if (aviEl) {
        best = aviEl;
        bestCount = readAviatorChips(aviEl).length;
      }
    }

    // Gamevy Crash 2: ONLY .multipliers-wrapper — never generic scan / cashout 2.00x
    if (isGamevyCrash() || isGamevyCrashBoard() || /gamevy|bornlucky|crash-2|gameid=crash/i.test(location.href)) {
      const gvEl = findGamevyHistoryEl();
      if (gvEl) {
        resultsEl = gvEl;
        resultsSelector = '.multipliers-wrapper';
        const chips = readGamevyChips(gvEl);
        if (chips.length >= 3) {
          const shouldReseed = !seeded || !capturedResults.length || !historyOverlaps(chips, capturedResults);
          if (shouldReseed) seedGamevyFromChips(chips, `🔒 Crash 2 locked ${chips.length} rounds`);
          else lastSnapshot = chips.slice();
        }
      }
      return;
    }

    // SmartSoft: ONLY #last100Spins — never generic DOM scan (clock/bet junk)
    if (isSmartSoftHost() || isSmartSoftBoard() || /ssgportal|cricketx|jetx|xgames/i.test(location.href)) {
      const ssgEl = findSmartSoftHistoryEl();
      if (ssgEl) {
        resultsEl = ssgEl;
        resultsSelector = '#last100Spins';
        const chips = readSmartSoftChips(ssgEl);
        if (chips.length >= 3) {
          const shouldReseed = !seeded || !capturedResults.length || !historyOverlaps(chips, capturedResults);
          if (shouldReseed) seedSmartSoftFromChips(chips, `🔒 CricketX locked ${chips.length} rounds`);
          else lastSnapshot = chips.slice();
        }
      }
      return; // never fall through to generic scan on SmartSoft hosts
    }

    if (!best) {
      document.querySelectorAll('*').forEach(el => {
        const tag = el.tagName;
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'BODY' || tag === 'HTML') return;
        // Skip individual pill buttons — lock the container instead
        if (tag === 'BUTTON' && isHistoryPillButton(el)) return;
        const rect = el.getBoundingClientRect();
        if (!isValidHistoryRect(rect)) return;
        const chips = readChips(el);
        if (chips.length > bestCount && chips.length >= 3) {
          bestCount = chips.length;
          best = el;
        }
      });
    }

    if (best) {
      const chips = readChips(best);
      resultsEl = best;
      resultsSelector = getSelector(best);
      lastSnapshot = chips.slice();

      // Reseed when empty OR when stored rounds don't overlap the live bar
      // (e.g. Gamdom previously locked onto Cashout At presets 1.2x/2.5x/5.0x)
      const shouldReseed = !seeded || !capturedResults.length || !historyOverlaps(chips, capturedResults);

      if (shouldReseed) {
        seeded = true;
        const onRight = isNewestOnRight();
        initialSeedDirection = onRight ? 'right' : 'left';
        // On Cloudbet/BetFury: chips[0] is oldest, chips[last] is newest
        // On Skyward/Aviator/MoneyPlane/Gamdom: chips[0] is newest, chips[last] is oldest
        const ordered = onRight ? chips.slice() : chips.slice().reverse();

        capturedResults = ordered.map((val, i) => ({
          value: val,
          timestamp: Date.now() - (ordered.length - 1 - i) * 3000,
          category: categorize(val)
        }));
        saveResults();
        showToast(`🔒 Auto-locked ${chips.length} rounds`, 'success');
        console.log('[SKT] Auto-detected history bar with', chips.length, 'rounds:', chips, 'dir:', onRight ? 'right' : 'left');
      }
    }
  }

  function historyOverlaps(chips, results) {
    if (!chips.length || !results.length) return false;
    const set = new Set(chips.map(v => Number(v).toFixed(2)));
    let hits = 0;
    const sample = results.slice(-Math.max(20, chips.length));
    for (const r of sample) {
      if (set.has(Number(r.value).toFixed(2))) hits++;
    }
    return hits >= Math.min(3, chips.length, sample.length);
  }

  // ── Sequence Matching Helper ─────────────────────
  function findSeq(arr, seq) {
    if (!seq.length || arr.length < seq.length) return -1;
    for (let i = arr.length - seq.length; i >= 0; i--) {
      let ok = true;
      for (let j = 0; j < seq.length; j++) {
        if (Math.abs(arr[i + j] - seq[j]) >= 0.005) { ok = false; break; }
      }
      if (ok) return i;
    }
    return -1;
  }

  // ── Bi-Directional Progressive Round Detection ────
  function findNewRounds(current) {
    if (!lastSnapshot.length || !current.length) return [];

    // Exact same bar — nothing new
    if (current.length === lastSnapshot.length &&
        current.every((v, i) => Math.abs(v - lastSnapshot[i]) < 0.005)) {
      return [];
    }

    // Try Direction 1: Newest on RIGHT (Cloudbet, BetFury, Degen)
    // The tail of lastSnapshot will appear in current, and new items are after the tail
    const maxTail = Math.min(4, lastSnapshot.length);
    for (let tLen = maxTail; tLen >= 2; tLen--) {
      const tail = lastSnapshot.slice(-tLen);
      const pos = findSeq(current, tail);
      if (pos >= 0 && pos + tLen < current.length) {
        const newItems = current.slice(pos + tLen);
        if (newItems.length > 0 && newItems.length <= 5) {
          if (initialSeedDirection && initialSeedDirection !== 'right' && capturedResults.length <= lastSnapshot.length) {
            console.log(`[SKT] Auto-correcting seed orientation from ${initialSeedDirection} to right`);
            capturedResults.reverse();
            initialSeedDirection = 'right';
          }
          detectedDirection = 'right';
          console.log(`[SKT] Tail(${tLen}) matched at ${pos}. +${newItems.length} new (right):`, newItems);
          return newItems;
        }
      }
    }

    // Try Direction 2: Newest on LEFT (Skyward, Aviator, MoneyPlane, Split The Pot)
    // The head of lastSnapshot will appear shifted in current, and new items are before the head
    const maxHead = Math.min(4, lastSnapshot.length);
    for (let hLen = maxHead; hLen >= 2; hLen--) {
      const head = lastSnapshot.slice(0, hLen);
      const pos = findSeq(current, head);
      if (pos > 0 && pos <= 5) {
        const newItems = current.slice(0, pos).reverse();
        if (initialSeedDirection && initialSeedDirection !== 'left' && capturedResults.length <= lastSnapshot.length) {
          console.log(`[SKT] Auto-correcting seed orientation from ${initialSeedDirection} to left`);
          capturedResults.reverse();
          initialSeedDirection = 'left';
        }
        detectedDirection = 'left';
        console.log(`[SKT] Head(${hLen}) matched at ${pos}. +${newItems.length} new (left):`, newItems);
        return newItems;
      }
    }

    // Single-chip seed → next round prepended/appended (STP cold start)
    if (lastSnapshot.length === 1 && current.length >= 2) {
      const v = lastSnapshot[0];
      const idx = current.findIndex(x => Math.abs(x - v) < 0.005);
      if (idx > 0) {
        detectedDirection = 'left';
        initialSeedDirection = initialSeedDirection || 'left';
        const newItems = current.slice(0, idx).reverse();
        console.log('[SKT] Single→multi (left). +' + newItems.length + ' new:', newItems);
        return newItems;
      }
      if (idx === 0 && current.length > 1) {
        detectedDirection = 'right';
        initialSeedDirection = initialSeedDirection || 'right';
        const newItems = current.slice(1);
        console.log('[SKT] Single→multi (right). +' + newItems.length + ' new:', newItems);
        return newItems;
      }
    }

    // Gap too large or bar jumped — re-align snapshot silently
    console.log('[SKT] Re-aligning snapshot');
    lastSnapshot = current.slice();
    return [];
  }

  // ── Main Tick (every 1 second) ────────────────────
  function tick() {
    // Empty Housebets lobby chrome
    if (isHousebetsLobbyShell()) return;

    // Thrill Originals Crash — shadow #multipliers-history
    if (isThrillCrash() || queryDeep('gt-thrill-crash, #multipliers-history, [data-testid="multipliers-history"]')) {
      tickThrill();
      return;
    }

    // Dicey Originals Crash
    if (isDiceyCrash()) {
      tickDicey();
      return;
    }

    // Chips.gg Crash
    if (isChipsCrash() || isChipsBoard()) {
      tickChips();
      return;
    }

    // Betpanda / Blink Crash
    if (isBlinkCrash() || queryDeep('blink-launcher, .blink-crash-stage')) {
      tickBlink();
      return;
    }

    // Hubie Crash (House Games) — shadow #hist .pill
    if (isHubieCrash() || queryDeep('hubie-crash-game, #hist.hist')) {
      tickHubie();
      return;
    }

    // Tequity Originals — .past-results
    if (isTequityBoard() ||
        ((isTequityCrash() || /tequity|unoriginals-crash/i.test(location.href)) &&
         document.querySelector('.past-results'))) {
      tickTequity();
      return;
    }

    // Hollywoodbets Crash 2 (Gamevy) — dedicated path
    if (isGamevyCrashBoard() || (isGamevyCrash() && document.querySelector('.multipliers-wrapper'))) {
      tickGamevy();
      return;
    }
    // CricketX / JetX board — dedicated path, never fall through to generic scrapers
    if (isSmartSoftBoard() || (isSmartSoftHost() && document.getElementById('last100Spins'))) {
      tickSmartSoft();
      return;
    }
    // Launcher / lobby shells must stay silent
    if (isSmartSoftShell() || isHollywoodCrashLobbyShell()) return;

    if (!resultsEl || !document.body.contains(resultsEl) || readChips(resultsEl).length < 2) {
      if (resultsSelector) {
        const reFound = document.querySelector(resultsSelector);
        if (reFound && readChips(reFound).length >= 2) {
          resultsEl = reFound;
        } else {
          tryAutoDetect();
        }
      } else {
        tryAutoDetect();
      }
    }
    if (!seeded || !resultsEl) return;

    const current = readChips(resultsEl);
    if (!current || current.length < 2) return;

    const newItems = findNewRounds(current);
    if (!newItems || newItems.length === 0) return;

    const now = Date.now();
    const added = [];
    newItems.forEach(val => {
      if (pushCapturedRound(val, now)) added.push(val);
    });

    lastSnapshot = current.slice();
    if (!added.length) return;

    saveResults();
    showToast(`⚡ ${added.map(v => v.toFixed(2) + 'x').join(', ')}`, 'info');
  }

  function categorize(val) {
    if (val >= 10) return 'mega';
    if (val >= 5)  return 'high';
    if (val >= 2)  return 'mid';
    return 'low';
  }

  // ── Manual Selector (side panel Pick History only) ─
  function removeFloatingSelectorBtn() {
    document.getElementById('skt-selector-btn')?.remove();
  }

  function toggleSelector() {
    removeFloatingSelectorBtn();
    createHighlightBox();
    startWatching();
    selectorActive = !selectorActive;

    if (selectorActive) {
      document.addEventListener('mouseover', onHover);
      document.addEventListener('click', onClick, true);
      document.body.style.cursor = 'crosshair';
      showToast('👆 Click the row of coloured numbers', 'info');
    } else {
      deactivate();
    }

    forwardToFrames(selectorActive);
  }

  function deactivate() {
    selectorActive = false;
    removeFloatingSelectorBtn();
    document.removeEventListener('mouseover', onHover);
    document.removeEventListener('click', onClick, true);
    document.body.style.cursor = '';
    if (highlightBox) highlightBox.style.display = 'none';
  }

  function onHover(e) {
    if (!selectorActive) return;
    const el = e.target;
    if (!el || el.closest?.('#skt-selector-btn')) return;
    const rect = el.getBoundingClientRect();
    const chips = readChips(el);
    if (!highlightBox) return;
    if (chips.length >= 2 && rect.height <= 115) {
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

    // Look at candidates up to 5 levels up, allowing container height up to 115px
    const candidates = [
      el,
      el.parentElement,
      el.parentElement?.parentElement,
      el.parentElement?.parentElement?.parentElement,
      el.parentElement?.parentElement?.parentElement?.parentElement,
      el.parentElement?.parentElement?.parentElement?.parentElement?.parentElement
    ].filter(Boolean);

    let bestEl = el, bestCount = 0;
    for (const c of candidates) {
      const r = c.getBoundingClientRect();
      if (r.height > 115) continue; // Exclude tall page/canvas elements > 115px
      const n = readChips(c).length;
      if (n > bestCount) { bestCount = n; bestEl = c; }
    }

    if (bestCount < 2) {
      for (const c of candidates) {
        const n = readChips(c).length;
        if (n > bestCount) { bestCount = n; bestEl = c; }
      }
    }

    const chips = readChips(bestEl);
    if (chips.length < 2) {
      showToast('Too few values — click on the row of coloured numbers', 'warn');
      deactivate();
      return;
    }

    resultsEl = bestEl;
    resultsSelector = getSelector(bestEl);
    lastSnapshot = chips.slice();

    const onRight = isNewestOnRight();
    initialSeedDirection = onRight ? 'right' : 'left';
    const ordered = onRight ? chips.slice() : chips.slice().reverse();

    capturedResults = ordered.map((val, i) => ({
      value: val,
      timestamp: Date.now() - (ordered.length - 1 - i) * 2000,
      category: categorize(val)
    }));
    seeded = true;

    saveResults();
    showToast(`✅ Tracking ${chips.length} rounds. Live ON! 🚀`, 'success');
    console.log('[SKT] Picked history bar with', chips.length, 'chips:', chips, 'direction:', onRight ? 'right' : 'left');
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
    if (!document.body) return;
    let t = document.getElementById('skt-toast');
    if (t) t.remove();
    t = document.createElement('div');
    t.id = 'skt-toast'; t.className = `skt-toast skt-toast-${type}`; t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.classList.add('show'), 30);
    setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 400); }, 3000);
  }

  // ── Sky Cash (Games Global / NitroFox canvas) via MAIN-world hook ──
  function setupSkycashBridge() {
    function onSkycash(detail) {
      if (!detail || !detail.type) return;

      if (detail.type === 'HISTORY' && Array.isArray(detail.chips) && detail.chips.length >= 2) {
        const chips = detail.chips.map(Number).filter(v => !isNaN(v) && v >= 1);
        if (chips.length < 2) return;

        detectedDirection = 'left';
        initialSeedDirection = 'left';

        if (!seeded || !capturedResults.length || !historyOverlaps(chips, capturedResults)) {
          seeded = true;
          lastSnapshot = chips.slice();
          const ordered = chips.slice().reverse(); // oldest → newest for storage
          capturedResults = ordered.map((val, i) => ({
            value: val,
            timestamp: Date.now() - (ordered.length - 1 - i) * 3000,
            category: categorize(val)
          }));
          saveResults();
          showToast(`🔒 Sky Cash locked ${chips.length} rounds`, 'success');
          console.log('[SKT] Sky Cash history seed:', chips);
          return;
        }

        const newItems = findNewRounds(chips);
        if (newItems && newItems.length) {
          const now = Date.now();
          const added = [];
          newItems.forEach(val => {
            if (pushCapturedRound(val, now)) added.push(val);
          });
          lastSnapshot = chips.slice();
          if (added.length) {
            saveResults();
            showToast(`⚡ ${added.map(v => v.toFixed(2) + 'x').join(', ')}`, 'info');
          }
        } else {
          lastSnapshot = chips.slice();
        }
        return;
      }

      if (detail.type === 'ROUND' && detail.value != null) {
        const val = Number(detail.value);
        if (isNaN(val) || val < 1) return;
        if (!seeded) {
          seeded = true;
          capturedResults = [];
          lastSnapshot = [];
          detectedDirection = 'left';
          initialSeedDirection = 'left';
        }
        const now = Date.now();
        if (!pushCapturedRound(val, now)) return;
        lastSnapshot = [val].concat(lastSnapshot || []).slice(0, 40);
        saveResults();
        showToast(`⚡ ${val.toFixed(2)}x`, 'info');
      }
    }

    window.addEventListener('SKT_SKYCASH', (e) => onSkycash(e.detail || {}));
    window.addEventListener('message', (e) => {
      if (e.data && e.data.source === 'SKT_SKYCASH') onSkycash(e.data);
    });
  }

  // Inject MAIN-world Air Boss hook (backup if content_script world:MAIN missed the frame)
  function injectAirbossMainHook() {
    try {
      const href = (location.href || '').toLowerCase();
      const host = (location.hostname || '').toLowerCase();
      const path = (location.pathname || '').toLowerCase();
      const want =
        /\/airboss\//.test(path) || /\/airboss\//.test(href) ||
        /[?&](?:game|servergame)=airboss\b/.test(href) ||
        /airboss|air-boss|air_boss/.test(href) ||
        /platipusgaming\.(cloud|com)/.test(host);
      if (!want) return;
      if (document.documentElement && document.documentElement.dataset.sktAirbossInj) return;
      if (document.documentElement) document.documentElement.dataset.sktAirbossInj = '1';
      const s = document.createElement('script');
      s.src = chrome.runtime.getURL('content_airboss.js');
      s.async = false;
      (document.documentElement || document.head || document).appendChild(s);
      s.onload = () => { try { s.remove(); } catch (e) {} };
    } catch (e) {}
  }

  // Inject MAIN-world Navigator (Vegaszone/Solidicon) WS hook
  function injectNavigatorMainHook() {
    try {
      const href = (location.href || '').toLowerCase();
      const host = (location.hostname || '').toLowerCase();
      const want =
        /vegaszone\.(net|app)/.test(host) ||
        /solidicon/.test(host + ' ' + href) ||
        /gamecode=101\b/.test(href) || /[?&]game=101\b/.test(href) ||
        (/navigator/.test(href) && /hollywoodbets|vegaszone/.test(href));
      if (!want) return;
      if (document.documentElement && document.documentElement.dataset.sktNavInj) return;
      if (document.documentElement) document.documentElement.dataset.sktNavInj = '1';
      const s = document.createElement('script');
      s.src = chrome.runtime.getURL('content_navigator.js');
      s.async = false;
      (document.documentElement || document.head || document).appendChild(s);
      s.onload = () => { try { s.remove(); } catch (e) {} };
    } catch (e) {}
  }

  // ── Navigator (Vegaszone canvas) via MAIN-world Helios WS hook ──
  function setupNavigatorBridge() {
    function onNavigator(detail) {
      if (!detail || !detail.type) return;
      if (detail.type === 'BOOT') {
        console.log('[SKT] Navigator hook boot', detail.href || '');
        return;
      }

      if (detail.type === 'HISTORY' && Array.isArray(detail.chips) && detail.chips.length >= 2) {
        const chips = detail.chips.map(Number).filter(v => !isNaN(v) && v >= 1);
        if (chips.length < 2) return;

        detectedDirection = 'left';
        initialSeedDirection = 'left';

        if (!seeded || !capturedResults.length || !historyOverlaps(chips, capturedResults)) {
          seeded = true;
          lastSnapshot = chips.slice();
          const ordered = chips.slice().reverse();
          capturedResults = ordered.map((val, i) => ({
            value: val,
            timestamp: Date.now() - (ordered.length - 1 - i) * 3000,
            category: categorize(val)
          }));
          saveResults('navigator');
          showToast(`🔒 Navigator locked ${chips.length} rounds`, 'success');
          console.log('[SKT] Navigator history seed:', chips);
          return;
        }

        const newItems = findNewRounds(chips);
        if (newItems && newItems.length) {
          const now = Date.now();
          const added = [];
          newItems.forEach(val => {
            if (pushCapturedRound(val, now)) added.push(val);
          });
          lastSnapshot = chips.slice();
          if (added.length) {
            saveResults('navigator');
            showToast(`⚡ ${added.map(v => v.toFixed(2) + 'x').join(', ')}`, 'info');
          }
        } else {
          lastSnapshot = chips.slice();
        }
        return;
      }

      if (detail.type === 'ROUND' && detail.value != null) {
        const val = Number(detail.value);
        if (isNaN(val) || val < 1) return;
        if (!seeded) {
          seeded = true;
          capturedResults = [];
          lastSnapshot = [];
          detectedDirection = 'left';
          initialSeedDirection = 'left';
        }
        const now = Date.now();
        if (!pushCapturedRound(val, now)) return;
        lastSnapshot = [val].concat((lastSnapshot || []).filter(v => Math.abs(v - val) >= 0.005)).slice(0, 40);
        saveResults('navigator');
        showToast(`⚡ ${val.toFixed(2)}x`, 'info');
      }
    }

    window.addEventListener('SKT_NAVIGATOR', (e) => onNavigator(e.detail || {}));
    window.addEventListener('message', (e) => {
      if (e.data && e.data.source === 'SKT_NAVIGATOR') onNavigator(e.data);
    });

    // DOM attribute bridge from MAIN world (postMessage can be flaky across worlds)
    try {
      const root = document.documentElement;
      if (root) {
        const mo = new MutationObserver(() => {
          try {
            const raw = root.getAttribute('data-skt-nav');
            if (!raw) return;
            const detail = JSON.parse(raw);
            if (detail && detail.type) onNavigator(detail);
          } catch (e) {}
        });
        mo.observe(root, { attributes: true, attributeFilter: ['data-skt-nav'] });
      }
    } catch (e) {}
  }

  // ── Platipus Air Boss (canvas) via MAIN-world WS/Init hook ──
  function setupAirbossBridge() {
    function onAirboss(detail) {
      if (!detail || !detail.type) return;
      if (detail.type === 'BOOT') {
        console.log('[SKT] Air Boss hook boot', detail.href || '');
        return;
      }

      if (detail.type === 'HISTORY' && Array.isArray(detail.chips) && detail.chips.length >= 2) {
        const chips = detail.chips.map(Number).filter(v => !isNaN(v) && v >= 1);
        if (chips.length < 2) return;

        detectedDirection = 'left';
        initialSeedDirection = 'left';

        if (!seeded || !capturedResults.length || !historyOverlaps(chips, capturedResults)) {
          seeded = true;
          lastSnapshot = chips.slice();
          const ordered = chips.slice().reverse(); // oldest → newest for storage
          capturedResults = ordered.map((val, i) => ({
            value: val,
            timestamp: Date.now() - (ordered.length - 1 - i) * 3000,
            category: categorize(val)
          }));
          saveResults();
          showToast(`🔒 Air Boss locked ${chips.length} rounds`, 'success');
          console.log('[SKT] Air Boss history seed:', chips);
          return;
        }

        const newItems = findNewRounds(chips);
        if (newItems && newItems.length) {
          const now = Date.now();
          const added = [];
          newItems.forEach(val => {
            if (pushCapturedRound(val, now)) added.push(val);
          });
          lastSnapshot = chips.slice();
          if (added.length) {
            saveResults();
            showToast(`⚡ ${added.map(v => v.toFixed(2) + 'x').join(', ')}`, 'info');
          }
        } else {
          lastSnapshot = chips.slice();
        }
        return;
      }

      if (detail.type === 'ROUND' && detail.value != null) {
        const val = Number(detail.value);
        if (isNaN(val) || val < 1) return;
        if (!seeded) {
          seeded = true;
          capturedResults = [];
          lastSnapshot = [];
          detectedDirection = 'left';
          initialSeedDirection = 'left';
        }
        const now = Date.now();
        if (!pushCapturedRound(val, now)) return;
        lastSnapshot = [val].concat(lastSnapshot || []).slice(0, 40);
        saveResults();
        showToast(`⚡ ${val.toFixed(2)}x`, 'info');
      }
    }

    window.addEventListener('SKT_AIRBOSS', (e) => onAirboss(e.detail || {}));
    window.addEventListener('message', (e) => {
      if (e.data && e.data.source === 'SKT_AIRBOSS') onAirboss(e.data);
    });
  }

  // ── BGaming Top Eagle (canvas) via MAIN-world cable hook ──
  function setupBgamingBridge() {
    function onBgaming(detail) {
      if (!detail || !detail.type) return;

      if (detail.type === 'HISTORY' && Array.isArray(detail.chips) && detail.chips.length >= 2) {
        const chips = detail.chips.map(Number).filter(v => !isNaN(v) && v >= 1);
        if (chips.length < 2) return;

        // chips are newest-first from CrashGames::GameChannel
        detectedDirection = 'left';
        initialSeedDirection = 'left';

        if (!seeded || !capturedResults.length || !historyOverlaps(chips, capturedResults)) {
          seeded = true;
          lastSnapshot = chips.slice();
          const ordered = chips.slice().reverse(); // oldest → newest for storage
          capturedResults = ordered.map((val, i) => ({
            value: val,
            timestamp: Date.now() - (ordered.length - 1 - i) * 3000,
            category: categorize(val)
          }));
          saveResults();
          showToast(`🔒 Top Eagle locked ${chips.length} rounds`, 'success');
          console.log('[SKT] BGaming history seed:', chips);
          return;
        }

        // Progressive: newest prepended on the left
        const newItems = findNewRounds(chips);
        if (newItems && newItems.length) {
          const now = Date.now();
          const added = [];
          newItems.forEach(val => {
            if (pushCapturedRound(val, now)) added.push(val);
          });
          lastSnapshot = chips.slice();
          if (added.length) {
            saveResults();
            showToast(`⚡ ${added.map(v => v.toFixed(2) + 'x').join(', ')}`, 'info');
          }
        } else {
          lastSnapshot = chips.slice();
        }
        return;
      }

      if (detail.type === 'ROUND' && detail.value != null) {
        const val = Number(detail.value);
        if (isNaN(val) || val < 1) return;
        if (!seeded) {
          seeded = true;
          capturedResults = [];
          lastSnapshot = [];
          detectedDirection = 'left';
          initialSeedDirection = 'left';
        }
        const now = Date.now();
        if (!pushCapturedRound(val, now)) return;
        lastSnapshot = [val].concat(lastSnapshot || []).slice(0, 40);
        saveResults();
        showToast(`⚡ ${val.toFixed(2)}x`, 'info');
      }
    }

    window.addEventListener('SKT_BGAMING', (e) => onBgaming(e.detail || {}));
    window.addEventListener('message', (e) => {
      if (e.data && e.data.source === 'SKT_BGAMING') onBgaming(e.data);
    });
  }

  // ── Cross-Frame Messaging ─────────────────────────
  function setupFrameMessaging() {
    window.addEventListener('message', e => {
      if (e.data?.type === 'SKT_TOGGLE_SELECTOR') {
        if (e.data.active !== selectorActive) toggleSelector();
      }
    });
  }

  function forwardToFrames(active) {
    function broadcast(win) {
      if (!win) return;
      try {
        win.postMessage({ type: 'SKT_TOGGLE_SELECTOR', active }, '*');
      } catch (e) {}
      try {
        for (let i = 0; i < win.frames.length; i++) {
          broadcast(win.frames[i]);
        }
      } catch (e) {}
    }
    broadcast(window);
  }

  // ── Extension Messages ────────────────────────────
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.type === 'GET_RESULTS')     sendResponse({ data: capturedResults });
    else if (msg.type === 'FORCE_SCAN') { tick(); sendResponse({ data: capturedResults }); }
    else if (msg.type === 'CLEAR_RESULTS') {
      capturedResults = []; lastSnapshot = []; seeded = false; resultsEl = null; resultsSelector = null; detectedDirection = null; initialSeedDirection = null;
      chrome.storage.local.set({ skywardResults: [], sktSeeded: false, sktSnapshot: [] });
      chrome.runtime.sendMessage({ type: 'RESULTS_UPDATED', data: [] }).catch(() => {});
    }
    else if (msg.type === 'FLIP_RESULTS') {
      capturedResults.reverse();
      detectedDirection = (detectedDirection === 'left') ? 'right' : 'left';
      initialSeedDirection = detectedDirection;
      saveResults();
    }
    else if (msg.type === 'TOGGLE_SELECTOR') {
      toggleSelector();
    }
    return true;
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
