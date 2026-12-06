import type { SupabaseClient } from '@supabase/supabase-js'

export function sendSignInCode(client: SupabaseClient, email: string) {
  return client.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: false } })
}
export function verifySignInCode(client: SupabaseClient, email: string, token: string) {
  return client.auth.verifyOtp({ email: email.trim(), token: token.trim(), type: 'email' })
}
export function signOutHere(client: SupabaseClient) {
  return client.auth.signOut({ scope: 'local' })
}
