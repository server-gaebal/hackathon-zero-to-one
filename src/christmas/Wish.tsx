import { useEffect, useRef, useState } from 'react'
import { Copy, Download, Share2 } from 'lucide-react'
import { Guide } from './Guide'
import { locale, t } from './locale'
import { art } from '../village/world'
import './wish.css'

const themes = [
  { name: t('겨울 숲', 'Winter forest', '冬の森'), sky: '#174b40' },
  { name: t('산타 레드', 'Santa red', 'サンタレッド'), sky: '#ae3038' },
  { name: t('눈 내린 밤', 'Snowy night', '雪の夜'), sky: '#29385f' },
]
const saved = t('카드 다운로드를 시작했어요.', 'Your card is downloading.', 'カードのダウンロードを開始しました。')
const example = t('올겨울엔 더 자주 웃게 해 주세요.', 'I hope we laugh more this winter.', 'この冬はもっと笑えますように。')

function paintCard(ctx: CanvasRenderingContext2D, text: string, sky: string, tree: HTMLImageElement | null) {
  ctx.setTransform(2, 0, 0, 2, 0, 0)
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, 540, 960)
  ctx.strokeStyle = '#ffdfa1'
  ctx.lineWidth = 2
  ctx.strokeRect(24, 24, 492, 912)
  ctx.textAlign = 'center'
  ctx.fillStyle = '#ffdfa1'
  ctx.font = '800 46px "Pretendard Variable", sans-serif'
  ctx.fillText(t('Merry Christmas', 'Merry Christmas', 'メリークリスマス'), 270, 142, 430)
  ctx.fillStyle = '#fff8eb'
  for (let i = 0; i < 48; i++) {
    ctx.beginPath()
    ctx.arc(60 + (i * 163) % 420, 196 + (i * 101) % 421, 2 + i % 4, 0, Math.PI * 2)
    ctx.fill()
  }
  if (tree) ctx.drawImage(tree, 45, 181, 450, 450)
  else {
    ctx.fillStyle = '#ffdfa1'
    ctx.font = '700 54px "Pretendard Variable", sans-serif'
    ctx.fillText('★', 270, 272)
    ctx.fillStyle = '#fff8eb'
    for (let i = 0; i < 3; i++) {
      const y = 280 + i * 76
      const r = 87 + i * 32
      ctx.beginPath()
      ctx.moveTo(270, y)
      ctx.lineTo(270 + r, y + 141)
      ctx.lineTo(270 - r, y + 141)
      ctx.fill()
    }
  }
  ctx.font = '700 34px "Pretendard Variable", sans-serif'
  const lines = ['']
  for (const { segment } of new Intl.Segmenter(locale).segment(text)) {
    const last = lines.length - 1
    const next = lines[last] + segment
    const space = next.lastIndexOf(' ')
    if (ctx.measureText(next).width <= 430) lines[last] = next
    else if (locale === 'en' && space > 0) {
      lines[last] = next.slice(0, space)
      lines.push(next.slice(space + 1))
    } else lines.push(segment)
  }
  lines.forEach((line, i) => ctx.fillText(line.trim(), 270, 780 + (i - (lines.length - 1) / 2) * 49, 430))
}

type WishProps = { onBack: () => void; publicUrl: string; premium: boolean }

