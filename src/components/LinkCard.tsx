import type { DashboardLink } from '../types/link'
import { getSafeExternalUrl } from '../utils/safeUrl'
import { Icon } from './Icon'

const covers: Record<string, string> = {
  notion: 'bg-[#f1eee8] text-[#524b40]',
  gmail: 'bg-[#fce9e4] text-[#a53f35]',
  calendar: 'bg-[#e6edf8] text-[#365f94]',
  github: 'bg-[#eae8f0] text-[#51456e]',
  mdn: 'bg-[#e4efeb] text-[#346653]',
  tailwind: 'bg-[#e1f0f4] text-[#276a7b]',
  figma: 'bg-[#f7e8e2] text-[#99503e]',
  zenn: 'bg-[#e4edf9] text-[#3a6395]',
  wikipedia: 'bg-[#eeede9] text-[#56554f]',
}

export function LinkCard({ link }: { link: DashboardLink }) {
  const href = getSafeExternalUrl(link.url)
  const content = <>
    <div aria-hidden="true" className={`relative flex aspect-[16/10] items-center justify-center overflow-hidden rounded-2xl ${covers[link.id] ?? 'bg-stone-100 text-stone-700'} group-hover:shadow-sm`}>
      <div className="absolute -top-8 -right-5 size-40 rounded-full border border-current opacity-[0.08]" />
      <div className="absolute -bottom-16 -left-5 size-52 rounded-full border-[24px] border-current opacity-[0.05]" />
      <span className="absolute top-4 left-4 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold">いつものリンク</span>
      <div className="flex size-20 -rotate-6 items-center justify-center rounded-2xl border border-white/80 bg-white/80 shadow-[0_8px_24px_-12px_rgba(0,0,0,0.25)] sm:size-24"><Icon name={link.id} className="size-10 sm:size-12" /></div>
      {href && <span className="absolute right-4 bottom-4 flex size-8 items-center justify-center rounded-full bg-white/90"><Icon name="external" className="size-4" /></span>}
    </div>
    <div className="px-1 pt-4">
      <span className="block text-base font-semibold text-stone-900 [overflow-wrap:anywhere] group-hover:underline group-hover:underline-offset-4">{link.name}</span>
      <p className="mt-1 text-sm leading-6 text-stone-600">{link.description}</p>
      <p className="mt-2 text-xs leading-5 text-stone-600 [overflow-wrap:anywhere]">{link.url}</p>
    </div>
  </>
  const className = 'group block h-full min-w-0 rounded-2xl text-left'
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={`${className} focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-stone-800`}>
      {content}<span className="sr-only">（新しいタブで開きます）</span>
    </a>
  ) : <div className={className}>{content}<p className="mt-2 text-xs text-stone-600">このURLは開けません。</p></div>
}
