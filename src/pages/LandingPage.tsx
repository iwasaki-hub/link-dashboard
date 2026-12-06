import { Icon } from '../components/Icon'
import { DashboardPreview } from './DashboardPreview'
import { SiteBrand } from './SiteBrand'
import { SiteLink } from './SiteLink'
import { LogoAttribution } from '../components/LogoAttribution'

const features = [
  { number: '01', icon: 'folder', title: '自分らしく、整理する。', text: '仕事、学び、暮らし。カテゴリーを自由に作って、サイト名やURLからさっと検索。リンクの追加・編集もひとつの場所で。' },
  { number: '02', icon: 'dashboard', title: '心地よい順番に。', text: 'カードもカテゴリーも、ドラッグで並び替え。別のカテゴリーへの移動や、メニューからの順番指定にも対応しています。' },
  { number: '03', icon: 'clock', title: 'よく使うものを、近くに。', text: '利用回数と最後に開いた日時を記録。よく使うサイトや最近利用したサイトから、次の作業をスムーズに始められます。' },
  { number: '04', icon: 'link', title: 'いつもの場所を、持ち歩く。', text: 'ログインすると、リンクや並び順、利用履歴をクラウドで共有。別の端末でも同じアカウントで、自分のワークスペースへ。' },
]
export function LandingPage({ signedIn, loading }: { signedIn: boolean; loading: boolean }) {
  const destination = signedIn ? '/dashboard' : '/login'
  const label = signedIn ? 'ダッシュボードを開く' : 'ログインして使う'
  return <div className="bg-canvas">
    <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-control focus:bg-canvas focus:p-4">メインコンテンツへ移動</a>
    <header className="border-b border-line"><div className="marketing-container flex flex-wrap items-center justify-between gap-2 py-4"><SiteBrand /><nav aria-label="メインナビゲーション" className="flex flex-wrap items-center gap-2 sm:gap-7"><a href="#features" className="inline-flex min-h-11 items-center px-2 text-sm text-muted hover:text-ink">機能紹介</a>{loading ? <span role="status" className="px-3 text-xs text-muted">接続を確認中…</span> : <SiteLink href={destination} className="action-button">{signedIn ? 'ダッシュボード' : 'ログイン'}<span aria-hidden="true">↗</span></SiteLink>}</nav></div></header>
    <main id="main" tabIndex={-1}>
      <section className="marketing-container pt-16 pb-12 text-center sm:pt-24 sm:pb-16">
        <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-line bg-sidebar px-4 py-2 text-xs font-medium text-muted"><span className="size-1.5 rounded-full bg-brand" aria-hidden="true" />A little space for your internet.</p>
        <h1 id="page-title" className="hero-title text-display font-bold tracking-tight text-balance">大切なリンクを、<br className="sm:hidden" /><span className="text-brand">ひとつに。</span></h1>
        <p className="mx-auto mt-6 max-w-xl text-base leading-8 text-muted sm:text-lg">お気に入りのサイトを整理して、<br className="sm:hidden" />どの端末からでも、すぐにアクセス。</p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">{loading ? <span role="status" className="action-button">ログイン状態を確認中…</span> : <SiteLink href={destination} className="primary-button px-7 py-3">{label}<span aria-hidden="true">→</span></SiteLink>}<a href="#preview" className="action-button px-6 py-3">画面を見てみる<span aria-hidden="true">↓</span></a></div>
        <p className="mt-5 text-xs leading-6 text-muted">現在は管理者登録アカウント向けに提供しています。</p>
      </section>
      <section id="preview" aria-label="ダッシュボードのプレビュー" className="marketing-container scroll-mt-6 pb-16 sm:pb-24"><DashboardPreview /></section>
      <section id="features" className="border-y border-line bg-sidebar py-16 sm:py-24"><div className="marketing-container"><div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end"><div><p className="marketing-eyebrow">LESS SEARCHING, MORE DOING</p><h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">探す時間を、<br />使う時間へ。</h2></div><p className="max-w-sm text-sm leading-7 text-muted">増えていくブックマークに、少しの整頓を。<br />毎日使う機能を、シンプルにまとめました。</p></div><div className="mt-12 grid gap-x-12 gap-y-10 sm:grid-cols-2">{features.map(feature => <article key={feature.number} className="border-t border-line pt-6"><div className="flex items-center justify-between"><span className="flex size-11 items-center justify-center rounded-card bg-canvas text-brand"><Icon name={feature.icon} /></span><span className="text-xs tabular-nums text-muted">{feature.number}</span></div><h3 className="mt-5 text-xl font-semibold tracking-tight">{feature.title}</h3><p className="mt-3 max-w-md text-sm leading-7 text-muted">{feature.text}</p></article>)}</div><p className="mt-10 text-xs leading-6 text-muted">クラウド同期にはログインと通信環境が必要です。変更は保存後、別の端末で画面に戻るか再取得すると反映されます。</p></div></section>
      <section className="marketing-container grid items-center gap-12 py-16 sm:py-24 lg:grid-cols-2">
        <div><p className="marketing-eyebrow">AT YOUR DESK. ON THE GO.</p><h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">机の上でも、<br />外出先でも。</h2><p className="mt-5 max-w-md text-sm leading-8 text-muted">PCではサイドバーで素早く移動。スマートフォンでは、必要なときだけメニューを開く。画面の大きさに合わせて、リンクが見やすく並びます。</p><p className="mt-4 max-w-md text-sm leading-8 text-muted">ログインせず、この端末だけで使うこともできます。端末内データのクラウド移行は、バックアップと確認をしてから。</p><SiteLink href="/dashboard" className="mt-5 inline-flex min-h-11 items-center gap-3 text-sm font-semibold text-brand underline underline-offset-4">端末内モードを開く<span aria-hidden="true">→</span></SiteLink></div>
        <div className="rounded-panel bg-sidebar p-5 sm:p-10" role="img" aria-label="PCとスマートフォンの両方でリンクを一覧できるイメージ"><div className="mx-auto max-w-sm rounded-card border border-control-border bg-canvas p-4"><div className="mb-4 flex items-center gap-2 border-b border-line pb-3 text-xs font-semibold"><Icon name="dashboard" className="size-4 text-brand" />Link Dashboard</div><div className="flex gap-3"><div className="w-12 shrink-0 rounded-control bg-sidebar" /><div className="grid flex-1 grid-cols-3 gap-2">{['cover-rose','cover-blue','cover-green','cover-violet','cover-neutral','cover-cyan'].map(tone => <div key={tone} className={`flex aspect-square items-center justify-center rounded-control ${tone}`}><Icon name="link" className="size-4" /></div>)}</div></div></div><div className="relative mx-auto -mt-4 ml-auto w-28 rounded-panel border border-control-border bg-canvas p-3 sm:mr-2"><div className="mx-auto mb-3 h-1 w-8 rounded-full bg-line" /><div className="grid grid-cols-2 gap-2">{['cover-blue','cover-rose','cover-neutral','cover-green'].map(tone => <div key={tone} className={`aspect-square rounded-control ${tone}`} />)}</div><p className="mt-3 text-center text-xs text-muted">いつも、そばに。</p></div></div>
      </section>
      <section className="border-y border-line bg-brand-soft py-16 text-center sm:py-20"><div className="marketing-container"><p className="marketing-eyebrow">MAKE ROOM FOR WHAT MATTERS</p><h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">あなたの「いつもの」を、<br className="sm:hidden" />ここから。</h2><p className="mt-5 text-sm leading-7 text-muted">小さな整理で、毎日を少し心地よく。</p>{!loading && <SiteLink href={destination} className="primary-button mt-7 px-7 py-3">{label}<span aria-hidden="true">→</span></SiteLink>}</div></section>
    </main>
    <footer className="marketing-container flex flex-wrap items-center justify-between gap-5 py-8"><SiteBrand /><p className="text-xs leading-6 text-muted">大切なリンクを、ひとつに。<br className="sm:hidden" /> © {new Date().getFullYear()} Link Dashboard</p><LogoAttribution /><a href="#main" className="inline-flex min-h-11 items-center text-xs text-muted underline underline-offset-4">ページの先頭へ ↑</a></footer>
  </div>
}
