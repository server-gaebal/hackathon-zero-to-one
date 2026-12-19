import { useEffect, useState } from 'react'
import { client } from './google'
import { locale, t } from './locale'

type Props = { owner: string; sealedAt: string; accepting: boolean; busy: boolean }

async function preference(owner: string, sealedAt: string, enabled?: boolean) {
  const response = await client?.rpc('memory_notifications', {
    expected_owner: owner, expected_seal: sealedAt,
    ...(enabled === undefined ? {} : { enabled, language: locale }),
  })
  if (response?.error || typeof response?.data !== 'boolean') throw new Error('Email preference unavailable')
  return response.data
}

export function MailAlerts({ owner, sealedAt, accepting, busy }: Props) {
  const [state, setState] = useState<boolean | 'loading' | 'error'>('loading')
  useEffect(() => {
    let active = true
    preference(owner, sealedAt).then(value => {
      if (active) setState(value)
    }, () => { if (active) setState('error') })
    return () => { active = false }
  }, [owner, sealedAt])

  async function update(enabled?: boolean) {
    setState('loading')
    try {
      setState(await preference(owner, sealedAt, enabled))
    } catch {
      setState('error')
    }
  }

  if (!accepting && state === false) return null
  if (state === 'loading') return <p role="status">{t('알림 설정 확인 중…', 'Checking email settings…', '通知設定を確認中…')}</p>
  if (state === 'error') return <>
    <p role="alert" className="error">{t('알림 설정을 확인하지 못했어요.', 'Could not confirm email settings.', '通知設定を確認できませんでした。')}</p>
    <button disabled={busy} onClick={() => update()}>{t('알림 설정 다시 확인', 'Check email settings again', '通知設定を再確認')}</button>
  </>
  return <div className="letter-summary">
    <strong role="status">{state ? t('이메일 알림 사용 중', 'Email reminders on', 'メール通知オン')
      : t('이메일 알림 받기 (선택)', 'Optional email reminders', 'メール通知（任意）')}</strong>
    <p className="muted">{t(
      '신청하면 매칭 여부와 관계없이 결과 공개와 양측 대화 동의를 Google 계정의 확인된 이메일로 최대 두 번 알려 드려요. 편지 내용과 결과는 메일에 적지 않아요.',
      'Get up to two reminders at your verified Google address when results open, even without a match, and when both people agree to chat. Emails contain no letters or results.',
      'マッチの有無にかかわらず、結果の公開時と二人がチャットに同意したときに、Google アカウントの確認済みアドレスに合計2回まで通知します。手紙の内容や結果は記載しません。')}</p>
    <p className="muted">{t(
      '언제든 취소할 수 있어요. 알림 설정은 편지를 삭제하거나 시즌이 끝날 때까지 보관해요.',
      'Cancel anytime. We keep your settings until you delete your letter or the season ends.',
      'いつでも解除できます。通知設定は手紙の削除時またはシーズン終了時まで保存します。')}</p>
    <button disabled={busy} onClick={() => update(!state)}>{state
      ? t('이메일 알림 취소', 'Cancel email reminders', 'メール通知を解除')
      : t('이메일 알림 신청', 'Enable email reminders', 'メール通知を申し込む')}</button>
  </div>
}
