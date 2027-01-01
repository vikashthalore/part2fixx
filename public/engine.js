/* ============================================================
   CATCH ENGINE v4.3 — zero-reflow ultra-fast DOM runtime
   ============================================================ */
(function () {
  'use strict';

  /* ---------- double-start guard ---------- */
  if (window.__CatchEngineActive) {
    var h0 = document.getElementById('ce-hud');
    if (h0) {
      h0.style.boxShadow = '0 0 0 3px rgba(245,158,11,.9)';
      var st0 = document.getElementById('ce-status');
      if (st0) { st0.textContent = 'ALREADY RUNNING'; st0.style.color = '#fbbf24'; }
      setTimeout(function () {
        h0.style.boxShadow = '';
        if (st0 && window.__CatchEngineActive) {
          st0.textContent = 'HUNTING ORDERS\u2026'; st0.style.color = '';
        }
      }, 900);
    }
    return;
  }
  window.__CatchEngineActive = true;

  /* ---------- legacy cleanup ---------- */
  try {
    if (window.__autoAccept5000) clearInterval(window.__autoAccept5000);
    if (window.__a1500mo) window.__a1500mo.disconnect();
    if (window.__aaRun) clearInterval(window.__aaRun);
    if (window.__aaMo) window.__aaMo.disconnect();
    var oldHud = document.getElementById('__aa_hud');
    if (oldHud) oldHud.remove();
  } catch (e) {}

  /* ---------- config from script URL + optional window.__AA_META__ ---------- */
  var scriptEl = document.currentScript;
  if (!scriptEl) {
    var allScripts = document.getElementsByTagName('script');
    for (var si = allScripts.length - 1; si >= 0; si--) {
      if (allScripts[si].src && allScripts[si].src.indexOf('engine.js') !== -1) {
        scriptEl = allScripts[si]; break;
      }
    }
  }
  var srcUrl = (scriptEl && scriptEl.src) || '';
  function qp(name) {
    var m = srcUrl.match(new RegExp('[?&]' + name + '=([^&]*)'));
    return m ? decodeURIComponent(m[1]) : null;
  }

  var meta = (window.__AA_META__ && typeof window.__AA_META__ === 'object') ? window.__AA_META__ : {};
  var cfg = {
    min: 5000,
    max: null,
    lid: qp('lid') || meta.id || 'default',
    exp: null,
    cap24h: null
  };

  try {
    var pMin = parseInt(qp('min'), 10);
    if (!isNaN(pMin) && pMin >= 0) cfg.min = pMin;
    var pMaxRaw = qp('max');
    if (pMaxRaw !== null && pMaxRaw !== '') {
      var pMax = parseInt(pMaxRaw, 10);
      if (!isNaN(pMax) && pMax >= cfg.min) cfg.max = pMax;
    }
    var expRaw = qp('exp') || meta.exp;
    if (expRaw) {
      var expNum = Number(expRaw);
      if (Number.isFinite(expNum) && expNum > 0) cfg.exp = expNum;
    }
    var capRaw = qp('cap24h') || meta.cap24h;
    if (capRaw) {
      var capNum = parseInt(String(capRaw), 10);
      if (Number.isFinite(capNum) && capNum > 0) cfg.cap24h = capNum;
    }
  } catch (e) {}

  /* ---------- optional one-shot override from bookmarklet prompt ---------- */
  try {
    var ov = window.__CE_OVERRIDE__;
    if (ov && typeof ov === 'object') {
      if (typeof ov.min === 'number' && isFinite(ov.min) && ov.min > 0) {
        cfg.min = Math.floor(ov.min);
        if (ov.max === null) {
          cfg.max = null;
        } else if (typeof ov.max === 'number' && isFinite(ov.max) && ov.max >= cfg.min) {
          cfg.max = Math.floor(ov.max);
        }
      }
    }
  } catch (e) {}
  try { delete window.__CE_OVERRIDE__; } catch (e) {}

  /* ---------- boot splash cleanup ---------- */
  try { var bootEl = document.getElementById('ce-boot'); if (bootEl) bootEl.remove(); } catch (e) {}

  /* ---------- instant confirm ---------- */
  try { window.confirm = function () { return true; }; } catch (e) {}

  /* ---------- helpers ---------- */
  var DAY_MS = 24 * 60 * 60 * 1000;
  var CAP_KEY = 'ce_cap24h_' + cfg.lid;
  var clickTimestamps = [];
  var dirtyCapSave = false;

  function loadClicks24h() {
    var cutoff = Date.now() - DAY_MS;
    try {
      var raw = localStorage.getItem(CAP_KEY);
      if (raw) {
        var arr = JSON.parse(raw);
        if (Array.isArray(arr)) {
          clickTimestamps = arr.filter(function (t) { return typeof t === 'number' && t > cutoff; });
          return;
        }
      }
    } catch (e) {}
    clickTimestamps = [];
  }

  function flushClicks24h() {
    if (!dirtyCapSave) return;
    dirtyCapSave = false;
    try {
      localStorage.setItem(CAP_KEY, JSON.stringify(clickTimestamps));
    } catch (e) {}
  }

  function isExpired() {
    return cfg.exp !== null && Date.now() > cfg.exp;
  }

  function remaining24h() {
    if (cfg.cap24h === null) return Infinity;
    var cutoff = Date.now() - DAY_MS;
    while (clickTimestamps.length && clickTimestamps[0] <= cutoff) {
      clickTimestamps.shift();
    }
    return Math.max(0, cfg.cap24h - clickTimestamps.length);
  }

  function recordClick24h() {
    if (cfg.cap24h === null) return;
    clickTimestamps.push(Date.now());
    dirtyCapSave = true;
  }

  loadClicks24h();

  function fmt(n) { try { return n.toLocaleString('en-IN'); } catch (e) { return String(n); } }
  function tc(e) { try { return (e.textContent || e.value || '') + ''; } catch (e2) { return ''; } }
  function now() { return (window.performance && performance.now) ? performance.now() : Date.now(); }

  var RE_AMT_1 = /(?:\u20b9|INR|Rs\.?)\s*([\d][\d.,]{0,11})/i;
  var RE_AMT_2 = /([\d][\d\s.,]{0,11})\s*(?:\u20b9|INR|Rs\.?)/i;
  var RE_ACCEPT = /accept/;
  var RE_PROC = /processing/;
  var RE_ACCEPT_START = /^accept\b/;
  var RE_MODAL_OK = /accept|confirm|continue|process|yes|ok\b|proceed|approve/;
  var RE_MODAL_NO = /cancel|close|decline|later|dismiss/;

  function num(t) {
    var s = String(t).replace(/\u00a0/g, ' ');
    var m = s.match(RE_AMT_1) || s.match(RE_AMT_2);
    if (!m) return -1;
    var d = m[1].replace(/\s/g, '');
    var lc = d.lastIndexOf(','), ld = d.lastIndexOf('.');
    if (lc > -1 && ld > -1) d = (lc > ld) ? d.replace(/\./g, '').replace(/,/g, '.') : d.replace(/,/g, '');
    else if (lc > -1) {
      var parts = d.split(',');
      d = (parts[parts.length - 1].length === 2) ? d.replace(/,/g, '.') : d.replace(/,/g, '');
    }
    var v = parseFloat(d);
    return isNaN(v) ? -1 : v;
  }

  function parseRangeInput(raw) {
    if (raw === null) return null;
    var t = String(raw).toLowerCase().replace(/[,\s\u20b9inr]/g, '').trim();
    if (!t) return null;
    var hasPlus = /\+$/.test(t);
    t = t.replace(/\+$/, '');
    var parts = t.split('-');
    var parseV = function (x) {
      var m = x.match(/^(\d+(?:\.\d+)?)(k)?$/);
      if (!m) return null;
      var n = parseFloat(m[1]);
      if (!isFinite(n) || n <= 0) return null;
      return m[2] ? Math.round(n * 1000) : Math.round(n);
    };
    var nMin = parseV(parts[0] || '');
    if (nMin === null) return null;
    var nMax = (hasPlus || parts.length < 2 || !parts[1]) ? null : parseV(parts[1]);
    if (nMax !== null && nMax < nMin) return null;
    return { min: nMin, max: nMax };
  }

  function formatRangeText() {
    return cfg.max === null
      ? '\u20b9' + fmt(cfg.min) + ' \u2191 unlimited'
      : '\u20b9' + fmt(cfg.min) + ' \u2013 \u20b9' + fmt(cfg.max);
  }

  function inRange(a) {
    if (a < 0) return false;
    if (cfg.max === null) return a >= cfg.min;
    return a >= cfg.min && a <= cfg.max;
  }

  function visible(el) {
    if (!el || el.disabled) return false;
    if (el.getAttribute && el.getAttribute('aria-disabled') === 'true') return false;
    var r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  function labelOf(el) {
    return tc(el).replace(/\s+/g, ' ').trim().toLowerCase();
  }

  function isAcceptBtn(el) {
    var t = labelOf(el);
    if (!t) return false;
    if (t.indexOf('cookie') !== -1 || t.indexOf('consent') !== -1 || t.indexOf('privacy') !== -1) return false;
    return (RE_ACCEPT.test(t) && RE_PROC.test(t)) || RE_ACCEPT_START.test(t);
  }

  /* textContent-only parent lookup (depth 12) to avoid innerText layout flushes */
  function amountFor(btn) {
    var p = btn.parentElement;
    for (var i = 0; i < 12 && p && p !== document.body; i++) {
      var a = num(tc(p));
      if (a >= 0) return a;
      p = p.parentElement;
    }
    return -1;
  }

  /* ultra-fast click path */
  function fireClick(el) {
    try {
      if (typeof el.click === 'function') {
        el.click();
        return;
      }
    } catch (e) {}
    var r = el.getBoundingClientRect();
    var o = {
      bubbles: true, cancelable: true, view: window,
      clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, button: 0
    };
    var seq = ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'];
    for (var i = 0; i < seq.length; i++) {
      var t = seq[i];
      var C = (t.indexOf('pointer') === 0 && typeof PointerEvent === 'function') ? PointerEvent : MouseEvent;
      try { el.dispatchEvent(new C(t, o)); } catch (e2) {}
    }
  }

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  /* ---------- state ---------- */
  var running = true;
  var accepted = 0;
  var lastMs = null;
  var logs = [];
  var processed = new WeakSet();
  var modalBursting = new WeakSet();
  var activeBurstTimers = new Set();
  var hud = null;
  var els = {};
  var mo = null;
  var pollTimer = null;
  var flashTimer = null;
  var hudSyncQueued = false;

  var SELECTOR = 'button,a,[role="button"],input[type="button"],input[type="submit"]';
  var MODAL_SEL = '[role="dialog"],[role="alertdialog"],[class*="modal"],[class*="popup"],[class*="dialog"],[class*="confirm"],[class*="swal"]';

  var scheduleMicro = typeof queueMicrotask === 'function'
    ? queueMicrotask
    : function (fn) { Promise.resolve().then(fn); };

  function clearBurstTimers() {
    activeBurstTimers.forEach(function (id) { clearTimeout(id); });
    activeBurstTimers.clear();
  }

  function blockEngine(reason) {
    running = false;
    clearBurstTimers();
    if (mo) mo.disconnect();
    flushClicks24h();
    if (hud) hud.classList.add('stopped');
    if (els.status) {
      els.status.textContent = reason;
      els.status.style.color = '#f87171';
    }
    if (els.stop) els.stop.textContent = 'LOCKED';
  }

  function pushLog(line) {
    logs.unshift(new Date().toLocaleTimeString() + '  ' + line);
    if (logs.length > 4) logs.pop();
  }

  function renderLog() {
    if (!els.log) return;
    var frag = document.createDocumentFragment();
    for (var i = 0; i < logs.length; i++) {
      var d = document.createElement('div');
      d.textContent = logs[i];
      frag.appendChild(d);
    }
    els.log.replaceChildren(frag);
  }

  function flash(msg) {
    if (!els.status) return;
    els.status.textContent = msg;
    if (flashTimer) clearTimeout(flashTimer);
    flashTimer = setTimeout(function () {
      if (running && els.status) els.status.textContent = 'HUNTING ORDERS\u2026';
    }, 700);
  }

  function syncHudAsync(amt, ms) {
    if (hudSyncQueued) return;
    hudSyncQueued = true;
    scheduleMicro(function () {
      hudSyncQueued = false;
      if (els.accepted) els.accepted.textContent = String(accepted);
      if (els.react) els.react.textContent = String(ms);
      if (els.cap) els.cap.textContent = String(remaining24h());
      pushLog('+ \u20b9' + fmt(amt) + '  (' + ms + 'ms)');
      renderLog();
      flash('CAUGHT \u20b9' + fmt(amt));
    });
  }

  function tryCatchButton(el) {
    if (!running || processed.has(el)) return false;
    if (hud && hud.contains(el)) return false;
    if (!isAcceptBtn(el)) { processed.add(el); return false; }
    if (!visible(el)) return false;
    var amt = amountFor(el);
    if (amt < 0 || !inRange(amt)) { processed.add(el); return false; }
    if (isExpired()) { blockEngine('LINK EXPIRED'); return false; }
    if (remaining24h() <= 0) { blockEngine('24H CAP REACHED'); return false; }

    processed.add(el);
    var c0 = now();
    fireClick(el);
    lastMs = Math.max(1, Math.round(now() - c0));
    accepted++;
    recordClick24h();
    syncHudAsync(amt, lastMs);
    return true;
  }

  /* ---------- CORE SCAN ---------- */
  function scan() {
    if (!running) return;
    if (isExpired()) { blockEngine('LINK EXPIRED'); return; }
    if (remaining24h() <= 0) { blockEngine('24H CAP REACHED'); return; }

    try {
      var nodes = document.querySelectorAll(SELECTOR);
      for (var i = 0; i < nodes.length; i++) {
        if (!running) break;
        tryCatchButton(nodes[i]);
      }
    } catch (e) {}
    flushClicks24h();
  }

  function isModalStillOpen(dlgEl) {
    if (!dlgEl || !document.contains(dlgEl)) return false;
    if (dlgEl.getAttribute('aria-hidden') === 'true') return false;
    var r = dlgEl.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return false;
    var cs = window.getComputedStyle ? getComputedStyle(dlgEl) : null;
    if (cs && (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity || '1') === 0)) {
      return false;
    }
    return true;
  }

  function isModalAcceptReady(btn, dlgEl) {
    if (!btn || !document.contains(btn)) return false;
    if (!visible(btn) || !isModalStillOpen(dlgEl)) return false;
    var cs = window.getComputedStyle ? getComputedStyle(btn) : null;
    if (cs && cs.pointerEvents === 'none') return false;
    var t = (labelOf(btn) || (btn.getAttribute && btn.getAttribute('aria-label')) || '').toLowerCase();
    if (!t) return false;
    return (RE_MODAL_OK.test(t) || /\bsubmit\b/.test(t)) && !RE_MODAL_NO.test(t);
  }

  function burstModalClick(btn, dlgEl) {
    if (modalBursting.has(btn)) return;
    modalBursting.add(btn);
    processed.add(btn);

    var t0 = now();
    var windowMs = 120;
    var done = false;
    var timers = [];

    var cleanup = function () {
      done = true;
      for (var i = 0; i < timers.length; i++) {
        clearTimeout(timers[i]);
        activeBurstTimers.delete(timers[i]);
      }
      timers.length = 0;
    };

    var attempt = function () {
      if (done) return;
      if (!running || isExpired() || remaining24h() <= 0 || (now() - t0) > windowMs || !isModalAcceptReady(btn, dlgEl)) {
        cleanup();
        return;
      }
      fireClick(btn);
    };

    attempt();
    var delays = [12, 30, 55, 85, 115];
    for (var i = 0; i < delays.length; i++) {
      var id = setTimeout(attempt, delays[i]);
      timers.push(id);
      activeBurstTimers.add(id);
    }
    var stopId = setTimeout(cleanup, windowMs + 10);
    timers.push(stopId);
    activeBurstTimers.add(stopId);
  }

  function scanModalNode(d) {
    if (!running || !d || d.nodeType !== 1) return false;
    if (hud && hud.contains(d)) return false;
    if (!isModalStillOpen(d)) return false;
    var btns = d.querySelectorAll(SELECTOR);
    for (var j = 0; j < btns.length; j++) {
      var b = btns[j];
      if (processed.has(b) || modalBursting.has(b) || (hud && hud.contains(b))) continue;
      if (isModalAcceptReady(b, d)) {
        burstModalClick(b, d);
        return true;
      }
    }
    return false;
  }

  function modalPass() {
    if (!running || isExpired() || remaining24h() <= 0) return;
    try {
      var dlg = document.querySelectorAll(MODAL_SEL);
      for (var i = 0; i < dlg.length; i++) {
        if (scanModalNode(dlg[i])) return;
      }
    } catch (e) {}
  }

  /* ---------- ZERO-rAF TARGETED OBSERVER ---------- */
  var microQueued = false;

  function queueFallbackScan() {
    if (microQueued || !running) return;
    microQueued = true;
    scheduleMicro(function () {
      microQueued = false;
      if (!running) return;
      scan();
      modalPass();
    });
  }

  function onMutations(mutations) {
    if (!running) return;
    var needFallback = false;
    for (var i = 0; i < mutations.length; i++) {
      var added = mutations[i].addedNodes;
      if (!added || !added.length) continue;
      for (var j = 0; j < added.length; j++) {
        var n = added[j];
        if (!n || n.nodeType !== 1) continue;
        if (hud && hud.contains(n)) continue;
        try {
          if (n.matches && n.matches(SELECTOR)) {
            tryCatchButton(n);
          } else if (n.querySelectorAll) {
            var btns = n.querySelectorAll(SELECTOR);
            for (var b = 0; b < btns.length; b++) tryCatchButton(btns[b]);
          }
          if (n.matches && n.matches(MODAL_SEL)) {
            scanModalNode(n);
          } else if (n.querySelectorAll) {
            var subDlg = n.querySelectorAll(MODAL_SEL);
            for (var k = 0; k < subDlg.length; k++) {
              if (scanModalNode(subDlg[k])) break;
            }
          }
        } catch (e) {
          needFallback = true;
        }
      }
    }
    flushClicks24h();
    if (needFallback) queueFallbackScan();
  }

  function startObserver() {
    if (mo) mo.disconnect();
    mo = new MutationObserver(onMutations);
    mo.observe(document.body || document.documentElement, { childList: true, subtree: true });
  }

  pollTimer = setInterval(function () { if (running) { scan(); modalPass(); } }, 350);
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && running) { scan(); modalPass(); }
  });
  window.addEventListener('pagehide', flushClicks24h);

  /* ---------- HUD ---------- */
  var CSS = [
    '#ce-hud{position:fixed;top:14px;right:14px;z-index:2147483647;width:256px;background:rgba(3,15,10,.94);color:#e7fff3;border:1px solid rgba(16,185,129,.45);border-radius:14px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;box-shadow:0 10px 34px rgba(0,0,0,.55);user-select:none;overflow:hidden}',
    '#ce-head{display:flex;align-items:center;gap:7px;padding:9px 12px;cursor:move;background:rgba(16,185,129,.10);border-bottom:1px solid rgba(16,185,129,.25);touch-action:none}',
    '#ce-dot{width:8px;height:8px;border-radius:50%;background:#10b981;box-shadow:0 0 8px #10b981}',
    '#ce-title{font-weight:700;letter-spacing:.12em;font-size:11px}',
    '#ce-ver{font-size:9px;color:#34d399;border:1px solid rgba(52,211,153,.4);border-radius:4px;padding:1px 4px}',
    '#ce-hide{margin-left:auto;all:unset;cursor:pointer;color:#9fb8ab;font-size:14px;padding:0 4px}',
    '#ce-body{padding:10px 12px 12px}',
    '#ce-status{font-weight:700;font-size:12px;color:#34d399;margin-bottom:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#ce-range{font-size:10px;color:#9fb8ab;margin-bottom:9px}',
    '#ce-stats{display:flex;gap:6px;margin-bottom:9px}',
    '#ce-stats>div{flex:1;text-align:center;background:rgba(16,185,129,.08);border:1px solid rgba(16,185,129,.2);border-radius:8px;padding:6px 2px}',
    '#ce-stats b{display:block;font-size:13px;color:#a7f3d0}',
    '#ce-stats span{font-size:8px;color:#7ea393}',
    '#ce-log{min-height:46px;max-height:68px;overflow:hidden;font-size:10px;line-height:1.7;color:#8fd9b6;background:rgba(0,0,0,.28);border-radius:8px;padding:5px 8px;margin-bottom:9px}',
    '#ce-actions{display:flex;gap:7px}',
    '#ce-range-btn{all:unset;cursor:pointer;text-align:center;background:rgba(16,185,129,.18);color:#a7f3d0;border:1px solid rgba(16,185,129,.4);border-radius:8px;padding:7px 10px;font-size:10px;font-weight:700}',
    '#ce-stop{all:unset;cursor:pointer;flex:1;text-align:center;background:#ef4444;color:#fff;border-radius:8px;padding:7px 0;font-size:10px;font-weight:700}',
    '#ce-hud.stopped #ce-stop{background:#6b7280}'
  ].join('');

  function enableDrag(headEl, boxEl) {
    if (!headEl || !boxEl) return;
    var dragging = false;
    var startX = 0, startY = 0, origLeft = 0, origTop = 0;

    headEl.addEventListener('pointerdown', function (e) {
      if (e.target && e.target.id === 'ce-hide') return;
      var r = boxEl.getBoundingClientRect();
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
      origLeft = r.left;
      origTop = r.top;
      boxEl.style.left = origLeft + 'px';
      boxEl.style.top = origTop + 'px';
      boxEl.style.right = 'auto';
      try { headEl.setPointerCapture(e.pointerId); } catch (err) {}
    });

    headEl.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var nx = origLeft + (e.clientX - startX);
      var ny = origTop + (e.clientY - startY);
      boxEl.style.left = Math.max(4, Math.min(window.innerWidth - boxEl.offsetWidth - 4, nx)) + 'px';
      boxEl.style.top = Math.max(4, Math.min(window.innerHeight - boxEl.offsetHeight - 4, ny)) + 'px';
    });

    function stopDrag() { dragging = false; }
    headEl.addEventListener('pointerup', stopDrag);
    headEl.addEventListener('pointercancel', stopDrag);
  }

  function buildHUD() {
    var style = document.createElement('style');
    style.id = 'ce-style';
    style.textContent = CSS;
    document.head.appendChild(style);

    hud = document.createElement('div');
    hud.id = 'ce-hud';
    hud.innerHTML =
      '<div id="ce-head">' +
        '<span id="ce-dot"></span>' +
        '<span id="ce-title">CATCH ENGINE</span>' +
        '<span id="ce-ver">v4.3</span>' +
        '<button id="ce-hide" title="Minimize">\u2013</button>' +
      '</div>' +
      '<div id="ce-body">' +
        '<div id="ce-status">HUNTING ORDERS\u2026</div>' +
        '<div id="ce-range">RANGE ' + esc(formatRangeText()) + '</div>' +
        '<div id="ce-stats">' +
          '<div><b id="ce-accepted">0</b><span>ACCEPTED</span></div>' +
          '<div><b id="ce-cap">' + (cfg.cap24h === null ? '\u221e' : String(remaining24h())) + '</b><span>24H LEFT</span></div>' +
          '<div><b id="ce-react">\u2014</b><span>REACT ms</span></div>' +
        '</div>' +
        '<div id="ce-log"></div>' +
        '<div id="ce-actions">' +
          '<button id="ce-range-btn" title="Change price range">RANGE</button>' +
          '<button id="ce-stop">STOP</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(hud);

    els.status = document.getElementById('ce-status');
    els.range = document.getElementById('ce-range');
    els.accepted = document.getElementById('ce-accepted');
    els.cap = document.getElementById('ce-cap');
    els.react = document.getElementById('ce-react');
    els.log = document.getElementById('ce-log');
    els.rangeBtn = document.getElementById('ce-range-btn');
    els.stop = document.getElementById('ce-stop');
    els.hide = document.getElementById('ce-hide');
    els.head = document.getElementById('ce-head');

    enableDrag(els.head, hud);

    function openRangeModal(onApply) {
      var old = document.getElementById('ce-range-modal');
      if (old) old.remove();

      var wrap = document.createElement('div');
      wrap.id = 'ce-range-modal';
      wrap.style.cssText =
        'position:fixed;inset:0;z-index:2147483647;background:rgba(0,0,0,.65);' +
        'display:flex;align-items:center;justify-content:center;font-family:system-ui,sans-serif;';

      wrap.innerHTML =
        '<div style="width:300px;background:#04160d;color:#e7fff3;border:1px solid #10b981;' +
        'border-radius:14px;padding:16px;box-shadow:0 16px 48px rgba(0,0,0,.7)">' +
          '<div style="font-weight:700;font-size:13px;margin-bottom:10px;color:#34d399">SET RANGE</div>' +
          '<label style="display:block;font-size:11px;color:#9fb8ab;margin-bottom:4px">MIN (e.g. 10k or 10000)</label>' +
          '<input id="ce-m-min" value="' + esc(String(cfg.min)) + '" ' +
          'style="width:100%;box-sizing:border-box;padding:8px 10px;margin-bottom:10px;border-radius:8px;' +
          'border:1px solid rgba(16,185,129,.45);background:#020c08;color:#e7fff3;font-size:13px;">' +
          '<label style="display:block;font-size:11px;color:#9fb8ab;margin-bottom:4px">MAX (blank = unlimited)</label>' +
          '<input id="ce-m-max" value="' + esc(cfg.max === null ? '' : String(cfg.max)) + '" placeholder="unlimited" ' +
          'style="width:100%;box-sizing:border-box;padding:8px 10px;margin-bottom:12px;border-radius:8px;' +
          'border:1px solid rgba(16,185,129,.45);background:#020c08;color:#e7fff3;font-size:13px;">' +
          '<div style="display:flex;gap:8px;">' +
            '<button id="ce-m-ok" style="flex:1;cursor:pointer;padding:8px;border:0;border-radius:8px;' +
            'background:#10b981;color:#03150e;font-weight:700;font-size:12px;">APPLY</button>' +
            '<button id="ce-m-cancel" style="cursor:pointer;padding:8px 12px;border:1px solid rgba(255,255,255,.2);' +
            'border-radius:8px;background:transparent;color:#cbd5e1;font-size:12px;">CANCEL</button>' +
          '</div>' +
        '</div>';

      document.body.appendChild(wrap);

      var inMin = document.getElementById('ce-m-min');
      var inMax = document.getElementById('ce-m-max');
      var btnOk = document.getElementById('ce-m-ok');
      var btnCancel = document.getElementById('ce-m-cancel');

      function close() { wrap.remove(); }

      function submitRange() {
        var parsedMin = parseRangeInput(inMin.value);
        if (!parsedMin) { inMin.focus(); return; }
        var maxTrim = String(inMax.value || '').trim();
        var nextMax = null;
        if (maxTrim) {
          var parsedMax = parseRangeInput(maxTrim);
          if (!parsedMax || parsedMax.min < parsedMin.min) { inMax.focus(); return; }
          nextMax = parsedMax.min;
        }
        close();
        onApply({ min: parsedMin.min, max: nextMax });
      }

      btnCancel.addEventListener('click', close);
      btnOk.addEventListener('click', submitRange);
      [inMin, inMax].forEach(function (inp) {
        if (inp) inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') submitRange(); });
      });

      inMin.focus();
    }

    if (els.rangeBtn) {
      els.rangeBtn.addEventListener('click', function () {
        if (isExpired()) { blockEngine('LINK EXPIRED'); return; }
        openRangeModal(function (parsed) {
          cfg.min = parsed.min;
          cfg.max = parsed.max;
          processed = new WeakSet();
          if (els.range) els.range.textContent = 'RANGE ' + formatRangeText();
          flash('RANGE ' + (cfg.max === null ? (cfg.min + '+') : (cfg.min + '-' + cfg.max)));
          if (running) { scan(); modalPass(); }
        });
      });
    }

    els.stop.addEventListener('click', function () {
      if (isExpired()) { blockEngine('LINK EXPIRED'); return; }
      if (remaining24h() <= 0) { blockEngine('24H CAP REACHED'); return; }
      running = !running;
      if (running) {
        startObserver();
        hud.classList.remove('stopped');
        els.status.textContent = 'HUNTING ORDERS\u2026';
        els.stop.textContent = 'STOP';
        scan(); modalPass();
      } else {
        clearBurstTimers();
        if (mo) mo.disconnect();
        flushClicks24h();
        hud.classList.add('stopped');
        els.status.textContent = 'ENGINE STOPPED';
        els.stop.textContent = 'START';
      }
    });

    els.hide.addEventListener('click', function () {
      var body = document.getElementById('ce-body');
      var hidden = body.style.display === 'none';
      body.style.display = hidden ? '' : 'none';
      els.hide.textContent = hidden ? '\u2013' : '+';
    });
  }

  window.CatchEngineOFF = function () {
    running = false;
    clearBurstTimers();
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    if (mo) mo.disconnect();
    flushClicks24h();
    try { if (hud) hud.remove(); } catch (e) {}
    var st = document.getElementById('ce-style');
    if (st) st.remove();
    window.__CatchEngineActive = false;
  };
  window.autoAcceptOFF = window.CatchEngineOFF;

  buildHUD();
  if (isExpired()) {
    blockEngine('LINK EXPIRED');
    return;
  }
  if (remaining24h() <= 0) {
    blockEngine('24H CAP REACHED');
    return;
  }
  startObserver();
  scan();
  modalPass();
})();

