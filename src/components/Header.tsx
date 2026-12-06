import { Icon } from './Icon'
import { SearchBar } from './SearchBar'

export function Header({ title, desktop, collapsed, drawerOpen, onToggle, query, onQuery, disabled, canAdd, onAdd }: { title: string; desktop: boolean; collapsed: boolean; drawerOpen: boolean; onToggle: () => void; query: string; onQuery: (query: string) => void; disabled: boolean; canAdd: boolean; onAdd: () => void }) {
  return <header className="border-b border-line bg-canvas px-4 py-4 sm:px-8">
    <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3">
      <button id="sidebar-toggle" className="icon-button" onClick={onToggle} aria-label={desktop ? collapsed ? 'サイドバーを展開' : 'サイドバーを折りたたむ' : 'ナビゲーションを開く'} aria-controls="workspace-navigation" aria-expanded={desktop ? !collapsed : drawerOpen}><Icon name="sidebar" /></button>
      <div className="min-w-0 flex-1 text-sm text-muted"><span className="hidden sm:inline">ワークスペース <span aria-hidden="true" className="mx-2">/</span></span><span className="font-medium text-ink">{title}</span></div>
      <div className="order-last w-full lg:order-none lg:w-auto lg:flex-1 lg:max-w-md"><SearchBar query={query} onChange={onQuery} /></div>
      <button id="add-link" className="primary-button" disabled={disabled || !canAdd} onClick={onAdd}><Icon name="plus" /><span>リンクを追加</span></button>
    </div>
  </header>
}
