import type { SupabaseClient } from '@supabase/supabase-js'

export function signInWithPassword(client: SupabaseClient, email: string, password: string) {
  return client.auth.signInWithPassword({ email: email.trim(), password })
}
export function signOutHere(client: SupabaseClient) {
  return client.auth.signOut({ scope: 'local' })
}
