export interface AcceptConfig {
  min: number
  max: number | null
  lid?: string
  exp?: number | null
  cap24h?: number | null
  passHash?: string
  bind?: 0 | 1
  sig?: string
  allowUserRange?: boolean
}

export function buildEngineUrl(origin: string, config: AcceptConfig): string {
  const min = Math.max(0, Math.floor(config.min || 0))
  const max =
    config.max === null ? '' : String(Math.max(min, Math.floor(config.max)))

  const params = new URLSearchParams()
  params.set('min', String(min))
  params.set('max', max)

  if (config.lid) params.set('lid', config.lid)
  if (typeof config.exp === 'number' && Number.isFinite(config.exp) && config.exp > 0) {
    params.set('exp', String(Math.floor(config.exp)))
  }
  if (
    typeof config.cap24h === 'number' &&
    Number.isFinite(config.cap24h) &&
    config.cap24h > 0
  ) {
    params.set('cap24h', String(Math.floor(config.cap24h)))
  }
  if (config.passHash) params.set('ph', config.passHash)
  if (config.bind === 1) params.set('bind', '1')
  if (config.sig) params.set('sig', config.sig)

  return `${origin}/api/engine?${params.toString()}`
}

export function buildBookmarklet(origin: string, config: AcceptConfig): string {
  const url = buildEngineUrl(origin, config).split('#')[0]
  const sep = url.indexOf('?') === -1 ? '?' : '&'
  const srcBase = `${url}${sep}t=`

  const lid = (config.lid || 'default').replace(/[^a-zA-Z0-9_-]/g, '')
  const hasPass = Boolean(config.passHash)
  const bindEnabled = config.bind === 1 || hasPass
  const defMin = Math.max(0, Math.floor(config.min || 0))
  const defMax = config.max === null ? '' : String(Math.max(defMin, Math.floor(config.max)))
  const allowModal = config.allowUserRange !== false

  const devHelper =
    'var k=' + JSON.stringify('ce_dev_' + lid) + ';' +
    "var gD=function(){try{var v=localStorage.getItem(k);if(v&&v.length>=12)return v;v='dev_'+Math.random().toString(36).slice(2)+Date.now().toString(36);localStorage.setItem(k,v);return v}catch(e){return 'dev_fallback'}};" +
    "var iB=function(){try{return localStorage.getItem(k+'_ok')==='1'}catch(e){return!1}};" +
    "var mB=function(){try{localStorage.setItem(k+'_ok','1')}catch(e){}};" +
    "var h2=function(t){if(!window.crypto||!crypto.subtle)return Promise.resolve('');return crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)).then(function(b){return Array.from(new Uint8Array(b)).map(function(x){return x.toString(16).padStart(2,'0')}).join('')}).catch(function(){return ''})};"

  const loaderDecl =
    'var loadEngine=function(p){' +
    "var sc=d.createElement('script');" +
    'sc.src=' + JSON.stringify(srcBase) + "+Date.now()+'&dev='+encodeURIComponent(gD())+(p?'&pcheck='+encodeURIComponent(p):'');" +
    'sc.onload=function(){' + (bindEnabled ? 'mB();' : '') + '};' +
    "sc.onerror=function(){s.textContent='ERR - lock/net check';s.style.color='#f87171';setTimeout(function(){s.remove()},4e3)};" +
    'd.documentElement.appendChild(sc)};'

  const needPassNow = hasPass || bindEnabled
  const passExpr = needPassNow
    ? "+(iB()?'<div class=\"ce-pw\" style=\"display:none\"><input id=\"ce-p\" type=\"password\"></div>':'<div class=\"ce-pw\"><label>PASS</label><input id=\"ce-p\" type=\"password\" placeholder=\"Password\"></div>')"
    : ''

  const css =
    '#ce-b{position:fixed;top:12px;right:12px;z-index:2147483647;background:#04160d;color:#34d399;border:1px solid #10b981;padding:8px 12px;border-radius:10px;font:600 12px system-ui}' +
    '#ce-m{position:fixed;inset:0;z-index:2147483647;background:rgba(0,0,0,.65);display:flex;align-items:center;justify-content:center;font:13px system-ui}' +
    '#ce-m .box{width:280px;background:#04160d;color:#e7fff3;border:1px solid #10b981;border-radius:12px;padding:14px}' +
    '#ce-m label{display:block;font-size:11px;color:#9fb8ab;margin:6px 0 3px}' +
    '#ce-m input{width:100%;box-sizing:border-box;padding:7px 9px;border-radius:8px;border:1px solid #10b98166;background:#020c08;color:#e7fff3}' +
    '#ce-m .row{display:flex;gap:8px;margin-top:10px}' +
    '#ce-go{flex:1;cursor:pointer;padding:8px;border:0;border-radius:8px;background:#10b981;color:#03150e;font-weight:700}' +
    '#ce-sk{cursor:pointer;padding:8px 10px;border:1px solid #fff3;border-radius:8px;background:0;color:#cbd5e1}'

  const modalCode = allowModal
    ? '(function(){' +
      "var o=d.getElementById('ce-m');if(o)o.remove();" +
      "var st=d.createElement('style');st.textContent=" + JSON.stringify(css) + ';' +
      "var w=d.createElement('div');w.id='ce-m';" +
      'w.innerHTML=\'<div class="box"><b style="color:#34d399">CATCH ENGINE</b><label>MIN</label><input id="ce-i1"><label>MAX</label><input id="ce-i2" placeholder="unlimited">\'' +
      passExpr +
      '+\'<div class="row"><button id="ce-go" type="button">START</button><button id="ce-sk" type="button">DEFAULT</button></div></div>\';' +
      'd.documentElement.append(st,w);' +
      "var i1=d.getElementById('ce-i1'),i2=d.getElementById('ce-i2'),ip=d.getElementById('ce-p');" +
      'i1.value=' + JSON.stringify(defMin) + ';i2.value=' + JSON.stringify(defMax) + ';' +
      "var pV=function(v){if(!v)return null;var s=String(v).toLowerCase().replace(/[,\\s\\u20b9inr+]/g,''),m=s.match(/^(\\d+(?:\\.\\d+)?)(k)?$/);if(!m)return null;var n=parseFloat(m[1]);return(!isFinite(n)||n<=0)?null:(m[2]?Math.round(n*1e3):Math.round(n))};" +
      "var go=function(u){if(u){var mn=pV(i1.value),mx=pV(i2.value);if(mn!==null)window.__CE_OVERRIDE__={min:mn,max:(mx!==null&&mx>=mn)?mx:null}}var rp=ip&&ip.value?ip.value.trim():'';w.remove();st.remove();if(rp)h2(" + JSON.stringify('pass:' + lid + ':') + "+rp).then(loadEngine);else loadEngine('')};" +
      "d.getElementById('ce-go').onclick=function(){go(1)};d.getElementById('ce-sk').onclick=function(){go(0)};" +
      "[i1,i2,ip].forEach(function(el){if(el)el.onkeydown=function(e){if(e.key==='Enter')go(1)}});i1.focus()" +
      '})();'
    : "loadEngine('');"

  const stub =
    "(function(){var d=document,s=d.getElementById('ce-b');if(s)s.remove();" +
    "s=d.createElement('div');s.id='ce-b';s.textContent='CE booting...';d.documentElement.appendChild(s);" +
    devHelper + loaderDecl + modalCode + '})();'

  return 'javascript:' + encodeURIComponent(stub)
}

