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
  expect((await active)[0].occupation).toEqual({ type: 'student', name: '한성대학교' })
  expect((await searchSchools('한성여고'))[0].name).toBe('한성여자고등학교')
  expect((await searchSchools('한양대 ERICA'))[0].name).toBe('한양대학교(ERICA)')
  expect(await searchSchools('서울')).toHaveLength(8)
  const a = await searchSchools('가람초', { level: '초등학교', area: '고양' })
  const b = await searchSchools('가람초등학교', { area: '진주' })
  expect(a[0].occupation.name).toBe('가람초등학교 (경기도 고양시 초등학교)')
  expect(b[0].occupation.name).not.toEqual(a[0].occupation.name)
  expect(fetch.mock.calls).toEqual(Array(2).fill([import.meta.env.BASE_URL + 'catalogs/schools.json']))
})

it('shows broad jobs and sends only the selected group for scoring', async () => {
  const fetch = vi.fn(respond)
  vi.stubGlobal('fetch', fetch)
  expect(await searchJobs()).toHaveLength(19)
  for (const [query, name] of [
    ['프론트 엔드', 'IT·개발'], ['백엔드', 'IT·개발'], ['개발자', 'IT·개발'],
    ['카페', '서비스·요식업'], ['간호사', '의료·복지'], ['UX/UI', '디자인·문화·미디어'],
    ['취준생', '취업 준비'], ['공무원', '공공·행정·군인'],
  ]) {
    expect((await searchJobs(query))[0]).toEqual({ name, occupation: { type: 'job', name } })
  }
  expect(await searchJobs('없는직무예시')).toEqual([])
  expect(fetch.mock.calls).toEqual([[import.meta.env.BASE_URL + 'catalogs/jobs.json']])
})
