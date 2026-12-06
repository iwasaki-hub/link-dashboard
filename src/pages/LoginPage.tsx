import type { useAuth } from '../auth/useAuth'
import { PasswordLoginForm } from '../components/PasswordLoginForm'
import { SiteBrand } from './SiteBrand'
import { SiteLink } from './SiteLink'
import { navigate } from './navigation'

export default function LoginPage({ auth }: { auth: ReturnType<typeof useAuth> }) {
  return <div className="flex min-h-dvh flex-col bg-sidebar">
    <header className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-5 sm:px-8"><SiteBrand /><SiteLink href="/" className="action-button">ホームへ戻る</SiteLink></header>
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 py-12">
      <p className="mb-3 text-xs font-semibold tracking-widest text-brand">YOUR PERSONAL SPACE</p>
      <h1 id="page-title" tabIndex={-1} className="text-3xl font-bold tracking-tight">おかえりなさい。</h1><p className="mt-3 text-sm leading-7 text-muted">いつものリンクへ、ここから。</p>
      <div className="mt-8 rounded-panel border border-line bg-canvas p-5 sm:p-7">
        {auth.error && <p role="alert" className="mb-5 text-sm leading-7 text-danger">{auth.error}</p>}
        {auth.configured ? <PasswordLoginForm auth={auth} onSuccess={() => navigate('/dashboard', true)} /> : <p className="text-sm leading-7 text-muted">この環境ではクラウド接続が設定されていません。端末内モードをご利用ください。</p>}
      </div>
      <p className="mt-6 text-sm leading-7 text-muted">アカウントの登録・パスワードの再設定は、管理者へお問い合わせください。</p>
      <SiteLink href="/dashboard" className="mt-5 inline-flex min-h-11 items-center text-sm font-medium text-brand underline underline-offset-4">ログインせず端末内モードを開く</SiteLink>
    </main>
    <footer className="px-5 py-6 text-center text-xs text-muted">Link Dashboard · 大切なリンクを、ひとつに。</footer>
  </div>
}
