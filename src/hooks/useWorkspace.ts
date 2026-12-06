import { useRef } from 'react'
import { useDashboard } from './useDashboard'
import type { useAuth } from '../auth/useAuth'
import { useCloudDashboard } from './useCloudDashboard'
import type { DashboardData } from '../storage/dashboardStorage'
import type { NavigationView } from '../utils/dashboardView'
import { claimAccessEvent } from '../utils/linkUsage'

const empty: DashboardData = { version: 2, viewMode: 'manual', categories: [], dummyLinksBatch: 1 }
export function useWorkspace(auth: ReturnType<typeof useAuth>) {
  const local = useDashboard()
  const cloud = useCloudDashboard(auth.client, auth.user?.id)
  const counted = useRef(new WeakSet<Event>())
  const signedIn = Boolean(auth.user)
  const snapshot = cloud.state.snapshot
  const busy = auth.loading || (signedIn && cloud.state.busy)
  const blocked = auth.loading || (signedIn ? !snapshot?.initialized || Boolean(cloud.state.pending) : local.blocked)
  async function commit(change: DashboardData | ((data: DashboardData) => DashboardData)) {
    if (signedIn) return cloud.workspace ? cloud.workspace.save(change) : false
    return local.commit(change)
  }
  function onAccess(id: string, event: Event) {
    if (auth.loading) return
    if (signedIn) {
      if (claimAccessEvent(counted.current, event)) void cloud.workspace?.click(id)
    } else local.onAccess(id, event)
  }
  return {
    data: signedIn ? snapshot?.data ?? empty : local.data,
    blocked: blocked || busy, busy, error: signedIn ? cloud.state.error : local.error || auth.error, notice: signedIn ? cloud.state.status === 'synced' && snapshot?.initialized ? 'クラウドと同期済みです。' : '' : local.notice,
    commit, onAccess, auth, cloud, local, signedIn,
    selectedView: signedIn ? snapshot?.selectedView : undefined,
    saveView: (view: NavigationView) => signedIn ? cloud.workspace?.save(current => current, view) : undefined,
    importLocal: () => cloud.workspace?.save(local.data, { kind: 'all' }, true),
    startEmpty: () => cloud.workspace?.save(empty, { kind: 'all' }, true),
  }
}
