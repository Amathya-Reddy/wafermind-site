import { shapes, ports } from './physical.js'

// GDSII stream export in 1 nm database units. Flattened teaching core only.
// No fictional bond pads, masks with optical corrections or simulated z heights.
export function stream() {
  const data = []
  const u16 = (x) => [(x >> 8) & 255, x & 255]
  const i32 = (x) => [(x >> 24) & 255, (x >> 16) & 255, ...u16(x)]
  function record(tag, type, bytes = []) {
    if (bytes.length % 2) bytes.push(0)
    data.push(...u16(4 + bytes.length), tag, type, ...bytes)
  }
  const text = (tag, str) => record(tag, 6, [...new TextEncoder().encode(str)])
  const time = [2026, 1, 1, 0, 0, 0, 2026, 1, 1, 0, 0, 0].flatMap(u16)
  record(0, 2, u16(600))
  record(1, 2, time)
  text(2, 'WAFERMIND')
  record(
    3,
    5,
    [
      0x3e, 0x41, 0x89, 0x37, 0x4b, 0xc6, 0xa7, 0xf0, 0x39, 0x44, 0xb8, 0x2f, 0xa0, 0x9b, 0x5a,
      0x54,
    ],
  )
  record(5, 2, time)
  text(6, 'HA01')
  for (const { layer, points } of shapes) {
    const [l, d] = layer.split(':').map(Number)
    record(8, 0)
    record(13, 2, u16(l))
    record(14, 2, u16(d))
    record(16, 3, [...points, ...points.slice(0, 2)].flatMap(i32))
    record(17, 0)
  }
  for (const [net, [x, y]] of Object.entries(ports)) {
    const layer = ['GND', 'VDD'].includes(net) ? 68 : 69
    record(12, 0)
    record(13, 2, u16(layer))
    record(22, 2, u16(5))
    record(16, 3, [x ? x - 135 : 135, y].flatMap(i32))
    text(25, net)
    record(17, 0)
  }
  record(7, 0)
  record(4, 0)
  return Uint8Array.from(data)
}