export function formatINR(n: number): string {
  try {
    return '₹' + Math.round(n).toLocaleString('en-IN')
  } catch {
    return '₹' + String(n)
  }
}

export function shortK(n: number): string {
  if (n % 1000 === 0) return n / 1000 + 'k'
  return String(n)
}


// export interface AcceptConfig {
//   min: number
//   max: number | null
//   lid?: string
//   exp?: number | null
//   cap24h?: number | null
//   passHash?: string
//   bind?: 0 | 1
//   sig?: string
//   allowUserRange?: boolean
// }

// export function buildEngineUrl(origin: string, config: AcceptConfig): string {
//   const min = Math.max(0, Math.floor(config.min || 0))
//   const max =
//     config.max === null ? '' : String(Math.max(min, Math.floor(config.max)))

//   const params = new URLSearchParams()
//   params.set('min', String(min))
//   params.set('max', max)

//   if (config.lid) params.set('lid', config.lid)
//   if (typeof config.exp === 'number' && Number.isFinite(config.exp) && config.exp > 0) {
//     params.set('exp', String(Math.floor(config.exp)))
//   }
//   if (
//     typeof config.cap24h === 'number' &&
//     Number.isFinite(config.cap24h) &&
//     config.cap24h > 0
//   ) {
//     params.set('cap24h', String(Math.floor(config.cap24h)))
//   }
//   if (config.passHash) params.set('ph', config.passHash)
//   if (config.bind === 1) params.set('bind', '1')
//   if (config.sig) params.set('sig', config.sig)

