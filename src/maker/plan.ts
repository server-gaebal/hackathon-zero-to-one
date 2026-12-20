import { art } from '../village/world'

export const seasons = { spring: '봄', summer: '여름', autumn: '가을', winter: '겨울' }
export const events = {
  classic: '기본 분수',
  valentine: '발렌타인데이',
  white: '화이트데이',
  cherry: '벚꽃 축제',
  children: '어린이날',
  summerfest: '여름 축제',
  harvest: '추석',
  halloween: '핼러윈',
  christmas: '크리스마스',
  newyear: '새해',
  birthday: '생일',
}
export type Season = keyof typeof seasons
export type Occasion = keyof typeof events
export const pieces = {
  festival: '기념 조형물',
  arch: '기념 아치',
  cabin: '산장',
  common: '시계탑',
  post: '기차역',
  xpost: '우체통',
  garden: '정원 문',
  camp: '모닥불',
  snow: '눈사람',
  rink: '빙판',
  pine: '눈 덮인 가문비',
  spruce: '전구 가문비',
  lamp: '가로등',
  bench: '벤치',
  fence: '울타리',
  sled: '썰매',
  lantern: '마음등',
  cocoa: '코코아',
}
export const grounds = {
  blank: '계절 들판',
  common: '중앙 광장',
  snowfield: '눈사람 들판',
  'camp-empty': '모닥불 광장',
  garden: '재회의 정원',
  square: '크리스마스역',
  xpost: 'X우체국',
}
export type Piece = keyof typeof pieces
export type Ground = keyof typeof grounds
export type Point = { x: number; y: number }
export type Item = Point & { kind: Piece | 'pin'; size: number; flip: boolean; label: string }
export type Plan = {
  version: 1
  season: Season
  event: Occasion
  title: string
  brief: string
  ground: Ground
  items: Item[]
  paths: Point[][]
}
export const width = 1440,
  height = 960
export const storageKey = 'winter.map-maker.v1'
export const source = (kind: Piece, plan: Pick<Plan, 'season' | 'event'>) =>
  art(
    'piece-' +
      (kind === 'arch' || kind === 'festival' ? 'event-' + plan.event : plan.season) +
      '-' +
      kind,
  )
export function pieceName(k: Piece, season: Season) {
  if (season === 'winter') return pieces[k]
  if (k === 'snow') return { spring: '토끼', summer: '곰', autumn: '여우' }[season]
  if (k === 'pine' || k === 'spruce')
    return (
      { spring: '벚나무', summer: '느티나무', autumn: '단풍나무' }[season] +
      (k === 'spruce' ? ' 장식' : '')
    )
  if (k === 'rink') return '연못'
  if (k === 'sled') return '선물 수레'
  return pieces[k]
}
export const themeName = (plan: Plan) => seasons[plan.season] + ' · ' + events[plan.event]
export const clamp = (n: number, max: number) => Math.min(max, Math.max(0, Math.round(n)))
export function item(kind: Item['kind'], x: number, y: number, size = 180, label = ''): Item {
  return { kind, x, y, size, flip: false, label }
}
export function empty(): Plan {
  return {
    version: 1,
    season: 'winter',
    event: 'classic',
    title: '새 광장',
    brief: '',
    ground: 'blank',
    items: [],
    paths: [],
  }
}
export function sample(): Plan {
  const trees = [94, 282, 464, 636, 838, 1024, 1170, 1350].map((x, i) => ({
    ...item('pine', x, 190 + (i % 3) * 30, 198 + (i % 3) * 32),
    flip: i % 2 === 1,
  }))
  return {
    ...empty(),
    title: '마을 축제 광장',
    season: 'spring',
    event: 'valentine',
    brief:
      '남쪽 입구에서 시계탑까지 길을 넓게 비워 주세요. 왼쪽은 조용한 쉼터, 오른쪽은 함께 노는 공간으로 나눠요.',
    items: [
      ...trees,
      item('cabin', 317, 368, 262),
      item('common', 721, 367, 328),
      item('spruce', 1112, 370, 305),
      item('lamp', 515, 425, 160),
      item('lamp', 921, 425, 160),
      item('bench', 233, 576, 182),
      item('camp', 377, 700, 184),
      item('rink', 1107, 717, 381),
      item('snow', 1244, 588, 149),
      item('sled', 908, 722, 142),
      item('festival', 720, 586, 192),
      item('arch', 720, 873, 220),
      item('fence', 466, 827, 174),
      item('fence', 966, 827, 174),
      item('pine', 93, 842, 281),
      item('spruce', 202, 905, 200),
      item('pine', 1355, 836, 303),
      item('pine', 1265, 932, 202),
      item('pin', 284, 461, 80, '휴식 공간'),
      item('pin', 1115, 448, 80, '놀이 공간'),
    ],
    paths: [
      [
        [725, 955],
        [718, 639],
        [720, 350],
      ],
      [
        [318, 351],
        [342, 447],
        [570, 540],
        [720, 552],
        [902, 540],
        [1090, 444],
        [1112, 359],
      ],
      [
        [351, 447],
        [382, 642],
      ],
      [
        [1087, 442],
        [1098, 581],
      ],
    ].map((path) => path.map(([x, y]) => ({ x, y }))),
  }
}
function num(v: unknown, min: number, max: number) {
  return typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max
}
function point(p: Point) {
  return p && num(p.x, 0, width) && num(p.y, 0, height)
}
function str(v: unknown, limit: number) {
  return typeof v === 'string' && v.length <= limit
}
export function parsePlan(raw: string): Plan {
  if (raw.length > 1500000) throw Error()
  const p = JSON.parse(raw) as Plan
  if (p?.version === 1) {
    p.season ??= 'winter'
    p.event ??= 'classic'
  }
  if (
    p?.version !== 1 ||
    typeof p.season !== 'string' ||
    !Object.hasOwn(seasons, p.season) ||
    typeof p.event !== 'string' ||
    !Object.hasOwn(events, p.event) ||
    !str(p.title, 40) ||
    !str(p.brief, 400) ||
    typeof p.ground !== 'string' ||
    !Object.hasOwn(grounds, p.ground) ||
    !Array.isArray(p.items) ||
    p.items.length > 200 ||
    !p.items.every(
      (i) =>
        point(i) &&
        typeof i.kind === 'string' &&
        (i.kind === 'pin' || Object.hasOwn(pieces, i.kind)) &&
        num(i.size, 60, 480) &&
        typeof i.flip === 'boolean' &&
        str(i.label, 30),
    ) ||
    !Array.isArray(p.paths) ||
    p.paths.length > 100 ||
    !p.paths.every(
      (line) => Array.isArray(line) && line.length >= 2 && line.length <= 500 && line.every(point),
    )
  )
    throw Error()
  return p
}
export function briefText(plan: Plan) {
  const lines = plan.items.map((i) => {
    const horizontal = i.x < 480 ? '왼쪽' : i.x > 960 ? '오른쪽' : '중앙'
    const vertical = i.y < 320 ? '위' : i.y > 640 ? '아래' : '가운데'
    return (
      '- ' +
      horizontal +
      ' ' +
      vertical +
      ' · ' +
      (i.kind === 'pin' ? '' : pieceName(i.kind, plan.season) + ' ') +
      i.label
    )
  })
  return [plan.title, themeName(plan), '배경 · ' + grounds[plan.ground], plan.brief, ...lines].join('\n')
}
