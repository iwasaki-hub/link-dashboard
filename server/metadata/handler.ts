import type { IncomingMessage, ServerResponse } from 'node:http'
import { createClient } from '@supabase/supabase-js'
import { publicUrl } from './safeFetch.ts'
import { collectMetadata } from './extract.ts'

interface Request extends IncomingMessage { body?: unknown }
interface Config { url: string; key: string }
interface Quota { allowed: boolean; retryAfter: number }
interface Dependencies {
  config?: Config
  authorize?: (token: string, signal: AbortSignal) => Promise<() => Promise<Quota>>
  collect?: typeof collectMetadata
}
class ApiError extends Error {
  status: number
  constructor(status: number) { super('Metadata request failed'); this.status = status }
}
async function bodyOf(request: Request, signal: AbortSignal): Promise<unknown> {
  if (request.body !== undefined) {
    const raw = typeof request.body === 'string' ? request.body : JSON.stringify(request.body)
    if (Buffer.byteLength(raw) > 4096) throw new ApiError(413)
    return JSON.parse(raw)
  }
  const chunks: Buffer[] = []; let bytes = 0
  const abort = () => request.destroy(new Error('Body timeout'))
  signal.addEventListener('abort', abort, { once: true })
  try {
    for await (const chunk of request) {
      bytes += Buffer.byteLength(chunk)
      if (bytes > 4096) throw new ApiError(413)
      chunks.push(Buffer.from(chunk))
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } finally { signal.removeEventListener('abort', abort) }
}
function defaultAuthorize(config: Config) {
  return async (token: string, signal: AbortSignal) => {
    const url = new URL(config.url)
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || !config.key.startsWith('sb_publishable_')) throw new ApiError(503)
    const client = createClient(url.href, config.key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { headers: { Authorization: `Bearer ${token}` }, fetch: (input, init) => fetch(input, { ...init, signal }) },
    })
    const { data, error } = await client.auth.getUser(token)
    if (error || !data.user || data.user.is_anonymous) throw new ApiError(401)
    return async (): Promise<Quota> => {
      const { data, error } = await client.rpc('consume_metadata_quota')
      if (error || !data || typeof data.allowed !== 'boolean' || !Number.isSafeInteger(data.retryAfter)) throw new ApiError(503)
      return data
    }
  }
}

export function createMetadataHandler(dependencies: Dependencies = {}) {
  let active = 0
  return async (request: Request, response: ServerResponse) => {
    response.setHeader('Cache-Control', 'private, no-store')
    response.setHeader('Content-Type', 'application/json; charset=utf-8')
    response.setHeader('X-Content-Type-Options', 'nosniff')
    const send = (status: number, body: unknown) => { response.statusCode = status; response.end(JSON.stringify(body)) }
    if (request.method !== 'POST') { response.setHeader('Allow', 'POST'); send(405, { error: 'method' }); return }
    if (!/^application\/json(?:;|$)/i.test(request.headers['content-type'] ?? '')) { send(415, { error: 'content-type' }); return }
    const token = /^Bearer ([A-Za-z0-9_.-]{20,8192})$/.exec(request.headers.authorization ?? '')?.[1]
    if (!token) { send(401, { error: 'auth' }); return }
    if (active >= 4) { response.setHeader('Retry-After', '5'); send(429, { error: 'busy' }); return }
    active++
    const signal = AbortSignal.timeout(10000)
    try {
      const body = await bodyOf(request, signal)
      if (!body || typeof body !== 'object' || !('url' in body) || typeof body.url !== 'string') throw new ApiError(400)
      let url: URL
      try { url = publicUrl(body.url) } catch { throw new ApiError(400) }
      const config = dependencies.config ?? { url: process.env.VITE_SUPABASE_URL ?? '', key: process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '' }
      if (!dependencies.authorize && (!config.url || !config.key)) throw new ApiError(503)
      const quota = await (dependencies.authorize ?? defaultAuthorize(config))(token, signal)
      const allowance = await quota()
      if (!allowance.allowed) { response.setHeader('Retry-After', String(Math.max(1, allowance.retryAfter))); send(429, { error: 'rate-limit' }); return }
      try {
        send(200, await (dependencies.collect ?? collectMetadata)(url.href, signal))
      } catch { send(200, { name: url.hostname.slice(0,100), description: '', fallback: true }) }
    } catch (cause) {
      const status = cause instanceof ApiError ? cause.status : signal.aborted ? 504 : cause instanceof SyntaxError ? 400 : 503
      send(status, { error: status === 503 ? 'setup-or-upstream' : 'request' })
    } finally { active-- }
  }
}
