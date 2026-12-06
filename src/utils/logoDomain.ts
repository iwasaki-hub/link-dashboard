import { getSafeExternalUrl } from './safeUrl.ts'

const privateSuffixes = ['localhost','local','internal','intranet','lan','home','corp','test','example','invalid','onion','arpa','alt']
/** Logo lookup needs a DNS hostname, never credentials, IP literals or local names. */
export function logoDomain(input: string): string | null {
  const safe = getSafeExternalUrl(input.trim())
  if (!safe) return null
  const host = new URL(safe).hostname.toLowerCase().replace(/\.$/, '')
  if (host.length > 253 || !host.includes('.') || host.includes(':') || /^[\d.]+$/.test(host) || privateSuffixes.some(suffix => host === suffix || host.endsWith(`.${suffix}`))) return null
  const labels = host.split('.')
  if (!labels.every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)) || !/^(?:[a-z]{2,63}|xn--[a-z0-9-]+)$/.test(labels.at(-1)!)) return null
  return host
}
export function validLogoKey(value: unknown): value is string {
  return typeof value === 'string' && /^pk_[A-Za-z0-9_-]{8,200}$/.test(value) && !/REPLACE|PLACEHOLDER/i.test(value)
}
export function logoImageUrl(domain: string | null, key: string): string | null {
  if (!domain || logoDomain(`https://${domain}/`) !== domain || !validLogoKey(key)) return null
  const url = new URL(`https://img.logo.dev/${domain}`)
  url.search = new URLSearchParams({ token: key, size: '128', format: 'png', fallback: '404' }).toString()
  return url.href
}
export function approvedLogoUrl(input: string, key: string, approvedDomain: string | null, failedSrc: string | null): string | null {
  const domain = logoDomain(input)
  const candidate = logoImageUrl(domain,key)
  return domain === approvedDomain && candidate !== failedSrc ? candidate : null
}
