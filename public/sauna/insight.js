import { loadMatch } from './match.js'
import { Left } from './talk.js'

export async function showInsight(talk, payload, owner, bindOwner) {
  const controller = new AbortController()
  const { signal } = controller
  let unsubscribe
  try {
    const api = await talk.wait('잠시만요, 확인하고 있어요.', loadMatch())
    if (!owner) {
      owner = await talk.wait('계정을 확인하고 있어요.', api.currentGoogleUser())
      if (!owner) {
        const login = await talk.choose('Google로 로그인하면 같은 연애 풀이를 언제든 다시 볼 수 있어요.', [
          [true, 'Google로 로그인'],
          [false, payload.replay ? '돌아가기' : '기본 풀이 보기', true],
        ])
        if (!login) return 'fallback'
        try {
          owner = await talk.wait('로그인을 기다리고 있어요.', api.requireGoogle())
        } catch (error) {
          if (error instanceof Left) api.cancelGoogle()
          throw error
        }
      }
    }
    unsubscribe = api.onAccountChange((next) => {
      if (next !== owner) controller.abort()
    })
    if (bindOwner && !bindOwner(api, owner)) return 'denied'
    const text = await talk.wait(
      payload.replay ? '저장한 풀이를 찾고 있어요.' : '잠시만요, 두근거리는 마음을 살펴보고 있어요.',
      api.insightRequest(owner, payload, signal),
    )
    if (text === null || signal.aborted) return 'denied'
    await talk.say(text, undefined, signal)
    return signal.aborted ? 'denied' : 'shown'
  } catch (error) {
    if (error instanceof Left) throw error
    if (payload.replay && !signal.aborted) await talk.say('저장한 풀이를 열지 못했어요. 잠시 후 다시 시도해 주세요.')
    return signal.aborted ? 'denied' : 'fallback'
  } finally {
    unsubscribe?.()
    controller.abort()
  }
}
