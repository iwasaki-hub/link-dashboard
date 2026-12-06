import { Parser } from 'htmlparser2'
import { fetchPublic } from './safeFetch.ts'

export interface SiteMetadata { name: string; description: string }
const clean = (text: string, limit: number) => Array.from(text, char => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127 ? ' ' : char).join('').replace(/\s+/g, ' ').trim().slice(0, limit)
export function parseMetadata(html: string, base: URL) {
  let title = ''; let inTitle = false; let titleSeen = false; let ogTitle = ''; let description = ''; let ogDescription = ''
  const parser = new Parser({
    onopentag(name, attrs) {
      if (name === 'title') { inTitle = !titleSeen; titleSeen = true }
      if (name === 'meta') {
        const key = (attrs.property ?? attrs.name ?? '').toLowerCase()
        if (key === 'og:title' && !ogTitle) ogTitle = attrs.content ?? ''
        if (key === 'description' && !description) description = attrs.content ?? ''
        if (key === 'og:description' && !ogDescription) ogDescription = attrs.content ?? ''
      }

    },
    ontext(text) { if (inTitle && title.length < 1024) title += text.slice(0, 1024 - title.length) },
    onclosetag(name) { if (name === 'title') inTitle = false },
  }, { decodeEntities: true })
  parser.write(html); parser.end()
  return { name: clean(ogTitle, 100) || clean(title, 100) || base.hostname.slice(0,100), description: clean(ogDescription, 500) || clean(description, 500) }
}
type Fetcher = typeof fetchPublic
export async function collectMetadata(input: string, signal: AbortSignal, fetcher: Fetcher = fetchPublic): Promise<SiteMetadata> {
  const page = await fetcher(input, 512 * 1024, signal)
  if (!/^(text\/html|application\/xhtml\+xml)(?:;|$)/i.test(page.contentType)) throw new Error('Not HTML')
  const charset = /charset\s*=\s*["']?([\w-]+)/i.exec(page.contentType)?.[1] ?? /<meta[^>]+charset\s*=\s*["']?([\w-]+)/i.exec(page.body.subarray(0,4096).toString('ascii'))?.[1] ?? 'utf-8'
  let html: string
  try { html = new TextDecoder(charset).decode(page.body) } catch { html = page.body.toString('utf8') }
  return parseMetadata(html, page.url)
}
