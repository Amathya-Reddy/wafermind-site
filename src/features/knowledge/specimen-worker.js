import { sampleModel } from './silicon.js'

self.onmessage = async ({ data: branch }) => {
  try {
    const points = await sampleModel(branch)
    self.postMessage({ branch, points }, [points.buffer])
  } catch {
    // The wheel has a static illustration for every domain.
    self.postMessage({ branch, points: null })
  }
}
