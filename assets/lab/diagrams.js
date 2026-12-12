import { cells, conducting, pins } from './circuit.js'

const mint = '#51efd0',
  sky = '#88b8ff',
  gray = '#839ab0',
  white = '#edf6ff',
  ink = '#091421',
  gold = '#ffca77',
  violet = '#c2a1ff',
  coral = '#ff967c'
const color = (value) => (value ? mint : gray)
const path = (d, c = gray, w = 2, fill = 'none', extra = '') =>
  `<path d="${d}" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" fill="${fill}" ${extra}/>`
const circle = (x, y, r, c, stroke = 'none', w = 1) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${stroke}" stroke-width="${w}"/>`
const box = (x, y, w, h, c, r = 3, stroke = 'none') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" stroke="${stroke}"/>`
const label = (x, y, s, c = white, f = 15, anchor = 'middle') =>
  `<text x="${x}" y="${y}" fill="${c}" font-size="${f}" text-anchor="${anchor}">${s}</text>`
const svg = (w, h, alt, items) =>
  `<svg class="drawing" viewBox="0 0 ${w} ${h}" role="img" aria-label="${alt}">${items}</svg>`
const lines = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('')

export function gates(n) {
  let g = path('M54 48H186 M110 48V152H184', color(n.A), 3) + circle(110, 48, 4, color(n.A))
  g += path('M54 178H184 M148 178V74H186', color(n.B), 3) + circle(148, 178, 4, color(n.B))
  g += path(
    'M184 23 Q215 61 184 99 M194 23 Q225 61 194 99 Q259 99 285 61 Q259 23 194 23Z',
    sky,
    2,
    '#172c48',
  )
  g += path('M184 128H244 A37 37 0 0 1 244 202H184Z', sky, 2, '#172c48')
  g += label(239, 66, 'XOR') + label(232, 170, 'AND')
  ;[
    ['A', 48],
    ['B', 178],
    ['SUM', 61],
    ['CARRY', 165],
  ].forEach(([key, y], i) => {
    const x = i < 2 ? 30 : 419
    if (i > 1) g += path('M' + (i === 2 ? 285 : 281) + ' ' + y + 'H395', color(n[key]), 3)
    g +=
      box(x - 23, y - 18, 46, 36, n[key] ? '#133e3a' : '#172535', 8, color(n[key])) +
      label(x, y + 6, n[key], color(n[key]), 19)
    g += i < 2 ? label(x, y - 26, key) : label(337, y - 10, key, white, 16)
  })
  return svg(452, 220, `A ${n.A}, B ${n.B}. XOR gives SUM ${n.SUM}. AND gives CARRY ${n.CARRY}.`, g)
}

export function transistor(cell, n) {
  const { devices, out, b } = cell
  let s =
    path('M112 26H352', mint, 4) +
    label(75, 32, 'VDD', mint, 17) +
    path('M112 304H352', gray, 4) +
    label(75, 310, 'GND', gray, 17) +
    path('M232 146H403', color(n[out]), 3) +
    circle(232, 146, 4, color(n[out])) +
    label(399, 134, out + ' = ' + n[out], color(n[out]), 17, 'end')
  if (b) s += path('M153 118V146H307V118', color(n[out]), 3)
  const draw = (i, x, y, top, bottom, right = false) => {
    const d = devices[i],
      on = conducting(d, n),
      dir = right ? 1 : -1
    const gate = x + dir * 14,
      outer = x + dir * 68
    let f = path(
      `M${x} ${top}V${y - 18}H${x + dir * 6} M${x} ${bottom}V${y + 18}H${x + dir * 6}`,
      gray,
      2.6,
    )
    f += path(
      `M${x + dir * 6} ${y - 18}v36`,
      on ? mint : '#627387',
      5,
      'none',
      on ? '' : 'stroke-dasharray="4 6"',
    )
    f += path(
      `M${gate} ${y - 20}v40 M${outer} ${y}H${gate + dir * (d.type === 'p' ? 10 : 0)}`,
      color(n[d.gate]),
      2.8,
    )
    if (d.type === 'p') f += circle(gate + dir * 5, y, 5, ink, color(n[d.gate]), 2)
    f += label(outer + dir * 6, y + 5, d.gate + '=' + n[d.gate], white, 16, right ? 'start' : 'end')
    f += label(
      x - dir * 13,
      y + 5,
      (d.type === 'p' ? 'P' : 'N') + ' · ' + (on ? 'on' : 'off'),
      on ? mint : gray,
      14,
      right ? 'end' : 'start',
    )
    return f
  }
  s += draw(0, b ? 153 : 232, 73, 26, b ? 118 : 146)
  if (b) s += draw(2, 307, 73, 26, 118, true)
  s += draw(1, 232, b ? 188 : 225, 146, b ? 225 : 304)
  if (b) s += draw(3, 232, 263, 225, 304)
  return svg(
    464,
    329,
    cell.name +
      ' CMOS network. ' +
      devices
        .map((d) => d.type + 'MOS ' + d.gate + ' ' + (conducting(d, n) ? 'on' : 'off'))
        .join(', '),
    s,
  )
}

