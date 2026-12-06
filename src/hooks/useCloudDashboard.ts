import { useEffect, useMemo, useSyncExternalStore } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { CloudWorkspace } from '../cloud/CloudWorkspace'
import { createCloudRepository } from '../cloud/repository'

const inactive = { snapshot: null, busy: false, pending: null, error: '', status: 'loading' } as const
const noSubscribe = () => () => {}
const getInactive = () => inactive
export function useCloudDashboard(client: SupabaseClient | null, userId: string | undefined) {
  const workspace = useMemo(() => client && userId ? new CloudWorkspace(createCloudRepository(client, userId)) : null, [client, userId])
  const state = useSyncExternalStore(workspace?.subscribe ?? noSubscribe, workspace?.getSnapshot ?? getInactive, getInactive)
  useEffect(() => {
    if (!workspace) return
    workspace.setOnline(navigator.onLine)
    void workspace.refresh()
    const online = () => { workspace.setOnline(true); if (!workspace.getSnapshot().pending) void workspace.refresh() }
    const offline = () => workspace.setOnline(false)
    const focus = () => { if (document.visibilityState === 'visible' && !workspace.getSnapshot().busy && !workspace.getSnapshot().pending) void workspace.refresh() }
    window.addEventListener('online', online); window.addEventListener('offline', offline); window.addEventListener('focus', focus); document.addEventListener('visibilitychange', focus)
    return () => { window.removeEventListener('online', online); window.removeEventListener('offline', offline); window.removeEventListener('focus', focus); document.removeEventListener('visibilitychange', focus) }
  }, [workspace])
  return { workspace, state }
}
