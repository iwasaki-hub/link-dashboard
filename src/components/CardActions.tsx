import { useRef } from 'react'

export function CardActions({ name, disabled, moveDisabled = disabled, deleteDisabled = disabled, inline = false, compact = false, onEdit, onDelete, onMove }: { name: string; disabled: boolean; moveDisabled?: boolean; deleteDisabled?: boolean; inline?: boolean; compact?: boolean; onEdit: () => void; onDelete: () => void; onMove: () => void }) {
  const ref = useRef<HTMLDetailsElement>(null)
  return <details ref={ref} className={inline ? 'relative z-10 shrink-0' : 'absolute top-3 right-3 z-10'} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false }} onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); ref.current!.open = false; ref.current!.querySelector('summary')?.focus() } }}>
    <summary aria-label={`${name}の操作`} className={inline ? `icon-button cursor-pointer list-none text-xl ${compact ? 'h-8 w-8' : ''}` : 'flex size-11 cursor-pointer list-none items-center justify-center rounded-full border border-line bg-canvas text-xl hover:bg-surface'}>⋯</summary>
    <div className={`absolute right-0 w-36 rounded-control border border-line bg-canvas p-1 shadow-soft ${compact ? 'bottom-full mb-2' : 'mt-2'}`}>
      <button type="button" disabled={disabled} className="action-button w-full" onClick={() => { ref.current!.open = false; onEdit() }}>編集</button>
      <button type="button" disabled={moveDisabled} className="action-button w-full" onClick={() => { ref.current!.open = false; onMove() }}>移動・並び替え</button>
      <button type="button" disabled={deleteDisabled} className="action-button w-full text-danger" onClick={() => { ref.current!.open = false; onDelete() }}>削除</button>
      {deleteDisabled && !disabled && <p className="px-2 py-1 text-xs text-muted">リンクを移動・削除後に削除できます。</p>}
    </div>
  </details>
}
