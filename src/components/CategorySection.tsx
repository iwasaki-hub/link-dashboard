import type { DashboardLink, LinkCategory } from '../types/link'
import { Icon } from './Icon'
import { useDraggable, useDroppable } from '@dnd-kit/react'
import { DraggableLink } from './DraggableLink'
import { DragHandle } from './DragHandle'
import { useCallback } from 'react'
import { acceptsMoveTarget } from '../utils/dashboardOrder'

export function CategorySection({ category, index, disabled, dragDisabled, onAccess, onEditLink, onDeleteLink, onMoveLink, onMoveCategory, onEditCategory, onDeleteCategory }: { category: LinkCategory; index: number; disabled: boolean; dragDisabled: boolean; onAccess: (id: string, event: Event) => void; onEditLink: (link: DashboardLink) => void; onDeleteLink: (link: DashboardLink) => void; onMoveLink: (link: DashboardLink) => void; onMoveCategory: () => void; onEditCategory: () => void; onDeleteCategory: () => void }) {
  const headingId = `category-${category.id}`
  const id = `category:${category.id}`
  const { ref: dragRef, handleRef, isDragSource } = useDraggable({ id, type: 'category', disabled: dragDisabled, data: { kind: 'category', entityId: category.id, label: category.name } })
  const accept = useCallback((source: { id: string | number; type: unknown }) => acceptsMoveTarget(source, id, 'category'), [id])
  const { ref: dropRef, isDropTarget } = useDroppable({ id, accept, disabled: dragDisabled, data: { kind: 'category', entityId: category.id, categoryId: category.id, index, label: `${category.name}の位置` } })
  const setRef = useCallback((element: HTMLElement | null) => { dragRef(element); dropRef(element) }, [dragRef, dropRef])
  const { ref: zoneRef, isDropTarget: isZoneTarget } = useDroppable({ id: `zone:${category.id}`, accept: 'link', disabled: dragDisabled, collisionPriority: 0, data: { kind: 'zone', entityId: category.id, categoryId: category.id, index: category.links.length, label: `${category.name}の末尾` } })
  return (
    <section ref={setRef} aria-labelledby={headingId} className={`rounded-2xl ${isDropTarget ? 'outline-2 outline-offset-8 outline-[#c52b4b]' : ''} ${isDragSource ? 'opacity-50' : ''}`}>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1 [overflow-wrap:anywhere]"><h2 id={headingId} className="flex scroll-mt-6 items-center gap-2 text-xl font-semibold tracking-tight text-stone-900"><Icon name={category.id} />{category.name}</h2><p className="mt-1.5 text-sm text-stone-600">{category.description}</p></div>
        <div className="flex flex-wrap items-center gap-2"><span className="rounded-full border border-stone-200 px-3 py-1 text-xs leading-5 text-stone-600">{category.links.length} リンク</span><DragHandle handleRef={handleRef} handleId={`category:${category.id}`} label={category.name} disabled={dragDisabled} /><button disabled={dragDisabled} onClick={onMoveCategory} className="action-button" aria-label={`${category.name}の表示順を変更`}>並び替え</button><button disabled={disabled} onClick={onEditCategory} className="action-button" aria-label={`${category.name}を編集`}>編集</button><button disabled={disabled || category.links.length > 0} onClick={onDeleteCategory} className="action-button" aria-label={`${category.name}を削除`} aria-describedby={category.links.length ? `${headingId}-delete-hint` : undefined}>削除</button></div>
      </div>
      {category.links.length > 0 && <p id={`${headingId}-delete-hint`} className="mb-4 text-xs text-stone-600">カテゴリーを削除するには、リンクを移動または削除してください。</p>}
      <div ref={zoneRef} className={`min-h-24 rounded-2xl pb-4 ${isZoneTarget ? 'bg-[#fff0f3] outline-2 outline-offset-4 outline-[#c52b4b]' : ''}`}>
      {category.links.length === 0 && <p className="rounded-2xl border border-dashed border-stone-300 bg-stone-50 p-6 text-sm text-stone-600">ここにリンクをドロップするか、「リンクを追加」から登録できます。</p>}
      <ul className="grid min-w-0 grid-cols-1 gap-x-5 gap-y-7 sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-6">
        {category.links.map((link, linkIndex) => <DraggableLink key={link.id} link={link} categoryId={category.id} index={linkIndex} disabled={disabled} dragDisabled={dragDisabled} onAccess={onAccess} onEdit={() => onEditLink(link)} onDelete={() => onDeleteLink(link)} onMove={() => onMoveLink(link)} />)}
      </ul>
      </div>
    </section>
  )
}
