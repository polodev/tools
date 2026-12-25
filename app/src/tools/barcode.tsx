import { Download, Printer } from 'lucide-react'
import JsBarcode from 'jsbarcode'
import { useMemo, useState } from 'react'
import { makeCanvas } from '../images'
import { Field, Pick, Range, Tick, save, saveZip, useBusy } from '../kit'

const TYPES = [['CODE128', 'Code 128 (any text)'], ['EAN13', 'EAN-13 (products)'], ['UPC', 'UPC-A (USA products)'], ['EAN8', 'EAN-8 (small products)'], ['CODE39', 'Code 39'], ['ITF14', 'ITF-14 (cartons)']] as const
type Type = (typeof TYPES)[number][0]
const HELP: Record<Type, string> = { CODE128: 'English letters, numbers and symbols.', EAN13: '12 digits, or 13 with the check digit.', UPC: '11 digits, or 12 with the check digit.', EAN8: '7 digits, or 8 with the check digit.', CODE39: 'Capital letters, numbers and - . $ / + %', ITF14: '13 digits, or 14 with the check digit.' }

export default function Barcode() {
  const [type, setType] = useState<Type>('CODE128'), [text, setText] = useState('ITEM-1001'), [height, setHeight] = useState(80), [label, setLabel] = useState(true)
  const [busy, run] = useBusy()
  const codes = useMemo(() => text.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 500).map(value => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    let ok = false
    try { JsBarcode(svg, value, { format: type, height, displayValue: label, margin: 10, valid: (v: boolean) => { ok = v } }) } catch { ok = false }
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    return { value, svg: ok ? new XMLSerializer().serializeToString(svg) : '' }
  }), [type, text, height, label])
  const good = codes.filter(c => c.svg), safe = (s: string) => s.replace(/[^\w.-]+/g, '_')
  const png = async (value: string) => {
    const c = makeCanvas(1, 1)
    JsBarcode(c, value, { format: type, height: height * 4, width: 8, fontSize: 80, textMargin: 8, displayValue: label, margin: 40 })
    return new Promise<Blob>((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('png')))))
  }
  return (
    <div className="split">
      <div className="stack">
        <Field label="Values, one per line"><textarea className="code" style={{ minHeight: 120 }} value={text} spellCheck={false} onChange={e => setText(e.target.value)} /></Field>
        <div className="codes print">
          {codes.map((c, i) => c.svg ? <div key={i} dangerouslySetInnerHTML={{ __html: c.svg }} /> : <p key={i} className="bad-text">“{c.value}” does not fit this type. {HELP[type]}</p>)}
        </div>
      </div>
      <div className="stack box">
        <Pick label="Type" value={type} options={TYPES} onChange={setType} />
        <p className="note">{HELP[type]}</p>
        <Range label="Height" value={height} min={30} max={160} step={5} onChange={setHeight} />
        <Tick label="Show the value below" checked={label} onChange={setLabel} />
        <button className="btn main" disabled={!good.length || !!busy} onClick={() => run('Saving…', async () => {
          if (good.length === 1) return save(await png(good[0].value), `${safe(good[0].value)}.png`)
          await saveZip(await Promise.all(good.map(async c => ({ name: `${safe(c.value)}.png`, blob: await png(c.value) }))), 'barcodes.zip')
        })}><Download size={17} />{good.length > 1 ? `Download ${good.length} PNGs` : 'Download PNG'}</button>
        {good.length === 1 && <button className="btn" onClick={() => save(new Blob([good[0].svg], { type: 'image/svg+xml' }), `${safe(good[0].value)}.svg`)}><Download size={17} />SVG</button>}
        <button className="btn" disabled={!good.length} onClick={() => print()}><Printer size={17} />Print</button>
        {type !== 'CODE128' && type !== 'CODE39' && <p className="note">To sell in shops, the number has to be registered with GS1.</p>}
      </div>
    </div>
  )
}
