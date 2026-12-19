import { expect, it } from 'vitest'
import { compatible, parseGreeting, parseProfile, type DateProfile } from '../../src/village/dateModel'

const base: DateProfile = {
  mode: 'ideal',
  hero: 'jun',
  age: 0,
  style: 2,
  contact: 0,
  date: 0,
  hobby: 1,
  mbti: 10,
  wantAge: -1,
  wantStyle: -1,
  wantContact: -1,
  wantDate: -1,
  wantHobby: -1,
  wantMbti: -1,
}

it('rejects unknown MBTI when matching requires comparing a type', () => {
  for (const mode of ['ideal', 'notX'] as const) {
    expect(compatible({ ...base, mode, wantMbti: 10 }, { ...base, mbti: -1 })).toBe(false)
    expect(compatible({ ...base, mode, wantMbti: 10 }, base)).toBe(mode === 'ideal')
  }
  expect(compatible({ ...base, mode: 'notX', wantContact: 0 }, base)).toBe(false)
  expect(compatible({ ...base, mode: 'notX', wantContact: 1 }, base)).toBe(true)
})

it('rejects empty exclusions, extra fields, and non-preset values', () => {
  expect(parseProfile(base)).toEqual(base)
  for (const invalid of [
    { mode: 'notX' },
    { mode: 'other' },
    { mbti: 16 },
    { wantMbti: -2 },
    { contact: 4 },
    { contact: -1 },
    { name: 'private' },
  ]) {
    expect(parseProfile({ ...base, ...invalid })).toBeUndefined()
  }
})

it('keeps an optional greeting private when blank and accepts up to 300 characters', () => {
  const to = '그에게'
  expect(parseGreeting(undefined)).toBeUndefined()
  expect(parseGreeting({ to, text: '   ' })).toBeUndefined()
  const full = { to, text: '눈'.repeat(300) }
  expect(parseGreeting(full)).toEqual(full)
  expect(parseGreeting({ to, text: full.text + '꽃' })).toBeNull()
  expect(parseGreeting({ to, text: '  첫눈  ' })).toEqual({ to, text: '첫눈' })
})
