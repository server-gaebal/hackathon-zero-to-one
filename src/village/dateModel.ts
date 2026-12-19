export const fields = [
  { key: 'age', want: 'wantAge', title: '나이대', options: ['19~29세', '30대', '40대', '50대 이상'] },
  { key: 'style', want: 'wantStyle', title: '성격', options: ['다정한', '차분한', '활발한', '유쾌한'] },
  { key: 'hobby', want: 'wantHobby', title: '취미', options: ['음악', '운동', '독서', '여행'] },
  { key: 'date', want: 'wantDate', title: '첫 데이트', options: ['카페', '산책', '전시', '맛집'] },
] as const
export type Traits = Record<(typeof fields)[number]['key'], number>
export type Wants = Record<(typeof fields)[number]['want'], number>
export type PublicCard = Traits & { hero: 'sol' | 'jun' }
export type DateProfile = PublicCard & Wants
export function isDateProfile(x: unknown): x is DateProfile {
  if (!x || typeof x !== 'object' || Object.keys(x).length !== 9) return false
  const row = x as Record<string, unknown>
  const valid = (n: unknown, min: number, length: number) =>
    typeof n === 'number' && Number.isInteger(n) && n >= min && n < length
  return (
    (row.hero === 'sol' || row.hero === 'jun') &&
    fields.every(
      ({ key, want, options }) =>
        valid(row[key], 0, options.length) && valid(row[want], -1, options.length),
    )
  )
}

export function compatible(a: DateProfile, b: DateProfile) {
  return fields.every(
    ({ key, want }) => (a[want] === -1 || a[want] === b[key]) && (b[want] === -1 || b[want] === a[key]),
  )
}
