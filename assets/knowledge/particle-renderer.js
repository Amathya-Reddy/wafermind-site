import { processor } from './silicon.js?v=pie2'
import { fieldVertex, fieldFragment, solidVertex, solidFragment } from './particle-shaders.js'

// Seed the ribbons, loose charge carriers, orbit and eight signal paths once.
// Only a handful of camera and time uniforms change during an ordinary frame.
function fieldSeeds(compact) {
  const vertices = []
  let state = 312
  const rand = () => (state = Math.imul(48271, state) >>> 0) / 4294967296
  for (let band = 0; band < 2; band++) {
    const columns = compact ? 128 : 280,
      rows = compact ? 41 : 68
    for (let i = 0; i < columns; i++)
      for (let j = 0; j < rows; j++) {
        vertices.push((i / columns - 0.5) * 1.55 + 0.5, j / rows, rand(), band)
      }
  }
  for (let i = 0; i < (compact ? 400 : 1050); i++) vertices.push(rand(), rand(), rand(), 2)
  for (let i = 0; i < (compact ? 2200 : 4800); i++) vertices.push(rand(), rand(), rand(), 3)
  for (let i = 0; i < 8; i++) for (let j = 0; j < 40; j++) vertices.push((i * Math.PI) / 4, j / 40, rand(), 4)
  return new Float32Array(vertices)
}

function program(gl, vs, fs) {
  const handle = gl.createProgram()
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vs],
    [gl.FRAGMENT_SHADER, fs],
  ]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, src)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(handle, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(handle)
  if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(handle))
  const loc = {}
  for (const key of ['view', 'inputState', 'pulse', 'dial', 'panel', 'stage', 'assembly']) {
    loc[key] = gl.getUniformLocation(handle, key)
  }
  return { handle, loc }
}

export function renderer(gl) {
  const field = program(gl, fieldVertex, fieldFragment)
  const body = program(gl, solidVertex, solidFragment)
  const chip = processor()
  const buffers = new Map()
  function upload(key, points, layout, program) {
    if (!buffers.has(key)) {
      const buffer = gl.createBuffer()
      const stride = Object.values(layout).reduce((a, b) => a + b, 0)
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
      gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW)
      const attributes = Object.entries(layout).map(([name, size]) => [
        gl.getAttribLocation(program.handle, name),
        size,
      ])
      buffers.set(key, { buffer, attributes, count: points.length / stride, stride })
    }
    return buffers.get(key)
  }
  function draw(buffer) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer.buffer)
    let offset = 0
    for (const [index, size] of buffer.attributes) {
      gl.enableVertexAttribArray(index)
      gl.vertexAttribPointer(index, size, gl.FLOAT, false, buffer.stride * 4, offset)
      offset += size * 4
    }
    gl.drawArrays(gl.POINTS, 0, buffer.count)
    for (const [index] of buffer.attributes) gl.disableVertexAttribArray(index)
  }
  const attributes = { position: 3, normal: 3, color: 3, layer: 1 }
  const processorBuffer = upload('processor', chip, attributes, body)
  gl.enable(gl.BLEND)
  gl.clearColor(0, 0, 0, 0)
  return (frame) => {
    const {
      width,
      height,
      ratio,
      time,
      dial,
      panel,
      cursor,
      angle,
      preview,
      model,
      branch,
      pulse,
      assembly,
    } = frame
    const key = width < 760 ? 'compact' : 'wide'
    const particles = buffers.get(key) || upload(key, fieldSeeds(key === 'compact'), { seed: 4 }, field)
    function use({ handle, loc }) {
      gl.useProgram(handle)
      gl.uniform4f(loc.view, width, height, ratio, time)
      gl.uniform4fv(loc.inputState, cursor)
      gl.uniform1f(loc.pulse, pulse)
    }
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.disable(gl.DEPTH_TEST)
    gl.blendFunc(gl.ONE, gl.ONE)
    use(field)
    gl.uniform4f(field.loc.dial, dial.x, dial.y, dial.width / 800, angle)
    gl.uniform4f(field.loc.panel, panel.x, panel.y, panel.width / 2, panel.height / 2)
    draw(particles)
    gl.enable(gl.DEPTH_TEST)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    use(body)
    gl.uniform1f(body.loc.assembly, assembly)
    const scale = dial.width / 800
    // Phone layouts use the hub itself for the selected domain.
    if (model && !preview.width) {
      gl.uniform4f(body.loc.stage, dial.x, dial.y - 26 * scale, 40 * scale, 1)
      draw(upload(branch, model, attributes, body))
      return
    }
    gl.uniform4f(body.loc.stage, dial.x, dial.y - 29 * scale, 72 * scale, 0)
    draw(processorBuffer)
    if (model) {
      const zoom = Math.min(preview.width / 5.3, preview.height / 3.86)
      gl.uniform4f(body.loc.stage, preview.x, preview.y, zoom, 1)
      draw(upload(branch, model, attributes, body))
    }
  }
}
