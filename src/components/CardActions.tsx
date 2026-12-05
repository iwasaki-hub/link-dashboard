import { useRef } from 'react'

export function CardActions({ name, disabled, moveDisabled = disabled, onEdit, onDelete, onMove }: { name: string; disabled: boolean; moveDisabled?: boolean; onEdit: () => void; onDelete: () => void; onMove: () => void }) {
  const ref = useRef<HTMLDetailsElement>(null)
  return <details ref={ref} className="absolute top-3 right-3 z-10" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false }} onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); ref.current!.open = false; ref.current!.querySelector('summary')?.focus() } }}>
    <summary aria-label={`${name}の操作`} className="flex size-11 cursor-pointer list-none items-center justify-center rounded-full border border-stone-200 bg-white text-xl shadow-sm hover:bg-stone-50">⋯</summary>
    <div className="absolute right-0 mt-2 w-36 rounded-xl border border-stone-200 bg-white p-1 shadow-lg">
      <button type="button" disabled={disabled} className="action-button w-full" onClick={() => { ref.current!.open = false; onEdit() }}>編集</button>
      <button type="button" disabled={moveDisabled} className="action-button w-full" onClick={() => { ref.current!.open = false; onMove() }}>移動・並び替え</button>
      <button type="button" disabled={disabled} className="action-button w-full text-red-800" onClick={() => { ref.current!.open = false; onDelete() }}>削除</button>
    </div>
  </details>
}
