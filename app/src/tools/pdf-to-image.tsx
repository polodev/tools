import { Download } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { encode } from '../images'
import { Drop, PDF, Seg, bytes, save, saveZip, stem, useBusy, useSaved, useUrl } from '../kit'
import { openPdf, renderPage } from '../pdf'

interface Shot { name: string; blob: Blob }

export default function PdfToImage() {
  const [file, setFile] = useState<File | null>(null), [shots, setShots] = useState<Shot[]>([])
  const [o, setO] = useSaved('pdf2img', { format: 'jpg' as 'jpg' | 'png', dpi: '150' as '96' | '150' | '300' })
  const [busy, run] = useBusy(), alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  const go = (f: File, p = o) => run('Opening…', async say => {
    setFile(f); setO(p); setShots([])
    const pdf = await openPdf(f)
    for (let n = 1; n <= pdf.numPages && alive.current; n++) {
      say(`Page ${n} of ${pdf.numPages}…`)
      const { canvas, page } = await renderPage(pdf, n, { scale: +p.dpi / 72 })
      const blob = await encode(canvas, p.format, 0.9)
      page.cleanup()
      setShots(s => [...s, { blob, name: `${stem(f.name)}-${String(n).padStart(String(pdf.numPages).length, '0')}.${p.format}` }])
    }
    await pdf.loadingTask.destroy()
  })
  const options = <div className="row">
    <Seg label="Save as" value={o.format} options={[['jpg', 'JPG'], ['png', 'PNG']]} onChange={format => { if (busy) return; file ? go(file, { ...o, format }) : setO({ ...o, format }) }} />
    <Seg label="Sharpness" value={o.dpi} options={[['96', 'Screen'], ['150', 'Good'], ['300', 'Print']]} onChange={dpi => { if (busy) return; file ? go(file, { ...o, dpi }) : setO({ ...o, dpi }) }} />
  </div>
  if (!file) return <div className="stack">{options}<Drop accept={PDF} label="Choose a PDF" onFiles={([f]) => go(f)} /></div>
  return (
    <div className="stack">
      {options}
      <div className="row">
        <button className="btn main" disabled={!!busy || !shots.length} onClick={() => (shots.length === 1 ? save(shots[0].blob, shots[0].name) : saveZip(shots, `${stem(file.name)}-images.zip`))}><Download size={17} />{shots.length > 1 ? `Download all (${shots.length})` : 'Download'}</button>
        <Drop accept={PDF} small label="Another PDF" onFiles={([f]) => go(f)} />
        {busy && <span className="note" role="status">{busy}</span>}
      </div>
      <div className="pages">{shots.map(s => <Thumb key={s.name} s={s} />)}</div>
    </div>
  )
}
function Thumb({ s }: { s: Shot }) {
  return <button className="page" style={{ cursor: 'pointer' }} onClick={() => save(s.blob, s.name)} title={`Download ${s.name}`}><span className="view"><img src={useUrl(s.blob) || undefined} alt="" /></span>{bytes(s.blob.size)}</button>
}