export function Wish({ onBack, publicUrl, premium }: WishProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [tree, setTree] = useState<HTMLImageElement | null>()
  useEffect(() => {
    let active = true
    const image = new Image()
    image.src = art('wish-tree')
    image.decode().then(() => { if (active) setTree(image) }, () => { if (active) setTree(null) })
    return () => { active = false }
  }, [])
  const [message, setMessage] = useState('')
  const [theme, setTheme] = useState(themes[0])
  const [preview, setPreview] = useState(false)
  const [notice, setNotice] = useState('')
  const paid = premium && preview
  const text = message.trim() || example
  const sky = paid ? '#663a61' : theme.sky

  useEffect(() => {
    setNotice('')
    const ctx = canvas.current?.getContext('2d')
    if (ctx) paintCard(ctx, text, sky, tree ?? null)
    else setNotice(t('미리보기를 만들 수 없어요. 다른 브라우저에서 열어 주세요.', 'Preview unavailable. Try another browser.', 'プレビューを表示できません。別のブラウザで開いてください。'))
  }, [text, sky, tree])

  async function exportCard(action: 'save' | 'share' | 'copy') {
    setNotice('')
    try {
      if (action === 'copy') {
        const url = new URL(publicUrl, window.location.href)
        await navigator.clipboard.writeText(url.origin + url.pathname)
        setNotice(t('서비스 링크를 복사했어요.', 'Copied the x-mas link.', 'サービスのリンクをコピーしました。'))
        return
      }
      const card = canvas.current
      if (!card?.getContext('2d')) throw new Error()
      const blob = await new Promise<Blob | null>(resolve => card.toBlob(resolve, 'image/png'))
      if (!blob) throw new Error()
      const file = new File([blob], 'wish.png', { type: 'image/png' })
      if (action === 'share') {
        if (!navigator.canShare?.({ files: [file] })) {
          setNotice(t('이 브라우저에서는 이미지를 저장한 뒤 직접 공유해 주세요.', 'Save the image first, then share it from your device.', 'このブラウザでは画像を保存してから共有してください。'))
          return
        }
        await navigator.share({ files: [file], title: 'x-mas · ' + t('크리스마스 소원 카드', 'Christmas wish card', 'クリスマスの願い事カード') })
      } else {
        const link = document.createElement('a')
        link.href = URL.createObjectURL(file)
        link.download = file.name
        link.click()
        setTimeout(() => URL.revokeObjectURL(link.href), 30000)
        setNotice(saved)
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      setNotice(t('요청을 처리하지 못했어요. 브라우저 권한을 확인하고 다시 시도해 주세요.', 'Check your browser permissions and try again.', 'ブラウザの権限を確認して、もう一度お試しください。'))
    }
  }

  return (
    <section className="panel wish">
      <canvas ref={canvas} width={1080} height={1920} role="img" aria-label={`${t('소원 카드 미리보기', 'Wish card preview', '願い事カードのプレビュー')} · ${text}`} />
      <div className="wish-tools">
        {paid ? (
          <>
            <h1>{t('프리미엄 개인 엽서', 'Premium keepsake postcard', 'プレミアムポストカード')}</h1>
            <p>{t('예상 가격 2,900원 · 개인 소장용', 'Estimated price KRW 2,900 · Personal use', '予定価格 2,900ウォン · 個人用')}</p>
            <p className="muted">{t('미리보기만 가능해요. 결제는 준비 중이에요.', 'Preview only. Purchases are not available yet.', 'プレビューのみです。購入は準備中です。')}</p>
            <button className="primary" onClick={() => setPreview(false)}>{t('무료 카드로 돌아가기', 'Back to free card', '無料カードに戻る')}</button>
          </>
        ) : (
          <>
            <div className="actions"><Guide motion={notice === saved ? 'HAPPY' : 'IDLE'}/><h1>{t('소원 카드 만들기', 'Make a wish card', '願い事カードを作る')}</h1></div>
            <label>{t('소원 문구', 'Your wish', '願い事')}
              <input maxLength={36} value={message} placeholder={example}
                onChange={e => setMessage(e.target.value)} />
            </label>
            <p className="muted">{t('이곳에 적은 문구만 카드에 담겨요. 개인정보는 빼 주세요.', 'Only your wish appears on the card. Leave out personal details.', 'カードに載るのはここに書いた願い事だけです。個人情報は書かないでください。')}</p>
            <div className="actions" role="group" aria-label={t('카드 테마', 'Card theme', 'カードのテーマ')}>
              {themes.map(item => (
                <button key={item.name} aria-pressed={theme === item} onClick={() => setTheme(item)}>
                  {item.name}
                </button>
              ))}
            </div>
            <div className="actions">
              <button className="primary" disabled={tree === undefined} onClick={() => exportCard('save')}><Download size={17} /> {t('이미지 저장', 'Save image', '画像を保存')}</button>
              <button disabled={tree === undefined} onClick={() => exportCard('share')}><Share2 size={17} /> {t('카드 공유', 'Share card', 'カードを共有')}</button>
            </div>
            <button onClick={() => exportCard('copy')}><Copy size={17} /> {t('서비스 링크 복사', 'Copy x-mas link', 'サービスのリンクをコピー')}</button>
            {premium && <button onClick={() => setPreview(true)}>{t('프리미엄 개인 엽서 보기', 'Preview a premium postcard', 'プレミアムポストカードを見る')}</button>}
          </>
        )}
        {notice && <p role="status">{notice}</p>}
        <button onClick={onBack}>{t('돌아가기', 'Back', '戻る')}</button>
      </div>
    </section>
  )
}
