// Keep high-frequency pointer motion outside React state.
export function attachMap(map: HTMLElement) {
  const abort = new AbortController()
  const $ = (selector: string) => map.querySelector<HTMLElement>(selector)!
  const button = (selector: string) => map.querySelector<HTMLButtonElement>(selector)!
  const area = $('.map-space'),
    world = $('#world')
  let zoom = 1,
    x = 0,
    y = 0,
    down: [number, number] | null = null,
    moved = false
  function arrange() {
    const narrow = matchMedia('(max-width: 720px)').matches
    const w = area.clientWidth,
      h = area.clientHeight
    if (narrow) {
      world.style.cssText = ''
      $('.path').innerHTML = ''
      return
    }
    const sz = Math.min(w * 0.285, h * 0.488)
    world.style.setProperty('--tile', sz + 'px')
    const p = $('.path')
    p.setAttribute('viewBox', '0 0 ' + w + ' ' + h)
    const anchors = [0.16, 0.5, 0.84].map((x) => w * x),
      a = h * 0.24 + sz * 0.128,
      b = h * 0.74 + sz * 0.128
    const paths = [
      [anchors[0], a, anchors[1], a],
      [anchors[1], a, anchors[2], a],
      [anchors[2], b, anchors[1], b],
      [anchors[1], b, anchors[0], b],
    ]
    const turn = Math.min(w - 11, w * 0.84 + sz * 0.61)
    const d = paths.map(([x, y, X]) => 'M' + x + ',' + y + ' H' + X)
    d.push(
      'M' +
        anchors[2] +
        ',' +
        a +
        ' H' +
        (turn - 18) +
        ' q18 0 18 18 V' +
        (b - 18) +
        ' q0 18 -18 18 H' +
        anchors[2],
    )
    p.innerHTML = d
      .map((dd, i) => {
        const [x, y, X, Y] = paths[i] || [turn, (a + b) / 2, turn, (a + b) / 2]
        return `<path class="track" d="${dd}"/><path class="flowline" d="${dd}"/><g transform="translate(${(x + X) / 2} ${(y + Y) / 2}) rotate(${i === 4 ? 90 : i < 2 ? 0 : 180})"><path d="M-8 -5L-3 0L-8 5 M0 -5L5 0L0 5" class="direction"/></g>`
      })
      .join('')
    place()
  }
  function place() {
    x = Math.max(
      -area.clientWidth * (zoom - 1) * 0.55,
      Math.min(area.clientWidth * (zoom - 1) * 0.55, x),
    )
    y = Math.max(
      -area.clientHeight * (zoom - 1) * 0.55,
      Math.min(area.clientHeight * (zoom - 1) * 0.55, y),
    )
    world.style.transform = `translate(${x}px,${y}px) scale(${zoom})`
    area.classList.toggle('canpan', zoom > 1)
    button('#out').disabled = zoom <= 1
    button('#in').disabled = zoom >= 2.2
  }
  button('#fit').onclick = () => {
    zoom = 1
    x = y = 0
    place()
  }
  button('#out').onclick = () => {
    zoom = Math.max(1, zoom - 0.3)
    place()
  }
  button('#in').onclick = () => {
    zoom = Math.min(2.2, zoom + 0.3)
    place()
  }
  area.onpointerdown = (ev) => {
    moved = false
    if (zoom > 1) {
      down = [ev.clientX - x, ev.clientY - y]
    }
  }
  area.onpointermove = (ev) => {
    if (!down) return
    if (!ev.buttons) {
      down = null
      return
    }
    if (Math.hypot(ev.clientX - x - down[0], ev.clientY - y - down[1]) > 4) moved = true
    if (moved) {
      x = ev.clientX - down[0]
      y = ev.clientY - down[1]
      place()
    }
  }
  area.onpointerup = () => (down = null)
  area.addEventListener(
    'click',
    (e) => {
      if (moved) e.preventDefault()
    },
    {capture: true, signal: abort.signal},
  )
  window.addEventListener('resize', arrange, { signal: abort.signal })
  arrange()
  return () => abort.abort()
}
