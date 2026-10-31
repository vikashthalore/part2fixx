'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  AlertTriangle,
  Bookmark,
  Check,
  Copy,
  MousePointerClick,
  ShieldCheck,
  Zap,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { buildAcceptScript, buildBookmarkletUrl, formatINR, shortK } from '@/lib/accept-script'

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
  const [copied, setCopied] = useState<'script' | 'link' | null>(null)

  const bmRef = useRef<HTMLAnchorElement>(null)
  /* localStorage hydrate hone tak save effect ko rokta hai — warna mount par
     defaults saved data ko overwrite kar dete (race condition) */
  const hydratedRef = useRef(false)

  /* saved config load (sirf browser me) — hydration-safe: microtask me */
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

  const script = useMemo(
    () => (rangeOk ? buildAcceptScript({ min: minNum, max: noUpper ? null : maxNum }) : ''),
    [rangeOk, minNum, maxNum, noUpper],
  )

  const bookmarkletUrl = useMemo(() => (script ? buildBookmarkletUrl(script) : ''), [script])

  const stats = useMemo(() => {
    if (!script) return null
    const bytes = new Blob([script]).size
    const lines = script.split('\n').length
    return { kb: (bytes / 1024).toFixed(1), lines }
  }, [script])

  /* bookmarklet href — React 19 javascript: URL block karta hai,
     isliye DOM ke through set kar rahe hain */
  useEffect(() => {
    if (bmRef.current && bookmarkletUrl) {
      bmRef.current.setAttribute('href', bookmarkletUrl)
    }
  }, [bookmarkletUrl])

  const rangeLabel = rangeOk
    ? noUpper
      ? `${formatINR(minNum)} se upar sab`
      : `${formatINR(minNum)} – ${formatINR(maxNum)}`
    : '—'

  function applyPreset(p: (typeof PRESETS)[number]) {
    setPreset(p.id)
    setMinStr(String(p.min))
    setNoUpper(p.max === null)
    if (p.max !== null) setMaxStr(String(p.max))
  }

  async function handleCopyScript() {
    if (!script) return
    const ok = await copyText(script)
    if (ok) {
      setCopied('script')
      setTimeout(() => setCopied(null), 2000)
      toast.success('Script copy ho gayi ✅ — ab target site ke Console me paste karo')
    } else {
      toast.error('Copy nahi hua — code box se manually select karke copy karo')
    }
  }

  async function handleCopyLink() {
    if (!bookmarkletUrl) return
    const ok = await copyText(bookmarkletUrl)
    if (ok) {
      setCopied('link')
      setTimeout(() => setCopied(null), 2000)
      toast.success('Link URL copy ho gaya — Bookmark Manager (Ctrl+Shift+O) me paste karke naya bookmark banao')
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
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <Zap className="size-4" aria-hidden="true" />
            </span>
            <span className="text-sm font-bold tracking-tight sm:text-base">Auto Accept Panel</span>
          </div>
          <Badge variant="outline" className="border-primary/40 text-primary">
            v3 • Range + HUD
          </Badge>
        </div>
      </header>

      {/* ============ MAIN ============ */}
      <main className="w-full flex-1">
        <div className="mx-auto w-full max-w-6xl space-y-8 px-4 py-8 sm:px-6 sm:py-10">
          {/* Hero */}
          <section className="space-y-2">
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              ₹ Limit set karo —{' '}
              <span className="text-primary">script copy karo</span> — console me paste. Bas.
            </h1>
            <p className="max-w-3xl text-sm text-muted-foreground sm:text-base">
              Neeche apni range chuno. Console script aur bookmarklet dono apne aap update ho
              jayenge. Koi login nahi, koi data store nahi — sab kuch tumhare browser me rehta hai.
            </p>
          </section>

          <div className="grid items-start gap-6 lg:grid-cols-2">
            {/* ---------- CARD 1: LIMIT ---------- */}
            <section className="min-w-0 rounded-2xl border border-border/60 bg-card p-5 sm:p-6">
              <div className="mb-4 flex items-center gap-2">
                <span className="flex size-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                  1
                </span>
                <h2 className="text-base font-bold sm:text-lg">Limit Set Karo</h2>
              </div>
              <p className="mb-4 text-sm text-muted-foreground">
                Script sirf unhi transactions par click karegi jo is range me hongi.
              </p>

              {/* Preset chips */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3" role="group" aria-label="Preset limits">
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
                    Script is range me auto-click karegi:{' '}
                    <b className={rangeOk ? 'text-primary' : ''}>{rangeLabel}</b>
                  </span>
                </div>
              </div>
            </section>

            {/* ---------- CARD 2: SCRIPT ---------- */}
            <section className="min-w-0 rounded-2xl border border-border/60 bg-card p-5 sm:p-6">
              <div className="mb-4 flex items-center gap-2">
                <span className="flex size-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                  2
                </span>
                <h2 className="text-base font-bold sm:text-lg">Script Copy Karo</h2>
              </div>
              <p className="mb-4 text-sm text-muted-foreground">
                Ye script tumhari limit ke saath live ban rahi hai — limit badloge to neeche code
                khud update ho jayega.
              </p>

              <pre
                className="scroll-slim max-h-72 overflow-y-auto rounded-xl border border-border/60 bg-[#0d1512] p-4 font-mono text-[11px] leading-relaxed text-emerald-100/90"
                aria-label="Generated script"
              >
                {script ||
                  '// Pehle upar sahi limit daalo — MIN aur MAX (MIN ≤ MAX), phir script yahan aayegi.'}
              </pre>

              <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                <span>{stats ? `≈ ${stats.kb} KB • ${stats.lines} lines` : '—'}</span>
                <span>100% client-side • koi data bahar nahi jaata</span>
              </div>

              <Button
                size="lg"
                className="mt-4 w-full min-h-11 text-sm font-bold"
                disabled={!rangeOk}
                onClick={handleCopyScript}
              >
                {copied === 'script' ? (
                  <>
                    <Check className="size-4" aria-hidden="true" /> Copy Ho Gayi!
                  </>
                ) : (
                  <>
                    <Copy className="size-4" aria-hidden="true" /> Copy Script
                  </>
                )}
              </Button>

              {/* HUD preview */}
              <div className="mt-5">
                <p className="mb-2 text-xs font-medium text-muted-foreground">
                  Paste karne ke baad site ke corner par ye badge dikhega:
                </p>
                <div
                  className="flex flex-wrap items-center gap-2.5 rounded-xl px-4 py-3 text-xs font-semibold"
                  style={{
                    background: 'rgba(5,22,13,.94)',
                    color: '#eafff2',
                    border: '1px solid rgba(0,200,83,.55)',
                  }}
                  aria-label="HUD badge preview"
                >
                  <span
                    className="inline-block size-2 rounded-full"
                    style={{ background: '#00e676', boxShadow: '0 0 8px #00e676' }}
                  />
                  <span>
                    AUTO ACCEPT <b style={{ color: '#00e676' }}>• {rangeLabel}</b>
                  </span>
                  <span className="opacity-85">Clicks: 0</span>
                  <span
                    className="rounded-lg px-2.5 py-1 text-[10px] font-bold text-white"
                    style={{ background: '#ff5252' }}
                  >
                    STOP
                  </span>
                </div>
              </div>
            </section>

            {/* ---------- CARD 3: BOOKMARKLET ---------- */}
            <section className="min-w-0 rounded-2xl border border-border/60 bg-card p-5 sm:p-6">
              <div className="mb-4 flex items-center gap-2">
                <Bookmark className="size-5 text-primary" aria-hidden="true" />
                <h2 className="text-base font-bold sm:text-lg">Bookmarklet — Console ke bina</h2>
              </div>
              <p className="mb-4 text-sm text-muted-foreground">
                Neeche wale green link ko apne browser ke{' '}
                <b className="text-foreground">Bookmarks Bar par drag karo</b>. Uske baad jis page
                par Accept buttons hain, wahan is bookmark par ek click = script ON. Na F12, na
                paste.
              </p>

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
                  toast.info('Is link ko click nahi karna — isse DRAG karke Bookmarks Bar par chhodo 👉')
                }}
                className={cn(
                  'flex min-h-14 cursor-grab items-center justify-center gap-2 rounded-xl border-2 border-dashed border-primary/50 bg-primary/10 px-4 py-3 text-sm font-bold text-primary transition-colors hover:bg-primary/20 active:cursor-grabbing',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                )}
              >
                <MousePointerClick className="size-4 shrink-0" aria-hidden="true" />
                <span>
                  🟢 Auto Accept {rangeOk ? `(${noUpper ? `${shortK(minNum)}+` : `${shortK(minNum)}–${shortK(maxNum)}`})` : ''} —
                  mujhe drag karo
                </span>
              </a>

              <div className="mt-4 space-y-2">
                <p className="text-xs text-muted-foreground">
                  Drag nahi ho raha? Link ka URL copy karke Bookmark Manager{' '}
                  <kbd className="rounded border border-border bg-secondary px-1.5 py-0.5 font-mono text-[10px]">
                    Ctrl+Shift+O
                  </kbd>{' '}
                  me naya bookmark banao:
                </p>
                <div className="flex items-center gap-2">
                  <pre
                    className="scroll-slim h-9 min-w-0 flex-1 overflow-x-auto whitespace-nowrap rounded-lg border border-border/60 bg-[#0d1512] px-3 py-2 font-mono text-[10px] leading-5 text-emerald-100/70"
                    aria-label="Bookmarklet URL"
                  >
                    {bookmarkletUrl || '// pehle limit set karo'}
                  </pre>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="min-h-9 shrink-0 px-3"
                    disabled={!bookmarkletUrl}
                    onClick={handleCopyLink}
                    aria-label="Bookmarklet URL copy karo"
                  >
                    {copied === 'link' ? (
                      <Check className="size-4" aria-hidden="true" />
                    ) : (
                      <Copy className="size-4" aria-hidden="true" />
                    )}
                  </Button>
                </div>
              </div>
            </section>

            {/* ---------- CARD 4: HOW TO ---------- */}
            <section className="min-w-0 rounded-2xl border border-border/60 bg-card p-5 sm:p-6">
              <div className="mb-4 flex items-center gap-2">
                <span className="flex size-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                  3
                </span>
                <h2 className="text-base font-bold sm:text-lg">Kaise Use Karein</h2>
              </div>

              <ol className="space-y-4">
                {[
                  {
                    t: 'Target website kholo aur login karo',
                    d: 'Wahi site jahan Accept buttons hain — apne apne account se login karo. Panel se koi connection nahi hai.',
                  },
                  {
                    t: 'F12 → Console tab → paste karo',
                    d: 'Keyboard par F12 dabao (ya right-click → Inspect), "Console" tab kholo, upar se Copy Script karke paste karo.',
                    note: 'Pehli baar Chrome paste block karega to Console me type karo: allow pasting → Enter → phir paste karo.',
                  },
                  {
                    t: 'Enter dabao — ho gaya ON',
                    d: 'Corner me green badge aa jayega "ACTIVE". Band karni ho to badge par STOP dabao (ya page refresh).',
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
                        <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-200/90">
                          ⚠️ {s.note}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ol>

              <p className="mt-4 rounded-lg bg-secondary/40 px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
                💡 Bookmarklet use kar rahe ho? F12–paste wale steps ki zaroorat hi nahi — bas
                bookmark par ek click, aur script ON. Refresh ke baad bhi ek click.
              </p>
            </section>
          </div>

          {/* ---------- CARD 5: SAFE / TRUST ---------- */}
          <section className="min-w-0 rounded-2xl border border-border/60 bg-card p-5 sm:p-6">
            <div className="grid gap-6 sm:grid-cols-2">
              <div>
                <h3 className="mb-3 flex items-center gap-2 text-sm font-bold">
                  <Zap className="size-4 text-primary" aria-hidden="true" /> Script kya karti hai
                </h3>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li>✔️ Range ke andar wale Accept buttons par auto click</li>
                  <li>✔️ Confirm popup khud confirm kar deta hai (agar aaye)</li>
                  <li>✔️ HUD badge me live click count + STOP button</li>
                </ul>
              </div>
              <div>
                <h3 className="mb-3 flex items-center gap-2 text-sm font-bold">
                  <ShieldCheck className="size-4 text-primary" aria-hidden="true" /> Kya NAHI karti
                </h3>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li>🚫 Password ya login details nahi maangti</li>
                  <li>🚫 Koi data bahar nahi bhejti — sab browser me rehta hai</li>
                  <li>🚫 Kuch install nahi karati — paste karo aur chalu</li>
                </ul>
              </div>
            </div>
          </section>
        </div>
      </main>

      {/* ============ FOOTER (sticky) ============ */}
      <footer className="mt-auto border-t border-border/60 bg-background pb-[max(env(safe-area-inset-bottom),1.5rem)] pt-5">
        <div className="mx-auto w-full max-w-6xl space-y-3 px-4 sm:px-6">
          <p className="flex items-start gap-2 text-xs leading-relaxed text-amber-200/80">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            <span>
              <b>Disclaimer:</b> Ye tool sirf apne apne account par use karo. Kai platforms
              auto-click tools ko rules ke against maante hain — account restriction ka risk user ka
              hota hai.
            </span>
          </p>
          <p className="text-xs text-muted-foreground">
            Auto Accept Panel • 100% client-side • Koi login nahi, koi tracking nahi
          </p>
        </div>
      </footer>
    </div>
  )
}
