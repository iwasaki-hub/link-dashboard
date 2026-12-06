import { useState } from 'react'
import type { useAuth } from '../auth/useAuth'

export function PasswordLoginForm({ auth, onSuccess }: { auth: ReturnType<typeof useAuth>; onSuccess: () => void }) {
  const [email, setEmail] = useState('')
  const [passwordVisible, setPasswordVisible] = useState(false)
  return <form className="space-y-5" onSubmit={async event => {
    event.preventDefault()
    if (auth.busy || auth.loading) return
    const input = event.currentTarget.elements.namedItem('password') as HTMLInputElement
    const password = input.value
    input.value = ''
    setPasswordVisible(false)
    if (await auth.signIn(email, password)) onSuccess()
  }}>
    <p className="text-sm leading-7 text-muted">管理者が登録したアカウントでログインします。端末内データは確認なしにアップロードしません。</p>
    <div><label htmlFor="auth-email" className="text-sm font-medium">メールアドレス</label><input autoFocus id="auth-email" type="email" required value={email} disabled={auth.busy || auth.loading} onChange={event => setEmail(event.target.value)} className="form-input" autoComplete="username" /></div>
    <div><label htmlFor="auth-password" className="text-sm font-medium">パスワード</label><input id="auth-password" name="password" type={passwordVisible ? 'text' : 'password'} required disabled={auth.busy || auth.loading} className="form-input" autoComplete="current-password" autoCapitalize="none" spellCheck={false} /><button type="button" className="action-button mt-2" aria-controls="auth-password" aria-pressed={passwordVisible} disabled={auth.busy || auth.loading} onClick={() => setPasswordVisible(value => !value)}>{passwordVisible ? 'パスワードを非表示' : 'パスワードを表示'}</button></div>
    <button disabled={auth.busy || auth.loading} className="primary-button w-full" type="submit">{auth.busy ? '処理中…' : 'ログイン'}</button>
  </form>
}