//   return `${origin}/api/engine?${params.toString()}`
// }

// export function buildBookmarklet(origin: string, config: AcceptConfig): string {
//   const url = buildEngineUrl(origin, config).split('#')[0]
//   const sep = url.indexOf('?') === -1 ? '?' : '&'
//   const srcBase = `${url}${sep}t=`

//   const lid = (config.lid || 'default').replace(/[^a-zA-Z0-9_-]/g, '')
//   const hasPass = Boolean(config.passHash)
//   const bindEnabled = config.bind === 1 || hasPass
//   const defMin = Math.max(0, Math.floor(config.min || 0))
//   const defMax = config.max === null ? '' : String(Math.max(defMin, Math.floor(config.max)))
//   const allowModal = config.allowUserRange !== false

//   const devHelper =
//     "var k='ce_dev_" + lid + "';" +
//     "var gD=function(){try{var v=localStorage.getItem(k);if(v&&v.length>=12)return v;v='dev_'+Math.random().toString(36).slice(2)+Date.now().toString(36);localStorage.setItem(k,v);return v}catch(e){return 'dev_fallback'}};" +
//     "var iB=function(){try{return localStorage.getItem(k+'_ok')==='1'}catch(e){return!1}};" +
//     "var mB=function(){try{localStorage.setItem(k+'_ok','1')}catch(e){}};" +
//     "var h2=function(t){if(!window.crypto||!crypto.subtle)return Promise.resolve('');return crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)).then(function(b){return Array.from(new Uint8Array(b)).map(function(x){return x.toString(16).padStart(2,'0')}).join('')}).catch(function(){return ''})};"

//   const loaderDecl =
//     "var loadEngine=function(p){" +
//     "var sc=d.createElement('script');" +
//     "sc.src='" + srcBase + "'+Date.now()+'&dev='+encodeURIComponent(gD())+(p?'&pcheck='+encodeURIComponent(p):'');" +
//     "sc.onload=function(){" + (bindEnabled ? "mB();" : "") + "};" +
//     "sc.onerror=function(){s.textContent='ERR - lock/net check';s.style.color='#f87171';setTimeout(function(){s.remove()},4e3)};" +
//     "d.documentElement.appendChild(sc)};"

//   const needPassNow = hasPass || bindEnabled
//   const passHtml = needPassNow
//   ? "'+ (iB() ? \"<div style='display:none'><input id='ce-p' type='password'></div>\" : \"<label>PASS</label><input id='ce-p' type='password' placeholder='Password'>\") +'"
//   : ''

//   const css =
//     "#ce-b{position:fixed;top:12px;right:12px;z-index:2147483647;background:#04160d;color:#34d399;border:1px solid #10b981;padding:8px 12px;border-radius:10px;font:600 12px system-ui}" +
//     "#ce-m{position:fixed;inset:0;z-index:2147483647;background:rgba(0,0,0,.65);display:flex;align-items:center;justify-content:center;font:13px system-ui}" +
//     "#ce-m .box{width:280px;background:#04160d;color:#e7fff3;border:1px solid #10b981;border-radius:12px;padding:14px}" +
//     "#ce-m label{display:block;font-size:11px;color:#9fb8ab;margin:6px 0 3px}" +
//     "#ce-m input{width:100%;box-sizing:border-box;padding:7px 9px;border-radius:8px;border:1px solid #10b98166;background:#020c08;color:#e7fff3}" +
//     "#ce-m .row{display:flex;gap:8px;margin-top:10px}" +
//     "#ce-go{flex:1;cursor:pointer;padding:8px;border:0;border-radius:8px;background:#10b981;color:#03150e;font-weight:700}" +
//     "#ce-sk{cursor:pointer;padding:8px 10px;border:1px solid #fff3;border-radius:8px;background:0;color:#cbd5e1}"

