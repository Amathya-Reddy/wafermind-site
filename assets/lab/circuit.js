// One possible standard-cell mapping. Values are settled binary states, without delays.
export const verilog = `module half_adder(
  input  wire A, B,
  output wire SUM, CARRY
);
  assign SUM   = A ^ B;
  assign CARRY = A & B;
endmodule`

export const pins = ['A', 'B', 'GND', 'CARRY', 'SUM', 'VDD']
export const cells = [
  ['A', 'B', 'N'],
  ['A', 'N', 'X'],
  ['B', 'N', 'Y'],
  ['X', 'Y', 'SUM'],
  ['N', null, 'CARRY'],
].map(([a, b, out], i) => {
  const name = 'U' + (i + 1),
    mid = name + '.mid'
  // Source/drain treated as two terminals of a bidirectional switch.
  const mos = (type, gate, from, to) => ({ type, gate, from, to })
  const devices = [mos('p', a, 'VDD', out), mos('n', a, out, b ? mid : 'GND')]
  if (b) devices.push(mos('p', b, 'VDD', out), mos('n', b, mid, 'GND'))
  return { name, a, b, out, devices }
})
export const conducting = (device, nets) => nets[device.gate] === (device.type === 'p' ? 0 : 1)

export function logic(A, B) {
  return { SUM: A ^ B, CARRY: A & B }
}
export function simulate(A, B) {
  const nets = { A, B, GND: 0, VDD: 1 }
  for (const cell of cells) {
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
