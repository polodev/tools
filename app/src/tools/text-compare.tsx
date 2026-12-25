import { diffLines, diffWordsWithSpace, type Change } from 'diff'
import { useMemo, useState } from 'react'
import { Field, Tick } from '../kit'

interface Line { kind: ' ' | '-' | '+'; text: string; parts?: Change[] }
const split = (s: string) => s.replace(/\n$/, '').split('\n')

function lines(a: string, b: string, loose: boolean): Line[] {
  const out: Line[] = [], d = diffLines(a.endsWith('\n') ? a : a + '\n', b.endsWith('\n') ? b : b + '\n', { ignoreWhitespace: loose })
  for (let i = 0; i < d.length; i++) {
    const c = d[i], n = d[i + 1]
    if (!c.added && !c.removed) { out.push(...split(c.value).map(text => ({ kind: ' ' as const, text }))); continue }
    // A removed block next to an added one of equal length: mark the changed words inside each line.
    if (c.removed && n?.added) {
      const x = split(c.value), y = split(n.value), pair = x.length === y.length ? x.map((l, j) => diffWordsWithSpace(l, y[j])) : null
      out.push(...x.map((text, j) => ({ kind: '-' as const, text, parts: pair?.[j].filter(p => !p.added) })), ...y.map((text, j) => ({ kind: '+' as const, text, parts: pair?.[j].filter(p => !p.removed) })))
      i++
    } else out.push(...split(c.value).map(text => ({ kind: c.added ? '+' as const : '-' as const, text })))
  }
  return out
}

export default function TextCompare() {
  const [a, setA] = useState(''), [b, setB] = useState(''), [loose, setLoose] = useState(false)
  const out = useMemo(() => (a || b ? lines(a, b, loose) : []), [a, b, loose])
  const minus = out.filter(l => l.kind === '-').length, plus = out.filter(l => l.kind === '+').length
  return (
    <div className="stack">
      <div className="two">
        <Field label="Before"><textarea className="code" autoFocus spellCheck={false} value={a} onChange={e => setA(e.target.value)} /></Field>
        <Field label="After"><textarea className="code" spellCheck={false} value={b} onChange={e => setB(e.target.value)} /></Field>
      </div>
      <div className="row"><Tick label="Ignore spaces" checked={loose} onChange={setLoose} />{a && b && <span className="note">{minus + plus ? `${minus} removed, ${plus} added` : 'No differences'}</span>}</div>
      {a && b && minus + plus > 0 && <div className="diff code">{out.map((l, i) => <div key={i} data-kind={l.kind}><i>{l.kind}</i><span>{l.parts ? l.parts.map((p, j) => (p.added || p.removed ? <mark key={j}>{p.value}</mark> : p.value)) : l.text || ' '}</span></div>)}</div>}
    </div>
  )
}
