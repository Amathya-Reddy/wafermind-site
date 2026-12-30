// Blender parts share the same depth buffer, camera and local transforms as
// the procedural wafer. Decode each asset once, on first use in the Lab.
import { meshes, palette } from './meshes.js'
import { Model } from '../render.js'

const parts = new Map()
function decode(name) {
  const bytes = Uint8Array.from(atob(meshes[name]), (c) => c.charCodeAt(0))
  const data = new DataView(bytes.buffer)
  let offset = 0
  function word() {
    offset += 2
    return data.getInt16(offset - 2, true)
  }
  const vertices = Array.from({ length: word() }, () => [word() / 4096, word() / 4096, word() / 4096])
  const model = new Model()
  while (offset < bytes.length) {
    const count = bytes[offset++]
    const [color, shine] = palette[bytes[offset++]]
    const indices = Array.from({ length: count }, word)
    model.face(
      indices.map((i) => vertices[i]),
      color,
      shine,
    )
    model.faces.at(-1).indices = indices
  }
  const part = { vertices, faces: model.faces }
  parts.set(name, part)
  return part
}

// Model.local composes only rotations, translations and uniform scales.
// Share transformed vertices between adjacent faces, even during transfers.
export function hardware(m, name) {
  const { vertices, faces } = parts.get(name) ?? decode(name)
  const a = m.mat
  const inverse = 1 / Math.hypot(a[0], a[1], a[2])
  const points = vertices.map(([x, y, z]) => [
    a[0] * x + a[3] * y + a[6] * z + a[9],
    a[1] * x + a[4] * y + a[7] * z + a[10],
    a[2] * x + a[5] * y + a[8] * z + a[11],
  ])
  for (const {
    n: [x, y, z],
    indices,
    c,
    k,
  } of faces) {
    const n = [
      (a[0] * x + a[3] * y + a[6] * z) * inverse,
      (a[1] * x + a[4] * y + a[7] * z) * inverse,
      (a[2] * x + a[5] * y + a[8] * z) * inverse,
    ]
    m.faces.push({ n, v: indices.map((i) => points[i]), c, k, id: m.id, side: 1 })
  }
}
