/** Makes calculations with whole, non-negative answers. Ported from Bidyazo's mental math tool. */
export type Op = '+' | '−' | '×' | '÷'
export const OPS: Op[] = ['+', '−', '×', '÷']
export interface Question { text: string; answer: number }

const between = (low: number, high: number) => low + Math.floor(Math.random() * (high - low + 1))
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)
const strong = (o: Op) => o === '×' || o === '÷'

/** × and ÷ first, then left to right. null when a division leaves a remainder or a step drops below zero. */
export function evaluate(n: number[], ops: Op[]): number | null {
  let total = 0, sign = 1, term = n[0]
  for (let i = 0; i < ops.length; i++) {
    const v = n[i + 1]
    if (ops[i] === '×') term *= v
    else if (ops[i] === '÷') { if (term % v) return null; term /= v } else {
      total += sign * term
      if (total < 0) return null
      sign = ops[i] === '+' ? 1 : -1
      term = v
    }
  }
  total += sign * term
  return total < 0 ? null : total
}

/** The first number of a ×÷ run is picked as a multiple, so it divides evenly. */
function draw(digits: number[], ops: Op[]): number[] | null {
  const n: number[] = []
  for (let start = 0; start < digits.length;) {
    let end = start
    while (end < ops.length && strong(ops[end])) end++
    const pick = (i: number) => between(Math.max(end === start ? 1 : 2, 10 ** (digits[i] - 1)), 10 ** digits[i] - 1)
    let top = 1, bottom = 1, multiple = 1
    for (let i = start + 1; i <= end; i++) {
      n[i] = pick(i)
      if (ops[i - 1] === '×') top *= n[i]
      else { bottom *= n[i]; const need = bottom / gcd(top, bottom); multiple = (multiple * need) / gcd(multiple, need) }
    }
    if (bottom === 1) n[start] = pick(start)
    else {
      const low = Math.ceil(Math.max(2, 10 ** (digits[start] - 1)) / multiple), high = Math.floor((10 ** digits[start] - 1) / multiple)
      if (high < low) return null
      n[start] = multiple * between(low, high)
      // 48 ÷ 48 teaches nothing.
      if (n[start] * top === bottom || (ops[start] === '÷' && n[start] === n[start + 1])) return null
    }
    start = end + 1
  }
  return n
}

export function question(use: Op[], wanted: number[], previous = ''): Question {
  const ops = wanted.slice(1).map(() => use[between(0, use.length - 1)])
  let digits = [...wanted], repeat: Question | null = null
  for (;;) {
    for (let i = 0; i < 80; i++) {
      const n = draw(digits, ops), answer = n && evaluate(n, ops)
      if (!n || answer === null) continue
      repeat = { text: n.map((v, j) => (j ? ` ${ops[j - 1]} ` : '') + v).join(''), answer }
      if (repeat.text !== previous) return repeat
    }
    // These digits cannot work (12 − 345): bigger number first, then shorter later numbers.
    const sorted = [...digits].sort((a, b) => b - a)
    if (sorted.some((v, i) => v !== digits[i])) digits = sorted
    else {
      const i = digits.lastIndexOf(Math.max(...digits.slice(1)))
      if (digits[i] > 1) digits[i]--
      else if (repeat) return repeat
    }
  }
}

/** Never the same number twice in a row, or the screen would seem stuck. */
export function series(digits: number, count: number) {
  const low = 10 ** (digits - 1), size = 10 ** digits - low, out: number[] = []
  while (out.length < count) {
    let n = low + Math.floor(Math.random() * size)
    if (n === out.at(-1)) n = low + ((n - low + 1) % size)
    out.push(n)
  }
  return out
}
