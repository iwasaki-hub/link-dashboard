import type { Ref } from 'react'

export function DragHandle({ handleRef, label, disabled, className = '', handleId }: { handleRef: Ref<HTMLButtonElement>; label: string; disabled: boolean; className?: string; handleId: string }) {
  return <button ref={handleRef} type="button" disabled={disabled} data-move-handle={handleId} aria-label={`${label}をドラッグして移動`} title="ドラッグして移動（キーボードでも操作できます）" className={`flex size-11 shrink-0 touch-none cursor-grab items-center justify-center rounded-full border border-stone-200 bg-white/95 text-stone-600 active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-50 ${className}`} onClick={event => { event.preventDefault(); event.stopPropagation() }}>
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="currentColor">{[7, 12, 17].flatMap(y => [9, 15].map(x => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.5" />))}</svg>
  </button>
}
