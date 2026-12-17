import crypto from 'node:crypto'

/**
 * =========================================================================
 * ROTTA TECNOLOGIA — NÚCLEO CRIPTOGRÁFICO DE SERVIDOR (OWASP / NODE CRYPTO)
 * =========================================================================
 * - Hashing lento de senhas com scrypt (N=16384, r=8, p=1) + salt 16 bytes
 * - Comparação em tempo constante (crypto.timingSafeEqual) contra timing attacks
 * - JWT HS256 (HMAC-SHA256) assinado exclusivamente com AUTH_JWT_SECRET
 * - Rate-limit anti-brute-force no servidor
 * =========================================================================
 */

const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1 }

export function hashSecretScrypt(plain) {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(String(plain), salt, 64, SCRYPT_PARAMS).toString('hex')
  return `scrypt$${salt}$${derived}`
}

export function verifySecretScrypt(plain, stored) {
  if (!plain || !stored || typeof stored !== 'string') return false
  const parts = stored.split('$')
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false
  const [, salt, hexHash] = parts
  try {
    const expected = Buffer.from(hexHash, 'hex')
    const actual = crypto.scryptSync(String(plain), salt, expected.length, SCRYPT_PARAMS)
    if (actual.length !== expected.length) return false
    return crypto.timingSafeEqual(actual, expected)
  } catch {
    return false
  }
}

// Compatibilidade com contas de clientes criadas antes da migração para scrypt (serão atualizadas automaticamente no login)
export function verifyLegacySaltedSha256(plain, salt, storedHex) {
  if (!plain || !salt || !storedHex) return false
  try {
    const actual = crypto.createHash('sha256').update(`${salt}:${plain}:${salt}`).digest('hex')
    const aBuf = Buffer.from(actual, 'hex')
    const bBuf = Buffer.from(storedHex, 'hex')
    if (aBuf.length !== bBuf.length) return false
    return crypto.timingSafeEqual(aBuf, bBuf)
  } catch {
    return false
  }
}

function base64UrlEncode(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input), 'utf8')
  return buf.toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_')
}

function base64UrlDecode(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (str.length % 4)) % 4)
  return Buffer.from(padded, 'base64').toString('utf8')
}

export function signJwt(payload, secret, expiresInSeconds = 24 * 3600) {
  if (!secret || secret.length < 16) {
    throw new Error('AUTH_JWT_SECRET não configurado no servidor.')
  }
  const now = Math.floor(Date.now() / 1000)
  const header = { alg: 'HS256', typ: 'JWT' }
  const fullPayload = {
    ...payload,
    iat: now,
    exp: now + expiresInSeconds,
    iss: 'rotta-tecnologia-server',
  }
  const encodedHeader = base64UrlEncode(JSON.stringify(header))
  const encodedPayload = base64UrlEncode(JSON.stringify(fullPayload))
  const signingInput = `${encodedHeader}.${encodedPayload}`
  const sig = crypto.createHmac('sha256', secret).update(signingInput).digest()
  return `${signingInput}.${base64UrlEncode(sig)}`
}

export function verifyJwt(token, secret) {
  if (!token || !secret || typeof token !== 'string') {
    return { valid: false, reason: 'missing' }
  }
  const parts = token.split('.')
  if (parts.length !== 3) {
    return { valid: false, reason: 'malformed' }
  }
  try {
    const [encodedHeader, encodedPayload, encodedSig] = parts
    const signingInput = `${encodedHeader}.${encodedPayload}`
    const expectedSig = base64UrlEncode(
      crypto.createHmac('sha256', secret).update(signingInput).digest()
    )
    const a = Buffer.from(encodedSig, 'utf8')
    const b = Buffer.from(expectedSig, 'utf8')
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return { valid: false, reason: 'invalid_signature' }
    }
    const payload = JSON.parse(base64UrlDecode(encodedPayload))
    const now = Math.floor(Date.now() / 1000)
    if (payload.exp && payload.exp < now) {
      return { valid: false, reason: 'expired', payload }
    }
    return { valid: true, payload }
  } catch {
    return { valid: false, reason: 'decode_error' }
  }
}

export function extractBearerToken(req) {
  const authHeader = req?.headers?.authorization || req?.headers?.Authorization || ''
  if (typeof authHeader !== 'string') return null
  const match = authHeader.match(/^Bearer\s+(.+)$/i)
  return match ? match[1].trim() : null
}

// ── Rate-limiter em memória no servidor (bloqueia força bruta mesmo fora do navegador) ──
const loginFailures = new Map()
const MAX_FAILURES = 5
const LOCKOUT_MS = 120_000

export function checkServerRateLimit(key) {
  const rec = loginFailures.get(key)
  if (!rec) return { locked: false, remainingSeconds: 0 }
  if (rec.lockedUntil && Date.now() < rec.lockedUntil) {
    return {
      locked: true,
      remainingSeconds: Math.ceil((rec.lockedUntil - Date.now()) / 1000),
    }
  }
  if (rec.lockedUntil && Date.now() >= rec.lockedUntil) {
    loginFailures.delete(key)
  }
  return { locked: false, remainingSeconds: 0 }
}

export function recordServerLoginFailure(key) {
  const cur = loginFailures.get(key) || { attempts: 0, lockedUntil: null }
  cur.attempts += 1
  if (cur.attempts >= MAX_FAILURES) {
    cur.lockedUntil = Date.now() + LOCKOUT_MS
  }
  loginFailures.set(key, cur)
  return {
    attempts: cur.attempts,
    remainingAttempts: Math.max(0, MAX_FAILURES - cur.attempts),
    locked: Boolean(cur.lockedUntil),
  }
}

export function clearServerLoginFailures(key) {
  loginFailures.delete(key)
}
