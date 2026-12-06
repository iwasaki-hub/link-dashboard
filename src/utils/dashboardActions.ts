import type { DashboardLink, LinkCategory, LinkDraft } from '../types/link'
import type { DashboardData } from '../storage/dashboardStorage'

export function upsertLink(data: DashboardData, draft: LinkDraft, categoryId: string): DashboardData {
  if (!data.categories.some(category => category.id === categoryId)) throw new Error('カテゴリーが存在しません。')
  const previous = data.categories.flatMap(category => category.links).find(link => link.id === draft.id)
  const link: DashboardLink = { ...previous, id: draft.id, name: draft.name, url: draft.url, description: draft.description, clickCount: previous?.clickCount ?? 0, lastAccessedAt: previous?.lastAccessedAt ?? null, createdAt: previous?.createdAt ?? new Date().toISOString() }
  if ('faviconDataUrl' in draft) link.faviconDataUrl = draft.faviconDataUrl
  else if (previous?.url !== draft.url) delete link.faviconDataUrl
  return { ...data, categories: data.categories.map(category => ({
    ...category,
    links: category.id === categoryId
      ? category.links.some(item => item.id === link.id) ? category.links.map(item => item.id === link.id ? link : item) : [...category.links, link]
      : category.links.filter(item => item.id !== link.id),
  })) }
}
export function removeLink(data: DashboardData, id: string): DashboardData {
  return { ...data, categories: data.categories.map(category => ({ ...category, links: category.links.filter(link => link.id !== id) })) }
}
export function upsertCategory(data: DashboardData, category: LinkCategory): DashboardData {
  const exists = data.categories.some(item => item.id === category.id)
  return { ...data, categories: exists ? data.categories.map(item => item.id === category.id ? { ...category, links: item.links } : item) : [...data.categories, { ...category, links: [] }] }
}
export function removeCategory(data: DashboardData, id: string): DashboardData {
  if (data.categories.find(category => category.id === id)?.links.length) throw new Error('リンクがあるカテゴリーは削除できません。')
  return { ...data, categories: data.categories.filter(category => category.id !== id) }
}
