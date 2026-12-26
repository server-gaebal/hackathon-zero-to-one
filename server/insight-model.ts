import { exampleInsight } from './insight-example.js'
import { elements, enabledReadings, hobbies, leadingElements, lovePrompt, type Inputs, type Topic } from './love-prompts.js'

type Prompt = ReturnType<typeof lovePrompt>
type Model = {
  version: string
  generate(facts: Inputs, topic: Topic, signal: AbortSignal): Promise<string>
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Missing insight data')
  return value as Record<string, unknown>
}

function single(value: unknown) {
  if (!Array.isArray(value) || value.length !== 1) throw Error('Expected one insight')
  return record(value[0])
}

async function post(url: string, auth: Record<string, string>, body: unknown, signal: AbortSignal) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...auth },
    body: JSON.stringify(body),
    redirect: 'error',
    signal,
  })
  if (!response.ok) throw Error('Insight request failed')
  return record(await response.json())
}

async function openai(model: string, key: string, prompt: Prompt, signal: AbortSignal) {
  const result = await post(
    'https://api.openai.com/v1/responses',
    { Authorization: 'Bearer ' + key },
    { model, instructions: prompt.system, input: prompt.user, max_output_tokens: 768, store: false },
    signal,
  )
  if (result.status !== 'completed' || !Array.isArray(result.output)) throw Error('Incomplete insight')
  const message = single(result.output.filter((item) => record(item).type === 'message'))
  const part = single(message.content)
  if (message.status !== 'completed' || message.role !== 'assistant' || part.type !== 'output_text')
    throw Error('Incomplete insight')
  return part.text
}

async function gemini(model: string, key: string, prompt: Prompt, signal: AbortSignal) {
  const result = await post(
    'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent',
    { 'x-goog-api-key': key },
    {
      systemInstruction: { parts: [{ text: prompt.system }] },
      contents: [{ role: 'user', parts: [{ text: prompt.user }] }],
      generationConfig: { maxOutputTokens: 768 },
    },
    signal,
  )
  const candidate = single(result.candidates)
  const part = single(record(candidate.content).parts)
  if (candidate.finishReason !== 'STOP' || part.thought) throw Error('Incomplete insight')
  return part.text
}

function checkedText(value: unknown, facts: Inputs) {
  if (typeof value !== 'string') throw Error('Missing insight')
  const text = value.normalize('NFKC').trim().replace(/\s+/g, ' ')
  const sentences = text.match(/[^.!?]+[.!?][”’"']?/g) ?? []
  const compact = text.replaceAll(' ', '')
  if (
    text.length < 120 || text.length > 240 ||
    !/^[가-힣 .,·!?“”‘’"']+$/.test(text) ||
    sentences.length < 3 || sentences.length > 5 || sentences.join('') !== text ||
    sentences.some((sentence) => !/[가-힣]요[.!?][”’"']?$/.test(sentence)) ||
    /무조건|반드시|분명히|틀림없이|운명|재회|결혼/.test(compact) ||
    /퍼센트|점수|확률|등급|만점|백점|궁합.{0,12}점/.test(compact) ||
    /(?:상대|그사람|그분|그는|그녀|그쪽|그아이|그친구)[^.!?]{0,15}(?:좋아해|좋아하고있|사랑해|사랑하고있|호감이있|반했|기다리고있)/.test(compact)
  ) throw Error('Invalid insight')
  if (facts.kind === 'match') {
    const mentioned = hobbies.filter((hobby) => text.includes(hobby))
    const namedElements = text.matchAll(/(?:^| )([목화토금수]) ?기운/g)
    if (
      (facts.common.length && !mentioned.length) ||
      mentioned.some((hobby) => !facts.common.includes(hobbies.indexOf(hobby))) ||
      Array.from(namedElements).some(([, name]) => facts.element === null || name !== elements[facts.element]) ||
      (facts.element === null && /보완|(?:부족한|적은).{0,6}기운/.test(text))
    ) throw Error('Unverified match details')
  } else {
    const leaders = leadingElements(facts.counts)
    const aliases: Record<string, string> = { 나무: '목', 불: '화', 흙: '토', 쇠: '금', 물: '수' }
    const normalized = text.replace(/나무|불|흙|쇠|물/g, word => aliases[word])
    const claims = normalized.matchAll(/(?:^|[ ,])([목화토금수](?:·[목화토금수])*)(?: ?기운)?[이가은는].{0,6}(?:가장|제일) ?많/g)
    for (const [, names] of claims) {
      if (names !== leaders.join('·')) throw Error('Incorrect leading elements')
    }
  }
  return text
}

function configuration(env: NodeJS.ProcessEnv) {
  const { SAUNA_INSIGHT_PROVIDER: provider, SAUNA_INSIGHT_MODEL: model } = env
  if (provider === 'mock') return { version: 'mock:1' }
  if (provider !== 'openai' && provider !== 'gemini')
    throw Error('Insight provider unavailable')
  const key = provider === 'openai' ? env.OPENAI_API_KEY : env.GEMINI_API_KEY
  if (!key?.trim() || !model || !/^[\w-][\w.-]{0,79}$/.test(model))
    throw Error('Missing insight configuration')

  const request = provider === 'openai' ? openai : gemini
  return {
    version: provider + ':' + model,
    send: (prompt: Prompt, signal: AbortSignal) => request(model, key, prompt, signal),
  }
}

export function insightModel(env: NodeJS.ProcessEnv): Model {
  const { version, send } = configuration(env)
  return {
    version,
    async generate(facts, topic, signal) {
      signal.throwIfAborted()
      const selected = topic === 'match' ? topic : enabledReadings.find((reading) => reading === topic)
      if (!selected) throw Error('Unsupported topic')
      const prompt = lovePrompt(facts, selected)
      const answer = send ? await send(prompt, signal) : exampleInsight(facts, selected)
      return checkedText(answer, facts)
    },
  }
}
