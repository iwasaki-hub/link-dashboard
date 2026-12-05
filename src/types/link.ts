export interface DashboardLink {
  id: string
  name: string
  url: string
  description: string
}
export interface LinkCategory {
  id: string
  name: string
  description: string
  links: DashboardLink[]
}
