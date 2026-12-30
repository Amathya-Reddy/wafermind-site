import { TAU, ease, blend, sin, cos } from '../render.js'
import { rig, cyan, gold, ink, steel, light, resist } from '../equipment.js'
import { cropFor, patches } from './model.js'
import { fieldProgress, material } from './surface.js'

const radius = 1.5
const sides = [-1, 1]
const body = 0x363e7e
export const serial = 'W01'

// The equipment drawings use different model units. Express the chuck in
// the tool's own units, then normalize the whole bay to one wafer diameter.
export function chuck(tool, t) {
  const spin = TAU * t
  if (tool === 'beam') return { p: [2.98, 2.92, 0], r: 1.26, roll: Math.PI / 2, spin: 0 }
  if (tool === 'polish')
    return {
      p: [0.48 + 0.29 * cos(spin * 1.5), 1.554 + 0.84 * (1 - ease(t, 0.07, 0.28) + ease(t, 0.78, 0.96)), 0],
      r: 0.96,
      flip: Math.PI,
      spin: spin * 2,
    }
  if (tool === 'expose') return { p: [(ease(t, 0.15, 0.85) - 0.5) * 0.79, 1.15, 0], r: 1.72 }
  if (tool === 'inspect' || tool === 'align')
    return { p: [1.03 * sin(spin), 1.15, 0.46 * cos(spin)], r: 1.72 }
  if (tool === 'coat' || tool === 'develop') {
    const turns = tool === 'coat' ? 5 * ease(t, 0.13, 0.94) : ease(t, 0.04, 0.33) + 3 * ease(t, 0.58, 0.96)
    return { p: [0, 1.67, 0], r: 1.86, spin: TAU * turns }
  }
  return { p: [0, 1.8, 0], r: 1.66 }
}

export function fieldState(frame) {
  const { shot } = frame
  if (shot.route) return { station: shot.route.from, t: 1 }
  return { station: shot.station, t: fieldProgress(frame) }
}

// The highlighted field is exaggerated to remain visible at bay scale.
// Reference marks are teaching overlays. Use the GDS crop, never a generic
// stripe pattern, for the feature inside that field.
export function wafer(m, layers, pose, state) {
  const { b, c, local, glow } = rig(m)
  const { p, r, flip = 0, roll = 0, spin = 0 } = pose
  const { station, t } = state
  const i = station?.i ?? 0,
    tool = station?.tool
  const layer = layers[i]
  const accent = parseInt(layer.color.slice(1), 16)
  const level = i + (tool === 'inspect' ? ease(t) : 0)
  const op = station && material(station, t)
  let tint = blend(body, 0x69a7ac, level / 27)
  if (op) {
    tint = blend(tint, steel, Math.max(op.metal * (1 - op.etch), op.over))
    tint = blend(tint, resist, 0.68 * op.window)
  }
  if (tool === 'heat') tint = blend(tint, 0xee7336, sin(Math.PI * t))

  const k = r / radius
  const dx = 0.225,
    dz = 0.225
  let field
  local(
    ...p,
    flip,
    0,
    roll,
    () =>
      local(0, 0, 0, 0, spin, 0, () => {
        c(0, -0.068, 0, 1.477, 0.044, steel, 0.93, radius, 72)
        c(0, -0.026, 0, radius, 0.04, light, 0.85, 1.492, 72)
        // Broad reflected light bands on the polished silicon. The specular
        // term follows the camera in the renderer, the notch follows the chuck.
        const raw = !station || (!i && !op.exposed)
        if (raw) tint = blend(0x526b92, tint, op?.window || 0)
        m.part(244, () => c(0, 0, 0, radius * 0.995, 0.014, tint, 0.75, radius * 0.995, 72))
        if (!raw)
          for (let j = -6; j <= 6; j++) {
            const x = j * 0.223,
              w = 1.953 * Math.sqrt(radius * radius - x * x)
            b(x, 0.009, 0, 0.01, 0.006, w, blend(tint, 0xc1d9e7, 0.42), 0, -1)
            b(0, 0.009, x, w, 0.006, 0.01, blend(tint, 0xc1d9e7, 0.42), 0, -1)
          }
        // One notch and two small fiducials stay attached during spins and flips.
        b(0, 0.012, 1.45, 0.12, 0.017, 0.071, ink, 0, -1)
        for (const s of sides) b(s * 0.124, 0.016, 1.432, 0.074, 0.019, 0.041, gold, 0, -1)
        const hw = 0.209
        local(dx, 0.021, dz, 0, 0, 0, () => {
          b(0, 0, 0, 2 * hw, 0.012, hw * 1.32, ink)
          const j = op && op.exposed > 0.5 ? i : i - 1
          if (j >= 0) {
            const [x, y, u, v] = cropFor(layer),
              scale = (hw * 1.94) / (u - x)
            for (const [a, d, e, f] of patches(layers, layer)[j]) {
              b(
                (a + e - x - u) * 0.5 * scale,
                0.009,
                (y + v - d - f) * 0.5 * scale,
                (e - a) * scale,
                0.005,
                (f - d) * scale,
                parseInt(layers[j].color.slice(1), 16),
                0,
                -1,
              )
            }
          }
          for (const s of sides) {
            b(s * hw, 0.018, 0, 0.022, 0.015, 1.4 * hw, cyan, 0, -1)
            b(0, 0.018, s * 0.66 * hw, 2 * hw, 0.015, 0.022, cyan, 0, -1)
          }
          glow(0, 0.037, 0, 0.23, accent, 0.32)
          field = m.mat.slice(9, 12)
        })
      }),
    k,
  )
  return { serial, p, r, field, tint }
}
