import { useCallback } from 'react'
import { useDraggable, useDroppable } from '@dnd-kit/react'
import type { LinkCategory } from '../types/link'
import { acceptsMoveTarget } from '../utils/dashboardOrder'
import { DragHandle } from './DragHandle'
import { CardActions } from './CardActions'
import { Icon } from './Icon'

interface Props {
  category: LinkCategory; index: number; active: boolean; collapsed: boolean; disabled: boolean; dragDisabled: boolean
  onSelect: () => void; onEdit: () => void; onDelete: () => void; onMove: () => void
}
export function CategoryNavigation({ category, index, active, collapsed, disabled, dragDisabled, onSelect, onEdit, onDelete, onMove }: Props) {
  const id = `sidebar-category:${category.id}`
  const { ref: dragRef, handleRef, isDragSource } = useDraggable({ id, type: 'category', disabled: dragDisabled || collapsed, data: { kind: 'category', entityId: category.id, label: category.name } })
  const accept = useCallback((source: { id: string | number; type: unknown }) => acceptsMoveTarget(source, id, 'category') && source.id !== `category:${category.id}`, [id, category.id])
  const { ref: dropRef, isDropTarget } = useDroppable({ id, accept, disabled: dragDisabled, data: { kind: 'category', entityId: category.id, categoryId: category.id, index, label: `${category.name}の位置` } })
  const { ref: zoneRef, isDropTarget: isZoneTarget } = useDroppable({ id: `sidebar-zone:${category.id}`, accept: 'link', disabled: dragDisabled, data: { kind: 'zone', entityId: category.id, categoryId: category.id, index: category.links.length, label: `${category.name}へ移動` } })
  const setRef = useCallback((element: HTMLLIElement | null) => { dragRef(element); dropRef(element); zoneRef(element) }, [dragRef, dropRef, zoneRef])
  return <li ref={setRef} className={`relative flex min-w-0 items-center rounded-control ${active ? 'bg-selected' : ''} ${isDropTarget || isZoneTarget ? 'outline-2 outline-offset-2 outline-brand' : ''} ${isDragSource ? 'opacity-50' : ''}`}>
    {!collapsed && <DragHandle handleRef={handleRef} handleId={id} label={category.name} disabled={dragDisabled} className="h-8 w-8 rounded-control border-0 bg-transparent" />}
    <button className={`nav-button ${collapsed ? 'justify-center px-0' : 'gap-2 px-1'}`} aria-current={active ? 'page' : undefined} aria-label={`${category.name}、${category.links.length}リンク`} title={`${category.name} (${category.links.length})`} onClick={onSelect}>
      <Icon name="folder" className="size-4 shrink-0" /><span className={collapsed ? 'sr-only' : 'min-w-0 flex-1 truncate'}>{category.name}</span>{!collapsed && <span className="text-xs tabular-nums">{category.links.length}</span>}
    </button>
    {!collapsed && <CardActions inline name={category.name} disabled={disabled} moveDisabled={dragDisabled} deleteDisabled={disabled || category.links.length > 0} onEdit={onEdit} onDelete={onDelete} onMove={onMove} />}
  </li>
}
