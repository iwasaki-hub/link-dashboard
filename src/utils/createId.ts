/** getRandomValues also works when developing over HTTP on the local network. */
export function createId(): string {
  return `user-${Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('')}`
}
