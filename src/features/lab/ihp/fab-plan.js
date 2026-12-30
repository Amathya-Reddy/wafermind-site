// Teaching floor plan. Distances are in scene units, with one common wafer
// diameter. The carrier guideway has two straights and two tangent half turns.
import { mix } from '../render.js'
const applied = 'https://www.appliedmaterials.com/in/en/product-library/'
const tel = 'https://www.tel.com/product/lithius.html'
const intel = 'https://www.intel.com/content/dam/doc/reference-guide/irc-fab-equipment-list.pdf'
export const references = {
  coat: ['Coat', 'TEL CLEAN TRACK LITHIUS', tel],
  expose: [
    'Expose',
    'ASML TWINSCAN XT:860N',
    'https://www.asml.com/en/products/duv-lithography-systems/twinscan-xt860n',
  ],
  develop: ['Develop', 'TEL CLEAN TRACK LITHIUS', tel],
  etch: ['Etch', 'Applied Centura Etch', applied + 'centura-etch.html'],
  strip: ['Strip', 'Mattson Aspen II', 'https://www.fabsurplus.com/sdicatalog/salesItemDetails.do?id=31404'],
  film: ['CVD', 'Applied Producer CVD', applied + 'producer-cvd.html'],
  polish: ['Polish', 'Applied Mirra CMP', applied + 'mirra-cmp-200mm.html'],
  fill: [
    'Fill',
    'Applied Centura WxZ',
    'https://www.fabsurplus.com/sdicatalog/salesItemDetails.do?id=117024',
  ],
  heat: ['Heat', 'Applied Centura Radiance', intel],
  beam: [
    'Implant',
    'Axcelis Purion H200',
    'https://www.axcelis.com/wp-content/uploads/2023/01/Introducing_the_PurionH200_Single_Wafer_High_Current_Implanter.pdf',
  ],
  sputter: ['PVD', 'Applied Endura PVD', applied + 'endura-pvd.html'],
  align: [
    'Align',
    'KLA Archer 10',
    'https://www.classoneequipment.com/KLA-Tencor-Archer-10-Overlay-Registration-Measurement-System',
  ],
  inspect: ['Inspect', 'KLA 2139', intel],
  stock: ['Stocker', 'Carrier storage'],
}
export const portZ = 15.2,
  bend = 12,
  half = 54
const turn = Math.PI * bend
const across = 2 * half + turn
export const lap = 2 * across
export const bays = Object.keys(references).map((tool, i) => {
  const sign = i < 7 ? 1 : -1
  const x = 15 * ((i % 7) - 3) * sign
  return {
    tool,
    x,
    z: -sign * (portZ + bend),
    sign,
    yaw: i < 7 ? 0 : -Math.PI,
    id: (i < 7 ? 'A' : 'B') + '0' + ((i % 7) + 1),
    distance: (i < 7 ? 0 : across) + half + x * sign,
  }
})
export const bayOf = Object.fromEntries(bays.map((b) => [b.tool, b]))
export function rail(distance) {
  const side = Math.floor(distance / across)
  const d = distance - side * across
  const sign = side % 2 ? -1 : 1
  const a = Math.max(0, d - 2 * half) / bend
  return {
    x: sign * (Math.min(half, d - half) + bend * Math.sin(a)),
    z: -sign * bend * Math.cos(a),
    yaw: -side * Math.PI - a,
  }
}
export function path({ from, to }) {
  const start = bayOf[from?.tool ?? 'stock'].distance
  const delta = bayOf[to?.tool ?? 'stock'].distance - start
  return { start, span: delta - Math.round(delta / lap) * lap }
}
// Only extend the rail cruise. The wafer handoffs retain their actual
// timings, including the interlocks. One clock drives camera and payload.
export function transportClock({ shot, t }) {
  const { from, to } = shot.route
  const seconds = t * shot.duration
  if (!from)
    return seconds < 8
      ? mix(0.42, 0.58, Math.max(0, (seconds - 3) / 5))
      : mix(0.58, 1, (seconds - 8) / (shot.duration - 8))
  if (!to) return seconds < 7 ? (seconds * 0.42) / 7 : mix(0.42, 0.58, (seconds - 7) / (shot.duration - 7))
  const extra = shot.cruise ?? 0
  const length = shot.duration - extra,
    side = 0.42 * length
  if (seconds <= side) return seconds / length
  if (seconds >= shot.duration - side) return 1 - (shot.duration - seconds) / length
  return mix(0.42, 0.58, (seconds - side) / (shot.duration - 2 * side))
}
