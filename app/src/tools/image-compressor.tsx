import { Download } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { Format } from '../../../photo-editor/src/core/files'
import { encode, encodeUnder, limitSide } from '../images'
import { Drop, IMAGES, Input, Pick, Range, Seg, bytes, decode, save, saveZip, stem, useSaved, useUrl } from '../kit'

interface Item { id: number; file: File; out?: Blob; size?: string; error?: string }
let next = 1

export default function ImageCompressor() {
  const [items, setItems] = useState<Item[]>([])
  const [o, setO] = useSaved('compress', { mode: 'quality' as 'quality' | 'kb', quality: 75, kb: 100, format: 'jpg' as Format, side: '0' })
  const ids = items.map(i => i.id).join()
  useEffect(() => {
    let stop = false
    const patch = (id: number, p: Partial<Item>) => { if (!stop) setItems(l => l.map(i => (i.id === id ? { ...i, ...p } : i))) }
    const t = setTimeout(async () => {
      for (const { id, file } of items) {
        if (stop) return
        try {
          let c = await decode(file)
          if (+o.side) c = limitSide(c, +o.side)
          const out = o.mode === 'kb' && o.format !== 'png' ? await encodeUnder(c, o.format, Math.max(1, o.kb)) : await encode(c, o.format, o.quality / 100)
          patch(id, { out, size: `${c.width} × ${c.height}`, error: undefined })
        } catch (e) { patch(id, { out: undefined, error: e instanceof Error ? e.message : 'Could not convert' }) }
      }
    }, 250)
    setItems(l => l.map(i => ({ ...i, out: undefined })))
    return () => { stop = true; clearTimeout(t) }
  // eslint-disable-next-line
  }, [ids, JSON.stringify(o)])

  const add = (f: File[]) => setItems(l => [...l, ...f.map(file => ({ id: next++, file }))])
  const name = (i: Item) => `${stem(i.file.name)}.${o.format}`
  const done = items.filter(i => i.out)
  const before = done.reduce((n, i) => n + i.file.size, 0), after = done.reduce((n, i) => n + i.out!.size, 0)
  return (
    <div className="split">
      <div className="stack">
        <Drop accept={IMAGES} multiple label={items.length ? 'Add more' : 'Choose images'} small={!!items.length} onFiles={add} />
        {items.length > 0 && <ul className="files">{items.map(i => <Row key={i.id} item={i} name={name(i)} remove={() => setItems(l => l.filter(x => x !== i))} />)}</ul>}
      </div>
      <div className="stack box">
        <Seg label="Save as" value={o.format} options={[['jpg', 'JPG'], ['webp', 'WebP'], ['png', 'PNG']]} onChange={format => setO({ ...o, format })} />
        {o.format !== 'png' ? <>
          <Seg label="Make smaller by" value={o.mode} options={[['quality', 'Quality'], ['kb', 'Set size']]} onChange={mode => setO({ ...o, mode })} />
          {o.mode === 'quality' ? <Range label="Quality" value={o.quality} min={20} max={100} unit="%" onChange={quality => setO({ ...o, quality })} />
            : <Input label="Largest size in KB" type="number" min={1} value={o.kb || ''} onChange={e => setO({ ...o, kb: +e.target.value })} />}
        </> : <p className="note">PNG keeps every detail, so photos stay large. Use JPG or WebP to make them small.</p>}
        <Pick label="Longest side" value={o.side} options={[['0', 'Keep original'], ['3000', '3000 px'], ['1920', '1920 px'], ['1280', '1280 px'], ['800', '800 px']]} onChange={side => setO({ ...o, side })} />
        {done.length > 0 && <p>{bytes(before)} → <b>{bytes(after)}</b></p>}
        <button className="btn main" disabled={!done.length || done.length < items.filter(i => !i.error).length}
          onClick={() => (done.length === 1 ? save(done[0].out!, name(done[0])) : saveZip(done.map(i => ({ name: name(i), blob: i.out! })), 'images.zip'))}>
          <Download size={17} />{done.length > 1 ? `Download all (${done.length})` : 'Download'}
        </button>
      </div>
    </div>
  )
}

function Row({ item, name, remove }: { item: Item; name: string; remove(): void }) {
  const url = useUrl(item.out), change = item.out ? Math.round((1 - item.out.size / item.file.size) * 100) : 0
  return (
    <li>
      {url ? <img src={url} alt="" /> : <img alt="" />}
      <div><b>{item.file.name}</b>
        <small>{item.error ? <span className="bad-text">{item.error}</span> : item.out
          ? <>{bytes(item.file.size)} → {bytes(item.out.size)} {change > 0 ? <span className="good">{change}% smaller</span> : change < 0 ? `${-change}% larger` : ''} · {item.size}</> : 'Working…'}</small></div>
      <button className="btn" disabled={!item.out} onClick={() => save(item.out!, name)} aria-label={`Download ${name}`}><Download size={16} /></button>
      <button className="btn" onClick={remove}>Remove</button>
    </li>
  )
}
