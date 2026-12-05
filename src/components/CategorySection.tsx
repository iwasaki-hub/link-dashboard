import type { LinkCategory } from '../types/link'
import { LinkCard } from './LinkCard'
import { Icon } from './Icon'

export function CategorySection({ category }: { category: LinkCategory }) {
  const headingId = `category-${category.id}`
  return (
    <section aria-labelledby={headingId}>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-2">
        <div><h2 id={headingId} className="flex scroll-mt-6 items-center gap-2 text-xl font-semibold tracking-tight text-stone-900"><Icon name={category.id} />{category.name}</h2><p className="mt-1.5 text-sm text-stone-600">{category.description}</p></div>
        <span className="rounded-full border border-stone-200 px-3 py-1 text-xs leading-5 text-stone-600">{category.links.length} リンク</span>
      </div>
      <ul className="grid min-w-0 grid-cols-1 gap-x-5 gap-y-7 sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-6">
        {category.links.map(link => <li key={link.id} className="min-w-0"><LinkCard link={link} /></li>)}
      </ul>
    </section>
  )
}
