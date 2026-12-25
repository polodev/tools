import { BringToFront, ChevronDown, ChevronRight, ClipboardPaste, Copy, CopyPlus, Download, FolderOpen, ImageUp, Maximize, Minus, Plus, Redo2, Search, SendToBack, Trash2, Undo2 } from 'lucide-react'
import { Fragment, useEffect, useRef, useState } from 'react'
import { Palette, cmdK, openPalette, visited } from '../../../app/src/nav'
import { editor } from '../core/editor'
import type { Format } from '../core/files'
import { set, useStore } from '../core/store'
import { TOOLS, toolById } from '../tools'
import { Slider } from './controls'
import { CropBox } from './CropBox'
import { bindInput, dismiss, mod, pasteButton, pickFile, receive } from './input'
import { LookPanel } from './panels'

const choose = () => pickFile(f => receive(f, f.name))

export function App() {
  const host = useRef<HTMLDivElement>(null)
  const open = useStore(s => s.open), toast = useStore(s => s.toast)
  useEffect(() => visited('photo-editor'), [])
  useEffect(() => {
    const unmount = editor.mount(host.current!), unbind = bindInput()
    return () => { unbind(); unmount() }
  }, [])
  return (
    <div className="app" data-open={open}>
      <TopBar />
      {open && <Rail />}
      <main className="stage">
        <div ref={host} className="host" />
        <CropBox />
        {open ? <Zoom /> : <Welcome />}
      </main>
      {open && <Side />}
      <Incoming />
      <Palette />
      <div className="toasts" role="status">{toast && <div key={toast.id} className={toast.bad ? 'toast bad' : 'toast'}>{toast.text}</div>}</div>
      <div className="drop">Drop the image anywhere</div>
    </div>
  )
}

function TopBar() {
  const { open, canUndo, canRedo } = useStore()
  const pending = useStore(s => !!s.crop || s.straighten !== 0)
  return (
    <header>
      <nav className="crumbs" aria-label="Breadcrumb">
        <a href="../" title="All tools"><img src="../icon.svg" alt="" width={24} height={24} /><span>Tools</span></a>
        <ChevronRight size={14} /><a href="../#photo">Photo</a>
        <ChevronRight size={14} /><h1>Photo editor</h1>
      </nav>
      <button className="icon find" onClick={openPalette} aria-label="Search tools" title={`Search tools (${cmdK})`}><Search size={17} /></button>
      <button className="btn quiet" onClick={choose} title={`Open (${mod}O)`}><FolderOpen size={17} /><span>Open</span></button>
      {open && (
        <>
          <div className="pair">
            <button className="icon" disabled={!canUndo && !pending} onClick={() => editor.undo()} aria-label="Undo" title={`Undo (${mod}Z)`}><Undo2 size={18} /></button>
            <button className="icon" disabled={!canRedo} onClick={() => editor.redo()} aria-label="Redo" title={`Redo (${mod}⇧Z)`}><Redo2 size={18} /></button>
          </div>
          <div className="gap" />
          <button className="btn" onClick={() => editor.copy()} title={`Copy image (${mod}C)`}><Copy size={17} />Copy</button>
          <SaveMenu />
        </>
      )}
    </header>
  )
}

const FORMATS: [Format, string, string][] = [
  ['png', 'PNG', 'Best for screenshots'], ['jpg', 'JPG', 'Best for photos'], ['webp', 'WebP', 'Smallest file'], ['pdf', 'PDF', 'One page'],
]

function SaveMenu() {
  const format = useStore(s => s.format), quality = useStore(s => s.quality)
  const [show, setShow] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!show) return
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) setShow(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setShow(false) } }
    window.addEventListener('pointerdown', away, true)
    window.addEventListener('keydown', esc, true)
    return () => { window.removeEventListener('pointerdown', away, true); window.removeEventListener('keydown', esc, true) }
  }, [show])
  return (
    <div className="save" ref={box}>
      <button className="btn main" onClick={() => editor.download()} title={`Download (${mod}S)`}><Download size={17} /><span>Download</span></button>
      <button className="btn main more" aria-label="File type" aria-expanded={show} onClick={() => setShow(!show)}>{format === 'webp' ? 'WebP' : format.toUpperCase()}<ChevronDown size={15} /></button>
      {show && (
        <div className="menu">
          {FORMATS.map(([id, name, note]) => (
            <button key={id} aria-pressed={format === id} onClick={() => { set({ format: id }); if (id === 'png') setShow(false) }}><b>{name}</b>{note}</button>
          ))}
          {format !== 'png' && <Slider label="Quality" value={quality} min={30} max={100} reset={90} unit="%" onChange={q => set({ quality: q })} />}
        </div>
      )}
    </div>
  )
}

