// Read just enough declarations for a useful first view. Surfer receives the
// original, complete file and owns the hierarchy, timing and signal values.
export function initialSignals(header) {
  const scope = [], seen = new Set(), names = new Set(), signals = []
  for (const [, directive, body] of header.matchAll(/\$(\w+)\s+([\s\S]*?)\$end(?=\s|$)/g)) {
    if (directive === 'enddefinitions') break
    const words = body.trim().split(/\s+/)
    if (directive === 'scope' && words[1]) scope.push(words[1])
    if (directive === 'upscope') scope.pop()
    if (directive !== 'var') continue
    const [, , code, name] = words
    // Icarus can give the DUT and its testbench separate IDs for the same bus.
    if (!name || seen.has(code) || names.has(name) || !/^[\w$]+$/.test(name)) continue
    names.add(name)
    seen.add(code)
    signals.push({ path: { strs: [...scope], id: 'None' }, name, id: 'None' })
    if (signals.length === 24) break
  }
  return signals.sort((a,b) => priority(a) - priority(b))
}

function priority({ name }) {
  if (/^(clk|clock)(_|$)/i.test(name)) return 0
  return /^(reset|rst)(n|_|$)/i.test(name) ? 1 : 2
}

// A new document per open gives Surfer a fresh Rust instance and keyboard
// focus. No URL parameters, job IDs or authentication headers enter the frame.
const documentSource = `<!doctype html><html lang="en"><head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'unsafe-inline'; connect-src 'self' blob:; img-src data: blob:; object-src 'none'; base-uri 'none'; form-action 'none'">
<style>html,body,canvas{margin:0;width:100%;height:100%;overflow:hidden;display:block;background:#101a26}canvas{touch-action:none}</style>
<script type="module" src="/assets/build/surfer-frame.js"></script>
</head><body><canvas id="the_canvas_id" aria-label="Surfer digital waveforms"></canvas></body></html>`

export function mountSurfer(dialog, file, name, onDispose) {
  const body = dialog.querySelector('#modalbody')
  // Serve downloads as inert bytes even if an upstream content type is wrong.
  const url = URL.createObjectURL(file.slice(0, file.size, 'application/octet-stream'))
  const controls = document.createElement('div')
  controls.className = 'surfer-tools'
  controls.innerHTML = `<span class="surfer-file"></span>
    <a class="surfer-license" href="/assets/vendor/surfer-55124fa8/LICENSE.txt" target="_blank" rel="noopener">License</a>
    <a class="surfer-download">Download VCD</a>
    <button type="button" aria-pressed="false">Expand</button>`
  controls.firstElementChild.textContent = name
  const download = controls.querySelector('.surfer-download')
  download.href = url
  download.download = name
  const expand = controls.querySelector('button')
  expand.onclick = () => {
    const full = dialog.classList.toggle('surfer-full')
    expand.textContent = full ? 'Restore' : 'Expand'
    expand.setAttribute('aria-pressed', String(full))
  }
  dialog.classList.add('surfer-dialog')
  dialog.querySelector('#close').before(controls)
  body.innerHTML = `<div class="surfer-status" role="status"><span></span><button type="button" hidden>Retry</button></div>`
  const status = body.firstElementChild
  const label = status.querySelector('span')
  const retry = status.querySelector('button')
  let frame, timer
  function removeFrame() {
    clearTimeout(timer)
    frame?.remove()
    frame = null
  }
  function open() {
    removeFrame()
    status.hidden = false
    retry.hidden = true
    label.textContent = 'Loading Surfer…'
    const current = document.createElement('iframe')
    frame = current
    current.title = 'Surfer waveform viewer'
    current.referrerPolicy = 'no-referrer'
    const fail = (message) => {
      if (current !== frame) return
      removeFrame()
      status.hidden = false
      retry.hidden = false
      label.textContent = message
    }
    timer = setTimeout(() => fail('Surfer took too long to load. Retry or download the VCD.'), 60000)
    current.onload = async () => {
      if (frame !== current) return
      try {
        const header = await file.slice(0, 65536).text()
        if (frame !== current) return
        if (!file.size || !/\$(?:date|version|comment|timescale|scope|var)\s/.test(header)
            || (file.size <= 65536 && !/\$enddefinitions\s+\$end\b/.test(header))) {
          return fail('The VCD header is missing or incomplete. Check the simulation log or download the file.')
        }
        await current.contentWindow.openWaveform(url, initialSignals(header), fail)
        if (frame !== current) return
        clearTimeout(timer)
        status.hidden = true
        current.focus()
      } catch {
        fail('Surfer could not open this recording. Retry or download the VCD.')
      }
    }
    current.srcdoc = documentSource
    body.prepend(current)
  }
  function dispose() {
    dialog.removeEventListener('close', closed)
    removeFrame()
    controls.remove()
    body.replaceChildren()
    URL.revokeObjectURL(url)
    dialog.classList.remove('surfer-dialog','surfer-full')
    onDispose()
  }
  const closed = () => { if (!dialog.open) dispose() }
  dialog.addEventListener('close', closed)
  retry.onclick = open
  open()
  return dispose
}
