const pad = (n) => String(n).padStart(2, '0')
const names = ['Devices', 'Interconnect', 'Pins and labels', 'Boundary']
const group = (i) => (i < 5 ? 0 : i < 14 ? 1 : i < 22 ? 2 : 3)
// A continuous path on the same coordinate grid as the level buttons.
// The vertical curves turn outside the labels, even when a title wraps.
export function road(layers) {
  const pos = layers.map(({ i }) => {
    const row = Math.floor(i / 3),
      col = i % 3,
      forward = row % 2 === 0
    return { x: (forward ? col : 2 - col) * 32 + 18, y: 55 + row * 138 + (col === 1 ? -13 : 9) }
  })
  const edges = pos.slice(1).map(({ x, y }, j) => {
    const a = pos[j]
    const sign = x < 50 ? -1 : 1
    return x === a.x
      ? 'M' +
          x +
          ' ' +
          a.y +
          ' C' +
          (x + 20 * sign) +
          ' ' +
          (a.y + 12) +
          ' ' +
          (x + 20 * sign) +
          ' ' +
          (y - 16) +
          ' ' +
          x +
          ' ' +
          y
      : 'M' +
          a.x +
          ' ' +
          a.y +
          ' C' +
          (a.x * 0.45 + x * 0.55) +
          ' ' +
          a.y +
          ' ' +
          (a.x * 0.55 + x * 0.45) +
          ' ' +
          y +
          ' ' +
          x +
          ' ' +
          y
  })
  const height = pos.at(-1).y + 99
  const path = edges.join(' ')
  return (
    '<div class="terrain" style="height:' +
    height +
    'px"><svg aria-hidden="true" class="road" viewBox="0 0 100 ' +
    height +
    '" preserveAspectRatio="none">' +
    '<path class="ridge" d="' +
    path +
    '"/><path class="lane" d="' +
    path +
    '"/><path class="dots" d="' +
    path +
    '"/>' +
    edges.map((d) => '<path class="won" d="' + d + '"/>').join('') +
    '</svg>' +
    layers
      .map((l, i) => {
        const label = pad(i + 1) + ' ' + l.title + ' · ' + l.key
        return (
          '<button class="stone" data-i="' +
          i +
          '" style="left:' +
          pos[i].x +
          '%;top:' +
          pos[i].y +
          'px;--tone:' +
          l.color +
          '" aria-label="' +
          label +
          '" title="' +
          names[group(i)] +
          ' · ' +
          label +
          '">' +
          '<span class="token"><b>' +
          pad(i + 1) +
          '</b></span><span class="name">' +
          l.title +
          '</span><small>' +
          l.key +
          '</small></button>'
        )
      })
      .join('') +
    '</div>'
  )
}
export function ledger(layers) {
  return layers
    .map(
      (l, n) =>
        (group(n) !== group(n - 1) || !n ? '<div class="group">' + names[group(n)] + '</div>' : '') +
        '<div class="record" style="--tone:' +
        l.color +
        '"><input aria-label="Show ' +
        l.name +
        '" type="checkbox" value="' +
        n +
        '"><button data-open="' +
        n +
        '" title="Go to level ' +
        (n + 1) +
        '"><i></i>' +
        l.name +
        '<small>' +
        l.key +
        '</small></button><button data-solo="' +
        n +
        '" aria-label="Isolate ' +
        l.name +
        '" title="Isolate ' +
        l.name +
        '">◉</button></div>',
    )
    .join('')
}
