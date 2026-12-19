import { useEffect, useRef, useState } from 'react'
import { Copy, Download, Share2 } from 'lucide-react'
import { Guide } from './Guide'
import './wish.css'

const themes = [
  { name: '겨울 숲', sky: '#174b40' },
  { name: '산타 레드', sky: '#ae3038' },
  { name: '눈 내린 밤', sky: '#29385f' },
]
const saved = '카드 다운로드를 시작했어요.'
const example = '올겨울엔 더 자주 웃게 해 주세요.'

function paintCard(ctx: CanvasRenderingContext2D, text: string, sky: string) {
  ctx.setTransform(2, 0, 0, 2, 0, 0)
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, 540, 960)
  ctx.strokeStyle = '#ffdfa1'
  ctx.lineWidth = 2
  ctx.strokeRect(24, 24, 492, 912)
  ctx.textAlign = 'center'
  ctx.fillStyle = '#ffdfa1'
  ctx.font = 'italic bold 46px Georgia, serif'
  ctx.fillText('Merry Christmas', 270, 142)
  ctx.font = '54px serif'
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
  for (let i = 0; i < 48; i++) {
    ctx.beginPath()
    ctx.arc(60 + (i * 163) % 420, 196 + (i * 101) % 421, 2 + i % 4, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.font = 'bold 34px sans-serif'
  const lines = ['']
  for (const { segment } of new Intl.Segmenter('ko').segment(text)) {
    const last = lines.length - 1
    if (ctx.measureText(lines[last] + segment).width > 430) lines.push(segment)
    else lines[last] += segment
  }
  lines.forEach((line, i) => ctx.fillText(line.trim(), 270, 780 + (i - (lines.length - 1) / 2) * 49, 430))
}

type WishProps = { onBack: () => void; publicUrl: string; premium: boolean }

export function Wish({ onBack, publicUrl, premium }: WishProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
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
    if (ctx) paintCard(ctx, text, sky)
    else setNotice('미리보기를 만들 수 없어요. 다른 브라우저에서 열어 주세요.')
  }, [text, sky])

  async function exportCard(action: 'save' | 'share' | 'copy') {
    setNotice('')
    try {
      if (action === 'copy') {
        const url = new URL(publicUrl, window.location.href)
        await navigator.clipboard.writeText(url.origin + url.pathname)
        setNotice('서비스 링크를 복사했어요.')
        return
      }
      const card = canvas.current
      if (!card?.getContext('2d')) throw new Error()
      const blob = await new Promise<Blob | null>(resolve => card.toBlob(resolve, 'image/png'))
      if (!blob) throw new Error()
      const file = new File([blob], 'wish.png', { type: 'image/png' })
      if (action === 'share') {
        if (!navigator.canShare?.({ files: [file] })) {
          setNotice('이 브라우저에서는 이미지를 저장한 뒤 직접 공유해 주세요.')
          return
        }
        await navigator.share({ files: [file], title: '크리스마스 소원 카드' })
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
      setNotice('요청을 처리하지 못했어요. 브라우저 권한을 확인하고 다시 시도해 주세요.')
    }
  }

  return (
    <section className="panel wish">
      <canvas ref={canvas} width={1080} height={1920} role="img" aria-label={`소원 카드 미리보기 · ${text}`} />
      <div className="wish-tools">
        {paid ? (
          <>
            <h1>프리미엄 개인 엽서</h1>
            <p>예상 가격 2,900원 · 개인 소장용</p>
            <p className="muted">미리보기만 가능해요. 결제는 준비 중이에요.</p>
            <button className="primary" onClick={() => setPreview(false)}>무료 카드로 돌아가기</button>
          </>
        ) : (
          <>
            <div className="actions"><Guide motion={notice === saved ? 'HAPPY' : 'IDLE'}/><h1>소원 카드 만들기</h1></div>
            <label>소원 문구
              <input maxLength={36} value={message} placeholder={example}
                onChange={e => setMessage(e.target.value)} />
            </label>
            <p className="muted">이곳에 적은 문구만 카드에 담겨요. 개인정보는 빼 주세요.</p>
            <div className="actions" role="group" aria-label="카드 테마">
              {themes.map(item => (
                <button key={item.name} aria-pressed={theme === item} onClick={() => setTheme(item)}>
                  {item.name}
                </button>
              ))}
            </div>
            <div className="actions">
              <button className="primary" onClick={() => exportCard('save')}><Download size={17} /> 이미지 저장</button>
              <button onClick={() => exportCard('share')}><Share2 size={17} /> 카드 공유</button>
            </div>
            <button onClick={() => exportCard('copy')}><Copy size={17} /> 서비스 링크 복사</button>
            {premium && <button onClick={() => setPreview(true)}>프리미엄 개인 엽서 보기</button>}
          </>
        )}
        {notice && <p role="status">{notice}</p>}
        <button onClick={onBack}>돌아가기</button>
      </div>
    </section>
  )
}
