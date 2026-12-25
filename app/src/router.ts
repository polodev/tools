import { useSyncExternalStore } from 'react'
import { TOOLS, toolInfo } from './registry'

/** Where the site lives: "/tools/" on GitHub Pages, "/" on its own domain. */
export const BASE = (() => {
  const parts = location.pathname.replace(/index\.html$/, '').split('/').filter(Boolean)
  if (TOOLS.some(t => t.id === parts.at(-1))) parts.pop()
  return parts.length ? `/${parts.join('/')}/` : '/'
})()

const read = () => location.pathname + location.hash
const listen = (f: () => void) => {
  addEventListener('popstate', f)
  return () => removeEventListener('popstate', f)
}
export function useRoute() {
  const at = useSyncExternalStore(listen, read)
  const [path, hash = ''] = at.split('#')
  const id = path.slice(BASE.length).split('/')[0]
  return { tool: toolInfo(id), tab: hash || 'all' }
}

export function go(href: string) {
  if (href !== read()) history.pushState(null, '', href)
  dispatchEvent(new PopStateEvent('popstate'))
  scrollTo(0, 0)
}
