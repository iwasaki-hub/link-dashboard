import type { DashboardData } from '../storage/dashboardStorage'

export function moveCategory(data: DashboardData, id: string, index: number): DashboardData {
  const from = data.categories.findIndex(category => category.id === id)
  if (from < 0 || !Number.isInteger(index)) return data
  const to = Math.max(0, Math.min(index, data.categories.length - 1))
  if (from === to) return data
  const categories = [...data.categories]
  const [item] = categories.splice(from, 1)
  categories.splice(to, 0, item)
  return { ...data, categories }
}

/** index is the final zero-based index, after removing the source item. */
export function moveLink(data: DashboardData, id: string, categoryId: string, index: number): DashboardData {
  const source = data.categories.find(category => category.links.some(link => link.id === id))
  const target = data.categories.find(category => category.id === categoryId)
  if (!source || !target || !Number.isInteger(index)) return data
  const from = source.links.findIndex(link => link.id === id)
  const to = Math.max(0, Math.min(index, target.links.length - (source === target ? 1 : 0)))
  if (source === target && from === to) return data
  const item = source.links[from]
  return { ...data, categories: data.categories.map(category => {
    if (category !== source && category !== target) return category
    const links = category.links.filter(link => link.id !== id)
    if (category === target) links.splice(to, 0, item)
    return { ...category, links }
  }) }
}

export type DragSource = { kind: 'link' | 'category'; entityId: string; label: string }
export type DropTarget = { kind: 'link' | 'category' | 'zone'; entityId: string; categoryId: string; index: number; label: string }

/** The dragged element must not compete with real destinations, even by overlap. */
export function acceptsMoveTarget(source: { id: string | number; type: unknown }, targetId: string, kind: 'link' | 'category'): boolean {
  return source.type === kind && source.id !== targetId
}

export function applyDrop(data: DashboardData, source: DragSource, target: DropTarget): DashboardData {
  if (data.viewMode !== 'manual') return data
  if (source.kind === 'category') return target.kind === 'category' ? moveCategory(data, source.entityId, target.index) : data
  if (target.kind === 'category') return data
  if (target.kind === 'link' && source.entityId === target.entityId) return data
  return moveLink(data, source.entityId, target.categoryId, target.index)
}
