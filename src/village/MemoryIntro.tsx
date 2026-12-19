import { art } from './world'
import './MemoryIntro.css'

const scenes = [
  [0, '첫눈이 내리면', '헤어진 그 사람이 생각나요.'],
  [3300, '둘이 처음 만난 곳, 연인이 된 날…', '각자 여섯 가지 기억을 적어요.'],
  [7100, 'X 매칭 · 추후 예정', '닮은 기억을 찾는 기능을 준비 중이에요.'],
  [10100, '익명 대화 · 추후 예정', '두 사람의 동의가 필요해요.'],
  [13400, '마을 게시판', '다시 만난 이야기도 읽어 보세요.'],
] as const
const stars = [
  [300, 102],
  [193, 58],
  [148, 208],
  [300, 334],
  [452, 208],
  [407, 58],
] as const
const path =
  'M300 102 Q247 39 193 58 Q89 99 148 208 Q193 272 300 334 Q407 272 452 208 Q511 99 407 58 Q353 39 300 102'

function Sky() {
  return (
    <svg className="mi-sky" viewBox="0 0 1400 900" preserveAspectRatio="xMidYMax slice" aria-hidden>
      <defs>
        <linearGradient id="mi-dusk" x2="0" y2="1">
          <stop stopColor="#080e2d" />
          <stop offset=".6" stopColor="#293670" />
          <stop offset=".85" stopColor="#ae7088" />
          <stop offset="1" stopColor="#ffbd88" />
        </linearGradient>
        <radialGradient id="mi-light">
          <stop stopColor="#ffc0ab" stopOpacity=".36" />
          <stop offset="1" stopColor="#ff9366" stopOpacity="0" />
        </radialGradient>
        <g id="mi-house">
          <path fill="#563b63" d="M-20 0v-26l20-20 20 20V0z" />
          <path fill="#e6dcfa" d="M-28-22 0-51l28 29h-9L0-40l-19 18z" />
          <circle cy="-14" r="40" fill="url(#mi-light)" />
          <path fill="#ffde96" d="M-12-18h7v10h-7zm16 0h7v10H4z" />
        </g>
      </defs>
      <path fill="url(#mi-dusk)" d="M0 0h1400v900H0z" />
      {Array.from({ length: 205 }, (_, i) => (
        <circle
          key={i}
          cx={(i * 717) % 1400}
          cy={(i * i * 59 + 53 * i) % 690}
          r={0.5 + (i % 4) * 0.34}
          opacity={0.21 + (i % 6) * 0.11}
          fill="#fffbe8"
        />
      ))}
      <path fill="#665b90" d="M0 530 210 660 320 580 550 695 740 650 845 683 1070 530 1400 651V900H0Z" />
      <path fill="#393967" d="M0 720Q190 545 580 729L970 667 1170 594 1400 680V900H0Z" />
      <ellipse fill="url(#mi-light)" cx="700" cy="709" rx="490" ry="172" />
      {Array.from({ length: 36 }, (_, i) => (
        <use
          key={i}
          href="#mi-house"
          transform={`translate(${i * 41} ${717 + Math.sin(i * 0.43) * 18}) scale(${0.57 + (i % 5) * 0.14})`}
        />
      ))}
      <path fill="#9ea8d5" d="M0 691Q260 658 670 745Q1000 671 1400 711V900H0Z" />
      {Array.from({ length: 48 }, (_, i) => (
        <path
          key={i}
          fill="#22284f"
          transform={`translate(${i * 30} 757) scale(${0.2 + Math.abs(i - 23) * 0.042 + (i % 5) * 0.15})`}
          d="M0-120-21-64H-12L-32-31H-21L-41 0H41L21-31H32L12-64H21Z"
        />
      ))}
      <path fill="#d5defd" d="M0 757Q360 654 700 774Q1010 663 1400 736V900H0Z" />
      <path fill="#a4b6e5" d="M0 735Q430 797 730 788T1400 728V900H0Z" />
      <path fill="#7687bb" d="M0 799Q780 918 1400 786V900H0Z" />
    </svg>
  )
}

function Constellation() {
  return (
    <svg className="mi-map" viewBox="0 0 600 400" aria-hidden>
      <defs>
        <radialGradient id="mi-gold">
          <stop stopColor="#ffe096" stopOpacity=".86" />
          <stop offset="1" stopColor="#ffb146" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path
        className="mi-thread"
        d={path}
        fill="none"
        stroke="#ffdda2"
        strokeWidth="2.5"
        pathLength="1"
      />
      {stars.map(([x, y], i) => (
        <g key={x + '-' + y} transform={`translate(${x} ${y})`}>
          <g className="mi-star" style={{ animationDelay: 3.35 + i * 0.55 + 's' }}>
            <circle r="39" fill="url(#mi-gold)" />
            <path fill="#fffae6" d="M0-25Q3-3 17 0 3 3 0 25-3 3-17 0-3-3 0-25" />
          </g>
        </g>
      ))}
      <g className="mi-seal">
        <path
          d="M300 248C276 227 212 183 262 158Q284 147 300 171Q316 147 338 158C388 183 324 227 300 248"
          fill="#ff8784"
          stroke="#ffd0a3"
          strokeWidth="4"
        />
        <path
          d="M259 185Q258 173 270 171"
          fill="none"
          stroke="#fff7d7"
          strokeWidth="6"
          strokeLinecap="round"
        />
      </g>
    </svg>
  )
}

export function MemoryIntro() {
  return (
    <div className="mi-night">
      <Sky />
      <div className="mi-snow" aria-hidden />
      {scenes.map(([ms, label, title], i) => (
        <div
          className="mi-copy"
          key={ms}
          style={{
            animationDelay: ms + 'ms',
            animationDuration: (scenes[i + 1]?.[0] ?? 17000) - ms + 'ms',
          }}
        >
          <span>{label}</span>
          <strong>{title}</strong>
        </div>
      ))}
      <div className="mi-comet" aria-hidden />
      <Constellation />
      <div className="mi-chat">
        <span>잘 지냈어?</span>
        <span>응, 오랜만이야.</span>
      </div>
      <div className="mi-post">
        <small>재회 후기 · 예시</small>
        <p>
          “첫눈 오던 날, 우리 처음 만난
          <br />그 책방에서 다시 만났어요.”
        </p>
      </div>
      <div className="mi-pair" aria-hidden>
        <img src={art('sol-back0')} alt="" />
        <img src={art('jun-back0')} alt="" />
      </div>
    </div>
  )
}
