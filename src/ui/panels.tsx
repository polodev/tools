import { FlipHorizontal2, FlipVertical2, ImagePlus, Lock, LockOpen, RotateCcw, RotateCw } from 'lucide-react'
import { useEffect, useState } from 'react'
import { editor } from '../core/editor'
import { FILTERS } from '../core/filters'
import { Pipeline } from '../core/pipeline'
import { set, useStore } from '../core/store'
import { NEUTRAL, type Adjust, type Look } from '../core/types'
import { makeCanvas } from '../core/util'
import { FONTS } from '../tools/text'
import { Choice, Colors, Num, Slider } from './controls'
import { fitAspect } from './CropBox'
import { pickFile } from './input'

/** Shows a control for each property present in `look`. */
export function LookPanel({ look, tool }: { look: Look; tool: string }) {
  const on = (k: keyof Look) => k in look
  const change = (patch: Look, done = true) => editor.setLook(patch, done)
  return (
    <>
      {on('redact') && <Choice label="Style" value={look.redact} onChange={redact => change({ redact })}
        options={[['pixelate', 'Pixels'], ['blur', 'Blur'], ['solid', 'Solid']]} />}
      {on('strength') && look.redact !== 'solid' && <Slider label="Strength" value={look.strength!} min={6} max={50} reset={14} onChange={(strength, d) => change({ strength }, d)} />}
      {on('textStyle') && <Choice label="Style" value={look.textStyle} onChange={textStyle => change({ textStyle })}
        options={[['plain', 'Plain'], ['label', 'Label'], ['outline', 'Outline']]} />}
      {on('color') && <Colors value={look.color!} onChange={(color, d) => change({ color }, d)} />}
      {on('font') && (
        <label className="field"><span className="name">Font</span>
          <select value={look.font} onChange={e => change({ font: e.target.value })}>
            {FONTS.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
          </select>
        </label>
      )}
      {on('bold') && <Choice label="Weight" value={look.bold ? 'bold' : 'regular'} onChange={v => change({ bold: v === 'bold' })}
        options={[['regular', 'Regular'], ['bold', 'Bold']]} />}
      {on('fontSize') && <Slider label="Size" value={look.fontSize!} min={12} max={200} reset={40} onChange={(fontSize, d) => change({ fontSize }, d)} />}
      {on('size') && <Slider label={tool === 'step' ? 'Size' : 'Thickness'} value={look.size!} min={tool === 'step' ? 10 : 1} max={tool === 'highlighter' || tool === 'step' ? 80 : 40}
        onChange={(size, d) => change({ size }, d)} />}
      {on('heads') && <Choice label="Arrowheads" value={look.heads} onChange={heads => change({ heads })}
        options={[['end', 'One end'], ['both', 'Both ends']]} />}
      {on('fill') && <Choice label="Fill" value={look.fill} onChange={fill => change({ fill })}
        options={[['none', 'None'], ['tint', 'Tint'], ['solid', 'Solid']]} />}
      {on('opacity') && <Slider label="Opacity" value={look.opacity!} min={5} max={100} reset={100} unit="%" onChange={(opacity, d) => change({ opacity }, d)} />}
    </>
  )
}

const ASPECTS: [string, number | null | 'orig'][] = [
  ['Free', null], ['Original', 'orig'], ['1:1', 1], ['4:5', 4 / 5], ['4:3', 4 / 3], ['3:2', 3 / 2], ['16:9', 16 / 9], ['9:16', 9 / 16],
]

export function CropPanel() {
  const crop = useStore(s => s.crop), width = useStore(s => s.width), height = useStore(s => s.height)
  if (!crop) return null
  const { box, aspect } = crop
  const choose = (a: number | null) => set({ crop: { aspect: a, box: a ? fitAspect(a, width, height) : box } })
  const size = (w: number, h: number) => {
    w = Math.min(w, width); h = Math.min(h, height)
    set({ crop: { aspect: null, box: { w, h, x: Math.min(box.x, width - w), y: Math.min(box.y, height - h) } } })
  }
  return (
    <>
      <div className="chips">
        {ASPECTS.map(([label, a]) => {
          const v = a === 'orig' ? width / height : a
          return <button key={label} aria-pressed={aspect === v} onClick={() => choose(v)}>{label}</button>
        })}
      </div>
      <div className="row">
        <Num label="Width" value={Math.round(box.w)} max={width} onChange={w => size(w, box.h)} />
        <Num label="Height" value={Math.round(box.h)} max={height} onChange={h => size(box.w, h)} />
      </div>
      <div className="row">
        <button className="btn" onClick={() => editor.cancelTool()}>Cancel</button>
        <button className="btn main" onClick={() => editor.setTool('select')}>Crop</button>
      </div>
    </>
  )
}

export function RotatePanel() {
  const deg = useStore(s => s.straighten)
  return (
    <>
      <div className="grid2">
        <button className="btn" onClick={() => editor.rotate(-1)}><RotateCcw size={17} />Left</button>
        <button className="btn" onClick={() => editor.rotate(1)}><RotateCw size={17} />Right</button>
        <button className="btn" onClick={() => editor.flip('x')}><FlipVertical2 size={17} />Mirror</button>
        <button className="btn" onClick={() => editor.flip('y')}><FlipHorizontal2 size={17} />Upside down</button>
      </div>
      <Slider label="Straighten" value={deg} min={-45} max={45} step={0.5} unit="°" onChange={(v, done) => { if (!done || v !== deg) editor.straighten(v) }} />
      {deg !== 0 && (
        <div className="row">
          <button className="btn" onClick={() => editor.cancelPending()}>Reset</button>
          <button className="btn main" onClick={() => editor.applyPending()}>Apply</button>
        </div>
      )}
    </>
  )
}

export function ResizePanel() {
  const width = useStore(s => s.width), height = useStore(s => s.height)
  const [size, setSize] = useState({ w: width, h: height })
  const [locked, setLocked] = useState(true)
  useEffect(() => setSize({ w: width, h: height }), [width, height])
  const scale = (k: number) => setSize({ w: Math.max(1, Math.round(width * k)), h: Math.max(1, Math.round(height * k)) })
  const same = size.w === width && size.h === height
  const tooBig = size.w * size.h > 64e6 || Math.max(size.w, size.h) > 16384
  return (
    <>
      <div className="row">
        <Num label="Width" value={size.w} onChange={w => setSize({ w, h: locked ? Math.max(1, Math.round((w * height) / width)) : size.h })} />
        <button className="icon" aria-pressed={locked} title={locked ? 'Proportions locked' : 'Proportions unlocked'} aria-label="Lock proportions" onClick={() => setLocked(!locked)}>
          {locked ? <Lock size={16} /> : <LockOpen size={16} />}
        </button>
        <Num label="Height" value={size.h} onChange={h => setSize({ h, w: locked ? Math.max(1, Math.round((h * width) / height)) : size.w })} />
      </div>
      <div className="chips">
        {[0.25, 0.5, 0.75, 1.5, 2].map(k => <button key={k} onClick={() => scale(k)}>{k * 100}%</button>)}
      </div>
      {tooBig && <p className="hint">That is larger than browsers can handle. Try a smaller size.</p>}
      <button className="btn main" disabled={same || tooBig} onClick={() => editor.resize(size.w, size.h)}>Resize</button>
    </>
  )
}

const GROUPS: [string, [keyof Adjust, string, number][]][] = [
  ['Light', [['exposure', 'Brightness', -100], ['contrast', 'Contrast', -100], ['highlights', 'Highlights', -100], ['shadows', 'Shadows', -100]]],
  ['Color', [['saturation', 'Saturation', -100], ['warmth', 'Warmth', -100], ['tint', 'Tint', -100]]],
  ['Detail', [['sharpen', 'Sharpen', 0], ['fade', 'Fade', 0], ['vignette', 'Vignette', 0]]],
]

export function AdjustPanel() {
  const a = useStore(s => s.adjust)
  const touched = GROUPS.some(([, items]) => items.some(([k]) => a[k] !== 0))
  return (
    <>
      {GROUPS.map(([title, items]) => (
        <section key={title}>
          <h3>{title}</h3>
          {items.map(([k, label, min]) => (
            <Slider key={k} label={label} value={a[k] as number} min={min} max={100} onChange={(v, d) => editor.setAdjust({ [k]: v }, d)} />
          ))}
        </section>
      ))}
      <button className="btn" disabled={!touched} onClick={() => editor.setAdjust({ ...NEUTRAL, filter: a.filter, filterAmount: a.filterAmount })}>Reset all</button>
    </>
  )
}

let thumbs: Pipeline | null = null

export function FiltersPanel() {
  const a = useStore(s => s.adjust), width = useStore(s => s.width), height = useStore(s => s.height)
  const [pics, setPics] = useState<Record<string, string>>({})
  const source = editor.source
  useEffect(() => {
    if (!source) return
    const c = makeCanvas(144, 144), side = Math.min(source.width, source.height)
    const ctx = c.getContext('2d')!
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(source, (source.width - side) / 2, (source.height - side) / 2, side, side, 0, 0, 144, 144)
    thumbs ??= new Pipeline()
    setPics(Object.fromEntries(FILTERS.map(f => [f.id, thumbs!.run(c, { ...NEUTRAL, filter: f.id }).toDataURL('image/webp', 0.8)])))
  }, [source, width, height])
  return (
    <>
      <div className="filters">
        {FILTERS.map(f => (
          <button key={f.id} aria-pressed={a.filter === f.id} onClick={() => editor.setAdjust({ filter: f.id, filterAmount: 100 })}>
            {pics[f.id] ? <img src={pics[f.id]} alt="" /> : <i />}{f.label}
          </button>
        ))}
      </div>
      {a.filter !== 'none' && <Slider label="Strength" value={a.filterAmount} min={0} max={100} reset={100} unit="%" onChange={(filterAmount, d) => editor.setAdjust({ filterAmount }, d)} />}
    </>
  )
}

export function ImagePanel() {
  return <button className="btn main" onClick={() => pickFile(f => void editor.place(f))}><ImagePlus size={17} />Choose image</button>
}
