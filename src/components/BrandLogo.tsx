import { useEffect, useRef, useState } from 'react'
import { Icon } from './Icon'
import { approvedLogoUrl, logoDomain, logoImageUrl } from '../utils/logoDomain'
import { approveLogoDomain } from '../utils/logoApproval'

declare const __LOGO_DEV_PUBLISHABLE_KEY__: string
export function BrandLogo({ url, delay = 0, className = 'size-7' }: { url: string; delay?: number; className?: string }) {
  const domain = logoDomain(url)
  const candidate = logoImageUrl(domain, __LOGO_DEV_PUBLISHABLE_KEY__)
  const [approved, setApproved] = useState<string | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const element = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!domain || !candidate) return
    let active = true
    let timer: ReturnType<typeof setTimeout> | undefined
    const start = () => { timer = setTimeout(() => { void approveLogoDomain(domain).then(allowed => { if (active) setApproved(allowed ? domain : null) }) }, delay) }
    let observer: IntersectionObserver | undefined
    if (typeof IntersectionObserver === 'undefined') start()
    else if (element.current) {
      observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) { observer?.disconnect(); start() } }, { rootMargin: '100px' })
      observer.observe(element.current)
    }
    return () => { active = false; clearTimeout(timer); observer?.disconnect() }
  }, [url, domain, candidate, delay])
  const src = approvedLogoUrl(url,__LOGO_DEV_PUBLISHABLE_KEY__,approved,failed)
  return <span ref={element} className={`inline-flex shrink-0 items-center justify-center ${className}`}>
    {src ? <img src={src} width={128} height={128} alt="" className="size-full object-contain" loading="lazy" decoding="async" referrerPolicy="origin" onError={() => setFailed(src)} /> : <Icon name="link" className="size-full" />}
  </span>
}
