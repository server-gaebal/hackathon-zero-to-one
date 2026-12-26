import { createHash } from 'node:crypto'
import { readFile, writeFile, rename, mkdir } from 'node:fs/promises'
import { setTimeout as sleep } from 'node:timers/promises'
import WebSocket from 'ws'
import { clean, demo, plan } from './monitor.mjs'
import { deliver, destination, message } from './send.mjs'
import { dailyAnalytics } from './ga.mjs'

const env = process.env
const origin = 'https://xauna.app'
const folder = '.xauna-discord'
const path = folder + '/state.json'
function snapshot() {
  return new Promise((resolve) => {
    const ws = new WebSocket('wss://xauna.app/api/sauna?monitor', {
      origin,
      handshakeTimeout: 5000,
      maxPayload: 4096,
    })
    const timeout = setTimeout(() => ws.terminate(), 17000)
    ws.on('error', () => resolve(null))
    ws.once('open', () => ws.send(env.XAUNA_MONITOR_SECRET))
    ws.once('message', (data) => {
      try {
        resolve(JSON.parse(data.toString()))
      } catch {
        resolve(null)
      }
      ws.close()
    })
    ws.once('close', () => {
      clearTimeout(timeout)
      resolve(null)
    })
  })
}
async function web() {
  const res = await fetch(origin + '/', { redirect: 'error', signal: AbortSignal.timeout(8000) })
  if (!res.ok) return null
  const html = await res.text()
  const bundle = html.match(/assets\/index-[\w-]+\.js/)?.[0]
  if (!bundle || !html.includes('X-AUNA')) return null
  const main = await fetch(origin + '/sauna/main.js', {
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
  })
  if (!main.ok || !main.headers.get('content-type')?.includes('javascript')) return null
  return createHash('sha256')
    .update(bundle)
    .update(await main.text())
    .digest('hex')
}

async function run() {
  const mode = process.argv[2]
  if (mode === '--preview') {
    const { payload } = plan({}, { ...demo(), web: 'preview' }, Date.now())
    console.log('예시 데이터 · 외부 요청 없음\n' + payload.embeds[0].description)
    return
  }
  destination(env)
  if (mode === '--test') return deliver(env, message('연결 테스트', '이 채널로 운영 알림이 도착해요.'))
  if (mode !== undefined && mode !== '--once') throw Error()
  const threshold = Number(env.XAUNA_ALERT_THRESHOLD || 20)
  if (
    !/^[a-f0-9]{64}$/.test(env.XAUNA_MONITOR_SECRET || '') ||
    !Number.isSafeInteger(threshold) ||
    threshold < 1
  )
    throw Error()
  await mkdir(folder, { recursive: true, mode: 0o700 })
  let state = JSON.parse(
    await readFile(path, 'utf8').catch((e) => {
      if (e.code === 'ENOENT') return '{}'
      throw e
    }),
  )
  for (;;) {
    const start = Date.now()
    const [raw, build] = await Promise.all([snapshot(), web().catch(() => null)])
    const next = plan(state, { ...clean(raw), web: build }, Date.now(), threshold)
    try {
      if (next.payload) {
        if (next.daily) {
          const ga = await dailyAnalytics(env).catch(
            () => 'GA4 보고서 조회 실패 · 속성 번호와 열람 권한 확인',
          )
          next.payload.embeds[0].description += '\n\n' + ga
        }
        await deliver(env, next.payload)
      }
      await writeFile(path + '.tmp', JSON.stringify(next.state), { mode: 0o600 })
      await rename(path + '.tmp', path)
      state = next.state
    } catch {
      if (mode === '--once') throw Error()
      console.error('알림 전송 또는 상태 저장 실패 · 다음 주기에 다시 시도합니다.')
    }
    if (mode === '--once') return
    await sleep(Math.max(1000, 60000 - (Date.now() - start)))
  }
}
run().catch(() => {
  console.error('X-AUNA 알림 설정과 연결 상태를 확인하세요. docs/discord.md')
  process.exitCode = 1
})
