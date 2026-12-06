import { useEffect, useMemo, useState } from 'react'
import { AppLayout } from './components/AppLayout'
import { Sidebar } from './components/Sidebar'
import { Header } from './components/Header'
import { CategorySection } from './components/CategorySection'
import { Dialog } from './components/Dialog'
import { LinkForm, CategoryForm } from './components/ManagementForms'
import { OrderingProvider } from './components/OrderingProvider'
import { MoveForm } from './components/MoveForm'
import type { MoveItem } from './components/MoveForm'
import { FrequentLinks } from './components/FrequentLinks'
import { LinkGrid } from './components/LinkGrid'
import { DraggableLink } from './components/DraggableLink'
import { EmptyState } from './components/EmptyState'
import { useWorkspace } from './hooks/useWorkspace'
import { AccountButton, AccountDialog } from './components/AccountPanel'
import { subscribeLayoutChange, useDesktopLayout } from './hooks/useDesktopLayout'
import type { DashboardLink, LinkCategory } from './types/link'
import { upsertLink, removeLink, upsertCategory, removeCategory } from './utils/dashboardActions'
import { getFrequentLinks } from './utils/linkUsage'
import { isViewMode } from './storage/dashboardStorage'
import { resolveView, visibleCategories, viewLinks } from './utils/dashboardView'
import type { NavigationView } from './utils/dashboardView'
import type { useAuth } from './auth/useAuth'
import { navigate } from './pages/navigation'
import { metadataFetcher } from './utils/urlMetadata'

type Editor = { type: 'link'; link?: DashboardLink; categoryId?: string } | { type: 'category'; category?: LinkCategory } | { type: 'delete-link'; link: DashboardLink } | { type: 'delete-category'; category: LinkCategory } | { type: 'move'; item: MoveItem }