// /* ============================================================
//    CATCH ENGINE v4.3 — zero-reflow ultra-fast DOM runtime
//    ============================================================ */
// (function () {
//   'use strict';

//   /* ---------- double-start guard ---------- */
//   if (window.__CatchEngineActive) {
//     var h0 = document.getElementById('ce-hud');
//     if (h0) {
//       h0.style.boxShadow = '0 0 0 3px rgba(245,158,11,.9)';
//       var st0 = document.getElementById('ce-status');
//       if (st0) { st0.textContent = 'ALREADY RUNNING'; st0.style.color = '#fbbf24'; }
//       setTimeout(function () {
//         h0.style.boxShadow = '';
//         if (st0 && window.__CatchEngineActive) {
//           st0.textContent = 'HUNTING ORDERS\u2026'; st0.style.color = '';
//         }
//       }, 900);
//     }
//     return;
//   }
//   window.__CatchEngineActive = true;

//   /* ---------- legacy cleanup ---------- */
//   try {
//     if (window.__autoAccept5000) clearInterval(window.__autoAccept5000);
//     if (window.__a1500mo) window.__a1500mo.disconnect();
//     if (window.__aaRun) clearInterval(window.__aaRun);
//     if (window.__aaMo) window.__aaMo.disconnect();
//     var oldHud = document.getElementById('__aa_hud');
//     if (oldHud) oldHud.remove();
//   } catch (e) {}

