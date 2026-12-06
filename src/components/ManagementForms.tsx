import { useId, useState } from 'react'
import type { DashboardLink, LinkCategory, LinkDraft } from '../types/link'
import { getSafeExternalUrl } from '../utils/safeUrl'
import { createId } from '../utils/createId'

export function LinkForm({ categories, link, categoryId, onSave, onCancel }: { categories: LinkCategory[]; link?: DashboardLink; categoryId?: string; onSave: (link: LinkDraft, categoryId: string) => boolean | Promise<boolean>; onCancel: () => void }) {
  const id = useId()
  const [error, setError] = useState('')
  return <form onSubmit={async event => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const name = String(form.get('name')).trim()
    const url = getSafeExternalUrl(String(form.get('url')).trim())
    const selected = String(form.get('category'))
    if (!name || !url || !categories.some(category => category.id === selected)) { setError('サイト名・カテゴリーを指定し、認証情報を含まないHTTP・HTTPSのURLを入力してください。'); return }
    await onSave({ id: link?.id ?? createId(), name, url, description: String(form.get('description')).trim() }, selected)
  }} className="space-y-4">
    <div><label htmlFor={`${id}-name`}>サイト名（必須）</label><input autoFocus id={`${id}-name`} name="name" required maxLength={100} defaultValue={link?.name} className="form-input" /></div>
    <div><label htmlFor={`${id}-url`}>URL（必須）</label><input id={`${id}-url`} name="url" type="url" required maxLength={2048} defaultValue={link?.url} placeholder="https://example.com/" aria-describedby={`${id}-hint`} className="form-input" /><p id={`${id}-hint`} className="mt-1 text-xs text-muted">HTTP・HTTPSのみ。ユーザー名・パスワードを含むURLは使用できません。</p></div>
    <div><label htmlFor={`${id}-category`}>カテゴリー（必須）</label><select id={`${id}-category`} name="category" required defaultValue={categoryId ?? categories[0]?.id ?? ''} className="form-input"><option value="" disabled>選択してください</option>{categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></div>
    <div><label htmlFor={`${id}-description`}>説明文（任意）</label><textarea id={`${id}-description`} name="description" maxLength={500} rows={3} defaultValue={link?.description} className="form-input" /></div>
    {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    <div className="flex flex-wrap justify-end gap-2"><button type="button" onClick={onCancel} className="action-button">キャンセル</button><button className="primary-button" type="submit">保存する</button></div>
  </form>
}

export function CategoryForm({ category, onSave, onCancel }: { category?: LinkCategory; onSave: (category: LinkCategory) => void | Promise<void>; onCancel: () => void }) {
  const id = useId()
  return <form className="space-y-4" onSubmit={async event => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const name = String(form.get('name')).trim()
    if (!name) { event.currentTarget.querySelector('input')?.setCustomValidity('カテゴリー名を入力してください。'); event.currentTarget.reportValidity(); return }
    await onSave({ id: category?.id ?? createId(), name, description: String(form.get('description')).trim(), links: category?.links ?? [] })
  }}><div><label htmlFor={`${id}-name`}>カテゴリー名（必須）</label><input autoFocus id={`${id}-name`} name="name" required maxLength={100} defaultValue={category?.name} onInput={event => event.currentTarget.setCustomValidity('')} className="form-input" /></div><div><label htmlFor={`${id}-description`}>説明文（任意）</label><textarea id={`${id}-description`} name="description" maxLength={500} rows={3} defaultValue={category?.description} className="form-input" /></div><div className="flex flex-wrap justify-end gap-2"><button type="button" onClick={onCancel} className="action-button">キャンセル</button><button type="submit" className="primary-button">保存する</button></div></form>
}
