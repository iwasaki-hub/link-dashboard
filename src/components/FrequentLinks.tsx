import type { DashboardLink } from '../types/link'
import { LinkCard } from './LinkCard'

export function FrequentLinks({ links, onAccess }: { links: DashboardLink[]; onAccess: (id: string, event: Event) => void }) {
  return <section aria-labelledby="frequent-heading" className="mb-12">
    <h2 id="frequent-heading" className="text-xl font-semibold tracking-tight text-stone-900">よく使うサイト</h2>
    <p className="mt-1.5 mb-5 text-sm text-stone-600">利用回数が多いサイトを最大6件表示します。カードの移動は下のカテゴリー一覧で行えます。</p>
    {links.length ? <ul className="grid min-w-0 grid-cols-1 gap-x-5 gap-y-7 sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-6">{links.map(link => <li key={link.id} className="min-w-0"><LinkCard link={link} onAccess={onAccess} /></li>)}</ul> : <p className="rounded-2xl border border-dashed border-stone-300 bg-stone-50 p-6 text-sm text-stone-600">サイトを開くと、ここに表示されます。</p>}
  </section>
}