//   /* ---------- config from script URL + optional window.__AA_META__ ---------- */
//   var scriptEl = document.currentScript;
//   if (!scriptEl) {
//     var allScripts = document.getElementsByTagName('script');
//     for (var si = allScripts.length - 1; si >= 0; si--) {
//       if (allScripts[si].src && allScripts[si].src.indexOf('engine.js') !== -1) {
//         scriptEl = allScripts[si]; break;
//       }
//     }
//   }
//   var srcUrl = (scriptEl && scriptEl.src) || '';
//   function qp(name) {
//     var m = srcUrl.match(new RegExp('[?&]' + name + '=([^&]*)'));
//     return m ? decodeURIComponent(m[1]) : null;
//   }

//   var meta = (window.__AA_META__ && typeof window.__AA_META__ === 'object') ? window.__AA_META__ : {};
//   var cfg = {
//     min: 5000,
//     max: null,
//     lid: qp('lid') || meta.id || 'default',
//     exp: null,
//     cap24h: null
//   };

//   try {
//     var pMin = parseInt(qp('min'), 10);
//     if (!isNaN(pMin) && pMin >= 0) cfg.min = pMin;
//     var pMaxRaw = qp('max');
//     if (pMaxRaw !== null && pMaxRaw !== '') {
//       var pMax = parseInt(pMaxRaw, 10);
//       if (!isNaN(pMax) && pMax >= cfg.min) cfg.max = pMax;
//     }
//     var expRaw = qp('exp') || meta.exp;
//     if (expRaw) {
//       var expNum = Number(expRaw);
//       if (Number.isFinite(expNum) && expNum > 0) cfg.exp = expNum;
//     }
//     var capRaw = qp('cap24h') || meta.cap24h;
//     if (capRaw) {
//       var capNum = parseInt(String(capRaw), 10);
//       if (Number.isFinite(capNum) && capNum > 0) cfg.cap24h = capNum;
//     }
//   } catch (e) {}

//   /* ---------- optional one-shot override from bookmarklet prompt ---------- */
//   try {
//     var ov = window.__CE_OVERRIDE__;
//     if (ov && typeof ov === 'object') {
//       if (typeof ov.min === 'number' && isFinite(ov.min) && ov.min > 0) {
//         cfg.min = Math.floor(ov.min);
//         if (ov.max === null) {
//           cfg.max = null;
//         } else if (typeof ov.max === 'number' && isFinite(ov.max) && ov.max >= cfg.min) {
//           cfg.max = Math.floor(ov.max);
//         }
//       }
//     }
//   } catch (e) {}
//   try { delete window.__CE_OVERRIDE__; } catch (e) {}

//   /* ---------- boot splash cleanup ---------- */
//   try { var bootEl = document.getElementById('ce-boot'); if (bootEl) bootEl.remove(); } catch (e) {}

//   /* ---------- instant confirm ---------- */
//   try { window.confirm = function () { return true; }; } catch (e) {}

//   /* ---------- helpers ---------- */
//   var DAY_MS = 24 * 60 * 60 * 1000;
//   var CAP_KEY = 'ce_cap24h_' + cfg.lid;
//   var clickTimestamps = [];
//   var dirtyCapSave = false;

//   function loadClicks24h() {
//     var cutoff = Date.now() - DAY_MS;
//     try {
//       var raw = localStorage.getItem(CAP_KEY);
//       if (raw) {
//         var arr = JSON.parse(raw);
//         if (Array.isArray(arr)) {
//           clickTimestamps = arr.filter(function (t) { return typeof t === 'number' && t > cutoff; });
//           return;
//         }
//       }
//     } catch (e) {}
//     clickTimestamps = [];
//   }

//   function flushClicks24h() {
//     if (!dirtyCapSave) return;
//     dirtyCapSave = false;
//     try {
//       localStorage.setItem(CAP_KEY, JSON.stringify(clickTimestamps));
//     } catch (e) {}
//   }

//   function isExpired() {
//     return cfg.exp !== null && Date.now() > cfg.exp;
//   }

//   function remaining24h() {
//     if (cfg.cap24h === null) return Infinity;
//     var cutoff = Date.now() - DAY_MS;
//     while (clickTimestamps.length && clickTimestamps[0] <= cutoff) {
//       clickTimestamps.shift();
//     }
//     return Math.max(0, cfg.cap24h - clickTimestamps.length);
//   }

//   function recordClick24h() {
//     if (cfg.cap24h === null) return;
//     clickTimestamps.push(Date.now());
//     dirtyCapSave = true;
//   }

//   loadClicks24h();

//   function fmt(n) { try { return n.toLocaleString('en-IN'); } catch (e) { return String(n); } }
//   function tc(e) { try { return (e.textContent || e.value || '') + ''; } catch (e2) { return ''; } }
//   function now() { return (window.performance && performance.now) ? performance.now() : Date.now(); }

//   var RE_AMT_1 = /(?:\u20b9|INR|Rs\.?)\s*([\d][\d.,]{0,11})/i;
//   var RE_AMT_2 = /([\d][\d\s.,]{0,11})\s*(?:\u20b9|INR|Rs\.?)/i;
//   var RE_ACCEPT = /accept/;
//   var RE_PROC = /processing/;
//   var RE_ACCEPT_START = /^accept\b/;
//   var RE_MODAL_OK = /accept|confirm|continue|process|yes|ok\b|proceed|approve/;
//   var RE_MODAL_NO = /cancel|close|decline|later|dismiss/;

//   function num(t) {
//     var s = String(t).replace(/\u00a0/g, ' ');
//     var m = s.match(RE_AMT_1) || s.match(RE_AMT_2);
//     if (!m) return -1;
//     var d = m[1].replace(/\s/g, '');
//     var lc = d.lastIndexOf(','), ld = d.lastIndexOf('.');
//     if (lc > -1 && ld > -1) d = (lc > ld) ? d.replace(/\./g, '').replace(/,/g, '.') : d.replace(/,/g, '');
//     else if (lc > -1) {
//       var parts = d.split(',');
//       d = (parts[parts.length - 1].length === 2) ? d.replace(/,/g, '.') : d.replace(/,/g, '');
//     }
//     var v = parseFloat(d);
//     return isNaN(v) ? -1 : v;
//   }

//   function parseRangeInput(raw) {
//     if (raw === null) return null;
//     var t = String(raw).toLowerCase().replace(/[,\s\u20b9inr]/g, '').trim();
//     if (!t) return null;
//     var hasPlus = /\+$/.test(t);
//     t = t.replace(/\+$/, '');
//     var parts = t.split('-');
//     var parseV = function (x) {
//       var m = x.match(/^(\d+(?:\.\d+)?)(k)?$/);
//       if (!m) return null;
//       var n = parseFloat(m[1]);
//       if (!isFinite(n) || n <= 0) return null;
//       return m[2] ? Math.round(n * 1000) : Math.round(n);
//     };
//     var nMin = parseV(parts[0] || '');
//     if (nMin === null) return null;
//     var nMax = (hasPlus || parts.length < 2 || !parts[1]) ? null : parseV(parts[1]);
//     if (nMax !== null && nMax < nMin) return null;
//     return { min: nMin, max: nMax };
//   }

//   function formatRangeText() {
//     return cfg.max === null
//       ? '\u20b9' + fmt(cfg.min) + ' \u2191 unlimited'
//       : '\u20b9' + fmt(cfg.min) + ' \u2013 \u20b9' + fmt(cfg.max);
//   }

//   function inRange(a) {
//     if (a < 0) return false;
//     if (cfg.max === null) return a >= cfg.min;
//     return a >= cfg.min && a <= cfg.max;
//   }

//   function visible(el) {
//     if (!el || el.disabled) return false;
//     if (el.getAttribute && el.getAttribute('aria-disabled') === 'true') return false;
//     var r = el.getBoundingClientRect();
//     return r.width > 0 && r.height > 0;
//   }

//   function labelOf(el) {
//     return tc(el).replace(/\s+/g, ' ').trim().toLowerCase();
//   }

//   function isAcceptBtn(el) {
//     var t = labelOf(el);
//     if (!t) return false;
//     if (t.indexOf('cookie') !== -1 || t.indexOf('consent') !== -1 || t.indexOf('privacy') !== -1) return false;
//     return (RE_ACCEPT.test(t) && RE_PROC.test(t)) || RE_ACCEPT_START.test(t);
//   }

//   /* textContent-only parent lookup to avoid innerText layout flushes */
//   function amountFor(btn) {
//     var p = btn.parentElement;
//     for (var i = 0; i < 6 && p && p !== document.body; i++) {
//       var a = num(tc(p));
//       if (a >= 0) return a;
//       p = p.parentElement;
//     }
//     return -1;
//   }

//   /* ultra-fast click path */
//   function fireClick(el) {
//     try {
//       if (typeof el.click === 'function') {
//         el.click();
//         return;
//       }
//     } catch (e) {}
//     var r = el.getBoundingClientRect();
//     var o = {
//       bubbles: true, cancelable: true, view: window,
//       clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, button: 0
//     };
//     var seq = ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'];
//     for (var i = 0; i < seq.length; i++) {
//       var t = seq[i];
//       var C = (t.indexOf('pointer') === 0 && typeof PointerEvent === 'function') ? PointerEvent : MouseEvent;
//       try { el.dispatchEvent(new C(t, o)); } catch (e2) {}
//     }
//   }

//   function esc(s) {
//     return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
//   }

