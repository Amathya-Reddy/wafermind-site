// Point vertices use world position, surface normal, sRGB colour and layer.
// A regular die grid stays crisp even when the hub is only 100px wide.
export function processor() {
  const points = []
  const trace = [0.34, 0.98, 0.87],
    edge = [0.25, 0.76, 0.84],
    gold = [1, 0.75, 0.42]
  function plate(x, y, z, w, h, d, color, layer, step = 0.034) {
    const nx = Math.ceil(w / step),
      nz = Math.ceil(d / step),
      ny = Math.ceil(h / step)
    for (let i = 0; i <= nx; i++)
      for (let j = 0; j <= nz; j++) {
        const border = !i || !j || i === nx || j === nz
        const xx = x + w * (i / nx - 0.5),
          zz = z + d * (j / nz - 0.5)
        points.push(xx, y + h, zz, 0, 1, 0, ...(border ? (layer === 3 ? gold : trace) : color), layer)
        if (border)
          for (let k = 0; k < ny; k++) {
            points.push(
              xx,
              y + (h * k) / ny,
              zz,
              i === 0 ? -1 : i === nx ? 1 : 0,
              0,
              j === 0 ? -1 : j === nz ? 1 : 0,
              ...(k ? color : edge),
              layer,
            )
          }
      }
  }
  plate(0, -0.2, 0, 1.68, 0.16, 1.68, [0.11, 0.38, 0.5], 0)
  plate(0, -0.005, 0, 1.46, 0.08, 1.46, [0.12, 0.32, 0.4], 1)
  // A large logic die, two memory tiles and a narrow controller.
  plate(-0.24, 0.12, -0.2, 0.76, 0.105, 0.84, [0.2, 0.7, 0.64], 2)
  plate(0.415, 0.12, -0.2, 0.4, 0.105, 0.84, [0.22, 0.55, 0.72], 2)
  for (const sign of [-1, 1]) plate(0.325 * sign, 0.12, 0.45, 0.56, 0.105, 0.32, [0.24, 0.6, 0.7], 2)
  for (let i = -6; i <= 6; i++) {
    for (const sign of [-1, 1]) {
      plate(i * 0.118, -0.158, sign * 0.946, 0.04, 0.035, 0.198, gold, 3, 0.022)
      plate(sign * 0.946, -0.158, i * 0.118, 0.198, 0.035, 0.04, gold, 3, 0.022)
    }
  }
  return new Float32Array(points)
}

