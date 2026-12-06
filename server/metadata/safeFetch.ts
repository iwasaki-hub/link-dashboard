import { lookup as dnsLookup } from 'node:dns/promises'
import http from 'node:http'
import https from 'node:https'
import { isIP } from 'node:net'
import ipaddr from 'ipaddr.js'

const blocked4 = ['0.0.0.0/8','10.0.0.0/8','100.64.0.0/10','127.0.0.0/8','169.254.0.0/16','172.16.0.0/12','192.0.0.0/24','192.0.2.0/24','192.88.99.0/24','192.168.0.0/16','198.18.0.0/15','198.51.100.0/24','203.0.113.0/24','224.0.0.0/4','240.0.0.0/4'].map(cidr => ipaddr.parseCIDR(cidr))
const blocked6 = ['2001::/23','2001:db8::/32','2002::/16','3fff::/20'].map(cidr => ipaddr.parseCIDR(cidr))
export function publicIp(address: string): boolean {
  if (!ipaddr.isValid(address) || address.includes('%')) return false
  const parsed = ipaddr.parse(address)
  if (parsed.kind() === 'ipv4') return !blocked4.some(cidr => parsed.match(cidr))
  return parsed.match(ipaddr.parseCIDR('2000::/3')) && !blocked6.some(cidr => parsed.match(cidr))
}
export function publicUrl(input: string): URL {
  if (input.length > 2048 || Array.from(input).some(char => char.charCodeAt(0) <= 32 || char.charCodeAt(0) === 127)) throw new Error('Invalid URL')
  const url = new URL(input)
  if (url.href.length > 2048) throw new Error('URL too long')
  const host = url.hostname.replace(/^\[|\]$/g, '').toLowerCase().replace(/\.$/, '')
  if (!['http:','https:'].includes(url.protocol) || url.username || url.password || url.port || !host || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || !host.includes('.') && !isIP(host)) throw new Error('URL denied')
  if (isIP(host) && !publicIp(host)) throw new Error('IP denied')
  url.hash = ''
  return url
}
type Address = { address: string; family: number }
type Resolver = (host: string) => Promise<Address[]>
const resolveDns: Resolver = host => dnsLookup(host, { all: true, verbatim: true })
async function abortable<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  signal.throwIfAborted()
  let abort: () => void = () => {}
  const canceled = new Promise<never>((_resolve, reject) => { abort = () => reject(new Error('Timeout')); signal.addEventListener('abort', abort, { once: true }) })
  try { return await Promise.race([promise, canceled]) } finally { signal.removeEventListener('abort', abort) }
}
export async function resolvePublic(url: URL, signal: AbortSignal, resolver: Resolver = resolveDns): Promise<Address> {
  const host = url.hostname.replace(/^\[|\]$/g, '')
  const addresses = isIP(host) ? [{ address: host, family: isIP(host) }] : await abortable(resolver(host), signal)
  if (!addresses.length || addresses.length > 32 || addresses.some(item => !publicIp(item.address) || item.family !== isIP(item.address))) throw new Error('DNS denied')
  return addresses[0]
}
export interface Resource { url: URL; body: Buffer; contentType: string }
export interface WireResponse { status: number; location?: string; body: Buffer; contentType: string }
export type Transport = (url: URL, address: Address, maxBytes: number, signal: AbortSignal) => Promise<WireResponse>

// No fetch/proxy/pooled agent: DNS is resolved once, then pinned in the socket lookup.
export const pinnedRequest: Transport = (url, address, maxBytes, signal) => new Promise((resolve, reject) => {
  const request = (url.protocol === 'https:' ? https : http).request(url, {
    method: 'GET', agent: false, family: address.family,
    lookup: (_hostname, _options, callback) => callback(null, address.address, address.family),
    signal, maxHeaderSize: 16384,
    headers: { 'User-Agent': 'LinkDashboard-Metadata/1.0', Accept: 'text/html,image/png,image/x-icon,image/vnd.microsoft.icon', 'Accept-Encoding': 'identity' },
  }, response => {
    const status = response.statusCode ?? 0
    if ([301,302,303,307,308].includes(status)) {
      const location = response.headers.location; response.destroy()
      resolve({ status, location, body: Buffer.alloc(0), contentType: '' }); return
    }
    if (status !== 200 || response.headers['content-encoding'] && response.headers['content-encoding'] !== 'identity' || Number(response.headers['content-length'] ?? 0) > maxBytes) { response.destroy(); reject(new Error('Response denied')); return }
    let length = 0
    const chunks: Buffer[] = []
    response.on('data', (chunk: Buffer) => { length += chunk.length; if (length > maxBytes) { response.destroy(new Error('Response too large')); return }; chunks.push(chunk) })
    response.on('error', reject)
    response.on('aborted', () => reject(new Error('Response aborted')))
    response.on('end', () => resolve({ status, body: Buffer.concat(chunks), contentType: response.headers['content-type'] ?? '' }))
  })
  request.on('socket', socket => {
    socket.once('connect', () => {
      if (!socket.remoteAddress || ipaddr.process(socket.remoteAddress).toString() !== ipaddr.process(address.address).toString()) request.destroy(new Error('Peer mismatch'))
    })
  })
  request.on('upgrade', (_response, socket) => { socket.destroy(); reject(new Error('Upgrade denied')) })
  request.on('error', reject)
  request.end()
})

export async function fetchPublic(input: string, maxBytes: number, signal: AbortSignal, transport: Transport = pinnedRequest, resolver: Resolver = resolveDns): Promise<Resource> {
  let url = publicUrl(input)
  for (let hop = 0; hop <= 3; hop++) {
    signal.throwIfAborted()
    const address = await resolvePublic(url, signal, resolver)
    const response = await transport(url, address, maxBytes, signal)
    if ([301,302,303,307,308].includes(response.status)) {
      if (!response.location || hop === 3) throw new Error('Redirect limit')
      url = publicUrl(new URL(response.location, url).href); continue
    }
    if (response.status !== 200 || response.body.length > maxBytes) throw new Error('Response denied')
    return { url, body: response.body, contentType: response.contentType }
  }
  throw new Error('Redirect limit')
}
