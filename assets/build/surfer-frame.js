// Surfer 0.7.0, git 55124fa8. The upstream message API is version specific.
import init, { inject_message, waves_loaded } from '../vendor/surfer-55124fa8/surfer.js'

const send = message => inject_message(JSON.stringify(message))

// This upstream build includes entire file contents in TRACE messages.
// Suppress those debug logs in the viewer frame only.
const log = console.log.bind(console)
console.log = (message, ...args) => {
  if (typeof message !== 'string' || !message.startsWith('%cTRACE%c')) log(message, ...args)
}

window.openWaveform = async (url, signals, fail) => {
  const failed = () => fail('Surfer stopped. Check WebGL support or download the VCD.')
  window.on_surfer_error = failed
  window.addEventListener('unhandledrejection', failed)
  window.addEventListener('error', failed)
  const response = await fetch('/assets/vendor/surfer-55124fa8/surfer_bg.wasm.gz')
  if (!response.ok) throw Error('Surfer WebAssembly unavailable')
  // Some static hosts apply Content-Encoding themselves.
  const file = await response.blob()
  const compressed = new Uint8Array(await file.slice(0, 2).arrayBuffer())
  const bytes = compressed[0] === 31 && compressed[1] === 139
    ? await new Response(file.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
    : await file.arrayBuffer()
  await init({ module_or_path: bytes })
  send({ LoadWaveformFileFromUrl: [url, 'Clear'] })
  while (!await waves_loaded()) await new Promise(resolve => setTimeout(resolve, 80))
  if (signals.length) {
    send({ SetActiveScope: { WaveScope: signals[0].path } })
    send({ AddVariables: signals })
  }
  // The native status bar prints a long temporary blob URL over the time
  // readout on phones. The host already displays the actual filename.
  send({ SetStatusbarVisible: false })
  if (innerWidth < 700) {
    send({ SetSidePanelVisible: false })
    send({ SetToolbarVisible: false })
  }
}
