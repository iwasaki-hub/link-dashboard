import { validateData } from '../storage/dashboardStorage'
import type { DashboardData } from '../storage/dashboardStorage'
import type { NavigationView } from '../utils/dashboardView'

export interface CloudSnapshot { data: DashboardData; revision: number; initialized: boolean; selectedView: NavigationView }
export type CloudOperation = { kind: 'save'; data: DashboardData; revision: number; requestId: string; selectedView: NavigationView; initialize: boolean } | { kind: 'click'; linkId: string; requestId: string }
export interface CloudRepository { read(): Promise<CloudSnapshot>; execute(operation: CloudOperation): Promise<CloudSnapshot> }
export function validView(value: unknown): value is NavigationView {
  if (typeof value !== 'object' || value === null) return false
  const view = value as Record<string, unknown>
  return (typeof view.kind === 'string' && ['all','frequent','recent'].includes(view.kind)) || (view.kind === 'category' && typeof view.id === 'string' && view.id.trim().length > 0 && view.id.length <= 200)
}
export function parseCloudSnapshot(value: unknown): CloudSnapshot {
  if (typeof value !== 'object' || value === null) throw new Error('クラウドの応答形式が不正です。')
  const snapshot = value as CloudSnapshot
  if (!validateData(snapshot.data) || !Number.isSafeInteger(snapshot.revision) || snapshot.revision < 0 || typeof snapshot.initialized !== 'boolean' || !validView(snapshot.selectedView)) throw new Error('クラウドのデータ形式が不正です。元データは変更していません。')
  return snapshot
}
export function requestId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 15) | 64; bytes[8] = (bytes[8] & 63) | 128
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2,'0')).join('')
  return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`
}
