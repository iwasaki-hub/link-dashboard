export const MAX_FAVICON_BYTES = 16384
export const MAX_FAVICON_DATA_URL = 22000
/** Only small raster PNG/ICO data URLs. Never accept remote URLs, HTML or SVG. */
export function validFavicon(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > MAX_FAVICON_DATA_URL) return false
  const match = /^data:image\/(png|x-icon);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value)
  if (!match || match[2].length % 4 !== 0) return false
  try {
    const binary = atob(match[2])
    if (binary.length < 24 || binary.length > MAX_FAVICON_BYTES) return false
    const bytes = Uint8Array.from(binary, char => char.charCodeAt(0))
    const view = new DataView(bytes.buffer)
    if (match[1] === 'png') return [137,80,78,71,13,10,26,10].every((byte, i) => bytes[i] === byte) && binary.slice(12,16) === 'IHDR' && view.getUint32(16) > 0 && view.getUint32(16) <= 256 && view.getUint32(20) > 0 && view.getUint32(20) <= 256
    const count = view.getUint16(4, true)
    if (view.getUint16(0, true) !== 0 || view.getUint16(2, true) !== 1 || count < 1 || count > 16 || bytes.length < 6 + count * 16) return false
    for (let index = 0; index < count; index++) {
      const position = 6 + index * 16
      const size = view.getUint32(position + 8, true); const offset = view.getUint32(position + 12, true)
      if (!size || offset < 6 + count * 16 || offset + size > bytes.length) return false
    }
    return true
  } catch { return false }
}
