import { useSaved, Seg, Input } from '../kit'

/** How many base units one of each is worth. */
const UNITS = {
  land: { name: 'Land', base: { 'Shotok (decimal)': 435.6, Katha: 720, Bigha: 14400, 'Square feet': 1, Acre: 43560, Chotak: 45, 'Square meters': 10.763910416709722, Hectare: 107639.10416709722 } },
  length: { name: 'Length', base: { Feet: 0.3048, Meters: 1, Inches: 0.0254, Centimeters: 0.01, Millimeters: 0.001, Kilometers: 1000, Miles: 1609.344, Yards: 0.9144 } },
  weight: { name: 'Weight', base: { Kilograms: 1000, Grams: 1, 'Bhori (tola)': 11.6638038, Ana: 11.6638038 / 16, Pounds: 453.59237, Ounces: 28.349523125, 'Maund (mon)': 37324.17216, Seer: 933.104304, 'Metric tons': 1e6 } },
  volume: { name: 'Volume', base: { Liters: 1, Milliliters: 0.001, 'US gallons': 3.785411784, 'UK gallons': 4.54609, 'US cups': 0.2365882365, Tablespoons: 0.01478676478125, Teaspoons: 0.00492892159375, 'Cubic feet': 28.316846592, 'Cubic meters': 1000 } },
  data: { name: 'Data', base: { Megabytes: 1e6, Gigabytes: 1e9, Kilobytes: 1000, Terabytes: 1e12, Bytes: 1, Megabits: 125000, 'Gibibytes (GiB)': 2 ** 30 } },
  temp: { name: 'Temperature', base: { Celsius: 1, Fahrenheit: 1, Kelvin: 1 } },
} as const
type Kind = keyof typeof UNITS
const toC: Record<string, (v: number) => number> = { Celsius: v => v, Fahrenheit: v => ((v - 32) * 5) / 9, Kelvin: v => v - 273.15 }
const fromC: Record<string, (v: number) => number> = { Celsius: v => v, Fahrenheit: v => (v * 9) / 5 + 32, Kelvin: v => v + 273.15 }
const show = (n: number) => (!isFinite(n) ? '' : n !== 0 && (Math.abs(n) < 1e-6 || Math.abs(n) >= 1e15) ? n.toExponential(6) : String(+n.toPrecision(10)))

export default function UnitConverter() {
  const [s, setS] = useSaved('units', { kind: 'land' as Kind, unit: 'Katha', value: '1' })
  const base = UNITS[s.kind].base as Record<string, number>, v = s.value.trim() === '' ? NaN : Number(s.value)
  const convert = (to: string) => (s.kind === 'temp' ? fromC[to](toC[s.unit](v)) : (v * base[s.unit]) / base[to])
  return (
    <div className="stack">
      <Seg label="Convert" value={s.kind} options={(Object.keys(UNITS) as Kind[]).map(k => [k, UNITS[k].name] as const)} onChange={kind => setS({ kind, unit: Object.keys(UNITS[kind].base)[0], value: '1' })} />
      <p className="note">Type in any box. The others follow.</p>
      <div className="units">{Object.keys(base).map(u => <Input key={u} label={u} inputMode="decimal" value={u === s.unit ? s.value : show(convert(u))} onFocus={e => e.target.select()} onChange={e => setS({ ...s, unit: u, value: e.target.value.replace(/[^\d.eE+-]/g, '') })} />)}</div>
      {s.kind === 'land' && <p className="note">Uses 1 katha = 720 sq ft and 1 bigha = 20 katha. Some districts measure katha and bigha differently, so check locally before a sale.</p>}
    </div>
  )
}
