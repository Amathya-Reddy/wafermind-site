import { Model, PI, TAU, cos, sin, min, max, abs, blend, mix, ease, ramp } from './render.js'
import {
  rig,
  steel,
  white,
  light,
  dark,
  ink,
  metal,
  gold,
  amber,
  cyan,
  blue,
  purple,
  glass,
  pcb,
  sides,
  si,
  oxide,
  poly,
  resist,
} from './equipment.js'
import { bins, dies } from './circuit.js'
export { bins, dies }
export function sweep(t) {
  // Illustrative transfer curve, fixed drain bias and the long-channel triode approximation.
  const vg = 3 * ease(t, 0.432, 0.682),
    overdrive = max(0, vg - 0.8),
    vd = Math.min(0.1, overdrive),
    ma = 0.016 + 12 * (overdrive * vd - 0.5 * vd * vd)
  return { vg, ma }
}
export function exposure(t) {
  const a = ramp(t, 1 / 3, 2 / 3),
    step = ease(t, 0.668, 0.769),
    b = ramp(t, 0.77, 0.985)
  const y = a - b - 0.5
  return { reticle: 4 * y, wafer: -y, step, live: (a > 0 && a < 1) || (b > 0 && b < 1), a, b }
}
export const gateCD = (width) => width / 4
export function settings(id) {
  let center = 1.12,
    size = 8.25,
    pitch = 0.44,
    yaw = 0.52
  if (
    [
      'switch',
      'layout',
      'isolate',
      'films',
      'develop',
      'etch',
      'implant',
      'contact',
      'cmp',
      'protect',
    ].includes(id)
  ) {
    center = 1.05
    pitch = 0.47
    yaw = 0.38
    size = 7.9
  }
  if (id === 'layout' || id === 'protect') pitch = 0.88
  if (id === 'scan') {
    pitch = 0.245
    yaw = 0.49
  }
  if (id === 'pull') {
    center = 2.54
    size = 7.9
    pitch = 0.31
  }
  if (id === 'load') {
    size = 12.32
    center = 2.41
    pitch = 0.361
    yaw = 0.4
  }
  if (id === 'sort' || id === 'system' || id === 'dice') {
    size = 9.7
    pitch = 0.86
    center = 0.75
    yaw = 0.36
  }
  if (id === 'bond') {
    pitch = 0.44
    yaw = 0.34
    size = 8.1
  }
  if (id === 'probe') {
    size = 9.2
    center = 1.9
    pitch = 0.37
  }
  if (id === 'inspect') {
    size = 8.8
    center = 1.75
  }
  if (id === 'mask' || id === 'slice') center = 1.69
  if (id === 'coat') size = 9.8
  const frames = {
    switch: [0.46, 8.12],
    layout: [0.22, 8.6],
    mask: [1.21, 8.55],
    pull: [2.55, 8.9],
    slice: [1.66, 7.6],
    polish: [1.32, 7.2],
    clean: [1.36, 6.85],
    coat: [1.43, 8.3],
    scan: [2.75, 11.65],
    protect: [0.33, 8.21],
    probe: [1.79, 8.63],
    dice: [1.69, 9.43],
    final: [1.56, 8.94],
    stress: [1.94, 9.1],
  }
  if (frames[id]) [center, size] = frames[id]
  return { center, size, pitch, yaw }
}
export function mechanism(id, t, width = 400) {
  const m = new Model(),
    {
      b,
      c,
      rod,
      local,
      glow,
      pipe,
      part: P,
      panel,
      stack,
      screen,
      led,
      cabinet,
      chip,
      wafer,
      carrier,
      stage,
    } = rig(m)
  const e = (a, b) => ease(t, a, b),
    v = (a, b) => ramp(t, a, b),
    A = e(0.04, 0.31),
    B = e(0.34, 0.64),
    C = e(0.675, 0.95)
  const base = (w = 6, d = 3.3) => {
    b(0, -0.235, 0, w + 0.42, 0.44, d + 0.4, dark, 0.12, 0.4)
    b(0, -0.03, 0, w + 0.17, 0.07, d + 0.16, metal, 0.03, 0.4)
    for (let s of sides) led(w * 0.37 * s, -0.19, d / 2 + 0.204, 0.75)
  }
  const sub = () => b(0, 0.395, 0, 5.8, 0.79, 3.2, si, 0.026, 0.24)
  const ox = () => b(0, 0.851, 0, 5.8, 0.122, 3.2, oxide, 0.009)
  const bar = (width / 400) * 0.8
  const line = (y, h, col, w = bar) => b(0, y + h * 0.5, 0, w, h, 3.2, col, 0.012, 0.21)
  const field = (y, h, col) => {
    for (let s of sides)
      b(s * (1.45 + bar * 0.25), y + h * 0.5, 0, (5.8 - bar) / 2, h, 3.2, col, 0.01, 0.18)
  }
  const junctions = (f = 1, col = blue) => {
    for (let s of sides)
      b(
        s * (1.26 + bar * 0.235),
        0.8 - 0.195 * f,
        0,
        2.52 - bar * 0.47,
        0.39 * f,
        3.218,
        col,
        0.016,
        0.26,
      )
  }
  const beam = (x1, y1, z1, x2, y2, z2, col = purple, r = 0.023) =>
    rod([x1, y1, z1], [x2, y2, z2], r, col, -1, r, 7)
  const particles = (start, end, low, high, col, skip = false) => {
    if (t < start || t > end) return
    for (let i = 0; i < 42; i++) {
      const x = sin(i * 53) * 2.69,
        z = cos(i * 37) * 1.45,
        y = mix(high, low, (t * 12 + i * 0.618) % 1)
      if (skip && abs(x) < (id === 'isolate' ? 1.89 : bar * 0.53)) continue
      rod([x, y, z], [x, y + 0.114, z], 0.031, col, -1, 0.019, 5)
    }
  }
  function lessonPackage(x, y, z, w) {
    b(x, y + 0.137 * w, z, w, 0.198 * w, w * 0.75, ink, 0.03 * w)
    c(x - w * 0.38, y + 0.24 * w, z - w * 0.28, w * 0.045, 0.012 * w, light)
    for (const side of sides)
      for (let i = -1; i <= 1; i++)
        b(
          x + side * w * 0.515,
          y,
          z + i * w * 0.184,
          w * 0.17,
          w * 0.084,
          w * 0.078,
          steel,
          w * 0.012,
        )
  }
  switch (id) {
    case 'switch': {
      const on = e(0.32, 0.55) - e(0.906, 0.98)
      base()
      P(1, sub)
      P(2, () => junctions())
      P(3, () => line(0.8, 0.112, oxide, 1.06))
      P(4, () => {
        line(0.913, 0.49, blend(poly, cyan, on), 1.01)
        for (let x of [-1.72, 0, 1.72]) {
          const h = x ? 1.016 : 0.411
          b(x, 1.81 - h / 2, 0, 0.42, h, 0.6, steel, 0.023, 0.61)
          b(x, 1.88, 0, 1.04, 0.17, 0.92, gold, 0.025, 0.65)
        }
      })
      P(5, () => {
        b(0, 0.753, 0, 0.85, 0.11, 3.222, blend(si, cyan, on))
        if (on > 0.4)
          for (let j = 0; j < 4; j++)
            for (let i = 0; i < 10; i++)
              c(
                -2.18 + 4.36 * ((i / 10 + t * 2.7) % 1),
                0.752,
                1.624 + j * 0.005,
                0.032,
                0.048,
                cyan,
                -1,
                0.032,
                6,
              )
        glow(0.1, 0.78, 1.6, 1.1, cyan, on * 0.49)
      })
      break
    }
    case 'layout': {
      base(6, 4)
      P(1, () => b(0, 0.05, 0.26, 4.94, 0.1, 1.86, pcb, 0.025))
      P(2, () => b(0, 0.18, 0.02, bar, 0.16, 3.82 * (0.1 + 0.9 * A), purple, 0.02))
      P(3, () => {
        for (let x of [-1.64, 0, 1.64])
          b(x, 0.325, x ? 0.26 : -1.48, 0.45 * B, 0.38, 0.45 * B, gold, 0.018)
      })
      P(4, () => {
        for (let x of [-1.64, 0, 1.64]) {
          let l = x ? 1.73 : 2.8
          b(
            x ? x : (l * B) / 2,
            0.554,
            x ? 0.26 + (l * B) / 2 : -1.48,
            x ? 0.55 : l * B,
            0.15,
            x ? l * B : 0.55,
            blue,
            0.015,
          )
        }
        if (t > 0.67) b(-2.91 + 5.82 * C, 0.646, 0, 0.055, 0.03, 4.0, cyan, 0, -1)
      })
      break
    }
    case 'mask': {
      base(5.7, 4.1)
      P(1, () => {
        b(0, 0.24, 0, 5.3, 0.44, 3.86, glass, 0.06, 0.65)
        for (let s of sides)
          b(s * (1.325 + bar / 4), 0.51, 0, (5.3 - bar) / 2, 0.1 * (1 - B), 3.86, dark)
      })
      P(2, () => {
        let x = -2.54 + 5.08 * A,
          z = 1.7 * sin(16 * PI * A)
        c(0, 3.41, 0, 0.72, 1.14, white, 0.4)
        c(0, 2.66, 0, 0.26, 0.59, metal, 0.65, 0.67)
        if (t < 0.334 && abs(x) > bar / 2) {
          beam(0, 2.44, 0, x, 0.586, z, blue)
          glow(x, 0.6, z, 0.54, blue)
        }
      })
      P(3, () => b(0, 0.523, 0, bar, 0.13, 3.86, ink, 0.016, 0.34))
      P(4, () => {
        let x = -2.48 + 4.96 * C
        b(x, 1.54, 0, 0.48, 0.37, 4.13, light, 0.034)
        b(x, 1.33, 0, 0.21, 0.09, 3.96, dark)
        if (t > 0.66) for (let s of sides) beam(x, 1.31, s * 1.75, x, 0.55, s * 1.75, cyan)
      })
      break
    }
    case 'pull': {
      P(1, () => {
        c(0, 0.22, 0, 2, 0.43, dark)
        c(0, 0.76, 0, 1.89, 1.03, metal, 0.62, 2.13)
        c(0, 1.27, 0, 2.17, 0.19, light, 0.65)
        for (let i = 0; i < 4; i++) c(0, 0.48 + i * 0.19, 0, 1.99 + i * 0.045, 0.064, amber, -1)
      })
      const h = B * 1.13 + 2.02 * C
      P(2, () => {
        c(0, 1.41, 0, 1.97, 0.11, 0xff7615, -1)
        for (let i = 0; i < 15; i++) {
          let a = (TAU * i) / 15 + t * 7
          c(1.51 * cos(a), 1.47, 1.51 * sin(a), 0.105, 0.014, gold, -1)
        }
        glow(0, 1.58, 1.09, 2.05, amber, 0.56)
      })
      P(3, () => {
        let y = 1.45 + (1 - A) * 1.98 + h
        c(0, y + 0.36, 0, 0.16, 0.72, steel, 0.87)
        c(0, y + 0.79, 0, 0.46, 0.32, dark)
        c(0, (y + 6.37) / 2, 0, 0.083, 4.72 - y, steel)
        local(0, y + 0.83, 0, 0, t * 11, 0, () => b(0.4, 0, 0, 0.18, 0.086, 0.21, cyan))
      })
      P(4, () => {
        if (h > 0.005) {
          c(0, 1.46 + h - B * 0.565, 0, 0.14 + 0.98 * B, 1.13 * B, steel, 0.98, 0.14)
          c(0, 1.46 + 1.01 * C, 0, 1.12, 2.02 * C, metal, 1.15)
          c(0, 1.5, 0, 0.14 + 0.98 * B, 0.058, gold, -1)
          if (C > 0.06)
            local(0, 1.5, 0, 0, -t * 11, 0, () => b(1.119, C, 0, 0.024, C * 1.94, 0.055, steel))
        }
      })
      break
    }
    case 'slice': {
      const y = 2.83 - 2.23 * B
      const disc = (x, r, w, col) => rod([x - w / 2, y, 0], [x + w / 2, y, 0], r, col, 0.76, r, 36)
      P(1, () => {
        disc(-1.29 - C * 0.49, 1.09, 0.96, metal)
        disc(1.29 + C * 0.49, 1.09, 0.96, metal)
      })
      P(2, () => {
        for (let i = -4; i <= 4; i++) {
          let x = i * 0.203
          beam(x, 1.69, -1.88, x, 1.69, 1.88, gold, 0.014)
          c(x, 1.694, ((t * 12 + i * 0.87) % 1) * 3.6 - 1.8, 0.038, 0.043, white)
        }
      })
      P(3, () => {
        for (let s of sides) {
          rod([-1.44, 1.33, s * 1.88], [1.44, 1.33, s * 1.88], 0.36, steel)
          for (let i = -4; i <= 4; i++)
            rod(
              [i * 0.203 - 0.022, 1.33, s * 1.88],
              [i * 0.203 + 0.022, 1.33, s * 1.88],
              0.365,
              dark,
            )
        }
      })
      P(4, () => {
        for (let i = -3.5; i < 4; i++)
          disc(i * (0.203 + C * 0.115), 1.09, 0.203 - 0.028 * B, blend(metal, steel, B))
      })
      break
    }
    case 'polish': {
      const y = 2.29 - 1.16 * (A - C)
      stage(0, 0, 2.45)
      P(1, () => {
        c(0, 0.87, 0, 2.48, 0.2, glass)
        local(0, 0.978, 0, 0, t * 16, 0, () => {
          for (let i = 0; i < 5; i++) b(0, 0, (i - 2) * 0.58, 4.26, 0.014, 0.042, oxide)
        })
      })
      P(2, () => {
        c(0.46, y + 0.46, 0, 1.34, 0.61, steel, 0.82)
        c(0.46, y + 0.85, 0, 0.84, 0.18, dark)
        c(0.46, y + 1.21, 0, 0.39, 0.61, metal, 0.9)
        let a = t * 12
        c(0.46 + 1.1 * sin(a), y + 0.78, 1.1 * cos(a), 0.085, 0.024, gold)
      })
      P(3, () => c(0.46, y + 0.061, 0, 1.38, 0.134, blend(si, light, B), 0.87))
      P(4, () => {
        pipe(
          [
            [-2.12, 0.82, -1.43],
            [-2.12, 2.39, -1.43],
            [-1.66, 2.39, 0.22],
            [-1.66, 2.03, 0.22],
          ],
          0.126,
          steel,
        )
        if (t > 0.21 && t < 0.72) beam(-1.66, 2.02, 0.22, -1.66, 0.98, 0.22, cyan, 0.054)
      })
      break
    }
    case 'load': {
      const x = -4.28 + 1.84 * A,
        y = 2.21 - 1.52 * e(0.335, 0.516)
      const open = e(0.52, 0.661),
        lift = e(0.756, 0.802),
        out = e(0.802, 0.97)
      P(1, () => {
        b(-1.3, 4.94, 0, 8.3, 0.32, 0.41, metal, 0.057)
        b(-1.3, 4.95, 0.213, 8.14, 0.055, 0.026, cyan, 0, -1)
        b(x, 4.73, 0, 2.16, 0.6, 1.48, white, 0.076)
        led(x, 4.7, 0.754, 0.62)
        let h = 4.46 - (y + 1.99) - 1.65 * e(0.52, 0.68)
        for (let s of sides) b(x + s * 0.45, 4.49 - h / 2, 0, 0.09, h, 0.13, metal)
        b(x, 4.44 - h, 0, 1.33, 0.16, 0.85, dark, 0.036)
      })
      P(2, () => {
        b(x, y + 0.1, 0, 2.29, 0.2, 2.12, dark, 0.04)
        b(x, y + 1.79, 0, 2.29, 0.19, 2.12, gold, 0.05)
        b(x, y + 1.94, 0, 0.85, 0.12, 0.81, steel)
        b(x - 0.99, y + 0.94, 0, 0.14, 1.52, 2, amber)
        for (let i = 0; i < 7; i++) if (i !== 4) c(x, y + 0.37 + i * 0.18, 0, 0.91, 0.062, si, 0.83)
        for (let s of sides) b(x, y + 0.94, s * 1.015, 2.13, 1.5, 0.082, 0xff9627, 0.025, -2)
        b(
          x + 1.09 + 0.25 * e(0.519, 0.55),
          y + 0.95 - 1.68 * open,
          0,
          0.124,
          1.63,
          2.024,
          0xf58c16,
          0.032,
        )
      })
      P(3, () => {
        b(-2.56, 0.275, 0, 2.43, 0.82, 2.44, steel, 0.065)
        for (let s of sides) b(-1.14, 1.17, s * 1.17, 0.35, 2.53, 0.17, white, 0.02)
        panel(-2.4, 0.28, 1.24, 2.4, 0.69)
        led(-1.17, 2.23, 1.25, 0.18)
      })
      const reach = e(0.663, 0.754) - out,
        rx = 1.29 - 3.73 * reach
      P(4, () => {
        c(2.69, 0.69, -0.27, 0.65, 1.34, steel)
        c(2.69, 1.06, -0.27, 0.69, 0.23, metal)
        // Two equal rigid links fold about a vertical-axis elbow.
        const elbow = (rx + 3.89) * 0.5,
          az = Math.sqrt(2.04 ** 2 - (elbow - 2.69) ** 2)
        rod([2.69, 1.16, 0], [elbow, 1.16, az], 0.16, white)
        rod([elbow, 1.39, az], [rx + 1.2, 1.39, 0], 0.142, light)
        c(elbow, 1.28, az, 0.24, 0.48, dark)
        c(rx + 1.2, 1.51, 0, 0.23, 0.34, metal)
        b(rx + 0.47, 1.672 + 0.079 * lift, 0, 1.84, 0.062, 0.52, steel, 0.028)
      })
      // Receiving track module. The chuck rises to meet the wafer while the wafer reaches its destination.
      const seat = e(0.914, 0.985)
      P(6, () => {
        b(1.51, 0.182, -0.22, 4.03, 0.62, 2.87, white, 0.085)
        b(1.51, 0.584, -0.22, 4.04, 0.19, 2.89, dark, 0.045, 0.5)
        for (let i = 0; i < 3; i++) panel(0.23 + i * 1.29, 0.18, 1.221, 1.209, 0.52)
        led(0.43, 0.577, 1.24, 0.53)
        c(1.28, 0.86, 0, 1.12, 0.41, metal, 0.72)
        c(1.28, 1.112, 0, 1.08, 0.1, dark)
        c(1.28, 1.179, 0, 0.93, 0.063, steel)
        for (let s of sides)
          c(1.28, 1.29 + 0.176 * seat, s * 0.48, 0.053, 0.34 + 0.352 * seat, light)
        b(1.31, 1.75, -1.39, 3.74, 2.21, 0.19, light, 0.051)
        for (let i = 0; i < 7; i++) b(0.52 + i * 0.247, 2.553, -1.287, 0.14, 0.253, 0.024, metal)
        screen(2.37, 2.04, -1.236, 1.11, 0.625, 2)
        stack(2.87, 2.88, -1.41)
        pipe(
          [
            [0.09, 1.324, -1.07],
            [0.09, 2.64, -1.07],
            [0.49, 2.64, -0.41],
            [0.49, 2.36, -0.41],
          ],
          0.087,
          steel,
        )
        c(0.49, 2.264, -0.41, 0.067, 0.184, dark, 0.3, 0.143)
      })
      P(5, () => c(x + 3.73 * out, y + 1.09 + 0.079 * lift, 0, 0.91, 0.061, 0x4eb4e6, 0.75))
      break
    }
    case 'clean':
    case 'coat': {
      let coat = id === 'coat',
        x = coat ? -1.66 + 3.81 * e(0.668, 0.85) : 0,
        y = 1.03 + (coat ? 0.64 * (e(0.625, 0.698) - e(0.852, 0.92)) : 0)
      const cx = coat ? -1.66 : 0
      P(1, () => {
        stage(cx, 0, 1.72)
        c(cx, 0.887, 0, 1.45, 0.21, dark)
        local(cx, 0.79, 0, 0, t * 21, 0, () => b(0, 0, 1.59, 0.28, 0.066, 0.152, gold))
      })
      P(2, () => {
        c(x, y, 0, 1.55, 0.134, si, 0.82)
        if (!coat)
          for (let i = 0; i < 17 * (1 - B); i++)
            c(
              x + sin(i * 4 + t * 13) * i * 0.078,
              y + 0.086,
              cos(i * 4 + t * 13) * i * 0.078,
              0.044,
              0.059,
              amber,
            )
      })
      const nozzleX = cx - 1.78 * (1 - e(0, 0.1) + e(0.51, 0.63))
      P(3, () => {
        pipe(
          [
            [cx - 1.77, 0.36, -1.12],
            [cx - 1.77, 2.73, -1.12],
            [nozzleX, 2.73, 0],
            [nozzleX, 2.36, 0],
          ],
          0.115,
          steel,
        )
        c(nozzleX, 2.21, 0, 0.083, 0.34, dark, 0.43, 0.21)
        if (t > 0.1 && t < (coat ? 0.37 : 0.54))
          beam(nozzleX, 2.06, 0, cx, 1.12, 0, coat ? gold : cyan, 0.05)
      })
      if (coat) {
        P(4, () => {
          let r = 0.32 * e(0.11, 0.29) + 1.22 * B
          if (r > 0) c(x, y + 0.113, 0, r, 0.078 + 0.09 * (1 - B), resist, 0.37)
          if (B > 0.01 && t < 0.66)
            for (let i = 0; i < 18; i++)
              c(x + r * sin(i + t * 16), y + 0.176, r * cos(i + t * 16), 0.036, 0.024, gold)
        })
        P(5, () => {
          stage(2.15, 0, 1.63)
          c(2.15, 0.875, 0, 1.61, 0.161, blend(steel, amber, C))
          glow(2.15, 0.9, 1.48, 1.04, amber, C * 0.69)
        })
      } else
        P(4, () => {
          c(0, 0.51, 0, 2.05, 0.21, light)
          for (let i = 0; i < 32; i++)
            local(0, 0.7, 0, 0, (TAU * i) / 32, 0, () => b(0, 0, 2, 0.41, 0.47, 0.14, steel))
          if (t > 0.12 && t < 0.925)
            for (let i = 0; i < 32; i++) {
              let a = t * 27 + i,
                r = 1.84 * ((i * 0.619 + t * 8) % 1)
              c(r * sin(a), 1.121 - 0.24 * (r > 1.55), r * cos(a), 0.045, 0.04, cyan, -1, 0.045, 6)
            }
        })
      break
    }
    case 'isolate': {
      base()
      P(1, () => {
        b(0, 0.26, 0, 5.8, 0.52, 3.2, si)
        b(0, 0.86, 0, 3.78, 0.68, 3.2, si)
      })
      P(2, () => b(0, 1.2 + 0.11 * (1 - C), 0, 3.78, 0.22 * (1 - C), 3.2, gold, 0.015))
      P(3, () => {
        for (let s of sides) b(s * 2.395, 0.52 + 0.34 * (1 - B), 0, 1.01, 0.68 * (1 - B), 3.2, si)
        particles(0.325, 0.665, 1.2 - B * 0.68, 2.9, cyan, true)
      })
      P(4, () => {
        for (let s of sides) b(s * 2.395, 0.52 + 0.34 * C, 0, 1.01, 0.68 * C, 3.2, oxide)
        b(0, 1.46, 0, 5.82, 0.24 * (e(0.69, 0.81) - e(0.82, 0.96)), 3.24, oxide)
      })
      break
    }
    case 'films': {
      base()
      P(1, () => b(0, 0.44 - 0.044 * A, 0, 5.8, 0.88 - 0.088 * A, 3.2, si))
      P(2, () => {
        particles(0.02, 0.41, 0.86, 2.4, cyan)
        if (t < 0.45) glow(0, 1.16, 0, 2.15, amber, 0.31)
      })
      P(3, () => b(0, 0.88 - 0.03 * A, 0, 5.8, 0.122 * A, 3.2, oxide))
      P(4, () => {
        particles(0.61, 0.94, 0.92 + 0.49 * C, 2.74, purple)
        line(0.912, 0.49 * C, poly, 5.8)
      })
      break
    }
    case 'scan': {
      let { wafer: w, reticle: r, step, live, a, b: second } = exposure(t)
      const z = 0.53 - step * 1.06 + 0.14 * (1 - A),
        through = live && abs(r) > bar / 2,
        pulse = 0.65 + 0.21 * sin(t * 61)
      base(6.14, 4.9)
      P(1, () => {
        b(0, 6.07, 0, 3.81, 0.78, 1.88, white, 0.11, 0.21)
        b(0, 5.61, 0, 2.95, 0.23, 1.39, dark, 0.042)
        b(0, 5.45, 0, 0.31, 0.12, 1.17, purple, 0, -1)
        for (let i = 0; i < 9; i++) b(0.58 + i * 0.116, 6.14, 0.95, 0.05, 0.26, 0.034, metal)
        led(-1.29, 6.07, 0.96, 0.65, live ? purple : cyan)
        if (live) {
          b(0, 5.14, 0, 0.21, 0.54, 1.58, 0xc292ff, 0, -2)
          for (let i = -3; i <= 3; i++) beam(0, 5.4, i * 0.26, 0, 4.84, i * 0.26, 0xd5aaff, 0.021)
          glow(0, 5.27, 0.42, 1.25, purple, pulse)
        }
      })
      P(2, () => {
        b(r, 4.74, 0, 4.3, 0.141, 1.96, 0x5ecadd, 0.036, -2)
        b(r, 4.831, 0, bar, 0.053, 1.78, ink, 0.012)
        for (let s of sides) b(r + s * 1.91, 4.83, 0.73, 0.063, 0.044, 0.24, gold)
      })
      P(3, () => {
        for (let s of sides) {
          b(0, 4.51, s * 1.24, 8.72, 0.15, 0.17, steel, 0.036, 0.75)
          b(r, 4.69, s * 1.12, 4.67, 0.3, 0.29, metal, 0.04, 0.55)
          b(r + s * 2.23, 4.69, 0, 0.21, 0.26, 2.45, light, 0.04)
          led(r + s * 1.86, 4.71, 1.275, 0.42)
        }
      })
      P(4, () => {
        for (let j = 0; j < 5; j++) {
          let y = 4.06 - j * 0.48,
            rad = [1.09, 0.91, 0.79, 0.87, 0.65][j]
          c(0, y + 0.089, 0, rad, 0.19, steel, 0.83)
          c(0, y - 0.047, 0, rad * 0.97, 0.092, dark, 0.57)
          c(0, y - 0.172, 0, rad * 0.84, 0.181, through ? 0x8965f5 : glass, 0.79, rad * 0.76)
        }
        for (let s of sides) b(s * 1.019, 3.04, -0.44, 0.153, 2.45, 0.21, metal, 0.026)
        if (through) {
          for (let s of sides) {
            beam(0, 4.61, s * 0.54, 0, 4.17, s * 0.75, purple, 0.044)
            beam(0, 1.89, s * 0.41, 0, 0.86, s * 0.19, 0xb692ff, 0.036)
          }
          c(0, 1.31, 0, 0.143, 0.99, purple, -2, 0.431)
          glow(0, 1.18, 0.27, 1.09, purple, pulse)
          glow(0, 4.4, 0.42, 0.88, purple, 0.47)
        }
      })
      P(5, () => {
        for (let s of sides) b(0, 0.11, s * 1.51, 5.96, 0.17, 0.26, steel, 0.041, 0.7)
        b(w, 0.32, z, 4.16, 0.28, 3.98, metal, 0.064, 0.47)
        c(w, 0.53, z, 1.92, 0.2, dark)
        c(w, 0.682, z, 1.84, 0.13, si)
        led(w, 0.32, z + 2, 0.82)
      })
      P(6, () => {
        c(w, 0.789, z, 1.83, 0.074, resist, 0.54)
        for (let j = 0; j < 2; j++) {
          let f = j ? second : a
          let from = j ? 0.5 - f : -0.5,
            to = j ? 0.5 : f - 0.5
          for (let [l, h] of [
            [from, min(to, -bar / 8)],
            [max(from, bar / 8), to],
          ])
            if (h > l)
              b(w + (l + h) / 2, 0.84, z + (j ? 0.53 : -0.53), h - l, 0.019, 0.39, 0xaf6ad3)
          for (let s of sides)
            b(w + s * 0.51, 0.847, z + (j ? 0.53 : -0.53), 0.019, 0.024, 0.4, white)
        }
        if (through) {
          b(0, 0.87, 0, 0.045, 0.029, 0.395, 0xffdaff, 0, -1)
          glow(0, 0.89, 0, 0.73, purple, 0.83)
        }
      })
      break
    }
    case 'develop': {
      base()
      P(1, () => {
        sub()
        ox()
        line(0.912, 0.49, poly, 5.8)
      })
      P(2, () => field(1.402, 0.39 * (1 - B), blend(0xb979ee, 0xd3bcff, A)))
      P(3, () => line(1.402, 0.39, resist))
      P(4, () => {
        let h = e(0.31, 0.4) - e(0.71, 0.81)
        b(0, 1.402 + h * 0.327, 0, 5.91, 0.655 * h, 3.29, 0x65dcff, 0, -2)
        particles(0.307, 0.45, 1.86, 2.73, cyan)
      })
      break
    }
    case 'etch': {
      base()
      P(1, () => {
        sub()
        ox()
      })
      P(2, () => line(0.912, 0.49, poly))
      P(3, () => field(0.912, 0.49 * (1 - B), poly))
      P(4, () => line(1.402, (0.39 - 0.082 * B) * (1 - C), resist))
      P(5, () => {
        particles(0.04, 0.669, 1.413 - 0.49 * B, 2.97, 0xc09bff, true)
        if (t < 0.67)
          for (let s of sides) {
            glow(1.58 * s, 2.41, 0, 1.18, purple, 0.43)
            b(s * 1.62, 2.99, 0, 2.42, 0.06, 3, purple, 0, -2)
          }
      })
      break
    }
    case 'implant': {
      base()
      P(1, sub)
      P(2, () => {
        ox()
        line(0.912, 0.49, poly)
      })
      P(3, () => {
        particles(0.02, 0.6, 0.64, 2.66, gold, true)
        if (t < 0.59) particles(0.02, 0.59, 1.406, 2.66, gold)
      })
      P(4, () => junctions(e(0.17, 0.61), blend(0x2877b1, cyan, C)))
      P(5, () => {
        if (t > 0.62)
          for (let x of [-2, -1, 0, 1, 2]) {
            rod([x, 2.76, -1.64], [x, 2.76, 1.64], 0.109, blend(steel, amber, C), -0.1)
            glow(x, 2.19, 0, 1.38, amber, 0.41 * C)
          }
      })
      break
    }
    case 'contact': {
      base()
      P(1, () => {
        sub()
        ox()
        junctions()
        line(0.912, 0.49, poly)
      })
      P(2, () => {
        b(0, 0.912 + 0.468 * A, -0.76, 5.81, 0.936 * A, 1.68, 0x72bccb, 0.012, -2)
        b(0, 1.848 + 0.18 * C, -0.76, 5.8, 0.36 * C, 1.68, oxide, 0.01, -2)
      })
      P(3, () => {
        for (let x of [-1.88, 0, 1.88]) {
          let h = x ? 1.05 : 0.446
          b(x, 1.848 - h + (h * B) / 2, 0, 0.45, h * B, 0.46, steel, 0.029, 0.75)
        }
      })
      P(4, () => {
        for (let x of [-1.88, 0, 1.88])
          b(x, 1.848 + 0.18 * C, 0, 0.73, 0.36 * C, 3.22, 0xee8844, 0.012, 0.75)
        b(
          0,
          2.21 + 0.113 * e(0.82, 0.947),
          0,
          5.8,
          0.226 * e(0.82, 0.947),
          3.22,
          0xe4773a,
          0.019,
          0.61,
        )
      })
      break
    }
    case 'cmp': {
      base()
      let y = 1.43 - 0.328 * B + 0.91 * (1 - A + C)
      P(1, () => b(0, 0.507, 0, 5.8, 1.014, 3.2, oxide, 0.025))
      P(2, () => {
        for (let x of [-1.88, 0, 1.88]) b(x, 0.823, 0, 0.73, 0.419, 3.23, 0xec8947, 0.018, 0.67)
      })
      P(3, () => b(0, 1.031 + 0.164 * (1 - B), 0, 5.8, 0.328 * (1 - B), 3.2, 0xee8844, 0.011, 0.64))
      P(4, () =>
        local(0.34 * sin(t * 14), y, 0, 0, t * 15, 0, () => {
          c(0, 0.089, 0, 2.8, 0.32, dark)
          c(0, 0.334, 0, 2.64, 0.21, metal)
          c(0, 0.68, 0, 0.59, 0.61, steel)
          c(0, 0.45, 2.24, 0.123, 0.04, gold)
        }),
      )
      break
    }
    case 'protect': {
      base()
      sub()
      P(1, () => {
        for (let x of [-1.81, 0, 1.81]) b(x, 0.863, 0, 0.46, 0.14, 2.93, 0xe6894a)
      })
      P(2, () => {
        for (let x of [-1.81, 0, 1.81]) b(x, 0.951, 0.68, 1.24, 0.18, 1.22, steel, 0.013, 0.77)
      })
      P(3, () => {
        b(0, 0.788 + 0.226 * B, -0.86, 5.82, 0.452 * B, 1.48, glass)
        b(0, 0.788 + 0.226 * B, 1.53, 5.82, 0.452 * B, 0.149, glass)
        for (let x of [-2.72, -0.905, 0.905, 2.72])
          b(x, 0.788 + 0.226 * B, 0.665, abs(x) > 1 ? 0.38 : 0.422, 0.452 * B, 1.58, glass)
      })
      P(4, () => {
        for (let x of [-1.81, 0, 1.81]) {
          b(x, 1.046 + 0.098 * B * (1 - C), 0.665, 1.397, 0.196 * B * (1 - C), 1.58, glass)
          if (t > 0.66)
            for (let s of sides) b(x + 0.68 * s, 1.24, 0.665, 0.026, 0.021, 1.48, cyan, 0, -1)
        }
      })
      break
    }
    case 'inspect': {
      let x = 1.35 * (1 - A)
      stage(x, 0, 2.13)
      P(1, () => {
        c(x, 0.84, 0, 2.01, 0.11, si)
        for (let i = -5; i <= 5; i++) {
          b(x + i * 0.252, 0.946, 0, 0.127, 0.088, 1.84, steel)
          b(x + i * 0.252 + 0.082, 1.074, 0, 0.127, 0.092, 1.84, gold)
        }
      })
      P(2, () => {
        c(0, 3.51, 0, 0.61, 0.91, white)
        c(0, 2.91, 0, 0.31, 0.29, metal, 0.47, 0.54)
        if (t > 0.3) beam(0, 2.78, 0, 0, 1.119, 0, cyan, 0.062)
      })
      P(3, () => {
        for (let s of sides) {
          beam(0, 1.12, 0, s * 2.27, 2.88, 0, t < 0.36 ? metal : blue, 0.039)
          if (t > 0.36) {
            let u = (t * 8) % 1
            c(s * 2.27 * u, 1.12 + 1.76 * u, 0, 0.094, 0.115, cyan, -1)
          }
        }
      })
      P(4, () => {
        for (let s of sides) {
          rod([s * 2.22, 2.84, 0], [s * 2.79, 3.28, 0], 0.48, steel)
          rod([s * 2.21, 2.83, 0], [s * 2.12, 2.76, 0], 0.35, dark)
          glow(s * 2.21, 2.83, 0.25, 1.08, blue, C * (s === 1 ? 0.8 : 0.32))
        }
      })
      break
    }
    case 'probe': {
      const x = (1 - A) * 1.29,
        y = 0.72 + 0.49 * (e(0.34, 0.426) - e(0.853, 0.98))
      P(1, () => {
        c(x, y - 0.375, 0, 2.54, 0.65, metal, 0.78)
        c(x, y - 0.16, 0, 2.58, 0.091, cyan, -1)
        c(x, y - 0.05, 0, 2.49, 0.13, steel, 0.78)
      })
      P(2, () => {
        c(x, y + 0.054, 0, 2.4, 0.12, si)
        for (let i = -2; i <= 2; i++)
          for (let j = -2; j <= 2; j++)
            if (i * i + j * j <= 6)
              b(x + i * 0.81, y + 0.144, j * 0.79, 0.77, 0.06, 0.75, glass, 0.008)
        for (let i = -1; i <= 1; i++)
          b(x + i * 0.81, y + 0.21, 0.42, 0.39, 0.085, 0.39, gold, 0.018)
      })
      P(3, () => {
        c(0, 2.8, 0, 2.19, 0.17, pcb)
        c(0, 2.62, 0, 1.68, 0.2, dark)
        for (let i = 0; i < 24; i++)
          local(0, 2.914, 0, 0, (TAU * i) / 24, 0, () => b(0, 0, 1.61, 0.063, 0.034, 0.86, gold))
      })
      P(4, () => {
        for (let i = -1; i <= 1; i++) {
          let x = i * 0.81
          pipe(
            [
              [x * 1.69, 2.56, 0.81],
              [x, 1.74, 0.43],
              [x, 1.46, 0.42],
            ],
            0.048,
            steel,
            0.82,
          )
          if (t > 0.426 && t < 0.853) glow(x, 1.47, 0.42, 0.49, cyan, 0.74)
        }
      })
      P(5, () => {
        c(0, 3.13, 0, 1.083, 0.49, metal)
        b(0, 3.78, 0, 2.81, 0.88, 1.75, white, 0.11)
        screen(0, 3.81, 0.937, 2.12, 0.56, 2)
        led(1.26, 3.8, 0.891, 0.116, t > 0.68 ? cyan : gold)
      })
      break
    }
    case 'sort': {
      const { total, fail } = bins(t),
        d = 0.74
      P(1, () => {
        stage(-0.76, 0, 2.88)
        c(-0.76, 0.854, 0, 2.8, 0.118, si)
      })
      dies.forEach(([x, z], i) => {
        let done = i < total,
          current = i === total
        P(current || (total === 37 && i === 36) ? 3 : 2, () => {
          b(
            x * d - 0.76,
            0.974,
            z * d,
            d - 0.038,
            0.114,
            d - 0.038,
            done ? (fail.includes(i) ? 0xff693c : 0x19cfaa) : current ? gold : metal,
            0.024,
            0.32,
          )
          if (current) {
            b(x * d - 0.76, 1.048, z * d, d * 0.82, 0.05, d * 0.82, white)
            glow(x * d - 0.76, 1.09, z * d, 0.82, cyan, 0.53)
          }
        })
      })
      P(4, () => {
        cabinet(3.06, 0, 1.48, 1.06, 2.75, steel, 1)
        for (let j = 0; j < 2; j++) {
          let l = (2.33 * (j ? fail.length : total - fail.length)) / 37
          b(2.78 + j * 0.56, 1.34, 0, 0.4, 0.15, 2.4, dark)
          b(2.78 + j * 0.56, 1.44, 1.165 - l * 0.5, 0.35, 0.072, l, j ? amber : cyan)
        }
      })
      break
    }
    case 'dice': {
      const dx = -1.41 + 3.94 * e(0.647, 0.834),
        y = 0.711 + 1.26 * (e(0.493, 0.637) - e(0.834, 0.923)) - 0.151 * e(0.834, 0.923)
      P(1, () => {
        c(-1.41, 0.395, 0, 2.46, 0.34, metal)
        c(-1.41, 0.58, 0, 2.22, 0.037, glass)
        for (const [i, j] of dies)
          if (i || j) b(-1.41 + i * 0.596, 0.69, j * 0.596, 0.534, 0.168, 0.534, si, 0.014, 0.44)
      })
      P(2, () => {
        let z = 2.73 - 5.66 * A
        rod([-1.728, 1.412, z], [-1.696, 1.412, z], 0.819, steel, 0.88, 0.819, 40)
        rod([-2.81, 1.55, z], [-1.675, 1.55, z], 0.22, metal)
        let a = t * 54
        rod(
          [-1.711, 1.412 + 0.56 * cos(a), z + 0.56 * sin(a)],
          [-1.68, 1.412 + 0.56 * cos(a), z + 0.56 * sin(a)],
          0.059,
          dark,
        )
      })
      P(3, () => {
        let h = y + 0.48 + 1.01 * (1 - e(0.303, 0.49) + e(0.929, 0.994))
        c(dx, h + 0.42, 0, 0.32, 0.927, metal)
        c(dx, h - 0.19, 0, 0.206, 0.32, steel, 0.44, 0.127)
        b(dx, y, 0, 0.534, 0.17, 0.534, pcb, 0.017)
        b(dx, y + 0.091, 0, 0.43, 0.02, 0.43, blue)
      })
      P(4, () => {
        b(2.53, 0.34, 0, 1.96, 0.23, 1.96, 0xcb7836, 0.051, 0.74)
        b(2.53, 0.47, 0, 0.89, 0.044, 0.89, steel)
        for (let s of sides)
          for (let i = -1; i <= 1; i++) b(2.53 + i * 0.58, 0.38, 1.34 * s, 0.273, 0.11, 0.62, gold)
      })
      break
    }
    case 'bond': {
      base(6, 3.8)
      let x = -0.58 + 2.63 * e(0.39, 0.764),
        y =
          1.02 +
          0.92 * (1 - A) +
          1.08 * e(0.33, 0.457) -
          1.68 * e(0.534, 0.802) +
          0.72 * e(0.9, 0.994)
      P(1, () => {
        b(-1.22, 0.23, 0, 3.04, 0.42, 2.8, 0xbe6731, 0.045, 0.61)
        b(-1.22, 0.68, 0, 2.47, 0.49, 2.24, si, 0.028)
        for (let j = -1; j <= 1; j++) b(-0.58, 0.956, j * 0.72, 0.44, 0.062, 0.46, gold, 0.019)
      })
      P(2, () => {
        c(x, y + 0.41, 0, 0.105, 0.77, white, 0.59, 0.32)
        c(x, y + 1.04, 0, 0.32, 0.54, steel, 0.8)
        c(x, y + 1.71, 0, 0.034, 0.82, gold)
      })
      P(3, () => {
        let g = e(0.336, 0.461),
          u = e(0.39, 0.764)
        c(-0.58, 1.02 + 0.92 * (1 - A), 0, 0.116, 0.099, gold)
        let p = []
        for (let j = 0; j <= 18; j++) {
          let a = j / 18
          p.push([
            -0.58 + 2.63 * u * a,
            1.027 + (y - 1.02 - 0.72 * e(0.9, 0.994)) * a + g * 3.65 * u * a * (1 - a),
            0,
          ])
        }
        if (t > 0.328) pipe(p, 0.037, gold, 0.86, 8)
      })
      P(4, () => {
        for (let j = -1; j <= 1; j++) b(2.27, 0.284, j * 0.72, 1.42, 0.215, 0.48, gold, 0.027, 0.81)
      })
      break
    }
    case 'mold': {
      P(1, () => {
        b(0, 0.45, 0, 3.03, 0.23, 2.66, 0xbd6b31, 0.043)
        b(0, 0.787, 0, 2.27, 0.45, 1.96, si, 0.035)
      })
      for (let s of sides)
        for (let i = -1; i <= 1; i++) {
          P(2, () => {
            b(s * 0.76, 1.035, i * 0.66, 0.27, 0.053, 0.29, gold)
            pipe(
              [
                [s * 0.76, 1.055, i * 0.66],
                [s * 1.02, 1.51, i * 0.66],
                [s * 1.54, 1.399, i * 0.66],
                [s * 1.96, 0.599, i * 0.66],
              ],
              0.032,
              gold,
            )
          })
          P(3, () => {
            b(s * 2.37, 0.51, i * 0.66, 1.24, 0.16, 0.39, steel, 0.012, 0.77)
            b(s * 2.99, 0.29, i * 0.66, 0.15, 0.56, 0.39, steel)
            b(s * 3.17, 0.056, i * 0.66, 0.47, 0.115, 0.39, steel)
          })
        }
      P(4, () => {
        b(-2.42 * (1 - B), 0.939, 0, 4.84 * B, 1.792, 3.26, dark, 0.118, t < 0.702 ? -2 : 0.34)
        if (C > 0.4) c(-1.84, 1.85, -1.04, 0.126, 0.02, white)
      })
      break
    }
    case 'final': {
      const y = 2.4 - 1.39 * (A - C),
        x = 1.97 * e(0.796, 0.981)
      P(1, () => {
        c(x, y + 0.51, 0, 0.56, 0.41, metal)
        c(x, y + 1.18, 0, 0.29, 1.01, steel)
        b(x, y + 1.77, 0, 1.52, 0.36, 1.36, light, 0.04)
      })
      P(2, () => lessonPackage(x, y, 0, 2.45))
      P(3, () => {
        b(0, 0.689, 0, 3.57, 0.46, 3.53, ink, 0.075)
        for (let j = 0; j < 4; j++)
          local(0, 0.94, 0, 0, j * PI * 0.5, 0, () => {
            b(0, 0, 1.58, 3.19, 0.38, 0.26, metal, 0.036)
            if (j % 2)
              for (let i = -1; i <= 1; i++) b(i * 0.45, 0.029, 1.323, 0.17, 0.155, 0.26, gold)
          })
      })
      P(4, () => {
        b(0, 0.22, 0, 6.28, 0.42, 4.81, dark, 0.068)
        b(0, 0.47, 0, 6.02, 0.13, 4.63, pcb, 0.023)
        for (let i = 0; i < 12; i++)
          for (let s of sides) b(s * 2.23, 0.55, (i - 5.5) * 0.311, 0.89, 0.032, 0.071, gold)
        led(0, 0.26, 2.419, 1.24, t > 0.61 ? cyan : gold)
        if (t > 0.61) glow(0, 0.28, 2.4, 1.44, cyan, 0.58)
      })
      break
    }
    case 'stress': {
      let heat = e(0.33, 0.49) - e(0.689, 0.841)
      P(1, () => {
        b(0, 0.25, 0, 6.19, 0.46, 3.94, light, 0.082)
        b(0, 2.04, -1.78, 6.14, 3.61, 0.47, white, 0.066)
        for (let s of sides) {
          b(s * 2.94, 2.04, 0, 0.35, 3.59, 3.83, steel, 0.047)
          for (let i = 0; i < 6; i++)
            b(s * 2.72, 1.12 + i * 0.398, 0, 0.09, 0.103, 3.41, blend(metal, amber, heat))
        }
        b(0, 3.69, 0, 6.16, 0.32, 3.9, light, 0.057)
        glow(0, 1.64, 0.85, 3.05, amber, 0.53 * heat)
      })
      P(2, () => b(0, 0.868, 0.12, 5.51, 0.22, 2.92, pcb, 0.035))
      P(3, () => {
        for (let x of [-1.8, 0, 1.8]) for (let z of [-0.57, 0.79]) lessonPackage(x, 1, z, 1.04)
      })
      P(4, () => {
        screen(0, 2.548, -1.46, 3.9, 1.31, 2)
        led(0, 3.72, 1.968, 0.87, heat > 0.4 ? gold : cyan)
      })
      break
    }
    case 'system': {
      let on = e(0.313, 0.395) - e(0.703, 0.766)
      P(5, () => {
        b(0, 0.18, 0, 7.53, 0.35, 4.5, pcb, 0.09, 0.27)
        for (let path of [
          [
            [-3.44, 0.38, 1.37],
            [0, 0.38, 1.37],
            [0, 0.38, 0.75],
          ],
          [
            [-3.42, 0.38, -1.34],
            [-0.95, 0.38, -1.34],
            [2.41, 0.38, -1.34],
            [2.41, 0.38, 0.14],
            [0.86, 0.38, 0.14],
          ],
          [
            [0, 0.38, -0.75],
            [0, 0.38, -0.996],
            [-3.32, 0.38, -0.996],
          ],
        ])
          pipe(path, 0.059, gold)
        for (let s of sides) for (let a of [-3.41, 3.41]) c(a, 0.382, s * 1.91, 0.119, 0.04, steel)
      })
      P(1, () => {
        b(-2.65, 0.669, 1.32, 1.29, 0.53, 0.83, dark, 0.06)
        b(-2.97 + 0.64 * on, 1.01, 1.32, 0.46, 0.28, 0.63, blend(metal, cyan, on), 0.023)
      })
      P(2, () => chip(0, 0.401, 0, 1.65))
      P(3, () => {
        rod([-1.99, 0.63, -1.32], [-0.36, 0.63, -1.32], 0.284, 0xf6d698)
        for (let i = 0; i < 4; i++)
          rod(
            [-1.79 + i * 0.36, 0.63, -1.32],
            [-1.69 + i * 0.36, 0.63, -1.32],
            0.289,
            [amber, ink, amber, gold][i],
          )
      })
      P(4, () => {
        c(2.41, 0.67, 0.14, 0.69, 0.58, dark)
        c(2.41, 1.164, 0.14, 0.561, 0.48, blend(0x2b6471, cyan, on), 0.3, 0.519)
        c(2.41, 1.54, 0.14, 0.52, 0.28, blend(0x356677, cyan, on), 0.4, 0.23)
        glow(2.41, 1.66, 0.18, 2.07, cyan, 0.92 * on)
      })
      break
    }
    default:
      throw new Error('Unknown process ' + id)
  }
  return m
}
