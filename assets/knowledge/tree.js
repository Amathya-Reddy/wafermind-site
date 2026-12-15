import { tree, search } from './catalog.js?v=pie2'
import { icon, url } from './ui.js?v=pie2'

// The interactive tree and the index use the same current topic records.
export function mountTree(main) {
  main.innerHTML = `<article class="reading tree-page">
    <div class="crumbs"><a href="#topics">${icon('ArrowLeft', 16)} Topic index</a></div>
    <div class="section-heading">
      <h1>Semiconductor tree</h1>
      <div class="view-controls">
        <button type="button" id="reset-map" title="Reset to Semiconductors">Reset</button>
        <button type="button" id="toggle-view" aria-pressed="false">List view</button>
      </div>
    </div>
    <div class="tree-panel">
    <div class="tree-layout">
      <div class="map" id="map" role="group" aria-label="Interactive tree. Drag the background to orbit. Select a node to explore its branch.">
        <div class="map-stage" id="map-stage">
          <svg class="tree" id="tree" viewBox="0 0 960 570" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <radialGradient id="ground-fill"><stop offset="0%" stop-color="#26a9cb" stop-opacity=".20"/><stop offset="100%" stop-color="#102147" stop-opacity=".05"/></radialGradient>
              <linearGradient id="trunk-fill" x1="0%" x2="0%" y1="100%" y2="0%" gradientUnits="objectBoundingBox">
                <stop stop-color="#53f7d2"/><stop offset="1" stop-color="#5ec5ff"/>
              </linearGradient>
            </defs>
            <g id="floor"></g><g id="edges"></g><g id="sparks"></g>
          </svg>
          <div id="map-nodes"></div>
        </div>

        <div class="map-hint" aria-hidden="true"><span>⤢</span> Drag to orbit <b>·</b> Select a branch</div>
      </div>
      <aside id="details" class="details" aria-labelledby="selection-title">
        <div class="tree-search" id="tree-search">
          <label for="topic-search">Find a topic</label>
          <input id="topic-search" type="search" placeholder="Try HBM or lithography" autocomplete="off" spellcheck="false">
          <div id="search-results" hidden><p id="search-status" role="status"></p><div id="tree-results" class="child-list"></div></div>
        </div>
        <div class="details-meta"><span class="tree-tag"><i></i> <span id="node-kind">ROOT</span></span><span id="node-index">00</span></div>
        <div id="trail" class="trail" role="navigation" aria-label="Current path"></div>
        <h2 id="selection-title" tabindex="-1">Semiconductors</h2>
        <p id="selection-summary">Choose any branch to start exploring.</p>
        <a id="read-topic" class="source" href="#wheel">Read topic →</a>

        <a class="source" id="node-source" hidden target="_blank" rel="noopener noreferrer">Official source ↗</a>
        <div class="child-label" id="child-label">EXPLORE A BRANCH</div>
        <div id="children" class="child-list"></div>
        <button type="button" class="back" id="go-back" hidden><span aria-hidden="true">←</span> Up a level</button>
      </aside>
    </div>
    <div class="tree-foot"><span id="tree-count">A MAP OF THE CHIP INDUSTRY</span><span class="map-legend">SEMICONDUCTOR PIE</span></div>
    </div>
   </article>`
  const $ = (id) => main.querySelector('#' + id)
  const svgNS = 'http://www.w3.org/2000/svg'
  const stage = $('map-stage'),
    nodes = $('map-nodes'),
    map = $('map')
  const details = $('details'),
    title = $('selection-title')
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const format = (n) => String(n).padStart(2, '0')
  const palette = [
    '#49f4c8',
    '#71c5ff',
    '#ffa2ea',
    '#85ebbc',
    '#b3a3ff',
    '#8ed6ff',
    '#ffa477',
    '#e5b6ff',
    '#ffd581',
    '#acb9ff',
    '#70f0f5',
    '#a3eb83',
  ]
  const records = new Map()
  function index(node, parent = null, color = -1, depth = 0) {
    const item = { ...node, parent, color, depth, number: records.size }
    records.set(node.id, item)
    item.children = (node.children || []).map((child, i) =>
      index(child, item, depth === 0 ? i : color, depth + 1),
    )
    return item
  }
  const root = index(tree)
  let selected = root,
    listMode = false
  let yaw = 0,
    tilt = 0,
    goalYaw = 0,
    goalTilt = 0,
    frame = 0,
    gesture
  let model = null,
    flight = null,
    motionFrame = 0
  const make = (tag, cls, txt) => {
    const el = document.createElement(tag)
    if (cls) el.className = cls
    if (txt != null) el.textContent = txt
    return el
  }
  function svg(tag, attrs) {
    const el = document.createElementNS(svgNS, tag)
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v)
    return el
  }
  const branchColor = (n) => palette[n.color] || '#67ffcf'
  const displayNumber = (item) => format(item.depth === 1 ? root.children.indexOf(item) + 1 : item.number)
  const colorNode = (el, item) => el.style.setProperty('--accent', branchColor(item))
  const W = 960,
    H = 570
  const floor = $('floor')
  const edges = $('edges')
  const sparks = $('sparks')
  const ground = []
  for (let i = 0; i < 8; i++) {
    const rx = 58 + i * 47,
      rz = 70 + i * 34,
      points = []
    for (let s = 0; s <= 64; s++) {
      const a = (s / 64) * Math.PI * 2
      points.push([Math.cos(a) * rx, 485, Math.sin(a) * rz])
    }
    const el = svg('path', {
      class: 'tree-path',
      stroke: i === 7 ? '#53e7cc' : '#7ab9fc',
      'stroke-opacity': i === 7 ? 0.28 : 0.16,
      'stroke-width': i === 7 ? 1.2 : 0.8,
      fill: i === 7 ? 'url(#ground-fill)' : 'none',
    })
    if (i === 7) {
      el.style.fill = 'url(#ground-fill)'
      floor.prepend(el)
    } else floor.append(el)
    ground.push({ points, el })
  }
  for (let i = 0; i < 24; i++) {
    const a = i * 2.399963,
      r = 56 + ((i * 47) % 325)
    const x = Math.cos(a) * r,
      z = Math.sin(a) * r * 0.83
    const points = [
      [0, 477, 0],
      [x * 0.33, 491, z * 0.35],
      [x * 0.43, 491, z * 0.62],
      [x, 491, z],
    ]
    const el = svg('path', {
      class: 'tree-path',
      stroke: i % 2 ? '#57fdd8' : '#56b7ff',
      'stroke-opacity': 0.16 + (i % 3) * 0.06,
      'stroke-width': i % 3 === 0 ? 1.7 : 0.8,
    })
    floor.append(el)
    ground.push({ points, el })
  }
  const stars = []
  for (let i = 0; i < 98; i++) {
    const b = Math.sin((i + 2) * 107.91) * 10000
    const x = ((i * 193.37) % 934) - 467,
      y = 20 + ((i * 127.23) % 484),
      z = (b - Math.floor(b)) * 280 - 100
    const el = svg('circle', {
      r: i % 9 === 0 ? 1.7 : i % 3 === 0 ? 1 : 0.62,
      fill: i % 6 === 0 ? '#a9fce9' : '#a1c9f5',
      opacity: 0.13 + (i % 5) * 0.06,
    })
    stars.push({ el, p: [x, y, z] })
    sparks.append(el)
  }
  const homeCamera = { x: 0, y: 0, z: 0, yaw: 0, tilt: 0, roll: 0 }
  const mix = (a, b, t) => a + (b - a) * t
  const step = (lo, hi, t) => Math.min(1, Math.max(0, (t - lo) / (hi - lo)))
  const smooth = (t) => t * t * (3 - 2 * t)
  function project([x, y, z], view = homeCamera) {
    // Translate along XYZ, orbit around the scene, then apply perspective division.
    const a = yaw + view.yaw,
      b = tilt + view.tilt,
      r = view.roll
    x -= view.x
    y -= view.y
    z -= view.z
    const ax = x * Math.cos(a) + z * Math.sin(a)
    const az = z * Math.cos(a) - x * Math.sin(a)
    const dy = y - 289,
      ay = dy * Math.cos(b) + az * Math.sin(b)
    const depth = az * Math.cos(b) - dy * Math.sin(b)
    const k = 1010 / Math.max(390, 1010 - depth)
    return [
      W / 2 + (ax * Math.cos(r) - ay * Math.sin(r)) * k,
      289 + (ay * Math.cos(r) + ax * Math.sin(r)) * k + depth * 0.13,
      k,
      depth,
    ]
  }
  const f = (v) => v.toFixed(1)
  function pathD(points, curve = false, view = homeCamera) {
    return points
      .map((p) => project(p, view))
      .map(([x, y], i) => `${i === 0 ? 'M' : curve && i === 1 ? 'C' : curve ? ' ' : 'L'}${f(x)},${f(y)}`)
      .join(' ')
  }
  function connect(m, a, b, color, weight, bright = true) {
    const dy = b[1] - a[1],
      dx = b[0] - a[0]
    const points = [
      a,
      [a[0] + dx * 0.16, a[1] + dy * 0.53, mix(a[2], b[2], 0.12)],
      [b[0] - dx * 0.22, b[1] - dy * 0.33, mix(a[2], b[2], 0.71)],
      b,
    ]
    const els = [
      svg('path', {
        class: 'tree-path',
        stroke: color,
        'stroke-width': weight * 4,
        opacity: bright ? 0.08 : 0.035,
      }),
      svg('path', {
        class: 'tree-path',
        stroke: color,
        'stroke-width': weight * 1.75,
        opacity: bright ? 0.17 : 0.06,
      }),
      svg('path', {
        class: 'tree-path',
        stroke: color,
        'stroke-width': weight,
        opacity: bright ? 0.83 : 0.38,
      }),
    ]
    if (weight >= 3)
      els.push(
        svg('path', {
          class: 'tree-path light-dash',
          stroke: '#e7fcff',
          'stroke-width': 1.35,
          opacity: 0.65,
        }),
      )
    m.svg.append(...els)
    m.paths.push({ points, els, weights: els.map((el) => Number(el.getAttribute('stroke-width'))) })
  }
  function point(m, item, p, kind) {
    const el = make('button', `map-node is-${kind}`)
    colorNode(el, item)
    el.type = 'button'
    el.dataset.node = item.id
    if (kind === 'overview') {
      const k = make('i', '', format(root.children.indexOf(item) + 1))
      k.setAttribute('aria-hidden', 'true')
      el.append(k)
    }
    const display = kind === 'overview' ? item.short : null
    el.append(document.createTextNode(display || item.name))
    if (display) el.append(make('span', 'tree-suffix', item.name.slice(display.length)))
    if (item === selected) el.setAttribute('aria-current', 'true')
    el.addEventListener('click', () => {
      select(item)
      focusSelection()
    })
    m.label.append(el)
    m.points.push({ p, el })
    m.positions.set(item.id, p)
  }
  function focusSelection() {
    const next = model?.label.querySelector('[aria-current="true"]')
    ;(next?.isConnected ? next : title).focus({ preventScroll: true })
  }
  function dot(m, p, color, solid = false) {
    const el = svg('circle', { r: solid ? 3 : 1.8, fill: color, opacity: 0.76 })
    const ring = svg('circle', { r: solid ? 8 : 4.4, fill: 'none', stroke: color, 'stroke-opacity': 0.26 })
    m.svg.append(ring, el)
    m.points.push({ p, dots: [el, ring] })
  }
  function createModel() {
    const m = {
      points: [],
      paths: [],
      positions: new Map(),
      label: make('div', 'graph-labels'),
      svg: svg('g', {}),
    }
    const width = map.clientWidth
    const small = width < 650
    map.classList.toggle('is-narrow', small)
    const leaves = selected.children.length || Math.min(6, (selected.parent?.children.length || 1) - 1)
    // Two even lanes, with enough pixels for a two-line touch target in every row.
    map.style.setProperty(
      '--map-mobile-height',
      small && selected !== root ? `${Math.max(470, Math.ceil(leaves / 2) * 119)}px` : '470px',
    )
    const base = [0, 462, 0],
      trunk = [0, 343, -20]
    connect(m, [0, 505, -9], base, '#62fce3', 3.5)
    connect(m, base, trunk, '#62fce3', 6)
    if (selected === root) {
      const cols = small ? 2 : 4,
        rows = Math.ceil(root.children.length / cols)
      root.children.forEach((item, i) => {
        const row = Math.floor(i / cols),
          col = i % cols,
          n = Math.min(cols, root.children.length - row * cols)
        const gap = small ? 390 : 205
        const lane = col - (n - 1) / 2
        const p = [
          lane * gap,
          small ? 73 + row * 83 + (col % 2) * 10 : 122 + row * 104 + (col % 2) * 22,
          (-1) ** col * (25 + row * 9),
        ]
        const split = [lane * gap * 0.21, 309 + row * 6, (-1) ** i * (63 + row * 12)]
        connect(m, trunk, split, branchColor(item), 2.55)
        connect(m, split, p, branchColor(item), 2.35)
        const fan = Math.min(3, item.children.length)
        for (let k = 0; k < fan; k++) {
          const end = [p[0] + (k - (fan - 1) / 2) * 24, p[1] - 26 - (k % 2) * 12, p[2] + (k - 1) * 34]
          connect(m, p, end, branchColor(item), 1.1)
          dot(m, end, branchColor(item))
        }
        point(m, item, p, 'overview')
      })
    } else {
      const anchor = [0, 300, 28]
      const previous = selected.parent
      // The details panel always shows the full path.
      const parents = chain(selected).slice(1, -1).slice(-3)
      // Ancestors use the back plane. The selected limb and its children occupy the front plane.
      let stem = trunk
      parents.forEach((n, i) => {
        const p = [i === 2 ? 0 : (i ? 1 : -1) * (small ? 248 : 300), i === 2 ? 437 : 382, -84 - i * 13]
        connect(m, stem, p, branchColor(n), 2.8, false)
        point(m, n, p, 'context')
        stem = p
      })
      connect(m, stem, anchor, branchColor(selected), 5)
      const kids = selected.children
      const leaves = kids.length ? kids : previous?.children.filter((n) => n !== selected).slice(0, 6) || []
      const cols = small ? 2 : 4
      const rows = Math.ceil(leaves.length / cols)
      for (let i = 0; i < leaves.length; i++) {
        const row = Math.floor(i / cols),
          col = i % cols,
          n = Math.min(cols, leaves.length - row * cols)
        const q = [
          (col - (n - 1) / 2) * (small ? 425 : 213),
          small ? 48 + row * (185 / Math.max(3, rows - 1)) : 72 + row * 62 + (col % 2) * 17,
          small ? 0 : (col % 2 ? 1 : -1) * 28 + row * 13,
        ]
        connect(m, anchor, q, branchColor(leaves[i]), kids.length ? 2.35 : 1.3, kids.length > 0)
        if (small || row < 3) point(m, leaves[i], q, 'leaf')
        else dot(m, q, branchColor(leaves[i]), true)
      }
      point(m, selected, anchor, 'branch')
    }
    point(m, root, base, 'root')
    return m
  }
  function mount(m) {
    edges.append(m.svg)
    nodes.append(m.label)
  }
  function remove(m) {
    m?.svg.remove()
    m?.label.remove()
  }
  function cancelFlight() {
    if (motionFrame) cancelAnimationFrame(motionFrame)
    motionFrame = 0
    if (flight) remove(flight.old)
    flight = null
    map.classList.remove('is-flying')
  }
  function renderMap(move = null) {
    if (listMode) return
    cancelFlight()
    const old = model
    const oldHadFocus = old?.label.contains(document.activeElement)
    model = createModel()
    if (!old || reduce.matches || !move) {
      remove(old)
      mount(model)
      draw()
      if (oldHadFocus) focusSelection()
      return
    }
    const { previous, next } = move
    const outward = next.depth < previous.depth
    const out = old.positions.get(outward ? previous.id : next.id) ||
      old.positions.get(previous.id) || [0, 280, 0]
    const incoming = model.positions.get(outward ? previous.id : next.id) ||
      model.positions.get(next.id) || [0, 280, 0]
    const dir = out[0] < -0.01 ? -1 : out[0] > 0.01 ? 1 : next.number % 2 ? 1 : -1
    old.label.classList.add('graph-ghost')
    old.label.inert = true
    old.label.setAttribute('aria-hidden', 'true')
    mount(model)
    flight = { old, out, incoming, outward, dir, time: performance.now(), duration: 760 }
    map.classList.add('is-flying')
    draw(0)
    if (oldHadFocus) focusSelection()
    motionFrame = requestAnimationFrame(fly)
  }
  function perspective(phase) {
    const { out, incoming, outward, dir } = flight
    // Travel toward a node on drill-down; the inverse motion rises out of that limb.
    const a = smooth(phase),
      b = 1 - a
    const from = {
      x: out[0] * a * 0.86,
      y: (out[1] - 276) * a * 0.78,
      z: (outward ? 215 : -540) * a,
      yaw: dir * 0.22 * a,
      tilt: 0.19 * a,
      roll: dir * 0.055 * a,
    }
    const to = {
      x: incoming[0] * b * 0.78,
      y: (incoming[1] - 276) * b * 0.73,
      z: (outward ? -540 : 210) * b,
      yaw: -dir * 0.24 * b,
      tilt: -0.13 * b,
      roll: -dir * 0.055 * b,
    }
    return [from, to]
  }
  function updateScene(m, view = homeCamera, opacity = 1) {
    m.svg.style.opacity = opacity
    m.label.style.opacity = opacity
    for (const { points, els, weights } of m.paths) {
      const d = pathD(points, true, view)
      const z = (project(points[0], view)[2] + project(points[3], view)[2]) / 2
      for (let i = 0; i < els.length; i++) {
        els[i].setAttribute('d', d)
        els[i].setAttribute('stroke-width', f(weights[i] * z))
      }
    }
    for (const { p, el, dots } of m.points) {
      const [x, y, z, depth] = project(p, view)
      if (el) {
        const pinned = map.classList.contains('is-narrow') && el.classList.contains('is-leaf') && !flight
        // Keep the tap targets on nonoverlapping lanes while the branch geometry orbits beneath them.
        const lx = pinned ? p[0] + W / 2 : x,
          ly = pinned ? p[1] : y
        el.style.left = `${((lx / W) * 100).toFixed(3)}%`
        el.style.top = `${((ly / H) * 100).toFixed(3)}%`
        el.style.transform = `translate(-50%,-50%) scale(${(pinned ? 1 : z).toFixed(3)})`
        el.style.zIndex = String(
          100 + Math.max(-98, Math.floor(depth / 8)) + (el.hasAttribute('aria-current') ? 12 : 0),
        )
      }
      if (dots)
        for (const d of dots) {
          d.setAttribute('cx', f(x))
          d.setAttribute('cy', f(y))
        }
    }
  }
  function draw(phase = flight ? step(0, flight.duration, performance.now() - flight.time) : 1) {
    if (listMode || !model) return
    let view = homeCamera
    if (flight) {
      const [oldView, newView] = perspective(phase)
      const q = smooth(step(0.39, 0.59, phase))
      view = Object.fromEntries(
        Object.keys(homeCamera).map((key) => [key, mix(oldView[key], newView[key], q)]),
      )
      updateScene(flight.old, oldView, 1 - smooth(step(0.32, 0.72, phase)))
      updateScene(model, newView, smooth(step(0.16, 0.61, phase)))
    } else updateScene(model)
    for (const { points, el } of ground) el.setAttribute('d', pathD(points, points.length === 4, view))
    for (const { el, p } of stars) {
      const [x, y] = project(p, view)
      el.setAttribute('cx', f(x))
      el.setAttribute('cy', f(y))
    }
  }
  function fly(time) {
    if (!flight) return
    const progress = step(0, flight.duration, time - flight.time)
    if (progress >= 1) {
      cancelFlight()
      draw(1)
      return
    }
    draw(progress)
    motionFrame = requestAnimationFrame(fly)
  }
  const onMotion = () => {
    if (reduce.matches) {
      cancelFlight()
      draw()
    }
  }
  reduce.addEventListener('change', onMotion)
  function ease() {
    frame = 0
    yaw += (goalYaw - yaw) * 0.18
    tilt += (goalTilt - tilt) * 0.18
    draw()
    if (Math.abs(goalYaw - yaw) + Math.abs(goalTilt - tilt) > 0.001) frame = requestAnimationFrame(ease)
  }
  function updateOrbit() {
    if (reduce.matches) {
      yaw = goalYaw
      tilt = goalTilt
      draw()
    } else if (!frame) frame = requestAnimationFrame(ease)
  }
  const clamp = (x, m) => Math.min(m, Math.max(-m, x))
  map.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('button')) return
    gesture = { id: e.pointerId, x: e.clientX, y: e.clientY, a: goalYaw, b: goalTilt }
    map.setPointerCapture(e.pointerId)
  })
  map.addEventListener('pointermove', (e) => {
    if (gesture?.id !== e.pointerId) return
    goalYaw = clamp(gesture.a + (e.clientX - gesture.x) * 0.0038, 0.52)
    goalTilt = clamp(gesture.b + (e.clientY - gesture.y) * 0.0031, 0.25)
    updateOrbit()
  })
  for (const event of ['pointercancel', 'pointerup', 'lostpointercapture'])
    map.addEventListener(event, () => {
      gesture = null
    })
  const chain = (item) => {
    const out = []
    for (let t = item; t; t = t.parent) out.unshift(t)
    return out
  }
  function row(item, style) {
    const button = make('button', style || '')
    colorNode(button, item)
    button.type = 'button'
    button.dataset.node = item.id
    button.append(
      make('b', '', displayNumber(item)),
      make('span', '', item.name),
      make('small', '', item.children.length ? `+${item.children.length}` : '↗'),
    )
    if (item === selected) button.setAttribute('aria-current', 'true')
    button.addEventListener('click', () => select(item, true))
    return button
  }
  const outline = make('div', 'outline')
  outline.hidden = true
  map.after(outline)
  function renderOutline() {
    if (!listMode) return
    const paths = new Set(chain(selected))
    function itemView(item) {
      if (!item.children.length) return row(item)
      const d = make('details')
      colorNode(d, item)
      d.open = paths.has(item)
      d.append(make('summary', '', item.name))
      const list = make('ul', 'outline-group'),
        header = make('li')
      header.append(row(item))
      list.append(header)
      for (const c of item.children) {
        const li = make('li')
        li.append(itemView(c))
        list.append(li)
      }
      d.append(list)
      return d
    }
    outline.replaceChildren(itemView(root))
  }
  function renderDetails() {
    const nav = $('trail'),
      kids = $('children')
    $('read-topic').href = selected === root ? '#wheel' : url(selected)
    $('read-topic').textContent =
      selected === root ? 'Domain wheel →' : selected.depth === 1 ? 'Explore domain →' : 'Read topic →'
    nav.replaceChildren()
    kids.replaceChildren()
    colorNode(details, selected)
    details.dataset.root = String(selected === root)
    $('node-kind').textContent =
      selected.depth === 0
        ? 'ROOT NODE'
        : selected.depth === 1
          ? 'BRANCH'
          : selected.children.length
            ? 'SUB-BRANCH'
            : 'DETAIL'
    $('node-index').textContent = displayNumber(selected)
    title.textContent = selected.name
    $('selection-summary').textContent = selected.summary
    $('child-label').textContent = selected === root ? 'EXPLORE A BRANCH' : 'KEEP EXPLORING'
    $('child-label').hidden = selected.children.length === 0
    $('go-back').hidden = !selected.parent
    const source = $('node-source')
    source.hidden = true
    source.removeAttribute('href')
    if (selected.source && /^https:\/\//i.test(selected.source)) {
      source.href = selected.source
      source.hidden = false
    }
    for (const n of chain(selected).slice(0, -1)) {
      const b = make('button', '', n.name)
      b.type = 'button'
      b.addEventListener('click', () => select(n, true))
      const sep = make('span', '', '›')
      sep.setAttribute('aria-hidden', 'true')
      nav.append(b, sep)
    }
    for (const c of selected.children) kids.append(row(c))
  }
  function fromHash() {
    return records.get(location.hash.slice('#tree/'.length)) || root
  }
  function select(next, focus = false, historyMode = 'push') {
    if ($('topic-search').value) {
      $('topic-search').value = ''
      renderSearch()
    }
    if (next !== selected && historyMode === 'push') {
      history.pushState(null, '', next === root ? '#tree' : `#tree/${next.id}`)
    }
    const previous = selected
    selected = next
    renderDetails()
    renderMap(previous !== next ? { previous, next } : null)
    renderOutline()
    if (focus) title.focus({ preventScroll: true })
  }
  $('go-back').addEventListener('click', () => select(selected.parent || root, true))
  $('reset-map').addEventListener('click', () => {
    goalYaw = goalTilt = yaw = tilt = 0
    select(root, false)
  })
  $('toggle-view').addEventListener('click', () => {
    cancelFlight()
    listMode = !listMode
    map.hidden = listMode
    outline.hidden = !listMode
    $('toggle-view').textContent = listMode ? 'Tree view' : 'List view'
    $('toggle-view').setAttribute('aria-pressed', String(listMode))
    renderOutline()
    renderMap()
  })
  let observer
  if ('ResizeObserver' in window) {
    let width = 0
    observer = new ResizeObserver(() => {
      if (map.clientWidth && width !== map.clientWidth) {
        width = map.clientWidth
        renderMap()
      }
    })
    observer.observe(stage)
  }
  const searchField = $('topic-search')
  function renderSearch() {
    const q = searchField.value.trim(),
      wrap = $('search-results'),
      results = $('tree-results')
    results.replaceChildren()
    wrap.hidden = !q
    if (!q) return
    const hits = search(q)
    $('search-status').textContent = !hits.length
      ? 'No matching topics.'
      : hits.length > 10
        ? 'Showing the first 10 results'
        : hits.length === 1
          ? '1 match'
          : hits.length + ' matches'
    for (const hit of hits.slice(0, 10)) results.append(row(records.get(hit.id)))
  }
  searchField.addEventListener('input', renderSearch)
  searchField.addEventListener('search', renderSearch)
  searchField.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      $('tree-results').querySelector('button')?.click()
    } else if (e.key === 'Escape') {
      e.preventDefault()
      searchField.value = ''
      renderSearch()
    }
  })

  $('tree-count').textContent = `${records.size} NODES · ${root.children.length} MAIN BRANCHES`
  select(fromHash(), false, 'none')
  return () => {
    observer?.disconnect()
    reduce.removeEventListener('change', onMotion)
    cancelFlight()
    cancelAnimationFrame(frame)
  }
}