// Cells are shown as abutted source/drain regions. Matching labels join on upper levels.
export function layout(cell, level, width) {
  const { a, b, out } = cell,
    gates = b ? [158, 344] : [251],
    x = b ? [74, 251, 428] : [100, 402]
  let s =
    box(16, 23, 470, 132, '#32314d', 8, '#59587a') + label(30, 43, 'n-well', violet, 14, 'start')
  s += box(16, 173, 470, 120, '#192f43', 8, '#34516c') + label(471, 193, 'p-body', sky, 14, 'end')
  s += box(46, 74, 410, 52, '#8d5264') + box(46, 209, 410, 52, '#235d73')
  if (level >= 1)
    gates.forEach((gx, i) => {
      const w = width / 16
      s +=
        box(gx - w / 2, 48, w, 230, i ? gold : mint, 2) +
        label(gx, 38, i ? b : a, i ? gold : mint, 17)
      if (level === 2)
        s +=
          box(gx - 7, 158, 14, 14, ink, 1, white) + label(gx - 16, 170, i ? b : a, white, 15, 'end')
    })
  const top = b ? ['VDD', out, 'VDD'] : ['VDD', out],
    low = b ? [out, 'shared', 'GND'] : [out, 'GND']
  if (level === 2) {
    const outputX = b ? 251 : 402
    s += path(`M${outputX} 100V138 H${x[0]}V235`, white, 4)
    if (b) s += path('M74 100V58H428V100', white, 4)
    ;[top, low].forEach((row, j) =>
      row.forEach((net, i) => {
        const y = j ? 235 : 100
        if (net !== 'shared') s += box(x[i] - 7, y - 7, 14, 14, ink, 1, white)
        const offset =
          !j && net === out ? (b ? 33 : -38) : i === 0 ? 16 : i === row.length - 1 ? -16 : 0
        s += label(x[i] + offset, y + (net === 'shared' ? 5 : 22), net, white, 14)
      }),
    )
  } else if (level === 0)
    s += label(251, 106, 'pMOS active', white, 16) + label(251, 241, 'nMOS active', white, 16)
  return svg(
    502,
    306,
    cell.name +
      ' top view, ' +
      [a, b].filter(Boolean).join(' and ') +
      ' gate lines. ' +
      top.join(' to ') +
      '. ' +
      low.join(' to '),
    s,
  )
}

export function mask(width) {
  let s =
    box(20, 44, 460, 130, '#8dacc2', 6, white) +
    label(20, 25, 'GATE RETICLE   /   4×', sky, 15, 'start')
  cells.forEach(({ name, a, b }, i) => {
    const x = 32 + i * 90
    s += label(x + 37, 67, name, ink)
    ;[a, b].filter(Boolean).forEach((key, k) => {
      const cx = x + (b ? 17 + k * 40 : 37)
      s +=
        box(cx - width / 88, 78, width / 44, 63, ink, 0, i || k ? 'none' : mint) +
        label(cx, 163, key, ink, 14)
    })
  })
  s += path('M49 179V206H222V231 M216 225L222 231L228 225', mint, 2)
  s += label(472, 209, width + ' nm   ÷   4', gold, 16, 'end')
  s += box(75, 246, 350, 24, '#245973', 1) + box(222 - width / 32, 235, width / 16, 46, mint, 1)
  s += label(250, 304, 'U1 · A     /     ' + width / 4 + ' nm ideal image', white, 16)
  return svg(
    500,
    317,
    'Nine opaque gate lines in five cells, highlighting the A input of U1. Ideal reduced width ' +
      width / 4 +
      ' nm.',
    s,
  )
}

