import type { CSSProperties } from 'react'
import { stages, type Stage } from '../../features/build/stages'
import { icon } from '../../features/build/views.js'

export interface StepListProps {
  target: Stage
  selected: Stage
  plan: readonly Stage[]
  pending: boolean
  submitting: boolean
  state?: { stages?: Partial<Record<Stage, { status: string }>> } | null
  run: (stage: Stage) => void
  configured?: readonly Stage[]
  invalid?: readonly Stage[]
  inspect: (stage: Stage) => void
}

export default function StepList({ selected, target, plan, state, inspect, pending, run, configured, invalid }: StepListProps) {
  return stages.map(([key, title], index) => {
    const planned = plan.includes(key)
    const status = invalid?.includes(key) ? 'requires rebuild' : state?.stages?.[key]?.status || (pending && planned ? 'pending' : configured?.includes(key) ? 'configured' : 'pending')
    const className = ['step', planned && 'planned', selected === key && 'current', target === key && 'targeted',
      status.replace(' ', '-')].filter(Boolean).join(' ')
    const glyph = ['completed', 'reused'].includes(status) ? icon('check') : status === 'failed' ? icon('x') :
      status === 'warning' ? '!' : String(index + 1).padStart(2, '0')
    const description = title + ' · ' + status
    return <div key={key} className="step-row" style={{ '--step-delay': (index * 24) + 'ms' } as CSSProperties}>
      <button type="button" className={className} data-step={key} aria-pressed={selected === key} title={description} aria-label={description}
        onClick={() => inspect(key)}>
        <span className="node" dangerouslySetInnerHTML={{ __html: glyph }} />{title}
      </button>
      <button type="button" data-play={key} disabled={pending} className="step-play" title={'Run '+title} aria-label={'Run '+title}
        onClick={() => run(key)} dangerouslySetInnerHTML={{ __html:icon('play') }} />
    </div>
  })
}
