// Show the existing portrait before fetching the 3D model. The contact form loads independently.
const viewer = document.getElementById('avatar-scene')
const poster = document.getElementById('poster')

async function start() {
  // A stalled image must not indefinitely delay the interactive scene.
  await Promise.race([
    poster.decode().catch(() => {}),
    new Promise(resolve => setTimeout(resolve, 2000)),
  ])
  requestAnimationFrame(() => requestAnimationFrame(async () => {
    try {
      await import('./avatar.js?v=star1')
    } catch {
      // The portrait and contact links remain available even if a module fails.
      viewer.dataset.mode = 'poster'
    }
  }))
}

if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) {
      observer.disconnect()
      start()
    }
  })
  observer.observe(viewer)
} else start()
