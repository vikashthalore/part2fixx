import { NextResponse } from 'next/server'
import {
  verifyLinkPayload,
  type LinkPayload,
} from '@/lib/link-signing'
import { getCloudflareContext } from '@opennextjs/cloudflare'
interface D1PreparedStatementLike {
  bind(...values: unknown[]): D1PreparedStatementLike
  first<T = Record<string, unknown>>(): Promise<T | null>
  run(): Promise<{ success?: boolean; meta?: { changes?: number } }>
}

interface D1DatabaseLike {
  prepare(query: string): D1PreparedStatementLike
}

interface ActivationRow {
  lid: string
  device_hash: string
  pass_hash: string | null
  activated_at: number
  expires_at: number
  revoked: number
  rotated_at: number | null
}

let cachedEngineSource: string | null = null
let cachedAt = 0

async function getEngineSource(req: Request): Promise<string> {
  const now = Date.now()
  if (cachedEngineSource && now - cachedAt < 5000) return cachedEngineSource

  const url = new URL(req.url)
  const assetReq = new Request(`${url.origin}/engine.js`, {
    headers: { 'Cache-Control': 'no-store' },
  })

  try {
    const { env } = await getCloudflareContext({ async: true })
    const assets = (
      env as { ASSETS?: { fetch(input: Request | string): Promise<Response> } }
        | undefined
    )?.ASSETS

    if (assets?.fetch) {
      const assetRes = await assets.fetch(assetReq)
      if (assetRes.ok) {
        cachedEngineSource = await assetRes.text()
        cachedAt = now
        return cachedEngineSource
      }
    }
  } catch {
    // Fallback to HTTP fetch below
  }

  const res = await fetch(assetReq.url, { cache: 'no-store' })
  if (!res.ok) {
    throw new Error(`Failed to fetch engine.js: ${res.status}`)
  }
  cachedEngineSource = await res.text()
  cachedAt = now
  return cachedEngineSource
}

async function getD1Binding(): Promise<D1DatabaseLike | null> {
  try {
    const { env } = await getCloudflareContext({ async: true })
    const db = (env as { DB?: D1DatabaseLike } | undefined)?.DB
    if (db) return db
  } catch {
    // Fallback below if running outside OpenNext context
  }

  const g = globalThis as unknown as {
    DB?: D1DatabaseLike
    __env__?: { DB?: D1DatabaseLike }
    __CLOUDFLARE_CONTEXT__?: { env?: { DB?: D1DatabaseLike } }
  }
  return g.DB || g.__env__?.DB || g.__CLOUDFLARE_CONTEXT__?.env?.DB || null
}

function denyScript(reason: string, status = 403) {
  const safeReason = reason.replace(/[^A-Z0-9 _-]/gi, '')
  return new NextResponse(
    `(function(){var d=document,b=d.getElementById('ce-boot');if(b)b.remove();` +
      `var el=d.createElement('div');` +
      `el.style.cssText='position:fixed;top:14px;right:14px;z-index:2147483647;background:#2a0909;color:#fca5a5;border:1px solid #ef4444;padding:12px 16px;border-radius:12px;font:700 13px system-ui,sans-serif';` +
      `el.textContent='CATCH ENGINE: ${safeReason}';d.documentElement.appendChild(el);})();`,
    {
      status,
      headers: {
        'Content-Type': 'application/javascript; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    },
  )
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const lid = (searchParams.get('lid') || '').trim()
  const min = Number(searchParams.get('min'))
  const maxRaw = searchParams.get('max')
  const max = maxRaw === null || maxRaw === '' ? null : Number(maxRaw)
  const exp = Number(searchParams.get('exp'))
  const cap24h = Number(searchParams.get('cap24h'))
  const sig = searchParams.get('sig') || ''

  const passHashParam = (searchParams.get('ph') || '').trim()
  const bindParam = searchParams.get('bind') === '1' ? 1 : 0
  const deviceHash = (searchParams.get('dev') || '').trim()
  const clientPassHash = (searchParams.get('pcheck') || '').trim()

  const baseOk =
    lid.length > 0 &&
    Number.isFinite(min) &&
    min >= 0 &&
    (max === null || (Number.isFinite(max) && max >= min)) &&
    Number.isFinite(exp) &&
    Number.isFinite(cap24h) &&
    cap24h >= 1

  if (!baseOk) return denyScript('INVALID OR TAMPERED LINK')

  const payloadWithLock: LinkPayload = {
    lid,
    min,
    max,
    exp,
    cap24h,
    ...(passHashParam ? { passHash: passHashParam } : {}),
    ...(bindParam ? { bind: 1 } : {}),
  }

  const legacyPayload: LinkPayload = { lid, min, max, exp, cap24h }

  const validSig =
    verifyLinkPayload(payloadWithLock, sig) ||
    (!passHashParam && !bindParam && verifyLinkPayload(legacyPayload, sig))

  if (!validSig) return denyScript('INVALID OR TAMPERED LINK')
  if (Date.now() > exp) return denyScript('LINK EXPIRED')

  /* ---------- Cloudflare D1 One-Time Activation & Device Lock ---------- */
  const requiresLock = bindParam === 1 || Boolean(passHashParam)
  if (requiresLock) {
    const db = await getD1Binding()
    if (!db) {
      return denyScript('DB BINDING MISSING', 503)
    }

    if (!deviceHash || deviceHash.length < 8) {
      return denyScript('DEVICE ID REQUIRED', 403)
    }

    const existing = await db
      .prepare(
        'SELECT lid, device_hash, pass_hash, activated_at, expires_at, revoked, rotated_at FROM link_activations WHERE lid = ?1',
      )
      .bind(lid)
      .first<ActivationRow>()

    if (existing) {
      if (existing.revoked === 1) {
        return denyScript('LINK REVOKED', 403)
      }
      if (existing.device_hash !== deviceHash) {
        return denyScript('ALREADY BOUND TO ANOTHER DEVICE', 403)
      }
    } else {
      // First activation: password check (if configured on the link)
      if (passHashParam && clientPassHash !== passHashParam) {
        return denyScript('INVALID ACTIVATION PASSWORD', 403)
      }

      const nowMs = Date.now()
      const insertRes = await db
        .prepare(
          `INSERT INTO link_activations (lid, device_hash, pass_hash, activated_at, expires_at, revoked, rotated_at)
           VALUES (?1, ?2, ?3, ?4, ?5, 0, ?6)
           ON CONFLICT(lid) DO NOTHING`,
        )
        .bind(
          lid,
          deviceHash,
          passHashParam || null,
          nowMs,
          exp,
          passHashParam ? nowMs : null,
        )
        .run()

      // Race condition guard: if another device won the insert, re-check
      if ((insertRes.meta?.changes ?? 0) === 0) {
        const raced = await db
          .prepare(
            'SELECT device_hash, revoked FROM link_activations WHERE lid = ?1',
          )
          .bind(lid)
          .first<{ device_hash: string; revoked: number }>()
        if (raced && (raced.revoked === 1 || raced.device_hash !== deviceHash)) {
          return denyScript('ALREADY BOUND TO ANOTHER DEVICE', 403)
        }
      }
    }
  }

  try {
    const code = await getEngineSource(req)
    return new NextResponse(code, {
      status: 200,
      headers: {
        'Content-Type': 'application/javascript; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    })
  } catch {
    return denyScript('ENGINE LOAD FAILED', 502)
  }
}