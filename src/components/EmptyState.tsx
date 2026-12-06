import type { ReactNode } from 'react'

export function EmptyState({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return <div className="empty-state text-center"><h2 className="text-base font-semibold text-ink">{title}</h2>{description && <p className="mt-2">{description}</p>}{children && <div className="mt-4">{children}</div>}</div>
}
