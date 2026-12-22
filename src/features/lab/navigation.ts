export type Section = 'map' | 'flow' | 'books' | 'path'
let active: Section = 'map'
const listeners = new Set<() => void>()
export function setSection(next: Section) {
  active = next
  listeners.forEach(update => update())
}
export const currentSection = () => active
export function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
