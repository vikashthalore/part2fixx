/**
 * CATCH ENGINE — Link Generator
 * ------------------------------
 * Engine ka poora runtime `public/engine.js` me hai jo SERVER se load hota hai.
 * User ko sirf ek chhota loader-link milta hai (javascript: bookmarklet) —
 * engine ka code user ko KABHI nahi dikhta, aur hamesha latest version chalta hai.
 *
 * NOTE: Loader stub ASCII-only hai (bun transpiler non-ASCII re-encode na kare).
 *       Regex/unicode escapes engine.js (static file) me hain, yahan nahi.
 */

export interface AcceptConfig {
  /** Sabse chhota amount (INR) — isse kam wali rows par click nahi hoga */
  min: number;
  /** Sabse bada amount (INR) — null ka matlab "koi upper limit nahi" */
  max: number | null;
}

/** Engine JS ka direct URL (is domain se hi load hoga) */
export function buildEngineUrl(origin: string, config: AcceptConfig): string {
  const min = Math.max(0, Math.floor(config.min || 0));
  const max =
    config.max === null ? '' : String(Math.max(min, Math.floor(config.max)));
  return `${origin}/engine.js?min=${min}&max=${max}`;
}

/**
 * Bookmarklet loader-link: `javascript:` + chhota stub jo:
 *  1. turant "booting..." splash dikhata hai (professional feel)
 *  2. engine.js ko config params ke saath load karta hai (cache-busted)
 *  3. network fail hone par error dikhata hai
 */
export function buildBookmarklet(origin: string, config: AcceptConfig): string {
  const url = buildEngineUrl(origin, config);
  const stub =
    "(function(){var d=document,s=d.getElementById('ce-boot');if(s)s.remove();" +
    "s=d.createElement('div');s.id='ce-boot';" +
    "s.style.cssText='position:fixed;top:14px;right:14px;z-index:2147483647;" +
    "background:#04160d;color:#34d399;border:1px solid #10b981;padding:10px 16px;" +
    "border-radius:12px;font:600 13px system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.5)';" +
    "s.textContent='CATCH ENGINE: booting...';d.documentElement.appendChild(s);" +
    "var sc=d.createElement('script');sc.src='__URL__&t='+Date.now();" +
    "sc.onerror=function(){s.textContent='ENGINE UNREACHABLE - internet check karo';" +
    "s.style.color='#f87171';setTimeout(function(){s.remove()},5000);};" +
    "d.documentElement.appendChild(sc);})();";
  return 'javascript:' + encodeURIComponent(stub.replace('__URL__', url));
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
