const approvals = new Map<string, { until: number; promise: Promise<boolean> }>()
export function approveLogoDomain(domain: string): Promise<boolean> {
  const cached = approvals.get(domain)
  if (cached && cached.until > Date.now()) return cached.promise
  if (approvals.size >= 512) approvals.delete(approvals.keys().next().value!)
  const entry = { until: Date.now() + 30000, promise: Promise.resolve(false) }
  entry.promise = fetch(`/api/logo-domain?${new URLSearchParams({ domain })}`, { credentials: 'same-origin', redirect: 'error' })
    .then(async response => response.ok && (await response.json()).allowed === true)
    .then(allowed => { entry.until = Date.now() + (allowed ? 300000 : 30000); return allowed })
    .catch(() => false)
  approvals.set(domain,entry)
  return entry.promise
}
