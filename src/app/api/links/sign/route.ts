import { NextResponse } from 'next/server'
import crypto from 'node:crypto'
import { signLinkPayload, type LinkPayload } from '@/lib/link-signing'

const COOKIE_NAME = 'aa_site_gate'

function isGateUnlocked(req: Request): boolean {
  const password = process.env.SITE_ACCESS_PASSWORD
  const secret = process.env.SITE_ACCESS_SECRET
  if (!password || !secret) return true

  const cookieHeader = req.headers.get('cookie') || ''
  const match = cookieHeader.match(new RegExp(`${COOKIE_NAME}=([^;]+)`))
  const token = match?.[1]
  if (!token) return false

  const expected = crypto.createHmac('sha256', secret).update('unlocked:v1').digest('hex')
  const a = Buffer.from(token)
  const b = Buffer.from(expected)
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}

export async function POST(req: Request) {
  if (!isGateUnlocked(req)) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 })
  }

  const body = await req.json().catch(() => null)
  if (!body) {
    return NextResponse.json({ ok: false, error: 'Invalid JSON' }, { status: 400 })
  }

  const min = Number(body.min)
  const max = body.max === null || body.max === '' ? null : Number(body.max)
  const exp = Number(body.exp)
  const cap24h = Number(body.cap24h)
  const lid = String(body.lid || '').trim()

  const rawPassHash =
    typeof body.passHash === 'string' ? body.passHash.trim() : ''
  const passHash = /^[a-f0-9]{16,64}$/i.test(rawPassHash) ? rawPassHash.toLowerCase() : undefined
  const bind: 0 | 1 = body.bind === 1 || body.bind === true || Boolean(passHash) ? 1 : 0

  if (
    !lid ||
    !Number.isFinite(min) ||
    min < 0 ||
    (max !== null && (!Number.isFinite(max) || max < min)) ||
    !Number.isFinite(exp) ||
    exp <= Date.now() ||
    !Number.isFinite(cap24h) ||
    cap24h < 1
  ) {
    return NextResponse.json({ ok: false, error: 'Invalid link payload' }, { status: 400 })
  }

  const payload: LinkPayload = {
    lid,
    min: Math.floor(min),
    max: max === null ? null : Math.floor(max),
    exp: Math.floor(exp),
    cap24h: Math.floor(cap24h),
    ...(passHash ? { passHash } : {}),
    bind,
  }

  const sig = signLinkPayload(payload)
  return NextResponse.json({ ok: true, sig, payload })
}