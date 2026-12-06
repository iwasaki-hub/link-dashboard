import { Icon } from '../components/Icon'
import { SiteLink } from './SiteLink'

export function SiteBrand() {
  return <SiteLink href="/" className="inline-flex min-h-11 min-w-0 items-center gap-2 text-sm font-bold tracking-tight sm:text-base" aria-label="Link Dashboard ホーム"><span className="flex size-8 shrink-0 items-center justify-center rounded-control bg-brand text-white"><Icon name="link" className="size-5" /></span><span>Link Dashboard</span></SiteLink>
}
