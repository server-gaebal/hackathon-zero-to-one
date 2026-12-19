import { useRef, useState } from 'react'
import { client, signOutGoogle } from './google'
import { locale, t } from './locale'

export function Account({ owner, busy, logout, reset }: {
  owner: string | null
  busy: boolean
  logout: () => void
  reset: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [status, setStatus] = useState<'idle' | 'deleting' | 'failed'>('idle')
  const deleting = status === 'deleting'
  const lang = locale === 'ko' ? '' : '?lang=' + locale
  async function withdraw() {
    if (!owner || !client || busy || deleting) return
    setStatus('deleting')
    try {
      const { error } = await client.rpc('delete_my_account', { expected_owner: owner })
      if (error) throw error
    } catch {
      setStatus('failed')
      return
    }
    try {
      await signOutGoogle()
      window.alert(t('메리포스트에서 탈퇴했어요.', 'Your Merry Post account has been deleted.', '退会が完了しました。'))
    } catch {
      window.alert(t('탈퇴했어요. 이 기기의 사이트 데이터도 지워 주세요.',
        'Account deleted. Please clear site data on this device.', '退会が完了しました。この端末のサイトデータを削除してください。'))
    }
    reset()
  }

  return <>
    <nav className="account">
      <a href={'/privacy.html' + lang} target="_blank" rel="noopener noreferrer">{t('개인정보 처리방침', 'Privacy policy', 'プライバシーポリシー')}</a>
      <a href={'/terms.html' + lang} target="_blank" rel="noopener noreferrer">{t('이용약관', 'Terms of use', '利用規約')}</a>
      {owner && <>
        <button disabled={busy} onClick={logout}>{t('로그아웃', 'Sign out', 'ログアウト')}</button>
        <button disabled={busy} onClick={() => {
          setStatus('idle')
          dialog.current?.showModal()
        }}>{t('회원 탈퇴', 'Delete account', '退会')}</button>
      </>}
    </nav>
    <dialog aria-labelledby="withdraw-title" ref={dialog} onCancel={event => {
      if (deleting) event.preventDefault()
    }}>
      <h2 id="withdraw-title">{t('메리포스트에서 탈퇴할까요?', 'Delete your Merry Post account?', 'Merry Post を退会しますか？')}</h2>
      <p>{t('계정과 모든 편지, 비교값, 연결된 대화와 신고가 삭제돼요. 복구할 수 없어요. Google 계정은 유지돼요.',
        'Your account, letters, matching data, chats and related reports will be permanently deleted. Your Google account stays intact.',
        'アカウント、手紙、照合データ、関連する会話と通報をすべて削除します。元に戻せません。Google アカウントは残ります。')}</p>
      {status === 'failed' && <p className="error" role="alert">{t('탈퇴를 확인하지 못했어요. 새로고침 후 다시 시도해 주세요.',
        'Could not confirm deletion. Reload and try again.', '退会を確認できませんでした。再読み込みしてお試しください。')}</p>}
      <div className="actions">
        <button disabled={deleting} onClick={() => dialog.current?.close()}>{t('취소', 'Cancel', 'キャンセル')}</button>
        <button className="primary" disabled={busy || deleting} onClick={withdraw}>
          {deleting ? t('삭제 중…', 'Deleting…', '削除中…') : t('탈퇴하고 모두 삭제', 'Permanently delete', '退会してすべて削除')}
        </button>
      </div>
    </dialog>
  </>
}
