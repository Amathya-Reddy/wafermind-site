import { wiredCells } from './physical.js'
export { cells, pins, verilog } from './netlist.js'
export const conducting = (device, nets) => nets[device.gate] === (device.type === 'p' ? 0 : 1)

export function logic(A, B) {
  return { SUM: A ^ B, CARRY: A & B }
}
export function simulate(A, B) {
  const nets = { A, B, GND: 0, VDD: 1 }
  for (const cell of wiredCells) {
    const connected = new Set([cell.out])
    const closed = cell.devices.filter((d) => conducting(d, nets))
    let before
    do {
      before = connected.size
      for (const { from, to } of closed) {
        if (connected.has(from)) connected.add(to)
        if (connected.has(to)) connected.add(from)
      }
    } while (connected.size !== before)
    if (connected.has('VDD') === connected.has('GND'))
      throw Error('Floating or shorted output at ' + cell.name)
    nets[cell.out] = Number(connected.has('VDD'))
  }
  return nets
}

export const vectors = [
  [0, 0],
  [0, 1],
  [1, 0],
  [1, 1],
]
export const dieId = (i) => 'D' + String(i + 1).padStart(2, '0')
export const picked = 18
export const dies = []
for (let j = -3; j <= 3; j++)
  for (let i = -3; i <= 3; i++) if (i * i + j * j <= 10) dies.push([j % 2 ? -i : i, j])
// Fixed teaching faults. The map, wafer prober and package comparison use the same test vectors.
export function faultAt(i) {
  if (i === 4 || i === 23) return 'SUM'
  if (i === 12 || i === 31) return 'CARRY'
  return null
}
export function testVectors(stuckLow = null) {
  return vectors.map(([A, B]) => {
    const expected = logic(A, B),
      measured = simulate(A, B)
    if (stuckLow) measured[stuckLow] = 0
    const pass = measured.SUM === expected.SUM && measured.CARRY === expected.CARRY
    return { A, B, expected, measured, pass }
  })
}
export const results = dies.map((_, i) => testVectors(faultAt(i)))
export const failed = results.flatMap((rows, i) => (rows.every((row) => row.pass) ? [] : [i]))
export function bins(t) {
  const total = Math.min(dies.length, Math.floor(t * 42)),
    fail = failed.filter((i) => i < total)
  return { total, fail, passed: total - fail.length }
}