//   const modalCode = allowModal
//     ? "(function(){" +
//       "var o=d.getElementById('ce-m');if(o)o.remove();" +
//       "var st=d.createElement('style');st.textContent=\"" + css + "\";" +
//       "var w=d.createElement('div');w.id='ce-m';" +
//       "w.innerHTML=\"<div class='box'><b style='color:#34d399'>CATCH ENGINE</b><label>MIN</label><input id='ce-i1'><label>MAX</label><input id='ce-i2' placeholder='unlimited'>" +
//       passHtml +
//       "<div class='row'><button id='ce-go' type='button'>START</button><button id='ce-sk' type='button'>DEFAULT</button></div></div>\";" +
//       "d.documentElement.append(st,w);" +
//       "var i1=d.getElementById('ce-i1'),i2=d.getElementById('ce-i2'),ip=d.getElementById('ce-p');" +
//       "i1.value='" + defMin + "';i2.value='" + defMax + "';" +
//       "var pV=function(v){if(!v)return null;var s=String(v).toLowerCase().replace(/[,\\s\\u20b9inr+]/g,''),m=s.match(/^(\\d+(?:\\.\\d+)?)(k)?$/);if(!m)return null;var n=parseFloat(m[1]);return(!isFinite(n)||n<=0)?null:(m[2]?Math.round(n*1e3):Math.round(n))};" +
//       "var go=function(u){if(u){var mn=pV(i1.value),mx=pV(i2.value);if(mn!==null)window.__CE_OVERRIDE__={min:mn,max:(mx!==null&&mx>=mn)?mx:null}}var rp=ip&&ip.value?ip.value.trim():'';w.remove();st.remove();if(rp)h2('pass:" + lid + ":'+rp).then(loadEngine);else loadEngine('')};" +
//       "d.getElementById('ce-go').onclick=function(){go(1)};d.getElementById('ce-sk').onclick=function(){go(0)};" +
//       "[i1,i2,ip].forEach(function(el){if(el)el.onkeydown=function(e){if(e.key==='Enter')go(1)}});i1.focus()" +
//       "})();"
//     : "loadEngine('');"

//   const stub =
//     "(function(){var d=document,s=d.getElementById('ce-b');if(s)s.remove();" +
//     "s=d.createElement('div');s.id='ce-b';s.textContent='CE booting...';d.documentElement.appendChild(s);" +
//     devHelper + loaderDecl + modalCode + "})();"

//   return 'javascript:' + encodeURIComponent(stub)
// }

// export function formatINR(n: number): string {
//   try {
//     return '₹' + Math.round(n).toLocaleString('en-IN')
//   } catch {
//     return '₹' + String(n)
//   }
// }

// export function shortK(n: number): string {
//   if (n % 1000 === 0) return n / 1000 + 'k'
//   return String(n)
// }

// export interface AcceptConfig {
//   min: number
//   max: number | null
//   lid?: string
//   exp?: number | null
//   cap24h?: number | null
//   passHash?: string
//   bind?: 0 | 1
//   sig?: string
//   allowUserRange?: boolean
// }

// export function buildEngineUrl(origin: string, config: AcceptConfig): string {
//   const min = Math.max(0, Math.floor(config.min || 0))
//   const max =
//     config.max === null ? '' : String(Math.max(min, Math.floor(config.max)))

//   const params = new URLSearchParams()
//   params.set('min', String(min))
//   params.set('max', max)

//   if (config.lid) params.set('lid', config.lid)
//   if (typeof config.exp === 'number' && Number.isFinite(config.exp) && config.exp > 0) {
//     params.set('exp', String(Math.floor(config.exp)))
//   }
//   if (
//     typeof config.cap24h === 'number' &&
//     Number.isFinite(config.cap24h) &&
//     config.cap24h > 0
//   ) {
//     params.set('cap24h', String(Math.floor(config.cap24h)))
//   }
//   if (config.passHash) params.set('ph', config.passHash)
//   if (config.bind === 1) params.set('bind', '1')
//   if (config.sig) params.set('sig', config.sig)

//   return `${origin}/api/engine?${params.toString()}`
// }

// export function buildBookmarklet(origin: string, config: AcceptConfig): string {
//   const url = buildEngineUrl(origin, config).split('#')[0]
//   const sep = url.indexOf('?') === -1 ? '?' : '&'
//   const srcBase = `${url}${sep}t=`

