/** Building blocks shared by every tool, so they all look and behave the same. */
import { ArrowDown, ArrowUp, Check, Copy, Upload, X } from 'lucide-react'
import { useEffect, useRef, useState, type InputHTMLAttributes, type ReactNode } from 'react'
import { create } from 'zustand'
import { loadImage, save } from '../../photo-editor/src/core/files'

export { save }

// ---- messages ------------------------------------------------------------

const useToast = create<{ msg: { text: string; bad: boolean; id: number } | null }>(() => ({ msg: null }))
let timer = 0
export function toast(text: string, bad = false) {
  clearTimeout(timer)
  useToast.setState({ msg: { text, bad, id: Date.now() } })
  timer = window.setTimeout(() => useToast.setState({ msg: null }), bad ? 6000 : 2200)
}
export function Toasts() {
  const msg = useToast(s => s.msg)
  return <div className="toasts" role="status">{msg && <div key={msg.id} className={msg.bad ? 'toast bad' : 'toast'}>{msg.text}</div>}</div>
}
export const fail = (e: unknown, fallback: string) => { console.warn(e); toast(e instanceof UserError ? e.message : fallback, true) }
/** An error whose message is written for the person using the tool. */
export class UserError extends Error {}

// ---- files ---------------------------------------------------------------

export const bytes = (n: number) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(n < 10240 ? 1 : 0)} KB` : `${(n / 1048576).toFixed(2)} MB`)
export const stem = (name: string) => name.replace(/\.[^.]+$/, '') || 'file'

/** Any image, including iPhone HEIC on browsers that cannot read it themselves. */
export async function decode(file: Blob & { name?: string }): Promise<HTMLCanvasElement> {
  try { return (await loadImage(file)).canvas } catch { /* maybe HEIC */ }
  if (/heic|heif/i.test(file.type + (file.name ?? ''))) {
    const { heicTo } = await import('heic-to')
    return (await loadImage(await heicTo({ blob: file, type: 'image/png' }))).canvas
  }
  throw new UserError(`${file.name ?? 'That file'} could not be read as an image`)
}

export async function saveZip(files: { name: string; blob: Blob }[], name: string) {
  const { zipSync } = await import('fflate')
  const used = new Set<string>(), out: Record<string, Uint8Array> = {}
  for (const f of files) {
    let n = f.name
    for (let i = 2; used.has(n); i++) n = f.name.replace(/(\.[^.]+)?$/, ` (${i})$1`)
    used.add(n)
    out[n] = new Uint8Array(await f.blob.arrayBuffer())
  }
  save(new Blob([zipSync(out, { level: 0 }) as BlobPart], { type: 'application/zip' }), name)
}

export function useUrl(blob: Blob | null | undefined) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    if (!blob) return setUrl('')
    const u = URL.createObjectURL(blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [blob])
  return url
}

const fits = (f: File, accept: string) => accept.split(',').some(a =>
  a === '*' || (a.endsWith('/*') ? f.type.startsWith(a.slice(0, -1)) : a.startsWith('.') ? f.name.toLowerCase().endsWith(a) : f.type === a))
export const IMAGES = 'image/*,.heic,.heif'
export const PDF = 'application/pdf,.pdf'

/** Choose, drop anywhere on the page, or paste. */
export function Drop({ accept, multiple, label, small, onFiles }: { accept: string; multiple?: boolean; label: string; small?: boolean; onFiles(f: File[]): void }) {
  const input = useRef<HTMLInputElement>(null), [over, setOver] = useState(false)
  const latest = useRef(onFiles)
  latest.current = onFiles
  useEffect(() => {
    const ac = new AbortController(), opt = { signal: ac.signal }
    const take = (list: FileList | undefined) => {
      const ok = [...(list ?? [])].filter(f => fits(f, accept))
      if (ok.length) latest.current(multiple ? ok : ok.slice(0, 1))
      else if (list?.length) toast('That type of file does not work here', true)
      return ok.length
    }
    addEventListener('dragover', e => { e.preventDefault(); setOver(true) }, opt)
    addEventListener('dragleave', e => { if (!e.relatedTarget) setOver(false) }, opt)
    addEventListener('drop', e => { e.preventDefault(); setOver(false); take(e.dataTransfer?.files) }, opt)
    addEventListener('paste', e => { if (take(e.clipboardData?.files)) e.preventDefault() }, opt)
    return () => ac.abort()
  }, [accept, multiple])
  return (
    <button className={small ? 'btn' : 'dropzone'} data-over={over} onClick={() => input.current!.click()}>
      <Upload size={small ? 17 : 28} />{small ? label : <><b>{label}</b><span>or drop here{accept.includes('image') ? ', or paste' : ''}</span></>}
      <input ref={input} type="file" hidden accept={accept} multiple={multiple} onClick={e => e.stopPropagation()}
        onChange={e => { const f = [...(e.target.files ?? [])]; e.target.value = ''; if (f.length) onFiles(f) }} />
    </button>
  )
}

export function OrderButtons({ i, n, move, remove }: { i: number; n: number; move(from: number, to: number): void; remove(i: number): void }) {
  return (
    <span className="order">
      <button className="icon" disabled={!i} onClick={() => move(i, i - 1)} aria-label="Move up"><ArrowUp size={16} /></button>
      <button className="icon" disabled={i === n - 1} onClick={() => move(i, i + 1)} aria-label="Move down"><ArrowDown size={16} /></button>
      <button className="icon" onClick={() => remove(i)} aria-label="Remove"><X size={16} /></button>
    </span>
  )
}
export const moved = <T,>(list: T[], from: number, to: number) => { const l = [...list]; l.splice(to, 0, ...l.splice(from, 1)); return l }

// ---- controls ------------------------------------------------------------

export const Field = ({ label, children }: { label: string; children: ReactNode }) => <label className="field"><span>{label}</span>{children}</label>

export function Input({ label, ...p }: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return <Field label={label}><input {...p} /></Field>
}

export function Pick<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange(v: NoInfer<T>): void }) {
  return <Field label={label}><select value={value} onChange={e => onChange(e.target.value as T)}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Field>
}

export function Seg<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange(v: NoInfer<T>): void }) {
  return (
    <div className="field" role="group" aria-label={label}>
      <span>{label}</span>
      <div className="seg">{options.map(([v, t]) => <button key={v} aria-pressed={v === value} onClick={() => onChange(v)}>{t}</button>)}</div>
    </div>
  )
}

export function Range({ label, value, min, max, step = 1, unit = '', onChange }: { label: string; value: number; min: number; max: number; step?: number; unit?: string; onChange(v: number): void }) {
  return (
    <label className="field range"><span>{label}<output>{value}{unit}</output></span>
      <input type="range" {...{ min, max, step, value }} style={{ '--p': `${((value - min) / (max - min)) * 100}%` } as React.CSSProperties} onChange={e => onChange(+e.target.value)} />
    </label>
  )
}

export const Tick = ({ label, checked, onChange }: { label: string; checked: boolean; onChange(v: boolean): void }) =>
  <label className="tick"><input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} />{label}</label>

export function CopyButton({ text, label = 'Copy', main }: { text: string; label?: string; main?: boolean }) {
  const [done, setDone] = useState(false)
  return (
    <button className={main ? 'btn main' : 'btn'} disabled={!text} onClick={async () => {
      try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500) } catch { toast('The browser blocked copying', true) }
    }}>{done ? <Check size={17} /> : <Copy size={17} />}{done ? 'Copied' : label}</button>
  )
}

/** Like useState, but remembered on this device. */
export function useSaved<T>(key: string, initial: T) {
  const [v, setV] = useState<T>(() => { try { const s = localStorage.getItem(`tools:${key}`); return s ? JSON.parse(s) : initial } catch { return initial } })
  useEffect(() => { try { localStorage.setItem(`tools:${key}`, JSON.stringify(v)) } catch { /* private mode */ } }, [key, v])
  return [v, setV] as const
}

/** Runs one slow job at a time and tracks it for the button. */
export function useBusy() {
  const [busy, setBusy] = useState('')
  const run = async (label: string, job: (say: (s: string) => void) => Promise<unknown>, onFail = 'Something went wrong. Try another file.') => {
    if (busy) return
    setBusy(label)
    try { await job(setBusy) } catch (e) { fail(e, onFail) } finally { setBusy('') }
  }
  return [busy, run] as const
}