function Rail() {
  const cur = useStore(s => s.tool)
  return (
    <nav className="rail" aria-label="Tools">
      {TOOLS.map((t, i) => (
        <Fragment key={t.id}>
          {i > 0 && t.group !== TOOLS[i - 1].group && <hr />}
          <button aria-pressed={cur === t.id} onClick={() => editor.setTool(t.id)} title={t.key ? `${t.label} (${t.key.toUpperCase()})` : t.label}>
            <t.icon size={19} strokeWidth={1.8} />{t.label}
          </button>
        </Fragment>
      ))}
    </nav>
  )
}

function Side() {
  const id = useStore(s => s.tool), selected = useStore(s => s.selected), looks = useStore(s => s.looks)
  const tool = toolById(id)!, picked = selected && toolById(selected.tool)
  if (selected) return (
    <aside>
      <h2>{selected.count > 1 ? `${selected.count} selected` : picked?.label}</h2>
      {picked && <LookPanel look={selected.look} tool={picked.id} />}
      <div className="tools4">
        <button className="icon" onClick={() => editor.duplicate()} title={`Duplicate (${mod}D)`} aria-label="Duplicate"><CopyPlus size={18} /></button>
        <button className="icon" onClick={() => editor.reorder('front')} title="Bring to front" aria-label="Bring to front"><BringToFront size={18} /></button>
        <button className="icon" onClick={() => editor.reorder('back')} title="Send to back" aria-label="Send to back"><SendToBack size={18} /></button>
        <button className="icon" onClick={() => editor.removeSelected()} title="Delete" aria-label="Delete"><Trash2 size={18} /></button>
      </div>
    </aside>
  )
  return (
    <aside>
      <h2>{tool.label}</h2>
      <p className="hint">{tool.hint}</p>
      {tool.Panel ? <tool.Panel /> : tool.style && <LookPanel look={{ ...tool.style, ...looks[id] }} tool={id} />}
    </aside>
  )
}

function Zoom() {
  const zoom = useStore(s => s.zoom), width = useStore(s => s.width), height = useStore(s => s.height)
  const cropping = useStore(s => !!s.crop)
  return (
    <div className="zoom" data-cropping={cropping}>
      <span>{width} × {height}</span>
      <button className="icon" onClick={() => editor.zoomTo(zoom / 1.25)} aria-label="Zoom out"><Minus size={15} /></button>
      <button className="pct" onClick={() => editor.zoomTo(1)} title={`Actual size (${mod}1)`}>{Math.round(zoom * 100)}%</button>
      <button className="icon" onClick={() => editor.zoomTo(zoom * 1.25)} aria-label="Zoom in"><Plus size={15} /></button>
      <button className="icon" onClick={() => editor.fit()} aria-label="Fit to screen" title={`Fit to screen (${mod}0)`}><Maximize size={15} /></button>
    </div>
  )
}

function Welcome() {
  return (
    <div className="welcome">
      {matchMedia('(pointer: coarse)').matches
        ? <p className="big">Edit a photo</p>
        : <p className="big">Paste a photo<br />with <kbd>{mod}V</kbd></p>}
      <p>{matchMedia('(pointer: coarse)').matches ? 'Edit it, then copy or download the result.' : 'or drop one here. Edit it, then copy or download the result.'}</p>
      <div>
        <button className="btn main" onClick={choose}><ImageUp size={18} />Choose photo</button>
        <button className="btn" onClick={pasteButton}><ClipboardPaste size={18} />Paste</button>
      </div>
      <small>Your photos stay on this device. Nothing is uploaded.</small>
    </div>
  )
}

function Incoming() {
  const inc = useStore(s => s.incoming)
  if (!inc) return null
  return (
    <div className="scrim" onPointerDown={e => { if (e.target === e.currentTarget) dismiss() }}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label="New image">
        <img src={inc.url} alt="The new image" />
        <div>
          <button className="btn main" autoFocus onClick={() => { void editor.open(inc.blob, inc.name); dismiss() }}>Edit this image</button>
          <button className="btn" onClick={() => { void editor.place(inc.blob); dismiss() }}>Add on top of the current photo</button>
          <button className="btn quiet" onClick={dismiss}>Cancel</button>
        </div>
      </div>
    </div>
  )
}
