import { useEffect, useId, useMemo, useState, useSyncExternalStore } from 'react'
import type { DashboardLink, LinkCategory, LinkDraft } from '../types/link'
import { getSafeExternalUrl } from '../utils/safeUrl'
import { createId } from '../utils/createId'
import { MetadataController } from '../utils/MetadataController'
import { duplicateLink } from '../utils/urlMetadata'
import type { MetadataFetcher } from '../utils/urlMetadata'
import { Favicon } from './Favicon'

export function LinkForm({ categories, link, categoryId, onSave, onCancel, fetchMetadata }: { categories: LinkCategory[]; link?: DashboardLink; categoryId?: string; onSave: (link: LinkDraft, categoryId: string) => boolean | Promise<boolean>; onCancel: () => void; fetchMetadata?: MetadataFetcher }) {
  const id = useId()
  const [error, setError] = useState('')
  const [allowDuplicate, setAllowDuplicate] = useState(false)
  const controller = useMemo(() => new MetadataController(link, fetchMetadata), [link, fetchMetadata])
  const metadata = useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot)
  useEffect(() => controller.dispose, [controller])
  const duplicate = duplicateLink(categories, metadata.url, link?.id)
  return <form onSubmit={async event => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const name = String(form.get('name')).trim()
    const url = getSafeExternalUrl(String(form.get('url')).trim())
    const selected = String(form.get('category'))
    if (!name || !url || url.length > 2048 || !categories.some(category => category.id === selected)) { setError('サイト名・カテゴリーを指定し、認証情報を含まないHTTP・HTTPSのURLを入力してください。URLは正規化後も2,048文字以内にしてください。'); return }
    if (duplicate && !allowDuplicate) { setError('同じURLが登録済みです。重複して保存する場合は確認欄を選択してください。'); return }
    controller.dispose()
    await onSave({ id: link?.id ?? createId(), name, url, description: String(form.get('description')).trim(), faviconDataUrl: metadata.faviconDataUrl }, selected)
  }} className="space-y-4">
    <div><label htmlFor={`${id}-url`}>URL（必須）</label><input autoFocus id={`${id}-url`} name="url" type="url" required maxLength={2048} value={metadata.url} onChange={event => { setAllowDuplicate(false); setError(''); controller.setUrl(event.target.value) }} onBlur={controller.flush} placeholder="https://example.com/" aria-describedby={`${id}-hint ${id}-metadata`} className="form-input" /><p id={`${id}-hint`} className="mt-1 text-xs leading-6 text-muted">HTTP・HTTPSのみ。認証情報を含むURLは使用できません。{fetchMetadata ? '入力完了後に外部サイトの公開情報を取得します。' : '自動取得はログイン後に利用できます。手動登録も可能です。'}</p></div>
    <div id={`${id}-metadata`} className="rounded-card border border-line bg-sidebar p-4" aria-busy={metadata.phase === 'loading'}>
      <p role="status" className="text-xs leading-6 text-muted">{metadata.phase === 'loading' ? 'サイト情報を取得中… 手動入力・保存もできます。' : metadata.phase === 'waiting' ? '入力完了後にサイト情報を取得します。' : metadata.message || (!fetchMetadata ? '端末内モード：サイト名と説明を入力してください。' : 'URLからサイト名・説明・アイコンを取得します。')}</p>
      {metadata.name && <div className="mt-3 flex min-w-0 items-start gap-3"><span className="flex size-10 shrink-0 items-center justify-center rounded-control bg-canvas"><Favicon name="link" dataUrl={metadata.faviconDataUrl} /></span><div className="min-w-0"><p className="break-words text-sm font-semibold">{metadata.name}</p>{metadata.description && <p className="mt-1 break-words text-xs leading-6 text-muted">{metadata.description}</p>}</div></div>}
    </div>
    {duplicate && <div className="rounded-control border border-control-border p-3"><p role="status" className="break-words text-sm leading-7">同じURLの「{duplicate.name}」が登録済みです。</p><label className="mt-2 flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={allowDuplicate} onChange={event => setAllowDuplicate(event.target.checked)} />確認して重複登録する</label></div>}
    <div><label htmlFor={`${id}-name`}>サイト名（必須）</label><input id={`${id}-name`} name="name" required maxLength={100} value={metadata.name} onChange={event => controller.edit('name', event.target.value)} className="form-input" /></div>
    <div><label htmlFor={`${id}-category`}>カテゴリー（必須）</label><select id={`${id}-category`} name="category" required defaultValue={categoryId ?? categories[0]?.id ?? ''} className="form-input"><option value="" disabled>選択してください</option>{categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></div>
    <div><label htmlFor={`${id}-description`}>説明文（任意）</label><textarea id={`${id}-description`} name="description" maxLength={500} rows={3} value={metadata.description} onChange={event => controller.edit('description', event.target.value)} className="form-input" /></div>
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
