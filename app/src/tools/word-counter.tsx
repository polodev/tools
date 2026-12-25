import { useMemo } from 'react'
import { CopyButton, useSaved } from '../kit'

const words = (s: string) => s.match(/[\p{L}\p{M}\p{N}]+(?:[\u200c\u200d'’.-]*[\p{L}\p{M}\p{N}]+)*/gu) ?? []
const chars = (s: string) => ('Segmenter' in Intl ? [...new Intl.Segmenter('bn', { granularity: 'grapheme' }).segment(s)].length : [...s].length)
const CASES: [string, (s: string) => string][] = [
  ['UPPERCASE', s => s.toUpperCase()], ['lowercase', s => s.toLowerCase()],
  ['Title Case', s => s.toLowerCase().replace(/(^|[\s"“(-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase())],
  ['Sentence case', s => s.toLowerCase().replace(/(^|[.!?।]\s+|\n\s*)(\p{L})/gu, (_, a, b) => a + b.toUpperCase()).replace(/\bi\b/g, 'I')],
  ['Fix spaces', s => s.replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').replace(/ +([,.;:!?।])/g, '$1').trim()],
  ['Remove line breaks', s => s.replace(/\s*\n\s*/g, ' ').trim()],
]

export default function WordCounter() {
  const [text, setText] = useSaved('words', '')
  const s = useMemo(() => {
    const w = words(text).length, min = w / 200
    return [['Words', w], ['Characters', chars(text)], ['Without spaces', chars(text.replace(/\s/g, ''))], ['Sentences', (text.match(/[^.!?।\n]*[\p{L}\p{N}][^.!?।\n]*/gu) ?? []).length], ['Paragraphs', text.split(/\n+/).filter(p => p.trim()).length], ['Reading time', !w ? '0 min' : min < 1 ? `${Math.ceil(min * 60)} sec` : `${Math.round(min)} min`]] as const
  }, [text])
  return (
    <div className="stack">
      <div className="box stats">{s.map(([k, v]) => <div key={k}><b>{typeof v === 'number' ? v.toLocaleString() : v}</b><span>{k}</span></div>)}</div>
      <textarea autoFocus style={{ minHeight: 300 }} aria-label="Your text" placeholder="Type or paste your text" value={text} onChange={e => setText(e.target.value)} />
      <div className="row">{CASES.map(([n, f]) => <button key={n} className="btn" disabled={!text} onClick={() => setText(f(text))}>{n}</button>)}<span className="push row"><CopyButton main text={text} /><button className="btn" disabled={!text} onClick={() => setText('')}>Clear</button></span></div>
    </div>
  )
}
