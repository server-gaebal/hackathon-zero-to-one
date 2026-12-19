import { useState } from 'react'
import { Gift, Link2, Snowflake, Star } from 'lucide-react'
import { collection, flavors, giftHash, treats, type Letter, type Treat } from './treats'

export function Candy({ id }: { id: Treat }) {
  return (
    <span className={'candy ' + id} aria-hidden="true">
      {id === 'gold' && <Star size={18} fill="#fff9bc" />}
      {id === 'coal' && <Snowflake size={18} />}
    </span>
  )
}

export function TreatBox({ choose, selected }: { choose: (id: Treat) => void; selected?: Treat }) {
  const [owned] = useState(collection)
  return (
    <>
      <div className="treat-grid">
        {flavors.map((id) => {
          const item = treats[id]
          const unlocked = owned.includes(id)
          return (
            <button
              key={id}
              disabled={!unlocked}
              aria-pressed={selected === id}
              onClick={() => choose(id)}
            >
              <Candy id={id} />
              {item.name}
              <small>
                {!unlocked ? item.hint : item.sticker ? item.sticker + ' 스티커 포함' : item.stars}
              </small>
            </button>
          )
        })}
      </div>
      <p className="v-note">
        {owned.length}/4 수집 ·{' '}
        {owned.length
          ? '선물을 골라 편지에 넣어 보세요. 여러 번 선물할 수 있어요.'
          : '모닥불 광장에서 구우면 여기에 모여요.'}
      </p>
    </>
  )
}

export function Present({ id }: { id: Treat }) {
  const [opened, reveal] = useState(false)
  return opened ? (
    <div className="gift-open" role="status">
      <Candy id={id} />
      {treats[id].name}
      {treats[id].sticker && <small> + {treats[id].sticker} 스티커</small>}
    </div>
  ) : (
    <button className="v-primary" onClick={() => reveal(true)}>
      <Gift /> 동봉된 선물 열기
    </button>
  )
}

export function Share({ letter }: { letter: Letter }) {
  const [copy, setCopy] = useState('')
  async function share() {
    const url = location.origin + location.pathname + giftHash(letter)
    try {
      await navigator.clipboard.writeText(url)
      setCopy('복사했어요')
    } catch {
      setCopy(url)
    }
  }
  if (!letter.gift || location.protocol === 'file:') return null
  return (
    <>
      <p className="v-note">
        링크에 본문과 선물이 포함돼요. 링크를 가진 누구나 읽을 수 있으니 개인 정보는 적지 마세요.
        {['localhost', '127.0.0.1'].includes(location.hostname) &&
          ' 이 로컬 주소는 같은 컴퓨터에서만 열려요.'}
      </p>
      <button className="v-back" onClick={share}>
        <Link2 /> 선물 편지 링크 복사
      </button>
      {copy.startsWith('http') ? (
        <input readOnly aria-label="공유 링크" value={copy} onFocus={(e) => e.target.select()} />
      ) : (
        <span role="status">{copy}</span>
      )}
    </>
  )
}
