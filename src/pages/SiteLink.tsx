import type { AnchorHTMLAttributes, MouseEvent } from 'react'
import { navigate } from './navigation'

export function SiteLink({ href, onClick, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: '/' | '/login' | '/dashboard' }) {
  function activate(event: MouseEvent<HTMLAnchorElement>) {
    onClick?.(event)
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || props.target || props.download) return
    event.preventDefault()
    navigate(href)
  }
  return <a {...props} href={href} onClick={activate} />
}
