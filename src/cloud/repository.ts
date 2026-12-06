import type { SupabaseClient } from '@supabase/supabase-js'
import type { CloudRepository, CloudOperation } from './types'
import { parseCloudSnapshot } from './types'

export function createCloudRepository(client: SupabaseClient, userId: string): CloudRepository {
  async function rpc(name: string, parameters?: Record<string, unknown>) {
    const current = await client.auth.getSession()
    const session = current.data.session
    if (current.error || !session || session.user.id !== userId) throw Object.assign(new Error('Session changed'), { code: '42501' })
    // Pin this request to the checked user's token even if another tab signs in meanwhile.
    const { data, error } = await client.rpc(name, parameters).setHeader('Authorization', `Bearer ${session.access_token}`).abortSignal(AbortSignal.timeout(15000))
    if (error) throw Object.assign(new Error(error.message), { code: error.code })
    return parseCloudSnapshot(data)
  }
  return {
    read: () => rpc('read_dashboard'),
    execute: (operation: CloudOperation) => operation.kind === 'click'
      ? rpc('record_link_access', { p_link_id: operation.linkId, p_request_id: operation.requestId })
      : rpc('save_dashboard', { p_data: operation.data, p_revision: operation.revision, p_request_id: operation.requestId, p_selected_view: operation.selectedView, p_initialize: operation.initialize }),
  }
}
