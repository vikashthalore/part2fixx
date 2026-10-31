/* ============================================================
   CATCH ENGINE v4 — remote runtime
   Ye file panel page ke loader-link se load hoti hai.
   Users ko iska pata nahi hota — ye internal runtime hai.
   Config: engine.js?min=10000&max=30000   (max khali = unlimited)
   Band: HUD par STOP button  |  CatchEngineOFF()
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
      }, 1200);
    }
    return;
  }
  window.__CatchEngineActive = true;

  /* ---------- purani versions ka cleanup (v2/v3 console scripts) ---------- */
  try {
    if (window.__autoAccept5000) clearInterval(window.__autoAccept5000);
    if (window.__a1500mo) window.__a1500mo.disconnect();
    if (window.__aaRun) clearInterval(window.__aaRun);
    if (window.__aaMo) window.__aaMo.disconnect();
    var oldHud = document.getElementById('__aa_hud');
    if (oldHud) oldHud.remove();
  } catch (e) {}

  /* ---------- config: script URL ke params se aata hai ---------- */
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
  var cfg = { min: 5000, max: null };
  try {
    var pMin = parseInt(qp('min'), 10);
    if (!isNaN(pMin) && pMin >= 0) cfg.min = pMin;
    var pMaxRaw = qp('max');
    if (pMaxRaw !== null && pMaxRaw !== '') {
      var pMax = parseInt(pMaxRaw, 10);
      if (!isNaN(pMax) && pMax >= cfg.min) cfg.max = pMax;
    }
  } catch (e) {}

  /* ---------- boot splash hatao ---------- */
  try { var bootEl = document.getElementById('ce-boot'); if (bootEl) bootEl.remove(); } catch (e) {}

  /* ---------- confirm dialog = instant OK (koi modal wait nahi) ---------- */
  try { window.confirm = function () { return true; }; } catch (e) {}

  /* ---------- helpers ---------- */
  function fmt(n) { try { return n.toLocaleString('en-IN'); } catch (e) { return String(n); } }
  function tc(e) { try { return (e.textContent || e.value || '') + ''; } catch (e2) { return ''; } }
  /* innerText: visual line-breaks preserve karta hai — amount parsing ke liye zaroori
     (textContent me "USDT/INR" + "₹14,000" + "27s" merge ho jate hain) */
  function it(e) { try { return (e.innerText || e.textContent || '') + ''; } catch (e2) { return ''; } }
  function now() { return (window.performance && performance.now) ? performance.now() : Date.now(); }

  /* proven amount parser (v2/v3 base) + tightened:
     - symbol-anchored capture me sirf digits/commas/dots (koi whitespace nahi)
       isliye "INR\n₹14,000\n27s" sirf 14000 dega, merge nahi hoga
     - number-first format ("12 500 INR") ke liye bounded whitespace fallback */
  function num(t) {
    var s = String(t).replace(/\u00a0/g, ' ');
    var m = s.match(/(?:\u20b9|INR|Rs\.?)\s*([\d][\d.,]{0,11})/i)
         || s.match(/([\d][\d\s.,]{0,11})\s*(?:\u20b9|INR|Rs\.?)/i);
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
  function inRange(a) {
    if (a < 0) return false;
    if (cfg.max === null) return a >= cfg.min;
    return a >= cfg.min && a <= cfg.max;
  }
  function visible(el) {
    if (!el || el.disabled) return false;
    var r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }
  function labelOf(el) {
    return tc(el).replace(/\s+/g, ' ').trim().toLowerCase();
  }
  function isAcceptBtn(el) {
    var t = labelOf(el);
    if (!t) return false;
    /* cookie / T&C banners ko kabhi mat chhedo */
    if (t.indexOf('cookie') !== -1 || t.indexOf('consent') !== -1 || t.indexOf('privacy') !== -1) return false;
    return (/accept/.test(t) && /processing/.test(t)) || /^accept\b/.test(t);
  }
  /* button se upar walk — pehla parseable currency amount hi us row ka amount hai */
  function amountFor(btn) {
    var p = btn.parentElement;
    for (var i = 0; i < 12 && p && p !== document.body; i++) {
      var a = num(it(p));
      if (a >= 0) return a;
      p = p.parentElement;
    }
    return -1;
  }
  /* full pointer event sequence — React/Angular/jQuery sab handle */
  function fireClick(el) {
    var r = el.getBoundingClientRect();
    var o = {
      bubbles: true, cancelable: true, view: window,
      clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, button: 0
    };
    var seq = ['pointerover', 'pointerenter', 'pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'];
    for (var i = 0; i < seq.length; i++) {
      var t = seq[i];
      var C = (t.indexOf('pointer') === 0 && typeof PointerEvent === 'function') ? PointerEvent : MouseEvent;
      try { el.dispatchEvent(new C(t, o)); } catch (e) { try { el.click(); } catch (e2) {} }
    }
    try { if (typeof el.click === 'function') el.click(); } catch (e) {}
  }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  /* ---------- state ---------- */
  var running = true;
  var accepted = 0;
  var startedAt = Date.now();
  var lastMs = null;
  var logs = [];
  var processed = new WeakSet();
  var hud = null;
  var els = {};
  var mo = null;
  var flashTimer = null;

  function pushLog(line) {
    logs.unshift(new Date().toLocaleTimeString() + '  ' + line);
    if (logs.length > 4) logs.pop();
  }
  function renderLog() {
    if (!els.log) return;
    var h = '';
    for (var i = 0; i < logs.length; i++) h += '<div>' + esc(logs[i]) + '</div>';
    els.log.innerHTML = h;
  }
  function flash(msg) {
    if (!els.status) return;
    els.status.textContent = msg;
    if (flashTimer) clearTimeout(flashTimer);
    flashTimer = setTimeout(function () {
      if (running && els.status) els.status.textContent = 'HUNTING ORDERS\u2026';
    }, 900);
  }

  /* ---------- CORE SCAN (turbo: event-driven + rAF-coalesced) ---------- */
  function scan() {
    if (!running) return;
    try {
      var nodes = document.querySelectorAll('button, a, [role="button"], input[type="button"], input[type="submit"]');
      for (var i = 0; i < nodes.length; i++) {
        var el = nodes[i];
        if (processed.has(el)) continue;
        if (hud && hud.contains(el)) continue;
        if (!isAcceptBtn(el)) { processed.add(el); continue; }
        if (!visible(el)) continue; /* abhi chhupa hai — agli baar dobara check */
        var amt = amountFor(el);
        if (amt < 0 || !inRange(amt)) { processed.add(el); continue; }
        /* CATCH! */
        processed.add(el);
        var c0 = now();
        fireClick(el);
        lastMs = Math.max(1, Math.round(now() - c0));
        accepted++;
        if (els.accepted) els.accepted.textContent = String(accepted);
        if (els.react) els.react.textContent = String(lastMs);
        pushLog('+ \u20b9' + fmt(amt) + '  (' + lastMs + 'ms)');
        renderLog();
        flash('CAUGHT \u20b9' + fmt(amt));
      }
    } catch (e) {}
  }

  /* confirm popups jo window.confirm se nahi aate (custom modals) */
  function modalPass() {
    if (!running) return;
    try {
      var dlg = document.querySelectorAll('[role="dialog"], [role="alertdialog"], [class*="modal"], [class*="popup"], [class*="dialog"], [class*="confirm"], [class*="swal"]');
      for (var i = 0; i < dlg.length; i++) {
        var d = dlg[i];
        if (hud && hud.contains(d)) continue;
        if (!(d.offsetWidth || d.offsetHeight || d.getClientRects().length)) continue;
        var btns = d.querySelectorAll('button, [role="button"], a, input[type="button"], input[type="submit"]');
        for (var j = 0; j < btns.length; j++) {
          var b = btns[j];
          if (processed.has(b) || (hud && hud.contains(b))) continue;
          var t = labelOf(b);
          if (!t) continue;
          if (/accept|confirm|continue|process|yes|ok\b|proceed|approve/.test(t) &&
              !/cancel|close|decline|later|dismiss/.test(t) && visible(b)) {
            processed.add(b);
            var c0 = now();
            fireClick(b);
            lastMs = Math.max(1, Math.round(now() - c0));
            pushLog('\u203a popup "' + esc(t) + '" auto-OK');
            renderLog();
            return; /* ek pass me ek hi — agla mutation aayega */
          }
        }
      }
    } catch (e) {}
  }

  /* mutation -> rAF coalesced scan (0-16ms reaction, CPU friendly) */
  var scanQueued = false;
  function queueScan() {
    if (scanQueued || !running) return;
    scanQueued = true;
    var raf = window.requestAnimationFrame || function (f) { setTimeout(f, 16); };
    raf.call(window, function () {
      scanQueued = false;
      scan();
      modalPass();
    });
  }
  function startObserver() {
    if (mo) mo.disconnect();
    mo = new MutationObserver(queueScan);
    mo.observe(document.documentElement, { childList: true, subtree: true, attributes: true });
  }
  /* background tab / rAF-throttle safety net */
  setInterval(function () { if (running) { scan(); modalPass(); } }, 700);
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && running) { scan(); modalPass(); }
  });

  /* ---------- HUD ---------- */
  var CSS = [
    '#ce-hud{position:fixed;top:14px;right:14px;z-index:2147483647;width:256px;background:rgba(3,15,10,.94);color:#e7fff3;border:1px solid rgba(16,185,129,.45);border-radius:14px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;box-shadow:0 10px 34px rgba(0,0,0,.55);user-select:none;overflow:hidden}',
    '#ce-head{display:flex;align-items:center;gap:7px;padding:9px 12px;cursor:move;background:rgba(16,185,129,.10);border-bottom:1px solid rgba(16,185,129,.25)}',
    '#ce-dot{width:8px;height:8px;border-radius:50%;background:#10b981;box-shadow:0 0 8px #10b981;animation:ce-pulse 1.2s infinite}',
    '@keyframes ce-pulse{0%,100%{opacity:1}50%{opacity:.35}}',
    '#ce-title{font-weight:700;letter-spacing:.12em;font-size:11px}',
    '#ce-ver{font-size:9px;color:#34d399;border:1px solid rgba(52,211,153,.4);border-radius:4px;padding:1px 4px}',
    '#ce-hide{margin-left:auto;all:unset;cursor:pointer;color:#9fb8ab;font-size:14px;padding:0 4px;line-height:1}',
    '#ce-body{padding:10px 12px 12px}',
    '#ce-status{font-weight:700;font-size:12px;letter-spacing:.06em;color:#34d399;margin-bottom:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#ce-range{font-size:10px;color:#9fb8ab;letter-spacing:.04em;margin-bottom:9px}',
    '#ce-stats{display:flex;gap:6px;margin-bottom:9px}',
    '#ce-stats>div{flex:1;text-align:center;background:rgba(16,185,129,.08);border:1px solid rgba(16,185,129,.2);border-radius:8px;padding:6px 2px}',
    '#ce-stats b{display:block;font-size:14px;color:#a7f3d0}',
    '#ce-stats span{font-size:8px;letter-spacing:.08em;color:#7ea393}',
    '#ce-log{min-height:46px;max-height:68px;overflow:hidden;font-size:10px;line-height:1.7;color:#8fd9b6;background:rgba(0,0,0,.28);border-radius:8px;padding:5px 8px;margin-bottom:9px}',
    '#ce-log div{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '#ce-log:empty::after{content:"\\2014 waiting for orders \\2014";color:#5f7f72}',
    '#ce-settings{flex-direction:column;gap:6px;margin-bottom:9px}',
    '#ce-settings input{all:unset;background:rgba(0,0,0,.3);border:1px solid rgba(16,185,129,.3);border-radius:7px;padding:6px 8px;font:inherit;font-size:11px;color:#e7fff3;width:auto}',
    '#ce-settings input::placeholder{color:#5f7f72}',
    '#ce-apply{all:unset;cursor:pointer;text-align:center;background:#10b981;color:#03140c;font-weight:700;font-size:10px;letter-spacing:.1em;border-radius:7px;padding:6px}',
    '#ce-actions{display:flex;gap:7px}',
    '#ce-gear{all:unset;cursor:pointer;flex:1;text-align:center;border:1px solid rgba(16,185,129,.4);border-radius:8px;padding:7px 0;font-size:10px;font-weight:700;letter-spacing:.1em;color:#34d399}',
    '#ce-stop{all:unset;cursor:pointer;flex:1;text-align:center;background:#ef4444;color:#fff;border-radius:8px;padding:7px 0;font-size:10px;font-weight:700;letter-spacing:.1em}',
    '#ce-hud.stopped #ce-dot{background:#6b7280;box-shadow:none;animation:none}',
    '#ce-hud.stopped #ce-status{color:#9ca3af}',
    '#ce-hud.stopped #ce-stop{background:#10b981;color:#03140c}'
  ].join('');

  function buildHUD() {
    var style = document.createElement('style');
    style.id = 'ce-style';
    style.textContent = CSS;
    document.head.appendChild(style);

    var rangeTxt = cfg.max === null
      ? '\u20b9' + fmt(cfg.min) + ' \u2191 unlimited'
      : '\u20b9' + fmt(cfg.min) + ' \u2013 \u20b9' + fmt(cfg.max);

    hud = document.createElement('div');
    hud.id = 'ce-hud';
    hud.innerHTML =
      '<div id="ce-head">' +
        '<span id="ce-dot"></span>' +
        '<span id="ce-title">CATCH ENGINE</span>' +
        '<span id="ce-ver">v4</span>' +
        '<button id="ce-hide" title="Minimize">\u2013</button>' +
      '</div>' +
      '<div id="ce-body">' +
        '<div id="ce-status">HUNTING ORDERS\u2026</div>' +
        '<div id="ce-range">RANGE ' + esc(rangeTxt) + '</div>' +
        '<div id="ce-stats">' +
          '<div><b id="ce-accepted">0</b><span>ACCEPTED</span></div>' +
          '<div><b id="ce-speed">0.0</b><span>PER MIN</span></div>' +
          '<div><b id="ce-react">\u2014</b><span>REACT ms</span></div>' +
        '</div>' +
        '<div id="ce-log"></div>' +
        '<div id="ce-settings" style="display:none">' +
          '<input id="ce-set-min" inputmode="numeric" placeholder="MIN amount">' +
          '<input id="ce-set-max" inputmode="numeric" placeholder="MAX (khali = unlimited)">' +
          '<button id="ce-apply">APPLY RANGE</button>' +
        '</div>' +
        '<div id="ce-actions">' +
          '<button id="ce-gear">RANGE</button>' +
          '<button id="ce-stop">STOP</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(hud);

    els.status = document.getElementById('ce-status');
    els.range = document.getElementById('ce-range');
    els.accepted = document.getElementById('ce-accepted');
    els.speed = document.getElementById('ce-speed');
    els.react = document.getElementById('ce-react');
    els.log = document.getElementById('ce-log');
    els.settings = document.getElementById('ce-settings');
    els.setMin = document.getElementById('ce-set-min');
    els.setMax = document.getElementById('ce-set-max');
    els.apply = document.getElementById('ce-apply');
    els.gear = document.getElementById('ce-gear');
    els.stop = document.getElementById('ce-stop');
    els.hide = document.getElementById('ce-hide');
    els.head = document.getElementById('ce-head');

    /* STOP / START */
    els.stop.addEventListener('click', function () { setRunning(!running); });

    /* RANGE settings */
    els.gear.addEventListener('click', function () {
      var open = els.settings.style.display !== 'none';
      els.settings.style.display = open ? 'none' : 'flex';
      if (!open) {
        els.setMin.value = String(cfg.min);
        els.setMax.value = cfg.max === null ? '' : String(cfg.max);
        els.setMin.focus();
      }
    });
    els.apply.addEventListener('click', function () {
      var nmin = parseInt(String(els.setMin.value).replace(/[^\d]/g, ''), 10);
      if (!isNaN(nmin) && nmin >= 0) cfg.min = nmin;
      var rawMax = String(els.setMax.value).replace(/[^\d]/g, '');
      if (rawMax === '') {
        cfg.max = null;
      } else {
        var nmax = parseInt(rawMax, 10);
        if (!isNaN(nmax)) {
          if (nmax < cfg.min) { flash('MAX, MIN se bada hona chahiye'); return; }
          cfg.max = nmax;
        }
      }
      els.range.textContent = 'RANGE ' + (cfg.max === null
        ? '\u20b9' + fmt(cfg.min) + ' \u2191 unlimited'
        : '\u20b9' + fmt(cfg.min) + ' \u2013 \u20b9' + fmt(cfg.max));
      processed = new WeakSet(); /* nayi range me purane skipped buttons dobara evaluate ho sakein */
      els.settings.style.display = 'none';
      flash('RANGE UPDATED');
      scan();
    });

    /* minimize */
    els.hide.addEventListener('click', function () {
      var body = document.getElementById('ce-body');
      var hidden = body.style.display === 'none';
      body.style.display = hidden ? '' : 'none';
      els.hide.textContent = hidden ? '\u2013' : '+';
    });

    /* drag by header */
    var drag = false, sx = 0, sy = 0, ox = 0, oy = 0;
    els.head.addEventListener('mousedown', function (e) {
      if (e.target === els.hide) return;
      drag = true;
      var r = hud.getBoundingClientRect();
      ox = r.left; oy = r.top; sx = e.clientX; sy = e.clientY;
      hud.style.right = 'auto'; hud.style.left = ox + 'px'; hud.style.top = oy + 'px';
      e.preventDefault();
    });
    document.addEventListener('mousemove', function (e) {
      if (!drag) return;
      hud.style.left = Math.max(4, Math.min(window.innerWidth - 80, ox + e.clientX - sx)) + 'px';
      hud.style.top = Math.max(4, Math.min(window.innerHeight - 40, oy + e.clientY - sy)) + 'px';
    });
    document.addEventListener('mouseup', function () { drag = false; });
  }

  function setRunning(on) {
    running = on;
    if (on) {
      startObserver();
      hud.classList.remove('stopped');
      els.status.textContent = 'HUNTING ORDERS\u2026';
      els.stop.textContent = 'STOP';
      scan(); modalPass();
    } else {
      if (mo) mo.disconnect();
      hud.classList.add('stopped');
      els.status.textContent = 'ENGINE STOPPED';
      els.stop.textContent = 'START';
      if (els.speed) els.speed.textContent = '0.0';
    }
  }

  /* speed ticker */
  setInterval(function () {
    if (!hud || !running) return;
    var mins = (Date.now() - startedAt) / 60000;
    els.speed.textContent = (accepted / Math.max(mins, 0.1)).toFixed(1);
  }, 400);

  /* kill switches */
  window.CatchEngineOFF = function () {
    setRunning(false);
    try { if (hud) hud.remove(); } catch (e) {}
    var st = document.getElementById('ce-style');
    if (st) st.remove();
    window.__CatchEngineActive = false;
  };
  window.autoAcceptOFF = window.CatchEngineOFF; /* purani compatibility */

  /* ---------- BOOT ---------- */
  buildHUD();
  startObserver();
  scan();
  modalPass();
})();
