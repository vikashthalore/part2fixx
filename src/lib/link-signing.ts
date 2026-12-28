import crypto from 'node:crypto'

export interface LinkPayload {
  lid: string
  min: number
  max: number | null
  exp: number
  cap24h: number
  /** Optional: SHA-256/HMAC hash of first-time activation password */
  passHash?: string
  /** Optional: 1 = first-device activation lock enabled */
  bind?: 0 | 1
}

export function canonicalPayload(p: LinkPayload): string {
  const maxPart = p.max === null ? '' : String(Math.floor(p.max))
  const passPart = p.passHash ? String(p.passHash) : ''
  const bindPart = p.bind === 1 ? '1' : '0'
  return [
    p.lid,
    Math.floor(p.min),
    maxPart,
    Math.floor(p.exp),
    Math.floor(p.cap24h),
    passPart,
    bindPart,
  ].join('|')
}

export function getSigningSecret(): string {
  return process.env.SITE_ACCESS_SECRET || process.env.SITE_ACCESS_PASSWORD || ''
}

export function hashActivationPassword(password: string, lid: string): string {
  const secret = getSigningSecret()
  const normalized = password.trim()
  if (!normalized) return ''
  // Secret-keyed HMAC so raw password is never stored or leaked in URLs
  if (secret) {
    return crypto
      .createHmac('sha256', secret)
      .update(`pass:${lid}:${normalized}`)
      .digest('base64url')
      .slice(0, 24)
  }
  return crypto
    .createHash('sha256')
    .update(`pass:${lid}:${normalized}`)
    .digest('base64url')
    .slice(0, 24)
}

export function signLinkPayload(p: LinkPayload): string {
  const secret = getSigningSecret()
  if (!secret) throw new Error('Missing SITE_ACCESS_SECRET')
  return crypto
    .createHmac('sha256', secret)
    .update(canonicalPayload(p))
    .digest('base64url')
}

export function verifyLinkPayload(p: LinkPayload, sig: string): boolean {
  const secret = getSigningSecret()
  if (!secret || !sig) return false
  const expected = signLinkPayload(p)
  const a = Buffer.from(sig)
  const b = Buffer.from(expected)
  if (a.length !== b.length) return false
  return crypto.timingSafeEqual(a, b)
}