//   const lid = (config.lid || 'default').replace(/[^a-zA-Z0-9_-]/g, '')
//   const hasPass = Boolean(config.passHash)
//   const bindEnabled = config.bind === 1 || hasPass
//   const defMin = Math.max(0, Math.floor(config.min || 0))
//   const defMax = config.max === null ? '' : String(Math.max(defMin, Math.floor(config.max)))
//   const allowModal = config.allowUserRange !== false

//   const devHelper =
//     "var devKey='ce_dev_" + lid + "';" +
//     "var getDev=function(){" +
//     "try{var k=localStorage.getItem(devKey);if(k&&k.length>=12)return k;" +
//     "var n='dev_'+Math.random().toString(36).slice(2)+Date.now().toString(36);" +
//     "localStorage.setItem(devKey,n);return n;}catch(e){return 'dev_fallback';}};" +
//     "var isBound=function(){try{return localStorage.getItem(devKey+'_ok')==='1';}catch(e){return false;}};" +
//     "var markBound=function(){try{localStorage.setItem(devKey+'_ok','1');}catch(e){}};" +
//     "var sha256=function(txt){" +
//     "if(!(window.crypto&&crypto.subtle&&crypto.subtle.digest))return Promise.resolve('');" +
//     "var enc=new TextEncoder().encode(txt);" +
//     "return crypto.subtle.digest('SHA-256',enc).then(function(buf){" +
//     "return Array.from(new Uint8Array(buf)).map(function(b){return b.toString(16).padStart(2,'0');}).join('');" +
//     "}).catch(function(){return '';});};"

//   const loaderDecl =
//     "var loadEngine=function(pcheck){" +
//     "var dev=getDev();" +
//     "var extra='&dev='+encodeURIComponent(dev)+(pcheck?'&pcheck='+encodeURIComponent(pcheck):'');" +
//     "var sc=d.createElement('script');sc.src='" + srcBase + "'+Date.now()+extra;" +
//     "sc.onload=function(){if(" + (bindEnabled ? 'true' : 'false') + ")markBound();};" +
//     "sc.onerror=function(){s.textContent='ENGINE UNREACHABLE - lock/internet check karo';" +
//     "s.style.color='#f87171';setTimeout(function(){s.remove()},5000);};" +
//     "d.documentElement.appendChild(sc);" +
//     "};"

//   const needPassNow = hasPass || bindEnabled
//   const passFieldHtml = needPassNow
//     ? "+'<div id=\"ce-pass-wrap\" style=\"display:'+(isBound()?'none':'block')+'\">'" +
//       "+'<label style=\"display:block;font-size:11px;color:#9fb8ab;margin-bottom:4px\">ACTIVATION PASSWORD</label>'" +
//       "+'<input id=\"ce-in-pass\" type=\"password\" placeholder=\"First-time password\" style=\"width:100%;box-sizing:border-box;padding:8px 10px;margin-bottom:12px;border-radius:8px;border:1px solid rgba(16,185,129,.45);background:#020c08;color:#e7fff3;font-size:13px\">'" +
//       "+'</div>'"
//     : ''

