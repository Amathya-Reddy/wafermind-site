import { createElement } from 'react'
import * as symbols from '../features/lab/icons.js'

export default function Glyph({ name, size = 15, filled = false }: {
  name: keyof typeof symbols
  size?: number
  filled?: boolean
}) {
  // Only the locally bundled Lucide definitions can supply SVG elements.
  const shapes = symbols[name] as Array<[string, Record<string, string>]>
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24"
    fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.75"
    strokeLinecap="round" strokeLinejoin="round">
    {shapes.map(([tag, attrs], key) => createElement(tag, { ...attrs, key }))}
  </svg>
}
