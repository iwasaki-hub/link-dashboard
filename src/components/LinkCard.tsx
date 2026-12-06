import type { DashboardLink } from '../types/link'
import { getSafeExternalUrl } from '../utils/safeUrl'
import { Icon } from './Icon'
import type { MouseEvent } from 'react'
import { shouldRecordActivation } from '../utils/linkUsage'

const covers: Record<string, string> = {
  notion: 'bg-cover-neutral text-cover-neutral-ink',
  gmail: 'bg-cover-rose text-cover-rose-ink',
  calendar: 'bg-cover-blue text-cover-blue-ink',
  github: 'bg-cover-violet text-cover-violet-ink',
  mdn: 'bg-cover-green text-cover-green-ink',
  tailwind: 'bg-cover-cyan text-cover-cyan-ink',
  figma: 'bg-cover-rose text-cover-rose-ink',
  zenn: 'bg-cover-blue text-cover-blue-ink',
  wikipedia: 'bg-cover-neutral text-cover-neutral-ink',
}

export function LinkCard({ link, onAccess }: { link: DashboardLink; onAccess?: (id: string, event: Event) => void }) {
  function activate(event: MouseEvent<HTMLAnchorElement>) {
    if (shouldRecordActivation(event)) onAccess?.(link.id, event.nativeEvent)
  }
  const href = getSafeExternalUrl(link.url)
  const content = <>
    <div aria-hidden="true" className={`relative flex aspect-[16/10] items-center justify-center overflow-hidden rounded-t-card ${Object.hasOwn(covers, link.id) ? covers[link.id] : 'bg-surface text-muted'}`}>
      <div className="absolute -top-8 -right-5 size-40 rounded-full border border-current opacity-[0.08]" />
      <div className="absolute -bottom-16 -left-5 size-52 rounded-full border-[24px] border-current opacity-[0.05]" />
      <span className="absolute top-4 left-4 rounded-full bg-canvas/90 px-3 py-1 text-xs font-semibold">いつものリンク</span>
      <div className="flex size-20 items-center justify-center rounded-card border border-white/80 bg-canvas/80 shadow-soft sm:size-24"><Icon name={link.id} className="size-10 sm:size-12" /></div>
      {href && <span className="absolute right-4 bottom-4 flex size-8 items-center justify-center rounded-full bg-canvas/90"><Icon name="external" className="size-4" /></span>}
    </div>
    <div className="card-body">
      <span className="block text-base font-semibold text-ink [overflow-wrap:anywhere] group-hover:underline group-hover:underline-offset-4">{link.name}</span>
      <p className="mt-1 text-sm leading-6 text-muted [overflow-wrap:anywhere]">{link.description}</p>
      <p className="mt-2 text-xs leading-5 text-muted [overflow-wrap:anywhere]">{link.url}</p>
      <p className="mt-2 text-xs leading-5 text-muted">利用回数：{link.clickCount ?? 0}回</p>
    </div>
  </>
  const className = 'group block h-full min-w-0 rounded-card border border-line bg-canvas text-left hover:border-line hover:shadow-soft'
  return href ? (
    <a href={href} draggable={false} target="_blank" rel="noopener noreferrer" onClick={activate} onAuxClick={activate} className={`${className} focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus`}>
      {content}<span className="sr-only">（新しいタブで開きます）</span>
    </a>
  ) : <div className={className}>{content}<p className="mt-2 text-xs text-muted">このURLは開けません。</p></div>
}
