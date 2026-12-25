import { create } from 'zustand'
import type { Format } from './files'
import { NEUTRAL, type Adjust, type Box, type Look } from './types'

const saved = (() => { try { return JSON.parse(localStorage.getItem('photo-prefs') || '{}') } catch { return {} } })()

export interface Crop { box: Box; aspect: number | null }
export interface Selected { count: number; tool: string; look: Look }

export interface State {
  open: boolean
  name: string
  width: number
  height: number
  zoom: number
  /** Bumped whenever the view or the picture changes, for overlays that follow it. */
  rev: number
  tool: string
  looks: Record<string, Look>
  selected: Selected | null
  adjust: Adjust
  canUndo: boolean
  canRedo: boolean
  crop: Crop | null
  straighten: number
  format: Format
  quality: number
  toast: { text: string; bad?: boolean; id: number } | null
  /** An image that arrived while another one is open: ask what to do with it. */
  incoming: { blob: Blob; name: string; url: string } | null
}

export const useStore = create<State>(() => ({
  open: false, name: 'photo', width: 0, height: 0, zoom: 1, rev: 0,
  tool: 'select', looks: saved.looks ?? {}, selected: null, adjust: NEUTRAL,
  canUndo: false, canRedo: false, crop: null, straighten: 0,
  format: saved.format ?? 'png', quality: saved.quality ?? 90,
  toast: null, incoming: null,
}))

export const set = useStore.setState
export const get = useStore.getState

useStore.subscribe((s, p) => {
  if (s.looks === p.looks && s.format === p.format && s.quality === p.quality) return
  try { localStorage.setItem('photo-prefs', JSON.stringify({ looks: s.looks, format: s.format, quality: s.quality })) } catch { /* private mode */ }
})

let toastTimer = 0
export function toast(text: string, bad = false) {
  clearTimeout(toastTimer)
  set({ toast: { text, bad, id: Date.now() } })
  toastTimer = window.setTimeout(() => set({ toast: null }), bad ? 5000 : 2200)
}
