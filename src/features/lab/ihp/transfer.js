import { hardware } from './hardware.js'
import { Model, ease, mix, blend, sin, cos } from '../render.js'
import { rig, cyan, gold, metal, dark, ink, steel, light, white, blue } from '../equipment.js'
import { chuck, wafer, fieldState } from './wafer.js'
import { vacuumTool } from './program.js'

const radius = 1.5
const spacing = 15
const portZ = 15.2
const slotY = 3.65
const sides = [-1, 1]
const amber = 0xffb437
function carrier(m, x, y, open) {
  const { b, local, led } = rig(m)
  local(x, y, portZ, 0, 0, 0, () => {
    // Transparent shell exposes the reserved slot. The back-facing port
    // removes the door downwards before the fork can enter.
    for (const s of sides) {
      b(s * 1.7, 0, 0, 0.05, 3.18, 3.65, 0xa46a32, 0.04, -2)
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
    b(0, 0, 1.74, 3.28, 3.02, 0.036, 0x536c83, 0, -2)
    hardware(m, 'cassette')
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
    local(0, 11.13, 0, 0, 0, 0, () => hardware(m, 'trolley'))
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
    led(0, 11.21, 1.21, 1.47)
    led(0, y + 2.23, 0.853, 0.81, gold)
  })
}

// All trajectories are absolute functions of movie time. Reversing the
// sequence loads a machine with exactly the same clearances as unloading it.
const lockZ = portZ / 2
const lockY = 2.94
const bakeX = -spacing / 2
const bakeY = 1.93
const still = new Map()

function bay(m, layers, station, x, end, assembly, pod) {
  // Keep idle equipment in world coordinates. Only the robot, valves,
  // wafer and actuators need to be transformed again on the next frame.
  let bays = still.get(station)
  if (!bays) {
    if (still.size >= 3) still.delete(still.keys().next().value)
    still.set(station, (bays = new Map()))
  }
  const key = end + ':' + pod
  if (!bays.has(key)) {
    const base = new Model()
    const dest = chuck(station.tool, end)
    const k = radius / dest.r
    const pose = { ...dest, r: radius, p: dest.p.map((v, i) => v * k + (i === 0 ? x : 0)) }
    let shell
    base.local(
      x,
      0,
      0,
      0,
      0,
      0,
      () => {
        shell = assembly(
          layers,
          { chapter: { layer: layers[station.i], step: station.step }, shot: station, t: end },
          base,
          true,
        )
      },
      k,
    )
    if (pod) {
      dock(base, x)
      const n = vacuumTool(station.tool) ? 2 : 1
      for (let i = 0; i < n; i++) {
        const z = (portZ * (i + 0.5)) / n
        for (const offset of n === 1 ? [-3.2, 3.2] : [0])
          base.local(x - 2.83, 0, z + offset, 0, 0, 0, () => hardware(base, 'rail'))
      }
      if (n === 2) {
        base.local(x, lockY, lockZ, 0, 0, 0, () => hardware(base, 'loadLock'))
        base.box(x, 1, lockZ, 3.87, 2.07, 3.75, metal, 0.098, 0.47, 0.29)
        for (const d of sides)
          base.local(x - 1.83, 1.38, lockZ + d * 0.86, 0, 0, 0, () => hardware(base, 'pump'))
      }
    }
    bays.set(key, { base, pose, width: shell.width * k, height: shell.height * k, center: shell.center * k })
  }
  const saved = bays.get(key)
  m.faces.push(...saved.base.faces)
  m.lights.push(...saved.base.lights)
  return saved
}

function floor(m, pod) {
  const { b } = rig(m)
  const length = pod ? 21 : 12
  const mid = length / 2 - 3
  b(bakeX, -0.24, mid, 26, 0.28, length, dark, 0.081, 0.54, 0.32)
  for (let j = 0; j < 13; j++)
    for (let k = 0; k < length / 2; k++) {
      b(
        bakeX + (j - 6) * 2,
        -0.096,
        2 * k - 2,
        1.976,
        0.05,
        1.976,
        (j + k) % 2 ? 0x465f78 : 0x4c667e,
        0,
        0.53,
      )
    }
  for (const z of [2.59, length - 3.19]) {
    b(bakeX, -0.05, z, 25.65, 0.016, 0.043, steel)
    for (let j = -12; j <= 12; j++) b(bakeX + j, -0.042, z + 0.092, 0.63, 0.012, 0.05, amber)
  }
}

function pins(m, [x, y, z], rise) {
  if (rise <= 0) return
  for (const [a, b] of [
    [0, -1.04],
    [-0.93, 0.56],
    [0.93, 0.56],
  ]) {
    m.cylinder(x + a, y + rise / 2 - 0.13, z + b, 0.048, rise + 0.08, steel, 0.68, 0.048, 10)
    m.cylinder(x + a, y + rise - 0.115, z + b, 0.083, 0.05, light, 0.42, 0.083, 10)
  }
}

// Two equal-length SCARA links. Solve the elbow analytically in the XZ
// plane, with a separate vertical lift and a rotary end effector.
function arm(m, pose, turn, bx, bz) {
  const { local, b, c } = rig(m)
  let wrist
  local(...pose.p, pose.flip || 0, 0, pose.roll || 0, () => {
    local(0, -0.153, 0, 0, turn, 0, () => {
      if (pose.edge) {
        for (const side of sides) {
          b(1.51 * side, 0, 0.513, 0.106, 0.086, 2.97, light, 0.016, 0.27)
          for (const z of [-0.322, 0.322]) {
            b(side * 1.479, 0.104, z, 0.085, 0.257, 0.103, metal, 0.012)
            b(side * 1.434, 0.208, z, 0.127, 0.044, 0.106, gold, 0.007)
          }
        }
        b(0, 0, 1.971, 3.125, 0.129, 0.203, steel, 0.031, 0.52)
      } else hardware(m, 'fork')
      local(
        0,
        -0.129,
        2.1,
        0,
        0,
        0,
        () => {
          wrist = m.mat.slice(9, 12)
          hardware(m, 'servo')
        },
        0.81,
      )
    })
  })
  const [wx, wy, wz] = wrist
  const dx = wx - bx,
    dz = wz - bz
  const d = Math.hypot(dx, dz)
  const len = 1.97
  const reach = Math.sqrt(Math.max(0, len ** 2 - (d * d) / 4)) / Math.max(0.001, d)
  const ex = bx + dx * 0.5 - dz * reach,
    ez = bz + dz * 0.5 + dx * reach
  const y = wy - 0.19
  c(bx, 0.658, bz, 0.459, 0.24, metal, 0.64, 0.459, 16)
  c(bx, (y + 0.69) / 2, bz, 0.286, y - 0.69, steel, 0.73, 0.286, 16)
  local(bx, y - 0.21, bz, 0, 0, 0, () => hardware(m, 'servo'), 1.25)
  function link(x1, z1, x2, z2, h, col) {
    local((x1 + x2) / 2, h, (z1 + z2) / 2, 0, Math.atan2(x2 - x1, z2 - z1), 0, () => {
      b(0, 0, 0, 0.582, 0.21, len + 0.301, col, 0.039, 0.51, 0.146)
      b(0, 0.106, 0, 0.318, 0.026, len - 0.51, metal, 0.01, 0.6, 0.09)
      b(0, 0.124, 0, 0.056, 0.012, len - 0.73, cyan, 0, -1)
    })
  }
  link(bx, bz, ex, ez, y - 0.18, light)
  link(ex, ez, wx, wz, y + 0.05, white)
  local(ex, y + 0.082, ez, 0, 0, 0, () => hardware(m, 'servo'))
  return wrist
}

function track(m, layers, frame, assembly) {
  const { from, to } = frame.shot.route
  const t = frame.t,
    exit = t < 0.5
  const q = exit ? t : 1 - t
  const x = exit ? -spacing : 0
  const left = bay(m, layers, from, -spacing, 1, assembly, false)
  const right = bay(m, layers, to, 0, 0, assembly, false)
  const primary = exit ? left : right
  const { p } = primary.pose
  const [u, y, z] = p
  const { b, c, glow, local } = rig(m)
  local(bakeX, bakeY, 0, 0, 0, 0, () => hardware(m, 'hotplate'))
  c(bakeX, 0.47, 0, 1.48, 1.06, metal, 0.53, 1.48, 24)
  const heat = ease(t, 0.38, 0.445) - ease(t, 0.52, 0.58)
  c(bakeX, bakeY - 0.46, 0, 1.657, 0.123, blend(0x4687a1, 0xff8e34, heat), -1)
  glow(bakeX, bakeY - 0.29, 1.42, 1.57, 0xff8736, heat * 0.65)
  b(bakeX, 0.151, 6.71, 23, 0.39, 1.09, dark, 0.068)
  for (const s of sides) b(bakeX, 0.406, 6.71 + s * 0.31, 22.8, 0.147, 0.118, steel, 0.023, 0.79)
  const pick = ease(q, 0.006, 0.049),
    up = ease(q, 0.071, 0.102)
  const out = ease(q, 0.092, 0.161),
    across = ease(q, 0.159, 0.264)
  const enter = ease(q, 0.264, 0.327),
    lower = ease(q, 0.328, 0.361)
  const rest = ease(q, 0.396, 0.421)
  const cool = 0.21 * (ease(t, 0.531, 0.565) - ease(t, 0.573, 0.604))
  const X = mix(u, bakeX, across)
  const Z = mix(z, 3.69, out) - 3.69 * enter
  const Y = mix(mix(y + 0.37 * pick + 0.19 * up, 2.65, out), bakeY + 0.37, lower) - 0.37 * rest + cool
  pins(m, p, 0.37 * (pick - ease(q, 0.118, 0.163)))
  pins(m, [bakeX, bakeY, 0], 0.37 * (ease(q, 0.239, 0.287) - rest) + cool)
  const released = 1 - ease(q, 0.035, 0.076) + ease(q, 0.36, 0.395)
  const forkZ = Z + 2.98 * released
  const forkY = Y - 0.079 * (1 - ease(q, 0.06, 0.08) + ease(q, 0.36, 0.373)) + 0.37 * rest - cool
  const wrist = arm(m, { p: [X, forkY, forkZ] }, 0, X - 1.33, 6.71 + Math.min(0, forkZ - 2.45))
  // A transverse slide carries the robot column out from the long rail.
  b(X - 1.33, 0.488, 5.5, 0.86, 0.18, 3.16, metal, 0.043, 0.62)
  const tracked = wafer(m, layers, { p: [X, Y, Z], r: radius }, fieldState(frame))
  const wide = ease(q, 0.07, 0.175) * (1 - ease(q, 0.26, 0.367))
  const follow = ease(q, 0, 0.14)
  const aim = [mix(x, X, follow), mix(primary.center, Y, follow), mix(0, Z, follow)]
  aim[0] = mix(aim[0], bakeX, wide * 0.84)
  aim[2] = mix(aim[2], 1.81, wide)
  const bake = from.tool === 'coat' ? 'Soft bake' : 'Post-exposure bake'
  const phase =
    q < 0.083
      ? exit
        ? 'Lift pins'
        : 'Seat wafer'
      : q < 0.16
        ? exit
          ? 'Withdraw'
          : 'Insert wafer'
        : q < 0.265
          ? 'Track robot'
          : q < 0.393
            ? exit
              ? 'Place on plate'
              : 'Lift from plate'
            : t > 0.535
              ? 'Cool on pins'
              : bake
  const labels = [
    { text: 'W01', p: tracked.field, side: -1, color: cyan },
    { text: phase, p: q < 0.393 ? wrist : [bakeX, bakeY - 0.46, 1.57], side: 1, color: gold },
  ]
  if (wide > 0.32) {
    labels.push(
      { text: from.name, p: [-spacing, left.center, 0], side: -1, color: white },
      { text: to.name, p: [0, right.center, 0], side: 1, color: white },
    )
  }
  return {
    m,
    labels,
    tracked,
    phase,
    aim,
    center: 0,
    width: mix(mix(primary.width, 7.9, follow), 26.9, wide),
    height: mix(mix(primary.height, 5.4, follow), 9.9, wide),
    yaw: mix(0.85, 0.35, follow) - wide * 0.19,
    pitch: mix(0.34, 0.58, follow),
    bake: heat,
    cooling: cool,
    tip: wrist,
  }
}

function pressureLock(m, x, q, exit) {
  const { b, local, rod, glow } = rig(m)
  const inner = 1 - ease(q, 0.396, 0.438)
  const outer = ease(q, 0.562, 0.604)
  const pressure = ease(q, 0.446, 0.554)
  local(x, lockY, lockZ, 0, 0, 0, () => {
    for (const side of sides) {
      const open = side < 0 ? inner : outer
      local(0, 0.064 - 1.185 * open, side * 2.139, 0, side < 0 ? Math.PI : 0, 0, () => hardware(m, 'gate'))
      b(0, 0.819, side * 2.091, 2.031, 0.062, 0.046, open === 1 ? cyan : gold, 0, -1)
    }
    // Gas dots and the relative pressure gauge are explanatory overlays.
    for (let j = 0; j < 36 * pressure; j++) {
      const u = (((j * 0.618 + Math.min(1, q) * 0.6) % 1) - 0.5) * 3.17,
        v = (((j * 0.738) % 1) - 0.5) * 2.91
      const h = 0.35 + 0.329 * sin(j + Math.min(1, q) * 41)
      rod([u, h, v], [u, h + 0.047, v], 0.028, 0x9ae6fa, -1, 0.028, 5)
    }
    b(2.023, -1.16, 0, 0.324, 0.66, 3.27, ink, 0.052)
    for (let j = 0; j < 15; j++)
      b(2.204, -1.16, -1.4 + j * 0.2, 0.042, 0.4, 0.143, j <= pressure * 14 ? cyan : metal, 0, -1)
    glow(2.26, -1.16, 0, 1.58, cyan, 0.12 + pressure * 0.19)
  })
  const phase =
    q < 0.395
      ? 'Vacuum robot'
      : q < 0.446
        ? exit
          ? 'Seal inner gate'
          : 'Open inner gate'
        : q < 0.554
          ? exit
            ? 'Vent load lock'
            : 'Pump down'
          : q < 0.605
            ? exit
              ? 'Open outer gate'
              : 'Seal outer gate'
            : 'Port robot'
  return { inner, outer, pressure, phase }
}

// Transfer to the next support. The pins or cassette support the wafer
// before the empty blade backs out of the slot. A second robot picks it
// up only after pressure equalization in the load lock.
function shuttle(m, x, start, end, q, lo, hi) {
  const [px, py, pz] = start.p
  const [tx, ty, tz] = end
  const lift = ease(q, 0.002, 0.067)
  const clear = ease(q, 0.13, 0.184)
  const slide = 0.5 * ease(q, 0.174, 0.398) + 0.5 * ease(q, 0.66, 0.884)
  const turn = ease(q, 0.398, 0.66)
  const seat = ease(q, 0.881, 0.962)
  const special = start.flip || start.roll
  const shift = special ? 0 : lo === 0 ? 0.39 : 0.071
  if (lo === 0 && !special) pins(m, start.p, 0.39 * (lift - ease(q, 0.28, 0.374)))
  const y =
    mix(
      py + shift * (lo === 0 ? lift : clear) + (start.flip ? -0.32 : start.roll ? 0 : 0.083) * clear,
      ty + 0.071,
      turn,
    ) -
    0.071 * seat
  const pose = {
    p: [mix(px, tx, turn), y, mix(pz, tz, slide)],
    r: radius,
    edge: !!start.flip,
    flip: (start.flip || 0) * (1 - turn),
    roll: (start.roll || 0) * (1 - turn),
  }
  const release = ease(q, 0.976, 1.19)
  const blade = 1 - ease(q, 0.041, 0.139)
  const fork = [
    pose.p[0],
    y - 0.051 * (1 - ease(q, 0.115, 0.16) + ease(q, 0.952, 0.993)),
    pose.p[2] + blade * 3.37 - 3.37 * release,
  ]
  // The implanter and polishing head have off-axis chucks. Their
  // transverse slide keeps the wrist within two link lengths.
  const baseZ = Math.min(hi - 1.411, Math.max(lo + 1.411, fork[2] + 2.1 * cos(turn * Math.PI)))
  const bx = pose.p[0] - 2.83
  if (Math.abs(bx - x + 2.83) > 0.01) {
    m.box((x - 2.83 + bx) / 2, 0.493, baseZ, Math.abs(bx - x + 2.83) + 0.78, 0.18, 0.714, steel, 0.036, 0.66)
  }
  const wrist = arm(m, { ...pose, p: fork }, -Math.PI * turn, bx, baseZ)
  return { pose, wrist }
}

// Leave reading time for the pressure transition. The two ends are
// parameterized independently, since one of the bays may be atmospheric.
export function bayTime(s, vacuum) {
  if (!vacuum) return s
  const keys = [
    [0, 0],
    [0.103, 0.216 * 0.395],
    [0.129, 0.216 * 0.446],
    [0.206, 0.216 * 0.554],
    [0.23, 0.216 * 0.605],
    [0.326, 0.216],
    [0.35, 0.26],
    [0.375, 0.31],
    [0.435, 0.42],
    [0.5, 0.5],
  ]
  for (let i = 1; i < keys.length; i++) {
    const [x0, y0] = keys[i - 1],
      [x1, y1] = keys[i]
    if (s <= x1) return mix(y0, y1, (s - x0) / (x1 - x0))
  }
  return 0.5
}

export function transfer(layers, frame, assembly) {
  const { from, to } = frame.shot.route
  const m = new Model()
  const pod = frame.shot.tool !== 'track'
  floor(m, pod)
  if (!pod) return track(m, layers, frame, assembly)
  const { b } = rig(m)
  const clock = !from ? mix(0.5, 1, frame.t) : !to ? mix(0, 0.5, frame.t) : frame.t
  const exit = !to || clock < 0.5
  const station = exit ? from : to
  const lock = vacuumTool(station.tool)
  const s = bayTime(exit ? clock : 1 - clock, lock)
  const t = exit ? s : 1 - s
  const travel = ease(t, 0.42, 0.58)
  const lift = ease(t, 0.316, 0.416) - ease(t, 0.584, 0.684)
  const open = 1 - ease(t, 0.26, 0.31) + ease(t, 0.69, 0.74)
  const px = mix(-spacing, 0, travel)
  const py = slotY + lift * 3.65
  const x = exit ? -spacing : 0
  const q = s / 0.216
  const main = bay(m, layers, station, x, Number(exit), assembly, true)
  const wide = ease(s, 0.254, 0.421)
  const pull = ease(s, 0, lock ? 0.048 : 0.082)
  const other = exit ? to : from
  if (other && s > 0.24) {
    const offset = exit ? 0 : -spacing
    const parked = bay(m, layers, other, offset, Number(!exit), assembly, true)
    const secure = vacuumTool(other.tool)
    if (!parked.robot) {
      const parkedArm = (parked.robot = new Model())
      if (secure) {
        pressureLock(parkedArm, offset, 2, !exit)
        shuttle(parkedArm, offset, parked.pose, [offset, lockY, lockZ], 2, 0, lockZ)
      }
      shuttle(
        parkedArm,
        offset,
        secure ? { p: [offset, lockY, lockZ] } : parked.pose,
        [offset, slotY, portZ],
        2,
        secure ? lockZ : 0,
        portZ,
      )
    }
    m.faces.push(...parked.robot.faces)
    m.lights.push(...parked.robot.lights)
  }
  const onRobot = q < 1
  const support = [x, lockY, lockZ],
    slot = [x, slotY, portZ]
  let gates, handler
  const loadPose = main.pose
  if (lock) {
    gates = pressureLock(m, x, q, exit)
    const inside = shuttle(m, x, loadPose, support, q / 0.322, 0, lockZ)
    const room = shuttle(m, x, { p: support }, slot, (q - 0.613) / 0.387, lockZ, portZ)
    handler = q < 0.49 ? inside : room
  } else handler = shuttle(m, x, loadPose, slot, q, 0, portZ)
  const held = lock && q >= 0.322 && q <= 0.613
  const pose = !onRobot ? { p: [px, py, portZ], r: radius } : held ? { p: support, r: radius } : handler.pose
  if (s > 0.235) {
    for (const z of sides) {
      b(bakeX, 12.06, portZ + z * 0.69, spacing + 18, 0.39, 0.3, metal, 0.048, 0.53)
      b(bakeX, 11.91, portZ + z * 0.83, spacing + 18, 0.061, 0.04, cyan, 0, -1)
    }
    for (let j = -14; j < 15; j++) b(bakeX + j * 1.11, 12.28, portZ, 0.09, 0.09, 1.71, steel)
  }
  carrier(m, px, py, open)
  hoist(m, px, py)
  const tracked = wafer(m, layers, pose, fieldState(frame))
  const aim = pose.p.map((v, i) => mix([x, main.center, 0][i], v, pull))
  // Track the fork from the side, then pull back far enough to see both
  // load ports and the overhead vehicle moving relative to the bays.
  if (!lock) aim[2] = mix(aim[2], lockZ, 0.36 * ease(q, 0.21, 0.41) * (1 - ease(q, 0.61, 0.83)))
  aim[0] = mix(aim[0], bakeX, wide * 0.89)
  aim[1] = mix(aim[1], 5.6, wide)
  aim[2] = mix(aim[2], 9.32, wide)
  const near = lock ? ease(q, 0.181, 0.329) * (1 - ease(q, 0.639, 0.807)) : 0
  const phase =
    s < 0.216
      ? lock
        ? gates.phase
        : q < 0.174
          ? exit
            ? 'Pick up'
            : 'Set down'
          : q > 0.847
            ? exit
              ? 'Return to slot'
              : 'Pick from slot'
            : exit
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
    {
      text: phase,
      p: held ? [x + 2.2, lockY - 1.16, lockZ] : onRobot ? handler.wrist : [px, py + 1.73, portZ],
      color: gold,
      side: 1,
    },
  ]
  if (near > 0.51) {
    labels.push(
      { text: 'Vacuum side', p: [x, lockY + 0.78, lockZ - 1.89], color: white, side: 1 },
      { text: 'Room side', p: [x, lockY + 0.78, lockZ + 1.89], color: white, side: -1 },
    )
  }
  if (s > 0.35 && from && to)
    labels.push(
      { text: from.name, p: [-spacing, 1, 0], color: white, side: -1 },
      { text: to.name, p: [0, 1, 0], color: cyan, side: 1 },
    )
  if (s > 0.24) labels.push({ text: 'Hoist', p: [px, 11.16, portZ], color: white, side: -1 })
  return {
    m,
    labels,
    tracked,
    center: 0,
    aim,
    width: mix(mix(main.width, 11.4, pull) - near * 3.2, 29.8, wide),
    height: mix(mix(main.height, 8.5, pull) - near * 2.4, 19, wide),
    yaw: mix(0.85, 1.26, pull) - wide * 0.95,
    pitch: mix(0.34, 0.477, pull) - wide * 0.17,
    phase,
    travel,
    lift,
    open,
    onRobot,
    carrier: [px, py, portZ],
    gates,
    held,
  }
}
