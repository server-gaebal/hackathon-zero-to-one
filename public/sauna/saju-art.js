// Two 1254px sheets. Each stem has four portraits, spring through winter.
// The rows have slightly different baselines, so center each crop separately.
const rowCenters = [145, 390, 630, 871, 1119, 154, 398, 638, 865, 1109]
const columnCenters = [157, 470, 784, 1097]

function portrait({ stem, season }) {
  const sheet = stem < 5 ? 1 : 2
  const left = columnCenters[season] - 116
  const top = rowCenters[stem] - 116
  return `<svg viewBox="${left} ${top} 232 232" overflow="hidden">
    <image href="/sauna/omen-${sheet}.webp" width="1254" height="1254"/>
  </svg>`
}

export function picture(me, them) {
  return `<span class="omen" aria-hidden="true">${portrait(me)}${them ? portrait(them) : ''}</span>`
}