function App({ auth }: { auth: ReturnType<typeof useAuth> }) {
  const workspace = useWorkspace(auth)
  const metadataUserId = auth.user?.id
  const fetchMetadata = useMemo(() => auth.client && metadataUserId ? metadataFetcher(auth.client, metadataUserId) : undefined, [auth.client, metadataUserId])
  const { data, commit, blocked, busy, error, notice, onAccess } = workspace
  const [accountOpen, setAccountOpen] = useState(false)
  const [dismissedMigrationFor, setDismissedMigrationFor] = useState('')
  const desktop = useDesktopLayout()
  const [collapsed, setCollapsed] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  useEffect(() => subscribeLayoutChange(() => setDrawerOpen(false)), [])
  const [selection, setSelection] = useState<NavigationView>({ kind: 'all' })
  const [query, setQuery] = useState('')
  const scope = `${workspace.auth.user?.id ?? 'local'}:${workspace.auth.scopeVersion}`
  const [editing, setEditing] = useState<{ scope: string; value: Editor } | null>(null)
  const editor = editing?.scope === scope ? editing.value : null
  const setEditor = (value: Editor | null) => setEditing(value ? { scope, value } : null)
  const close = () => setEditor(null)
  const active = resolveView(data, workspace.selectedView ?? selection)
  const category = active.kind === 'category' ? data.categories.find(item => item.id === active.id) : undefined
  const title = category?.name ?? (active.kind === 'frequent' ? 'よく使うサイト' : active.kind === 'recent' ? '最近利用したサイト' : 'すべてのリンク')
  const description = category?.description || (active.kind === 'frequent' ? 'いつものサイトへ、もっとスムーズに。' : active.kind === 'recent' ? '前回の続きは、ここから。' : 'よく使うサイトを、ひとつの場所に。')
  const displayed = visibleCategories(data, active, query)
  const frequent = getFrequentLinks(data)
  const recentCount = data.categories.flatMap(item => item.links).filter(link => link.lastAccessedAt !== null).length
  const special = active.kind === 'frequent' || active.kind === 'recent'
  const specialLinks = special ? viewLinks(data, active.kind as 'frequent' | 'recent', query) : []
  const resultCount = special ? specialLinks.length : displayed.reduce((sum, item) => sum + item.links.length, 0)
  const dragDisabled = blocked || data.viewMode !== 'manual' || Boolean(query.trim()) || special || editor !== null
  const openEditor = (value: Editor) => { setDrawerOpen(false); setEditor(value) }
  function selectView(view: NavigationView) {
    setSelection(view); void workspace.saveView(view)
    setQuery('')
    setDrawerOpen(false)
    if (!desktop) requestAnimationFrame(() => document.getElementById('main')?.focus())
  }
  const sidebar = (rail: boolean) => <Sidebar categories={data.categories} active={active} collapsed={rail} disabled={blocked || editor !== null} dragDisabled={dragDisabled} onSelect={selectView} onAddCategory={() => openEditor({ type: 'category' })} onEditCategory={category => openEditor({ type: 'category', category })} onDeleteCategory={category => openEditor({ type: 'delete-category', category })} onMoveCategory={category => openEditor({ type: 'move', item: { kind: 'category', id: category.id } })} frequentCount={frequent.length} recentCount={recentCount} account={<AccountButton workspace={workspace} collapsed={rail} onOpen={() => { setDrawerOpen(false); if (!workspace.signedIn) navigate('/login'); else setAccountOpen(true) }} />} />

  return <>
    <a href="#main" className="sr-only rounded-control bg-canvas p-4 focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50">メインコンテンツへ移動</a>
    <OrderingProvider data={data} disabled={dragDisabled} onSave={commit}>
      <AppLayout sidebar={desktop ? sidebar(collapsed) : null} collapsed={collapsed}>
        <Header title={title} desktop={desktop} collapsed={collapsed} drawerOpen={drawerOpen} onToggle={() => desktop ? setCollapsed(value => !value) : setDrawerOpen(true)} query={query} onQuery={setQuery} disabled={blocked} canAdd={data.categories.length > 0} onAdd={() => openEditor({ type: 'link', categoryId: category?.id })} />
        <main id="main" tabIndex={-1} className="mx-auto min-w-0 max-w-7xl px-5 py-8 outline-none sm:px-8 sm:py-10 xl:px-12">
          {error && <p role="alert" className="mb-6 rounded-card border border-danger-line bg-danger-soft p-4 text-sm leading-6 text-danger">{error}</p>}
          <p role="status" className="sr-only">{notice}</p>
          {workspace.signedIn && !workspace.cloud.state.snapshot?.initialized && <p className="mb-6 text-sm leading-7 text-muted">クラウドを確認しています。初回はアカウント欄から移行方法を選択してください。<button className="action-button ml-2" onClick={() => setAccountOpen(true)}>アカウントを開く</button></p>}
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4 sm:mb-10">
            <div className="min-w-0 [overflow-wrap:anywhere]"><p className="mb-2 text-xs font-semibold tracking-widest text-brand">YOUR PERSONAL SPACE</p><h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">{title}</h1><p className="mt-3 text-sm leading-7 text-muted">{description}</p></div>
            <span role="status" className="rounded-full bg-sidebar px-4 py-2 text-xs text-muted">{resultCount} リンク{query.trim() ? ' が一致' : ''}</span>
          </div>
          {active.kind === 'all' && !query.trim() && frequent.length > 0 && <FrequentLinks links={frequent} onAccess={onAccess} />}
          {!special && <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-5">
            <p className="text-xs leading-6 text-muted">{query.trim() ? '検索中は並び替えできません。' : data.viewMode === 'manual' ? '手動順 · ハンドルで並び替え' : '自動表示中 · 手動順は保持されています'}</p>
            <div className="flex flex-wrap items-center gap-2"><label htmlFor="view-mode" className="text-sm text-muted">表示順</label><select id="view-mode" disabled={blocked} value={data.viewMode} className="min-h-11 max-w-full rounded-full border border-line bg-canvas px-4 py-2 text-sm" onChange={event => { const viewMode = event.target.value; if (isViewMode(viewMode)) commit(current => ({ ...current, viewMode })) }}><option value="manual">手動順</option><option value="popular">利用回数順</option><option value="recent">最近利用した順</option><option value="created">登録日時順（新しい順）</option></select></div>
          </div>}
          {!special && data.viewMode !== 'manual' && !blocked && <button className="action-button mb-6" onClick={() => commit(current => ({ ...current, viewMode: 'manual' }))}>手動順に切り替えて移動する</button>}
          {!blocked && data.categories.length === 0 ? <EmptyState title="最初のカテゴリーを作りましょう" description="カテゴリーを追加すると、リンクを登録できます。"><button className="primary-button" onClick={() => openEditor({ type: 'category' })}>＋ カテゴリーを追加</button></EmptyState> : special ? specialLinks.length ? <LinkGrid>{specialLinks.map(link => <DraggableLink key={link.id} link={link} categoryId={data.categories.find(item => item.links.some(value => value.id === link.id))!.id} index={0} disabled={blocked || editor !== null} dragDisabled onAccess={onAccess} onEdit={() => openEditor({ type: 'link', link, categoryId: data.categories.find(item => item.links.some(value => value.id === link.id))!.id })} onDelete={() => openEditor({ type: 'delete-link', link })} onMove={() => {}} />)}</LinkGrid> : <EmptyState title={query.trim() ? '一致するリンクがありません' : 'まだ利用履歴がありません'} description={query.trim() ? '別のキーワードで検索してください。' : 'カテゴリー内のサイトを開くと、ここに表示されます。'} /> : displayed.length ? <div className="space-y-12">{displayed.map(item => <CategorySection key={item.id} category={item} index={data.categories.findIndex(value => value.id === item.id)} disabled={blocked || editor !== null} dragDisabled={dragDisabled} onAccess={onAccess} onMoveCategory={() => openEditor({ type: 'move', item: { kind: 'category', id: item.id } })} onMoveLink={link => openEditor({ type: 'move', item: { kind: 'link', id: link.id } })} onEditCategory={() => openEditor({ type: 'category', category: data.categories.find(value => value.id === item.id)! })} onDeleteCategory={() => openEditor({ type: 'delete-category', category: item })} onEditLink={link => openEditor({ type: 'link', link, categoryId: item.id })} onDeleteLink={link => openEditor({ type: 'delete-link', link })} />)}</div> : query.trim() && <EmptyState title="一致するリンクがありません" description="別のキーワードで検索してください。" />}
          <footer className="mt-12 border-t border-line pt-6 text-xs leading-6 text-muted">Link Dashboard <span aria-hidden="true">·</span> リンクは新しいタブで開きます。</footer>
        </main>
      </AppLayout>
      {!desktop && drawerOpen && <Dialog title="ワークスペース" variant="drawer" onClose={() => setDrawerOpen(false)}>{sidebar(false)}</Dialog>}
    </OrderingProvider>
    {(accountOpen || (workspace.signedIn && workspace.cloud.state.snapshot && !workspace.cloud.state.snapshot.initialized && dismissedMigrationFor !== workspace.auth.user?.id)) && <AccountDialog key={workspace.auth.user?.id ?? 'guest'} workspace={workspace} onClose={() => { setAccountOpen(false); setDismissedMigrationFor(workspace.auth.user?.id ?? '') }} />}
    {editor && <Dialog title={editor.type === 'move' ? '移動・並び替え' : editor.type === 'link' ? (editor.link ? 'リンクを編集' : 'リンクを追加') : editor.type === 'category' ? (editor.category ? 'カテゴリーを編集' : 'カテゴリーを追加') : '削除の確認'} onClose={close}>
      {error && <p role="alert" className="mb-4 text-sm leading-6 text-danger">{error}</p>}
      <fieldset disabled={busy} className="min-w-0">
      {editor.type === 'move' && <MoveForm item={editor.item} data={data} onCancel={close} onSave={async next => { if (next === data || await commit(next)) close() }} />}
      {editor.type === 'link' && <LinkForm fetchMetadata={fetchMetadata} categories={data.categories} link={editor.link} categoryId={editor.categoryId} onCancel={close} onSave={async (link, categoryId) => { const success = await commit(current => upsertLink(current, link, categoryId)); if (success) close(); return success }} />}
      {editor.type === 'category' && <CategoryForm category={editor.category} onCancel={close} onSave={async category => { if (await commit(current => upsertCategory(current, category))) close() }} />}
      {(editor.type === 'delete-link' || editor.type === 'delete-category') && <div><p className="mb-6 break-words leading-7">「{editor.type === 'delete-link' ? editor.link.name : editor.category.name}」を削除しますか？ この操作は元に戻せません。</p><div className="flex flex-wrap justify-end gap-2"><button autoFocus className="action-button" onClick={close}>キャンセル</button><button className="primary-button" onClick={async () => { const next = editor.type === 'delete-link' ? removeLink(data, editor.link.id) : removeCategory(data, editor.category.id); if (await commit(next)) close() }}>削除する</button></div></div>}
      </fieldset>
    </Dialog>}
  </>
}
export default App
