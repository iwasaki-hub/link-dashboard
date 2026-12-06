import { useEffect, useId, useRef } from 'react'
import type { ReactNode } from 'react'

export function Dialog({ title, onClose, children, variant = 'dialog' }: { title: string; onClose: () => void; children: ReactNode; variant?: 'dialog' | 'drawer' }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const dialog = ref.current!
    const previous = document.activeElement
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    dialog.showModal()
    return () => {
      dialog.close()
      document.body.style.overflow = overflow
      if (previous instanceof HTMLElement && previous.isConnected) {
        const details = previous.closest('details')
        if (details && !details.open) details.querySelector('summary')?.focus()
        else previous.focus()
      } else {
        const add = document.getElementById('add-link')
        if (add instanceof HTMLButtonElement && !add.disabled) add.focus()
        else (document.getElementById('add-category') ?? document.getElementById('sidebar-toggle'))?.focus()
      }
    }
  }, [])
  return <dialog ref={ref} id={variant === 'drawer' ? 'workspace-navigation' : undefined} aria-labelledby={titleId} onCancel={event => { event.preventDefault(); onClose() }} className={variant === 'drawer' ? 'drawer-panel' : 'dialog-panel'}>
    <div className="mb-6 flex items-center justify-between gap-3"><h2 id={titleId} className="min-w-0 flex-1 text-xl font-semibold [overflow-wrap:anywhere]">{title}</h2><button type="button" onClick={onClose} aria-label="ダイアログを閉じる" className="action-button shrink-0">閉じる</button></div>
    {children}
  </dialog>
}
