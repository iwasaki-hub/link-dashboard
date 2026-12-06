import type { LinkCategory, ViewMode } from '../types/link'
import { getSafeExternalUrl } from '../utils/safeUrl'
import { categories as samples } from '../data/links'
import { validFavicon } from '../utils/favicon'

export const STORAGE_KEY = 'link-dashboard:data'
export interface DashboardData { version: 2; viewMode: ViewMode; categories: LinkCategory[]; dummyLinksBatch?: 1 }
export interface StoragePort { getItem(key: string): string | null; setItem(key: string, value: string): void }
const object = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const text = (value: unknown, max: number, required = false): value is string => typeof value === 'string' && value.length <= max && (!required || value.trim().length > 0)
const date = (value: unknown): value is string => typeof value === 'string' && Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value
export const isViewMode = (value: unknown): value is ViewMode => typeof value === 'string' && ['manual', 'popular', 'recent', 'created'].includes(value)

function validateCategories(value: unknown, history: boolean): boolean {
  if (!Array.isArray(value)) return false
  const ids = new Set<string>()
  const unique = (id: unknown) => { if (!text(id, 200, true) || ids.has(id)) return false; ids.add(id); return true }
  return value.every(category => object(category) && unique(category.id) && text(category.name, 100, true) && text(category.description, 500) && Array.isArray(category.links) && category.links.every(link => object(link) && unique(link.id) && text(link.name, 100, true) && text(link.url, 2048, true) && getSafeExternalUrl(link.url) !== null && text(link.description, 500) && (link.faviconDataUrl === undefined || validFavicon(link.faviconDataUrl)) && (!history || (Number.isSafeInteger(link.clickCount) && Number(link.clickCount) >= 0 && date(link.createdAt) && (link.clickCount === 0 ? link.lastAccessedAt === null : date(link.lastAccessedAt))))))
}

export function validateData(value: unknown): value is DashboardData {
  return object(value) && value.version === 2 && (value.dummyLinksBatch === undefined || value.dummyLinksBatch === 1) && isViewMode(value.viewMode) && validateCategories(value.categories, true)
}

export function loadDashboard(storage: StoragePort, now = new Date().toISOString()) {
  const raw = storage.getItem(STORAGE_KEY)
  const value: unknown = raw === null ? { version: 1, categories: structuredClone(samples) } : JSON.parse(raw)
  if (object(value) && value.version === 1 && validateCategories(value.categories, false)) {
    // Validate the entire old schema before migrating; preserve IDs and array order.
    const legacy = value.categories as (Omit<LinkCategory, 'links'> & { links: Record<string, unknown>[] })[]
    const data = { ...value, version: 2, viewMode: 'manual', categories: legacy.map(category => ({ ...category, links: category.links.map(link => ({ ...link, clickCount: 0, lastAccessedAt: null, createdAt: now })) })) }
    if (!validateData(data)) throw new Error('保存データを移行できません。')
    return { data, raw, needsSave: true }
  }
  if (!validateData(value)) throw new Error('保存データの形式またはバージョンが対応していません。')
  return { data: value, raw, needsSave: false }
}

export function saveDashboard(storage: StoragePort, data: DashboardData, expected: string | null) {
  if (!validateData(data)) throw new Error('入力内容が正しくありません。')
  if (storage.getItem(STORAGE_KEY) !== expected) throw new Error('別のタブで保存データが変更されています。再読み込みしてください。')
  const raw = JSON.stringify(data)
  storage.setItem(STORAGE_KEY, raw)
  return raw
}
