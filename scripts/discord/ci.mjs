import { deliver, message } from './send.mjs'
const env = process.env
if (env.DISCORD_WEBHOOK_URL || (env.DISCORD_BOT_TOKEN && env.DISCORD_CHANNEL_ID)) {
  const status = env.XAUNA_CI_STATUS
  const ok = status === 'success'
  const type = env.XAUNA_CI_KIND === 'deployment_status' ? '운영 배포' : 'PR 검사'
  const url = 'https://github.com/x-mas-labs/hackathon-zero-to-one/actions'
  try {
    await deliver(
      env,
      message(
        type + (ok ? ' 성공' : ' 실패'),
        '[GitHub에서 확인](' + url + ')',
        ok ? 0x20795c : 0xbd411a,
      ),
    )
  } catch {
    console.error('운영 채널에 알림을 보내지 못했습니다.')
    process.exitCode = 1
  }
}
