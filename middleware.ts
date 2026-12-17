/**
 * Vercel Routing Middleware: the secret door in front of the birthday site. It runs before every
 * request (and before Vercel's cache).
 *
 * Kept as ONE file on purpose: no local imports and no packages. On Vercel the middleware runs as
 * plain Node ES modules, and an import such as './server/gate' (no file extension) crashes it with
 * MIDDLEWARE_INVOCATION_FAILED. vite.config.ts imports the same functions for the local servers.
 *
 * The answer is never in the code: the server holds only
 *   GATE_SECRET      a long random key
 *   GATE_ANSWER_MAC  HMAC-SHA256(GATE_SECRET, "answer:" + DDMMYYYY), from scripts/gate-secret.mjs
 * A correct answer gets a signed, HttpOnly session cookie; every file except the door itself
 * (the page, /gate/* and /api/unlock) needs that cookie, so photos and the birthday app's code
 * can't be opened directly.
 */

export const COOKIE = 'harsu_gate'
/** How long one unlock lasts (reloads in that time don't ask again). */
export const SESSION_SECONDS = 6 * 60 * 60

export interface GateEnv {
  secret?: string
  answerMac?: string
}

// ---------- the answer ----------

/** "18/12/2024", "18-12-2024", "18.12.2024", "18122024" or "2024-12-18" → "18122024"; anything else → null. */
export function normalizeDate(raw: string): string | null {
  const s = raw.trim()
  let d: string, m: string, y: string
  let r: RegExpExecArray | null
  if ((r = /^(\d{1,2})\s*[/\-. ]\s*(\d{1,2})\s*[/\-. ]\s*(\d{4})$/.exec(s))) [, d, m, y] = r
  else if ((r = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s))) [, y, m, d] = r
  else if ((r = /^(\d{2})(\d{2})(\d{4})$/.exec(s))) [, d, m, y] = r
  else return null
  const day = +d, month = +m
  if (month < 1 || month > 12 || day < 1 || day > 31) return null
  return `${String(day).padStart(2, '0')}${String(month).padStart(2, '0')}${y}`
}

// ---------- crypto (Web Crypto: works in Node 18+ and on Vercel) ----------

const enc = new TextEncoder()
const keys = new Map<string, Promise<CryptoKey>>()
function hmacKey(secret: string) {
  let k = keys.get(secret)
  if (!k) {
    k = crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
    keys.set(secret, k)
  }
  return k
}
export async function hmacHex(secret: string, message: string) {
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(message))
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, '0')).join('')
}
/** Compare without leaking how many characters matched. */
function sameText(a: string, b: string) {
  let diff = a.length ^ b.length
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0)
  return diff === 0
}

export const answerMac = (secret: string, normalized: string) => hmacHex(secret, `answer:${normalized}`)

async function makeSession(secret: string, now: number) {
  const exp = Math.floor(now / 1000) + SESSION_SECONDS
  return `${exp}.${await hmacHex(secret, `session:${exp}`)}`
}

function readCookie(header: string | null, name: string) {
  if (!header) return null
  for (const part of header.split(';')) {
    const i = part.indexOf('=')
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim()
  }
  return null
}

export async function hasSession(request: Request, env: GateEnv, now = Date.now()) {
  if (!env.secret) return false
  const value = readCookie(request.headers.get('cookie'), COOKIE)
  const m = value && /^(\d{6,12})\.([0-9a-f]{64})$/.exec(value)
  if (!m || +m[1] * 1000 < now) return false
  return sameText(m[2], await hmacHex(env.secret, `session:${m[1]}`))
}

// ---------- rate limiting ----------
// Best effort: memory lives as long as the server instance does. On Vercel, also add the WAF
// rate-limit rule described in the README (it counts across instances).

const MAX_TRIES = 6
const WINDOW_MS = 10 * 60 * 1000
const tries = new Map<string, { n: number; reset: number }>()

