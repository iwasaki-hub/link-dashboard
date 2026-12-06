import type { DashboardData } from '../storage/dashboardStorage'
import { createId } from '../utils/createId'

/** One additive sample batch, explicitly requested for checking tile layouts. */
export function appendDummyLinks(data: DashboardData, now = new Date().toISOString()): DashboardData {
  if (data.dummyLinksBatch === 1) return data
  const ids = new Set(data.categories.flatMap(category => [category.id, ...category.links.map(link => link.id)]))
  return {
    ...data,
    dummyLinksBatch: 1,
    categories: data.categories.map(category => ({
      ...category,
      links: [...category.links, ...Array.from({ length: 3 }, (_, index) => {
        let id = createId()
        while (ids.has(id)) id = createId()
        ids.add(id)
        return {
          id,
          name: `サンプルリンク ${index + 1}`,
          url: `https://example.com/?category=${encodeURIComponent(category.id)}&sample=${index + 1}`,
          description: `${category.name.slice(0, 80)}のレイアウト確認用ダミーリンクです。`,
          clickCount: 0,
          lastAccessedAt: null,
          createdAt: now,
        }
      })],
    })),
  }
}
