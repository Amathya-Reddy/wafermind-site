import { bayOf, path, rail, portZ } from './fab-plan.js'
import { chuck } from './wafer.js'
import { cos, sin, mix, ease } from '../render.js'

export function transform({ x, z, yaw }, [u, v, w], k = 1) {
  return [x + k * (u * cos(yaw) + w * sin(yaw)), v * k, z + k * (w * cos(yaw) - u * sin(yaw))]
}
export function tracking(frame, scene, camera, reduced = false) {
  const { shot, t } = frame,
    { route, tool } = shot
  const track = tool === 'track',
    cruise = scene.travelling
  const overview = camera.mode === 'room'
  const station = shot.station ?? scene.station ?? route?.to
  const home = bayOf[station.tool]
  const k = route ? 1 : 1.5 / chuck(tool, t).r
  let origin = home,
    offset = scene.exit ? -15 : 0
  if (cruise) {
    const { start, span } = path(route)
    origin = rail(start + span * scene.travel)
    offset = scene.carrier[0]
  }
  const anchor = transform(origin, [-offset, 0, cruise ? -portZ : 0])
  const placement = { x: anchor[0], z: anchor[2], yaw: origin.yaw }
  const world = (p) => transform(placement, p, k)
  const W = world(scene.tracked.p)
  const field = world(scene.tracked.field)
  const live = camera.auto && !reduced
  const focus =
    live && shot.station && camera.mode === 'follow' ? ease(t, 0, 0.245) * (1 - ease(t, 0.76, 1)) : 0
  const spin = tool === 'coat' || tool === 'develop'
  const scan = tool === 'expose' || tool === 'align' || tool === 'inspect'
  const beam = tool === 'beam',
    polish = tool === 'polish'
  const orbit = live ? Math.sin(t * Math.PI) ** 2 : 0
  const pull = shot.tool === 'load' && !overview && live ? 1 - ease(t * shot.duration, 1.23, 5.62) : 0
  const opening = overview ? 1 : pull
  const from = scene.aim ?? [0, scene.center, 0]
  const near = [
    beam ? 1.18 : polish ? 0.34 : 0,
    beam ? 3 : spin ? 2.07 : tool === 'expose' ? 2.75 : scan || polish ? 2.05 : 2.45,
    0,
  ]
  const center = world(from.map((v, i) => mix(v, near[i], focus)))
  const target = center.map((v, i) => mix(v, i === 1 ? 4.35 : 0, opening))
  const width = k * mix(scene.width, beam ? 10 : scan ? 8.74 : 8.32, focus)
  const height = k * mix(scene.height, beam ? 5.94 : scan ? 7.1 : 6.14, focus)
  const angle = origin.yaw + (scene.yaw ?? 0.65 - (beam ? 0.72 : spin ? 0.39 : 0.555) * orbit)
  const tilt = scene.pitch ?? 0.34 + (spin ? 0.391 : polish ? 0.097 : scan ? -0.125 : -0.171) * orbit
  // The local tangent can wrap through 2π. Interpolate on the circle.
  const yaw = camera.auto ? (overview ? 0.035 : mix(angle, -Math.PI + 0.035, opening)) : camera.yaw
  const pitch = camera.auto ? mix(tilt, 1.013, opening) : camera.pitch
  const active = track ? [route.from.tool, route.to.tool] : [station.tool]
  return {
    world,
    placement,
    k,
    field,
    W,
    home,
    track,
    active,
    route,
    yaw,
    pitch,
    opening,
    target,
    width: mix(width, 161, opening) / camera.zoom,
    height: mix(height, 89, opening) / camera.zoom,
    section: track || !route ? 1 : 1 - (scene.wide ?? 0),
    overview,
    cruise,
  }
}
