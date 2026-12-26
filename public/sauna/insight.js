import { track } from './analytics.js'
import { npc } from './npc-lines.js'
import { loadMatch } from './match.js'
import { Left } from './talk.js'

export async function showInsight(talk, payload, owner, bindOwner) {
  const controller = new AbortController()
  const { signal } = controller
  let unsubscribe
  try {
    const api = await talk.wait(npc('insight.showInsight.1'), loadMatch())
    if (!owner) {
      owner = await talk.wait(npc('insight.showInsight.2'), api.currentGoogleUser())
      if (!owner) {
        const login = await talk.choose(npc('insight.showInsight.3'), [
          [true, 'Google로 로그인'],
          [false, payload.replay ? npc('insight.showInsight.4') : '기본 풀이 보기', true],
        ])
        if (!login) return 'fallback'
        try {
          owner = await talk.wait(npc('insight.showInsight.5'), api.requireGoogle())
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
      payload.replay ? npc('insight.showInsight.6') : npc('insight.showInsight.7'),
      api.insightRequest(owner, payload, signal),
    )
    if (text === null || signal.aborted) return 'denied'
    track('insight_view')
    await talk.say(text, undefined, signal)
    return signal.aborted ? 'denied' : 'shown'
  } catch (error) {
    if (error instanceof Left) throw error
    if (payload.replay && !signal.aborted) await talk.say(npc('insight.showInsight.8'))
    return signal.aborted ? 'denied' : 'fallback'
  } finally {
    unsubscribe?.()
    controller.abort()
  }
}
