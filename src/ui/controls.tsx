import { useEffect, useState, type ReactNode } from 'react'

export function Slider(p: {
  label: string; value: number; min: number; max: number; step?: number; reset?: number; unit?: string
  onChange(v: number, done: boolean): void
}) {
  const reset = p.reset ?? (p.min < 0 ? 0 : p.min)
  const pct = (v: number) => ((v - p.min) / (p.max - p.min)) * 100
  const v = Math.min(p.max, Math.max(p.min, p.value)), origin = p.min < 0 ? pct(0) : 0
  const shown = Number(p.value.toFixed(p.step && p.step < 1 ? 1 : 0))
  return (
    <label className="slider" onDoubleClick={() => p.onChange(reset, true)}>
      <span>{p.label}</span>
      <output>{shown}{p.unit}</output>
      <input
        type="range" min={p.min} max={p.max} step={p.step ?? 1} value={v} aria-label={p.label}
        style={{ '--a': `${Math.min(origin, pct(v))}%`, '--b': `${Math.max(origin, pct(v))}%` } as React.CSSProperties}
        onChange={e => p.onChange(+e.target.value, false)}
        onPointerUp={e => p.onChange(+e.currentTarget.value, true)}
        onKeyUp={e => p.onChange(+e.currentTarget.value, true)}
      />
    </label>
  )
}

export function Choice<T extends string>(p: { label: string; value?: T; options: [T, ReactNode][]; onChange(v: T): void }) {
  return (
    <div className="field" role="group" aria-label={p.label}>
      <span className="name">{p.label}</span>
      <div className="choice">
        {p.options.map(([id, text]) => (
          <button key={id} aria-pressed={p.value === id} onClick={() => p.onChange(id)}>{text}</button>
        ))}
      </div>
    </div>
  )
}

const SWATCHES = ['#e5482d', '#ff9500', '#ffd60a', '#34c759', '#0a84ff', '#af52de', '#111111', '#ffffff']

export function Colors(p: { value: string; onChange(v: string, done: boolean): void }) {
  const custom = !SWATCHES.includes(p.value)
  return (
    <div className="field" role="group" aria-label="Color">
      <span className="name">Color</span>
      <div className="colors">
        {SWATCHES.map(c => (
          <button key={c} style={{ background: c }} aria-label={c} aria-pressed={p.value === c} onClick={() => p.onChange(c, true)} />
        ))}
        <label className="custom" data-on={custom} style={custom ? { background: p.value } : undefined} title="Pick any color">
          <input type="color" value={p.value} aria-label="Custom color"
            onChange={e => p.onChange(e.target.value, false)} onBlur={e => p.onChange(e.target.value, true)} />
        </label>
      </div>
    </div>
  )
}

/** Number box that lets you finish typing before it takes effect. */
export function Num(p: { label: string; value: number; max?: number; onChange(v: number): void }) {
  const [text, setText] = useState(String(p.value))
  useEffect(() => setText(String(p.value)), [p.value])
  const done = () => {
    const v = Math.round(+text)
    if (v > 0) p.onChange(Math.min(v, p.max ?? 16384))
    else setText(String(p.value))
  }
  return (
    <label className="num">
      <span>{p.label}</span>
      <input inputMode="numeric" value={text} onChange={e => setText(e.target.value)} onBlur={done}
        onKeyDown={e => { if (e.key === 'Enter') { e.stopPropagation(); done() } }} />
    </label>
  )
}
