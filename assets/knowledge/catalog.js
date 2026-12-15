import { atlas as original } from '../atlas-data.js?v=2'
import { domains as definitions } from './domains.js'
import { groups, additions } from './concepts.js'
import { connections, direct } from './links.js'

// The journey, its badge and its synced flags still use the eleven exhibit IDs.
// The learning hierarchy is a projection, never a rewrite of the tour data.
export const legacy = new Map()
function collect(item, branch) {
  legacy.set(item.id, { ...item, branch })
  item.children?.forEach((child) => collect(child, branch || child.id))
}
collect(original)

const moves = {
  'bandgap-carriers': 'physics',
  'physical-design': 'implementation-signoff',
  'risc-v': 'computer-architecture',
}
const aliases = {
  'amd-cpu': 'amd-gpu',
  'amd-adaptive': 'amd-gpu',
  'tsmc-packaging': 'tsmc',
  'ase-packaging': 'ase',
  'amkor-packaging': 'amkor',
  'cg-semi-india': 'cg-semi',
  cadence: 'eda-cadence',
  synopsys: 'eda-synopsys',
  rram: 'reram',
}
const terms = {
  reram: 'RRAM resistive RAM resistive switching',
  hbm: 'HBM',
  'nanosheet-gaa': 'GAA FET gate all around',
  'scan-atpg': 'scan testing',
  'memory-bist': 'BIST built in self test',
  'wafer-sort': 'wafer probing',
  'functional-simulation': 'RTL simulation functional verification',
  'thermal-oxidation': 'oxidation',
  'compound-wafers': 'compound semiconductors',
  'spice-analog': 'circuit simulation',
  'foundry-design-kits': 'semiconductor IP',
  'device-fundamentals': 'semiconductor devices',
  tddb: 'TDDB time dependent dielectric breakdown',
  'wire-electromigration': 'EM',
  'tcad-simulation': 'TCAD Sentaurus Silvaco',
  'process-control': 'manufacturing',
  'emerging-nvm': 'non-volatile memory',
  'digital-logic': 'digital design',
  sta: 'STA',
  cim: 'RRAM compute in memory',
  'silicon-wafers': 'wafer preparation',
  'process-spc': 'statistical process control',
}

export const domains = definitions.map((d) => ({
  ...d,
  kind: 'domain',
  domain: d.id,
  children: [],
  count: 0,
}))
export const tree = { ...original, kind: 'root', children: domains }
export const records = new Map([[tree.id, tree]])
export const exhibits = new Map()
export const resolve = (id) => records.get(aliases[id] || id) || exhibits.get(id)
export const domainOf = (item) => records.get(item.domain)
export function trail(item) {
  const path = []
  while (item && item !== tree) {
    path.unshift(item)
    item = records.get(item.parent)
  }
  return path
}

const extra = new Map()
for (const [parent, children] of Object.entries(additions)) {
  for (const [id, name, summary, reading] of children) {
    extra.set(id, { id, name, summary, reading, parent })
  }
}

function attach(id, parent, domain, group) {
  const source = legacy.get(id) || extra.get(id) || { id, name: groups[id][0], summary: groups[id][1] }
  if (records.has(id)) throw new Error('Duplicate Atlas topic ' + id)
  const item = {
    ...source,
    parent: parent.id,
    domain: domain.id,
    group,
    kind: id === group ? 'group' : 'topic',
    children: [],
    references: [],
    terms: terms[id] || '',
    facets: [],
    model: source.branch || domain.branches[0],
  }
  records.set(id, item)
  parent.children.push(item)
  if (item.kind === 'topic') domain.count++
  const children = [
    ...(source.children || []).map((c) => c.id).filter((key) => !moves[key]),
    ...Object.keys(moves).filter((key) => moves[key] === id),
    ...[...extra.values()].filter((x) => x.parent === id).map((x) => x.id),
  ]
  for (const key of children) {
    if (aliases[key]) item.references.push(key)
    else attach(key, item, domain, group)
  }
}

for (const domain of domains) {
  records.set(domain.id, domain)
  domain.model = domain.branches[0]
  for (const key of domain.branches) exhibits.set(key, domain)
  for (const group of domain.groups) attach(group, domain, domain, group)
}

// A supplier can play several roles. All original descriptions and links live
// together, while the source categories keep a navigable reference.
for (const item of records.values()) {
  for (const key of item.references || []) {
    resolve(key).facets.push({ ...legacy.get(key), context: item.id })
  }
}
for (const item of records.values()) {
  if (item.kind === 'root') continue
  const ids =
    item.kind === 'domain'
      ? item.groups.flatMap((key) => connections[key])
      : [...(direct[item.id] || []), ...connections[item.group]]
  const targets = [...new Set(ids.map(resolve))].filter((other) => other && other.domain !== item.domain)
  item.related = targets.map((other) => other.id)
}

export function search(value) {
  const norm = (s) =>
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
  const q = norm(value)
  if (!q) return domains
  const parts = q.split(' ')
  const hits = []
  for (const item of records.values()) {
    if (item === tree) continue
    const name = norm(item.name),
      key = norm(item.id)
    const keywords = norm(item.terms || '')
    const haystack = norm(
      [
        key,
        name,
        keywords,
        item.summary,
        ...trail(item).map((a) => a.name),
        ...(item.facets || []).map((f) => f.summary),
        ...(item.tools || []),
      ].join(' '),
    )
    if (parts.every((s) => haystack.includes(s))) {
      const score =
        name === q || key === q || keywords.split(' ')[0] === q
          ? 5
          : name.startsWith(q)
            ? 4
            : name.includes(q)
              ? 3
              : keywords.includes(q)
                ? 2
                : 1
      hits.push({ item, score })
    }
  }
  return hits.sort((a, b) => b.score - a.score).map((hit) => hit.item)
}
