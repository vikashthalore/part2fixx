'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  AlertTriangle,
  Bookmark,
  Check,
  Copy,
  FlaskConical,
  Gauge,
  Link2,
  Lock,
  MousePointerClick,
  Rocket,
  ShieldCheck,
  Zap,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { buildBookmarklet, buildEngineUrl, formatINR, shortK } from '@/lib/accept-script'

type PresetId = '5k' | '10-20' | '10-30' | '20-50' | 'custom'

const PRESETS: {
  id: PresetId
  label: string
  hint: string
  min: number
  max: number | null
}[] = [
  { id: '5k', label: '₹5,000+', hint: '5k se upar sab', min: 5000, max: null },
  { id: '10-20', label: '₹10k–20k', hint: '10 se 20k', min: 10000, max: 20000 },
  { id: '10-30', label: '₹10k–30k', hint: '10 se 30k', min: 10000, max: 30000 },
  { id: '20-50', label: '₹20k–50k', hint: '20 se 50k', min: 20000, max: 50000 },
]

const STORAGE_KEY = 'aa-panel-config-v1'

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    /* fallback neeche */
  }
  try {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    ta.remove()
    return ok
  } catch {
    return false
  }
}

export default function Home() {
  const [preset, setPreset] = useState<PresetId>('10-30')
  const [minStr, setMinStr] = useState('10000')
  const [maxStr, setMaxStr] = useState('30000')
  const [noUpper, setNoUpper] = useState(false)
  const [copied, setCopied] = useState(false)
  const [origin, setOrigin] = useState('')

  const bmRef = useRef<HTMLAnchorElement>(null)
  /* localStorage hydrate hone tak save effect ko rokta hai — warna mount par
     defaults saved data ko overwrite kar dete (race condition) */
  const hydratedRef = useRef(false)

  /* engine isi domain se load hoga — origin sirf browser me pata hota hai */
  useEffect(() => {
    setOrigin(window.location.origin)
  }, [])

  /* saved config load (hydration-safe: microtask me) */
  useEffect(() => {
    queueMicrotask(() => {
      try {
        const raw = localStorage.getItem(STORAGE_KEY)
        if (raw) {
          const s = JSON.parse(raw)
          if (typeof s.preset === 'string') setPreset(s.preset as PresetId)
          if (typeof s.minStr === 'string') setMinStr(s.minStr)
          if (typeof s.maxStr === 'string') setMaxStr(s.maxStr)
          if (typeof s.noUpper === 'boolean') setNoUpper(s.noUpper)
        }
      } catch {
        /* ignore */
      } finally {
        hydratedRef.current = true
      }
    })
  }, [])

  /* config save — sirf hydrate ke baad */
  useEffect(() => {
    if (!hydratedRef.current) return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ preset, minStr, maxStr, noUpper }))
    } catch {
      /* ignore */
    }
  }, [preset, minStr, maxStr, noUpper])

  const minNum = parseInt(minStr.replace(/[^\d]/g, ''), 10)
  const maxNum = parseInt(maxStr.replace(/[^\d]/g, ''), 10)
  const validMin = Number.isFinite(minNum) && minNum > 0
  const validMax = noUpper || (Number.isFinite(maxNum) && maxNum > 0)
  const rangeOk = noUpper ? validMin : validMin && validMax && maxNum >= minNum

  const error = !validMin
    ? 'Pehle MIN amount daalo (0 se bada number).'
    : !noUpper && !validMax
      ? 'MAX amount daalo, ya "Upar koi limit nahi" on karo.'
      : !noUpper && maxNum < minNum
        ? 'MAX, MIN se chhota nahi ho sakta.'
        : null

  /* bookmarklet loader-link — engine ka code isme NAHI hota,
     sirf 1-line loader hota hai jo engine.js server se uthata hai */
  const bookmarkletUrl = useMemo(
    () => (origin && rangeOk ? buildBookmarklet(origin, { min: minNum, max: noUpper ? null : maxNum }) : ''),
    [origin, rangeOk, minNum, maxNum, noUpper],
  )

  const engineUrl = useMemo(
    () => (origin && rangeOk ? buildEngineUrl(origin, { min: minNum, max: noUpper ? null : maxNum }) : ''),
    [origin, rangeOk, minNum, maxNum, noUpper],
  )

  /* bookmarklet href — React 19 javascript: URL block karta hai,
     isliye DOM ke through set kar rahe hain. Invalid range par href hata
     dete hain taki stale link drag na ho. */
  useEffect(() => {
    if (!bmRef.current) return
    if (bookmarkletUrl) {
      bmRef.current.setAttribute('href', bookmarkletUrl)
    } else {
      bmRef.current.removeAttribute('href')
    }
  }, [bookmarkletUrl])

  const rangeLabel = rangeOk
    ? noUpper
      ? `${formatINR(minNum)} ↑ unlimited`
      : `${formatINR(minNum)} – ${formatINR(maxNum)}`
    : '—'

  function applyPreset(p: (typeof PRESETS)[number]) {
    setPreset(p.id)
    setMinStr(String(p.min))
    setNoUpper(p.max === null)
    if (p.max !== null) setMaxStr(String(p.max))
  }

  async function handleCopyLink() {
    if (!bookmarkletUrl) return
    const ok = await copyText(bookmarkletUrl)
    if (ok) {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
      toast.success('Engine link copy ho gaya — ab Bookmark Manager me naya bookmark banao')
    } else {
      toast.error('Copy nahi hua — link par right-click karke "Copy link address" try karo')
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {/* ============ HEADER ============ */}
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="relative flex size-8 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <Zap className="size-4" aria-hidden="true" />
            </span>
            <span className="text-sm font-bold tracking-widest sm:text-base">CATCH ENGINE</span>
          </div>
          <Badge variant="outline" className="border-primary/40 text-primary">
            v4 • ZERO-CODE SYSTEM
          </Badge>
        </div>
      </header>

      {/* ============ MAIN ============ */}
      <main className="w-full flex-1">
        <div className="mx-auto w-full max-w-6xl space-y-8 px-4 py-8 sm:px-6 sm:py-10">
          {/* Hero */}
          <section className="space-y-3">
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-4xl">
              Ek link. Ek click.{' '}
              <span className="bg-gradient-to-r from-emerald-400 to-teal-300 bg-clip-text text-transparent">
                Engine sab sambhal lega.
              </span>
            </h1>
            <p className="max-w-3xl text-sm text-muted-foreground sm:text-base">
              Na console, na paste, na install — code ka pata kabhi nahi chalega. Bookmarks me
              ENGINE link daalo, apni site par click karo, bas. Orders apne aap accept hone
              lagenge.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {['⚡ instant start', '⏱ <16ms reaction loop', '🔒 code 100% hidden', '🚫 no login'].map(
                (chip) => (
                  <span
                    key={chip}
                    className="rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary"
                  >
                    {chip}
                  </span>
                ),
              )}
            </div>
          </section>

          <div className="grid items-start gap-6 lg:grid-cols-2">
            {/* ---------- CARD 1: RANGE ---------- */}
            <section className="min-w-0 rounded-2xl border border-border/60 bg-card p-5 sm:p-6">
              <div className="mb-4 flex items-center gap-2">
                <span className="flex size-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                  1
                </span>
                <h2 className="text-base font-bold sm:text-lg">Range Set Karo</h2>
              </div>
              <p className="mb-4 text-sm text-muted-foreground">
                Engine sirf isi range ke orders pakdega — baaki ko chhod dega.
              </p>

              {/* Preset chips */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3" role="group" aria-label="Preset ranges">
                {PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={preset === p.id}
                    onClick={() => applyPreset(p)}
                    className={cn(
                      'min-h-[52px] rounded-xl border px-3 py-2 text-left transition-all',
                      'hover:border-primary/60 hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      preset === p.id
                        ? 'border-primary bg-primary/15 text-primary'
                        : 'border-border/60 bg-secondary/40',
                    )}
                  >
                    <span className="block text-sm font-bold">{p.label}</span>
                    <span className="block text-[11px] opacity-70">{p.hint}</span>
                  </button>
                ))}
              </div>

              {/* Custom inputs */}
              <div className="mt-5 space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="aa-min">MIN amount (₹)</Label>
                    <div className="relative">
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                        ₹
                      </span>
                      <Input
                        id="aa-min"
                        inputMode="numeric"
                        autoComplete="off"
                        className="pl-7"
                        value={minStr}
                        onChange={(e) => {
                          setMinStr(e.target.value)
                          setPreset('custom')
                        }}
                        placeholder="10000"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="aa-max">MAX amount (₹)</Label>
                    <div className="relative">
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                        ₹
                      </span>
                      <Input
                        id="aa-max"
                        inputMode="numeric"
                        autoComplete="off"
                        className="pl-7"
                        value={noUpper ? '' : maxStr}
                        disabled={noUpper}
                        onChange={(e) => {
                          setMaxStr(e.target.value)
                          setPreset('custom')
                        }}
                        placeholder="30000"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-secondary/30 px-4 py-3">
                  <Label
                    htmlFor="aa-noupper"
                    className="cursor-pointer text-sm font-medium leading-snug"
                  >
                    Upar koi limit nahi
                    <span className="block text-xs font-normal text-muted-foreground">
                      MIN se bada har amount auto-accept hoga
                    </span>
                  </Label>
                  <Switch
                    id="aa-noupper"
                    checked={noUpper}
                    onCheckedChange={(v) => {
                      setNoUpper(v)
                      setPreset('custom')
                    }}
                  />
                </div>

                {error && (
                  <p className="flex items-center gap-1.5 text-sm font-medium text-destructive" role="alert">
                    <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
                    {error}
                  </p>
                )}

                <div
                  className={cn(
                    'rounded-xl border px-4 py-3 text-sm',
                    rangeOk
                      ? 'border-primary/40 bg-primary/10'
                      : 'border-border/60 bg-secondary/30 opacity-60',
                  )}
                >
                  <span className="font-medium">
                    Engine is range me orders catch karega:{' '}
                    <b className={rangeOk ? 'text-primary' : ''}>{rangeLabel}</b>
                  </span>
                </div>
              </div>
            </section>

            {/* ---------- CARD 2: INSTALL ENGINE ---------- */}
            <section className="min-w-0 rounded-2xl border border-border/60 bg-card p-5 sm:p-6">
              <div className="mb-4 flex items-center gap-2">
                <span className="flex size-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                  2
                </span>
                <h2 className="text-base font-bold sm:text-lg">Engine Install Karo</h2>
              </div>
              <p className="mb-4 text-sm text-muted-foreground">
                Neeche wale green button ko{' '}
                <b className="text-foreground">drag karke Bookmarks Bar par chhodo</b> — bas, ho
                gaya. Ye ek link hai, code nahi.
              </p>

              {/* Drag bookmarklet */}
              <a
                ref={bmRef}
                draggable
                onDragStart={(e) => {
                  if (!bookmarkletUrl) return
                  e.dataTransfer.setData('text/uri-list', bookmarkletUrl)
                  e.dataTransfer.setData('text/plain', bookmarkletUrl)
                  e.dataTransfer.effectAllowed = 'copyLink'
                }}
                onClick={(e) => {
                  e.preventDefault()
                  toast.info('Is button ko click nahi karna — DRAG karke Bookmarks Bar par chhodo 👉')
                }}
                className={cn(
                  'flex min-h-16 cursor-grab items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-primary/50 bg-gradient-to-b from-primary/15 to-primary/5 px-4 py-4 text-base font-extrabold tracking-wide text-primary shadow-lg shadow-primary/10 transition-all hover:from-primary/25 hover:to-primary/10 active:cursor-grabbing',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  !bookmarkletUrl && 'pointer-events-none opacity-50',
                )}
              >
                <Rocket className="size-5 shrink-0" aria-hidden="true" />
                <span>
                  🚀 START ENGINE{' '}
                  {rangeOk ? (
                    <span className="font-bold opacity-80">
                      ({noUpper ? `${shortK(minNum)}+` : `${shortK(minNum)}–${shortK(maxNum)}`})
                    </span>
                  ) : null}
                </span>
              </a>

              {/* Copy link alternative */}
              <div className="mt-5 rounded-xl border border-border/60 bg-secondary/30 p-4">
                <p className="mb-3 flex items-center gap-2 text-xs font-semibold text-foreground">
                  <Link2 className="size-3.5 text-primary" aria-hidden="true" />
                  Drag nahi ho raha? Copy-Link method:
                </p>
                <ol className="mb-3 space-y-1.5 text-xs leading-relaxed text-muted-foreground">
                  <li>
                    1. Neeche <b className="text-foreground">Copy Link</b> dabao
                  </li>
                  <li>
                    2. Browser me{' '}
                    <kbd className="rounded border border-border bg-secondary px-1.5 py-0.5 font-mono text-[10px]">
                      Ctrl+Shift+O
                    </kbd>{' '}
                    → Bookmarks Manager → ⋮ → <b className="text-foreground">Add new bookmark</b>
                  </li>
                  <li>3. Name: <b className="text-foreground">START ENGINE</b> • URL field me paste karo → Save</li>
                </ol>
                <Button
                  variant="secondary"
                  size="sm"
                  className="min-h-9 w-full text-xs font-bold"
                  disabled={!bookmarkletUrl}
                  onClick={handleCopyLink}
                >
                  {copied ? (
                    <>
                      <Check className="size-4" aria-hidden="true" /> Copy Ho Gaya!
                    </>
                  ) : (
                    <>
                      <Copy className="size-4" aria-hidden="true" /> Copy Engine Link
                    </>
                  )}
                </Button>
                <p className="mt-2.5 text-[11px] leading-relaxed text-muted-foreground">
                  💡 Agar paste karte waqt shuru ka{' '}
                  <code className="rounded bg-secondary px-1 font-mono text-[10px]">javascript:</code>{' '}
                  hat jaye to usse manually type karke add karo — warna link kaam nahi karega.
                </p>
              </div>

              {engineUrl && (
                <p className="mt-3 truncate text-[11px] text-muted-foreground" title={engineUrl}>
                  Engine source: <code className="font-mono">{engineUrl}</code>
                </p>
              )}
            </section>

            {/* ---------- CARD 3: HUD PREVIEW + DEMO ---------- */}
            <section className="min-w-0 rounded-2xl border border-border/60 bg-card p-5 sm:p-6">
              <div className="mb-4 flex items-center gap-2">
                <Gauge className="size-5 text-primary" aria-hidden="true" />
                <h2 className="text-base font-bold sm:text-lg">Site Par Aisa Dikhega</h2>
              </div>
              <p className="mb-4 text-sm text-muted-foreground">
                Engine start hote hi screen ke corner me ye live control panel khul jayega —
                status, speed, reaction time, sab real-time.
              </p>

              {/* Engine HUD mock */}
              <div
                className="mx-auto w-full max-w-[280px] rounded-2xl font-mono text-xs shadow-2xl"
                style={{
                  background: 'rgba(3,15,10,.96)',
                  border: '1px solid rgba(16,185,129,.45)',
                  color: '#e7fff3',
                }}
                aria-label="Engine HUD preview"
              >
                <div
                  className="flex items-center gap-2 rounded-t-2xl px-3 py-2.5"
                  style={{ background: 'rgba(16,185,129,.10)' }}
                >
                  <span className="relative flex size-2">
                    <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                    <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
                  </span>
                  <span className="text-[11px] font-bold tracking-[0.12em]">CATCH ENGINE</span>
                  <span
                    className="rounded border px-1 py-px text-[9px]"
                    style={{ color: '#34d399', borderColor: 'rgba(52,211,153,.4)' }}
                  >
                    v4
                  </span>
                </div>
                <div className="space-y-2 p-3">
                  <p className="text-[11px] font-bold tracking-wide text-emerald-400">
                    HUNTING ORDERS…
                  </p>
                  <p className="text-[10px] text-emerald-200/60">RANGE {rangeLabel}</p>
                  <div className="flex gap-1.5">
                    {[
                      ['0', 'ACCEPTED'],
                      ['0.0', 'PER MIN'],
                      ['—', 'REACT ms'],
                    ].map(([v, l]) => (
                      <div
                        key={l}
                        className="flex-1 rounded-lg py-1.5 text-center"
                        style={{
                          background: 'rgba(16,185,129,.08)',
                          border: '1px solid rgba(16,185,129,.2)',
                        }}
                      >
                        <b className="block text-sm text-emerald-200">{v}</b>
                        <span className="text-[8px] tracking-widest text-emerald-200/50">{l}</span>
                      </div>
                    ))}
                  </div>
                  <div
                    className="rounded-lg px-2 py-1.5 text-[10px] leading-relaxed text-emerald-300/70"
                    style={{ background: 'rgba(0,0,0,.28)' }}
                  >
                    — waiting for orders —
                  </div>
                  <div className="flex gap-1.5 pt-0.5">
                    <span
                      className="flex-1 rounded-lg border py-1.5 text-center text-[10px] font-bold tracking-widest text-emerald-400"
                      style={{ borderColor: 'rgba(16,185,129,.4)' }}
                    >
                      RANGE
                    </span>
                    <span className="flex-1 rounded-lg bg-red-500 py-1.5 text-center text-[10px] font-bold tracking-widest text-white">
                      STOP
                    </span>
                  </div>
                </div>
              </div>

              {/* Demo board CTA */}
              <a
                href="/demo.html"
                target="_blank"
                rel="noreferrer"
                className="mt-5 flex items-center gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 transition-colors hover:bg-amber-500/15"
              >
                <FlaskConical className="size-5 shrink-0 text-amber-400" aria-hidden="true" />
                <span className="text-xs leading-relaxed text-amber-100">
                  <b>Pehle safe practice karo:</b> Demo Board par fake orders aate hain — apna
                  ENGINE wahan test karo, zero risk.
                </span>
              </a>
            </section>

            {/* ---------- CARD 4: 3 STEPS ---------- */}
            <section className="min-w-0 rounded-2xl border border-border/60 bg-card p-5 sm:p-6">
              <div className="mb-4 flex items-center gap-2">
                <span className="flex size-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                  3
                </span>
                <h2 className="text-base font-bold sm:text-lg">Bas 3 Kaam — Itna Hi</h2>
              </div>

              <ol className="space-y-4">
                {[
                  {
                    t: 'ENGINE button ko Bookmarks me daalo',
                    d: 'Green button ko drag karke Bookmarks Bar par chhodo (ya Copy-Link method use karo). Ye ek baar ka kaam hai — hamesha ke liye.',
                  },
                  {
                    t: 'Apni trading site kholo aur login karo',
                    d: 'Jis site par Accept buttons hain, wahan apne account se login karo. Panel se koi connection nahi — login 100% tumhare aur site ke beech.',
                  },
                  {
                    t: 'Bookmark par ek click — engine start',
                    d: 'Corner me CATCH ENGINE panel khul jayega aur orders apne aap accept hone lagenge. Band karna ho to STOP dabao, dobara chalu karna ho to START.',
                    note: 'Har click par engine server se latest version leta hai — update ki tension kabhi nahi.',
                  },
                ].map((s, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border border-primary/50 text-xs font-bold text-primary">
                      {i + 1}
                    </span>
                    <div className="space-y-1">
                      <p className="text-sm font-bold leading-snug">{s.t}</p>
                      <p className="text-sm leading-relaxed text-muted-foreground">{s.d}</p>
                      {s.note && (
                        <p className="rounded-lg border border-primary/25 bg-primary/10 px-3 py-2 text-xs leading-relaxed text-emerald-200/90">
                          ⚡ {s.note}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          </div>

          {/* ---------- TRUST ---------- */}
          <section className="min-w-0 rounded-2xl border border-border/60 bg-card p-5 sm:p-6">
            <div className="grid gap-6 sm:grid-cols-2">
              <div>
                <h3 className="mb-3 flex items-center gap-2 text-sm font-bold">
                  <Zap className="size-4 text-primary" aria-hidden="true" /> Engine kya karta hai
                </h3>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li>✔️ Order dikhte hi instant Accept click (event-driven turbo loop)</li>
                  <li>✔️ Confirm popup khud auto-OK — koi manual wait nahi</li>
                  <li>✔️ Live HUD: accepted count, speed, reaction time, live log</li>
                  <li>✔️ Range ke bahar ke orders ko safely skip karta hai</li>
                </ul>
              </div>
              <div>
                <h3 className="mb-3 flex items-center gap-2 text-sm font-bold">
                  <ShieldCheck className="size-4 text-primary" aria-hidden="true" /> Kya NAHI karta
                </h3>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li className="flex items-start gap-2">
                    <Lock className="mt-0.5 size-3.5 shrink-0 text-primary/70" aria-hidden="true" />
                    Password ya login details kabhi nahi maangta
                  </li>
                  <li>🚫 Koi data bahar nahi bhejta — engine sirf click karta hai</li>
                  <li>🚫 Cookie / privacy banners par kabhi click nahi karta</li>
                  <li>🚫 Kuch install nahi hota — sirf ek bookmark link</li>
                </ul>
              </div>
            </div>
          </section>
        </div>
      </main>

      {/* ============ FOOTER ============ */}
      <footer className="mt-auto border-t border-border/60 bg-background pb-[max(env(safe-area-inset-bottom),1.5rem)] pt-5">
        <div className="mx-auto w-full max-w-6xl space-y-3 px-4 sm:px-6">
          <p className="flex items-start gap-2 text-xs leading-relaxed text-amber-200/80">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            <span>
              <b>Disclaimer:</b> Ye tool sirf apne apne account par use karo. Kai platforms
              auto-click tools ko rules ke against maante hain — account restriction ka risk user
              ka hota hai.
            </span>
          </p>
          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            <Bookmark className="size-3" aria-hidden="true" />
            CATCH ENGINE v4 • Zero-code bookmarklet system • Koi login nahi, koi tracking nahi
          </p>
        </div>
      </footer>
    </div>
  )
}
