/** Photo filters are plain data: a 3x3 colour matrix (row major) plus an offset. */
export interface Filter { id: string; label: string; m: number[]; o: [number, number, number] }

const identity = [1, 0, 0, 0, 1, 0, 0, 0, 1]
const sat = (s: number) => {
  const [r, g, b] = [0.2126 * (1 - s), 0.7152 * (1 - s), 0.0722 * (1 - s)]
  return [r + s, g, b, r, g + s, b, r, g, b + s]
}
const gain = (m: number[], r: number, g: number, b: number) =>
  m.map((v, i) => v * [r, g, b][Math.floor(i / 3)])

export const FILTERS: Filter[] = [
  { id: 'none', label: 'Original', m: identity, o: [0, 0, 0] },
  { id: 'vivid', label: 'Vivid', m: gain(sat(1.4), 1.06, 1.06, 1.06), o: [-0.03, -0.03, -0.03] },
  { id: 'warm', label: 'Warm', m: gain(sat(1.1), 1.1, 1.02, 0.86), o: [0.02, 0.01, 0] },
  { id: 'cool', label: 'Cool', m: gain(sat(1.02), 0.9, 1.01, 1.12), o: [0, 0.01, 0.02] },
  { id: 'soft', label: 'Soft', m: gain(sat(0.82), 0.86, 0.86, 0.86), o: [0.1, 0.09, 0.09] },
  { id: 'film', label: 'Film', m: gain(sat(0.85), 0.98, 0.95, 0.84), o: [0.03, 0.04, 0.08] },
  { id: 'sepia', label: 'Sepia', m: [0.393, 0.769, 0.189, 0.349, 0.686, 0.168, 0.272, 0.534, 0.131], o: [-0.06, -0.06, -0.06] },
  { id: 'mono', label: 'Mono', m: sat(0), o: [0, 0, 0] },
  { id: 'noir', label: 'Noir', m: gain(sat(0), 1.45, 1.45, 1.45), o: [-0.22, -0.22, -0.22] },
  { id: 'invert', label: 'Invert', m: [-1, 0, 0, 0, -1, 0, 0, 0, -1], o: [1, 1, 1] },
]
export const filterById = (id: string) => FILTERS.find(f => f.id === id) ?? FILTERS[0]
