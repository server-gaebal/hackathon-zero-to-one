import { setTimeout as sleep } from 'node:timers/promises'

export function destination(env) {
  const { DISCORD_BOT_TOKEN: token, DISCORD_CHANNEL_ID: id, DISCORD_WEBHOOK_URL: url } = env
  if (token && /^\d{17,20}$/.test(id || ''))
    return {
      url: 'https://discord.com/api/v10/channels/' + id + '/messages',
      headers: { Authorization: 'Bot ' + token },
    }
  if (/^https:\/\/discord\.com\/api\/(?:v10\/)?webhooks\/\d{17,20}\/[a-zA-Z0-9_-]+$/.test(url || ''))
    return { url: url + '?wait=true', headers: {} }
  throw Error('디스코드 봇과 채널 ID 또는 웹후크 설정을 확인해 주세요.')
}

export function message(title, description, color = 0x20795c) {
  return {
    allowed_mentions: { parse: [] },
    embeds: [
      {
        title: '♨️  X-AUNA  ·  ' + title,
        description,
        color,
        url: 'https://xauna.app/?dashboard',
        footer: { text: 'X-AUNA 운영실  ·  집계 전용' },
        timestamp: new Date().toISOString(),
      },
    ],
  }
}

export async function deliver(env, payload) {
  const { url, headers } = destination(env)
  for (let i = 0; i < 2; i++) {
    const r = await fetch(url, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (r.ok) return
    if (r.status !== 429 || i) throw Error('디스코드 발송 실패')
    const seconds = Number((await r.json()).retry_after)
    if (!Number.isFinite(seconds) || seconds > 30 || seconds < 0) throw Error('디스코드 전송 대기')
    await sleep(Math.ceil(seconds * 1000) + 250)
  }
}