//   /* ---------- state ---------- */
//   var running = true;
//   var accepted = 0;
//   var lastMs = null;
//   var logs = [];
//   var processed = new WeakSet();
//   var modalBursting = new WeakSet();
//   var activeBurstTimers = new Set();
//   var hud = null;
//   var els = {};
//   var mo = null;
//   var pollTimer = null;
//   var flashTimer = null;
//   var hudSyncQueued = false;

//   var SELECTOR = 'button,a,[role="button"],input[type="button"],input[type="submit"]';
//   var MODAL_SEL = '[role="dialog"],[role="alertdialog"],[class*="modal"],[class*="popup"],[class*="dialog"],[class*="confirm"],[class*="swal"]';

//   var scheduleMicro = typeof queueMicrotask === 'function'
//     ? queueMicrotask
//     : function (fn) { Promise.resolve().then(fn); };

//   function clearBurstTimers() {
//     activeBurstTimers.forEach(function (id) { clearTimeout(id); });
//     activeBurstTimers.clear();
//   }

//   function blockEngine(reason) {
//     running = false;
//     clearBurstTimers();
//     if (mo) mo.disconnect();
//     flushClicks24h();
//     if (hud) hud.classList.add('stopped');
//     if (els.status) {
//       els.status.textContent = reason;
//       els.status.style.color = '#f87171';
//     }
//     if (els.stop) els.stop.textContent = 'LOCKED';
//   }

//   function pushLog(line) {
//     logs.unshift(new Date().toLocaleTimeString() + '  ' + line);
//     if (logs.length > 4) logs.pop();
//   }

//   function renderLog() {
//     if (!els.log) return;
//     var frag = document.createDocumentFragment();
//     for (var i = 0; i < logs.length; i++) {
//       var d = document.createElement('div');
//       d.textContent = logs[i];
//       frag.appendChild(d);
//     }
//     els.log.replaceChildren(frag);
//   }

//   function flash(msg) {
//     if (!els.status) return;
//     els.status.textContent = msg;
//     if (flashTimer) clearTimeout(flashTimer);
//     flashTimer = setTimeout(function () {
//       if (running && els.status) els.status.textContent = 'HUNTING ORDERS\u2026';
//     }, 700);
//   }

//   function syncHudAsync(amt, ms) {
//     if (hudSyncQueued) return;
//     hudSyncQueued = true;
//     scheduleMicro(function () {
//       hudSyncQueued = false;
//       if (els.accepted) els.accepted.textContent = String(accepted);
//       if (els.react) els.react.textContent = String(ms);
//       if (els.cap) els.cap.textContent = String(remaining24h());
//       pushLog('+ \u20b9' + fmt(amt) + '  (' + ms + 'ms)');
//       renderLog();
//       flash('CAUGHT \u20b9' + fmt(amt));
//     });
//   }

//   function tryCatchButton(el) {
//     if (!running || processed.has(el)) return false;
//     if (hud && hud.contains(el)) return false;
//     if (!isAcceptBtn(el)) { processed.add(el); return false; }
//     if (!visible(el)) return false;
//     var amt = amountFor(el);
//     if (amt < 0 || !inRange(amt)) { processed.add(el); return false; }
//     if (isExpired()) { blockEngine('LINK EXPIRED'); return false; }
//     if (remaining24h() <= 0) { blockEngine('24H CAP REACHED'); return false; }

//     processed.add(el);
//     var c0 = now();
//     fireClick(el);
//     lastMs = Math.max(1, Math.round(now() - c0));
//     accepted++;
//     recordClick24h();
//     syncHudAsync(amt, lastMs);
//     return true;
//   }

//   /* ---------- CORE SCAN ---------- */
//   function scan() {
//     if (!running) return;
//     if (isExpired()) { blockEngine('LINK EXPIRED'); return; }
//     if (remaining24h() <= 0) { blockEngine('24H CAP REACHED'); return; }

//     try {
//       var nodes = document.querySelectorAll(SELECTOR);
//       for (var i = 0; i < nodes.length; i++) {
//         if (!running) break;
//         tryCatchButton(nodes[i]);
//       }
//     } catch (e) {}
//     flushClicks24h();
//   }

//   function isModalStillOpen(dlgEl) {
//     if (!dlgEl || !document.contains(dlgEl)) return false;
//     if (dlgEl.getAttribute('aria-hidden') === 'true') return false;
//     var r = dlgEl.getBoundingClientRect();
//     if (r.width <= 0 || r.height <= 0) return false;
//     var cs = window.getComputedStyle ? getComputedStyle(dlgEl) : null;
//     if (cs && (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity || '1') === 0)) {
//       return false;
//     }
//     return true;
//   }

//   function isModalAcceptReady(btn, dlgEl) {
//   if (!btn || !document.contains(btn)) return false;
//   if (!visible(btn) || !isModalStillOpen(dlgEl)) return false;
//   var cs = window.getComputedStyle ? getComputedStyle(btn) : null;
//   if (cs && cs.pointerEvents === 'none') return false;
//   var t = (labelOf(btn) || (btn.getAttribute && btn.getAttribute('aria-label')) || '').toLowerCase();
//   if (!t) return false;
//   return (RE_MODAL_OK.test(t) || /\bsubmit\b/.test(t)) && !RE_MODAL_NO.test(t);
// }

// function burstModalClick(btn, dlgEl) {
//   if (modalBursting.has(btn)) return;
//   modalBursting.add(btn);
//   processed.add(btn);

//   var t0 = now();
//   var windowMs = 120;
//   var done = false;
//   var timers = [];

//   var cleanup = function () {
//     done = true;
//     for (var i = 0; i < timers.length; i++) {
//       clearTimeout(timers[i]);
//       activeBurstTimers.delete(timers[i]);
//     }
//     timers.length = 0;
//   };

//   var attempt = function () {
//     if (done) return;
//     if (!running || isExpired() || remaining24h() <= 0 || (now() - t0) > windowMs || !isModalAcceptReady(btn, dlgEl)) {
//       cleanup();
//       return;
//     }
//     fireClick(btn);
//   };

//   attempt();
//   var delays = [12, 30, 55, 85, 115];
//   for (var i = 0; i < delays.length; i++) {
//     var id = setTimeout(attempt, delays[i]);
//     timers.push(id);
//     activeBurstTimers.add(id);
//   }
//   var stopId = setTimeout(cleanup, windowMs + 10);
//   timers.push(stopId);
//   activeBurstTimers.add(stopId);
// }

//   function burstModalClick(btn, dlgEl) {
//     if (modalBursting.has(btn)) return;
//     modalBursting.add(btn);
//     processed.add(btn);

//     var t0 = now();
//     var windowMs = 120;
//     var done = false;
//     var timers = [];

//     var cleanup = function () {
//       done = true;
//       for (var i = 0; i < timers.length; i++) {
//         clearTimeout(timers[i]);
//         activeBurstTimers.delete(timers[i]);
//       }
//       timers.length = 0;
//     };

//     var attempt = function () {
//       if (done) return;
//       if (!running || isExpired() || remaining24h() <= 0 || (now() - t0) > windowMs || !isModalAcceptReady(btn, dlgEl)) {
//         cleanup();
//         return;
//       }
//       fireClick(btn);
//     };

//     attempt();
//     var delays = [1, 10, 60, 90, 110];
//     for (var i = 0; i < delays.length; i++) {
//       var id = setTimeout(attempt, delays[i]);
//       timers.push(id);
//       activeBurstTimers.add(id);
//     }
//     var stopId = setTimeout(cleanup, windowMs + 2);
//     timers.push(stopId);
//     activeBurstTimers.add(stopId);
//   }

//   function scanModalNode(d) {
//     if (!running || !d || d.nodeType !== 1) return false;
//     if (hud && hud.contains(d)) return false;
//     if (!isModalStillOpen(d)) return false;
//     var btns = d.querySelectorAll(SELECTOR);
//     for (var j = 0; j < btns.length; j++) {
//       var b = btns[j];
//       if (processed.has(b) || modalBursting.has(b) || (hud && hud.contains(b))) continue;
//       if (isModalAcceptReady(b, d)) {
//         burstModalClick(b, d);
//         return true;
//       }
//     }
//     return false;
//   }

//   function modalPass() {
//     if (!running || isExpired() || remaining24h() <= 0) return;
//     try {
//       var dlg = document.querySelectorAll(MODAL_SEL);
//       for (var i = 0; i < dlg.length; i++) {
//         if (scanModalNode(dlg[i])) return;
//       }
//     } catch (e) {}
//   }

//   /* ---------- ZERO-rAF TARGETED OBSERVER ---------- */
//   var microQueued = false;

//   function queueFallbackScan() {
//     if (microQueued || !running) return;
//     microQueued = true;
//     scheduleMicro(function () {
//       microQueued = false;
//       if (!running) return;
//       scan();
//       modalPass();
//     });
//   }

//   function onMutations(mutations) {
//     if (!running) return;
//     var needFallback = false;
//     for (var i = 0; i < mutations.length; i++) {
//       var added = mutations[i].addedNodes;
//       if (!added || !added.length) continue;
//       for (var j = 0; j < added.length; j++) {
//         var n = added[j];
//         if (!n || n.nodeType !== 1) continue;
//         if (hud && hud.contains(n)) continue;
//         try {
//           if (n.matches && n.matches(SELECTOR)) {
//             tryCatchButton(n);
//           } else if (n.querySelectorAll) {
//             var btns = n.querySelectorAll(SELECTOR);
//             for (var b = 0; b < btns.length; b++) tryCatchButton(btns[b]);
//           }
//           if (n.matches && n.matches(MODAL_SEL)) {
//             scanModalNode(n);
//           } else if (n.querySelectorAll) {
//             var subDlg = n.querySelectorAll(MODAL_SEL);
//             for (var k = 0; k < subDlg.length; k++) {
//               if (scanModalNode(subDlg[k])) break;
//             }
//           }
//         } catch (e) {
//           needFallback = true;
//         }
//       }
//     }
//     flushClicks24h();
//     if (needFallback) queueFallbackScan();
//   }

//   function startObserver() {
//     if (mo) mo.disconnect();
//     mo = new MutationObserver(onMutations);
//     mo.observe(document.body || document.documentElement, { childList: true, subtree: true });
//   }

//   pollTimer = setInterval(function () { if (running) { scan(); modalPass(); } }, 350);
//   document.addEventListener('visibilitychange', function () {
//     if (!document.hidden && running) { scan(); modalPass(); }
//   });
//   window.addEventListener('pagehide', flushClicks24h);

//   /* ---------- HUD ---------- */
//   var CSS = [
//     '#ce-hud{position:fixed;top:14px;right:14px;z-index:2147483647;width:256px;background:rgba(3,15,10,.94);color:#e7fff3;border:1px solid rgba(16,185,129,.45);border-radius:14px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;box-shadow:0 10px 34px rgba(0,0,0,.55);user-select:none;overflow:hidden}',
//     '#ce-head{display:flex;align-items:center;gap:7px;padding:9px 12px;cursor:move;background:rgba(16,185,129,.10);border-bottom:1px solid rgba(16,185,129,.25);touch-action:none}',
//     '#ce-dot{width:8px;height:8px;border-radius:50%;background:#10b981;box-shadow:0 0 8px #10b981}',
//     '#ce-title{font-weight:700;letter-spacing:.12em;font-size:11px}',
//     '#ce-ver{font-size:9px;color:#34d399;border:1px solid rgba(52,211,153,.4);border-radius:4px;padding:1px 4px}',
//     '#ce-hide{margin-left:auto;all:unset;cursor:pointer;color:#9fb8ab;font-size:14px;padding:0 4px}',
//     '#ce-body{padding:10px 12px 12px}',
//     '#ce-status{font-weight:700;font-size:12px;color:#34d399;margin-bottom:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
//     '#ce-range{font-size:10px;color:#9fb8ab;margin-bottom:9px}',
//     '#ce-stats{display:flex;gap:6px;margin-bottom:9px}',
//     '#ce-stats>div{flex:1;text-align:center;background:rgba(16,185,129,.08);border:1px solid rgba(16,185,129,.2);border-radius:8px;padding:6px 2px}',
//     '#ce-stats b{display:block;font-size:13px;color:#a7f3d0}',
//     '#ce-stats span{font-size:8px;color:#7ea393}',
//     '#ce-log{min-height:46px;max-height:68px;overflow:hidden;font-size:10px;line-height:1.7;color:#8fd9b6;background:rgba(0,0,0,.28);border-radius:8px;padding:5px 8px;margin-bottom:9px}',
//     '#ce-actions{display:flex;gap:7px}',
//     '#ce-range-btn{all:unset;cursor:pointer;text-align:center;background:rgba(16,185,129,.18);color:#a7f3d0;border:1px solid rgba(16,185,129,.4);border-radius:8px;padding:7px 10px;font-size:10px;font-weight:700}',
//     '#ce-stop{all:unset;cursor:pointer;flex:1;text-align:center;background:#ef4444;color:#fff;border-radius:8px;padding:7px 0;font-size:10px;font-weight:700}',
//     '#ce-hud.stopped #ce-stop{background:#6b7280}'
//   ].join('');

//   function enableDrag(headEl, boxEl) {
//     if (!headEl || !boxEl) return;
//     var dragging = false;
//     var startX = 0, startY = 0, origLeft = 0, origTop = 0;

//     headEl.addEventListener('pointerdown', function (e) {
//       if (e.target && e.target.id === 'ce-hide') return;
//       var r = boxEl.getBoundingClientRect();
//       dragging = true;
//       startX = e.clientX;
//       startY = e.clientY;
//       origLeft = r.left;
//       origTop = r.top;
//       boxEl.style.left = origLeft + 'px';
//       boxEl.style.top = origTop + 'px';
//       boxEl.style.right = 'auto';
//       try { headEl.setPointerCapture(e.pointerId); } catch (err) {}
//     });

