import { NextResponse } from 'next/server'
import crypto from 'crypto'

const COOKIE_NAME = 'aa_site_gate'

function signToken(secret: string): string {
  return crypto.createHmac('sha256', secret).update('unlocked:v1').digest('hex')
}

export async function GET(req: Request) {
  const password = process.env.SITE_ACCESS_PASSWORD
  const secret = process.env.SITE_ACCESS_SECRET
  if (!password || !secret) {
    return NextResponse.json({ unlocked: true, required: false })
  }

  const cookieHeader = req.headers.get('cookie') || ''
  const match = cookieHeader.match(new RegExp(`${COOKIE_NAME}=([^;]+)`))
  const token = match?.[1]
  const expected = signToken(secret)

  const valid =
    typeof token === 'string' &&
    token.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(token), Buffer.from(expected))

  return NextResponse.json({ unlocked: valid, required: true })
}

export async function POST(req: Request) {
  const password = process.env.SITE_ACCESS_PASSWORD
  const secret = process.env.SITE_ACCESS_SECRET

  if (!password || !secret) {
    return NextResponse.json({ ok: true, required: false })
  }

  const body = await req.json().catch(() => ({}))
  if (body?.password !== password) {
    return NextResponse.json({ ok: false, error: 'Galat password' }, { status: 401 })
  }

  const res = NextResponse.json({ ok: true })
  res.cookies.set(COOKIE_NAME, signToken(secret), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  })
  return res
}