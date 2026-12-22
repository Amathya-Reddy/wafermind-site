import { createRoot, type Root } from 'react-dom/client'
import StepList, { type StepListProps } from './StepList'

let root: Root | undefined
export function renderSteps(node: HTMLElement, props: StepListProps) {
  root ??= createRoot(node)
  root.render(<StepList {...props} />)
}
