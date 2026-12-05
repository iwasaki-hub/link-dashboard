import { useEffect, useId, useRef } from 'react'
import type { ReactNode } from 'react'

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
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
        else document.getElementById('add-category')?.focus()
      }
    }
  }, [])
  return <dialog ref={ref} aria-labelledby={titleId} onCancel={event => { event.preventDefault(); onClose() }} className="m-auto max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-lg overflow-y-auto rounded-2xl border border-stone-200 bg-white p-5 text-stone-800 shadow-xl backdrop:bg-black/40 sm:p-7">
    <div className="mb-6 flex items-center justify-between gap-3"><h2 id={titleId} className="text-xl font-semibold">{title}</h2><button type="button" onClick={onClose} aria-label="ダイアログを閉じる" className="action-button">閉じる</button></div>
    {children}
  </dialog>
}
