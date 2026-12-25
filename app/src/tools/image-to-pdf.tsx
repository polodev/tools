import { Download } from 'lucide-react'
import { useState } from 'react'
import { encode, limitSide } from '../images'
import { Drop, IMAGES, OrderButtons, Range, Seg, bytes, decode, moved, save, useBusy, useSaved, useUrl } from '../kit'
import { pdfBlob } from '../pdf'

export default function ImageToPdf() {
  const [files, setFiles] = useState<File[]>([])
  const [o, setO] = useSaved('img2pdf', { size: 'a4' as 'a4' | 'fit', margin: 8 })
  const [busy, run] = useBusy()
  const make = () => run('Working…', async say => {
    const { PDFDocument } = await import('pdf-lib')
    const doc = await PDFDocument.create()
    for (const [i, f] of files.entries()) {
      say(`Image ${i + 1} of ${files.length}…`)
      const c = limitSide(await decode(f), 3000)
      const jpg = await doc.embedJpg(await (await encode(c, 'jpg', 0.88)).arrayBuffer())
      if (o.size === 'fit') { const k = Math.min(0.75, 14000 / Math.max(c.width, c.height)); doc.addPage([c.width * k, c.height * k]).drawImage(jpg, { x: 0, y: 0, width: c.width * k, height: c.height * k }); continue }
      const [w, h] = c.width > c.height ? [841.89, 595.28] : [595.28, 841.89], m = (o.margin * 72) / 25.4
      const k = Math.min((w - m * 2) / c.width, (h - m * 2) / c.height)
      doc.addPage([w, h]).drawImage(jpg, { x: (w - c.width * k) / 2, y: (h - c.height * k) / 2, width: c.width * k, height: c.height * k })
    }
    save(pdfBlob(await doc.save()), 'images.pdf')
  })
  return (
    <div className="split">
      <div className="stack">
        <Drop accept={IMAGES} multiple small={!!files.length} label={files.length ? 'Add more' : 'Choose images'} onFiles={f => setFiles(l => [...l, ...f])} />
        {files.length > 0 && <ul className="files">{files.map((f, i) => <Row key={`${f.name}${f.size}${f.lastModified}${files.indexOf(f) === i ? '' : i}`} f={f}><OrderButtons i={i} n={files.length} move={(a, b) => setFiles(moved(files, a, b))} remove={i => setFiles(files.filter((_, x) => x !== i))} /></Row>)}</ul>}
      </div>
      <div className="stack box">
        <Seg label="Page size" value={o.size} options={[['a4', 'A4'], ['fit', 'Same as image']]} onChange={size => setO({ ...o, size })} />
        {o.size === 'a4' && <Range label="Margin" value={o.margin} min={0} max={30} unit=" mm" onChange={margin => setO({ ...o, margin })} />}
        <button className="btn main" disabled={!files.length || !!busy} onClick={make}><Download size={17} />{busy || `Make PDF${files.length ? ` (${files.length} page${files.length > 1 ? 's' : ''})` : ''}`}</button>
      </div>
    </div>
  )
}
function Row({ f, children }: { f: File; children: React.ReactNode }) {
  return <li><img src={useUrl(f) || undefined} alt="" /><div><b>{f.name}</b><small>{bytes(f.size)}</small></div>{children}</li>
}
