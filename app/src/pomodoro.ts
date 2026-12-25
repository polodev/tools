/**
 * The Pomodoro timer. It lives outside the page component, so it keeps going while
 * other tools are open, and works from a deadline, so a sleeping laptop does not upset it.
 */
import { create } from 'zustand'
import { wantMusic } from './music'

export type Phase = 'focus' | 'short' | 'long'
export const PHASES: Record<Phase, string> = { focus: 'Focus', short: 'Short break', long: 'Long break' }
export interface Settings { focus: number; short: number; long: number; longEvery: number; autoStart: boolean; chime: boolean; notify: boolean }
export interface State { phase: Phase; status: 'ready' | 'running' | 'paused'; duration: number; remaining: number; deadline: number; round: number }

const DEFAULTS: Settings = { focus: 25, short: 5, long: 15, longEvery: 4, autoStart: false, chime: true, notify: false }
const MIN = 60_000, KEY = 'tools:pomodoro'
const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') } catch { return {} } }
const ready = (phase: Phase, s: Settings, round = 0): State => ({ phase, status: 'ready', duration: s[phase] * MIN, remaining: s[phase] * MIN, deadline: 0, round })
const saved = load()
const first: Settings = { ...DEFAULTS, ...saved.settings }

export const usePomodoro = create<{ settings: Settings; state: State; left: number; done: number[]; task: string }>(() => {
  const state: State = saved.state ?? ready('focus', first)
  return { settings: first, state, left: leftOf(state), done: saved.done ?? [], task: saved.task ?? '' }
})
const get = usePomodoro.getState
function leftOf(s: State) { return s.status === 'running' ? Math.max(0, Math.min(s.duration, s.deadline - Date.now())) : s.remaining }
usePomodoro.subscribe((s, p) => {
  if (s.settings === p.settings && s.state === p.state && s.done === p.done && s.task === p.task) return
  try { localStorage.setItem(KEY, JSON.stringify({ settings: s.settings, state: s.state, done: s.done, task: s.task })) } catch { /* private mode */ }
})

function put(state: State) {
  usePomodoro.setState({ state, left: leftOf(state) })
  run()
}
function next(completed: boolean) {
  const { state, settings } = get()
  let round = state.round, phase: Phase = 'focus'
  if (state.phase === 'focus') {
    if (completed) round++
    phase = completed && round >= settings.longEvery ? 'long' : 'short'
    if (phase === 'long') round = 0
  }
  const n = ready(phase, settings, round)
  put(settings.autoStart && state.status === 'running' ? { ...n, status: 'running', deadline: Date.now() + n.remaining } : n)
}
function complete() {
  const { state, settings, done } = get()
  if (state.phase === 'focus') usePomodoro.setState({ done: [...done, state.deadline].slice(-2000) })
  if (settings.chime) chime()
  if (settings.notify && 'Notification' in window && Notification.permission === 'granted') {
    try { new Notification(state.phase === 'focus' ? 'Focus round finished' : 'Break is over', { body: state.phase === 'focus' ? 'Time for a break.' : 'Ready for the next round?' }) } catch { /* Android needs a service worker */ }
  }
  next(true)
}

export const toggle = () => {
  const { state } = get()
  unlockAudio()
  put(state.status === 'running' ? { ...state, status: 'paused', remaining: leftOf(state) } : { ...state, status: 'running', deadline: Date.now() + state.remaining })
}
export const skip = () => next(false)
export const reset = () => put(ready(get().state.phase, get().settings, get().state.round))
export const choose = (phase: Phase) => put(ready(phase, get().settings, get().state.round))
export function change(patch: Partial<Settings>) {
  const settings = { ...get().settings, ...patch }
  usePomodoro.setState({ settings })
  if (get().state.status === 'ready') put(ready(get().state.phase, settings, get().state.round))
}

export function clockText(ms: number) {
  const s = Math.ceil(ms / 1000)
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

// ---- ticking: browsers slow down timers in hidden tabs, but not in workers ----

let worker: Worker | null = null, title = document.title
export function setPageTitle(t: string) { title = t; showTitle() }
function showTitle() { const { state, left } = get(); document.title = state.status === 'running' ? `${clockText(left)} ${PHASES[state.phase]}` : title }
function tick() {
  const { state } = get()
  if (state.status === 'running' && Date.now() >= state.deadline) return complete()
  usePomodoro.setState({ left: leftOf(state) })
  showTitle()
}
function run() {
  const { state } = get()
  if (state.status === 'running' && !worker) {
    worker = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 250)'], { type: 'text/javascript' })))
    worker.onmessage = tick
  } else if (state.status !== 'running' && worker) { worker.terminate(); worker = null }
  wantMusic('pomodoro', state.status === 'running' && state.phase === 'focus')
  showTitle()
}

// ---- sound, made in the browser ----

let audio: AudioContext | null = null
function unlockAudio() { audio ??= new AudioContext(); void audio.resume() }
function chime() {
  if (!audio) return
  const t0 = audio.currentTime
  for (const [i, f] of [659, 784, 1047].entries()) {
    const o = audio.createOscillator(), g = audio.createGain(), t = t0 + i * 0.22
    o.frequency.value = f
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + 1.1)
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 1.2)
  }
}
export const dayKey = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}` }
/** The last 7 days, today last, and how many days in a row have a finished round. */
export function history(done: number[]) {
  const counts = new Map<string, number>()
  for (const t of done) counts.set(dayKey(t), (counts.get(dayKey(t)) ?? 0) + 1)
  const back = (n: number) => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() - n); return d }
  const week = Array.from({ length: 7 }, (_, i) => { const d = back(6 - i); return { name: d.toLocaleDateString('en', { weekday: 'short' }), count: counts.get(dayKey(+d)) ?? 0 } })
  let streak = 0
  for (let n = counts.has(dayKey(Date.now())) ? 0 : 1; counts.has(dayKey(+back(n))); n++) streak++
  return { week, today: week[6].count, streak }
}

if (get().state.status === 'running') run()