//     headEl.addEventListener('pointermove', function (e) {
//       if (!dragging) return;
//       var nx = origLeft + (e.clientX - startX);
//       var ny = origTop + (e.clientY - startY);
//       boxEl.style.left = Math.max(4, Math.min(window.innerWidth - boxEl.offsetWidth - 4, nx)) + 'px';
//       boxEl.style.top = Math.max(4, Math.min(window.innerHeight - boxEl.offsetHeight - 4, ny)) + 'px';
//     });

//     function stopDrag() { dragging = false; }
//     headEl.addEventListener('pointerup', stopDrag);
//     headEl.addEventListener('pointercancel', stopDrag);
//   }

//   function buildHUD() {
//     var style = document.createElement('style');
//     style.id = 'ce-style';
//     style.textContent = CSS;
//     document.head.appendChild(style);

//     hud = document.createElement('div');
//     hud.id = 'ce-hud';
//     hud.innerHTML =
//       '<div id="ce-head">' +
//         '<span id="ce-dot"></span>' +
//         '<span id="ce-title">CATCH ENGINE</span>' +
//         '<span id="ce-ver">v4.3</span>' +
//         '<button id="ce-hide" title="Minimize">\u2013</button>' +
//       '</div>' +
//       '<div id="ce-body">' +
//         '<div id="ce-status">HUNTING ORDERS\u2026</div>' +
//         '<div id="ce-range">RANGE ' + esc(formatRangeText()) + '</div>' +
//         '<div id="ce-stats">' +
//           '<div><b id="ce-accepted">0</b><span>ACCEPTED</span></div>' +
//           '<div><b id="ce-cap">' + (cfg.cap24h === null ? '\u221e' : String(remaining24h())) + '</b><span>24H LEFT</span></div>' +
//           '<div><b id="ce-react">\u2014</b><span>REACT ms</span></div>' +
//         '</div>' +
//         '<div id="ce-log"></div>' +
//         '<div id="ce-actions">' +
//           '<button id="ce-range-btn" title="Change price range">RANGE</button>' +
//           '<button id="ce-stop">STOP</button>' +
//         '</div>' +
//       '</div>';
//     document.body.appendChild(hud);

//     els.status = document.getElementById('ce-status');
//     els.range = document.getElementById('ce-range');
//     els.accepted = document.getElementById('ce-accepted');
//     els.cap = document.getElementById('ce-cap');
//     els.react = document.getElementById('ce-react');
//     els.log = document.getElementById('ce-log');
//     els.rangeBtn = document.getElementById('ce-range-btn');
//     els.stop = document.getElementById('ce-stop');
//     els.hide = document.getElementById('ce-hide');
//     els.head = document.getElementById('ce-head');

//     enableDrag(els.head, hud);

//     function openRangeModal(onApply) {
//       var old = document.getElementById('ce-range-modal');
//       if (old) old.remove();

//       var wrap = document.createElement('div');
//       wrap.id = 'ce-range-modal';
//       wrap.style.cssText =
//         'position:fixed;inset:0;z-index:2147483647;background:rgba(0,0,0,.65);' +
//         'display:flex;align-items:center;justify-content:center;font-family:system-ui,sans-serif;';

//       wrap.innerHTML =
//         '<div style="width:300px;background:#04160d;color:#e7fff3;border:1px solid #10b981;' +
//         'border-radius:14px;padding:16px;box-shadow:0 16px 48px rgba(0,0,0,.7)">' +
//           '<div style="font-weight:700;font-size:13px;margin-bottom:10px;color:#34d399">SET RANGE</div>' +
//           '<label style="display:block;font-size:11px;color:#9fb8ab;margin-bottom:4px">MIN (e.g. 10k or 10000)</label>' +
//           '<input id="ce-m-min" value="' + esc(String(cfg.min)) + '" ' +
//           'style="width:100%;box-sizing:border-box;padding:8px 10px;margin-bottom:10px;border-radius:8px;' +
//           'border:1px solid rgba(16,185,129,.45);background:#020c08;color:#e7fff3;font-size:13px;">' +
//           '<label style="display:block;font-size:11px;color:#9fb8ab;margin-bottom:4px">MAX (blank = unlimited)</label>' +
//           '<input id="ce-m-max" value="' + esc(cfg.max === null ? '' : String(cfg.max)) + '" placeholder="unlimited" ' +
//           'style="width:100%;box-sizing:border-box;padding:8px 10px;margin-bottom:12px;border-radius:8px;' +
//           'border:1px solid rgba(16,185,129,.45);background:#020c08;color:#e7fff3;font-size:13px;">' +
//           '<div style="display:flex;gap:8px;">' +
//             '<button id="ce-m-ok" style="flex:1;cursor:pointer;padding:8px;border:0;border-radius:8px;' +
//             'background:#10b981;color:#03150e;font-weight:700;font-size:12px;">APPLY</button>' +
//             '<button id="ce-m-cancel" style="cursor:pointer;padding:8px 12px;border:1px solid rgba(255,255,255,.2);' +
//             'border-radius:8px;background:transparent;color:#cbd5e1;font-size:12px;">CANCEL</button>' +
//           '</div>' +
//         '</div>';

//       document.body.appendChild(wrap);

//       var inMin = document.getElementById('ce-m-min');
//       var inMax = document.getElementById('ce-m-max');
//       var btnOk = document.getElementById('ce-m-ok');
//       var btnCancel = document.getElementById('ce-m-cancel');

//       function close() { wrap.remove(); }

//       btnCancel.addEventListener('click', close);
//       btnOk.addEventListener('click', function () {
//         var parsedMin = parseRangeInput(inMin.value);
//         if (!parsedMin) { inMin.focus(); return; }
//         var maxTrim = String(inMax.value || '').trim();
//         var nextMax = null;
//         if (maxTrim) {
//           var parsedMax = parseRangeInput(maxTrim);
//           if (!parsedMax || parsedMax.min < parsedMin.min) { inMax.focus(); return; }
//           nextMax = parsedMax.min;
//         }
//         close();
//         onApply({ min: parsedMin.min, max: nextMax });
//       });

//       inMin.focus();
//     }

//     if (els.rangeBtn) {
//       els.rangeBtn.addEventListener('click', function () {
//         if (isExpired()) { blockEngine('LINK EXPIRED'); return; }
//         openRangeModal(function (parsed) {
//           cfg.min = parsed.min;
//           cfg.max = parsed.max;
//           processed = new WeakSet();
//           if (els.range) els.range.textContent = 'RANGE ' + formatRangeText();
//           flash('RANGE ' + (cfg.max === null ? (cfg.min + '+') : (cfg.min + '-' + cfg.max)));
//           if (running) { scan(); modalPass(); }
//         });
//       });
//     }

//     els.stop.addEventListener('click', function () {
//       if (isExpired()) { blockEngine('LINK EXPIRED'); return; }
//       if (remaining24h() <= 0) { blockEngine('24H CAP REACHED'); return; }
//       running = !running;
//       if (running) {
//         startObserver();
//         hud.classList.remove('stopped');
//         els.status.textContent = 'HUNTING ORDERS\u2026';
//         els.stop.textContent = 'STOP';
//         scan(); modalPass();
//       } else {
//         clearBurstTimers();
//         if (mo) mo.disconnect();
//         flushClicks24h();
//         hud.classList.add('stopped');
//         els.status.textContent = 'ENGINE STOPPED';
//         els.stop.textContent = 'START';
//       }
//     });

//     els.hide.addEventListener('click', function () {
//       var body = document.getElementById('ce-body');
//       var hidden = body.style.display === 'none';
//       body.style.display = hidden ? '' : 'none';
//       els.hide.textContent = hidden ? '\u2013' : '+';
//     });
//   }

//   window.CatchEngineOFF = function () {
//     running = false;
//     clearBurstTimers();
//     if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
//     if (mo) mo.disconnect();
//     flushClicks24h();
//     try { if (hud) hud.remove(); } catch (e) {}
//     var st = document.getElementById('ce-style');
//     if (st) st.remove();
//     window.__CatchEngineActive = false;
//   };
//   window.autoAcceptOFF = window.CatchEngineOFF;

//   buildHUD();
//   if (isExpired()) {
//     blockEngine('LINK EXPIRED');
//     return;
//   }
//   if (remaining24h() <= 0) {
//     blockEngine('24H CAP REACHED');
//     return;
//   }
//   startObserver();
//   scan();
//   modalPass();
// })();

// /* ============================================================
//    CATCH ENGINE v4.1 — ultra-fast remote runtime + expiry + 24h cap
//    ============================================================ */
// (function () {
//   'use strict';

//   /* ---------- double-start guard ---------- */
//   if (window.__CatchEngineActive) {
//     var h0 = document.getElementById('ce-hud');
//     if (h0) {
//       h0.style.boxShadow = '0 0 0 3px rgba(245,158,11,.9)';
//       var st0 = document.getElementById('ce-status');
//       if (st0) { st0.textContent = 'ALREADY RUNNING'; st0.style.color = '#fbbf24'; }
//       setTimeout(function () {
//         h0.style.boxShadow = '';
//         if (st0 && window.__CatchEngineActive) {
//           st0.textContent = 'HUNTING ORDERS\u2026'; st0.style.color = '';
//         }
//       }, 900);
//     }
//     return;
//   }
//   window.__CatchEngineActive = true;

//   /* ---------- legacy cleanup ---------- */
//   try {
//     if (window.__autoAccept5000) clearInterval(window.__autoAccept5000);
//     if (window.__a1500mo) window.__a1500mo.disconnect();
//     if (window.__aaRun) clearInterval(window.__aaRun);
//     if (window.__aaMo) window.__aaMo.disconnect();
//     var oldHud = document.getElementById('__aa_hud');
//     if (oldHud) oldHud.remove();
//   } catch (e) {}

//   /* ---------- config from script URL + optional window.__AA_META__ ---------- */
//   var scriptEl = document.currentScript;
//   if (!scriptEl) {
//     var allScripts = document.getElementsByTagName('script');
//     for (var si = allScripts.length - 1; si >= 0; si--) {
//       if (allScripts[si].src && allScripts[si].src.indexOf('engine.js') !== -1) {
//         scriptEl = allScripts[si]; break;
//       }
//     }
//   }
//   var srcUrl = (scriptEl && scriptEl.src) || '';
//   function qp(name) {
//     var m = srcUrl.match(new RegExp('[?&]' + name + '=([^&]*)'));
//     return m ? decodeURIComponent(m[1]) : null;
//   }

//   var meta = (window.__AA_META__ && typeof window.__AA_META__ === 'object') ? window.__AA_META__ : {};
//   var cfg = {
//     min: 5000,
//     max: null,
//     lid: qp('lid') || meta.id || 'default',
//     exp: null,
//     cap24h: null
//   };

//   try {
//     var pMin = parseInt(qp('min'), 10);
//     if (!isNaN(pMin) && pMin >= 0) cfg.min = pMin;
//     var pMaxRaw = qp('max');
//     if (pMaxRaw !== null && pMaxRaw !== '') {
//       var pMax = parseInt(pMaxRaw, 10);
//       if (!isNaN(pMax) && pMax >= cfg.min) cfg.max = pMax;
//     }
//     var expRaw = qp('exp') || meta.exp;
//     if (expRaw) {
//       var expNum = Number(expRaw);
//       if (Number.isFinite(expNum) && expNum > 0) cfg.exp = expNum;
//     }
//     var capRaw = qp('cap24h') || meta.cap24h;
//     if (capRaw) {
//       var capNum = parseInt(String(capRaw), 10);
//       if (Number.isFinite(capNum) && capNum > 0) cfg.cap24h = capNum;
//     }
//   } catch (e) {}

//   /* ---------- optional one-shot override from bookmarklet prompt ---------- */
//   try {
//     var ov = window.__CE_OVERRIDE__;
//     if (ov && typeof ov === 'object') {
//       if (typeof ov.min === 'number' && isFinite(ov.min) && ov.min > 0) {
//         cfg.min = Math.floor(ov.min);
//         if (ov.max === null) {
//           cfg.max = null;
//         } else if (typeof ov.max === 'number' && isFinite(ov.max) && ov.max >= cfg.min) {
//           cfg.max = Math.floor(ov.max);
//         }
//       }
//     }
//   } catch (e) {}
//   try { delete window.__CE_OVERRIDE__; } catch (e) {}

//   /* ---------- boot splash cleanup ---------- */
//   try { var bootEl = document.getElementById('ce-boot'); if (bootEl) bootEl.remove(); } catch (e) {}

//   /* ---------- instant confirm ---------- */
//   try { window.confirm = function () { return true; }; } catch (e) {}

//   /* ---------- helpers ---------- */
//   var DAY_MS = 24 * 60 * 60 * 1000;
//   var CAP_KEY = 'ce_cap24h_' + cfg.lid;
//   var clickTimestamps = [];
//   var dirtyCapSave = false;

//   function loadClicks24h() {
//     var cutoff = Date.now() - DAY_MS;
//     try {
//       var raw = localStorage.getItem(CAP_KEY);
//       if (raw) {
//         var arr = JSON.parse(raw);
//         if (Array.isArray(arr)) {
//           clickTimestamps = arr.filter(function (t) { return typeof t === 'number' && t > cutoff; });
//           return;
//         }
//       }
//     } catch (e) {}
//     clickTimestamps = [];
//   }

