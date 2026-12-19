import { useRef, useState } from 'react'
import { BellRing, MailOpen } from 'lucide-react'
import { t } from './christmas/locale'
import { previewLimit } from './village/dateModel'
import './matchOffer.css'

type Props = {
  product: 'alert' | 'greeting'
  onConfirm: () => void
  live?: boolean
  demo?: boolean
  disabled?: boolean
}

export function MatchOffer({ product, onConfirm, disabled, live, demo }: Props) {
  const modal = useRef<HTMLDialogElement>(null)
  const alert = product === 'alert'
  const title = alert ? t('매칭 이메일 알림', 'Match email alert', 'マッチ通知メール') : '한마디 전문 열람'
  const price = t('1,100원', 'KRW 1,100', '1,100ウォン')
  const details = demo ? '가상 상대와 매칭됐을 때 받을 이메일을 이 화면에서 확인해 보세요.' : live ? "이번 소개팅에서 매칭되면 이 창에 이메일 미리보기가 떠요. 창을 닫으면 체험이 끝나요." : alert
    ? t('이 편지에 매칭이 생기면 받을 이메일을 미리 볼 수 있어요.', 'Preview the email you would receive if this letter matches.', 'マッチした時のメールをプレビューできます。')
    : '이번에 받은 한마디 한 통을 대화가 끝날 때까지 읽을 수 있어요.'
  const free = demo ? '나중에 보기' : live ? "알림 없이 기다리기" : alert ? t('편지함에서 무료로 확인하기', 'Check mailbox for free', '郵便受けで無料で確認') : `${previewLimit}자만 무료로 보기`
  const Icon = alert ? BellRing : MailOpen
  return (
    <section className="match-offer">
      <button className="offer-open" type="button" disabled={disabled} onClick={() => modal.current?.showModal()}>
        <Icon size={19} aria-hidden /> {title} · {price} {t('체험', 'preview', '体験')}
      </button>
      <dialog className="offer-dialog" aria-label={title} ref={modal}
        onCancel={e => e.stopPropagation()} onClick={e => e.stopPropagation()}>
        <header>
          <Icon size={26} aria-hidden />
          <h2>{title}</h2>
          <p>{details}</p>
        </header>
        <div>
          <div className="offer-item"><strong>{title}</strong><b>{price}</b></div>
          <p>{t('1회 체험이에요. 실제 청구나 이메일 발송은 없어요.', 'One-time preview. No charge or email delivery.', '一度だけの体験です。請求やメール送信はありません。')}</p>
          <div className="offer-buttons">
            <button type="button" onClick={() => modal.current?.close()}>{free}</button>
            <button type="button" disabled={disabled} onClick={() => { modal.current?.close(); onConfirm() }}>
              {alert ? t('알림 체험하기', 'Try alert', '通知を体験') : '결제 체험하고 전문 열기'}
            </button>
          </div>
        </div>
      </dialog>
    </section>
  )
}

export function AlertDemo({ disabled }: { disabled?: boolean }) {
  const [preview, setPreview] = useState(false)
  return <section className="alert-demo">
    {preview ? <div role="status">
      <strong>{t('매칭 이메일 미리보기', 'Match email preview', 'メールのプレビュー')}</strong>
      <p>{t('두 사람의 기억이 닿았어요. X우체국 편지함에서 매칭을 확인해 보세요.', 'Your memories matched. Check your X Post mailbox.', '二人の思い出がつながりました。郵便受けをご確認ください。')}</p>
      <button type="button" onClick={() => setPreview(false)}>{t('미리보기 닫기', 'Close preview', '閉じる')}</button>
    </div> : <MatchOffer product="alert" disabled={disabled} onConfirm={() => setPreview(true)} />}
    <small>{t('체험에서는 결제와 이메일 발송을 하지 않아요. 편지함 조회는 무료예요.', 'No charge or email delivery. Checking your mailbox is free.', '請求やメール送信はありません。郵便受けの確認は無料です。')}</small>
  </section>
}
