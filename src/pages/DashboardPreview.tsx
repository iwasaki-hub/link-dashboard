import { Icon } from '../components/Icon'

const samples = [
  { name: 'アイデアノート', icon: 'everyday', tone: 'cover-neutral' },
  { name: 'デザインの参考', icon: 'inspiration', tone: 'cover-rose' },
  { name: '開発ドキュメント', icon: 'development', tone: 'cover-blue' },
  { name: 'プロジェクト', icon: 'folder', tone: 'cover-violet' },
  { name: '今日の予定', icon: 'calendar', tone: 'cover-green' },
  { name: '読みたい記事', icon: 'link', tone: 'cover-cyan' },
]
export function DashboardPreview() {
  return <figure className="min-w-0">
    <div className="overflow-hidden rounded-panel border border-line bg-canvas shadow-soft">
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 text-xs text-muted sm:px-6"><span className="flex items-center gap-2"><Icon name="dashboard" className="size-4" />あなたのワークスペース</span><span className="rounded-full bg-sidebar px-3 py-1">プレビュー</span></div>
      <div className="flex min-w-0">
        <div aria-hidden="true" className="hidden w-44 shrink-0 border-r border-line bg-sidebar p-4 text-xs text-muted md:block"><p className="mb-5 font-semibold text-ink">マイリンク</p>{['すべてのリンク','よく使うサイト','最近利用したサイト'].map((text, index) => <div key={text} className={`mb-1 flex items-center gap-2 rounded-control px-2 py-3 ${index === 0 ? 'bg-selected font-semibold text-ink' : ''}`}><Icon name={index === 0 ? 'dashboard' : index === 1 ? 'star' : 'clock'} className="size-4" />{text}</div>)}<p className="mt-7 px-2 text-xs">カテゴリー</p><p className="mt-4 flex items-center gap-2 px-2"><Icon name="folder" className="size-4" />日々のこと</p><p className="mt-4 flex items-center gap-2 px-2"><Icon name="folder" className="size-4" />仕事とアイデア</p></div>
        <div className="min-w-0 flex-1 p-4 sm:p-7"><p className="text-xs font-semibold tracking-widest text-brand">YOUR PERSONAL SPACE</p><p className="mt-2 text-xl font-bold sm:text-3xl">すべてのリンク</p><p className="mt-2 text-xs leading-6 text-muted">よく使うサイトを、ひとつの場所に。</p><div className="mt-5 flex items-center gap-2 rounded-full border border-line px-4 py-2 text-xs text-muted"><Icon name="search" className="size-4" />サイト名やURLで検索</div><div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">{samples.map(sample => <div key={sample.name} className="card-shell p-2"><div className={`link-cover aspect-[4/3] ${sample.tone}`}><span aria-hidden="true" className="absolute -top-8 -right-5 size-32 rounded-full border border-current opacity-[0.08]" /><span className="relative flex size-10 items-center justify-center rounded-control bg-canvas/90"><Icon name={sample.icon} className="size-6" /></span></div><p className="truncate px-1 py-3 text-xs font-semibold sm:text-sm">{sample.name}</p></div>)}</div></div>
      </div>
    </div>
    <figcaption className="mt-4 text-center text-xs leading-6 text-muted">サンプルデータによる画面プレビュー。個人のリンク・利用履歴は表示していません。</figcaption>
  </figure>
}
