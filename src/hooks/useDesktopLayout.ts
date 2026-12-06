import { useSyncExternalStore } from 'react'

// Read the same breakpoint token Tailwind uses; the fallback is for stylesheet loading.
function desktopQuery() {
  const width = getComputedStyle(document.documentElement).getPropertyValue('--breakpoint-lg').trim() || '64rem'
  return window.matchMedia(`(min-width: ${width})`)
}
export function subscribeLayoutChange(callback: () => void) {
  const media = desktopQuery()
  media.addEventListener('change', callback)
  return () => media.removeEventListener('change', callback)
}
export function useDesktopLayout() {
  return useSyncExternalStore(subscribeLayoutChange, () => desktopQuery().matches, () => false)
}
