import { ArrowLeft, ArrowRight, Download, RotateCw, Scissors, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Drop, PDF, Input, moved, save, saveZip, stem, useBusy } from '../kit'
import { editPdf, openPdf, pdfBlob, renderPage } from '../pdf'

interface Page { key: number; file: File; n: number; turn: number; img?: string }
let next = 1

export default function PdfOrganizer() {
  const [pages, setPages] = useState<Page[]>([]), [on, setOn] = useState<Set<number>>(new Set())
  const [range, setRange] = useState(''), [target, setTarget] = useState(-1)
  const [busy, run] = useBusy()
  const drag = useRef(-1), alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  const files = new Set(pages.map(p => p.file)).size

  const add = (list: File[]) => run('Opening…', async () => {
    for (const file of list) {
      const pdf = await openPdf(file)
      const mine: Page[] = Array.from({ length: pdf.numPages }, (_, i) => ({ key: next++, file, n: i + 1, turn: 0 }))
      setPages(p => [...p, ...mine])
      // Thumbnails fill in behind; the buttons work straight away.
      void (async () => {
        for (const m of mine) {
          if (!alive.current) break
          const { canvas, page } = await renderPage(pdf, m.n, { width: 220 })
          const img = canvas.toDataURL('image/jpeg', 0.7)
          page.cleanup()
          setPages(p => p.map(x => (x.key === m.key ? { ...x, img } : x)))
        }
        await pdf.loadingTask.destroy()
      })().catch(e => console.warn(e))
    }
  })
  const build = async (list: Page[]) => {
    const { PDFDocument, degrees } = await import('pdf-lib')
    const out = await PDFDocument.create(), open = new Map<File, Awaited<ReturnType<typeof editPdf>>>()
    for (const p of list) {
      if (!open.has(p.file)) open.set(p.file, await editPdf(p.file))
      const [copy] = await out.copyPages(open.get(p.file)!, [p.n - 1])
      copy.setRotation(degrees((copy.getRotation().angle + p.turn) % 360))
      out.addPage(copy)
    }
    return pdfBlob(await out.save())
  }
  const chosen = pages.filter(p => on.has(p.key)), base = pages[0] ? stem(pages[0].file.name) : 'pages'
  const pickRange = (text: string) => {
    setRange(text)
    const s = new Set<number>()
    for (const part of text.split(',')) {
      const m = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/)
      if (m) for (let i = +m[1]; i <= Math.min(+(m[2] ?? m[1]), pages.length); i++) if (pages[i - 1]) s.add(pages[i - 1].key)
    }
    setOn(s)
  }
  const shift = (by: number) => { const i = pages.findIndex(p => on.has(p.key)); if (pages[i + by]) setPages(moved(pages, i, i + by)) }
  if (!pages.length) return <><Drop accept={PDF} multiple label="Choose PDFs" onFiles={add} />{busy && <p className="note">{busy}</p>}</>
  return (
    <div className="stack">
      <div className="row">
        <button className="btn main" disabled={!!busy} onClick={() => run('Saving…', async () => save(await build(pages), files > 1 ? 'merged.pdf' : `${base}-edited.pdf`))}><Download size={17} />{files > 1 ? 'Save as one PDF' : 'Save PDF'}</button>
        <button className="btn" disabled={!!busy || !on.size} onClick={() => run('Saving…', async () => save(await build(chosen), `${base}-pages.pdf`))}><Scissors size={17} />Save selected{on.size ? ` (${on.size})` : ''}</button>
        <button className="btn" disabled={!!busy || pages.length < 2} onClick={() => run('Saving…', async say => {
          const list = on.size ? chosen : pages, out = []
          for (const [i, p] of list.entries()) { say(`Saving ${i + 1} of ${list.length}…`); out.push({ name: `${stem(p.file.name)}-${p.n}.pdf`, blob: await build([p]) }) }
          await saveZip(out, `${base}-split.zip`)
        })}>Split into single pages</button>
        <Drop accept={PDF} multiple small label="Add PDF" onFiles={add} />
        {busy && <span className="note" role="status">{busy}</span>}
      </div>
      <div className="row">
        <div style={{ width: 190 }}><Input label="Select pages" placeholder="1-3, 7" value={range} onChange={e => pickRange(e.target.value)} /></div>
        <span className="row" style={{ alignSelf: 'end' }}>
          <button className="btn" onClick={() => { setRange(''); setOn(on.size ? new Set() : new Set(pages.map(p => p.key))) }}>{on.size ? 'Clear' : 'Select all'}</button>
          <button className="btn" disabled={!on.size} onClick={() => setPages(l => l.map(p => (on.has(p.key) ? { ...p, turn: (p.turn + 90) % 360 } : p)))}><RotateCw size={16} />Rotate</button>
          <button className="btn" disabled={!on.size} onClick={() => { setPages(l => l.filter(p => !on.has(p.key))); setOn(new Set()); setRange('') }}><Trash2 size={16} />Delete</button>
          {on.size === 1 && <><button className="icon" onClick={() => shift(-1)} aria-label="Move earlier"><ArrowLeft size={17} /></button><button className="icon" onClick={() => shift(1)} aria-label="Move later"><ArrowRight size={17} /></button></>}
        </span>
      </div>
      <p className="note">Click pages to select them. Drag to change the order.</p>
      <div className="pages">
        {pages.map((p, i) => (
          <button key={p.key} className="page" draggable data-on={on.has(p.key)} aria-pressed={on.has(p.key)} data-target={target === i} title={p.file.name}
            onClick={() => { const s = new Set(on); if (!s.delete(p.key)) s.add(p.key); setOn(s) }}
            onDragStart={e => { drag.current = i; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', '') }}
            onDragEnter={() => { if (drag.current >= 0) setTarget(i) }}
            onDragEnd={() => { if (drag.current >= 0 && target >= 0) setPages(moved(pages, drag.current, target)); drag.current = -1; setTarget(-1) }}>
            <span className="view">{p.img ? <img src={p.img} alt="" style={{ rotate: `${p.turn}deg` }} /> : '…'}</span>{i + 1}
          </button>
        ))}
      </div>
    </div>
  )
}
