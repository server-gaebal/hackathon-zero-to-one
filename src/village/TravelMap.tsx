import { Heart, MailOpen, MapPin, Snowflake } from 'lucide-react'
import { activities, plazas, type Plaza } from './plazas'
import { art } from './world'
import './travel-map.css'

type Props = {
  place: Plaza
  close: () => void
  stories: () => void
  dates: () => void
}

export function TravelMap({ place, close, stories, dates }: Props) {
  return (
    <div className="atlas">
      <div className="atlas-eyebrow" aria-hidden="true">
        <Snowflake size={15} /> X-MAS VILLAGE
      </div>
      <h2 id="panel-title">겨울 마을 지도</h2>
      <div className="atlas-islands" role="navigation" aria-label="마을 이동">
        {(Object.keys(plazas) as Plaza[]).map((id) => (
          <a
            key={id}
            href={'#' + id}
            aria-current={place === id ? 'location' : undefined}
            onClick={(event) => {
              if (place === id) {
                event.preventDefault()
                close()
              }
            }}
          >
            <img alt="" src={art('atlas-' + id)} width="600" height="530" />
            <span>
              {place === id && <MapPin size={16} aria-label="현재 위치" />}
              {plazas[id]}
            </span>
            <small>{activities[id]}</small>
          </a>
        ))}
      </div>
      <div className="atlas-actions">
        {import.meta.env.DEV && location.protocol !== 'file:' && (
          <button onClick={() => window.open('./?maker', '_blank', 'noopener')}>맵 메이커</button>
        )}
        <button onClick={stories}>
          <MailOpen size={18} /> 사연 게시판
        </button>
        {location.protocol !== 'file:' && (
          <button aria-label="새로운 인연 · 소개팅" onClick={dates}>
            <Heart size={18} /> 소개팅
          </button>
        )}
      </div>
    </div>
  )
}
