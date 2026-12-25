import { ChevronRight, Menu, PanelLeft, Search } from 'lucide-react'
import { Component, Suspense, lazy, useEffect, useState, type ComponentType, type MouseEvent, type ReactNode } from 'react'
import { Toasts, useSaved } from './kit'
import { Palette, Tile, cmdK, findTools, openPalette, recentTools, toolUrl, visited } from './nav'
import { clockText, PHASES, setPageTitle, usePomodoro } from './pomodoro'
import { CATEGORIES, TOOLS, category, type ToolInfo } from './registry'
import { BASE, go, useRoute } from './router'

const files = import.meta.glob<{ default: ComponentType }>('./tools/*.tsx')
const pages: Record<string, ComponentType> = Object.fromEntries(
  Object.entries(files).map(([p, load]) => [p.match(/([\w-]+)\.tsx$/)![1], lazy(load)]))

/** A real link (middle click and copy work) that opens in place. */
function Link({ to, reload, children, ...rest }: { to: string; reload?: boolean; children: ReactNode; title?: string; className?: string; 'aria-current'?: 'page' | 'true' }) {
  const click = (e: MouseEvent) => {
    if (reload || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return
    e.preventDefault()
    go(to)
  }
  return <a href={to} onClick={click} {...rest}>{children}</a>
}
const ToolLink = ({ t, children, ...rest }: { t: ToolInfo; children: ReactNode; title?: string; className?: string; 'aria-current'?: 'page' }) =>
  <Link to={toolUrl(t)} reload={t.ownPage} {...rest}>{children}</Link>

export function App() {
  const { tool, tab } = useRoute()
  const [side, setSide] = useSaved('sidebar', true)
  const [drawer, setDrawer] = useState(false)
  useEffect(() => {
    setDrawer(false)
    if (tool) visited(tool.id)
    setPageTitle(tool ? `${tool.name} | Tools` : 'Tools')
    document.querySelector('link[rel=icon]')?.setAttribute('href', `${BASE}${tool ? `${tool.id}/` : ''}icon.svg`)
  }, [tool, tab])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawer(false)
      if (e.key !== '/' || e.metaKey || e.ctrlKey || (e.target as HTMLElement).closest('input, textarea, select')) return
      e.preventDefault()
      openPalette()
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [])
  return (
    <div className="shell" data-side={side} data-drawer={drawer}>
      <aside className="side">
        <Link to={BASE} className="brand"><img src={`${BASE}icon.svg`} alt="" width={26} height={26} />Tools</Link>
        <nav aria-label="Tools">
          {CATEGORIES.map(c => (
            <section key={c.id}>
              <h2>{c.name}</h2>
              {TOOLS.filter(t => t.category === c.id).map(t => <ToolLink key={t.id} t={t} aria-current={t === tool ? 'page' : undefined}><Tile id={t.id} size={24} />{t.name}</ToolLink>)}
            </section>
          ))}
        </nav>
      </aside>
      <div className="shade" onClick={() => setDrawer(false)} />
      <div className="body">
        <header className="top">
          <button className="icon wide-only" onClick={() => setSide(!side)} aria-label={side ? 'Hide sidebar' : 'Show sidebar'}><PanelLeft size={18} /></button>
          <button className="icon small-only" onClick={() => setDrawer(true)} aria-label="All tools"><Menu size={20} /></button>
          <button className="find" onClick={openPalette}><Search size={16} /><span>Search tools</span><kbd>{cmdK}</kbd></button>
          {tool?.id !== 'pomodoro' && <RunningTimer />}
        </header>
        {tool ? <ToolPage tool={tool} key={tool.id} /> : <Home tab={tab} />}
      </div>
      <Palette inApp />
      <Toasts />
    </div>
  )
}

/** Keeps the Pomodoro in sight while other tools are open. */
function RunningTimer() {
  const { state, left } = usePomodoro()
  if (state.status === 'ready') return null
  return <Link to={`${BASE}pomodoro/`} className="mini-timer"><i data-phase={state.phase} />{clockText(left)}<span>{state.status === 'paused' ? 'Paused' : PHASES[state.phase]}</span></Link>
}

function Home({ tab }: { tab: string }) {
  const [recent] = useState(recentTools), [query, setQuery] = useState('')
  const found = query.trim() ? findTools(query) : TOOLS
  useEffect(() => { document.getElementById(tab)?.scrollIntoView({ block: 'center' }) }, [tab])
  const chips = (tools: ToolInfo[]) => <div className="chips">{tools.map(t => <ToolLink key={t.id} t={t} title={t.about}><Tile id={t.id} size={28} />{t.name}</ToolLink>)}</div>
  return (
    <main className="home">
      <h1>Tools</h1>
      <p className="lead">Open any tool below<span className="keys">, or press <kbd>{cmdK}</kbd> from anywhere</span>. Your files stay on your device.</p>
      <label className="big-find"><Search size={20} />
        <input type="search" autoFocus={matchMedia('(pointer: fine)').matches} placeholder="Search tools" aria-label="Search tools" value={query} onChange={e => setQuery(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Escape') setQuery('')
            if (e.key === 'Enter' && query.trim() && found[0]) found[0].ownPage ? (location.href = toolUrl(found[0])) : go(toolUrl(found[0]))
          }} />
      </label>
      {!found.length && <p className="lead">No tool matches “{query}”.</p>}
      {!query.trim() && recent.length > 0 && <section><h2>Recent</h2>{chips(recent)}</section>}
      {CATEGORIES.map(c => ({ c, tools: found.filter(t => t.category === c.id) })).filter(g => g.tools.length).map(({ c, tools }) => (
        <section key={c.id} id={c.id} style={{ '--cat': c.color } as React.CSSProperties}><h2>{c.name}</h2>{chips(tools)}</section>
      ))}
    </main>
  )
}

function ToolPage({ tool }: { tool: ToolInfo }) {
  const Page = pages[tool.id], cat = category(tool.category)
  return (
    <main className="tool">
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link to={BASE}>Tools</Link><ChevronRight size={14} />
        <Link to={`${BASE}#${cat.id}`}>{cat.name}</Link><ChevronRight size={14} />
        <span aria-current="page">{tool.name}</span>
      </nav>
      <div className="title"><Tile id={tool.id} size={48} /><div><h1>{tool.name}</h1><p>{tool.about}</p></div></div>
      <Guard><Suspense fallback={<p className="note">Loading…</p>}><Page /></Suspense></Guard>
    </main>
  )
}

/** After a new release an open page may ask for files that no longer exist. */
class Guard extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(e: unknown) { console.error(e) }
  render() {
    if (!this.state.failed) return this.props.children
    return <div className="stack"><p>This tool could not load. Check your connection and reload the page.</p><button className="btn main" onClick={() => location.reload()}>Reload</button></div>
  }
}
