import type { ReactNode } from 'react'

export function AppLayout({ sidebar, collapsed, children }: { sidebar: ReactNode; collapsed: boolean; children: ReactNode }) {
  return <div className="min-h-dvh bg-canvas">
    {sidebar && <aside id="workspace-navigation" aria-label="ワークスペース" className={`fixed inset-y-0 left-0 z-20 flex flex-col border-r border-line bg-sidebar ${collapsed ? 'w-sidebar-rail' : 'w-sidebar'}`}>{sidebar}</aside>}
    <div className={`min-w-0 ${sidebar ? collapsed ? 'lg:pl-sidebar-rail' : 'lg:pl-sidebar' : ''}`}>{children}</div>
  </div>
}
