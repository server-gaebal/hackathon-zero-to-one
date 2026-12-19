import { art } from './world'
import './snow-game.css'

const options = {
  hat: { label: '모자', items: { beanie: '털모자', muffs: '귀마개', top: '실크햇' } },
  scarf: { label: '목도리', items: { red: '체리', mint: '민트', blue: '남색' } },
  face: { label: '표정', items: { joy: '활짝', smile: '미소', wink: '윙크', laugh: '꺄르르' } },
}
type Part = keyof typeof options
export type Outfit = { [K in Part]: keyof (typeof options)[K]['items'] }
export const classic: Outfit = { hat: 'beanie', scarf: 'red', face: 'joy' }
export function portrait({ hat, scarf, face }: Outfit, tiers: 2 | 3 = 2) {
  if (tiers === 3) return art(`popo3-${hat}-${scarf}-${face}`)
  return art(
    hat === 'beanie' && scarf === 'red' && face === 'joy' ? 'popo' : `popo-${hat}-${scarf}-${face}`,
  )
}
export function describe({ hat, scarf, face }: Outfit) {
  return [options.hat.items[hat], options.scarf.items[scarf] + ' 목도리', options.face.items[face]].join(
    ', ',
  )
}

export function SnowWardrobe({ outfit, change }: { outfit: Outfit; change: (next: Outfit) => void }) {
  return (
    <div className="snow-wardrobe">
      {(Object.keys(options) as Part[]).map((part) => {
        const { label, items } = options[part]
        return (
          <div role="group" aria-label={label} key={part} className={'snow-pick ' + part}>
            <span>{label}</span>
            {Object.entries(items).map(([id, name]) => (
              <button
                key={id}
                aria-pressed={outfit[part] === id}
                onClick={() => change({ ...outfit, [part]: id })}
              >
                {part === 'scarf' ? (
                  <i className={'wool ' + id} aria-hidden />
                ) : (
                  <i className="snow-sample" aria-hidden>
                    <img src={portrait({ ...classic, [part]: id })} alt="" draggable={false} />
                  </i>
                )}
                {name}
              </button>
            ))}
          </div>
        )
      })}
    </div>
  )
}
