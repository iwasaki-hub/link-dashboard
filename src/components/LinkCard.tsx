import { useState } from 'react'
import type { MouseEvent, ReactNode } from 'react'
import type { DashboardLink } from '../types/link'
import { getSafeExternalUrl } from '../utils/safeUrl'
import { Icon } from './Icon'
import { Favicon } from './Favicon'
import { Dialog } from './Dialog'
import { shouldRecordActivation } from '../utils/linkUsage'

const tones: Record<string, string> = {
  notion: 'cover-neutral', gmail: 'cover-rose', calendar: 'cover-blue', github: 'cover-violet',
  mdn: 'cover-green', tailwind: 'cover-cyan', figma: 'cover-rose', zenn: 'cover-blue', wikipedia: 'cover-neutral',
}

function LinkCover({ link, expanded = false }: { link: DashboardLink; expanded?: boolean }) {
  return <div aria-hidden="true" className={`link-cover ${expanded ? 'detail-cover' : 'tile-cover'} ${Object.hasOwn(tones, link.id) ? tones[link.id] : 'bg-surface text-muted'}`}>
    <span className="absolute -top-8 -right-5 size-40 rounded-full border border-current opacity-[0.08]" />
    <span className="absolute -bottom-16 -left-5 size-52 rounded-full border-[24px] border-current opacity-[0.05]" />
    <span className="relative flex size-12 items-center justify-center rounded-control bg-canvas/90 shadow-soft"><Favicon name={link.id} dataUrl={link.faviconDataUrl} /></span>
  </div>
}

function displayDate(value: string | null | undefined): string {
  return value && Number.isFinite(Date.parse(value)) ? new Intl.DateTimeFormat('ja-JP', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '未利用'
}

export function LinkCard({ link, onAccess, controls }: { link: DashboardLink; onAccess?: (id: string, event: Event) => void; controls?: ReactNode }) {
  const [detailsOpen, setDetailsOpen] = useState(false)
  const href = getSafeExternalUrl(link.url)
  function activate(event: MouseEvent<HTMLAnchorElement>) {
    if (shouldRecordActivation(event)) onAccess?.(link.id, event.nativeEvent)
  }
  const content = <><LinkCover link={link} /><span className="tile-name" title={link.name}>{link.name}</span></>
  return <>
    <div className="card-shell">
      {href ? <a href={href} draggable={false} target="_blank" rel="noopener noreferrer" onClick={activate} onAuxClick={activate} className="tile-link">{content}<span className="sr-only">（新しいタブで開きます）</span></a> : <div className="tile-link">{content}<span className="sr-only">このURLは開けません。</span></div>}
      <div className="tile-toolbar">
        {!controls && <span className="mr-auto min-w-0 truncate text-xs tabular-nums text-muted" title={`${link.clickCount ?? 0}回利用`}>{link.clickCount ?? 0}回利用</span>}
        <button type="button" className="icon-button h-8 w-8" aria-label={`${link.name}の詳細を表示`} title="詳細を表示" onClick={() => setDetailsOpen(true)}><Icon name="info" className="size-4" /></button>
        {controls}
      </div>
    </div>
    {detailsOpen && <Dialog title={link.name} onClose={() => setDetailsOpen(false)}>
      <LinkCover link={link} expanded />
      {link.description && <p className="mt-5 text-sm leading-7 text-muted [overflow-wrap:anywhere]">{link.description}</p>}
      <p className="mt-4 text-sm [overflow-wrap:anywhere]">{href ? <a href={href} target="_blank" rel="noopener noreferrer" onClick={activate} onAuxClick={activate} className="text-brand underline underline-offset-4">{link.url}<span className="sr-only">（新しいタブで開きます）</span></a> : link.url}</p>
      <dl className="mt-5 space-y-2 border-t border-line pt-4 text-sm"><div className="flex flex-wrap justify-between gap-2"><dt className="text-muted">利用回数</dt><dd>{link.clickCount ?? 0}回</dd></div><div className="flex flex-wrap justify-between gap-2"><dt className="text-muted">最終利用</dt><dd>{displayDate(link.lastAccessedAt)}</dd></div><div className="flex flex-wrap justify-between gap-2"><dt className="text-muted">登録日時</dt><dd>{displayDate(link.createdAt)}</dd></div></dl>
      {href && <a href={href} target="_blank" rel="noopener noreferrer" onClick={activate} onAuxClick={activate} className="primary-button mt-6 w-full"><Icon name="external" />サイトを開く<span className="sr-only">（新しいタブで開きます）</span></a>}
    </Dialog>}
  </>
}
