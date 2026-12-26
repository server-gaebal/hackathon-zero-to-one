import { analyzeChart } from './saju-detail.js'
import { birthClock } from './birth-clock.js'
import { firstYear, solarTerms } from './saju-terms.js'

// Four pillars from a solar birth date in Korean time. The reading is entertainment, so nothing
// here is stored or sent anywhere.
const stems = [...'갑을병정무기경신임계']
const branches = [...'자축인묘진사오미신유술해']
const stemElement = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4]
const branchElement = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4]
// Wood, fire, earth, metal, water: each feeds the next.
const elements = [0, 1, 2, 3, 4]
const day = 86400000
const mod = (n, size) => ((n % size) + size) % size

// Accepts 19980314 as well as 1998.03.14 and 1998-3-14.
export function readDate(text, now = new Date()) {
  const value = text.normalize('NFKC').trim()
  const parts = /^(\d{4})(\d{2})(\d{2})$/.exec(value) || /^(\d{4})\D+(\d{1,2})\D+(\d{1,2})\D*$/.exec(value)
  if (!parts) return
  const [year, month, date] = parts.slice(1).map(Number)
  const time = Date.UTC(year, month - 1, date)
  const real = new Date(time)
  if (year < 1900 || real.getUTCMonth() !== month - 1 || real.getUTCDate() !== date) return
  if (time > now.getTime() + 9 * 3600000) return
  return { year, month, date }
}

// Retain the approximate calculation only for dates outside the published table.
function sunLongitude(utc) {
  const n = (utc - Date.UTC(2000, 0, 1, 12)) / day
  const g = ((357.528 + 0.9856003 * n) * Math.PI) / 180
  return mod(280.46 + 0.9856474 * n + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g), 360)
}

const pillar = (stem, branch) => ({
  text: stems[stem] + branches[branch],
  stem,
  branch,
  elements: [stemElement[stem], branchElement[branch]],
})

// Without a birth time, noon stands in for the solar terms and the hour pillar is left out.
export function pillars(birth, time, region) {
  return birthChart(birth, time, region).chart
}

function birthChart(birth, time, region) {
  const { kst, solar } = birthClock(birth, time, region)
  const midnight = Date.UTC(birth.year, birth.month - 1, birth.date)
  const instant = new Date(midnight + Math.round(kst * 60000))
  const year = instant.getUTCFullYear()
  const month = instant.getUTCMonth() + 1
  const date = instant.getUTCDate()
  const hour = instant.getUTCHours()
  const minute = instant.getUTCMinutes()
  const boundary = solarTerms[year - firstYear]?.[month - 1]
  let solarYear, term, interval
  if (boundary !== undefined) {
    // At the exact KST minute of the solar term the new month begins.
    // January starts in Dae-seol (term 10). Ipchun in February begins term 0.
    const entered = (date - 1) * 1440 + hour * 60 + minute >= boundary
    const entryMinute = (offset) => {
      const start = Date.UTC(year, month - 1 + offset, 1)
      const d = new Date(start)
      const minute = solarTerms[d.getUTCFullYear() - firstYear]?.[d.getUTCMonth()]
      return minute === undefined ? undefined : start / 60000 + minute
    }
    const start = entryMinute(entered ? 0 : -1)
    const end = entryMinute(entered ? 1 : 0)
    if (start !== undefined && end !== undefined)
      interval = { elapsed: instant.getTime() / 60000 - start, duration: end - start }
    solarYear = month === 1 || (month === 2 && !entered) ? year - 1 : year
    term = mod(month - (entered ? 2 : 3), 12)
  } else {
    const longitude = sunLongitude(Date.UTC(year, month - 1, date, hour - 9, minute))
    solarYear = month <= 2 && longitude >= 270 && longitude < 315 ? year - 1 : year
    term = Math.floor(mod(longitude - 315, 360) / 30)
  }
  const yearStem = mod(solarYear - 4, 10)
  // The day begins at 23:00 local solar time (23:30 for the default offset).
  const minutes = solar + 60
  const watch = Math.floor(mod(minutes, 1440) / 120)
  const count = Math.floor(midnight / day) + Math.floor(minutes / 1440)
  const cycle = mod(count + 17, 60)
  const result = [
    pillar(yearStem, mod(solarYear - 4, 12)),
    pillar(mod((yearStem % 5) * 2 + 2 + term, 10), mod(term + 2, 12)),
    pillar(cycle % 10, cycle % 12),
  ]
  if (time) result.push(pillar(mod(((cycle % 10) % 5) * 2 + watch, 10), watch))
  return { chart: result, interval }
}