//   function flushClicks24h() {
//     if (!dirtyCapSave) return;
//     dirtyCapSave = false;
//     try {
//       localStorage.setItem(CAP_KEY, JSON.stringify(clickTimestamps));
//     } catch (e) {}
//   }

//   function isExpired() {
//     return cfg.exp !== null && Date.now() > cfg.exp;
//   }

//   function remaining24h() {
//     if (cfg.cap24h === null) return Infinity;
//     var cutoff = Date.now() - DAY_MS;
//     while (clickTimestamps.length && clickTimestamps[0] <= cutoff) {
//       clickTimestamps.shift();
//     }
//     return Math.max(0, cfg.cap24h - clickTimestamps.length);
//   }

//   function recordClick24h() {
//     if (cfg.cap24h === null) return;
//     clickTimestamps.push(Date.now());
//     dirtyCapSave = true;
//   }

//   loadClicks24h();

//   function fmt(n) { try { return n.toLocaleString('en-IN'); } catch (e) { return String(n); } }
//   function tc(e) { try { return (e.textContent || e.value || '') + ''; } catch (e2) { return ''; } }
//   function it(e) { try { return (e.innerText || e.textContent || '') + ''; } catch (e2) { return ''; } }
//   function now() { return (window.performance && performance.now) ? performance.now() : Date.now(); }

//   function num(t) {
//     var s = String(t).replace(/\u00a0/g, ' ');
//     var m = s.match(/(?:\u20b9|INR|Rs\.?)\s*([\d][\d.,]{0,11})/i)
//          || s.match(/([\d][\d\s.,]{0,11})\s*(?:\u20b9|INR|Rs\.?)/i);
//     if (!m) return -1;
//     var d = m[1].replace(/\s/g, '');
//     var lc = d.lastIndexOf(','), ld = d.lastIndexOf('.');
//     if (lc > -1 && ld > -1) d = (lc > ld) ? d.replace(/\./g, '').replace(/,/g, '.') : d.replace(/,/g, '');
//     else if (lc > -1) {
//       var parts = d.split(',');
//       d = (parts[parts.length - 1].length === 2) ? d.replace(/,/g, '.') : d.replace(/,/g, '');
//     }
//     var v = parseFloat(d);
//     return isNaN(v) ? -1 : v;
//   }

//   function parseRangeInput(raw) {
//     if (raw === null) return null;
//     var t = String(raw).toLowerCase().replace(/[,\s\u20b9inr]/g, '').trim();
//     if (!t) return null;
//     var hasPlus = /\+$/.test(t);
//     t = t.replace(/\+$/, '');
//     var parts = t.split('-');
//     var parseV = function (x) {
//       var m = x.match(/^(\d+(?:\.\d+)?)(k)?$/);
//       if (!m) return null;
//       var n = parseFloat(m[1]);
//       if (!isFinite(n) || n <= 0) return null;
//       return m[2] ? Math.round(n * 1000) : Math.round(n);
//     };
//     var nMin = parseV(parts[0] || '');
//     if (nMin === null) return null;
//     var nMax = (hasPlus || parts.length < 2 || !parts[1]) ? null : parseV(parts[1]);
//     if (nMax !== null && nMax < nMin) return null;
//     return { min: nMin, max: nMax };
//   }

//   function formatRangeText() {
//     return cfg.max === null
//       ? '\u20b9' + fmt(cfg.min) + ' \u2191 unlimited'
//       : '\u20b9' + fmt(cfg.min) + ' \u2013 \u20b9' + fmt(cfg.max);
//   }

//   function inRange(a) {
//     if (a < 0) return false;
//     if (cfg.max === null) return a >= cfg.min;
//     return a >= cfg.min && a <= cfg.max;
//   }

//   function visible(el) {
//     if (!el || el.disabled) return false;
//     var r = el.getBoundingClientRect();
//     return r.width > 0 && r.height > 0;
//   }

//   function labelOf(el) {
//     return tc(el).replace(/\s+/g, ' ').trim().toLowerCase();
//   }

//   function isAcceptBtn(el) {
//     var t = labelOf(el);
//     if (!t) return false;
//     if (t.indexOf('cookie') !== -1 || t.indexOf('consent') !== -1 || t.indexOf('privacy') !== -1) return false;
//     return (/accept/.test(t) && /processing/.test(t)) || /^accept\b/.test(t);
//   }

//   function amountFor(btn) {
//     var p = btn.parentElement;
//     for (var i = 0; i < 12 && p && p !== document.body; i++) {
//       var a = num(it(p));
//       if (a >= 0) return a;
//       p = p.parentElement;
//     }
//     return -1;
//   }

//   /* ultra-fast click path: direct click first, fallback pointer sequence if needed */
//   function fireClick(el) {
//     try {
//       if (typeof el.click === 'function') {
//         el.click();
//         return;
//       }
//     } catch (e) {}
//     var r = el.getBoundingClientRect();
//     var o = {
//       bubbles: true, cancelable: true, view: window,
//       clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, button: 0
//     };
//     var seq = ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'];
//     for (var i = 0; i < seq.length; i++) {
//       var t = seq[i];
//       var C = (t.indexOf('pointer') === 0 && typeof PointerEvent === 'function') ? PointerEvent : MouseEvent;
//       try { el.dispatchEvent(new C(t, o)); } catch (e2) {}
//     }
//   }

//   function esc(s) {
//     return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
//   }

//   /* ---------- state ---------- */
//   var running = true;
//   var accepted = 0;
//   var lastMs = null;
//   var logs = [];
//   var processed = new WeakSet();
//   var hud = null;
//   var els = {};
//   var mo = null;
//   var flashTimer = null;

//   function blockEngine(reason) {
//     running = false;
//     if (mo) mo.disconnect();
//     flushClicks24h();
//     if (hud) hud.classList.add('stopped');
//     if (els.status) {
//       els.status.textContent = reason;
//       els.status.style.color = '#f87171';
//     }
//     if (els.stop) els.stop.textContent = 'LOCKED';
//   }

//   function pushLog(line) {
//     logs.unshift(new Date().toLocaleTimeString() + '  ' + line);
//     if (logs.length > 4) logs.pop();
//   }

//   function renderLog() {
//     if (!els.log) return;
//     var frag = document.createDocumentFragment();
//     for (var i = 0; i < logs.length; i++) {
//       var d = document.createElement('div');
//       d.textContent = logs[i];
//       frag.appendChild(d);
//     }
//     els.log.replaceChildren(frag);
//   }

//   function flash(msg) {
//     if (!els.status) return;
//     els.status.textContent = msg;
//     if (flashTimer) clearTimeout(flashTimer);
//     flashTimer = setTimeout(function () {
//       if (running && els.status) els.status.textContent = 'HUNTING ORDERS\u2026';
//     }, 700);
//   }

//   /* ---------- CORE SCAN ---------- */
//   var SELECTOR = 'button,a,[role="button"],input[type="button"],input[type="submit"]';

//   function scan() {
//     if (!running) return;
//     if (isExpired()) { blockEngine('LINK EXPIRED'); return; }
//     if (remaining24h() <= 0) { blockEngine('24H CAP REACHED'); return; }

//     try {
//       var nodes = document.querySelectorAll(SELECTOR);
//       for (var i = 0; i < nodes.length; i++) {
//         if (remaining24h() <= 0) { blockEngine('24H CAP REACHED'); return; }
//         var el = nodes[i];
//         if (processed.has(el)) continue;
//         if (hud && hud.contains(el)) continue;
//         if (!isAcceptBtn(el)) { processed.add(el); continue; }
//         if (!visible(el)) continue;
//         var amt = amountFor(el);
//         if (amt < 0 || !inRange(amt)) { processed.add(el); continue; }

//         processed.add(el);
//         var c0 = now();
//         fireClick(el);
//         lastMs = Math.max(1, Math.round(now() - c0));
//         accepted++;
//         recordClick24h();

//         if (els.accepted) els.accepted.textContent = String(accepted);
//         if (els.react) els.react.textContent = String(lastMs);
//         if (els.cap) els.cap.textContent = String(remaining24h());
//         pushLog('+ \u20b9' + fmt(amt) + '  (' + lastMs + 'ms)');
//         renderLog();
//         flash('CAUGHT \u20b9' + fmt(amt));
//       }
//     } catch (e) {}
//     flushClicks24h();
//   }

//   function modalPass() {
//     if (!running || isExpired() || remaining24h() <= 0) return;
//     try {
//       var dlg = document.querySelectorAll('[role="dialog"],[role="alertdialog"],[class*="modal"],[class*="popup"],[class*="dialog"],[class*="confirm"],[class*="swal"]');
//       for (var i = 0; i < dlg.length; i++) {
//         var d = dlg[i];
//         if (hud && hud.contains(d)) continue;
//         if (!(d.offsetWidth || d.offsetHeight || d.getClientRects().length)) continue;
//         var btns = d.querySelectorAll(SELECTOR);
//         for (var j = 0; j < btns.length; j++) {
//           var b = btns[j];
//           if (processed.has(b) || (hud && hud.contains(b))) continue;
//           var t = labelOf(b);
//           if (!t) continue;
//           if (/accept|confirm|continue|process|yes|ok\b|proceed|approve/.test(t) &&
//               !/cancel|close|decline|later|dismiss/.test(t) && visible(b)) {
//             processed.add(b);
//             fireClick(b);
//             return;
//           }
//         }
//       }
//     } catch (e) {}
//   }

//   /* childList-only observer for lower CPU overhead */
//   var scanQueued = false;
//   function queueScan() {
//     if (scanQueued || !running) return;
//     scanQueued = true;
//     var raf = window.requestAnimationFrame || function (f) { setTimeout(f, 8); };
//     raf.call(window, function () {
//       scanQueued = false;
//       scan();
//       modalPass();
//     });
//   }

//   function startObserver() {
//     if (mo) mo.disconnect();
//     mo = new MutationObserver(queueScan);
//     mo.observe(document.body || document.documentElement, { childList: true, subtree: true });
//   }

//   setInterval(function () { if (running) { scan(); modalPass(); } }, 450);
//   document.addEventListener('visibilitychange', function () {
//     if (!document.hidden && running) { scan(); modalPass(); }
//   });
//   window.addEventListener('pagehide', flushClicks24h);

//   /* ---------- HUD ---------- */
//   var CSS = [
//     '#ce-hud{position:fixed;top:14px;right:14px;z-index:2147483647;width:256px;background:rgba(3,15,10,.94);color:#e7fff3;border:1px solid rgba(16,185,129,.45);border-radius:14px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;box-shadow:0 10px 34px rgba(0,0,0,.55);user-select:none;overflow:hidden}',
//     '#ce-head{display:flex;align-items:center;gap:7px;padding:9px 12px;cursor:move;background:rgba(16,185,129,.10);border-bottom:1px solid rgba(16,185,129,.25)}',
//     '#ce-dot{width:8px;height:8px;border-radius:50%;background:#10b981;box-shadow:0 0 8px #10b981}',
//     '#ce-title{font-weight:700;letter-spacing:.12em;font-size:11px}',
//     '#ce-ver{font-size:9px;color:#34d399;border:1px solid rgba(52,211,153,.4);border-radius:4px;padding:1px 4px}',
//     '#ce-hide{margin-left:auto;all:unset;cursor:pointer;color:#9fb8ab;font-size:14px;padding:0 4px}',
//     '#ce-body{padding:10px 12px 12px}',
//     '#ce-status{font-weight:700;font-size:12px;color:#34d399;margin-bottom:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
//     '#ce-range{font-size:10px;color:#9fb8ab;margin-bottom:9px}',
//     '#ce-stats{display:flex;gap:6px;margin-bottom:9px}',
//     '#ce-stats>div{flex:1;text-align:center;background:rgba(16,185,129,.08);border:1px solid rgba(16,185,129,.2);border-radius:8px;padding:6px 2px}',
//     '#ce-stats b{display:block;font-size:13px;color:#a7f3d0}',
//     '#ce-stats span{font-size:8px;color:#7ea393}',
//     '#ce-log{min-height:46px;max-height:68px;overflow:hidden;font-size:10px;line-height:1.7;color:#8fd9b6;background:rgba(0,0,0,.28);border-radius:8px;padding:5px 8px;margin-bottom:9px}',
//     '#ce-actions{display:flex;gap:7px}',
//     '#ce-range-btn{all:unset;cursor:pointer;text-align:center;background:rgba(16,185,129,.18);color:#a7f3d0;border:1px solid rgba(16,185,129,.4);border-radius:8px;padding:7px 10px;font-size:10px;font-weight:700}',
//     '#ce-stop{all:unset;cursor:pointer;flex:1;text-align:center;background:#ef4444;color:#fff;border-radius:8px;padding:7px 0;font-size:10px;font-weight:700}',
//     '#ce-hud.stopped #ce-stop{background:#6b7280}'
//   ].join('');

//   function buildHUD() {
//     var style = document.createElement('style');
//     style.id = 'ce-style';
//     style.textContent = CSS;
//     document.head.appendChild(style);

