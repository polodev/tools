/** Search palette (⌘K), recents and icon tiles. Used by the tools app and the photo editor. */
import { CornerDownLeft, Search } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { create } from 'zustand'
import { ICONS } from './icons'
import './nav.css'
import { CATEGORIES, TOOLS, category, toolInfo, type ToolInfo } from './registry'
import { BASE, go } from './router'

export const cmdK = /Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘K' : 'Ctrl K'
export const toolUrl = (t: ToolInfo) => `${BASE}${t.id}/`

export function Tile({ id, size = 44 }: { id: string; size?: number }) {
  const Icon = ICONS[id]
  return (
    <span className="tile" style={{ background: category(toolInfo(id)!.category).color, width: size, height: size, borderRadius: size * 0.24 }}>
      <Icon size={size * 0.56} strokeWidth={size < 30 ? 2.2 : 1.9} />
    </span>
  )
}

const KEY = 'tools:recent'
const readRecent = (): string[] => { try { return JSON.parse(localStorage.getItem(KEY) || '[]') } catch { return [] } }
export const recentTools = () => readRecent().map(toolInfo).filter(t => !!t)
export function visited(id: string) {
  try { localStorage.setItem(KEY, JSON.stringify([id, ...readRecent().filter(x => x !== id)].slice(0, 5))) } catch { /* private mode */ }
}

export function findTools(query: string) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const score = (t: ToolInfo) => {
    const name = t.name.toLowerCase(), all = `${name} ${t.about} ${t.words} ${category(t.category).name}`.toLowerCase()
    return words.every(w => all.includes(w)) ? words.reduce((n, w) => n + (name.startsWith(w) ? 3 : name.includes(w) ? 2 : 0), 1) : 0
  }
  return TOOLS.map(t => ({ t, s: score(t) })).filter(x => x.s).sort((a, b) => b.s - a.s).map(x => x.t)
}

export const usePalette = create<{ open: boolean }>(() => ({ open: false }))
export const openPalette = () => usePalette.setState({ open: true })

/** `inApp`: open tools without reloading. The photo editor is a separate page, so it cannot. */
export function Palette({ inApp = false }: { inApp?: boolean }) {
  const open = usePalette(s => s.open)
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        e.stopPropagation()
        usePalette.setState(s => ({ open: !s.open }))
      }
    }
    addEventListener('keydown', key, true)
    return () => removeEventListener('keydown', key, true)
  }, [])
  return open ? <Panel inApp={inApp} /> : null
}

function Panel({ inApp }: { inApp: boolean }) {
  const [query, setQuery] = useState(''), [at, setAt] = useState(0)
  const box = useRef<HTMLDialogElement>(null), list = useRef<HTMLDivElement>(null)
  const close = () => usePalette.setState({ open: false })
  const groups = useMemo(() => {
    if (query.trim()) return [{ name: '', tools: findTools(query) }]
    const recent = recentTools()
    return [
      ...(recent.length ? [{ name: 'Recent', tools: recent }] : []),
      ...CATEGORIES.map(c => ({ name: c.name, tools: TOOLS.filter(t => t.category === c.id) })),
    ]
  }, [query])
  const flat = groups.flatMap(g => g.tools)
  useEffect(() => { box.current?.showModal() }, [])
  useEffect(() => { list.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' }) }, [at])
  const pick = (t: ToolInfo, newTab: boolean) => {
    close()
    if (newTab) window.open(toolUrl(t), '_blank')
    else if (inApp && !t.ownPage) go(toolUrl(t))
    else location.href = toolUrl(t)
  }
  let i = -1
  return (
    <dialog ref={box} className="palette" aria-label="Search tools" onClose={close} onPointerDown={e => { if (e.target === e.currentTarget) close() }}
      onKeyDown={e => {
        e.stopPropagation()
        const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
        if (step && flat.length) { e.preventDefault(); setAt((at + step + flat.length) % flat.length) }
        if (e.key === 'Enter' && flat[at]) { e.preventDefault(); pick(flat[at], e.metaKey || e.ctrlKey) }
      }}>
      <div className="palette-in">
        <label><Search size={18} /><input autoFocus placeholder="Search tools: pdf, qr, compress…" aria-label="Search tools" value={query} onChange={e => { setQuery(e.target.value); setAt(0) }} /></label>
        <div className="palette-list" role="listbox" ref={list}>
          {!flat.length && <p>No tool matches “{query}”</p>}
          {groups.map(g => (
            <div key={g.name}>
              {g.name && <h3>{g.name}</h3>}
              {g.tools.map(t => {
                const n = ++i
                return (
                  <button key={t.id} role="option" tabIndex={-1} aria-selected={n === at} onPointerMove={() => setAt(n)} onClick={e => pick(t, e.metaKey || e.ctrlKey)}>
                    <Tile id={t.id} size={26} /><b>{t.name}</b><span>{category(t.category).name}</span>
                  </button>
                )
              })}
            </div>
          ))}
        </div>
        <footer><span>↑↓ move</span><span><CornerDownLeft size={12} /> open</span><span>{cmdK[0] === '⌘' ? '⌘' : 'Ctrl'}+<CornerDownLeft size={12} /> new tab</span><span>esc close</span></footer>
      </div>
    </dialog>
  )
}
