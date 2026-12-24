// A small picture of the reading: the day stem is the subject, the birth season is the weather.
const seasons = [
  { sky: '#fbdfdf', hill: '#f2bfc2', ground: '#b5cc95', leaf: '#8fb86d', bit: '#ee7f98' },
  { sky: '#bfe4e8', hill: '#8fcab6', ground: '#69aa7e', leaf: '#3f8a5c', bit: '#fff3b8' },
  { sky: '#f9d6a4', hill: '#e9aa6c', ground: '#c47a43', leaf: '#cf5a2c', bit: '#b9431f' },
  { sky: '#c8d6eb', hill: '#a9bcda', ground: '#f3f7fc', leaf: '#7f9a93', bit: '#ffffff' },
]
const night = { sky: '#393963', hill: '#4b4a7a' }
const circle = (x, y, r, fill, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${more}/>`
const path = (d, fill, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`
const glow = (y, r) => circle(0, y, r * 1.7, '#ffd98a', 'opacity=".2"') + circle(0, y, r, '#ffd98a', 'opacity=".35"')

// Every subject stands on (0, 0) and grows upwards.
const subjects = [
  (s, winter) =>
    path('M-6 2L-4-44H4L6 2z', '#7d4c33') +
    circle(-20, -52, 19, s.leaf) + circle(20, -52, 19, s.leaf) + circle(0, -70, 23, s.leaf) +
    (winter ? path('M-21-76Q0-104 21-76Q8-84 0-77Q-10-85-21-76z', '#fff') : ''),
  () =>
    `<path d="M0 2Q-5-22 0-46" stroke="#4d8a52" stroke-width="4" fill="none" stroke-linecap="round"/>` +
    path('M-2-16Q-22-32-26-16Q-14-8-2-16z', '#5f9d5d') +
    [0, 72, 144, 216, 288].map((a) => `<ellipse cy="-62" rx="8.5" ry="13" fill="#fff" stroke="#efb3bf" transform="rotate(${a} 0 -50)"/>`).join('') +
    circle(0, -50, 8, '#f3ab32'),
  () => glow(-62, 34) + circle(0, -62, 25, '#f58b3a'),
  () => glow(-60, 25) + path('M-12 2V-38Q0-43 12-38V2z', '#fff3dc') + path('M0-76Q17-55 0-42Q-17-55 0-76z', '#f8973b') + path('M0-61Q7-51 0-45Q-7-51 0-61z', '#fff0b0'),
  (s, winter) =>
    path('M-76 4L-22-62L6-30L28-50L78 4z', winter ? '#7d8fae' : s.leaf) +
    path('M-22-62L-38-42L-27-46L-20-38L-10-47z', winter ? '#fff' : '#ffffff70'),
  (s, winter) =>
    path('M-70 6Q0-30 70 6z', winter ? '#e3ebf5' : '#8d5a3b') +
    `<path d="M-46 0Q-28-9-20-13M-12 1Q-6-9-4-15M46 0Q28-9 20-13" stroke="${winter ? '#b9c7dc' : '#6d422a'}" stroke-width="3" fill="none" stroke-linecap="round"/>` +
    `<path d="M4-13V-34" stroke="#4d8a52" stroke-width="4" stroke-linecap="round"/>` +
    path('M4-32Q-14-46-16-30Q-6-24 4-32zM4-32Q22-46 24-30Q14-24 4-32z', '#6cab5f'),
  (s, winter) =>
    path('M-50 4Q-52-30-26-42Q4-60 32-38Q54-22 48 4z', '#a39a92') +
    path('M-50 4Q-52-16-42-28Q-34-6 4-4T48 4z', '#8a817b') +
    path('M-26-42Q4-60 32-38Q14-42 2-30Q-10-40-26-42z', winter ? '#fff' : '#bdb5ac') +
    (winter
      ? ''
      : [[-20, -22], [10, -20], [26, -30]].map(([x, y]) => s.leaf === '#cf5a2c' ? `<ellipse cx="${x}" cy="${y - 8}" rx="6" ry="3.4" fill="${s.leaf}" transform="rotate(${x} ${x} ${y - 8})"/>` : path(`M${x} ${y - 9}q6 9 0 12q-6-3 0-12z`, '#dff4fa')).join('')) +
    `<path d="M-58 5Q-58-7-64-13M-56 5Q-54-9-50-15M54 5Q54-7 49-12M56 5Q59-8 65-13" stroke="${winter ? '#c2cfe2' : s.leaf}" stroke-width="3.4" fill="none" stroke-linecap="round"/>`,
  () => glow(-42, 30) + path('M-28-52L-14-68H14L28-52L0-14z', '#86cfe0') + path('M-28-52H28L0-14z', '#5fb0cb') + path('M-10-52L0-68L10-52L0-14z', '#c9eff6'),
  () =>
    path('M-400 -22Q-380 -32 -360 -22T-320 -22T-280 -22T-240 -22T-200 -22T-160 -22T-120 -22T-80 -22T-40 -22T0 -22T40 -22T80 -22T120 -22T160 -22T200 -22T240 -22T280 -22T320 -22T360 -22T400 -22V30H-400z', '#5b9fc0') +
    path('M-400 -6Q-380 -16 -360 -6T-320 -6T-280 -6T-240 -6T-200 -6T-160 -6T-120 -6T-80 -6T-40 -6T0 -6T40 -6T80 -6T120 -6T160 -6T200 -6T240 -6T280 -6T320 -6T360 -6T400 -6V30H-400z', '#3b7fa6'),
  (s, winter) =>
    circle(-20, -72, 15, '#fff') + circle(2, -80, 20, '#fff') + circle(24, -71, 14, '#fff') + `<rect x="-34" y="-74" width="72" height="17" rx="8.5" fill="#fff"/>` +
    [[-22, -40], [0, -30], [22, -42], [-10, -14], [14, -12]].map(([x, y]) => winter ? circle(x, y, 3.5, '#fff') : path(`M${x} ${y - 9}q6 9 0 12q-6-3 0-12z`, '#4f94bd')).join(''),
]

export function picture(me, them) {
  const both = them ? [me, them] : [me]
  const s = seasons[me.season]
  // A candle and a jewel only show their light in the dark.
  const dark = both.some(({ stem }) => stem === 3 || stem === 7)
  const { sky, hill } = dark ? night : s
  const falling = [[24, 18], [68, 46], [112, 14], [206, 22], [250, 50], [296, 20], [40, 74], [284, 82], [-30, 34], [-74, 70], [-108, 20], [350, 40], [392, 76], [430, 24]]
  const sea = both.filter(({ stem }) => stem === 8)
  const rest = both.filter(({ stem }) => stem !== 8)
  const place = (one, x) => `<g transform="translate(${x} 118)">${subjects[one.stem](seasons[one.season], one.season === 3)}</g>`
  const spot = (one) => (rest.length > 1 ? 160 + (one === me ? -62 : 62) : 160)
  // The scenery runs past the view box, so any card shape is filled without cropping the subject.
  return `<svg class="omen" viewBox="0 0 320 140" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
    <rect x="-400" y="-300" width="1120" height="440" fill="${sky}"/>
    ${path('M-400 100Q-300 58-200 96T0 100T170 92T340 90T520 92T720 88V140H-400z', hill)}
    ${path('M-400 122Q160 106 720 122V140H-400z', s.ground)}
    ${sea.length ? place(sea[0], 160) : ''}
    ${rest.map((one) => place(one, spot(one))).join('')}
    <g class="omenBits">${falling.map(([x, y], i) => circle(x, y, i % 3 ? 2.6 : 3.6, s.bit)).join('')}</g>
  </svg>`
}
