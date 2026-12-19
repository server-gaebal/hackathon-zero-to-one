import { useRef, type CSSProperties } from 'react'
import { BookOpen, Cloud, CodeXml, ExternalLink, Sparkles } from 'lucide-react'
import { inquiries, placements, type Promotion, type PublicPlaza } from './promotions'
import { art } from './world'
import './billboards.css'

const icons = { spark: Sparkles, cloud: Cloud, code: CodeXml, book: BookOpen }
function Poster({ ad }: { ad: Promotion }) {
  if ('thumbnail' in ad) {
    return <img className="ad-thumbnail" src={ad.thumbnail} alt="" />
  }
  const Icon = icons[ad.icon]
  return (
    <span className="board-face">
      {ad.poster ? <img src={art(ad.poster)} alt="" /> : <Icon aria-hidden />}
      <span>
        {ad.name}
        <small>{ad.caption}</small>
      </span>
    </span>
  )
}

const sides = ['left', 'right'] as const

// Move the signs with the scene without re-rendering React on each animation frame.
export function useBillboards() {
  const ref = useRef<HTMLDivElement>(null)
  const last = useRef({ node: null as HTMLDivElement | null, x: 0, y: 0 })
  function position(x: number, y: number) {
    const node = ref.current
    if (!node) return
    const dx = Math.round(x),
      dy = Math.round(y)
    if (last.current.node === node && last.current.x === dx && last.current.y === dy) return
    node.style.transform = `translate3d(${dx}px,${dy}px,0)`
    last.current = { node, x: dx, y: dy }
  }
  return { ref, position }
}

type BoardProps = {
  place: PublicPlaza
  boards: ReturnType<typeof useBillboards>
  onSelect: (ad: Promotion) => void
}

export function Billboards({ place, boards, onSelect }: BoardProps) {
  return (
    <div className="v-billboards" ref={boards.ref}>
      {sides.map((side) => {
        const ad = placements[place][side]
        if (!ad) return null
        if (Array.isArray(ad)) {
          if (!ad.length) return null
          return (
            <div className={`v-board ad-list ${side}`} key={side}>
              {ad.map((item) => (
                <button
                  className="ad-row"
                  key={item.url}
                  aria-label={`광고 · ${item.name} ${item.caption}`}
                  style={{ '--paint': item.color } as CSSProperties}
                  onClick={() => onSelect(item)}
                >
                  <Poster ad={item} />
                  <span>{item.name}</span>
                </button>
              ))}
              <span className="board-tag">광고</span>
            </div>
          )
        }
        return (
          <button
            className={'v-board ' + side}
            key={side}
            aria-label={`광고 · ${ad.name} ${ad.caption}`}
            style={{ '--paint': ad.color } as CSSProperties}
            onClick={() => onSelect(ad)}
          >
            <img className="board-stand" src={art('ad-stand')} alt="" />
            <Poster ad={ad} />
            <span className="board-tag">광고</span>
          </button>
        )
      })}
    </div>
  )
}

export function PromotionCard({
  ad,
  place,
  title,
}: {
  ad: Promotion
  place: PublicPlaza
  title: string
}) {
  const inquiry = inquiries[place]
  return (
    <div className="v-promotion" style={{ '--paint': ad.color } as CSSProperties}>
      <small>{title} · {place === 'common' ? '광고 시안' : '광고'}</small>
      <h2 id="panel-title">
        <Poster ad={ad} />
        {'thumbnail' in ad && `${ad.name} · ${ad.caption}`}
      </h2>
      <p>{ad.description}</p>
      <a href={ad.url} target="_blank" rel="noopener noreferrer sponsored">
        {new URL(ad.url).hostname.replace(/^www\./, '')} <ExternalLink size={18} />
      </a>
      {inquiry && (
        <a className="ad-inquiry" target="_blank" rel="noopener noreferrer" href={inquiry}>
          {title} 광고 문의
        </a>
      )}
    </div>
  )
}
