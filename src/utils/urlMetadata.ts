import type { LinkCategory } from '../types/link'
import { getSafeExternalUrl } from './safeUrl'
import { validFavicon } from './favicon'
import type { SupabaseClient } from '@supabase/supabase-js'

export interface Metadata { name: string; description: string; faviconDataUrl?: string; fallback?: boolean }
export type MetadataFetcher = (url: string, signal: AbortSignal) => Promise<Metadata>
export function canonicalLinkUrl(input: string): string | null {
  const safe = getSafeExternalUrl(input.trim())
  if (!safe) return null
  const url = new URL(safe); url.hash = ''; return url.href
}
export function duplicateLink(categories: LinkCategory[], input: string, exclude?: string) {
  const key = canonicalLinkUrl(input)
  return key ? categories.flatMap(category => category.links).find(link => link.id !== exclude && canonicalLinkUrl(link.url) === key) : undefined
}
export function metadataFetcher(client: SupabaseClient, userId: string): MetadataFetcher {
  return async (url, signal) => {
    const { data, error } = await client.auth.getSession()
    if (error || data.session?.user.id !== userId) throw new Error('再ログインしてから取得してください。手動での登録も可能です。')
    const response = await fetch('/api/url-metadata', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session.access_token}` }, body: JSON.stringify({ url }), signal, cache: 'no-store', credentials: 'same-origin', redirect: 'error' })
    if (!response.ok) throw new Error(response.status === 429 ? '取得回数の上限です。しばらく待つか、手動で登録してください。' : response.status === 503 ? '自動取得は未設定または一時停止中です。手動で登録できます。' : '情報を取得できませんでした。手動で登録できます。')
    const value: unknown = await response.json()
    if (!value || typeof value !== 'object' || !('name' in value) || typeof value.name !== 'string' || !value.name.trim() || value.name.length > 100 || !('description' in value) || typeof value.description !== 'string' || value.description.length > 500 || 'faviconDataUrl' in value && !validFavicon(value.faviconDataUrl)) throw new Error('取得情報の形式が不正です。手動で登録してください。')
    return value as Metadata
  }
}
