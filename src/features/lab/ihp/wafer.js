import { Model, TAU, ease, mix, blend, sin, cos } from '../render.js'
import { rig, cyan, gold, metal, dark, ink, steel, light, white, glass, resist, blue } from '../equipment.js'
import { cropFor, patches } from './model.js'
import { material } from './surface.js'

const radius = 1.5
const spacing = 15
const portZ = 9.7
const slotY = 3.65
const sides = [-1, 1]
const amber = 0xffb437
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
  if (tool === 'expose') return { p: [(ease(t, 0.02, 0.92) - 0.5) * 1.9, 1.15, 0], r: 1.72 }
  if (tool === 'inspect' || tool === 'align')
    return { p: [1.03 * sin(spin), 1.15, 0.46 * cos(spin)], r: 1.72 }
  if (tool === 'coat' || tool === 'develop') return { p: [0, 1.67, 0], r: 1.86, spin: spin * 2 }
  return { p: [0, 1.8, 0], r: 1.66 }
}

export function fieldState(frame) {
  const { shot, t } = frame
  if (shot.route) return { station: shot.route.from, t: 1 }
  return { station: shot.station, t }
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
        c(0, -0.047, 0, radius, 0.086, steel, 0.73, radius, 56)
        c(0, 0, 0, radius * 0.995, 0.014, tint, 0.45, radius * 0.995, 56)
        for (let j = -6; j <= 6; j++) {
          const x = j * 0.223,
            w = 1.953 * Math.sqrt(radius * radius - x * x)
          b(x, 0.009, 0, 0.01, 0.006, w, 0x8caec5, 0, -1)
          b(0, 0.009, x, w, 0.006, 0.01, 0x8caec5, 0, -1)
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

function carrier(m, x, y, open) {
  const { b, local, led } = rig(m)
  local(x, y, portZ, 0, 0, 0, () => {
    // Transparent shell exposes the reserved slot. The back-facing port
    // removes the door downwards before the fork can enter.
    for (const s of sides) {
      if (s < 0) b(s * 1.7, 0, 0, 0.12, 3.18, 3.65, amber, 0.04, -2)
      for (const z of sides) b(s * 1.68, 0, z * 1.68, 0.11, 3.16, 0.12, amber, 0.025, 0.6)
      for (let j = -5; j <= 5; j++)
        if (s < 0 || j <= 0)
          b(
            s * 1.549,
            j * 0.235 - 0.12,
            0,
            0.27,
            0.05,
            2.77,
            j === 0 ? cyan : steel,
            0.012,
            j === 0 ? -1 : 0.43,
          )
    }
    b(0, -0.85, 1.74, 3.28, 1.3, 0.036, glass, 0, -2)
    b(0, -1.6, 0, 3.64, 0.2, 3.76, metal, 0.058, 0.63)
    b(0, 1.62, 0, 3.65, 0.2, 3.76, amber, 0.061, 0.55)
    b(0, 1.79, 0, 1.05, 0.25, 0.98, steel, 0.05, 0.58)
    b(0, 1.94, 0, 1.46, 0.13, 1.29, light, 0.04, 0.55)
    b(0, 1.27, 1.8, 2.1, 0.32, 0.077, dark, 0.018)
    for (let j = 0; j < 10; j++) b(-0.83 + 0.18 * j, 1.28, 1.85, 0.039 + 0.028 * (j % 3), 0.22, 0.02, white)
    led(0, -1.55, 1.9, 1.42, open > 0.95 ? cyan : gold)
    local(0, -2.1 * ease(open, 0.19, 1), -1.84 - 0.3 * ease(open, 0, 0.19), 0, 0, 0, () => {
      b(0, 0, 0, 3.32, 3.02, 0.12, 0xc77828, 0.046, 0.34)
      for (const s of sides) b(s * 0.72, 0, -0.09, 0.37, 0.58, 0.09, metal, 0.046)
    })
  })
}

function dock(m, x) {
  const { b, led, local, rod } = rig(m)
  local(x, 0, portZ, 0, 0, 0, () => {
    b(0, 0.22, 0, 4.26, 0.34, 4.24, dark, 0.083, 0.64)
    b(0, 1.05, 0, 3.82, 1.5, 3.63, light, 0.092, 0.27)
    b(0, 1.855, 0, 4.04, 0.18, 3.94, metal, 0.048, 0.62)
    for (const s of sides) {
      b(s * 1.93, 2.55, -1.94, 0.18, 5.05, 0.37, steel, 0.04)
      rod([s * 1.82, 0.35, -2.24], [s * 1.82, 5.18, -2.24], 0.051, blue)
      for (let j = 0; j < 6; j++) b(s * 0.99, 0.7 + j * 0.112, 1.83, 1.27, 0.05, 0.073, metal)
    }
    b(0, 5.23, -1.94, 4.1, 0.2, 0.34, light, 0.035)
    led(0, 1.48, 1.83, 2.8)
  })
}

function hoist(m, x, y) {
  const { b, c, rod, local, led } = rig(m)
  local(x, 0, portZ, 0, 0, 0, () => {
    b(0, 11.13, 0, 3.43, 1.08, 2.29, white, 0.15, 0.38)
    b(0, 10.53, 0, 3.13, 0.2, 2.11, dark, 0.046)
    for (const s of sides) {
      for (const z of sides) {
        rod([s * 0.85, 10.49, z * 0.65], [s * 0.85, y + 2.32, z * 0.65], 0.032, steel, 0.6)
        rod([s * 1.08, 11.8, z * 0.71], [s * 1.08, 11.8, z * 1.06], 0.28, metal, 0.7)
      }
      b(s * 0.79, y + 2.1, 0, 0.11, 0.51, 1.04, metal, 0.04)
      b(s * 0.68, y + 1.827, 0, 0.27, 0.099, 0.9, dark)
    }
    b(0, y + 2.23, 0, 2.13, 0.39, 1.68, light, 0.05, 0.4)
    c(0, 11.98, 0, 0.34, 0.23, steel)
    led(0, 11.21, 1.16, 1.47)
    led(0, y + 2.23, 0.853, 0.81, gold)
  })
}

// Linear robot carriage with a lift column and a pivoting end effector.
function robot(m, x, pose, q, release) {
  const { b, c, local, rod } = rig(m)
  const [px, py, pz] = pose.p
  // Swing the fork around under the wafer in the free space between the
  // two openings. At either end the wrist remains outside the enclosure.
  const turn = -Math.PI * ease(q, 0.29, 0.71)
  let wrist
  local(
    px,
    py - 0.068 * ease(release, 0, 0.2),
    pz - 3.3 * ease(release, 0.19, 1),
    pose.flip,
    0,
    pose.roll,
    () => {
      local(0, -0.133, 0, 0, turn, 0, () => {
        for (const side of sides) b(0.51 * side, 0, 0.55, 0.158, 0.077, 2.91, white, 0.019, 0.53)
        b(0, -0.037, 2.04, 1.38, 0.17, 0.34, steel, 0.043, 0.39)
        local(0, -0.16, 2.12, 0, 0, 0, () => {
          wrist = m.mat.slice(9, 12)
          c(0, 0, 0, 0.265, 0.25, metal)
          c(0, 0.14, 0, 0.193, 0.052, cyan, -1)
        })
      })
    },
  )
  const [wx, wy, wz] = wrist
  const rail = x - 2.63
  const slide = Math.min(6.91, Math.max(2.8, wz))
  const top = Math.max(0.94, wy - 0.38)
  b(rail, 0.26, 4.87, 0.76, 0.4, 5.19, dark, 0.056, 0.52)
  for (const side of sides) b(rail + side * 0.21, 0.486, 4.87, 0.058, 0.078, 5.1, steel)
  c(rail, 0.677, slide, 0.45, 0.37, metal)
  c(rail, (top + 0.786) / 2, slide, 0.229, top - 0.786, steel, 0.65)
  c(rail, top, slide, 0.32, 0.22, cyan, -1)
  const elbow = [(rail + wx) / 2, top, (slide + wz) / 2 + 0.65]
  rod([rail, top, slide], elbow, 0.175, light)
  c(...elbow, 0.235, 0.397, metal)
  rod(elbow, wrist, 0.145, white)
}

function path(q, endpoint, x) {
  // First withdraw along the tool axis, then turn face-down or vertical
  // chucks upright in free space before entering the cassette.
  const lift = ease(q, 0, 0.11)
  const clear = ease(q, 0.32, 0.68)
  const slide = ease(q, 0.045, 0.98)
  const [px, py, pz] = endpoint.p
  return {
    p: [
      mix(px, x, clear),
      mix(py + 0.26 * lift, slotY + 0.09, clear) - 0.09 * ease(q, 0.92, 0.99),
      mix(pz, portZ, slide),
    ],
    flip: (endpoint.flip || 0) * (1 - clear),
    roll: (endpoint.roll || 0) * (1 - clear),
    r: radius,
  }
}

export function transfer(layers, frame, assembly) {
  const { from, to } = frame.shot.route
  const m = new Model()
  const { b, local } = rig(m)
  const t = !from ? mix(0.5, 1, frame.t) : !to ? mix(0, 0.5, frame.t) : frame.t
  const travel = ease(t, 0.42, 0.58)
  const lift = ease(t, 0.316, 0.416) - ease(t, 0.584, 0.684)
  const open = 1 - ease(t, 0.255, 0.31) + ease(t, 0.69, 0.745)
  const px = mix(-spacing, 0, travel)
  const py = slotY + lift * 3.65
  const exit = !to || t < 0.5
  const x = exit ? -spacing : 0
  const s = exit ? t : 1 - t
  const station = exit ? from : to
  const { tool } = station
  const endpoint = chuck(tool, exit ? 1 : 0)
  const k = radius / endpoint.r
  const finish = { ...endpoint, p: endpoint.p.map((v, i) => v * k + (i === 0 ? x : 0)) }
  const q = Math.min(1, s / 0.216)
  const onRobot = s < 0.216
  const pose = onRobot ? path(q, finish, x) : { p: [px, py, portZ], r: radius }
  let primary
  function bay(station, offset, end) {
    if (!station) return
    const factor = radius / chuck(station.tool, end).r
    local(
      offset,
      0,
      0,
      0,
      0,
      0,
      () => {
        const shell = assembly(
          layers,
          { chapter: { layer: layers[station.i], step: station.step }, shot: station, t: end },
          m,
          true,
        )
        if (offset === x) primary = shell
      },
      factor,
    )
    dock(m, offset)
  }
  if (from && (exit || s > 0.23)) bay(from, -spacing, 1)
  if (to && (!exit || s > 0.23)) bay(to, 0, 0)
  // Cut away the near end of the overhead track for the fork close-up.
  if (s > 0.27) {
    for (const z of sides) {
      b(-spacing / 2, 12.06, portZ + z * 0.69, spacing + 18, 0.39, 0.3, metal, 0.048, 0.53)
      b(-spacing / 2, 11.91, portZ + z * 0.83, spacing + 18, 0.061, 0.04, cyan, 0, -1)
    }
    for (let j = -14; j < 15; j++) b(-spacing / 2 + j * 1.11, 12.28, portZ, 0.09, 0.09, 1.71, steel)
  }
  carrier(m, px, py, open)
  hoist(m, px, py)
  robot(m, x, path(q, finish, x), q, ease(s, 0.216, 0.253))
  if (s > 0.23 && from && to) {
    const other = exit ? 0 : -spacing
    robot(m, other, { p: [other, slotY, portZ], r: radius, flip: 0, roll: 0 }, 1, 1)
  }
  const tracked = wafer(m, layers, pose, fieldState(frame))
  const pull = ease(s, 0, 0.106)
  const wide = ease(s, 0.238, 0.42)
  const aim = pose.p.map((v, i) => mix([x, primary.center * k, 0][i], v, pull))
  aim[1] += wide * 1.15
  // Anchor the moving camera to both load ports during travel. The hoist
  // must visibly traverse the frame rather than remaining fixed at centre.
  aim[0] = mix(aim[0], -spacing / 2, wide * 0.79)
  aim[1] = mix(aim[1], 6, wide)
  aim[2] = mix(aim[2], 6, wide)
  const where =
    s < 0.216
      ? exit
        ? 'Robot unload'
        : 'Robot load'
      : s < 0.315
        ? exit
          ? 'Seal FOUP'
          : 'Open FOUP'
        : s < 0.42
          ? exit
            ? 'Lift FOUP'
            : 'Dock FOUP'
          : 'Overhead transfer'
  const labels = [
    { text: 'W01', p: tracked.field, color: cyan, side: -1 },
    { text: where, p: onRobot ? pose.p : [px, py + 1.73, portZ], color: gold, side: 1 },
  ]
  if (s > 0.35 && from && to) {
    labels.push({ text: from.name, p: [-spacing, 1, 0], color: white, side: -1 })
    labels.push({ text: to.name, p: [0, 1, 0], color: cyan, side: 1 })
  }
  if (s > 0.24) labels.push({ text: 'Hoist', p: [px, 11.16, portZ], color: white, side: -1 })
  return {
    m,
    labels,
    tracked,
    center: 0,
    aim,
    width: mix(mix(primary.width * k, 13.4, pull), 25, wide),
    height: mix(mix(primary.height * k, 10.7, pull), 17, wide),
    yaw: mix(0.85, 1.37, pull) - wide * 1.08,
    pitch: mix(0.34, 0.47, pull) - wide * 0.18,
    phase: where,
    travel,
    lift,
    open,
    onRobot,
    carrier: [px, py, portZ],
  }
}
