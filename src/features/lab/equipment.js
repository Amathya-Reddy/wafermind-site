import { PI, TAU, cos, sin, min, max, rgb, blend } from './render.js'
export const steel = 0x9bb1c6,
  white = 0xe6f1f6,
  light = 0xc1d2df,
  dark = 0x25364b,
  ink = 0x101d2d,
  metal = 0x52667e,
  gold = 0xffac39,
  amber = 0xff6818,
  cyan = 0x32ffe1,
  blue = 0x39acff,
  purple = 0x9460ff,
  glass = 0x3485ab,
  pcb = 0x116e65,
  si = 0x47618a,
  oxide = 0x64c8eb,
  poly = 0x9695ce,
  resist = 0xffae39
export const sides = [-1, 1]
export function rig(m) {
  const [b, c, rod, local, glow, part, pipe] = [
    'box',
    'cylinder',
    'rod',
    'local',
    'glow',
    'part',
    'pipe',
  ].map((f) => m[f].bind(m))
  function panel(x, y, z, w, h, col = white) {
    b(x, y, z, w, h, 0.12, col, 0.035, 0.12)
    b(x + w * 0.36, y + 0.06, z + 0.072, 0.048, min(0.36, h * 0.55), 0.044, metal, 0.012)
    for (let i = 0; i < 4; i++)
      b(x - w * 0.2, y - h * 0.27 + i * 0.062, z + 0.065, w * 0.38, 0.023, 0.01, metal)
  }
  function led(x, y, z, w = 0.25, col = cyan) {
    b(x, y, z, w, 0.04, 0.03, col, 0, -1)
    glow(x, y, z + 0.023, w * 0.8, col, 0.32)
  }
  function stack(x, y, z) {
    c(x, y + 0.21, z, 0.038, 0.42, metal)
    ;[dark, 0xff3942, gold, cyan, dark].forEach((col, i) =>
      c(x, y + 0.4 + i * 0.098, z, 0.076, 0.097, col, i === 3 ? -1 : 0.16),
    )
    glow(x, y + 0.72, z, 0.24, cyan, 0.5)
  }
  function cabinet(x, z, w, h, d, col = light, panels = 2) {
    b(x, 0.18, z, w - 0.16, 0.34, d - 0.16, dark, 0.06, 0.4)
    b(x, h / 2 + 0.18, z, w, h, d, col, 0.075, 0.22)
    b(x, h + 0.19, z, w - 0.16, 0.075, d - 0.15, steel, 0.026)
    for (let i = 0; i < panels; i++)
      panel(x + w * ((i + 0.5) / panels - 0.5), 0.2 + h * 0.45, z + d / 2, w / panels - 0.04, h * 0.84)
    for (let i = 0; i < 7; i++) b(x + w / 2, 0.35 + i * 0.072, z, d * 0.025, 0.026, d * 0.65, metal)
    led(x + w * 0.3, h + 0.035, z + d / 2 + 0.02, w * 0.19)
  }
  function screen(x, y, z, w, h, type = 0) {
    local(x, y, z, -0.08, 0, 0, () => {
      b(0, 0, 0, w + 0.14, h + 0.14, 0.15, dark, 0.04, 0.5)
      b(0, 0, 0.08, w, h, 0.025, 0x05192d)
      b(0, h * 0.46, 0.103, w * 0.97, h * 0.04, 0.012, glass)
      if (type === 0) {
        for (let i = 0; i < 12; i++) {
          b(
            -w * 0.38,
            h * (0.36 - i * 0.063),
            0.11,
            w * (i % 3 ? 0.17 : 0.1),
            h * 0.018,
            0.01,
            i % 3 ? blue : cyan,
            0,
            -1,
          )
        }
        for (let i = 0; i < 6; i++)
          for (let j = 0; j < 6; j++) {
            const color = [0x1855af, 0x106f9c, 0x1ec8c8, 0x228dbd, 0xf7b554, 0x15458f][
              (i * 4 + j * 7 + i * j) % 6
            ]
            b(
              w * (-0.2 + i * 0.115),
              h * (-0.34 + j * 0.13),
              0.112,
              w * 0.102,
              h * 0.117,
              0.015,
              color,
              0,
              -1,
            )
          }
        for (let i = 0; i < 5; i++)
          b(w * (i * 0.12 - 0.14), -0.05, 0.126, 0.018, h * 0.69, 0.01, cyan, 0, -1)
      } else if (type === 1) {
        for (let i = -5; i <= 5; i++)
          for (let j = -5; j <= 5; j++)
            if (i * i + j * j < 30)
              b(
                i * h * 0.077,
                j * h * 0.077,
                0.11,
                h * 0.066,
                h * 0.066,
                0.012,
                (i * j + 3) % 7 ? cyan : 0xff6339,
                0,
                -1,
              )
      } else {
        for (let i = -1; i < 2; i++) {
          let y = i * h * 0.24
          b(-w * 0.29, y, 0.102, w * 0.19, h * 0.035, 0.01, blue, 0, -1)
          for (let j = 0; j < 7; j++) {
            let x = (j - 1.7) * w * 0.09
            b(x, y + ((i + j) % 2 ? 0.06 : -0.06), 0.105, w * 0.09, 0.025, 0.01, cyan, 0, -1)
            if (j < 6) b(x + w * 0.045, y, 0.105, 0.022, 0.14, 0.01, cyan, 0, -1)
          }
        }
      }
      led(w * 0.41, -h * 0.5 - 0.034, 0.09, 0.08)
      glow(0, 0, 0.12, h * 0.88, blue, 0.15)
    })
  }
  function chip(x, y, z, w, pins = true) {
    local(x, y, z, 0, 0, 0, () => {
      b(0, 0.12, 0, w, 0.24, w, ink, 0.06, 0.4)
      b(0, 0.25, 0, w * 0.8, 0.05, w * 0.8, dark, 0.02, 0.35)
      if (pins)
        for (let j = 0; j < 4; j++)
          local(0, 0, 0, 0, (j * PI) / 2, 0, () => {
            for (let i = 0; i < 12; i++)
              b((i - 5.5) * w * 0.073, 0.05, w * 0.54, w * 0.041, 0.075, w * 0.14, gold, 0.01, 0.7)
          })
      c(-w * 0.34, 0.28, w * 0.34, w * 0.025, 0.015, gold)
    })
  }
  function wafer(x, y, z, r, pattern = false) {
    c(x, y - 0.055, z, r, 0.11, steel, 0.75)
    c(x, y, z, r * 0.99, 0.016, 0x405482, 0.5)
    // A false-colour thin-film reflection across the die grid.
    const n = m.detail ? 36 : 15,
      d = (2 * r) / n
    const colors = [
      0x273d79, 0x5676c6, 0x32c7e6, 0x72f2d6, 0x8683ec, 0xbb71d8, 0xfcab7c, 0xf8df77, 0x62e5c5, 0x3879ce,
      0x324994,
    ]
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        let X = (i + 0.5 - n / 2) * d,
          Z = (j + 0.5 - n / 2) * d
        if (Math.hypot(X, Z) > r * 0.97) continue
        let t = 0.5 + ((i * 0.68 + j * 0.32) / n) * 9.5,
          ix = Math.floor(t)
        const col = pattern
          ? (i * j + 1) % 9
            ? 0x20c9bd
            : 0xff6447
          : blend(colors[ix], colors[ix + 1], t - ix)
        b(x + X, y + 0.014, z + Z, d * 0.93, 0.015, d * 0.93, col, 0, -1)
      }
  }
  function carrier(x, y, z, slots = 7) {
    local(x, y, z, 0, 0, 0, () => {
      b(0, 0.08, 0, 1.45, 0.16, 1.32, dark, 0.04)
      b(0, 1.14, 0, 1.45, 0.12, 1.32, gold, 0.04)
      b(0, 1.26, 0, 0.48, 0.18, 0.45, metal, 0.03)
      b(0, 1.36, 0, 0.65, 0.08, 0.52, white, 0.02)
      b(0, 0.65, -0.58, 1.3, 1, 0.12, amber)
      for (let s of sides) b(s * 0.65, 0.62, 0, 0.11, 1, 1.23, 0xff9016, 0.02)
      for (let i = 0; i < slots; i++) c(0, 0.26 + i * 0.11, 0, 0.57, 0.05, 0xc77024)
      b(0, 0.62, 0.62, 1.32, 0.97, 0.08, 0xff981f, 0.02, -2)
      for (let s of sides) b(s * 0.56, 0.65, 0.675, 0.057, 0.94, 0.04, gold)
    })
  }
  function stage(x, z, r) {
    c(x, 0.18, z, r * 1.07, 0.32, metal, 0.7)
    c(x, 0.37, z, r * 1.04, 0.11, steel, 0.8)
    c(x, 0.53, z, r, 0.21, ink, 0.52)
    c(x, 0.65, z, r, 0.04, cyan, -1)
    c(x, 0.72, z, r, 0.12, metal, 0.5)
  }
  return {
    b,
    c,
    rod,
    local,
    part,
    glow,
    pipe,
    panel,
    stack,
    screen,
    led,
    cabinet,
    chip,
    wafer,
    carrier,
    stage,
  }
}