function clientKey(request: Request) {
  const fwd = request.headers.get('x-forwarded-for')
  return (fwd ? fwd.split(',')[0] : request.headers.get('x-real-ip') ?? 'local').trim()
}
function limited(key: string, now: number) {
  const t = tries.get(key)
  if (!t || t.reset < now) return 0
  return t.n >= MAX_TRIES ? Math.ceil((t.reset - now) / 1000) : 0
}
function countFailure(key: string, now: number) {
  const t = tries.get(key)
  if (!t || t.reset < now) tries.set(key, { n: 1, reset: now + WINDOW_MS })
  else t.n++
  if (tries.size > 5000) for (const [k, v] of tries) if (v.reset < now) tries.delete(k)
}

// ---------- requests ----------

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } })

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** GET: is this browser already let in? POST {answer}: check the answer. */
export async function handleUnlock(request: Request, env: GateEnv, now = Date.now()): Promise<Response> {
  if (request.method === 'GET') return json({ ok: await hasSession(request, env, now) })
  if (request.method !== 'POST') return json({ ok: false }, 405, { allow: 'GET, POST' })
  if (!env.secret || !env.answerMac) return json({ ok: false, error: 'not-configured' }, 503)

  const key = clientKey(request)
  const wait = limited(key, now)
  if (wait) return json({ ok: false, error: 'too-many', retryAfter: wait }, 429, { 'retry-after': String(wait) })

  let answer = ''
  try {
    const text = await request.text()
    if (text.length > 200) throw new Error('too long')
    const body = JSON.parse(text) as { answer?: unknown }
    answer = typeof body.answer === 'string' ? body.answer : ''
  } catch {
    return json({ ok: false, error: 'bad-request' }, 400)
  }

  const normalized = normalizeDate(answer)
  const right = normalized !== null && sameText(await answerMac(env.secret, normalized), env.answerMac.toLowerCase())
  if (!right) {
    countFailure(key, now)
    await sleep(600) // slows guessing a little more
    // a normal response (not 401) so the browser console stays quiet; it says nothing about the answer
    return json({ ok: false, error: 'wrong' })
  }
  tries.delete(key)
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : ''
  const cookie = `${COOKIE}=${await makeSession(env.secret, now)}; Path=/; Max-Age=${SESSION_SECONDS}; HttpOnly; SameSite=Lax${secure}`
  return json({ ok: true }, 200, { 'set-cookie': cookie })
}

/** The door itself is the only thing anyone can load without the session cookie. */
export function isPublicPath(pathname: string) {
  return pathname === '/' || pathname === '/index.html' || pathname.startsWith('/gate/') || pathname === '/api/unlock'
}

/**
 * Decide one request. Returns a Response to send (the unlock API, or a refusal), or null to let
 * the request through to the site's files.
 */
export async function gate(request: Request, env: GateEnv): Promise<Response | null> {
  const url = new URL(request.url)
  if (url.pathname === '/api/unlock') return handleUnlock(request, env)
  if (isPublicPath(url.pathname)) return null
  if (await hasSession(request, env)) return null
  // a page visit goes to the door (the address is kept, so ?chapter= links still work after);
  // anything else (photos, scripts, fonts) is simply refused
  const wantsPage = request.method === 'GET' && (request.headers.get('accept') ?? '').includes('text/html')
  if (wantsPage) return new Response(null, { status: 302, headers: { location: `/${url.search}`, 'cache-control': 'no-store' } })
  return new Response('Locked', { status: 401, headers: { 'content-type': 'text/plain', 'cache-control': 'no-store' } })
}

/** Let the request continue to the site's files (what next() from @vercel/functions does). */
const passThrough = () => new Response(null, { headers: { 'x-middleware-next': '1' } })

export default async function middleware(request: Request) {
  const response = await gate(request, { secret: process.env.GATE_SECRET, answerMac: process.env.GATE_ANSWER_MAC })
  return response ?? passThrough()
}
