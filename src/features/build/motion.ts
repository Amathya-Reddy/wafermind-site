export {}

// Observe rendered selections so pointer, keyboard and build events share one motion path.
// All navigation, focus and job state changes remain synchronous in the workbench.
const byId = (id: string) => document.getElementById(id)!
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const effects = new Map<HTMLElement, Animation>()
const easing = 'cubic-bezier(.2,.75,.2,1)'

function animate(node: HTMLElement, frames: Keyframe[], duration = 240) {
  if (reduced.matches || !node.animate) return
  effects.get(node)?.cancel()
  const animation = node.animate(frames, { duration, easing })
  effects.set(node, animation)
  animation.onfinish = animation.oncancel = () => {
    if (effects.get(node) === animation) effects.delete(node)
  }
}
reduced.addEventListener('change', () => {
  if (reduced.matches) for (const effect of effects.values()) effect.cancel()
})

function enter(node: HTMLElement, x = 0, y = 0) {
  animate(node, [
    { opacity: .35, transform: 'translate(' + x + 'px,' + y + 'px)' },
    { opacity: 1, transform: 'none' },
  ])
}

// Short taps and keyboard activation can finish between paints, before :active is visible.
document.addEventListener('click', e => {
  if (!(e.target instanceof Element)) return
  const button = e.target.closest('button:enabled')
  if (button instanceof HTMLButtonElement && !button.matches('[data-file]')) {
    animate(button, [{ scale: '.96', filter: 'brightness(1.24)' }, { scale: '1', filter: 'none' }], 210)
  }
}, true)

function follow(id: string, selector: string, change?: (direction: number) => void) {
  const host = byId(id)
  let previous = -1
  const resize = new ResizeObserver(measure)
  function measure() {
    const item = host.querySelector<HTMLElement>(selector)
    if (!item || !item.offsetWidth) return
    // Layout coordinates stay local even when a tab strip scrolls or its panel expands.
    const inset = id === 'views' ? Math.min(10, item.offsetWidth / 6) : 0
    const bar = id === 'tabs' || id === 'views'
    const y = item.offsetTop + (id === 'views' ? item.offsetHeight - 2 : 0)
    host.style.setProperty('--mark-x', item.offsetLeft + inset + 'px')
    host.style.setProperty('--mark-y', y + 'px')
    host.style.setProperty('--mark-w', item.offsetWidth - 2 * inset + 'px')
    host.style.setProperty('--mark-h', (bar ? 2 : item.offsetHeight) + 'px')
  }
  function sync() {
    const item = host.querySelector<HTMLElement>(selector)
    if (!item) {
      host.removeAttribute('data-marker')
      previous = -1
      return
    }
    host.setAttribute('data-marker', '')
    measure()
    const index = Array.from(host.children).indexOf(item.closest('.step-row') ?? item)
    if (previous !== -1 && index !== previous) {
      change?.(Math.sign(index - previous))
      if (id === 'tabs' || id === 'views') {
        const left = item.offsetLeft, end = left + item.offsetWidth - host.clientWidth
        const target = Math.min(left, Math.max(end, host.scrollLeft))
        if (target !== host.scrollLeft) host.scrollTo({ left: target, behavior: reduced.matches ? 'instant' : 'smooth' })
      }
    }
    previous = index
  }
  function watchLayout() {
    resize.disconnect()
    resize.observe(host)
    for (const child of host.children) resize.observe(child)
    sync()
  }
  watchLayout()
  new MutationObserver(watchLayout).observe(host, { childList: true })
  new MutationObserver(sync).observe(host, { attributes: true, attributeFilter: ['aria-pressed'], subtree: true })
}

follow('files', '.file.active')
follow('tabs', '[aria-pressed=true]', direction => {
  // The editor, line numbers and syntax layer always stay on the same pixels.
  enter(byId('codebox'))
  enter(byId('language'), 8 * direction)
})
follow('views', '[aria-pressed=true]', direction => enter(byId('results'), 14 * direction))
follow('steps', '.step.current', direction => enter(byId('stageinfo'), 0, 10 * direction))

const statusTag = byId('progress')
let phase = statusTag.dataset.state
new MutationObserver(() => {
  if (phase === statusTag.dataset.state) return
  phase = statusTag.dataset.state
  enter(statusTag, 0, -5)
}).observe(statusTag, { attributes: true, attributeFilter: ['data-state'] })

// Native dialogs handle focus and escape. Cross-fade when a second view replaces the first.
const dialog = byId('modal') as HTMLDialogElement
const body = byId('modalbody')
const dialogChanges = new MutationObserver(records => {
  if (dialog.open && !records.some(record => record.attributeName === 'open')) enter(body, 0, 6)
})
dialogChanges.observe(dialog, { attributes: true, attributeFilter: ['open'] })
dialogChanges.observe(body, { childList: true })

// Measure just before Expand or Escape, then animate from those bounds to the new layout.
const panel = document.querySelector<HTMLElement>('.editorpanel')!
function resizeEditor() {
  if (reduced.matches) return
  const expanded = panel.classList.contains('expanded')
  const before = panel.getBoundingClientRect()
  requestAnimationFrame(() => {
    if (expanded === panel.classList.contains('expanded')) return
    effects.get(panel)?.cancel()
    const after = panel.getBoundingClientRect()
    const dx = before.left - after.left, dy = before.top - after.top
    const scale = before.width / after.width + ',' + before.height / after.height
    animate(panel, [
      { transformOrigin: '0 0', transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + scale + ')' },
      { transformOrigin: '0 0', transform: 'none' },
    ], 300)
  })
}
byId('expand').addEventListener('click', resizeEditor, true)
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && panel.classList.contains('expanded')) resizeEditor()
}, true)
