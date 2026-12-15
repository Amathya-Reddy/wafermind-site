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

// Runs inside a module worker so generating the mesh cannot block interaction.
export async function sampleModel(branch) {
  const [T, { locations }, { loadEncounter }] = await Promise.all([
    import('../vendor/three.module.min.js'),
    import('../cemtoura-data.js?v=atlas1'),
    import('../semtoura-encounters.js'),
  ])
  const location = locations.find((item) => item.branchId === branch)
  const build = await loadEncounter(location.id)
  const model = build()
  model.update(0.83)
  model.object.updateMatrixWorld(true)
  const bounds = new T.Box3().setFromObject(model.object)
  const center = bounds.getCenter(new T.Vector3())
  const meshes = []
  const a = new T.Vector3(),
    b = a.clone(),
    c = a.clone(),
    normal = a.clone(),
    point = a.clone()
  const matrix = new T.Matrix4()
  let area = 0
  // Select faces in proportion to their world-space area, including repeated
  // contacts and pads in instanced meshes. No texture or GPU readback.
  model.object.traverseVisible((obj) => {
    if (!obj.isMesh) return
    const { index, attributes } = obj.geometry
    const pos = attributes.position
    for (let instance = 0; instance < (obj.isInstancedMesh ? obj.count : 1); instance++) {
      if (obj.isInstancedMesh) {
        obj.getMatrixAt(instance, matrix)
        matrix.premultiply(obj.matrixWorld)
      } else matrix.copy(obj.matrixWorld)
      const material = Array.isArray(obj.material) ? obj.material[0] : obj.material
      const color = material.color.clone().convertLinearToSRGB()
      const rgb =
        color.r > color.b * 1.2
          ? [1, 0.69, 0.38]
          : [0.12 + color.r * 0.6, 0.33 + color.g * 0.77, 0.42 + color.b * 0.68]
      const n = (index ? index.count : pos.count) / 3
      const cumulative = new Float64Array(n)
      const vertex = (v, i) => v.fromBufferAttribute(pos, index ? index.getX(i) : i).applyMatrix4(matrix)
      for (let j = 0; j < n; j++) {
        vertex(a, j * 3)
        vertex(b, j * 3 + 1)
        vertex(c, j * 3 + 2)
        area += b.sub(a).cross(c.sub(a)).length() * 0.5
        cumulative[j] = area
      }
      meshes.push({ pos, index, matrix: matrix.clone(), rgb, cumulative })
    }
  })
  const count = 42000,
    vertices = new Float32Array(count * 10)
  let seed = 8237,
    cursor = 0
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  // Stratified sampling visits each triangle once and needs no binary searches.
  for (const { pos, index, matrix: world, rgb, cumulative } of meshes) {
    const vertex = (v, i) => v.fromBufferAttribute(pos, index ? index.getX(i) : i).applyMatrix4(world)
    for (let j = 0; j < cumulative.length; j++) {
      const end = Math.round((cumulative[j] * count) / area)
      if (end <= cursor) continue
      vertex(a, j * 3)
      vertex(b, j * 3 + 1).sub(a)
      vertex(c, j * 3 + 2).sub(a)
      normal.crossVectors(b, c).normalize()
      while (cursor < end) {
        const s = Math.sqrt(rand()),
          t = rand()
        point
          .copy(a)
          .addScaledVector(b, s * (1 - t))
          .addScaledVector(c, s * t)
          .sub(center)
        const off = cursor++ * 10
        point.toArray(vertices, off)
        normal.toArray(vertices, off + 3)
        vertices.set(rgb, off + 6)
        vertices[off + 9] = rand()
      }
    }
  }
  return vertices
}