//   const modalCode = allowModal
//     ? "(function(){" +
//       "var old=d.getElementById('ce-range-modal');if(old)old.remove();" +
//       "var wrap=d.createElement('div');wrap.id='ce-range-modal';" +
//       "wrap.style.cssText='position:fixed;inset:0;z-index:2147483647;background:rgba(0,0,0,.65);display:flex;align-items:center;justify-content:center;font-family:system-ui,sans-serif';" +
//       "var box=d.createElement('div');" +
//       "box.style.cssText='width:300px;background:#04160d;color:#e7fff3;border:1px solid #10b981;border-radius:14px;padding:16px;box-shadow:0 16px 48px rgba(0,0,0,.7)';" +
//       "box.innerHTML=" +
//       "'<div style=\"font-weight:700;font-size:13px;margin-bottom:10px;color:#34d399\">CATCH ENGINE \\u2014 SET RANGE</div>'" +
//       "+'<label style=\"display:block;font-size:11px;color:#9fb8ab;margin-bottom:4px\">MIN (e.g. 10k or 10000)</label>'" +
//       "+'<input id=\"ce-in-min\" style=\"width:100%;box-sizing:border-box;padding:8px 10px;margin-bottom:10px;border-radius:8px;border:1px solid rgba(16,185,129,.45);background:#020c08;color:#e7fff3;font-size:13px\">'" +
//       "+'<label style=\"display:block;font-size:11px;color:#9fb8ab;margin-bottom:4px\">MAX (blank = unlimited)</label>'" +
//       "+'<input id=\"ce-in-max\" placeholder=\"unlimited\" style=\"width:100%;box-sizing:border-box;padding:8px 10px;margin-bottom:12px;border-radius:8px;border:1px solid rgba(16,185,129,.45);background:#020c08;color:#e7fff3;font-size:13px\">'" +
//       passFieldHtml +
//       "+'<div style=\"display:flex;gap:8px\">'" +
//       "+'<button id=\"ce-go\" type=\"button\" style=\"flex:1;cursor:pointer;padding:8px;border:0;border-radius:8px;background:#10b981;color:#03150e;font-weight:700;font-size:12px\">START</button>'" +
//       "+'<button id=\"ce-skip\" type=\"button\" style=\"cursor:pointer;padding:8px 12px;border:1px solid rgba(255,255,255,.2);border-radius:8px;background:transparent;color:#cbd5e1;font-size:12px\">DEFAULT</button>'" +
//       "+'</div>';" +
//       "wrap.appendChild(box);d.documentElement.appendChild(wrap);" +
//       "var inMin=d.getElementById('ce-in-min');var inMax=d.getElementById('ce-in-max');var inPass=d.getElementById('ce-in-pass');" +
//       "inMin.value='" + defMin + "';inMax.value='" + defMax + "';" +
//       "var parseV=function(v){if(!v)return null;var s=String(v).toLowerCase().replace(/[,\\s\\u20b9inr+]/g,'');var m=s.match(/^(\\d+(?:\\.\\d+)?)(k)?$/);if(!m)return null;var n=parseFloat(m[1]);if(!isFinite(n)||n<=0)return null;return m[2]?Math.round(n*1000):Math.round(n);};" +
//       "var finish=function(useCustom){" +
//       "if(useCustom){" +
//       "var mn=parseV(inMin.value);var mx=parseV(inMax.value);" +
//       "if(mn!==null){window.__CE_OVERRIDE__={min:mn,max:(mx!==null&&mx>=mn)?mx:null};}" +
//       "}" +
//       "var rawPass=(inPass&&inPass.value)?inPass.value.trim():'';" +
//       "wrap.remove();" +
//       "if(rawPass){sha256('pass:" + lid + ":'+rawPass).then(function(h){loadEngine(h);});}else{loadEngine('');}" +
//       "};" +
//       "d.getElementById('ce-go').onclick=function(){finish(true);};" +
//       "d.getElementById('ce-skip').onclick=function(){finish(false);};" +
//       "inMin.onkeydown=function(e){if(e.key==='Enter')finish(true);};" +
//       "inMax.onkeydown=function(e){if(e.key==='Enter')finish(true);};" +
//       "if(inPass)inPass.onkeydown=function(e){if(e.key==='Enter')finish(true);};" +
//       "inMin.focus();" +
//       "})();"
//     : 'loadEngine(\'\');'

//   const stub =
//     "(function(){var d=document,s=d.getElementById('ce-boot');if(s)s.remove();" +
//     "s=d.createElement('div');s.id='ce-boot';" +
//     "s.style.cssText='position:fixed;top:14px;right:14px;z-index:2147483647;" +
//     "background:#04160d;color:#34d399;border:1px solid #10b981;padding:10px 16px;" +
//     "border-radius:12px;font:600 13px system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.5)';" +
//     "s.textContent='CATCH ENGINE: booting...';d.documentElement.appendChild(s);" +
//     devHelper +
//     loaderDecl +
//     modalCode +
//     "})();"

//   return 'javascript:' + encodeURIComponent(stub)
// }

// export function formatINR(n: number): string {
//   try {
//     return '₹' + Math.round(n).toLocaleString('en-IN')
//   } catch {
//     return '₹' + String(n)
//   }
// }

// export function shortK(n: number): string {
//   if (n % 1000 === 0) return n / 1000 + 'k'
//   return String(n)
// }