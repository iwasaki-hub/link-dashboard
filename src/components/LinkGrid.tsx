import type { ReactNode } from 'react'

export function LinkGrid({ children }: { children: ReactNode }) {
  return <ul className="link-grid">{children}</ul>
}
