// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { insightModel } from '../../server/insight-model'
import { enabledReadings, lovePrompt, type Inputs } from '../../server/love-prompts'

const reading: Inputs = { kind: 'reading', stem: 8, season: 2, counts: [0, 3, 2, 2, 1] }
const match: Inputs = { kind: 'match', relation: '상생', element: null, common: [1, 7] }
const mock = insightModel({ SAUNA_INSIGHT_PROVIDER: 'mock' })
const env = { SAUNA_INSIGHT_MODEL: 'test-light', OPENAI_API_KEY: 'fake-openai', GEMINI_API_KEY: 'fake-gemini' }
const openai = insightModel({ ...env, SAUNA_INSIGHT_PROVIDER: 'openai' })
const gemini = insightModel({ ...env, SAUNA_INSIGHT_PROVIDER: 'gemini' })
const signal = new AbortController().signal
const request = vi.fn<typeof fetch>()

beforeEach(() => vi.stubGlobal('fetch', request))
afterEach(() => vi.unstubAllGlobals())

function completion(text: unknown, status = 'completed') {
  return Response.json({
    status,
    output: [
      { type: 'reasoning' },
      { type: 'message', role: 'assistant', status, content: [{ type: 'output_text', text }] },
    ],
  })
}

function candidate(text: unknown, finishReason = 'STOP') {
  return Response.json({ candidates: [{ finishReason, content: { parts: [{ text }] } }] })
}

it('requires explicit provider, model and server key before any remote generation', async () => {
  expect(() => insightModel(env)).toThrow()
  expect(() => insightModel({ ...env, SAUNA_INSIGHT_PROVIDER: 'other' })).toThrow()
  expect(() => insightModel({ ...env, SAUNA_INSIGHT_PROVIDER: 'openai', OPENAI_API_KEY: '' })).toThrow()
  expect(() => insightModel({ ...env, SAUNA_INSIGHT_PROVIDER: 'gemini', SAUNA_INSIGHT_MODEL: '' })).toThrow()
  expect(new Set([openai.version, gemini.version, mock.version]).size).toBe(3)
  await expect(gemini.generate(match, 'style', signal)).rejects.toThrow()
  await expect(openai.generate(reading, 'reunion', signal)).rejects.toThrow()
  await expect(openai.generate(reading, 'style', AbortSignal.abort())).rejects.toThrow()
  expect(request).not.toHaveBeenCalled()
})

it('keeps the day image separate from the dominant elements across all five offline topics', async () => {
  const answers = await Promise.all(enabledReadings.map(topic => mock.generate(reading, topic, signal)))
  expect(new Set(answers).size).toBe(5)
  for (const answer of answers) {
    expect(answer).toMatch(/바다.*임수.*화 기운이 가장 많/)
    expect(answer.length).toBeGreaterThanOrEqual(120)
    expect(answer.length).toBeLessThanOrEqual(240)
    expect(answer.match(/[.!?]/g)?.length).toBeGreaterThanOrEqual(3)
    expect(answer.match(/[.!?]/g)?.length).toBeLessThanOrEqual(5)
  }
  const unknown = { ...reading, counts: [2, 2, 0, 1, 1] }
  expect(lovePrompt(unknown, 'tempo').user).toContain('가장 많은 기운 목·화 / 태어난 시간 모름')
  expect(await mock.generate(unknown, 'tempo', signal)).toContain('목·화 기운')
  expect(request).not.toHaveBeenCalled()
})

it('offers a conversation opener even with no shared interest or complementary element', async () => {
  for (const relation of ['상생', '상극', '합', '같은 오행'] as const) {
    const minimal = await mock.generate({ ...match, relation, common: [] }, 'match', signal)
    expect(minimal).not.toMatch(/보완|보태 주기도|음악|산책/)
    expect(minimal).toMatch(/요\?$/)
    const shared = await mock.generate({ ...match, relation, element: 0 }, 'match', signal)
    expect(shared).toContain('목 기운')
    expect(shared).toContain('음악·산책')
  }
  expect(request).not.toHaveBeenCalled()
})

it('sends only the reading prompt through OpenAI and skips reasoning output', async () => {
  const answer = await mock.generate(reading, 'style', signal)
  request.mockResolvedValueOnce(completion(answer))
  const data = { ...reading, email: 'private', birth: '2000-01-01' }
  expect(await openai.generate(data, 'style', signal)).toEqual(answer)
  const [url, init] = request.mock.calls[0]
  expect(url).toBe('https://api.openai.com/v1/responses')
  expect(new Headers(init?.headers).get('authorization')).toBe('Bearer fake-openai')
  const { system, user } = lovePrompt(reading, 'style')
  expect(JSON.parse(String(init?.body))).toEqual({
    instructions: system, input: user, model: 'test-light', store: false, max_output_tokens: expect.any(Number),
  })
})

it('sends only the verified match prompt through Gemini and keeps credentials out of the URL', async () => {
  const answer = await mock.generate(match, 'match', signal)
  request.mockResolvedValueOnce(candidate(answer))
  const data = { ...match, peer: 'hidden', chat: 'private', score: 97 }
  expect(await gemini.generate(data, 'match', signal)).toEqual(answer)
  const [url, init] = request.mock.calls[0]
  expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/models/test-light:generateContent')
  expect(new Headers(init?.headers).get('x-goog-api-key')).toBe('fake-gemini')
  const { system, user } = lovePrompt(match, 'match')
  expect(user).toContain('상생 / 보완 기운 없음 / 공통 취미 음악·산책')
  expect(JSON.parse(String(init?.body))).toEqual({
    systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: user }] }],
    generationConfig: { maxOutputTokens: expect.any(Number) },
  })
})

it('rejects incomplete, unsafe or malformed answers without retrying', async () => {
  const answer = await mock.generate(reading, 'style', signal)
  const failures = [
    new Response('', { status: 429 }), new Response('not JSON'), completion(answer, 'incomplete'),
    completion(answer.replace('화 기운이 가장 많', '물이 가장 많')),
    completion('그분도 당신을 사랑하고 있어요. ' + answer),
    completion(answer.replace('화 기운', '수 기운')), completion(null), completion(''), completion('좋아요. 다정해요. 반가워요.'), completion(answer.repeat(2)),
    completion('반드시 재회해요. ' + answer), completion('상대방도 당신을 좋아해요. ' + answer),
    completion('두 사람의 궁합은 97%예요. ' + answer), completion('올해 무조건 결혼해요. ' + answer),
    completion('이 사람은 운명의 상대예요. ' + answer), completion('<b>' + answer + '</b>'),
  ]
  for (const failure of failures) {
    request.mockResolvedValueOnce(failure)
    await expect(openai.generate(reading, 'style', signal)).rejects.toThrow()
  }
  expect(request).toHaveBeenCalledTimes(failures.length)
  const shared = await mock.generate(match, 'match', signal)
  const complement = await mock.generate({ ...match, element: 2 }, 'match', signal)
  for (const failure of [
    candidate(shared, 'MAX_TOKENS'), candidate(shared.replace('음악', '게임')), candidate(complement),
  ]) {
    request.mockResolvedValueOnce(failure)
    await expect(gemini.generate(match, 'match', signal)).rejects.toThrow()
  }
})