// Parametric teaching illustrations for the eight current domains. Map a
// seeded, area-weighted distribution onto the surfaces in the model worker.
export function sampleModel(domain) {
  const blue = [0.22, 0.58, 0.89],
    mint = [0.26, 0.86, 0.78],
    steel = [0.35, 0.64, 0.79]
  const gold = [1, 0.7, 0.31],
    dark = [0.105, 0.34, 0.46],
    cyan = [0.36, 0.86, 1]
  const surfaces = []
  let area = 0
  function face(size, point) {
    area += size
    surfaces.push({ end: area, point })
  }
  function block(x, y, z, w, h, d, color) {
    for (const sign of [-1, 1]) {
      face(w * d, (a, b) => [x + w * (a - 0.5), y + (sign * h) / 2, z + d * (b - 0.5), 0, sign, 0, ...color])
      face(w * h, (a, b) => [x + w * (a - 0.5), y + h * (b - 0.5), z + (sign * d) / 2, 0, 0, sign, ...color])
      face(d * h, (a, b) => [x + (sign * w) / 2, y + h * (a - 0.5), z + d * (b - 0.5), sign, 0, 0, ...color])
    }
  }
  function disk(y, r, h, color, grid = false) {
    const tau = Math.PI * 2
    face(tau * r * h, (a, b) => {
      const x = Math.cos(a * tau),
        z = Math.sin(a * tau)
      return [r * x, y + (b - 0.5) * h, r * z, x, 0, z, ...color]
    })
    face(Math.PI * r * r, (a, b) => {
      const radius = r * Math.sqrt(a)
      const x = radius * Math.cos(b * tau),
        z = radius * Math.sin(b * tau)
      const i = Math.floor(x * 3.5),
        j = Math.floor(z * 3.5)
      let shade = color
      if (grid) {
        shade =
          x * 3.5 - i < 0.075 || z * 3.5 - j < 0.075
            ? dark
            : [mint, steel, cyan, blue, blue][Math.abs(i + j * 2) % 5]
      }
      return [x, y + h / 2, z, 0, 1, 0, ...(radius > r - 0.032 ? cyan : shade)]
    })
  }
  const signs = [-1, 1]
  switch (domain) {
    case 'materials-physics':
      // A diced wafer with two individual dies raised from its grid.
      disk(-0.18, 1.83, 0.17, blue, true)
      for (const i of [-1, 1]) {
        block(i * 0.42, 0.26 + i * 0.13, -0.24, 0.54, 0.13, 0.55, mint)
        block(i * 0.42, 0.34 + i * 0.13, -0.24, 0.42, 0.035, 0.39, gold)
      }
      break
    case 'devices-memory':
      // Raised fins between the two contacts and a transverse gate.
      block(0, -0.66, 0, 3.1, 0.34, 2.17, dark)
      for (let z = -0.6; z <= 0.61; z += 0.6) block(0, -0.18, z, 2.75, 0.64, 0.2, cyan)
      for (const i of signs) {
        block(i * 1.1, 0.26, 0, 0.58, 0.26, 1.69, mint)
        block(i * 1.1, 0.51, 0, 0.4, 0.24, 1.32, gold)
      }
      block(0, 0.19, 0, 0.56, 1.34, 1.94, blue)
      block(0, 0.91, 0, 0.42, 0.1, 1.76, cyan)
      break
    case 'fabrication-manufacturing':
      // Projection optics and a patterned wafer on the stage.
      disk(-0.88, 1.66, 0.24, dark)
      disk(-0.69, 1.43, 0.12, cyan, true)
      disk(0.28, 0.64, 0.18, cyan)
      disk(0.53, 0.8, 0.34, blue)
      disk(0.92, 0.94, 0.16, steel)
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8
        block(0.5 * Math.cos(a), -0.22, 0.5 * Math.sin(a), 0.017, 0.81, 0.017, gold)
      }
      break
    case 'design-architecture':
      block(0, -0.43, 0, 3.06, 0.22, 2.73, dark)
      for (const i of signs) {
        for (const j of signs) {
          block(i * 0.77, -0.17, j * 0.56, 1.28, 0.24, 0.86, i === j ? blue : mint)
          for (let k = -2; k <= 2; k++) block(i * 0.77 + k * 0.23, -0.026, j * 0.56, 0.055, 0.04, 0.66, cyan)
        }
      }
      block(0, 0.32, 0, 1.24, 0.3, 1.15, steel)
      block(0, 0.51, 0, 0.94, 0.085, 0.82, gold)
      break
    case 'eda-verification':
      // Three routing planes, with alternating directions and vertical vias.
      for (let i = -3; i <= 3; i++) {
        const x = i * 0.39
        block(x, -0.56, 0, 0.145, 0.12, 2.64, blue)
        block(0, 0, x, 2.85, 0.12, 0.15, i % 2 ? mint : gold)
        block(x, 0.56, 0, 0.12, 0.13, 2.64, cyan)
        for (const k of signs) {
          block(x, 0.28 * k, (i % 3) * 0.39 * k, 0.12, 0.52, 0.12, gold)
          block(x, 0.65, 1.17 * k, 0.19, 0.06, 0.19, mint)
        }
      }
      break
    case 'testing-reliability':
      disk(-0.8, 1.57, 0.18, blue, true)
      block(0, 0.74, 0, 2.52, 0.27, 1.48, dark)
      for (let i = -3; i <= 3; i++) {
        for (let k = -1; k <= 1; k++) {
          block(i * 0.33, 0.91, k * 0.46, 0.19, 0.09, 0.19, cyan)
          block(i * 0.33, 0.37, k * 0.46, 0.16, 0.48, 0.16, steel)
          block(i * 0.33, -0.205, k * 0.46, 0.054, 0.68, 0.054, gold)
        }
      }
      break
    case 'packaging-integration':
      for (let i = -3; i <= 3; i++)
        for (let j = -3; j <= 3; j++) block(i * 0.38, -0.87, j * 0.34, 0.15, 0.18, 0.15, gold)
      block(0, -0.64, 0, 2.96, 0.19, 2.59, dark)
      block(0, -0.21, 0, 2.55, 0.14, 2.21, mint)
      for (const i of signs) block(i * 0.59, 0.17, 0, 1.03, 0.21, 1.67, blue)
      block(0, 0.71, 0, 2.56, 0.16, 2.16, steel)
      break
    case 'systems-industry':
      block(0, -0.5, 0, 3.08, 0.2, 2.4, dark)
      block(-0.44, -0.2, 0, 1.42, 0.32, 1.37, blue)
      for (let i = -3; i <= 3; i++) block(-0.44 + 0.18 * i, 0.17, 0, 0.066, 0.45, 1.24, cyan)
      for (let i = 0; i < 3; i++) {
        const x = 0.65 + i * 0.29
        block(x, 0.06, -0.18, 0.103, 0.94, 1.73, mint)
        for (let j = -1; j <= 1; j++) block(x + 0.06, 0.06, j * 0.5 - 0.18, 0.05, 0.53, 0.37, dark)
      }
      for (let i = -6; i <= 6; i++) block(0.21 * i, -0.365, 1.05, 0.12, 0.06, 0.28, gold)
      break
    default:
      throw new Error('Unknown domain')
  }
  const count = 42000,
    vertices = new Float32Array(count * 10)
  let seed = 8237,
    cursor = 0
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  for (const surface of surfaces) {
    const end = Math.round((surface.end * count) / area)
    for (; cursor < end; cursor++) {
      vertices.set(surface.point(rand(), rand()), cursor * 10)
      vertices[cursor * 10 + 9] = rand()
    }
  }
  return vertices
}
