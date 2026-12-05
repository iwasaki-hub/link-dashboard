import type { DashboardData } from '../storage/dashboardStorage'
import type { DashboardLink, ViewMode } from '../types/link'

export function recordAccess(data: DashboardData, id: string, now = new Date().toISOString()): DashboardData {
  if (!data.categories.some(category => category.links.some(link => link.id === id))) return data
  return { ...data, categories: data.categories.map(category => ({ ...category, links: category.links.map(link => link.id === id ? { ...link, clickCount: Math.min(Number.MAX_SAFE_INTEGER, link.clickCount + 1), lastAccessedAt: now } : link) })) }
}

export function sortLinks(links: DashboardLink[], mode: ViewMode): DashboardLink[] {
  if (mode === 'manual') return links
  // Stable sort preserves manual order when values tie. Never mutate stored arrays.
  return [...links].sort((a, b) => {
    if (mode === 'popular') return b.clickCount - a.clickCount
    if (mode === 'created') return Date.parse(b.createdAt) - Date.parse(a.createdAt)
    if (a.lastAccessedAt === null) return b.lastAccessedAt === null ? 0 : 1
    if (b.lastAccessedAt === null) return -1
    return Date.parse(b.lastAccessedAt) - Date.parse(a.lastAccessedAt)
  })
}

export function getFrequentLinks(data: DashboardData): DashboardLink[] {
  return sortLinks(data.categories.flatMap(category => category.links).filter(link => link.clickCount > 0), 'popular').slice(0, 6)
}

export function shouldRecordActivation(event: { type: string; button: number; detail: number; defaultPrevented: boolean }): boolean {
  if (event.defaultPrevented) return false
  return (event.type === 'click' && event.button === 0) || (event.type === 'auxclick' && event.button === 1)
}

export function claimAccessEvent(events: WeakSet<Event>, event: Event): boolean {
  if (events.has(event)) return false
  events.add(event)
  return true
}
