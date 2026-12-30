// Movie-only lighting pass. A small orthographic depth map from the key
// light gives the wafer, fork and tooling a common moving shadow. Work in
// world coordinates so the reflections stay attached during an orbit.
const N = 384
const depth = new Float32Array(N * N)
const dummy = new Uint32Array(N * N)
const tags = new Uint8Array(N * N)
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const light = [-0.424, 0.8, 0.424]
const right = [Math.SQRT1_2, 0, Math.SQRT1_2]
const up = [0.566, 0.6, -0.566]

export function studio(center, span) {
  const k = N / (span * 1.38)
  return ({ faces, w, h, pixels, ids, z, u, v, V, scale, raster }) => {
    depth.fill(-1e6)
    const ox = N / 2 - k * dot(right, center)
    const oy = N / 2 - k * dot(up, center)
    const project = (p) => [ox + dot(p, right) * k, oy + dot(p, up) * k, dot(p, light) * k]
    for (const face of faces) {
      if (face.k < 0 || dot(face.n, light) < 0.018) continue
      const pts = face.v.map(project)
      raster(pts, N, N, depth, 0, dummy, tags, 0, false)
    }
    // Increment each row in light space. The orthographic projection is
    // affine so no per-pixel matrix inversion or vector allocation is needed.
    const a = k / scale
    const du = a * dot(right, u),
      dv = a * dot(right, v),
      dd = a * dot(right, V)
    const eu = a * dot(up, u),
      ev = a * dot(up, v),
      ed = a * dot(up, V)
    const fu = a * dot(light, u),
      fv = a * dot(light, v),
      fd = a * dot(light, V)
    const bias = 1.42
    const gleam = V[0] * 0.43 - V[2] * 0.21
    for (let j = 0; j < h; j++) {
      const y = j - h * 0.5
      const U = N / 2 + dv * y - du * w * 0.5 - dd * dot(V, center) * scale
      const E = N / 2 + ev * y - eu * w * 0.5 - ed * dot(V, center) * scale
      const F = fv * y - fu * w * 0.5 + dot(light, center) * k - fd * dot(V, center) * scale
      let p = j * w
      for (let x = 0; x < w; x++, p++) {
        const c = pixels[p]
        if (!c || ids[p] === 245) continue
        const d = z[p]
        const tx = Math.round(U + du * x + dd * d),
          ty = Math.round(E + eu * x + ed * d)
        let gain = 1
        if (tx > 0 && ty > 0 && tx < N - 1 && ty < N - 1) {
          const q = ty * N + tx,
            h0 = F + fu * x + fd * d + bias
          const occ =
            (depth[q] > h0) +
            (depth[q - 1] > h0) +
            (depth[q + 1] > h0) +
            (depth[q - N] > h0) +
            (depth[q + N] > h0)
          gain -= 0.054 * occ
        }
        let r = (c & 255) * gain,
          g = ((c >> 8) & 255) * gain,
          b = ((c >> 16) & 255) * gain
        if (ids[p] === 244) {
          // Two linear fixtures reflected in the polished wafer. A weak
          // spectral fringe suggests the changing thin-film interference.
          const f = ((x - w * 0.5 + 0.61 * y) / scale) * 0.41 + gleam
          const s = f - Math.floor(f) - 0.5
          const sheen =
            76 * Math.max(0, 1 - Math.abs(s) * 9) ** 2 + 26 * Math.max(0, 1 - Math.abs(s - 0.15) * 33)
          const shine = sheen * gain
          r = r * 0.88 + shine + 14 * Math.cos(8 * f)
          g = g * 0.93 + shine + 13 * Math.cos(8 * f + 2.1)
          b = b * 0.96 + shine + 18 * Math.cos(8 * f + 4.2)
        } else if (ids[p] === 243) {
          const strip = ((x + 0.47 * y + d * 0.13) / scale) * 0.298 + gleam
          const f = Math.abs(strip - Math.floor(strip) - 0.5)
          const shine = (22 * Math.max(0, 1 - f * 5) - 13 * f) * gain
          r += shine
          g += shine
          b += shine
        } else if (gain === 1) continue
        pixels[p] =
          0xff000000 |
          (Math.max(0, Math.min(255, b)) << 16) |
          (Math.max(0, Math.min(255, g)) << 8) |
          Math.max(0, Math.min(255, r))
      }
    }
  }
}