// The day stem, seen in the season of the birth month.
const titles = [
  ['새잎 돋는 나무', '그늘이 넓은 나무', '단풍 든 나무', '눈을 견디는 나무'],
  ['막 피어난 들꽃', '햇볕 아래 들꽃', '바람에 흔들리는 들꽃', '눈 속에 핀 들꽃'],
  ['봄날의 아침 해', '한여름의 해', '가을 저녁의 해', '겨울 창가의 해'],
  ['봄밤의 촛불', '여름밤의 촛불', '가을밤의 촛불', '겨울밤의 촛불'],
  ['안개 낀 봄 산', '초록이 짙은 산', '단풍 든 산', '눈 덮인 산'],
  ['씨앗을 품은 밭', '비를 기다리는 밭', '추수를 마친 밭', '눈 이불을 덮은 밭'],
  ['이슬 맺힌 바위', '햇볕에 데워진 바위', '낙엽이 앉은 바위', '눈 쌓인 바위'],
  ['봄비에 씻긴 보석', '햇빛을 품은 보석', '달빛 어린 보석', '눈처럼 맑은 보석'],
  ['잔잔한 봄 바다', '반짝이는 여름 바다', '깊은 가을 바다', '고요한 겨울 바다'],
  ['새싹을 깨우는 봄비', '한여름의 소나기', '창가의 가을비', '소리 없이 내리는 첫눈'],
]
const hearts = [
  '한번 마음을 주면 그 자리에 오래 서 있어요. 먼저 떠나는 게 제일 어려운 사람이에요.',
  '여려 보여도 잘 꺾이지 않아요. 좋아하는 사람 쪽으로 조금씩, 계속 기울어요.',
  '좋아하면 숨기질 못해요. 곁에 있으면 그 사람까지 환해졌을 거예요.',
  '크게 티 내지 않아도, 한 사람을 위해 오래 켜져 있는 마음이에요.',
  '쉽게 흔들리지 않아서 다들 기대죠. 그런데 정작 힘들다는 말은 잘 못 해요.',
  '좋아하는 사람을 조용히 키워 주는 마음이에요. 내가 준 건 잘 세지도 않고요.',
  '겉은 단단한데 속은 정으로 꽉 차 있어요. 서툴러서 그렇지, 늘 진심이었어요.',
  '작은 말에도 금이 갈 만큼 섬세해요. 그래서 작은 다정함도 오래 기억해요.',
  '마음이 깊어서 다 보여 주기가 어려워요. 아무렇지 않은 얼굴 밑에 많은 말이 있어요.',
  '소리 없이 스며드는 사람이에요. 그 사람도 모르는 사이에 곁을 채워 줬을 거예요.',
]
const seasons = [
  '봄에 태어나서, 다치고도 다시 믿어 보는 힘이 있어요.',
  '여름에 태어나서, 좋아할 때는 아낌없이 다 줘요.',
  '가을에 태어나서, 지나간 것도 쉽게 버리지 않고 소중히 여겨요.',
  '겨울에 태어나서, 추운 시간을 혼자 견디는 법을 일찍 배웠어요.',
]
// How the visitor feels today, answered in the voice of their own element.
const comforts = {
  miss: [
    '한번 뿌리내린 마음은 쉽게 안 뽑혀요. 아직 그리운 건 미련해서가 아니라, 깊이 좋아했기 때문이에요.',
    '환하게 좋아했던 만큼, 빈자리가 더 어둡게 느껴질 거예요. 그래도 온기는 아직 남아 있어요.',
    '괜찮은 척하면서 혼자 오래 품고 있었죠. 오늘은 그립다고 말해도 돼요.',
    '다 정리한 것 같은데, 밤이 되면 또 생각나죠. 단단한 사람일수록 조용히 오래 아파요.',
    '노래 하나, 냄새 하나에도 그날로 흘러가 버리죠. 그만큼 그 시간을 진하게 살았던 거예요.',
  ],
  contact: [
    '잘 기다리는 사람이 연락하고 싶다면, 정말 많이 참은 거예요. 하고 싶은 말을 한 줄만 먼저 적어 봐요.',
    '지금 당장 보내고 싶죠? 그 마음은 진짜예요. 오늘 밤만 재워 두고, 내일 아침에 다시 읽어 봐요.',
    '방해될까 봐 썼다가 지웠죠. 긴 말 아니어도 돼요. ‘잘 지내?’ 한마디에도 마음은 담겨요.',
    '자존심 때문에 못 한 말이 있죠. 먼저 연락하는 건 지는 게 아니에요. 답이 없어도 괜찮을 것 같은 날, 그때 보내요.',
    '벌써 머릿속으로 답장까지 상상해 봤죠? 상상은 잠시 내려놓고, 진짜 전하고 싶은 말만 건져 봐요.',
  ],
  wonder: [
    '그 사람 마음은 저도 볼 수 없어요. 하지만 이렇게 오래 궁금해하는 마음은 보여요. 참 곧고 예뻐요.',
    '나는 다 보여 줬는데, 그 사람은 알 수 없어서 답답했죠. 그 답은 저도 몰라요. 그래도 솔직했던 건 잘한 거예요.',
    '내가 뭘 잘못했나, 자꾸 되짚어 봤죠. 그 사람 속은 저도 몰라요. 그래도 전부 내 탓은 아니에요.',
    '분명한 답을 듣고 싶죠. 그 답은 그 사람만 알아요. 기다리는 동안 내 마음부터 알아줘요.',
    '작은 말투 하나까지 다 기억하고 있죠. 그 사람 속은 저도 몰라요. 오늘만은 해석하지 말고 쉬어요.',
  ],
  settle: [
    '잎을 떨군 나무는 쉬고 있는 거래요. 천천히 잊어도, 봄은 제때 와요.',
    '활활 타던 마음이 식는 데도 시간이 필요해요. 억지로 끄지 말고, 저절로 잔잔해지게 둬요.',
    '좋았던 기억까지 버리지 않아도 돼요. 잘 묻어 두면, 언젠가 거기서 다른 게 자라요.',
    '끊어 내기로 한 마음, 쉽지 않았을 거예요. 가끔 흔들려도 결심이 무너진 건 아니에요.',
    '흘려보낸다고 없던 일이 되진 않아요. 조금씩 멀어지는 거예요. 오늘은 여기까지 온 걸로 충분해요.',
  ],
  unsure: [
    '겉은 그대로인데 안에서는 뭔가 자라는 중일지도 몰라요. 이름은 나중에 붙여도 돼요.',
    '뜨거웠다 식었다, 하루에도 몇 번씩 바뀌죠. 그런 날엔 결정하지 말고 그냥 따뜻하게 있어요.',
    '남의 마음을 받아 주느라 내 마음은 뒤로 미뤄 뒀나 봐요. 오늘은 내 차례예요.',
    '분명하지 않은 게 제일 답답한 사람인데, 요즘 힘들었겠어요. 오늘은 답을 안 내도 괜찮아요.',
    '흐린 물은 휘젓지 않으면 저절로 맑아져요. 오늘은 가만히 앉아 있기만 해요.',
  ],
}
// Counted from my element to theirs: alike, I feed, I lead, they lead, they feed.
const pairs = [
  '둘은 많이 닮았네요. 말하지 않아도 알 때가 많았을 거예요. 그래서 서운한 것도 똑같이 참았을지 몰라요.',
  '내가 먼저 챙기고, 먼저 걱정하는 사이예요. 그 마음, 결코 가볍지 않았어요.',
  '내가 한 걸음 앞에서 이끄는 사이예요. 가끔은 나란히 걷고 싶었겠어요.',
  '그 사람 앞에서는 자꾸 조심스러워지는 사이예요. 많이 맞춰 줬죠? 애썼어요.',
  '그 사람 곁에서는 마음 놓고 기댈 수 있는 사이예요. 그래서 빈자리가 더 크게 느껴질 수 있어요.',
]
// One thing to take home, for whichever element the chart has least of.
const keepsakes = [
  '새로 시작하는 건 내일 해도 돼요.',
  '누구보다 나한테 먼저 다정해져요.',
  '따뜻한 밥 한 끼, 푹 자는 잠부터요.',
  '다 안고 있지 않아도 돼요. 하나만 내려놔요.',
  '울고 싶으면 울어도 돼요. 여긴 원래 다들 젖어 있거든요.',
]

