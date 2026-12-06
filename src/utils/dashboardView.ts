import type { DashboardData } from '../storage/dashboardStorage'
import { getFrequentLinks, sortLinks } from './linkUsage'

export type NavigationView = { kind: 'all' | 'frequent' | 'recent' } | { kind: 'category'; id: string }
export function resolveView(data: DashboardData, view: NavigationView): NavigationView {
  return view.kind === 'category' && !data.categories.some(category => category.id === view.id) ? { kind: 'all' } : view
}
export function matchesQuery(link: { name: string; url: string; description: string }, query: string): boolean {
  const term = query.trim().normalize('NFKC').toLocaleLowerCase()
  return !term || [link.name, link.url, link.description].some(text => text.normalize('NFKC').toLocaleLowerCase().includes(term))
}
export function visibleCategories(data: DashboardData, view: NavigationView, query: string) {
  return data.categories.filter(category => view.kind !== 'category' || category.id === view.id).map(category => ({ ...category, links: sortLinks(category.links.filter(link => matchesQuery(link, query)), data.viewMode) })).filter(category => !query.trim() || category.links.length > 0)
}
export function viewLinks(data: DashboardData, kind: 'frequent' | 'recent', query: string) {
  const links = kind === 'frequent' ? getFrequentLinks(data) : sortLinks(data.categories.flatMap(category => category.links).filter(link => link.lastAccessedAt !== null), 'recent')
  return links.filter(link => matchesQuery(link, query))
}
