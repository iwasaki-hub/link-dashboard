import type { SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL?.trim() ?? ''
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ?? ''
export const cloudConfigured = Boolean(url && key)
let singleton: Promise<SupabaseClient> | undefined

export function getSupabaseClient(): Promise<SupabaseClient> {
  if (!cloudConfigured) return Promise.reject(new Error('クラウド接続用の環境変数が未設定です。'))
  if (!singleton) singleton = (async () => {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.search || parsed.hash || !key.startsWith('sb_publishable_')) throw new Error('SupabaseのURLまたはPublishable Key設定を確認してください。秘密キーは使用できません。')
    const { createClient } = await import('@supabase/supabase-js')
    return createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } })
  })()
  return singleton
}
