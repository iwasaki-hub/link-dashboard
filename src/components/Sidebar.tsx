import type { ReactNode } from 'react'
import type { LinkCategory } from '../types/link'
import type { NavigationView } from '../utils/dashboardView'
import { SidebarNavigation } from './SidebarNavigation'
import { CategoryNavigation } from './CategoryNavigation'
import { Icon } from './Icon'
import { SiteLink } from '../pages/SiteLink'
import { LogoAttribution } from './LogoAttribution'

export function Sidebar({ categories, active, collapsed, disabled, dragDisabled, onSelect, onAddCategory, onEditCategory, onDeleteCategory, onMoveCategory, frequentCount, recentCount, account }: { categories: LinkCategory[]; active: NavigationView; collapsed: boolean; disabled: boolean; dragDisabled: boolean; onSelect: (view: NavigationView) => void; onAddCategory: () => void; onEditCategory: (category: LinkCategory) => void; onDeleteCategory: (category: LinkCategory) => void; onMoveCategory: (category: LinkCategory) => void; frequentCount: number; recentCount: number; account?: ReactNode }) {
  const total = categories.reduce((sum, category) => sum + category.links.length, 0)
  return <div className="flex h-full min-h-0 flex-col">
    <SiteLink href="/" aria-label="Link Dashboard ホーム" className={`flex min-h-20 items-center gap-3 px-4 ${collapsed ? 'justify-center' : ''}`}><span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-control bg-brand-soft text-brand"><Icon name="dashboard" /></span>{!collapsed && <span><span className="block text-sm font-bold tracking-tight text-ink">Link Dashboard</span><span className="mt-0.5 block text-xs text-muted">Personal workspace</span></span>}</SiteLink>
    <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-6">
      <SidebarNavigation active={active} onSelect={onSelect} collapsed={collapsed} total={total} frequent={frequentCount} recent={recentCount} />
      <div className="mt-8 mb-2 flex min-h-8 items-center justify-between px-2"><h2 className={collapsed ? 'sr-only' : 'text-xs font-semibold tracking-wide text-muted'}>カテゴリー</h2>{!collapsed && <button id="add-category" className="icon-button h-8 w-8" disabled={disabled} aria-label="カテゴリーを追加" onClick={onAddCategory}><Icon name="plus" className="size-4" /></button>}</div>
      <nav aria-label="カテゴリー"><ul className="space-y-1">{categories.map((category, index) => <CategoryNavigation key={category.id} category={category} index={index} active={active.kind === 'category' && active.id === category.id} collapsed={collapsed} disabled={disabled} dragDisabled={dragDisabled} onSelect={() => onSelect({ kind: 'category', id: category.id })} onEdit={() => onEditCategory(category)} onDelete={() => onDeleteCategory(category)} onMove={() => onMoveCategory(category)} />)}</ul></nav>
      <button id={collapsed ? 'add-category' : undefined} className={`nav-button mt-2 ${collapsed ? 'justify-center px-0' : ''}`} disabled={disabled} onClick={onAddCategory} aria-label="カテゴリーを追加" title="カテゴリーを追加"><Icon name="plus" /><span className={collapsed ? 'sr-only' : ''}>カテゴリーを追加</span></button>
    </div>
    <div className="border-t border-line p-3">{account}<button className={`nav-button opacity-60 ${collapsed ? 'justify-center px-0' : ''}`} aria-disabled="true" aria-label="設定、未実装" title="設定は未実装です"><Icon name="settings" /><span className={collapsed ? 'sr-only' : 'flex-1'}>設定</span>{!collapsed && <span className="text-xs">準備中</span>}</button>{!collapsed && <p className="mt-3 px-3 text-xs leading-5 text-muted">保存先はアカウント欄で確認<br /><LogoAttribution /></p>}</div>
  </div>
}
