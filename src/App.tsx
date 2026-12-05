import { CategorySection } from './components/CategorySection'
import { Icon } from './components/Icon'
import { useState } from 'react'
import { useDashboard } from './hooks/useDashboard'
import { Dialog } from './components/Dialog'
import { LinkForm, CategoryForm } from './components/ManagementForms'
import type { DashboardLink, LinkCategory } from './types/link'
import { upsertLink, removeLink, upsertCategory, removeCategory } from './utils/dashboardActions'
import { OrderingProvider } from './components/OrderingProvider'
import { MoveForm } from './components/MoveForm'
import type { MoveItem } from './components/MoveForm'
import { FrequentLinks } from './components/FrequentLinks'
import { getFrequentLinks, sortLinks } from './utils/linkUsage'
import { isViewMode } from './storage/dashboardStorage'

type Editor = { type: 'link'; link?: DashboardLink; categoryId?: string } | { type: 'category'; category?: LinkCategory } | { type: 'delete-link'; link: DashboardLink } | { type: 'delete-category'; category: LinkCategory } | { type: 'move'; item: MoveItem }

function App() {
  const { data, commit, blocked, error, notice, onAccess } = useDashboard()
  const categories = data.categories
  const displayed = categories.map(category => ({ ...category, links: sortLinks(category.links, data.viewMode) }))
  const dragDisabled = blocked || data.viewMode !== 'manual'
  const [editor, setEditor] = useState<Editor | null>(null)
  const close = () => setEditor(null)
  const count = categories.reduce((sum, category) => sum + category.links.length, 0)
  return (
    <>
      <a href="#main" className="sr-only rounded-full bg-white p-4 focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-20 focus:outline-2 focus:outline-offset-4">メインコンテンツへ移動</a>
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-6 sm:px-8 lg:px-12">
          <a href="#main" className="flex min-h-11 items-center gap-2 rounded-lg text-xl font-bold tracking-tight text-[#c52b4b] focus-visible:outline-2 focus-visible:outline-offset-4">
            <span aria-hidden="true" className="flex size-10 items-center justify-center rounded-xl bg-[#fff0f3]"><Icon name="dashboard" className="size-6" /></span>link dashboard
          </a>
          <div className="flex flex-wrap gap-2"><button id="add-category" disabled={blocked} className="action-button" onClick={() => setEditor({ type: 'category' })}>＋ カテゴリーを追加</button><button id="add-link" disabled={blocked || categories.length === 0} className="primary-button" onClick={() => setEditor({ type: 'link' })}>＋ リンクを追加</button></div>
        </div>
        <nav aria-label="カテゴリーへ移動" className="mx-auto flex max-w-7xl flex-wrap justify-center gap-2 px-5 pb-6 sm:gap-3">
          {categories.map(category => <a key={category.id} href={`#category-${category.id}`} className="flex min-h-12 min-w-0 items-center gap-2 [overflow-wrap:anywhere] rounded-full border border-stone-200 bg-white px-4 py-3 text-sm font-medium text-stone-700 shadow-sm hover:border-stone-400 hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-stone-800 sm:px-6"><Icon name={category.id} />{category.name}</a>)}
        </nav>
      </header>
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-12">
        <main id="main" tabIndex={-1} className="py-10 outline-none sm:py-12">
          {error && <p role="alert" className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-900">{error}</p>}
          <p role="status" className="sr-only">{notice}</p>
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4 sm:mb-12">
            <div><p className="mb-2 text-xs font-semibold tracking-[0.16em] text-[#b72544]">YOUR EVERYDAY, CONNECTED</p><h1 className="text-3xl font-bold tracking-tight text-stone-900 sm:text-4xl">Link Dashboard</h1><p className="mt-3 text-sm leading-7 text-stone-600 sm:text-base">いつものサイトから、新しいアイデアへ。</p></div>
            <p className="rounded-full bg-stone-100 px-4 py-2 text-xs text-stone-600">{categories.length} カテゴリー・{count} リンク</p>
          </div>
          {!blocked && categories.length === 0 && <div className="rounded-2xl border border-dashed border-stone-300 bg-stone-50 p-8 text-center"><h2 className="font-semibold">最初のカテゴリーを作りましょう</h2><p className="mt-2 text-sm text-stone-600">カテゴリーを追加すると、リンクを登録できます。</p><button className="action-button mt-4" onClick={() => setEditor({ type: 'category' })}>＋ カテゴリーを追加</button></div>}
          {!blocked && <FrequentLinks links={getFrequentLinks(data)} onAccess={onAccess} />}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4"><p className="text-xs leading-6 text-stone-600">{data.viewMode === 'manual' ? 'ハンドルでドラッグして並び替え。「移動・並び替え」からも位置を指定できます。' : 'カテゴリー内を自動表示中です。並び替えるには手動順に切り替えてください。'}</p><div><label htmlFor="view-mode" className="mr-3 text-sm font-medium">表示順</label><select id="view-mode" disabled={blocked} value={data.viewMode} className="min-h-11 rounded-full border border-stone-300 bg-white px-4 py-2 text-sm" onChange={event => { const viewMode = event.target.value; if (isViewMode(viewMode)) commit(current => ({ ...current, viewMode })) }}><option value="manual">手動順</option><option value="popular">利用回数順</option><option value="recent">最近利用した順</option><option value="created">登録日時順（新しい順）</option></select></div></div>
          {data.viewMode !== 'manual' && !blocked && <button className="action-button mb-6" onClick={() => commit(current => ({ ...current, viewMode: 'manual' }))}>手動順に切り替えて移動する</button>}
          <OrderingProvider data={data} disabled={dragDisabled || editor !== null} onSave={commit}>
          <div className="space-y-12 sm:space-y-14">{displayed.map((category, index) => <CategorySection key={category.id} category={category} index={index} disabled={blocked || editor !== null} dragDisabled={dragDisabled || editor !== null} onAccess={onAccess} onMoveCategory={() => setEditor({ type: 'move', item: { kind: 'category', id: category.id } })} onMoveLink={link => setEditor({ type: 'move', item: { kind: 'link', id: link.id } })} onEditCategory={() => setEditor({ type: 'category', category })} onDeleteCategory={() => setEditor({ type: 'delete-category', category })} onEditLink={link => setEditor({ type: 'link', link, categoryId: category.id })} onDeleteLink={link => setEditor({ type: 'delete-link', link })} />)}</div>
          </OrderingProvider>
        </main>
      </div>
      <footer className="mt-4 border-t border-stone-200 bg-stone-50"><div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-3 px-5 py-7 text-xs leading-5 text-stone-600 sm:px-8 lg:px-12"><span className="font-medium">Link Dashboard · あなたの毎日の入口</span><p>リンクはすべて新しいタブで開きます。</p></div></footer>
      {editor && <Dialog title={editor.type === 'move' ? '移動・並び替え' : editor.type === 'link' ? (editor.link ? 'リンクを編集' : 'リンクを追加') : editor.type === 'category' ? (editor.category ? 'カテゴリーを編集' : 'カテゴリーを追加') : '削除の確認'} onClose={close}>
        {error && <p role="alert" className="mb-4 text-sm leading-6 text-red-800">{error}</p>}
        {editor.type === 'move' && <MoveForm item={editor.item} data={data} onCancel={close} onSave={next => { if (next === data || commit(next)) close() }} />}
        {editor.type === 'link' && <LinkForm categories={categories} link={editor.link} categoryId={editor.categoryId} onCancel={close} onSave={(link, categoryId) => { const success = commit(upsertLink(data, link, categoryId)); if (success) close(); return success }} />}
        {editor.type === 'category' && <CategoryForm category={editor.category} onCancel={close} onSave={category => { if (commit(upsertCategory(data, category))) close() }} />}
        {(editor.type === 'delete-link' || editor.type === 'delete-category') && <div><p className="mb-6 break-words leading-7">「{editor.type === 'delete-link' ? editor.link.name : editor.category.name}」を削除しますか？ この操作は元に戻せません。</p><div className="flex flex-wrap justify-end gap-2"><button autoFocus className="action-button" onClick={close}>キャンセル</button><button className="primary-button" onClick={() => { const next = editor.type === 'delete-link' ? removeLink(data, editor.link.id) : removeCategory(data, editor.category.id); if (commit(next)) close() }}>削除する</button></div></div>}
      </Dialog>}
    </>
  )
}
export default App