const sequence = [
  'isolate',
  'films',
  'coat',
  'scan',
  'develop',
  'etch',
  'implant',
  'contact',
  'cmp',
  'protect',
  'inspect',
]
export function section(id, width) {
  const i = sequence.indexOf(id)
  let s = ''
  if (i < 0) {
    const rough = id === 'slice'
    s += label(
      210,
      26,
      id === 'pull' ? 'SINGLE CRYSTAL' : rough ? 'AS CUT' : 'UNPATTERNED SURFACE',
      sky,
      16,
    )
    const edge = rough
      ? lines(34, (k) => 'L' + (12 + k * 12) + ' ' + (84 + [1, 6, 3, 8, 0][k % 5]))
      : 'H408'
    s += path('M12 84 ' + edge + 'V167H12Z', '#6898c4', 2, '#254563')
    if (id === 'pull')
      s += lines(9, (k) => lines(3, (j) => circle(50 + 40 * k, 101 + 24 * j, 5, sky)))
    else s += label(210, 130, 'p-type silicon', white, 18)
    s += label(210, 200, 'No devices or wiring', mint, 17)
    return svg(420, 218, 'Blank silicon, no physical circuit', s)
  }
  const w = width / 12
  s += box(8, 125, 404, 71, '#274862', 1) + box(218, 125, 178, 57, '#644969', 1)
  s += label(112, 176, 'p-body', white, 17) + label(306, 176, 'n-well', white, 17)
  ;[9, 201, 393].forEach((x) => (s += box(x, 125, 18, 41, '#a3c4db', 0)))
  ;[113, 306].forEach((x, j) => {
    const left = x - 86,
      right = x + 86
    if (i >= 1) s += box(left, 119, 172, 6, '#c1daf1', 0)
    if (i >= 1 && i < 5) s += box(left, 96, 172, 23, gold, 0)
    if (i >= 5) s += box(x - w / 2, 96, w, 23, gold, 0)
    if (i === 2 || i === 3) s += box(left, 74, 172, 22, i === 2 ? violet : '#8156bc', 0)
    if (i === 3 || i === 4) s += box(x - w / 2, 74, w, 22, violet, 0)
    if (i >= 6)
      for (const side of [-1, 1]) {
        const lx = x + side * (43 + w / 4)
        s += box(side < 0 ? left : x + w / 2, 125, 86 - w / 2, 25, j ? coral : sky, 0)
        s += label(lx, 144, j ? 'p+' : 'n+', ink, 16)
        if (i >= 7 && (j || side < 0))
          s += box(lx - 6, 66, 12, 59, '#c9d5e0', 0) + box(lx - 17, 53, 34, 16, '#fca865', 0)
      }
    if (i >= 7) s += box(x - 7, 68, 14, 28, '#c9d5e0', 0) + box(x - 17, 53, 34, 16, '#fca865', 0)
    if (i >= 9) s += path('M' + x + ' 52V37H210', gold, 5)
    s += label(x, 218, j ? 'pMOS site' : 'nMOS site', j ? coral : sky, 17)
  })
  if (i === 7) s += box(16, 43, 388, 12, '#fca865', 0)
  if (i >= 9) s += box(10, 20, 400, 9, sky, 0)
  if (i === 8) s += label(210, 30, 'Separate conductors', gold, 16)
  if (i <= 6)
    s += label(
      210,
      40,
      [
        'Oxide isolation',
        'Oxide + polysilicon',
        'Positive resist',
        'Latent image',
        'Resist stencil',
        'Etched gates',
        'Activated junctions',
      ][i],
      white,
      18,
    )
  return svg(
    420,
    230,
    'Paired local sections through U1 at ' +
      id +
      '. ' +
      (i >= 7 ? 'Gate contacts projected into view.' : ''),
    s,
  )
}

