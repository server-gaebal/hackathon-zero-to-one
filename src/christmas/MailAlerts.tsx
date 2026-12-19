import { useEffect, useState } from 'react'
import { startAlertCheckout } from './alertCheckout'
import { client } from './google'
import { locale, t } from './locale'

type Props = { owner: string; sealedAt: string; enabled: boolean; waiting: boolean; busy: boolean }
type Status = 'available' | 'active' | 'paused' | 'sent' | 'unavailable'

async function preference(owner: string, sealedAt: string): Promise<Status> {
  const response = await client?.rpc('memory_alert_status', { expected_owner: owner, expected_seal: sealedAt })
  const value = response?.data
  if (!response?.error && (value === 'available' || value === 'active' || value === 'paused' ||
    value === 'sent' || value === 'unavailable')) return value
  throw new Error('Email preference unavailable')
}

export function MailAlerts({ owner, sealedAt, enabled, waiting, busy }: Props) {
  const [state, setState] = useState<Status | 'loading' | 'error'>('loading')
  const [consent, setConsent] = useState(false)
  const [checkout, setCheckout] = useState<'idle' | 'starting' | 'error'>('idle')
  useEffect(() => {
    if (!enabled) return
    let active = true
    preference(owner, sealedAt).then(value => {
      if (active) setState(value)
    }, () => { if (active) setState('error') })
    return () => { active = false }
  }, [owner, sealedAt, enabled])

  async function update(subscribe?: boolean) {
    setState('loading')
    try {
      if (subscribe !== undefined) {
        const response = await client?.rpc('memory_notifications', {
          expected_owner: owner, expected_seal: sealedAt, enabled: subscribe, language: locale,
        })
        if (!response || response.error || response.data !== subscribe) throw new Error()
      }
      setState(await preference(owner, sealedAt))
    } catch {
      setState('error')
    }
  }

  async function pay() {
    if (!enabled || !waiting || !consent || state !== 'available' || checkout === 'starting') return
    setCheckout('starting')
    try {
      await startAlertCheckout(owner, sealedAt, locale)
    } catch {
      setCheckout('error')
    }
  }

  if (enabled && state === 'loading') return <p role="status">{t('알림 설정 확인 중…', 'Checking email settings…', '通知設定を確認中…')}</p>
  if (enabled && state === 'error') return <>
    <p role="alert" className="error">{t('알림 설정을 확인하지 못했어요.', 'Could not confirm email settings.', '通知設定を確認できませんでした。')}</p>
    <button disabled={busy} onClick={() => update()}>{t('알림 설정 다시 확인', 'Check email settings again', '通知設定を再確認')}</button>
  </>
  if (enabled && state === 'sent') return <p role="status">{t('매칭 이메일을 보냈어요.', 'Match email sent.', 'マッチ通知メールを送りました。')}</p>
  if (enabled && (state === 'active' || state === 'paused')) return <div className="letter-summary stack">
    <strong role="status">{state === 'active' ? t('이메일 알림 사용 중', 'Email alert on', 'メール通知オン')
      : t('이메일 알림 꺼짐', 'Email alert off', 'メール通知オフ')}</strong>
    <p>{t('이 편지의 매칭 알림은 이미 결제했어요. 다시 켜도 추가 요금은 없어요.',
      'Your alert for this letter is paid. Turning it back on is free.',
      'この手紙の通知は支払い済みです。再開しても追加料金はかかりません。')}</p>
    <button disabled={busy} onClick={() => update(state === 'paused')}>{state === 'active'
      ? t('이메일 알림 끄기', 'Turn off email alert', 'メール通知をオフにする')
      : t('이메일 알림 다시 켜기', 'Resume email alert', 'メール通知を再開')}</button>
  </div>
  if (!waiting || (enabled && state !== 'available')) return null

  const disabled = busy || checkout === 'starting'
  return <div className="letter-summary stack">
    <strong>{t('매칭 이메일 알림 · 990원 (선택)', 'Optional match email · KRW 990', 'マッチ通知メール・990ウォン（任意）')}</strong>
    <p>{t(
      '이 편지에 매칭이 생기면 Google 계정 이메일로 한 번 알려 드려요. 매칭이 없으면 메일을 보내지 않아요.',
      'Get one email at your Google address if this letter finds a match. No match means no email.',
      'この手紙がマッチしたときだけ、Google アカウントのメールアドレスに一度お知らせします。')}</p>
    {!enabled ? <p className="muted">{t('이 데모에서는 결제와 이메일 발송을 지원하지 않아요.',
      'Payment and email delivery are unavailable in this demo.', 'このデモでは決済とメール送信は利用できません。')}</p>
    : <>
      <p className="muted">{t('한 번만 결제해요. 편지를 삭제하거나 시즌이 끝나면 알림도 끝나요.',
        'One-time purchase. The alert expires when you delete this letter or the season ends.',
        'お支払いは一度だけです。手紙の削除またはシーズン終了で通知も終了します。')}</p>
      <label><input type="checkbox" disabled={disabled} checked={consent} onChange={e => setConsent(e.target.checked)} />
        {t('매칭 이메일 수신과 990원 결제에 동의합니다.', 'I agree to receive a match email and pay KRW 990.', 'マッチ通知メールの受信と990ウォンの支払いに同意します。')}</label>
      {checkout === 'error' && <p role="alert">{t('결제창을 열지 못했어요. 매칭 상태를 다시 확인해 주세요.',
        'Could not open checkout. Check your match status again.', '決済画面を開けませんでした。マッチ状況を再確認してください。')}</p>}
      <button disabled={disabled || !consent} onClick={pay}>{t('990원 결제하기', 'Pay KRW 990', '990ウォンを支払う')}</button>
    </>}
  </div>
}