function person(chart) {
  const { stem } = chart[2]
  // The tiger month opens spring, and each season holds three months.
  const season = Math.floor(mod(chart[1].branch - 2, 12) / 3)
  return { stem, season, title: titles[stem][season] }
}

// The nickname comes from one stem and the solar season. Frequency uses every supplied pillar.
const stemNames = ['갑목(甲木)', '을목(乙木)', '병화(丙火)', '정화(丁火)', '무토(戊土)',
  '기토(己土)', '경금(庚金)', '신금(辛金)', '임수(壬水)', '계수(癸水)']
const images = ['나무', '들꽃', '해', '촛불', '산', '밭', '바위', '보석', '바다', '비']
const qualities = ['새로운 일을 시작하는 힘', '마음을 뜨겁게 표현하는 힘', '곁을 든든히 지키는 힘',
  '기준을 분명히 세우는 힘', '상대의 마음을 깊이 헤아리는 힘']
const inner = ['곧은 마음', '유연함', '밝은 에너지', '은은한 온기', '묵직한 안정감',
  '포근함', '단단함', '섬세함', '깊은 마음', '조용한 다정함']

function explain(me, counts) {
  const { stem, season } = me
  const dayName = stemNames[stem]
  const seasonName = ['봄', '여름', '가을', '겨울'][season]
  const highest = Math.max(...counts)
  const leaders = elements.filter(i => counts[i] === highest)
  const names = leaders.map(i => '목화토금수'[i]).join('·')
  const distribution = leaders.length === 1
    ? names + ' 기운이 ' + highest + '개로 가장 많아요.'
    : names + ' 기운이 각각 ' + highest + '개로 함께 두드러져요.'
  const symbols = ['나무를', '들꽃을', '해를', '촛불을', '산을', '밭을', '바위를', '보석을', '바다를', '비를']
  const origin = '태어난 날의 첫 글자, 일간은 ' + symbols[stem] + ' 상징하는 ' + dayName +
    '예요. 여기에 태어난 절기에 맞춰 ' + seasonName + ' 풍경을 더했어요.'
  const lead = leaders[0]
  let blend
  if (leaders.length > 1) {
    blend = images[stem] + '의 ' + inner[stem] + ' 위에 ' +
      leaders.map(i => ['호기심', '열정', '꾸준함', '결단력', '공감력'][i]).join('·') +
      '이 함께 어우러져요.'
  } else if (stem === 8 && lead === 1) {
    blend = '잔잔한 바다 아래 뜨거운 열정을 품은 모습이에요. 마음이 깊은 만큼 좋아하는 일에는 뜨겁게 뛰어들어요.'
  } else if (lead === stemElement[stem]) {
    blend = images[stem] + '의 ' + inner[stem] + ' 속에서 ' + qualities[lead] + '이 한층 선명해져요.'
  } else {
    blend = images[stem] + '의 ' + inner[stem] + '에 ' + qualities[lead] + '이 더해져요.'
  }
  return { dayName, seasonName, distribution, text: origin + '\n전체 오행에서는 ' + distribution + '\n' + blend }
}

export function reading(birth, time, partner, feeling = 'unsure', region) {
  const { chart, interval } = birthChart(birth, time, region)
  const counts = elements.map(
    (element) => chart.flatMap((p) => p.elements).filter((e) => e === element).length,
  )
  const me = person(chart)
  const self = stemElement[me.stem]
  const them = partner && person(pillars(partner))
  return {
    pillars: chart,
    detail: analyzeChart(chart, me.season, interval),
    counts,
    explanation: explain(me, counts),
    me,
    them,
    heart: hearts[me.stem],
    season: seasons[me.season],
    theirSeason: them && seasons[them.season],
    pair: them && pairs[mod(stemElement[them.stem] - self, 5)],
    comfort: comforts[feeling][self],
    keepsake: keepsakes[counts.indexOf(Math.min(...counts))],
  }
}
