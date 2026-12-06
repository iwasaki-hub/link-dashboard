import { Icon } from './Icon'
import type { NavigationView } from '../utils/dashboardView'

export function SidebarNavigation({ active, onSelect, collapsed, total, frequent, recent }: { active: NavigationView; onSelect: (view: NavigationView) => void; collapsed: boolean; total: number; frequent: number; recent: number }) {
  const items = [{ kind: 'all', label: 'すべてのリンク', icon: 'dashboard', count: total }, { kind: 'frequent', label: 'よく使うサイト', icon: 'star', count: frequent }, { kind: 'recent', label: '最近利用したサイト', icon: 'clock', count: recent }] as const
  return <nav aria-label="リンクの表示切り替え" className="space-y-1">
    {items.map(item => <button key={item.kind} className={`nav-button ${collapsed ? 'justify-center px-0' : ''}`} aria-current={active.kind === item.kind ? 'page' : undefined} aria-label={`${item.label}、${item.count}件`} title={item.label} onClick={() => onSelect({ kind: item.kind })}><Icon name={item.icon} /><span className={collapsed ? 'sr-only' : 'min-w-0 flex-1'}>{item.label}</span>{!collapsed && <span className="text-xs tabular-nums">{item.count}</span>}</button>)}
    <button className={`nav-button opacity-60 ${collapsed ? 'justify-center px-0' : ''}`} aria-disabled="true" aria-label="お気に入り、未実装" title="お気に入りは未実装です"><Icon name="heart" /><span className={collapsed ? 'sr-only' : 'flex-1'}>お気に入り</span>{!collapsed && <span className="text-xs">準備中</span>}</button>
  </nav>
}