//     hud = document.createElement('div');
//     hud.id = 'ce-hud';
//     hud.innerHTML =
//       '<div id="ce-head">' +
//         '<span id="ce-dot"></span>' +
//         '<span id="ce-title">CATCH ENGINE</span>' +
//         '<span id="ce-ver">v4.1</span>' +
//         '<button id="ce-hide" title="Minimize">\u2013</button>' +
//       '</div>' +
//       '<div id="ce-body">' +
//         '<div id="ce-status">HUNTING ORDERS\u2026</div>' +
//         '<div id="ce-range">RANGE ' + esc(formatRangeText()) + '</div>' +
//         '<div id="ce-stats">' +
//           '<div><b id="ce-accepted">0</b><span>ACCEPTED</span></div>' +
//           '<div><b id="ce-cap">' + (cfg.cap24h === null ? '\u221e' : String(remaining24h())) + '</b><span>24H LEFT</span></div>' +
//           '<div><b id="ce-react">\u2014</b><span>REACT ms</span></div>' +
//         '</div>' +
//         '<div id="ce-log"></div>' +
//         '<div id="ce-actions">' +
//           '<button id="ce-range-btn" title="Change price range">RANGE</button>' +
//           '<button id="ce-stop">STOP</button>' +
//         '</div>' +
//       '</div>';
//     document.body.appendChild(hud);

//     els.status = document.getElementById('ce-status');
//     els.range = document.getElementById('ce-range');
//     els.accepted = document.getElementById('ce-accepted');
//     els.cap = document.getElementById('ce-cap');
//     els.react = document.getElementById('ce-react');
//     els.log = document.getElementById('ce-log');
//    els.rangeBtn = document.getElementById('ce-range-btn');
//     els.stop = document.getElementById('ce-stop');
//     els.hide = document.getElementById('ce-hide');
//     els.head = document.getElementById('ce-head');

//     function openRangeModal(onApply) {
//       var old = document.getElementById('ce-range-modal');
//       if (old) old.remove();

//       var wrap = document.createElement('div');
//       wrap.id = 'ce-range-modal';
//       wrap.style.cssText =
//         'position:fixed;inset:0;z-index:2147483647;background:rgba(0,0,0,.65);' +
//         'display:flex;align-items:center;justify-content:center;font-family:system-ui,sans-serif;';

//       wrap.innerHTML =
//         '<div style="width:300px;background:#04160d;color:#e7fff3;border:1px solid #10b981;' +
//         'border-radius:14px;padding:16px;box-shadow:0 16px 48px rgba(0,0,0,.7)">' +
//           '<div style="font-weight:700;font-size:13px;margin-bottom:10px;color:#34d399">SET RANGE</div>' +
//           '<label style="display:block;font-size:11px;color:#9fb8ab;margin-bottom:4px">MIN (e.g. 10k or 10000)</label>' +
//           '<input id="ce-m-min" value="' + esc(String(cfg.min)) + '" ' +
//           'style="width:100%;box-sizing:border-box;padding:8px 10px;margin-bottom:10px;border-radius:8px;' +
//           'border:1px solid rgba(16,185,129,.45);background:#020c08;color:#e7fff3;font-size:13px;">' +
//           '<label style="display:block;font-size:11px;color:#9fb8ab;margin-bottom:4px">MAX (blank = unlimited)</label>' +
//           '<input id="ce-m-max" value="' + esc(cfg.max === null ? '' : String(cfg.max)) + '" placeholder="unlimited" ' +
//           'style="width:100%;box-sizing:border-box;padding:8px 10px;margin-bottom:12px;border-radius:8px;' +
//           'border:1px solid rgba(16,185,129,.45);background:#020c08;color:#e7fff3;font-size:13px;">' +
//           '<div style="display:flex;gap:8px;">' +
//             '<button id="ce-m-ok" style="flex:1;cursor:pointer;padding:8px;border:0;border-radius:8px;' +
//             'background:#10b981;color:#03150e;font-weight:700;font-size:12px;">APPLY</button>' +
//             '<button id="ce-m-cancel" style="cursor:pointer;padding:8px 12px;border:1px solid rgba(255,255,255,.2);' +
//             'border-radius:8px;background:transparent;color:#cbd5e1;font-size:12px;">CANCEL</button>' +
//           '</div>' +
//         '</div>';

//       document.body.appendChild(wrap);

//       var inMin = document.getElementById('ce-m-min');
//       var inMax = document.getElementById('ce-m-max');
//       var btnOk = document.getElementById('ce-m-ok');
//       var btnCancel = document.getElementById('ce-m-cancel');

//       function close() { wrap.remove(); }

//       btnCancel.addEventListener('click', close);
//       btnOk.addEventListener('click', function () {
//         var parsedMin = parseRangeInput(inMin.value);
//         if (!parsedMin) { inMin.focus(); return; }
//         var maxTrim = String(inMax.value || '').trim();
//         var nextMax = null;
//         if (maxTrim) {
//           var parsedMax = parseRangeInput(maxTrim);
//           if (!parsedMax || parsedMax.min < parsedMin.min) { inMax.focus(); return; }
//           nextMax = parsedMax.min;
//         }
//         close();
//         onApply({ min: parsedMin.min, max: nextMax });
//       });

//       inMin.focus();
//     }

//     if (els.rangeBtn) {
//       els.rangeBtn.addEventListener('click', function () {
//         if (isExpired()) { blockEngine('LINK EXPIRED'); return; }
//         openRangeModal(function (parsed) {
//           cfg.min = parsed.min;
//           cfg.max = parsed.max;
//           processed = new WeakSet();
//           if (els.range) els.range.textContent = 'RANGE ' + formatRangeText();
//           flash('RANGE ' + (cfg.max === null ? (cfg.min + '+') : (cfg.min + '-' + cfg.max)));
//           if (running) { scan(); modalPass(); }
//         });
//       });
//     }
    
// els.rangeBtn.addEventListener('click', function () {
//       if (isExpired()) { blockEngine('LINK EXPIRED'); return; }
//       openRangeModal(function (parsed) {
//         cfg.min = parsed.min;
//         cfg.max = parsed.max;
//         processed = new WeakSet();
//         if (els.range) els.range.textContent = 'RANGE ' + formatRangeText();
//         flash('RANGE ' + (cfg.max === null ? (cfg.min + '+') : (cfg.min + '-' + cfg.max)));
//         if (running) { scan(); modalPass(); }
//       });
//     });

//     els.stop.addEventListener('click', function () {
//       if (isExpired()) { blockEngine('LINK EXPIRED'); return; }
//       if (remaining24h() <= 0) { blockEngine('24H CAP REACHED'); return; }
//       running = !running;
//       if (running) {
//         startObserver();
//         hud.classList.remove('stopped');
//         els.status.textContent = 'HUNTING ORDERS\u2026';
//         els.stop.textContent = 'STOP';
//         scan(); modalPass();
//       } else {
//         if (mo) mo.disconnect();
//         flushClicks24h();
//         hud.classList.add('stopped');
//         els.status.textContent = 'ENGINE STOPPED';
//         els.stop.textContent = 'START';
//       }
//     });

//     els.hide.addEventListener('click', function () {
//       var body = document.getElementById('ce-body');
//       var hidden = body.style.display === 'none';
//       body.style.display = hidden ? '' : 'none';
//       els.hide.textContent = hidden ? '\u2013' : '+';
//     });
//   }

//   window.CatchEngineOFF = function () {
//     running = false;
//     if (mo) mo.disconnect();
//     flushClicks24h();
//     try { if (hud) hud.remove(); } catch (e) {}
//     var st = document.getElementById('ce-style');
//     if (st) st.remove();
//     window.__CatchEngineActive = false;
//   };
//   window.autoAcceptOFF = window.CatchEngineOFF;

//   buildHUD();
//   if (isExpired()) {
//     blockEngine('LINK EXPIRED');
//     return;
//   }
//   if (remaining24h() <= 0) {
//     blockEngine('24H CAP REACHED');
//     return;
//   }
//   startObserver();
//   scan();
//   modalPass();
// })();

// /* ============================================================
//    CATCH ENGINE v4.1 — ultra-fast remote runtime + expiry + 24h cap
//    ============================================================ */
// (function () {
//   'use strict';

//   /* ---------- double-start guard ---------- */
//   if (window.__CatchEngineActive) {
//     var h0 = document.getElementById('ce-hud');
//     if (h0) {
//       h0.style.boxShadow = '0 0 0 3px rgba(245,158,11,.9)';
//       var st0 = document.getElementById('ce-status');
//       if (st0) { st0.textContent = 'ALREADY RUNNING'; st0.style.color = '#fbbf24'; }
//       setTimeout(function () {
//         h0.style.boxShadow = '';
//         if (st0 && window.__CatchEngineActive) {
//           st0.textContent = 'HUNTING ORDERS\u2026'; st0.style.color = '';
//         }
//       }, 900);
//     }
//     return;
//   }
//   window.__CatchEngineActive = true;

//   /* ---------- legacy cleanup ---------- */
//   try {
//     if (window.__autoAccept5000) clearInterval(window.__autoAccept5000);
//     if (window.__a1500mo) window.__a1500mo.disconnect();
//     if (window.__aaRun) clearInterval(window.__aaRun);
//     if (window.__aaMo) window.__aaMo.disconnect();
//     var oldHud = document.getElementById('__aa_hud');
//     if (oldHud) oldHud.remove();
//   } catch (e) {}

//   /* ---------- config from script URL + optional window.__AA_META__ ---------- */
//   var scriptEl = document.currentScript;
//   if (!scriptEl) {
//     var allScripts = document.getElementsByTagName('script');
//     for (var si = allScripts.length - 1; si >= 0; si--) {
//       if (allScripts[si].src && allScripts[si].src.indexOf('engine.js') !== -1) {
//         scriptEl = allScripts[si]; break;
//       }
//     }
//   }
//   var srcUrl = (scriptEl && scriptEl.src) || '';
//   function qp(name) {
//     var m = srcUrl.match(new RegExp('[?&]' + name + '=([^&]*)'));
//     return m ? decodeURIComponent(m[1]) : null;
//   }

//   var meta = (window.__AA_META__ && typeof window.__AA_META__ === 'object') ? window.__AA_META__ : {};
//   var cfg = {
//     min: 5000,
//     max: null,
//     lid: qp('lid') || meta.id || 'default',
//     exp: null,
//     cap24h: null
//   };

//   try {
//     var pMin = parseInt(qp('min'), 10);
//     if (!isNaN(pMin) && pMin >= 0) cfg.min = pMin;
//     var pMaxRaw = qp('max');
//     if (pMaxRaw !== null && pMaxRaw !== '') {
//       var pMax = parseInt(pMaxRaw, 10);
//       if (!isNaN(pMax) && pMax >= cfg.min) cfg.max = pMax;
//     }
//     var expRaw = qp('exp') || meta.exp;
//     if (expRaw) {
//       var expNum = Number(expRaw);
//       if (Number.isFinite(expNum) && expNum > 0) cfg.exp = expNum;
//     }
//     var capRaw = qp('cap24h') || meta.cap24h;
//     if (capRaw) {
//       var capNum = parseInt(String(capRaw), 10);
//       if (Number.isFinite(capNum) && capNum > 0) cfg.cap24h = capNum;
//     }
//   } catch (e) {}

//   /* ---------- boot splash cleanup ---------- */
//   try { var bootEl = document.getElementById('ce-boot'); if (bootEl) bootEl.remove(); } catch (e) {}

//   /* ---------- instant confirm ---------- */
//   try { window.confirm = function () { return true; }; } catch (e) {}

//   /* ---------- helpers ---------- */
//   var DAY_MS = 24 * 60 * 60 * 1000;
//   var CAP_KEY = 'ce_cap24h_' + cfg.lid;
//   var clickTimestamps = [];
//   var dirtyCapSave = false;

//   function loadClicks24h() {
//     var cutoff = Date.now() - DAY_MS;
//     try {
//       var raw = localStorage.getItem(CAP_KEY);
//       if (raw) {
//         var arr = JSON.parse(raw);
//         if (Array.isArray(arr)) {
//           clickTimestamps = arr.filter(function (t) { return typeof t === 'number' && t > cutoff; });
//           return;
//         }
//       }
//     } catch (e) {}
//     clickTimestamps = [];
//   }

//   function flushClicks24h() {
//     if (!dirtyCapSave) return;
//     dirtyCapSave = false;
//     try {
//       localStorage.setItem(CAP_KEY, JSON.stringify(clickTimestamps));
//     } catch (e) {}
//   }

//   function isExpired() {
//     return cfg.exp !== null && Date.now() > cfg.exp;
//   }

//   function remaining24h() {
//     if (cfg.cap24h === null) return Infinity;
//     var cutoff = Date.now() - DAY_MS;
//     while (clickTimestamps.length && clickTimestamps[0] <= cutoff) {
//       clickTimestamps.shift();
//     }
//     return Math.max(0, cfg.cap24h - clickTimestamps.length);
//   }

//   function recordClick24h() {
//     if (cfg.cap24h === null) return;
//     clickTimestamps.push(Date.now());
//     dirtyCapSave = true;
//   }

//   loadClicks24h();

//   function fmt(n) { try { return n.toLocaleString('en-IN'); } catch (e) { return String(n); } }
//   function tc(e) { try { return (e.textContent || e.value || '') + ''; } catch (e2) { return ''; } }
//   function it(e) { try { return (e.innerText || e.textContent || '') + ''; } catch (e2) { return ''; } }
//   function now() { return (window.performance && performance.now) ? performance.now() : Date.now(); }

//   function num(t) {
//     var s = String(t).replace(/\u00a0/g, ' ');
//     var m = s.match(/(?:\u20b9|INR|Rs\.?)\s*([\d][\d.,]{0,11})/i)
//          || s.match(/([\d][\d\s.,]{0,11})\s*(?:\u20b9|INR|Rs\.?)/i);
//     if (!m) return -1;
//     var d = m[1].replace(/\s/g, '');
//     var lc = d.lastIndexOf(','), ld = d.lastIndexOf('.');
//     if (lc > -1 && ld > -1) d = (lc > ld) ? d.replace(/\./g, '').replace(/,/g, '.') : d.replace(/,/g, '');
//     else if (lc > -1) {
//       var parts = d.split(',');
//       d = (parts[parts.length - 1].length === 2) ? d.replace(/,/g, '.') : d.replace(/,/g, '');
//     }
//     var v = parseFloat(d);
//     return isNaN(v) ? -1 : v;
//   }

