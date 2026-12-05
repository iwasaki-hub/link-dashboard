export interface DashboardLink {
  id: string
  name: string
  url: string
  description: string
  clickCount: number
  lastAccessedAt: string | null
  createdAt: string
}
export type LinkDraft = Pick<DashboardLink, 'id' | 'name' | 'url' | 'description'>
export type ViewMode = 'manual' | 'popular' | 'recent' | 'created'
export interface LinkCategory {
  id: string
  name: string
  description: string
  links: DashboardLink[]
}
