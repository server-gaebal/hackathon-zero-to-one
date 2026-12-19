export const fields = [
  {
    key: 'age',
    want: 'wantAge',
    title: '나이대',
    options: ['19~29세', '30대', '40대', '50대 이상'],
  },
  {
    key: 'style',
    want: 'wantStyle',
    title: '성격',
    options: ['다정한', '차분한', '활발한', '유쾌한'],
  },
  { key: 'hobby', want: 'wantHobby', title: '취미', options: ['음악', '운동', '독서', '여행'] },
  { key: 'date', want: 'wantDate', title: '첫 데이트', options: ['카페', '산책', '전시', '맛집'] },
  {
    key: 'contact',
    want: 'wantContact',
    title: '연락 스타일',
    options: ['짧게 자주', '하루 한 번 길게', '전화 위주', '시간 날 때'],
  },
  {
    key: 'mbti',
    want: 'wantMbti',
    title: 'MBTI',
    options: [
      'ISTJ',
      'ISFJ',
      'INFJ',
      'INTJ',
      'ISTP',
      'ISFP',
      'INFP',
      'INTP',
      'ESTP',
      'ESFP',
      'ENFP',
      'ENTP',
      'ESTJ',
      'ESFJ',
      'ENFJ',
      'ENTJ',
    ],
  },
] as const
export type DateMode = 'ideal' | 'notX'
export type Traits = Record<(typeof fields)[number]['key'], number>
export type Wants = Record<(typeof fields)[number]['want'], number>
export type PublicCard = Traits & { hero: 'sol' | 'jun' }
export type DateProfile = PublicCard & Wants & { mode: DateMode }

export function parseProfile(x: unknown): DateProfile | undefined {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return
  const row = x as Record<string, unknown>
  const legacy = !Object.hasOwn(row, 'mode')
  if (Object.keys(row).length !== (legacy ? 9 : 14)) return
  // Cards from older tabs have no MBTI or contact preference. Never infer a value.
  const profile = legacy
    ? { ...row, mode: 'ideal', mbti: -1, wantMbti: -1, contact: -1, wantContact: -1 }
    : row
  if (profile.hero !== 'sol' && profile.hero !== 'jun') return
  if (profile.mode !== 'ideal' && profile.mode !== 'notX') return
  const valid = (n: unknown, min: number, length: number) =>
    typeof n === 'number' && Number.isInteger(n) && n >= min && n < length
  for (const { key, want, options } of fields) {
    const optional = key === 'mbti' || (legacy && key === 'contact')
    if (
      !valid(profile[key], optional ? -1 : 0, options.length) ||
      !valid(profile[want], -1, options.length)
    )
      return
  }
  if (profile.mode === 'notX' && !fields.some(({ want }) => profile[want] !== -1)) return
  return profile as DateProfile
}

function accepts(a: DateProfile, b: DateProfile) {
  return fields.every(({ key, want }) => {
    if (a[want] === -1) return true
    if (b[key] === -1) return false
    return a.mode === 'notX' ? a[want] !== b[key] : a[want] === b[key]
  })
}

export function compatible(a: DateProfile, b: DateProfile) {
  return accepts(a, b) && accepts(b, a)
}

export const greetingLimit = 300
export const previewLimit = 10
const segmenter = new Intl.Segmenter('ko', { granularity: 'grapheme' })
export function characters(text: string) {
  return Array.from(segmenter.segment(text), part => part.segment)
}
export type Greeting = { to: '그녀에게' | '그에게'; text: string }

export function parseGreeting(value: unknown): Greeting | undefined | null {
  if (value === undefined) return undefined
  if (!value || typeof value !== 'object' || !('to' in value) || !('text' in value)) return null
  const { to, text } = value
  if (to !== '그녀에게' && to !== '그에게') return null
  if (typeof text !== 'string' || text.length > 4096 ||
      /[\p{Cc}\p{Cs}]/u.test(text.replaceAll('\n', '')) ||
      characters(text).length > greetingLimit) return null
  return text.trim() ? { to, text: text.trim() } : undefined
}
