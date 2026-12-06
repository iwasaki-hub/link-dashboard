import type { DashboardLink } from '../types/link'
import { LinkCard } from './LinkCard'
import { LinkGrid } from './LinkGrid'
import { EmptyState } from './EmptyState'

export function FrequentLinks({ links, onAccess }: { links: DashboardLink[]; onAccess: (id: string, event: Event) => void }) {
  return <section aria-labelledby="frequent-heading" className="mb-12">
    <h2 id="frequent-heading" className="text-xl font-semibold tracking-tight text-ink">よく使うサイト</h2>
    <p className="mt-1.5 mb-5 text-sm text-muted">利用回数が多いサイトを最大6件表示します。カードの移動は下のカテゴリー一覧で行えます。</p>
    {links.length ? <LinkGrid>{links.map(link => <li key={link.id} className="min-w-0"><LinkCard link={link} onAccess={onAccess} /></li>)}</LinkGrid> : <EmptyState title="まだ利用履歴がありません" description="サイトを開くと、ここに表示されます。" />}
  </section>
}
