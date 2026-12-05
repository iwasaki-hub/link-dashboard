import { CategorySection } from './components/CategorySection'
import { categories } from './data/links'
import { Icon } from './components/Icon'

function App() {
  const count = categories.reduce((sum, category) => sum + category.links.length, 0)
  return (
    <>
      <a href="#main" className="sr-only rounded-full bg-white p-4 focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-20 focus:outline-2 focus:outline-offset-4">メインコンテンツへ移動</a>
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-6 sm:px-8 lg:px-12">
          <a href="#main" className="flex min-h-11 items-center gap-2 rounded-lg text-xl font-bold tracking-tight text-[#c52b4b] focus-visible:outline-2 focus-visible:outline-offset-4">
            <span aria-hidden="true" className="flex size-10 items-center justify-center rounded-xl bg-[#fff0f3]"><Icon name="dashboard" className="size-6" /></span>link dashboard
          </a>
          <span className="rounded-full border border-stone-200 px-4 py-3 text-xs font-medium text-stone-600">自分だけのワークスペース</span>
        </div>
        <nav aria-label="カテゴリーへ移動" className="mx-auto flex max-w-7xl flex-wrap justify-center gap-2 px-5 pb-6 sm:gap-3">
          {categories.map(category => <a key={category.id} href={`#category-${category.id}`} className="flex min-h-12 items-center gap-2 rounded-full border border-stone-200 bg-white px-4 py-3 text-sm font-medium text-stone-700 shadow-sm hover:border-stone-400 hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-stone-800 sm:px-6"><Icon name={category.id} />{category.name}</a>)}
        </nav>
      </header>
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-12">
        <main id="main" tabIndex={-1} className="py-10 outline-none sm:py-12">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4 sm:mb-12">
            <div><p className="mb-2 text-xs font-semibold tracking-[0.16em] text-[#b72544]">YOUR EVERYDAY, CONNECTED</p><h1 className="text-3xl font-bold tracking-tight text-stone-900 sm:text-4xl">Link Dashboard</h1><p className="mt-3 text-sm leading-7 text-stone-600 sm:text-base">いつものサイトから、新しいアイデアへ。</p></div>
            <p className="rounded-full bg-stone-100 px-4 py-2 text-xs text-stone-600">{categories.length} カテゴリー・{count} リンク</p>
          </div>
          <div className="space-y-12 sm:space-y-14">{categories.map(category => <CategorySection key={category.id} category={category} />)}</div>
        </main>
      </div>
      <footer className="mt-4 border-t border-stone-200 bg-stone-50"><div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-3 px-5 py-7 text-xs leading-5 text-stone-600 sm:px-8 lg:px-12"><span className="font-medium">Link Dashboard · あなたの毎日の入口</span><p>リンクはすべて新しいタブで開きます。</p></div></footer>
    </>
  )
}
export default App
