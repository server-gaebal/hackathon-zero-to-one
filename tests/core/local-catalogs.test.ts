import { afterEach, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { searchSchools } from '../../src/features/schools/search-schools'
import { searchJobs } from '../../src/features/jobs/search-jobs'

afterEach(() => vi.unstubAllGlobals())

const respond = (url: string) => {
  const file = url.split('/').pop()
  return Promise.resolve(new Response(readFileSync('public/catalogs/' + file, 'utf8')))
}

it('loads a static school list once, retries a failed download and ignores obsolete searches', async () => {
  const fetch = vi.fn(respond).mockResolvedValueOnce(new Response('', { status: 503 }))
  vi.stubGlobal('fetch', fetch)
  expect(await searchSchools(' 한 ')).toEqual([])
  expect(fetch).not.toHaveBeenCalled()
  await expect(searchSchools('서울대')).rejects.toThrow()
  const controller = new AbortController()
  const stale = searchSchools('한성', { signal: controller.signal })
  const active = searchSchools(' 한 성 대 ')
  controller.abort()
  await expect(stale).rejects.toMatchObject({ name: 'AbortError' })
  const campus = (await active)[0]
  expect(campus.meetingPlace).toEqual({ type: 'school', detail: '한성대학교' })
  expect((await searchSchools('한성대학교'))[0].meetingPlace).toEqual(campus.meetingPlace)
  expect(campus.occupation).toEqual({ type: 'student', name: '한성대학교' })
  expect((await searchSchools('한성여고'))[0].name).toBe('한성여자고등학교')
  expect((await searchSchools('한양대 ERICA'))[0].name).toBe('한양대학교(ERICA)')
  expect(await searchSchools('서울')).toHaveLength(8)
  const a = await searchSchools('가람초', { level: '초등학교', area: '고양' })
  const b = await searchSchools('가람초등학교', { area: '진주' })
  expect(a[0].occupation.name).toBe('가람초등학교 (경기도 고양시 초등학교)')
  expect(b[0].meetingPlace.detail).not.toEqual(a[0].meetingPlace.detail)
  expect(b[0].occupation.name).not.toEqual(a[0].occupation.name)
  expect(fetch.mock.calls).toEqual(Array(2).fill([import.meta.env.BASE_URL + 'catalogs/schools.json']))
})

it('retains recognizable occupations, their aliases and group fallbacks', async () => {
  const fetch = vi.fn(respond)
  vi.stubGlobal('fetch', fetch)
  expect(await searchJobs()).toHaveLength(19)
  expect((await searchJobs('', undefined, '의료·복지')).map(x => x.name))
    .toEqual(expect.arrayContaining(['의사', '간호사', '간호조무사', '의료·복지']))
  for (const [query, name] of [
    ['프론트 엔드', '개발자'], ['백엔드', '개발자'], ['공인회계사', '회계사'],
    ['CPA', '회계사'], ['회계사무원', '회계사무원'], ['경리직', '경리'], ['회사원', '사무직'],
    ['의사', '의사'], ['간호사', '간호사'], ['간호조무사', '간호조무사'], ['카페', '바리스타'],
    ['취준생', '취업 준비'], ['공무원', '공무원'], ['UX/UI', 'UX/UI디자이너'],
  ]) {
    expect((await searchJobs(query))[0].occupation).toEqual({ type: 'job', name })
  }
  expect(await searchJobs('없는직무예시')).toEqual([])
  expect(fetch.mock.calls).toEqual([[import.meta.env.BASE_URL + 'catalogs/jobs.json']])
})
