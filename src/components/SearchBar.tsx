import { Icon } from './Icon'

export function SearchBar({ query, onChange }: { query: string; onChange: (value: string) => void }) {
  return <div role="search" className="search-field flex w-full min-w-0 max-w-md items-center gap-3 rounded-full border border-line bg-canvas py-1 pr-2 pl-4 shadow-soft">
    <Icon name="search" className="size-5 shrink-0 text-muted" />
    <label htmlFor="link-search" className="sr-only">サイト名・URL・説明を検索</label>
    <input id="link-search" type="search" value={query} onChange={event => onChange(event.target.value)} placeholder="サイト名やURLで検索" className="min-h-11 w-full min-w-0 rounded-full bg-transparent pr-2 text-sm placeholder:text-muted" />
    {query && <button className="icon-button rounded-full" aria-label="検索をクリア" onClick={() => onChange('')}><Icon name="close" /></button>}
  </div>
}
