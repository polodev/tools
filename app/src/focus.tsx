/** What the Focus tools share: the full screen stage, keyboard, screen wake lock and Bangla digits. */
import { Maximize, Minimize, Music, VolumeX } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Pick, Range, Tick } from './kit'
import { PIECES, useMusic, useSound, type Choice } from './music'

/** Music settings, shared by every Focus tool. */
export function MusicBox({ when, playing }: { when: string; playing: boolean }) {
  const m = useMusic(), sound = useSound()
  return <>
    <Tick label={`Music ${when}`} checked={m.on} onChange={on => useMusic.setState({ on })} />
    {m.on && <>
      <Pick label="Piece" value={m.choice} options={[['all', 'All, one after another'], ...Object.entries(PIECES), ['rain', 'Soft rain']] as [Choice, string][]} onChange={choice => useMusic.setState({ choice })} />
      <Range label="Music volume" value={m.volume} min={5} max={100} unit="%" onChange={volume => useMusic.setState({ volume })} />
      <p className="note" role="status">{!playing ? 'Press Start to hear it.' : sound.blocked ? 'Your browser is holding the sound. Click anywhere to hear it.' : sound.now ? `Playing ${sound.now}` : 'Loading the music…'}</p>
    </>}
  </>
}

export function Stage({ children, tools, label }: { children: ReactNode; tools?: ReactNode; label: string }) {
  const ref = useRef<HTMLElement>(null), [full, setFull] = useState(false), music = useMusic(s => s.on)
  useEffect(() => {
    const change = () => { if (!document.fullscreenElement) setFull(false) }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setFull(false) }
    document.addEventListener('fullscreenchange', change)
    addEventListener('keydown', key)
    return () => { document.removeEventListener('fullscreenchange', change); removeEventListener('keydown', key); if (document.fullscreenElement) void document.exitFullscreen() }
  }, [])
  const flip = () => {
    // iPhones have no full screen for page parts; the class alone still fills the window there.
    if (full) { setFull(false); if (document.fullscreenElement) void document.exitFullscreen() } else { setFull(true); ref.current?.requestFullscreen?.().catch(() => {}) }
  }
  return (
    <section ref={ref} className="focus-stage" data-full={full} aria-label={label}>
      <button className="icon full mute" aria-pressed={music} onClick={() => useMusic.setState({ on: !music })} aria-label="Music" title={music ? 'Turn music off' : 'Turn music on'}>{music ? <Music size={18} /> : <VolumeX size={18} />}</button>
      <button className="icon full" onClick={flip} aria-label={full ? 'Exit full screen' : 'Full screen'} title={full ? 'Exit full screen' : 'Full screen'}>{full ? <Minimize size={18} /> : <Maximize size={18} />}</button>
      {children}
      {tools && <div className="row stage-tools">{tools}</div>}
    </section>
  )
}

/** Keys that work anywhere on the page, except while typing or on a button. */
export function useKeys(keys: Record<string, () => void>) {
  const latest = useRef(keys)
  latest.current = keys
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const f = latest.current[e.key.toLowerCase()], t = e.target as HTMLElement
      if (!f || e.repeat || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]') || t.closest('input:not([type=checkbox], [type=range]), textarea, select')) return
      if (e.key === ' ' && t.closest('button, a, [type=checkbox]')) return
      if (e.key.startsWith('Arrow') && t.closest('[type=range]')) return
      e.preventDefault()
      f()
    }
    addEventListener('keydown', down)
    return () => removeEventListener('keydown', down)
  }, [])
}

export function useAwake(on: boolean) {
  useEffect(() => {
    if (!on) return
    let lock: WakeLockSentinel | undefined, stop = false
    navigator.wakeLock?.request('screen').then(l => { if (stop) void l.release(); else lock = l }).catch(() => {})
    return () => { stop = true; void lock?.release().catch(() => {}) }
  }, [on])
}

const BN = '০১২৩৪৫৬৭৮৯'
export const digits = (v: string | number, bangla: boolean) => (bangla ? String(v).replace(/\d/g, d => BN[+d]) : String(v))
export const latin = (s: string) => s.replace(/[০-৯]/g, d => String(BN.indexOf(d))).replace(/\D/g, '')
