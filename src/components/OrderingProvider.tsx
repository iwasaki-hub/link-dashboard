import { useRef } from 'react'
import type { ReactNode } from 'react'
import { DragDropProvider, KeyboardSensor, PointerSensor } from '@dnd-kit/react'
import { Accessibility, Feedback, PointerActivationConstraints } from '@dnd-kit/dom'
import type { DragDropManager } from '@dnd-kit/dom'
import type { DashboardData } from '../storage/dashboardStorage'
import type { DragSource, DropTarget } from '../utils/dashboardOrder'
import { applyDrop } from '../utils/dashboardOrder'

const instructions = 'SpaceまたはEnterで移動を開始し、矢印キーで移動、SpaceまたはEnterで確定、Escで中止します。Shiftと矢印キーで大きく移動します。移動メニューから位置を指定することもできます。'
class JapaneseAccessibility extends Accessibility {
  constructor(manager: DragDropManager) {
    super(manager, {
      screenReaderInstructions: { draggable: instructions },
      announcements: {
        dragstart: ({ operation }) => `${operation.source?.data.label ?? '項目'}の移動を開始しました。`,
        dragover: ({ operation }) => operation.target ? `移動先：${operation.target.data.label ?? '項目'}` : '移動先の外です。',
        dragend: event => event.canceled ? '移動を中止しました。' : 'ドラッグ操作を終了しました。保存結果を確認してください。',
      },
    })
  }
}
const sensors = [PointerSensor.configure({ activationConstraints: event => event.pointerType === 'touch'
  ? [new PointerActivationConstraints.Delay({ value: 250, tolerance: 5 })]
  : [new PointerActivationConstraints.Distance({ value: 6 })] }), KeyboardSensor]
const feedback = Feedback.configure({ feedback: 'clone', dropAnimation: null, keyboardTransition: null })

export function OrderingProvider({ data, disabled, onSave, children }: { data: DashboardData; disabled: boolean; onSave: (data: DashboardData) => boolean | Promise<boolean>; children: ReactNode }) {
  const snapshot = useRef(data)
  const suppressClick = useRef(false)
  const dragging = useRef(false)
  return <DragDropProvider sensors={sensors} plugins={defaults => [...defaults.filter(plugin => plugin !== Feedback && plugin !== Accessibility), feedback, JapaneseAccessibility]}
    onBeforeDragStart={event => { if (disabled || data.viewMode !== 'manual') event.preventDefault() }}
    onDragStart={() => { snapshot.current = data; suppressClick.current = true; dragging.current = true }}
    onDragEnd={async event => {
      dragging.current = false
      if (event.canceled || disabled || snapshot.current !== data) return
      const { source, target } = event.operation
      if (!source || !target) return
      const next = applyDrop(data, source.data as DragSource, target.data as DropTarget)
      if (next !== data) await onSave(next)
      requestAnimationFrame(() => {
        const handle = document.querySelector<HTMLButtonElement>(`[data-move-handle="${CSS.escape(String(source.id))}"]`)
        // Moving out of the selected category unmounts the original card.
        ;(handle ?? document.getElementById('main'))?.focus({ preventScroll: true })
      })
    }}>
    <div onPointerDownCapture={() => { suppressClick.current = false }} onKeyDownCapture={() => { if (!dragging.current) suppressClick.current = false }} onClickCapture={event => { if (suppressClick.current) { event.preventDefault(); event.stopPropagation(); suppressClick.current = false } }}>{children}</div>
  </DragDropProvider>
}