//   function inRange(a) {
//     if (a < 0) return false;
//     if (cfg.max === null) return a >= cfg.min;
//     return a >= cfg.min && a <= cfg.max;
//   }

//   function visible(el) {
//     if (!el || el.disabled) return false;
//     var r = el.getBoundingClientRect();
//     return r.width > 0 && r.height > 0;
//   }

//   function labelOf(el) {
//     return tc(el).replace(/\s+/g, ' ').trim().toLowerCase();
//   }

//   function isAcceptBtn(el) {
//     var t = labelOf(el);
//     if (!t) return false;
//     if (t.indexOf('cookie') !== -1 || t.indexOf('consent') !== -1 || t.indexOf('privacy') !== -1) return false;
//     return (/accept/.test(t) && /processing/.test(t)) || /^accept\b/.test(t);
//   }

//   function amountFor(btn) {
//     var p = btn.parentElement;
//     for (var i = 0; i < 12 && p && p !== document.body; i++) {
//       var a = num(it(p));
//       if (a >= 0) return a;
//       p = p.parentElement;
//     }
//     return -1;
//   }

//   /* ultra-fast click path: direct click first, fallback pointer sequence if needed */
//   function fireClick(el) {
//     try {
//       if (typeof el.click === 'function') {
//         el.click();
//         return;
//       }
//     } catch (e) {}
//     var r = el.getBoundingClientRect();
//     var o = {
//       bubbles: true, cancelable: true, view: window,
//       clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, button: 0
//     };
//     var seq = ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'];
//     for (var i = 0; i < seq.length; i++) {
//       var t = seq[i];
//       var C = (t.indexOf('pointer') === 0 && typeof PointerEvent === 'function') ? PointerEvent : MouseEvent;
//       try { el.dispatchEvent(new C(t, o)); } catch (e2) {}
//     }
//   }

//   function esc(s) {
//     return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
//   }

//   /* ---------- state ---------- */
//   var running = true;
//   var accepted = 0;
//   var startedAt = Date.now();
//   var lastMs = null;
//   var logs = [];
//   var processed = new WeakSet();
//   var hud = null;
//   var els = {};
//   var mo = null;
//   var flashTimer = null;

//   function blockEngine(reason) {
//     running = false;
//     if (mo) mo.disconnect();
//     flushClicks24h();
//     if (hud) hud.classList.add('stopped');
//     if (els.status) {
//       els.status.textContent = reason;
//       els.status.style.color = '#f87171';
//     }
//     if (els.stop) els.stop.textContent = 'LOCKED';
//   }

//   function pushLog(line) {
//     logs.unshift(new Date().toLocaleTimeString() + '  ' + line);
//     if (logs.length > 4) logs.pop();
//   }

//   function renderLog() {
//     if (!els.log) return;
//     var frag = document.createDocumentFragment();
//     for (var i = 0; i < logs.length; i++) {
//       var d = document.createElement('div');
//       d.textContent = logs[i];
//       frag.appendChild(d);
//     }
//     els.log.replaceChildren(frag);
//   }

//   function flash(msg) {
//     if (!els.status) return;
//     els.status.textContent = msg;
//     if (flashTimer) clearTimeout(flashTimer);
//     flashTimer = setTimeout(function () {
//       if (running && els.status) els.status.textContent = 'HUNTING ORDERS\u2026';
//     }, 700);
//   }

//   /* ---------- CORE SCAN ---------- */
//   var SELECTOR = 'button,a,[role="button"],input[type="button"],input[type="submit"]';

//   function scan() {
//     if (!running) return;
//     if (isExpired()) { blockEngine('LINK EXPIRED'); return; }
//     if (remaining24h() <= 0) { blockEngine('24H CAP REACHED'); return; }

//     try {
//       var nodes = document.querySelectorAll(SELECTOR);
//       for (var i = 0; i < nodes.length; i++) {
//         if (remaining24h() <= 0) { blockEngine('24H CAP REACHED'); return; }
//         var el = nodes[i];
//         if (processed.has(el)) continue;
//         if (hud && hud.contains(el)) continue;
//         if (!isAcceptBtn(el)) { processed.add(el); continue; }
//         if (!visible(el)) continue;
//         var amt = amountFor(el);
//         if (amt < 0 || !inRange(amt)) { processed.add(el); continue; }

//         processed.add(el);
//         var c0 = now();
//         fireClick(el);
//         lastMs = Math.max(1, Math.round(now() - c0));
//         accepted++;
//         recordClick24h();

//         if (els.accepted) els.accepted.textContent = String(accepted);
//         if (els.react) els.react.textContent = String(lastMs);
//         if (els.cap) els.cap.textContent = String(remaining24h());
//         pushLog('+ \u20b9' + fmt(amt) + '  (' + lastMs + 'ms)');
//         renderLog();
//         flash('CAUGHT \u20b9' + fmt(amt));
//       }
//     } catch (e) {}
//     flushClicks24h();
//   }

//   function modalPass() {
//     if (!running || isExpired() || remaining24h() <= 0) return;
//     try {
//       var dlg = document.querySelectorAll('[role="dialog"],[role="alertdialog"],[class*="modal"],[class*="popup"],[class*="dialog"],[class*="confirm"],[class*="swal"]');
//       for (var i = 0; i < dlg.length; i++) {
//         var d = dlg[i];
//         if (hud && hud.contains(d)) continue;
//         if (!(d.offsetWidth || d.offsetHeight || d.getClientRects().length)) continue;
//         var btns = d.querySelectorAll(SELECTOR);
//         for (var j = 0; j < btns.length; j++) {
//           var b = btns[j];
//           if (processed.has(b) || (hud && hud.contains(b))) continue;
//           var t = labelOf(b);
//           if (!t) continue;
//           if (/accept|confirm|continue|process|yes|ok\b|proceed|approve/.test(t) &&
//               !/cancel|close|decline|later|dismiss/.test(t) && visible(b)) {
//             processed.add(b);
//             fireClick(b);
//             return;
//           }
//         }
//       }
//     } catch (e) {}
//   }

//   /* childList-only observer for lower CPU overhead */
//   var scanQueued = false;
//   function queueScan() {
//     if (scanQueued || !running) return;
//     scanQueued = true;
//     var raf = window.requestAnimationFrame || function (f) { setTimeout(f, 8); };
//     raf.call(window, function () {
//       scanQueued = false;
//       scan();
//       modalPass();
//     });
//   }

// var ov = window.__CE_OVERRIDE__;
// if (ov && typeof ov.min === 'number' && ov.min > 0) cfg.min = ov.min;
// if (ov && typeof ov.max === 'number' && ov.max >= cfg.min) cfg.max = ov.max;
// try { delete window.__CE_OVERRIDE__; } catch (e) {}

//   function startObserver() {
//     if (mo) mo.disconnect();
//     mo = new MutationObserver(queueScan);
//     mo.observe(document.body || document.documentElement, { childList: true, subtree: true });
//   }

//   setInterval(function () { if (running) { scan(); modalPass(); } }, 450);
//   document.addEventListener('visibilitychange', function () {
//     if (!document.hidden && running) { scan(); modalPass(); }
//   });
//   window.addEventListener('pagehide', flushClicks24h);

//   /* ---------- HUD ---------- */
//   var CSS = [
//     '#ce-hud{position:fixed;top:14px;right:14px;z-index:2147483647;width:256px;background:rgba(3,15,10,.94);color:#e7fff3;border:1px solid rgba(16,185,129,.45);border-radius:14px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;box-shadow:0 10px 34px rgba(0,0,0,.55);user-select:none;overflow:hidden}',
//     '#ce-head{display:flex;align-items:center;gap:7px;padding:9px 12px;cursor:move;background:rgba(16,185,129,.10);border-bottom:1px solid rgba(16,185,129,.25)}',
//     '#ce-dot{width:8px;height:8px;border-radius:50%;background:#10b981;box-shadow:0 0 8px #10b981}',
//     '#ce-title{font-weight:700;letter-spacing:.12em;font-size:11px}',
//     '#ce-ver{font-size:9px;color:#34d399;border:1px solid rgba(52,211,153,.4);border-radius:4px;padding:1px 4px}',
//     '#ce-hide{margin-left:auto;all:unset;cursor:pointer;color:#9fb8ab;font-size:14px;padding:0 4px}',
//     '#ce-body{padding:10px 12px 12px}',
//     '#ce-status{font-weight:700;font-size:12px;color:#34d399;margin-bottom:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
//     '#ce-range{font-size:10px;color:#9fb8ab;margin-bottom:9px}',
//     '#ce-stats{display:flex;gap:6px;margin-bottom:9px}',
//     '#ce-stats>div{flex:1;text-align:center;background:rgba(16,185,129,.08);border:1px solid rgba(16,185,129,.2);border-radius:8px;padding:6px 2px}',
//     '#ce-stats b{display:block;font-size:13px;color:#a7f3d0}',
//     '#ce-stats span{font-size:8px;color:#7ea393}',
//     '#ce-log{min-height:46px;max-height:68px;overflow:hidden;font-size:10px;line-height:1.7;color:#8fd9b6;background:rgba(0,0,0,.28);border-radius:8px;padding:5px 8px;margin-bottom:9px}',
//     '#ce-actions{display:flex;gap:7px}',
//     '#ce-stop{all:unset;cursor:pointer;flex:1;text-align:center;background:#ef4444;color:#fff;border-radius:8px;padding:7px 0;font-size:10px;font-weight:700}',
//     '#ce-hud.stopped #ce-stop{background:#6b7280}'
//   ].join('');

//   function buildHUD() {
//     var style = document.createElement('style');
//     style.id = 'ce-style';
//     style.textContent = CSS;
//     document.head.appendChild(style);

//     var rangeTxt = cfg.max === null
//       ? '\u20b9' + fmt(cfg.min) + ' \u2191 unlimited'
//       : '\u20b9' + fmt(cfg.min) + ' \u2013 \u20b9' + fmt(cfg.max);

//     hud = document.createElement('div');
//     hud.id = 'ce-hud';
//     hud.innerHTML =
//       '<div id="ce-head">' +
//         '<span id="ce-dot"></span>' +
//         '<span id="ce-title">CATCH ENGINE</span>' +
//         '<span id="ce-ver">v4.1</span>' +
//         '<button id="ce-hide" title="Minimize">\u2013</button>' +
//       '</div>' +
//       '<div id="ce-body">' +
//         '<div id="ce-status">HUNTING ORDERS\u2026</div>' +
//         '<div id="ce-range">RANGE ' + esc(rangeTxt) + '</div>' +
//         '<div id="ce-stats">' +
//           '<div><b id="ce-accepted">0</b><span>ACCEPTED</span></div>' +
//           '<div><b id="ce-cap">' + (cfg.cap24h === null ? '\u221e' : String(remaining24h())) + '</b><span>24H LEFT</span></div>' +
//           '<div><b id="ce-react">\u2014</b><span>REACT ms</span></div>' +
//         '</div>' +
//         '<div id="ce-log"></div>' +
//         '<div id="ce-actions"><button id="ce-stop">STOP</button></div>' +
//       '</div>';
//     document.body.appendChild(hud);

//     els.status = document.getElementById('ce-status');
//     els.range = document.getElementById('ce-range');
//     els.accepted = document.getElementById('ce-accepted');
//     els.cap = document.getElementById('ce-cap');
//     els.react = document.getElementById('ce-react');
//     els.log = document.getElementById('ce-log');
//     els.stop = document.getElementById('ce-stop');
//     els.hide = document.getElementById('ce-hide');
//     els.head = document.getElementById('ce-head');

//     els.stop.addEventListener('click', function () {
//       if (isExpired()) { blockEngine('LINK EXPIRED'); return; }
//       if (remaining24h() <= 0) { blockEngine('24H CAP REACHED'); return; }
//       running = !running;
//       if (running) {
//         startObserver();
//         hud.classList.remove('stopped');
//         els.status.textContent = 'HUNTING ORDERS\u2026';
//         els.stop.textContent = 'STOP';
//         scan(); modalPass();
//       } else {
//         if (mo) mo.disconnect();
//         flushClicks24h();
//         hud.classList.add('stopped');
//         els.status.textContent = 'ENGINE STOPPED';
//         els.stop.textContent = 'START';
//       }
//     });

//     els.hide.addEventListener('click', function () {
//       var body = document.getElementById('ce-body');
//       var hidden = body.style.display === 'none';
//       body.style.display = hidden ? '' : 'none';
//       els.hide.textContent = hidden ? '\u2013' : '+';
//     });
//   }

//   window.CatchEngineOFF = function () {
//     running = false;
//     if (mo) mo.disconnect();
//     flushClicks24h();
//     try { if (hud) hud.remove(); } catch (e) {}
//     var st = document.getElementById('ce-style');
//     if (st) st.remove();
//     window.__CatchEngineActive = false;
//   };
//   window.autoAcceptOFF = window.CatchEngineOFF;

//   buildHUD();
//   if (isExpired()) {
//     blockEngine('LINK EXPIRED');
//     return;
//   }
//   if (remaining24h() <= 0) {
//     blockEngine('24H CAP REACHED');
//     return;
//   }
//   startObserver();
//   scan();
//   modalPass();
// })();