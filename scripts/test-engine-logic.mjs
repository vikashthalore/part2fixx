/**
 * Catch Engine v4 — core logic tests (engine.js se port kiye gaye pure functions)
 * Run: node scripts/test-engine-logic.mjs
 */
import { readFileSync } from 'node:fs'

// --- engine.js se num() port (exact same regex) ---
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

function inRange(a, cfg) {
  if (a < 0) return false;
  if (cfg.max === null) return a >= cfg.min;
  return a >= cfg.min && a <= cfg.max;
}

function labelOf(t) { return String(t).replace(/\s+/g, ' ').trim().toLowerCase(); }
function isAcceptBtn(t) {
  var s = labelOf(t);
  if (!s) return false;
  if (s.indexOf('cookie') !== -1 || s.indexOf('consent') !== -1 || s.indexOf('privacy') !== -1) return false;
  return (/accept/.test(s) && /processing/.test(s)) || /^accept\b/.test(s);
}

let pass = 0, fail = 0;
function eq(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (ok) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('FAIL  ' + name + '  got=' + JSON.stringify(got) + ' want=' + JSON.stringify(want)); }
}

console.log('--- num() amount parser ---');
eq('₹12,500', num('₹12,500'), 12500);
eq('INR 5000', num('INR 5000'), 5000);
eq('Rs. 12,000', num('Rs. 12,000'), 12000);
eq('1,20,000 INR', num('1,20,000 INR'), 120000);
eq('₹ 8,750', num('₹ 8,750'), 8750);
eq('no amount', num('Accept order'), -1);
eq('plain word', num('processing'), -1);
eq('Rs 25000', num('Price: Rs 25000'), 25000);
eq('₹5,000.50 (dot decimal)', num('₹5,000.50'), 5000.5);
eq('row innerText (line breaks)', num('#14123\nUSDT/INR\n₹14,000\n27s\nAccept\nReject'), 14000);
eq('row innerText INR first', num('#14123\nINR\n₹14,000\n27s'), 14000);
eq('row innerText Rs style', num('#99\nRs. 21,500\nAccept'), 21500);
eq('12 500 INR (space grouped)', num('12 500 INR'), 12500);
eq('merged textContent concat → out of range (safe skip)', (() => { const v = num('USDT/INR₹14,00027sAcceptReject'); return v >= 10000 && v <= 30000; })(), false);

console.log('--- inRange() ---');
const r1 = { min: 10000, max: 30000 };
eq('in range', inRange(12500, r1), true);
eq('below', inRange(8000, r1), false);
eq('above', inRange(35000, r1), false);
eq('boundary min', inRange(10000, r1), true);
eq('boundary max', inRange(30000, r1), true);
const r2 = { min: 5000, max: null };
eq('unlimited above', inRange(999999, r2), true);
eq('unlimited below', inRange(4999, r2), false);
eq('negative amount', inRange(-1, r2), false);

console.log('--- isAcceptBtn() label filter ---');
eq('Accept', isAcceptBtn('Accept'), true);
eq('accept order', isAcceptBtn('Accept Order'), true);
eq('ACCEPT PROCESSING 10', isAcceptBtn('ACCEPT PROCESSING 10'), true);
eq('Accepted (past row)', isAcceptBtn('Accepted 12:03'), false);
eq('Reject', isAcceptBtn('Reject'), false);
eq('Accept All Cookies', isAcceptBtn('Accept All Cookies'), false);
eq('Accept privacy', isAcceptBtn('Accept Privacy Policy'), false);
eq('empty', isAcceptBtn(''), false);

console.log('--- stub / bookmarklet sanity ---');
const libSrc = readFileSync(new URL('../src/lib/accept-script.ts', import.meta.url), 'utf8');
const stubRegion = libSrc.slice(libSrc.indexOf('const stub ='), libSrc.indexOf("return 'javascript:'"));
eq('stub ASCII-only (no unicode in loader)', /[^\x00-\x7F]/.test(stubRegion), false);
eq('loader points to engine.js', libSrc.includes('engine.js?min='), true);
eq('cache-buster present', libSrc.includes("&t='+Date.now()"), true);
eq('javascript: prefix', libSrc.includes("'javascript:'"), true);

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