export function packageView(selected, stage) {
  let s = box(138, 46, 212, 232, '#1c3044', 16, '#607e99') + circle(158, 66, 6, white)
  s += path('M225 46a19 19 0 0 0 38 0', '#607e99', 2, ink)
  const bare = stage === 'dice',
    open = bare || stage === 'bond'
  if (open) s += box(174, 92, 140, 142, '#245861', 5, mint)
  else s += label(244, 150, 'HA · 01', white, 22)
  s += label(244, open ? 164 : 180, 'D19', mint, 17)
  pins.forEach((key, i) => {
    const left = i < 3,
      y = 98 + 64 * (left ? i : 5 - i),
      active = i === selected,
      c = active ? gold : gray
    s += box(left ? 95 : 350, y - 10, 43, 20, c, 2) + label(left ? 116 : 372, y + 5, i + 1, ink, 15)
    s += label(left ? 85 : 403, y + 6, key, active ? gold : white, 17, left ? 'end' : 'start')
    if (open) {
      const x = left ? 189 : 299
      s += box(x - 6, y - 6, 12, 12, gold, 1)
      if (!bare)
        s += path(
          'M' + x + ' ' + y + 'H' + (left ? 138 : 350),
          active ? gold : gray,
          active ? 4 : 2,
        )
    }
  })
  return svg(
    488,
    300,
    'Illustrative six-lead package. ' + pins.map((p, i) => i + 1 + ' ' + p).join(', '),
    s,
  )
}

// Top-view teaching breadboard. Each row of five holes is one connected strip.
// Power and ground labels denote common rails, including the switch throws.
export function board(n) {
  let s = box(2, 2, 612, 365, '#142639', 15, '#3d5369')
  s += box(24, 42, 568, 280, '#1c3147', 10) + box(276, 42, 54, 280, ink, 3)
  s += lines(13, (j) =>
    lines(4, (k) =>
      lines(5, (i) =>
        circle(44 + 127 * k + i * 21 + (k >= 2 ? 48 : 0), 62 + 20 * j, 3, '#0b1825', '#354b60'),
      ),
    ),
  )
  s += path('M77 25H569', coral, 3) + label(48, 30, 'VDD', coral, 17)
  s += path('M77 343H569', sky, 3) + label(48, 348, 'GND', sky, 17)
  s += path('M424 25V102H382', coral, 4) + path('M171 343V262H219', sky, 4)
  s += box(218, 55, 164, 254, '#08121e', 12, '#7990a6') + circle(234, 69, 5, white)
  s += path('M286 55a14 14 0 0 0 28 0', '#7990a6', 2, '#182a3f')
  s += label(300, 137, 'HA · 01', white, 18) + label(300, 224, 'D19', mint, 15)
  pins.forEach((key, i) => {
    const left = i < 3,
      y = 102 + 80 * (left ? i : 5 - i)
    s +=
      box(left ? 188 : 382, y - 11, 30, 22, '#bbccdb', 2) +
      label(left ? 203 : 397, y + 6, i + 1, ink, 16)
    s += label(left ? 230 : 370, y + 6, key, white, 17, left ? 'start' : 'end')
  })
  ;['A', 'B'].forEach((key, i) => {
    const y = 102 + 80 * i,
      v = n[key],
      c = color(v)
    s += box(28, y - 37, 118, 74, '#102030', 7, '#3c586d')
    s += label(38, y - 14, 'VDD', coral, 15, 'start') + label(38, y + 26, 'GND', sky, 15, 'start')
    s += circle(85, y - 20, 5, coral) + circle(85, y + 20, 5, sky)
    s += path('M85 ' + (y + (v ? -20 : 20)) + 'L124 ' + y + 'H188', c, 4) + circle(124, y, 6, c)
    s += label(163, y - 10, v, c, 16)
  })
  s += label(92, 258, 'A + B', white, 19) + label(92, 286, '= ' + n.CARRY + n.SUM + '₂', mint, 22)
  s += path('M565 182V343', sky, 3)
  ;['SUM', 'CARRY'].forEach((key, i) => {
    const y = i ? 262 : 182,
      on = n[key],
      c = on ? mint : gray
    s += path('M412 ' + y + 'H433l5 -9 8 18 8 -18 8 18 8 -18 5 9H497', c, 3)
    s += label(453, y - 19, 'R' + (i + 1), gray, 14)
    s += path('M537 ' + y + 'H565', sky, 3) + circle(565, y, 4, sky)
    if (on) s += circle(517, y, 29, '#51efd028') + circle(517, y, 23, '#51efd036')
    s +=
      circle(517, y, 18, on ? mint : '#26374c', c, 2) +
      circle(511, y - 6, 5, on ? white : '#41556d')
    s += label(517, y + 39, key + ' ' + n[key], c, 15)
  })
  return svg(
    616,
    370,
    `D19 on an adapter. Pin 1 A ${n.A}, pin 2 B ${n.B}, pin 3 ground, pin 4 CARRY LED ${n.CARRY}, pin 5 SUM LED ${n.SUM}, pin 6 supply.`,
    s,
  )
}

