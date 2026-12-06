import type { ReactNode } from 'react'

const shapes: Record<string, ReactNode> = {
  link: <><path d="m10 13 4-4M8 15l-1 1a3.5 3.5 0 0 1-5-5l4-4a3.5 3.5 0 0 1 5 0M13 9l1-1a3.5 3.5 0 0 1 5 5l-4 4a3.5 3.5 0 0 1-5 0" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7h.01" /></>,
  search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" /></>,
  close: <path d="m6 6 12 12M6 18 18 6" />,
  plus: <path d="M12 5v14M5 12h14" />,
  sidebar: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M9 4v16M5.5 8h1M5.5 12h1" /></>,
  star: <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z" />,
  heart: <path d="M12 20 4 12a5 5 0 0 1 8-6 5 5 0 0 1 8 6z" />,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  folder: <path d="M3 8V5a1 1 0 0 1 1-1h5l2 3h9a1 1 0 0 1 1 1v11H3z" />,
  settings: <><circle cx="12" cy="12" r="3" /><path d="m9 3-1 3-3 1-2 4 2 3v4l4 2 3-1 3 1 4-2v-4l2-3-2-4-3-1-1-3z" /></>,
  notion: <><path d="M6 21V3h12v18M9 17V7l6 10V7" /><path d="M4 3h16v18H4z" /></>,
  gmail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 6 9 7 9-7" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4m10-4v4M3 10h18M8 14h2m4 0h2m-8 3h2" /></>,
  github: <><path d="m8 4-3 1v5c0 4 3 6 7 6s7-2 7-6V5l-3-1-2 2h-4zM9 21v-5m6 5v-5M9 18H6c-2 0-2-3-4-3" /><path d="M9 10h.01M15 10h.01" /></>,
  mdn: <><path d="m8 6-6 6 6 6m8-12 6 6-6 6M14 3l-4 18" /></>,
  tailwind: <><path d="M2 10c2-5 5-5 8-2s6 3 10-1M4 17c2-5 5-5 8-2s6 3 10-1" /></>,
  figma: <><rect x="5" y="2" width="14" height="7" rx="3.5" /><path d="M12 2v14a3.5 3.5 0 1 1-3.5-3.5H12M8.5 9a3.5 3.5 0 0 0 0 7" /><circle cx="15.5" cy="12.5" r="3.5" /></>,
  zenn: <><path d="M13 4 3 20h5L18 4zm5 9-4 7h5l3-7" /></>,
  wikipedia: <><path d="m2 5 5 15 5-11 5 11 5-15M1 5h5m3 0h6m3 0h5M10 5l2 4 2-4" /></>,
  everyday: <><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 8h8M8 12h8M8 16h5" /></>,
  development: <><path d="m8 6-6 6 6 6m8-12 6 6-6 6M14 3l-4 18" /></>,
  inspiration: <><path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z" /></>,
  external: <><path d="M14 3h7v7m0-7L10 14M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5" /></>,
  dashboard: <><rect x="3" y="3" width="7" height="7" rx="2" /><rect x="14" y="3" width="7" height="7" rx="2" /><rect x="3" y="14" width="7" height="7" rx="2" /><rect x="14" y="14" width="7" height="7" rx="2" /></>,
}

/** Decorative icons accompany visible text; no external requests or icon font needed. */
export function Icon({ name, className = 'size-5 shrink-0' }: { name: string; className?: string }) {
  return <svg aria-hidden="true" focusable="false" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{Object.hasOwn(shapes, name) ? shapes[name] : shapes.external}</svg>
}
