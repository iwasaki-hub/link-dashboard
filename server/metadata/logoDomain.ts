import type { IncomingMessage, ServerResponse } from 'node:http'
import { logoDomain } from '../../src/utils/logoDomain.ts'
import { resolvePublic } from './safeFetch.ts'

/** Privacy gate only: DNS lookup, no HTML/image fetch, credentials or database access. */
export function createLogoDomainHandler(verify = (domain: string) => resolvePublic(new URL(`https://${domain}/`), AbortSignal.timeout(2500))) {
  let windowStart = 0; let requests = 0; let active = 0
  const cache = new Map<string, { allowed: boolean; until: number }>()
  return async (request: IncomingMessage, response: ServerResponse) => {
    response.setHeader('Cache-Control', 'private, no-store')
    response.setHeader('Content-Type', 'application/json; charset=utf-8')
    response.setHeader('X-Content-Type-Options', 'nosniff')
    const send = (status: number, allowed = false) => { response.statusCode = status; response.end(JSON.stringify({ allowed })) }
    if (request.method !== 'GET') { response.setHeader('Allow','GET'); send(405); return }
    const input = new URL(request.url ?? '/', 'http://localhost').searchParams.get('domain') ?? ''
    if (input.length > 253 || logoDomain(`https://${input}/`) !== input) { send(400); return }
    const now = Date.now()
    const cached = cache.get(input)
    if (cached && cached.until > now) { send(200,cached.allowed); return }
    if (now - windowStart >= 60000) { windowStart = now; requests = 0 }
    if (++requests > 120 || active >= 32) { response.setHeader('Retry-After','60'); send(429); return }
    active++
    try {
      let allowed = false
      try { await verify(input); allowed = true } catch { /* Private/unresolved/timeout: never send to Logo.dev. */ }
      if (cache.size >= 512) cache.delete(cache.keys().next().value!)
      cache.set(input, { allowed, until: now + (allowed ? 300000 : 30000) })
      send(200,allowed)
    } finally { active-- }
  }
}
