import { useState } from 'react'
import type { useWorkspace } from '../hooks/useWorkspace'
import { Dialog } from './Dialog'

type Workspace = ReturnType<typeof useWorkspace>
export function AccountButton({ workspace, collapsed, onOpen }: { workspace: Workspace; collapsed: boolean; onOpen: () => void }) {
  const { auth, cloud, signedIn } = workspace
  const status = !signedIn ? '端末内に保存' : cloud.state.status === 'synced' ? cloud.state.snapshot?.initialized ? '同期済み' : '移行待ち' : cloud.state.status === 'syncing' || cloud.state.status === 'loading' ? '同期中' : cloud.state.status === 'offline' ? 'オフライン' : '同期エラー'
  return <button className={`nav-button ${collapsed ? 'justify-center px-0' : ''}`} onClick={onOpen} aria-label={`アカウント・同期：${signedIn ? auth.user?.email : '未ログイン'}、${status}`} title={signedIn ? auth.user?.email : 'ログインと同期'}><span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${status === '同期済み' ? 'bg-green-700' : status === '同期エラー' || status === 'オフライン' ? 'bg-danger' : 'bg-muted'}`} />{!collapsed && <span className="min-w-0 flex-1"><span className="block truncate text-xs">{signedIn ? auth.user?.email : 'ログインして同期'}</span><span className="mt-1 block text-xs text-muted">{status}</span></span>}</button>
}

function backup(workspace: Workspace) {
  const data = workspace.local.data
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
  const anchor = document.createElement('a'); anchor.href = url; anchor.download = `link-dashboard-local-backup-${new Date().toISOString().slice(0,10)}.json`; anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function AccountDialog({ workspace, onClose }: { workspace: Workspace; onClose: () => void }) {
  const { auth, cloud } = workspace
  const [email, setEmail] = useState('')
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [message, setMessage] = useState('')
  const [backedUp, setBackedUp] = useState(false)
  const busy = auth.busy || cloud.state.busy
  const snapshot = cloud.state.snapshot
  return <Dialog title="アカウントと同期" onClose={onClose}>
    {(auth.error || cloud.state.error) && <p role="alert" className="mb-4 text-sm text-danger">{auth.error || cloud.state.error}</p>}
    <p role="status" className="mb-4 text-sm text-muted">{message}</p>
    {!auth.configured ? <p className="text-sm leading-7 text-muted">クラウド接続はまだ設定されていません。現在の端末内データはそのまま利用できます。</p> : !auth.user ? <form className="space-y-4" onSubmit={async event => {
      event.preventDefault()
      if (busy || auth.loading) return
      const input = event.currentTarget.elements.namedItem('password') as HTMLInputElement
      const password = input.value
      input.value = ''
      setPasswordVisible(false)
      if (await auth.signIn(email, password)) setMessage('ログインしました。クラウドを確認しています。')
    }}>
      <p className="text-sm leading-7 text-muted">管理者が登録したアカウントでログインします。端末内データは確認なしにアップロードしません。</p>
      <div><label htmlFor="auth-email">メールアドレス</label><input autoFocus id="auth-email" type="email" required value={email} disabled={busy || auth.loading} onChange={event => setEmail(event.target.value)} className="form-input" autoComplete="username" /></div>
      <div><label htmlFor="auth-password">パスワード</label><input id="auth-password" name="password" type={passwordVisible ? 'text' : 'password'} required disabled={busy || auth.loading} className="form-input" autoComplete="current-password" autoCapitalize="none" spellCheck={false} /><button type="button" className="action-button mt-2" aria-controls="auth-password" aria-pressed={passwordVisible} disabled={busy || auth.loading} onClick={() => setPasswordVisible(value => !value)}>{passwordVisible ? 'パスワードを非表示' : 'パスワードを表示'}</button></div>
      <button disabled={busy || auth.loading} className="primary-button" type="submit">{busy ? '処理中…' : 'ログイン'}</button>
    </form> : <div className="space-y-4">
      <p className="break-all text-sm font-medium">{auth.user.email}</p>
      {!snapshot ? <p className="text-sm text-muted">クラウドの取得が完了するまで編集はできません。</p> : !snapshot.initialized ? <>
        <h3 className="font-semibold">端末内データを移行しますか？</h3><p className="text-sm leading-7 text-muted">クラウドは未作成です。先にJSONバックアップを取得してください。移行成功後も端末内データは削除しません。</p>
        <button className="action-button" disabled={workspace.local.blocked || busy} onClick={() => { backup(workspace); setBackedUp(true) }}>移行前のJSONを保存</button>
        {workspace.local.blocked && <p className="text-sm text-danger">端末内データを正常に読み込めないため、移行を停止しています。</p>}
        <div className="flex flex-wrap gap-2"><button className="primary-button" disabled={busy || !backedUp || workspace.local.blocked || Boolean(cloud.state.pending)} onClick={async () => { if (await workspace.importLocal()) { setMessage('移行とクラウドからの再読込が完了しました。元データは端末に残っています。') } }}>端末内データを移行</button><button className="action-button" disabled={busy || Boolean(cloud.state.pending)} onClick={async () => { if (await workspace.startEmpty()) setMessage('空のクラウドデータを作成しました。端末内データは維持しています。') }}>移行せず空で開始</button></div>
      </> : <><p className="text-sm leading-7 text-muted">クラウドのデータを利用中です。元の端末内データは上書きしていません。既存クラウドへの自動マージは行いません。</p><button className="action-button" disabled={workspace.local.blocked || busy} onClick={() => backup(workspace)}>元の端末内JSONを保存</button></>}
      <div className="flex flex-wrap gap-2">{cloud.state.pending ? <button className="primary-button" disabled={busy} onClick={() => void cloud.workspace?.retry()}>未確定の同期を再試行</button> : <button className="action-button" disabled={busy} onClick={() => void cloud.workspace?.refresh()}>クラウドを再取得</button>}<button className="action-button" disabled={busy} onClick={async () => { if (await auth.signOut()) { setMessage('この端末からログアウトしました。端末内データに戻ります。'); onClose() } }}>ログアウト</button></div>
      {cloud.state.pending && <p className="text-xs leading-6 text-muted">同じ操作IDで再試行するため、通信が切れた後も二重登録・二重加算を防ぎます。ページを閉じる前に再試行してください。</p>}
    </div>}
  </Dialog>
}
