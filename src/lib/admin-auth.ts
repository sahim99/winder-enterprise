/**
 * Edge- and Node-compatible HMAC-SHA256 admin session helpers.
 * Uses Web Crypto API so middleware.ts, Server Components, and API routes share one verification boundary.
 */

export const ADMIN_COOKIE_NAME = 'admin_token'

function getAdminSecret(): string | null {
  const secret = process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_PASSWORD
  return secret && secret.trim().length > 0 ? secret.trim() : null
}

export function getConfiguredAdminPassword(): string | null {
  const pwd = process.env.ADMIN_PASSWORD
  return pwd && pwd.trim().length > 0 ? pwd.trim() : null
}

async function signPayload(payload: string, secret: string): Promise<string> {
  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payload))
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

function timingSafeEqualStr(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  }
  return diff === 0
}

export async function createAdminSessionToken(adminId: string): Promise<string> {
  const secret = getAdminSecret()
  if (!secret) {
    throw new Error('ADMIN_PASSWORD is not configured')
  }
  const issuedAt = Date.now().toString(36)
  const payload = `${adminId}.${issuedAt}`
  const sig = await signPayload(payload, secret)
  return `${payload}.${sig}`
}

export async function verifyAdminSessionToken(token: string | undefined | null): Promise<boolean> {
  if (!token) return false
  const secret = getAdminSecret()
  if (!secret) return false

  // Support signed token format: adminId.issuedAt.signature
  const parts = token.split('.')
  if (parts.length !== 3) return false
  const [adminId, issuedAt, providedSig] = parts
  if (!adminId || !issuedAt || !providedSig) return false

  const expectedSig = await signPayload(`${adminId}.${issuedAt}`, secret)
  return timingSafeEqualStr(providedSig, expectedSig)
}
