import { Pause, Play, RotateCcw, SkipForward } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { MusicBox, Stage, digits, latin, useAwake, useKeys } from '../focus'
import { Pick, Range, Seg, useSaved } from '../kit'
import { OPS, question, type Op, type Question } from '../math'
import { useMusicWhile } from '../music'

interface Done extends Question { given: string; ms: number }
type Status = 'ready' | 'ask' | 'answer' | 'end'

export default function MentalMath() {
  const [o, setO] = useSaved('mental-math', { ops: ['+'] as Op[], digits: [1, 1], seconds: 3, count: '20', mode: 'show' as 'show' | 'type', bn: 'no' as 'no' | 'yes' })
  const [status, setStatus] = useState<Status>('ready'), [paused, setPaused] = useState(false), [q, setQ] = useState<Question | null>(null)
  const [n, setN] = useState(0), [given, setGiven] = useState(''), [log, setLog] = useState<Done[]>([])
  const asked = useRef(0), input = useRef<HTMLInputElement>(null)
  const total = +o.count, bangla = o.bn === 'yes', typing = o.mode === 'type', on = status === 'ask' || status === 'answer', show = (v: string | number) => digits(v, bangla)
  const right = (d: Done) => +d.given === d.answer && d.given !== ''

  const ask = (i: number) => { if (i > total) return setStatus('end'); setQ(p => question(o.ops, o.digits, p?.text)); setN(i); setGiven(''); setStatus('ask'); setPaused(false); asked.current = performance.now() }
  const start = () => { setLog([]); ask(1) }
  const reveal = () => { if (status === 'ask' && q) { if (typing) setLog(l => [...l, { ...q, given, ms: performance.now() - asked.current }]); setStatus('answer') } }
  const forward = () => (status === 'ask' ? reveal() : status === 'answer' && ask(n + 1))
  const toggle = () => (on ? (typing ? undefined : setPaused(!paused)) : start())
  const stop = () => { setStatus('ready'); setPaused(false); setQ(null) }

  const act = useRef(forward)
  act.current = forward
  useEffect(() => {
    if (!on || paused || (typing && status === 'ask')) return
    const wrong = typing && log.at(-1) && !right(log.at(-1)!)
    const t = setTimeout(() => act.current(), status === 'ask' ? o.seconds * 1000 : wrong ? 2200 : typing ? 600 : 1500)
    return () => clearTimeout(t)
  // eslint-disable-next-line
  }, [status, n, paused])
  useEffect(() => { if (status === 'ask' && typing) input.current?.focus() }, [status, n, typing])
  useEffect(() => { const hide = () => { if (document.hidden) setPaused(true) }; document.addEventListener('visibilitychange', hide); return () => document.removeEventListener('visibilitychange', hide) }, [])
  useAwake(on && !paused)
  useMusicWhile(on && !paused)
  useKeys({ ' ': toggle, arrowright: () => { if (on && !typing) forward() }, escape: () => { if (on && !document.fullscreenElement) stop() } })

  const last = log.at(-1), good = log.filter(right).length, set = (p: Partial<typeof o>) => { if (status !== 'ready') stop(); setO({ ...o, ...p }) }
  return (
    <div className="split">
      <Stage label="Mental math" tools={<>
        {!(on && typing) && <button className="btn main big" onClick={toggle}>{on && !paused ? <Pause size={19} /> : <Play size={19} />}{!on ? (status === 'end' ? 'Go again' : 'Start') : paused ? 'Resume' : 'Pause'}</button>}
        {on && !typing && <button className="btn big" onClick={forward}><SkipForward size={18} />Next</button>}
        {on && <button className="btn big" onClick={stop}><RotateCcw size={18} />Stop</button>}
      </>}>
        {on && <div className="bar"><i style={{ width: `${(n / total) * 100}%` }} /><span>{show(n)} of {show(total)}</span></div>}
        {status === 'ready' && <p className="stage-text">{typing ? 'Type each answer and press Enter.' : 'Work out each sum before the answer appears.'}</p>}
        {on && q && <>
          <div className="sum" key={n} style={{ '--n': q.text.length + 4 } as React.CSSProperties}>{show(q.text)}</div>
          {typing && status === 'ask' ? <form onSubmit={e => { e.preventDefault(); if (given) reveal() }}><input ref={input} className="answer" inputMode="numeric" autoComplete="off" aria-label="Your answer" value={show(given)} onChange={e => setGiven(latin(e.target.value).slice(0, 9))} /></form>
            : <div className="answer" data-ok={typing && last ? right(last) : undefined} role="status">{status === 'answer' ? `= ${show(q.answer)}` : ''}</div>}
        </>}
        {status === 'end' && (typing ? <div className="end">
          <div className="sum" style={{ '--n': 9 } as React.CSSProperties}>{show(good)} / {show(log.length)}</div>
          <p>{show((log.reduce((t, d) => t + d.ms, 0) / 1000 / Math.max(1, log.length)).toFixed(1))} seconds each</p>
          {good < log.length && <table><tbody>{log.filter(d => !right(d)).map((d, i) => <tr key={i}><td>{show(d.text)} = <b>{show(d.answer)}</b></td><td className="bad-text">{show(d.given)}</td></tr>)}</tbody></table>}
        </div> : <p className="stage-text">Done. That was {show(total)} sums.</p>)}
      </Stage>
      <div className="stack box">
        <div className="field" role="group" aria-label="Operations"><span>Operations</span><div className="seg">{OPS.map(x => <button key={x} aria-pressed={o.ops.includes(x)} onClick={() => { const ops = OPS.filter(y => (y === x) !== o.ops.includes(y)); if (ops.length) set({ ops }) }} style={{ fontSize: 18 }}>{x}</button>)}</div></div>
        <Seg label="Numbers in each sum" value={String(o.digits.length)} options={[['2', '2'], ['3', '3']]} onChange={v => set({ digits: v === '3' ? [...o.digits, 1].slice(0, 3) : o.digits.slice(0, 2) })} />
        {o.digits.map((d, i) => <Seg key={i} label={`Digits in the ${['first', 'second', 'third'][i]} number`} value={String(d)} options={[['1', '1'], ['2', '2'], ['3', '3']]} onChange={v => set({ digits: o.digits.map((x, j) => (j === i ? +v : x)) })} />)}
        <Seg label="Answers" value={o.mode} options={[['show', 'Show me'], ['type', 'I type them']]} onChange={mode => set({ mode })} />
        {!typing && <Range label="Time to think" value={o.seconds} min={1} max={15} unit=" sec" onChange={seconds => setO({ ...o, seconds })} />}
        <Pick label="How many sums" value={o.count} options={['10', '20', '50', '100', '200'].map(v => [v, v] as const)} onChange={count => set({ count })} />
        <Seg label="Digits style" value={o.bn} options={[['no', '123'], ['yes', '১২৩']]} onChange={bn => setO({ ...o, bn })} />
        <MusicBox when="while it runs" playing={on && !paused} />
      </div>
    </div>
  )
}
