import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import { useAuth } from '../auth/useAuth'
import { LandingPage } from './LandingPage'
import { currentPath, navigate, pageAfterAuth, resolvePage, subscribeLocation } from './navigation'
import { updateMetadata } from './metadata'
import { SiteLink } from './SiteLink'

const Dashboard = lazy(() => import('../App'))
const LoginPage = lazy(() => import('./LoginPage'))
function LoadingPage() {
  return <main className="flex min-h-dvh items-center justify-center px-5"><p role="status" className="text-sm text-muted">ワークスペースを準備しています…</p></main>
}
export function SiteRouter() {
  const path = useSyncExternalStore(subscribeLocation, currentPath, () => '/')
  const page = resolvePage(path)
  const auth = useAuth()
  const previousUser = useRef(false)
  const previousPage = useRef(page)
  useLayoutEffect(() => {
    if (auth.loading) return
    const redirect = pageAfterAuth(page, false, Boolean(auth.user), previousUser.current)
    previousUser.current = Boolean(auth.user)
    if (redirect) navigate(redirect, true)
  }, [auth.loading, auth.user, page])
  useEffect(() => {
    updateMetadata(page)
    window.scrollTo(0, 0)
    // Keep initial page load from stealing focus; move it only after navigation.
    if (previousPage.current !== page && page !== '/dashboard') {
      document.getElementById(page === '/' ? 'main' : 'page-title')?.focus()
    }
    previousPage.current = page
  }, [page])
  if ((page === '/login' && auth.user) || (page !== '/' && auth.loading)) return <LoadingPage />
  if (page === '/') return <LandingPage signedIn={Boolean(auth.user)} loading={auth.loading} />
  return <Suspense fallback={<LoadingPage />}>
    {page === '/login' ? <LoginPage auth={auth} /> : page === '/dashboard' ? <Dashboard auth={auth} /> : <main className="mx-auto max-w-xl px-5 py-24"><h1 id="page-title" tabIndex={-1} className="text-3xl font-bold">ページが見つかりません</h1><SiteLink href="/" className="primary-button mt-8">ホームへ戻る</SiteLink></main>}
  </Suspense>
}
