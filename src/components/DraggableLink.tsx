import { useDraggable, useDroppable } from '@dnd-kit/react'
import type { DashboardLink } from '../types/link'
import { LinkCard } from './LinkCard'
import { CardActions } from './CardActions'
import { DragHandle } from './DragHandle'
import { useCallback } from 'react'
import { acceptsMoveTarget } from '../utils/dashboardOrder'

export function DraggableLink({ link, categoryId, index, disabled, dragDisabled, onAccess, onEdit, onDelete, onMove }: { link: DashboardLink; categoryId: string; index: number; disabled: boolean; dragDisabled: boolean; onAccess: (id: string, event: Event) => void; onEdit: () => void; onDelete: () => void; onMove: () => void }) {
  const id = `link:${link.id}`
  const { ref: dragRef, handleRef, isDragSource } = useDraggable({ id, type: 'link', disabled: dragDisabled, data: { kind: 'link', entityId: link.id, label: link.name } })
  const accept = useCallback((source: { id: string | number; type: unknown }) => acceptsMoveTarget(source, id, 'link'), [id])
  const { ref: dropRef, isDropTarget } = useDroppable({ id, accept, disabled: dragDisabled, collisionPriority: 10, data: { kind: 'link', entityId: link.id, categoryId, index, label: `${link.name}の位置` } })
  const setRef = useCallback((element: HTMLLIElement | null) => { dragRef(element); dropRef(element) }, [dragRef, dropRef])
  return <li ref={setRef} className={`relative min-w-0 rounded-card ${isDropTarget ? 'outline-2 outline-offset-4 outline-brand' : ''} ${isDragSource ? 'opacity-50' : ''}`}>
    <LinkCard link={link} onAccess={onAccess} controls={<>
      <DragHandle handleRef={handleRef} handleId={id} label={link.name} disabled={dragDisabled} className="h-8 w-8 border-0" />
      <CardActions inline compact name={link.name} disabled={disabled} moveDisabled={dragDisabled} onEdit={onEdit} onDelete={onDelete} onMove={onMove} />
    </>} />
  </li>
}
