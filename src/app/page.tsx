'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  AlertTriangle,
  Check,
  Clock,
  Copy,
  FlaskConical,
  Gauge,
  KeyRound,
  Link2,
  Lock,
  MousePointerClick,
  Plus,
  Rocket,
  ShieldCheck,
  Trash2,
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

type GeneratedLinkItem = {
  id: string
  label: string
  min: number
  max: number | null
  expiryDays: number
  createdAt: number
  expiresAt: number
  maxClicks24h: number
  bind: boolean
  hasPassword: boolean
  passHash?: string
  sig: string
  url: string
  engineUrl: string
}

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

const STORAGE_KEY = 'aa-panel-config-v3'
const LINKS_STORAGE_KEY = 'aa-panel-links-v3'
const DAY_MS = 24 * 60 * 60 * 1000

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

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

export default function Home() {
  /* Main screen env-password gate */
  const [gateChecked, setGateChecked] = useState(false)
  const [unlocked, setUnlocked] = useState(false)
  const [gatePassword, setGatePassword] = useState('')
  const [gateError, setGateError] = useState('')
  const [gateLoading, setGateLoading] = useState(false)

  /* Range & Link config */
  const [preset, setPreset] = useState<PresetId>('10-30')
  const [minStr, setMinStr] = useState('10000')
  const [maxStr, setMaxStr] = useState('30000')
  const [noUpper, setNoUpper] = useState(false)

  const [expiryDaysStr, setExpiryDaysStr] = useState('30')
  const [maxClicks24hStr, setMaxClicks24hStr] = useState('1000')
  const [linkLabel, setLinkLabel] = useState('')

  /* First-time activation password + D1 device lock */
  const [activationPass, setActivationPass] = useState('')
  const [bindDevice, setBindDevice] = useState(true)

  const [links, setLinks] = useState<GeneratedLinkItem[]>([])
  const [activeLinkId, setActiveLinkId] = useState<string>('')
  const [copiedId, setCopiedId] = useState<string>('')
  const [signing, setSigning] = useState(false)
  const [origin, setOrigin] = useState('')

  const bmRef = useRef<HTMLAnchorElement>(null)
  const hydratedRef = useRef(false)

  useEffect(() => {
    let cancelled = false
    fetch('/api/gate', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return
        setUnlocked(Boolean(d?.unlocked))
      })
      .catch(() => {
        if (!cancelled) setUnlocked(false)
      })
      .finally(() => {
        if (!cancelled) setGateChecked(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    setOrigin(window.location.origin)
  }, [])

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
          if (typeof s.expiryDaysStr === 'string') setExpiryDaysStr(s.expiryDaysStr)
          if (typeof s.maxClicks24hStr === 'string') setMaxClicks24hStr(s.maxClicks24hStr)
          if (typeof s.bindDevice === 'boolean') setBindDevice(s.bindDevice)
        }
        const rawLinks = localStorage.getItem(LINKS_STORAGE_KEY)
        if (rawLinks) {
          const parsed = JSON.parse(rawLinks)
          if (Array.isArray(parsed)) {
            setLinks(parsed)
            if (parsed[0]?.id) setActiveLinkId(parsed[0].id)
          }
        }
      } catch {
        /* ignore */
      } finally {
        hydratedRef.current = true
      }
    })
  }, [])

  useEffect(() => {
    if (!hydratedRef.current) return
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          preset,
          minStr,
          maxStr,
          noUpper,
          expiryDaysStr,
          maxClicks24hStr,
          bindDevice,
        }),
      )
    } catch {
      /* ignore */
    }
  }, [preset, minStr, maxStr, noUpper, expiryDaysStr, maxClicks24hStr, bindDevice])

  useEffect(() => {
    if (!hydratedRef.current) return
    try {
      localStorage.setItem(LINKS_STORAGE_KEY, JSON.stringify(links))
    } catch {
      /* ignore */
    }
  }, [links])

  const minNum = parseInt(minStr.replace(/[^\d]/g, ''), 10)
  const maxNum = parseInt(maxStr.replace(/[^\d]/g, ''), 10)
  const expiryDaysNum = parseInt(expiryDaysStr.replace(/[^\d]/g, ''), 10)
  const maxClicks24hNum = parseInt(maxClicks24hStr.replace(/[^\d]/g, ''), 10)

  const validMin = Number.isFinite(minNum) && minNum > 0
  const validMax = noUpper || (Number.isFinite(maxNum) && maxNum > 0)
  const rangeOk = noUpper ? validMin : validMin && validMax && maxNum >= minNum
  const validExpiry = Number.isFinite(expiryDaysNum) && expiryDaysNum >= 1 && expiryDaysNum <= 3650
  const validCap24h = Number.isFinite(maxClicks24hNum) && maxClicks24hNum >= 1

  const error = !validMin
    ? 'Pehle MIN amount daalo (0 se bada number).'
    : !noUpper && !validMax
      ? 'MAX amount daalo, ya "Upar koi limit nahi" on karo.'
      : !noUpper && maxNum < minNum
        ? 'MAX, MIN se chhota nahi ho sakta.'
        : !validExpiry
          ? 'Link days 1 se 3650 ke beech daalo (e.g. 30).'
          : !validCap24h
            ? '24h max clicks kam se kam 1 daalo (e.g. 1000).'
            : null

  const activeLink = useMemo(
    () => links.find((l) => l.id === activeLinkId) ?? links[0] ?? null,
    [links, activeLinkId],
  )

  const draftBookmarkletUrl = useMemo(() => {
    if (!origin || !rangeOk || !validExpiry || !validCap24h) return ''
    return buildBookmarklet(origin, {
      min: minNum,
      max: noUpper ? null : maxNum,
      lid: 'draft',
      exp: Date.now() + expiryDaysNum * DAY_MS,
      cap24h: maxClicks24hNum,
      bind: bindDevice ? 1 : 0,
    })
  }, [
    origin,
    rangeOk,
    validExpiry,
    validCap24h,
    minNum,
    maxNum,
    noUpper,
    expiryDaysNum,
    maxClicks24hNum,
    bindDevice,
  ])

  const effectiveBookmarkletUrl = activeLink?.url || draftBookmarkletUrl
  const effectiveEngineUrl =
    activeLink?.engineUrl ||
    (origin && rangeOk
      ? buildEngineUrl(origin, {
          min: minNum,
          max: noUpper ? null : maxNum,
          lid: 'draft',
          exp: validExpiry ? Date.now() + expiryDaysNum * DAY_MS : null,
          cap24h: validCap24h ? maxClicks24hNum : null,
          bind: bindDevice ? 1 : 0,
        })
      : '')

  useEffect(() => {
    if (!bmRef.current) return
    if (effectiveBookmarkletUrl) {
      bmRef.current.setAttribute('href', effectiveBookmarkletUrl)
    } else {
      bmRef.current.removeAttribute('href')
    }
  }, [effectiveBookmarkletUrl])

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

  async function handleGenerateLink() {
    if (!origin || error || signing) {
      if (error) toast.error(error)
      return
    }

    setSigning(true)
    try {
      const id = `lnk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`
      const createdAt = Date.now()
      const expiresAt = createdAt + expiryDaysNum * DAY_MS
      const maxVal = noUpper ? null : maxNum
      const trimmedPass = activationPass.trim()
      const passHash = trimmedPass ? await sha256Hex(`pass:${id}:${trimmedPass}`) : undefined
      const bindFlag: 0 | 1 = bindDevice || Boolean(passHash) ? 1 : 0

      const res = await fetch('/api/links/sign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lid: id,
          min: minNum,
          max: maxVal,
          exp: expiresAt,
          cap24h: maxClicks24hNum,
          ...(passHash ? { passHash } : {}),
          bind: bindFlag,
        }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok || !data?.ok || !data?.sig) {
        toast.error(data?.error || 'Link sign nahi ho paya')
        return
      }

      const config = {
        min: minNum,
        max: maxVal,
        lid: id,
        exp: expiresAt,
        cap24h: maxClicks24hNum,
        ...(passHash ? { passHash } : {}),
        bind: bindFlag,
        sig: String(data.sig),
      }

      const item: GeneratedLinkItem = {
        id,
        label:
          linkLabel.trim() ||
          `Link #${links.length + 1} (${expiryDaysNum}d / ${maxClicks24hNum}·24h)`,
        min: minNum,
        max: maxVal,
        expiryDays: expiryDaysNum,
        createdAt,
        expiresAt,
        maxClicks24h: maxClicks24hNum,
        bind: bindFlag === 1,
        hasPassword: Boolean(passHash),
        passHash,
        sig: String(data.sig),
        url: buildBookmarklet(origin, config),
        engineUrl: buildEngineUrl(origin, config),
      }

      setLinks((prev) => [item, ...prev])
      setActiveLinkId(item.id)
      setLinkLabel('')
      setActivationPass('')
      toast.success(
        `Signed link ready (${expiryDaysNum}d${bindFlag === 1 ? ', D1 device-locked' : ''})`,
      )
    } catch {
      toast.error('Signing API se connect nahi ho paya')
    } finally {
      setSigning(false)
    }
  }

  async function handleCopyLink(url: string, id: string) {
    if (!url) return
    const ok = await copyText(url)
    if (ok) {
      setCopiedId(id)
      setTimeout(() => setCopiedId(''), 2000)
      toast.success('Engine link copy ho gaya')
    } else {
      toast.error('Copy nahi hua — right-click karke "Copy link address" try karo')
    }
  }

  function handleDeleteLink(id: string) {
    setLinks((prev) => {
      const next = prev.filter((l) => l.id !== id)
      if (activeLinkId === id) setActiveLinkId(next[0]?.id || '')
      return next
    })
  }

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault()
    setGateError('')
    setGateLoading(true)
    try {
      const res = await fetch('/api/gate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: gatePassword }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data?.ok) {
        setGateError(data?.error || 'Password galat hai')
      } else {
        setUnlocked(true)
        setGatePassword('')
      }
    } catch {
      setGateError('Server se connect nahi ho paya')
    } finally {
      setGateLoading(false)
    }
  }

  if (!gateChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
        Checking access…
      </div>
    )
  }

  if (!unlocked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4 text-foreground">
        <form
          onSubmit={handleUnlock}
          className="w-full max-w-sm space-y-4 rounded-2xl border border-border/60 bg-card p-6 shadow-xl"
        >
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-primary/15 text-primary">
              <KeyRound className="size-4" />
            </span>
            <div>
              <h1 className="text-base font-bold">CATCH ENGINE ACCESS</h1>
              <p className="text-xs text-muted-foreground">Main panel password (.env)</p>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="gate-pass">Password</Label>
            <Input
              id="gate-pass"
              type="password"
              autoFocus
              value={gatePassword}
              onChange={(e) => setGatePassword(e.target.value)}
              placeholder="Enter access password"
            />
          </div>

          {gateError && (
            <p className="text-xs font-medium text-destructive" role="alert">
              {gateError}
            </p>
          )}

          <Button type="submit" className="w-full font-bold" disabled={gateLoading || !gatePassword}>
            {gateLoading ? 'Verifying…' : 'Unlock Panel'}
          </Button>
        </form>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="relative flex size-8 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <Zap className="size-4" aria-hidden="true" />
            </span>
            <span className="text-sm font-bold tracking-widest sm:text-base">CATCH ENGINE</span>
          </div>
          <Badge variant="outline" className="border-primary/40 text-primary">
            v4 • D1 DEVICE-LOCK
          </Badge>
        </div>
      </header>

      <main className="w-full flex-1">
        <div className="mx-auto w-full max-w-6xl space-y-8 px-4 py-8 sm:px-6 sm:py-10">
          <section className="space-y-3">
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-4xl">
              Ek link. Ek click.{' '}
              <span className="bg-gradient-to-r from-emerald-400 to-teal-300 bg-clip-text text-transparent">
                Engine sab sambhal lega.
              </span>
            </h1>
            <p className="max-w-3xl text-sm text-muted-foreground sm:text-base">
              Multiple signed links generate karo with custom validity days, 24h cap, aur optional
              first-time activation password + Cloudflare D1 device lock.
            </p>
          </section>

          <div className="grid items-start gap-6 lg:grid-cols-2">
            <section className="min-w-0 rounded-2xl border border-border/60 bg-card p-5 sm:p-6">
              <div className="mb-4 flex items-center gap-2">
                <span className="flex size-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                  1
                </span>
                <h2 className="text-base font-bold sm:text-lg">Range & Link Rules</h2>
              </div>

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

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="aa-days" className="flex items-center gap-1.5">
                      <Clock className="size-3.5 text-primary" /> Link Validity (Days)
                    </Label>
                    <Input
                      id="aa-days"
                      inputMode="numeric"
                      autoComplete="off"
                      value={expiryDaysStr}
                      onChange={(e) => setExpiryDaysStr(e.target.value)}
                      placeholder="30"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="aa-cap24h" className="flex items-center gap-1.5">
                      <MousePointerClick className="size-3.5 text-primary" /> Max Clicks / 24h
                    </Label>
                    <Input
                      id="aa-cap24h"
                      inputMode="numeric"
                      autoComplete="off"
                      value={maxClicks24hStr}
                      onChange={(e) => setMaxClicks24hStr(e.target.value)}
                      placeholder="1000"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="aa-pass" className="flex items-center gap-1.5">
                      <KeyRound className="size-3.5 text-primary" /> Activation Password (optional)
                    </Label>
                    <Input
                      id="aa-pass"
                      type="password"
                      autoComplete="off"
                      value={activationPass}
                      onChange={(e) => setActivationPass(e.target.value)}
                      placeholder="First-time pass"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="aa-label">Link Tag / Label (optional)</Label>
                    <Input
                      id="aa-label"
                      value={linkLabel}
                      onChange={(e) => setLinkLabel(e.target.value)}
                      placeholder="e.g. Client A - 30d"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-secondary/30 px-4 py-3">
                  <Label htmlFor="aa-bind" className="cursor-pointer text-sm font-medium leading-snug">
                    First-device D1 lock
                    <span className="block text-xs font-normal text-muted-foreground">
                      Ek baar activate hone ke baad dusre PC/mobile par block
                    </span>
                  </Label>
                  <Switch id="aa-bind" checked={bindDevice} onCheckedChange={setBindDevice} />
                </div>

                <div className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-secondary/30 px-4 py-3">
                  <Label htmlFor="aa-noupper" className="cursor-pointer text-sm font-medium leading-snug">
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

                <Button
                  type="button"
                  onClick={handleGenerateLink}
                  disabled={Boolean(error) || !origin || signing}
                  className="w-full font-bold"
                >
                  <Plus className="mr-1.5 size-4" />
                  {signing
                    ? 'Signing Link…'
                    : `Generate Signed Link (${validExpiry ? `${expiryDaysNum}d` : '—'} • ${
                        validCap24h ? `${maxClicks24hNum}/24h` : '—'
                      })`}
                </Button>
              </div>
            </section>

            <section className="min-w-0 rounded-2xl border border-border/60 bg-card p-5 sm:p-6">
              <div className="mb-4 flex items-center gap-2">
                <span className="flex size-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                  2
                </span>
                <h2 className="text-base font-bold sm:text-lg">Install & Multiple Links</h2>
              </div>

              <a
                ref={bmRef}
                draggable
                onDragStart={(e) => {
                  if (!effectiveBookmarkletUrl) return
                  e.dataTransfer.setData('text/uri-list', effectiveBookmarkletUrl)
                  e.dataTransfer.setData('text/plain', effectiveBookmarkletUrl)
                  e.dataTransfer.effectAllowed = 'copyLink'
                }}
                onClick={(e) => {
                  e.preventDefault()
                  toast.info('Is button ko click nahi karna — DRAG karke Bookmarks Bar par chhodo 👉')
                }}
                className={cn(
                  'flex min-h-16 cursor-grab items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-primary/50 bg-gradient-to-b from-primary/15 to-primary/5 px-4 py-4 text-base font-extrabold tracking-wide text-primary shadow-lg shadow-primary/10 transition-all hover:from-primary/25 hover:to-primary/10 active:cursor-grabbing',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  !effectiveBookmarkletUrl && 'pointer-events-none opacity-50',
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

              <div className="mt-4 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <Link2 className="size-3.5 text-primary" /> Generated Links ({links.length})
                </span>
                {activeLink && (
                  <Button
                    variant="secondary"
                    size="sm"
                    className="h-8 text-xs font-bold"
                    onClick={() => handleCopyLink(activeLink.url, activeLink.id)}
                  >
                    {copiedId === activeLink.id ? (
                      <>
                        <Check className="mr-1 size-3.5" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="mr-1 size-3.5" /> Copy Active Link
                      </>
                    )}
                  </Button>
                )}
              </div>

              <div className="mt-3 max-h-60 space-y-2 overflow-y-auto pr-1">
                {links.length === 0 ? (
                  <p className="rounded-xl border border-border/60 bg-secondary/20 px-3 py-4 text-center text-xs text-muted-foreground">
                    Abhi koi signed link generate nahi hua — upar <b>Generate Signed Link</b> dabao.
                  </p>
                ) : (
                  links.map((item) => {
                    const isExpired = Date.now() > item.expiresAt
                    const isSelected = activeLink?.id === item.id
                    return (
                      <div
                        key={item.id}
                        onClick={() => setActiveLinkId(item.id)}
                        className={cn(
                          'flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs transition-colors',
                          isSelected
                            ? 'border-primary/60 bg-primary/10'
                            : 'border-border/60 bg-secondary/25 hover:bg-secondary/40',
                        )}
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate font-bold">{item.label}</span>
                            <Badge
                              variant={isExpired ? 'destructive' : 'outline'}
                              className="h-4 px-1.5 text-[10px]"
                            >
                              {isExpired ? 'Expired' : `${item.expiryDays}d`}
                            </Badge>
                            {item.bind && (
                              <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">
                                <Lock className="mr-0.5 size-2.5" /> Locked
                              </Badge>
                            )}
                          </div>
                          <p className="text-[11px] text-muted-foreground">
                            24h cap: <b>{item.maxClicks24h}</b> • Exp:{' '}
                            {new Date(item.expiresAt).toLocaleDateString()}
                            {item.hasPassword ? ' • Pass set' : ''}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            className="size-7"
                            onClick={(e) => {
                              e.stopPropagation()
                              handleCopyLink(item.url, item.id)
                            }}
                            title="Copy link"
                          >
                            {copiedId === item.id ? (
                              <Check className="size-3.5 text-primary" />
                            ) : (
                              <Copy className="size-3.5" />
                            )}
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="size-7 text-destructive"
                            onClick={(e) => {
                              e.stopPropagation()
                              handleDeleteLink(item.id)
                            }}
                            title="Delete link"
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>

              {effectiveEngineUrl && (
                <p className="mt-3 truncate text-[11px] text-muted-foreground" title={effectiveEngineUrl}>
                  Engine source: <code className="font-mono">{effectiveEngineUrl}</code>
                </p>
              )}
            </section>

            <section className="min-w-0 rounded-2xl border border-border/60 bg-card p-5 sm:p-6">
              <div className="mb-4 flex items-center gap-2">
                <Gauge className="size-5 text-primary" aria-hidden="true" />
                <h2 className="text-base font-bold sm:text-lg">Site Par Aisa Dikhega</h2>
              </div>
              <div
                className="mx-auto w-full max-w-[280px] rounded-2xl font-mono text-xs shadow-2xl"
                style={{
                  background: 'rgba(3,15,10,.96)',
                  border: '1px solid rgba(16,185,129,.45)',
                  color: '#e7fff3',
                }}
              >
                <div
                  className="flex items-center justify-between rounded-t-2xl px-3 py-2.5"
                  style={{ background: 'rgba(16,185,129,.10)' }}
                >
                  <span className="text-[11px] font-bold tracking-[0.12em]">CATCH ENGINE</span>
                  <span className="text-[10px] text-emerald-300">
                    {activeLink ? `${activeLink.maxClicks24h}/24h` : `${maxClicks24hNum || 1000}/24h`}
                  </span>
                </div>
                <div className="space-y-2 p-3">
                  <p className="text-[11px] font-bold text-emerald-400">HUNTING ORDERS…</p>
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
                </div>
              </div>

              <a
                href="/demo.html"
                target="_blank"
                rel="noreferrer"
                className="mt-5 flex items-center gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 transition-colors hover:bg-amber-500/15"
              >
                <FlaskConical className="size-5 shrink-0 text-amber-400" aria-hidden="true" />
                <span className="text-xs leading-relaxed text-amber-100">
                  <b>Pehle safe practice karo:</b> Demo Board par fake orders aate hain.
                </span>
              </a>
            </section>

            <section className="min-w-0 rounded-2xl border border-border/60 bg-card p-5 sm:p-6">
              <div className="mb-4 flex items-center gap-2">
                <span className="flex size-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                  3
                </span>
                <h2 className="text-base font-bold sm:text-lg">Bas 3 Kaam</h2>
              </div>
              <ol className="space-y-3 text-sm text-muted-foreground">
                <li>1. Days, 24h cap, aur optional activation password set karke <b>Generate Signed Link</b> dabao.</li>
                <li>2. Active link ko drag ya copy karke Bookmarks Bar me save karo.</li>
                <li>3. Trading site par click karo — D1 lock + signature + expiry check karke chalega.</li>
              </ol>
            </section>
          </div>

          <section className="min-w-0 rounded-2xl border border-border/60 bg-card p-5 sm:p-6">
            <div className="flex items-center gap-2 text-sm font-bold">
              <ShieldCheck className="size-4 text-primary" />
              <span>Security & Persistence Notes</span>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              HMAC signing `/api/links/sign` se hoti hai, aur first-device lock Cloudflare D1 (`DB` binding)
              me `link_activations` table ke through enforce hota hai.
            </p>
          </section>
        </div>
      </main>
    </div>
  )
}