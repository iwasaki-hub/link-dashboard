import type { DashboardLink } from '../types/link'
import { getSafeExternalUrl } from './safeUrl'
import type { MetadataFetcher } from './urlMetadata'

export interface MetadataFormState {
  url: string; name: string; description: string; faviconDataUrl?: string
  phase: 'idle' | 'waiting' | 'loading' | 'success' | 'fallback' | 'error' | 'manual'; message: string
}
export class MetadataController {
  private state: MetadataFormState
  private touched: { name: boolean; description: boolean }
  private listeners = new Set<() => void>()
  private timer: ReturnType<typeof setTimeout> | undefined
  private abort: AbortController | undefined
  private sequence = 0
  private fetcher: MetadataFetcher | undefined
  constructor(link?: DashboardLink, fetcher?: MetadataFetcher) {
    this.state = { url: link?.url ?? '', name: link?.name ?? '', description: link?.description ?? '', faviconDataUrl: link?.faviconDataUrl, phase: 'idle', message: '' }
    this.touched = { name: Boolean(link?.name), description: Boolean(link?.description) }
    this.fetcher = fetcher
  }
  getSnapshot = () => this.state
  subscribe = (callback: () => void) => { this.listeners.add(callback); return () => { this.listeners.delete(callback) } }
  private update(patch: Partial<MetadataFormState>) { this.state = { ...this.state, ...patch }; this.listeners.forEach(callback => callback()) }
  dispose = () => { clearTimeout(this.timer); this.timer = undefined; this.abort?.abort(); this.sequence++ }
  edit(field: 'name' | 'description', value: string) { this.touched[field] = true; this.update({ [field]: value }) }
  setUrl(url: string) {
    this.dispose()
    const safe = getSafeExternalUrl(url.trim())
    this.update({ url, faviconDataUrl: undefined, ...(!this.touched.name ? { name: safe ? new URL(safe).hostname.slice(0,100) : '' } : {}), ...(!this.touched.description ? { description: '' } : {}), phase: safe ? this.fetcher ? 'waiting' : 'manual' : 'idle', message: '' })
    if (safe && this.fetcher) this.timer = setTimeout(() => this.load(safe), 600)
  }
  flush = () => {
    if (!this.timer) return
    clearTimeout(this.timer); this.timer = undefined
    const safe = getSafeExternalUrl(this.state.url.trim())
    if (safe && this.fetcher) void this.load(safe)
  }
  private async load(url: string) {
    this.timer = undefined
    const sequence = ++this.sequence
    const abort = new AbortController(); this.abort = abort
    this.update({ phase: 'loading', message: '' })
    try {
      const metadata = await this.fetcher!(url, abort.signal)
      if (sequence !== this.sequence || abort.signal.aborted) return
      this.update({ ...(!this.touched.name ? { name: metadata.name } : {}), ...(!this.touched.description ? { description: metadata.description } : {}), faviconDataUrl: metadata.faviconDataUrl, phase: metadata.fallback ? 'fallback' : 'success', message: metadata.fallback ? '情報を取得できないため、ドメイン名を使用しました。自由に修正できます。' : 'サイト情報を取得しました。内容は自由に修正できます。' })
    } catch (cause) {
      if (sequence !== this.sequence || abort.signal.aborted) return
      this.update({ phase: 'error', message: cause instanceof Error ? cause.message : '取得できませんでした。手動で登録できます。' })
    }
  }
}
