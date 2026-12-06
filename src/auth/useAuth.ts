import { useEffect, useState } from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { cloudConfigured, getSupabaseClient } from '../cloud/supabaseClient'
import { signInWithPassword, signOutHere } from './actions'

export function useAuth() {
  const [client, setClient] = useState<SupabaseClient | null>(null)
  const [authState, setAuthState] = useState<{ session: Session | null; scopeVersion: number }>({ session: null, scopeVersion: 0 })
  const session = authState.session
  const setSession = (value: Session | null) => setAuthState(previous => ({ session: value, scopeVersion: previous.session?.user.id === value?.user.id ? previous.scopeVersion : previous.scopeVersion + 1 }))
  const [loading, setLoading] = useState(cloudConfigured)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!cloudConfigured) return
    let active = true
    let changed = false
    let unsubscribe: (() => void) | undefined
    void getSupabaseClient().then(async next => {
      if (!active) return
      setClient(next)
      const { data } = next.auth.onAuthStateChange((_event, value) => {
        changed = true
        if (active) { setSession(value); setLoading(false) }
      })
      unsubscribe = () => data.subscription.unsubscribe()
      const result = await next.auth.getSession()
      if (!active) return
      if (result.error) throw result.error
      if (!changed) setSession(result.data.session)
      setLoading(false)
    }).catch(() => { if (active) { setError('セッションを復元できません。接続設定と通信状態を確認してください。'); setLoading(false) } })
    return () => { active = false; unsubscribe?.() }
  }, [])

  async function run(action: (client: SupabaseClient) => Promise<{ error: { message: string } | null }>, failureMessage = 'ログインできませんでした。メールアドレス・パスワード・通信状態を確認してください。アカウントの登録は管理者にお問い合わせください。') {
    if (!client || busy) return false
    setBusy(true); setError('')
    try { const result = await action(client); if (result.error) throw result.error; return true }
    catch { setError(failureMessage); return false }
    finally { setBusy(false) }
  }
  return {
    client, session, scopeVersion: authState.scopeVersion, user: session?.user ?? null, loading, busy, error, configured: cloudConfigured,
    signIn: (email: string, password: string) => run(client => signInWithPassword(client, email, password)),
    signOut: () => run(client => signOutHere(client), 'ログアウトできませんでした。通信状態を確認して再試行してください。'),
  }
}
