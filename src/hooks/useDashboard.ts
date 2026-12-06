import { useEffect, useRef, useState } from 'react'
import { loadDashboard, saveDashboard } from '../storage/dashboardStorage'
import type { DashboardData } from '../storage/dashboardStorage'
import { claimAccessEvent, recordAccess } from '../utils/linkUsage'
import { appendDummyLinks } from '../data/dummyLinks'

export function useDashboard() {
  const [initial] = useState(() => {
    try {
      const loaded = loadDashboard(window.localStorage)
      const data = appendDummyLinks(loaded.data)
      return { ...loaded, data, needsSave: loaded.needsSave || data !== loaded.data, error: '' }
    }
    catch { return { data: { version: 2, viewMode: 'manual', categories: [] } as DashboardData, raw: null, needsSave: false, error: '保存データを読み込めませんでした。データの破損・未対応バージョン・ブラウザーの保存制限が考えられます。元データは上書きしていません。設定を確認して再読み込みしてください。' } }
  })
  const [data, setData] = useState(initial.data)
  const [error, setError] = useState(initial.error)
  const [notice, setNotice] = useState('')
  const raw = useRef(initial.raw)
  const current = useRef(initial.data)
  const pending = useRef(initial.needsSave)
  const countedEvents = useRef(new WeakSet<Event>())
  const blocked = Boolean(initial.error)
  useEffect(() => {
    let cancelled = false
    // Schedule persistence after mount; StrictMode's discarded effect does no writes.
    Promise.resolve().then(() => {
      if (cancelled || blocked || !pending.current) return
      raw.current = saveDashboard(window.localStorage, current.current, raw.current)
      pending.current = false
    }).catch(() => {
      if (!cancelled) setError('初期データまたは移行データを保存できませんでした。元の保存データは維持しています。保存容量やブラウザーの設定を確認してください。')
    })
    return () => { cancelled = true }
  }, [blocked, initial.data])

  function commit(change: DashboardData | ((data: DashboardData) => DashboardData), announce = true): boolean {
    if (blocked) return false
    try {
      const next = typeof change === 'function' ? change(current.current) : change
      if (next === current.current) return true
      raw.current = saveDashboard(window.localStorage, next, raw.current)
      current.current = next
      pending.current = false
      setData(next)
      setError('')
      if (announce) setNotice('変更を保存しました。')
      return true
    } catch (cause) {
      setError(`保存できませんでした。変更は反映していません。${cause instanceof Error ? cause.message : ''} 保存容量とブラウザー設定を確認してください。`)
      return false
    }
  }
  function onAccess(id: string, event: Event) {
    if (!claimAccessEvent(countedEvents.current, event)) return
    commit(data => recordAccess(data, id), false)
  }
  return { data, commit, blocked, error, notice, onAccess }
}