// A channel-routing illustration. Horizontal tracks and vertical drops are on
// different levels. A via is drawn only where a drop meets its assigned net.
export const signals = ['A', 'B', ...cells.map((c) => c.out)]
export function routes(net) {
  const trace = (k) => (k === net ? mint : '#476583')
  const track = (k) => 36 + signals.indexOf(k) * 28
  let s = box(6, 5, 628, 355, '#0b1725', 8, '#32485e')
  for (const k of signals) {
    const y = track(k)
    s += path('M80 ' + y + 'H566', trace(k), k === net ? 4 : 2)
    if (k === 'A' || k === 'B') s += box(60, y - 7, 20, 14, gold, 1)
    if (k === 'SUM' || k === 'CARRY') s += box(566, y - 7, 20, 14, gold, 1)
    s += label(56, y + 5, k, net === k ? mint : white, 15, 'end')
  }
  cells.forEach(({ name, a, b, out }, i) => {
    const x = 88 + i * 97,
      active = [a, b, out].includes(net)
    s += box(x, 242, 88, 82, active ? '#164043' : '#152b3d', 5, active ? mint : gray)
    s +=
      label(x + 44, 292, name, white, 16) +
      label(x + 44, 312, b ? 'NAND' : 'INV', active ? mint : gray, 14)
    ;[a, b, out].forEach((k, j) => {
      if (!k) return
      const cx = x + 14 + j * 30 - (k === 'CARRY' ? 9 : 0),
        y = track(k)
      s += path('M' + cx + ' ' + y + 'V242', trace(k), k === net ? 4 : 2)
      s += circle(cx, y, 5, trace(k), ink, 1.5)
      s += label(cx, 264, k, k === net ? mint : white, k.length > 2 ? 11 : 15)
    })
  })
  s += label(320, 348, 'Five cells · Two signal levels · Dots mark vias', gray, 15)
  return svg(640, 366, 'Signal routing for five half-adder cells, tracing ' + net, s)
}
export function probeCard(site, n, touching) {
  let s =
    box(116, 26, 176, 226, '#163b44', 10, '#569695') +
    box(164, 62, 80, 154, '#0e2637', 4, '#377e7f')
  s +=
    label(204, 128, site, white, 21) +
    label(204, 153, touching ? 'Contact' : 'Lifted', touching ? mint : gold, 15)
  pins.forEach((k, i) => {
    const left = i < 3,
      y = 66 + (left ? i : 5 - i) * 74,
      x = left ? 137 : 271
    const side = left ? -1 : 1
    s += box(x - 11, y - 11, 22, 22, gold, 1)
    const tip = x + (touching ? 0 : side * 34)
    s += path('M' + (x + side * 64) + ' ' + (y - 17) + 'L' + tip + ' ' + y, '#bdcce2', 6)
    s += circle(tip, y, 4, ink, touching ? mint : white, 2)
    s +=
      label(left ? 38 : 371, y - 10, k, white, 16) +
      label(left ? 38 : 371, y + 15, touching ? n[k] : '–', touching ? color(n[k]) : gray, 19)
  })
  return svg(
    408,
    274,
    'Probe card over ' +
      site +
      (touching ? ', making contact on all six pads.' : ', lifted away from the pads.'),
    s,
  )
}
