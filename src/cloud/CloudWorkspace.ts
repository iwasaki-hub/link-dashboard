import type { DashboardData } from '../storage/dashboardStorage'
import { validateData } from '../storage/dashboardStorage'
import type { NavigationView } from '../utils/dashboardView'
import type { CloudOperation, CloudRepository, CloudSnapshot } from './types'
import { requestId } from './types'

export interface CloudState { snapshot: CloudSnapshot | null; busy: boolean; pending: CloudOperation | null; error: string; status: 'loading' | 'synced' | 'syncing' | 'offline' | 'error' }
export class CloudWorkspace {
  private state: CloudState = { snapshot: null, busy: false, pending: null, error: '', status: 'loading' }
  private listeners = new Set<() => void>()
  private queue: Promise<unknown> = Promise.resolve()
  private online = true
  private repository: CloudRepository
  constructor(repository: CloudRepository) { this.repository = repository }
  getSnapshot = () => this.state
  subscribe = (callback: () => void) => { this.listeners.add(callback); return () => { this.listeners.delete(callback) } }
  private update(patch: Partial<CloudState>) { this.state = { ...this.state, ...patch }; this.listeners.forEach(callback => callback()) }
  private enqueue<T>(action: () => Promise<T>): Promise<T> { const next = this.queue.then(action); this.queue = next.catch(() => {}); return next }
  setOnline(online: boolean) { this.online = online; if (!online) this.update({ status: 'offline' }) }
  private failure(cause: unknown, operation?: CloudOperation) {
    const code = typeof cause === 'object' && cause !== null && 'code' in cause ? String(cause.code) : ''
    const definite = ['40001','22023','42501','23503','23514','23505','PGRST202','PGRST301','PGRST303','401','403'].includes(code)
    this.update({ busy: false, pending: operation && !definite ? operation : null, status: this.online ? 'error' : 'offline', error: code === '40001' ? '別の端末で更新されています。クラウドを再取得してから操作をやり直してください。' : code === '42501' || code === 'PGRST301' || code === 'PGRST303' ? '認証またはアクセス権を確認してください。必要ならログアウトして再ログインしてください。' : 'クラウドへ同期できませんでした。未確定操作がある場合は「再試行」してください。ローカルの元データは保持しています。' })
    return false
  }
  refresh = () => this.enqueue(async () => {
    if (this.state.pending) return false
    this.update({ busy: true, status: this.online ? 'syncing' : 'offline', error: '' })
    try {
      if (!this.online) throw new Error('offline')
      const snapshot = await this.repository.read()
      this.update({ snapshot, busy: false, status: this.online ? 'synced' : 'offline', error: '' }); return true
    } catch (cause) { return this.failure(cause) }
  })
  private async execute(operation: CloudOperation) {
    this.update({ busy: true, status: this.online ? 'syncing' : 'offline', error: '' })
    try {
      if (!this.online) throw new Error('offline')
      const snapshot = await this.repository.execute(operation)
      this.update({ snapshot, pending: null, busy: false, status: this.online ? 'synced' : 'offline', error: '' }); return true
    } catch (cause) { return this.failure(cause, operation) }
  }
  retry = () => this.enqueue(() => this.state.pending ? this.execute(this.state.pending) : Promise.resolve(false))
  save(change: DashboardData | ((current: DashboardData) => DashboardData), view?: NavigationView, initialize = false) {
    const revisionAtCall = this.state.snapshot?.revision
    return this.enqueue(async () => {
      try {
        const snapshot = this.state.snapshot
        if (!snapshot || this.state.pending || (!snapshot.initialized && !initialize)) return false
        if (typeof change !== 'function' && revisionAtCall !== snapshot.revision) return this.failure({ code: '40001' })
        const data = typeof change === 'function' ? change(snapshot.data) : change
        if (!validateData(data)) return this.failure({ code: '22023' })
        if (!initialize && data === snapshot.data && !view) return true
        return this.execute({ kind: 'save', data: structuredClone(data), revision: snapshot.revision, requestId: requestId(), selectedView: view ?? snapshot.selectedView, initialize })
      } catch { return this.failure({ code: '22023' }) }
    })
  }
  click(linkId: string) {
    return this.enqueue(async () => {
      if (!this.state.snapshot?.initialized || this.state.pending) return false
      return this.execute({ kind: 'click', linkId, requestId: requestId() })
    })
  }
}
