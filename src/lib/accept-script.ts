/**
 * Auto Accept Script Generator
 * ----------------------------
 * Ye module panel ke MIN-MAX config se ek ready-to-paste console script
 * aur bookmarklet URL banata hai. Generated script 100% standalone hai:
 * - koi server call nahi
 * - koi password nahi maangti
 * - sab kuch jis page par paste hoti hai wahi par chalti hai
 *
 * NOTE: Normal template literal use ho raha hai (String.raw NAHI), kyunki
 * bun ka transpiler raw strings me non-ASCII re-encode kar deta hai.
 * Isliye regex backslashes source me double (\\) likhe gaye hain.
 */

export interface AcceptConfig {
  /** Sabse chhota amount (INR) — isse kam wali rows par click nahi hoga */
  min: number;
  /** Sabse bada amount (INR) — null ka matlab "koi upper limit nahi" */
  max: number | null;
}

/**
 * Full console script banata hai. Backslashes double isliye hain taki
 * generated text me regex escapes (`\d`, `\s`, `\u00a0`) as-is aayein.
 */
export function buildAcceptScript(config: AcceptConfig): string {
  const min = Math.max(0, Math.floor(config.min || 0));
  const maxLiteral =
    config.max === null ? 'Infinity' : String(Math.max(min, Math.floor(config.max)));

  return `/* ==========================================================
   AUTO ACCEPT v3 — RANGE ENGINE (panel generated)
   Range: MIN se MAX (Infinity = koi upper limit nahi)
   Band karne ke liye:  autoAcceptOFF()   ya badge par STOP
   Ye script koi password nahi maangti, koi data bahar nahi
   bhejti — sirf Accept buttons par click karti hai.
   ========================================================== */
(function () {
  'use strict';

  /* --- purani versions ka cleanup (v2 + v3) --- */
  if (window.__autoAccept5000) { clearInterval(window.__autoAccept5000); window.__autoAccept5000 = null; }
  if (window.__a1500mo) { window.__a1500mo.disconnect(); window.__a1500mo = null; }
  if (window.__aaRun) { clearInterval(window.__aaRun); window.__aaRun = null; }
  if (window.__aaMo) { window.__aaMo.disconnect(); window.__aaMo = null; }
  var oldHud = document.getElementById('__aa_hud');
  if (oldHud && oldHud.remove) oldHud.remove();

  /* --- CONFIG (panel se aayi hai) --- */
  var MIN = ${min};
  var MAX = ${maxLiteral}; /* Infinity = MIN se upar sab */

  var clicks = 0;
  var lastClick = new WeakMap();
  var hudCount = null;

  function fmt(n) {
    try { return n.toLocaleString('en-IN'); } catch (_) { return String(n); }
  }

  function txt(e) {
    try { return (e.innerText || e.textContent || '').trim(); } catch (_) { return ''; }
  }

  /* "1,20,000.50 INR", "INR 5000", "Rs. 12,000", "12,500" — sab handle karta hai */
  function num(t) {
    var clean = String(t).replace(/\\u00a0/g, ' ').replace(/₹/g, '');
    var m = clean.match(/([\\d][\\d\\s.,]*)\\s*(?:INR|Rs)/i) || clean.match(/(?:INR|Rs)\\.?\\s*([\\d][\\d\\s.,]*)/i);
    if (!m) m = String(t).match(/₹\\s*([\\d][\\d\\s.,]*)/); /* fallback: sirf ₹ wala amount */
    if (!m) return -1;
    var s = m[1].replace(/\\s/g, '');
    var lc = s.lastIndexOf(','), ld = s.lastIndexOf('.');
    if (lc > -1 && ld > -1) s = (lc > ld) ? s.replace(/\\./g, '').replace(/,/g, '.') : s.replace(/,/g, '');
    else if (lc > -1) { var p = s.split(','); s = (p[p.length - 1].length === 2) ? s.replace(/,/g, '.') : s.replace(/,/g, ''); }
    var v = parseFloat(s);
    return isNaN(v) ? -1 : v;
  }

  function isAcceptBtn(el) {
    var t = txt(el).toLowerCase().replace(/\\s+/g, ' ').trim();
    return !!t && (/accept/.test(t) && /processing/.test(t) || /^accept\\b/.test(t));
  }

  /* MIN-MAX range check — row se amount na mile to skip (safe side) */
  function inRange(amt) {
    if (amt < 0) return false;
    if (MAX === Infinity) return amt >= MIN;
    return amt >= MIN && amt <= MAX;
  }

  function findRowFor(btn) {
    var p = btn.parentElement;
    for (var i = 0; i < 14 && p && p !== document.body; i++) {
      if (/INR|₹|Rs\\.?/i.test(txt(p))) return p;
      p = p.parentElement;
    }
    return null;
  }

  function fireClick(el) {
    var r = el.getBoundingClientRect();
    var o = { bubbles: true, cancelable: true, view: window, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 };
    ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'].forEach(function (t) {
      var E = t.indexOf('pointer') === 0 ? (window.PointerEvent || MouseEvent) : MouseEvent;
      try { el.dispatchEvent(new E(t, o)); } catch (_) { el.click(); }
    });
    if (!el.__aaFired) { try { el.click(); } catch (_) {} el.__aaFired = 1; }
  }

  /* Confirmation popup khud confirm karta hai (agar aata ho) */
  function confirmModal() {
    document.querySelectorAll('[role="dialog"], [class*="modal"], [class*="popup"], [class*="dialog"]').forEach(function (m) {
      if (!(m.offsetWidth || m.offsetHeight)) return;
      if (m.querySelector('#__aa_hud')) return;
      m.querySelectorAll('button, [role="button"]').forEach(function (b) {
        var t = txt(b).toLowerCase();
        if (/accept|confirm|continue|process|yes/.test(t) && !/cancel|close|decline/.test(t) && !b.disabled) {
          b.click();
          console.log('%c👉 POPUP CONFIRM clicked', 'color:#00c853;font-weight:bold');
        }
      });
    });
  }

  /* --- HUD BADGE (screen corner me) --- */
  function buildHUD() {
    var hud = document.createElement('div');
    hud.id = '__aa_hud';
    var label = (MAX === Infinity) ? '₹' + fmt(MIN) + '+' : '₹' + fmt(MIN) + ' – ₹' + fmt(MAX);
    hud.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483647;display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:12px;background:rgba(5,22,13,.94);color:#eafff2;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;font-size:12px;font-weight:600;line-height:1.4;box-shadow:0 8px 30px rgba(0,0,0,.45);border:1px solid rgba(0,200,83,.55);user-select:none;';
    hud.innerHTML =
      '<span style="width:8px;height:8px;border-radius:50%;background:#00e676;box-shadow:0 0 8px #00e676;display:inline-block;"></span>' +
      '<span>AUTO ACCEPT <b style="color:#00e676;">• ' + label + '</b></span>' +
      '<span id="__aa_count" style="opacity:.85;">Clicks: 0</span>' +
      '<button id="__aa_stop" style="all:unset;cursor:pointer;padding:5px 11px;border-radius:8px;background:#ff5252;color:#fff;font-family:inherit;font-size:11px;font-weight:700;">STOP</button>';
    document.body.appendChild(hud);
    hudCount = document.getElementById('__aa_count');
    var stopBtn = document.getElementById('__aa_stop');
    if (stopBtn) stopBtn.addEventListener('click', function () { stopAll(); });
  }

  function stopAll() {
    if (window.__aaRun) { clearInterval(window.__aaRun); window.__aaRun = null; }
    if (window.__aaMo) { window.__aaMo.disconnect(); window.__aaMo = null; }
    var h = document.getElementById('__aa_hud');
    if (h && h.remove) h.remove();
    console.log('%c🛑 AUTO ACCEPT OFF', 'color:#ff5252;font-size:14px;font-weight:bold');
  }
  window.autoAcceptOFF = stopAll;

  /* --- MAIN SCAN LOOP --- */
  function scan() {
    document.querySelectorAll('button, [role="button"]').forEach(function (el) {
      if (!isAcceptBtn(el) || el.disabled) return;
      var row = findRowFor(el);
      var amt = row ? num(txt(row)) : -1;
      if (inRange(amt)) {
        var last = lastClick.get(el) || 0;
        if (Date.now() - last > 5000) {
          lastClick.set(el, Date.now());
          fireClick(el);
          clicks++;
          if (hudCount) hudCount.textContent = 'Clicks: ' + clicks;
          console.log('%c👉 CLICKED — ' + fmt(amt) + ' INR (' + new Date().toLocaleTimeString() + ')', 'color:#00c853;font-weight:bold');
        }
      }
    });
    confirmModal();
  }

  buildHUD();
  var mo = new MutationObserver(function () { setTimeout(scan, 80); });
  mo.observe(document.body, { childList: true, subtree: true });
  window.__aaMo = mo;

  scan();
  window.__aaRun = setInterval(scan, 400);

  var rangeTxt = (MAX === Infinity) ? '₹' + fmt(MIN) + '+' : '₹' + fmt(MIN) + ' – ₹' + fmt(MAX);
  console.log('%c✅ AUTO ACCEPT v3 ACTIVE — ' + rangeTxt, 'color:#00c853;font-size:14px;font-weight:bold');
  console.log('%c❌ Band: badge par STOP, ya autoAcceptOFF()', 'color:#ff5252;font-size:13px');
})();`;
}

/** Bookmarklet URL: javascript: + encoded script (bookmarks bar par drag karne ke liye) */
export function buildBookmarkletUrl(script: string): string {
  return 'javascript:' + encodeURIComponent(script);
}

/** ₹ Indian formatting: 10000 -> ₹10,000 */
export function formatINR(n: number): string {
  try {
    return '₹' + Math.round(n).toLocaleString('en-IN');
  } catch {
    return '₹' + String(n);
  }
}

/** Short label: 10000 -> 10k */
export function shortK(n: number): string {
  if (n % 1000 === 0) return n / 1000 + 'k';
  return String(n);
}
