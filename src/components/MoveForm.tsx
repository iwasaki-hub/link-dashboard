import { useId, useState } from 'react'
import type { DashboardData } from '../storage/dashboardStorage'
import { moveCategory, moveLink } from '../utils/dashboardOrder'

export type MoveItem = { kind: 'link' | 'category'; id: string }
export function MoveForm({ item, data, onSave, onCancel }: { item: MoveItem; data: DashboardData; onSave: (data: DashboardData) => void | Promise<void>; onCancel: () => void }) {
  const id = useId()
  const source = data.categories.find(category => category.links.some(link => link.id === item.id))
  const [categoryId, setCategoryId] = useState(source?.id ?? data.categories[0]?.id ?? '')
  const [position, setPosition] = useState(item.kind === 'category' ? data.categories.findIndex(category => category.id === item.id) : source?.links.findIndex(link => link.id === item.id) ?? 0)
  const destination = data.categories.find(category => category.id === categoryId)
  const length = item.kind === 'category' ? data.categories.length : (destination?.links.filter(link => link.id !== item.id).length ?? 0) + 1
  return <form className="space-y-4" onSubmit={async event => { event.preventDefault(); await onSave(item.kind === 'category' ? moveCategory(data, item.id, position) : moveLink(data, item.id, categoryId, position)) }}>
    {item.kind === 'link' && <div><label htmlFor={`${id}-category`}>移動先カテゴリー</label><select autoFocus id={`${id}-category`} className="form-input" value={categoryId} onChange={event => { setCategoryId(event.target.value); setPosition(0) }}>{data.categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></div>}
    <div><label htmlFor={`${id}-position`}>表示位置</label><select autoFocus={item.kind === 'category'} id={`${id}-position`} className="form-input" value={position} onChange={event => setPosition(Number(event.target.value))}>{Array.from({ length }, (_, index) => <option key={index} value={index}>{index + 1} 番目{index === 0 ? '（先頭）' : index === length - 1 ? '（末尾）' : ''}</option>)}</select></div>
    <div className="flex flex-wrap justify-end gap-2"><button type="button" className="action-button" onClick={onCancel}>キャンセル</button><button type="submit" className="primary-button">移動する</button></div>
  </form>
}
