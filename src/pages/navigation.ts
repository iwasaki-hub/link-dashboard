export type Page = '/' | '/login' | '/dashboard' | '/404'
export function resolvePage(path: string): Page {
  const normalized = path.replace(/\/+$/, '') || '/'
  return normalized === '/' || normalized === '/login' || normalized === '/dashboard' ? normalized : '/404'
}
export function navigate(path: '/' | '/login' | '/dashboard', replace = false) {
  window.history[replace ? 'replaceState' : 'pushState'](null, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
}
export function subscribeLocation(callback: () => void) {
  window.addEventListener('popstate', callback)
  return () => window.removeEventListener('popstate', callback)
}
export const currentPath = () => window.location.pathname
export function pageAfterAuth(page: Page, loading: boolean, signedIn: boolean, wasSignedIn: boolean): '/' | '/dashboard' | null {
  if (loading) return null
  if (wasSignedIn && !signedIn) return '/'
  if (page === '/login' && signedIn) return '/dashboard'
  return null
}
