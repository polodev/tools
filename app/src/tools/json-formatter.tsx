import { useMemo, useState } from 'react'
import { CopyButton, Drop, Field, Seg, Tick, bytes, save } from '../kit'

function sorted(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(sorted)
  return v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, sorted(x)])) : v
}
/** Re-indents without going through numbers, which would corrupt IDs longer than 16 digits. */
function format(src: string, indent: string) {
  const tokens = src.match(/"(?:\\.|[^"\\])*"|[{}[\],:]|[^\s{}[\],:"]+/g) ?? [], nl = indent ? '\n' : ''
  let out = '', depth = 0
  tokens.forEach((t, i) => {
    if (t === '{' || t === '[') { const empty = tokens[i + 1] === '}' || tokens[i + 1] === ']'; out += t; depth++; if (!empty) out += nl + indent.repeat(depth) }
    else if (t === '}' || t === ']') { depth--; const empty = tokens[i - 1] === '{' || tokens[i - 1] === '['; out += (empty ? '' : nl + indent.repeat(depth)) + t }
    else if (t === ',') out += t + nl + indent.repeat(depth)
    else if (t === ':') out += indent ? ': ' : ':'
    else out += t
  })
  return out
}
/** Finds the first mistake. Browsers word their JSON errors differently and often leave out the position. */
function mistake(s: string): { at: number; why: string } | null {
  let i = 0
  const stop = (why: string, at = i): never => { throw { at, why } }
  const space = () => { while (/[ \t\r\n]/.test(s[i] ?? '')) i++ }
  const text = () => {
    const from = i++
    while (s[i] !== '"') {
      if (i >= s.length || s[i] === '\n') stop('This text is missing its closing "', from)
      if (s[i] < ' ') stop('Tabs and control characters inside text must be escaped')
      if (s[i] === '\\' && !/^\\(["\\/bfnrt]|u[\da-fA-F]{4})/.test(s.slice(i, i + 6))) stop('Unknown escape after \\')
      i += s[i] === '\\' ? 2 : 1
    }
    i++
  }
  const list = (close: string, item: () => void) => {
    const from = i++
    space()
    if (s[i] === close) { i++; return }
    for (;;) {
      item(); space()
      if (s[i] === ',') { i++; space(); if (s[i] === close) stop(`Extra comma before ${close}`, i - 1); continue }
      if (s[i] === close) { i++; return }
      if (i >= s.length) stop(`This ${s[from]} is never closed`, from)
      stop(`Expected a comma or ${close}`)
    }
  }
  const value = () => {
    space()
    const c = s[i], word = s.slice(i).match(/^(true|false|null)\b/) ?? s.slice(i).match(/^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?(?![\w.])/)
    if (c === '"') text()
    else if (c === '[') list(']', value)
    else if (c === '{') list('}', () => {
      space()
      if (s[i] !== '"') stop(i >= s.length ? 'The JSON ends too early' : 'Names must be in "double quotes"')
      text(); space()
      if (s[i] !== ':') stop('Expected : after the name')
      i++; value()
    })
    else if (word) i += word[0].length
    else stop(i >= s.length ? 'The JSON ends too early' : c === "'" ? "Use \"double quotes\", not 'single quotes'" : 'This is not a valid value')
  }
  try { value(); space(); if (i < s.length) stop('Extra text after the end') } catch (e) {
    if (e instanceof Error) throw e
    return e as { at: number; why: string }
  }
  return null
}
function where(src: string) {
  const m = mistake(src)
  if (!m) return { line: 0, col: 0, text: '', why: 'The JSON could not be read' }
  return { line: src.slice(0, m.at).split('\n').length, col: m.at - src.lastIndexOf('\n', m.at - 1), text: src.slice(src.lastIndexOf('\n', m.at - 1) + 1).split('\n')[0], why: m.why }
}

export default function JsonFormatter() {
  const [src, setSrc] = useState(''), [mode, setMode] = useState<'2' | '4' | 'min'>('2'), [sort, setSort] = useState(false)
  const r = useMemo(() => {
    if (!src.trim()) return { out: '' }
    try { const v = JSON.parse(src); return { out: format(sort ? JSON.stringify(sorted(v)) : src, mode === 'min' ? '' : ' '.repeat(+mode)) } } catch { return { out: '', bad: where(src) } }
  }, [src, mode, sort])
  return (
    <div className="stack">
      <div className="row"><Seg label="Output" value={mode} options={[['2', '2 spaces'], ['4', '4 spaces'], ['min', 'Minified']]} onChange={setMode} /><span style={{ alignSelf: 'end', padding: '8px 6px' }}><Tick label="Sort keys" checked={sort} onChange={setSort} /></span></div>
      <div className="two">
        <Field label="Your JSON"><textarea className="code" autoFocus style={{ minHeight: 420 }} spellCheck={false} value={src} placeholder={'{"paste": "here"}'} onChange={e => setSrc(e.target.value)} /></Field>
        <Field label="Result"><textarea className="code" style={{ minHeight: 420 }} readOnly spellCheck={false} value={r.out} /></Field>
      </div>
      {r.bad && <div className="box"><b className="bad-text">{r.bad.line ? `Problem on line ${r.bad.line}, column ${r.bad.col}` : 'Not valid JSON'}</b><p>{r.bad.why}</p>{r.bad.text && <code className="code" style={{ overflowWrap: 'anywhere' }}>{r.bad.text.trim().slice(0, 200)}</code>}</div>}
      <div className="row"><CopyButton main text={r.out} /><button className="btn" disabled={!r.out} onClick={() => save(new Blob([r.out], { type: 'application/json' }), 'data.json')}>Download</button><Drop accept="*" small label="Open file" onFiles={async ([f]) => setSrc(await f.text())} />{r.out && <span className="note good">Valid JSON, {bytes(new Blob([r.out]).size)}</span>}</div>
    </div>
  )
}
