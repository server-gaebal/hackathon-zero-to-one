import { art } from './world'
import './LetterIntro.css'

function WinterTown() {
  return (
    <svg className="li-town" viewBox="0 0 1200 440" preserveAspectRatio="xMidYMax slice" aria-hidden>
      <defs>
        <linearGradient id="li-hill" x2="0" y2="1">
          <stop stopColor="#ffe2d2" />
          <stop offset=".22" stopColor="#dce4fc" />
          <stop offset="1" stopColor="#8ba4d0" />
        </linearGradient>
        <g id="li-house">
          <path fill="#58384f" d="M-43 0v-65l43-42 43 42V0z" />
          <path fill="#452d49" d="M16-80v-28h12v43z" />
          <path
            stroke="#fceaf0"
            strokeWidth="11"
            strokeLinecap="round"
            fill="none"
            d="M-51-58L0-111l51 53"
          />
          <path fill="#ffca78" d="M-31-48h14v24h-14zm48 0h14v24H17z" />
          <circle fill="#ffe5a9" cy="-73" r="8" />
        </g>
        <g id="li-pine">
          <path fill="#21374e" d="M0-176l-37 84h15L-56-43h19L-73 0H73L37-43h19L22-92h15z" />
          <path fill="#dfebff" d="M0-176l-30 69 29-18 31 18zM-22-92l-22 33L0-76l44 17-22-33L0-98z" />
        </g>
      </defs>
      <path fill="#7682ab" d="M0 120Q200 4 480 134T1200 58V440H0Z" />
      <path fill="#59678e" d="M0 100Q360 228 780 118T1200 88V440H0Z" />
      {Array.from({ length: 21 }, (_, i) => (
        <use
          key={i}
          href={i % 3 === 1 ? '#li-house' : '#li-pine'}
          transform={`translate(${i * 60} ${167 + Math.sin(i * 1.4) * 13}) scale(${0.41 + (i % 4) * 0.12})`}
        />
      ))}
      <path fill="url(#li-hill)" d="M0 138Q330 194 590 171T1200 160V440H0Z" />
      <use href="#li-pine" transform="translate(108 250) scale(1.7)" />
      <use href="#li-pine" transform="translate(1100 232) scale(1.45)" />
      <path fill="#c2d0ed" d="M0 225Q170 218 430 347L0 440ZM1200 209Q970 250 784 371L1200 440Z" />
    </svg>
  )
}

function Envelope() {
  return (
    <svg viewBox="0 0 120 90" aria-hidden>
      <rect x="4" y="7" width="112" height="76" rx="7" fill="#ffefc7" />
      <path fill="#fff8e9" stroke="#dfa877" strokeWidth="2" d="M6 80l54-45 54 45M5 10l55 42 55-42" />
      <circle cx="60" cy="51" r="15" fill="#bd3434" />
      <path fill="#ffd68d" d="M60 60q-17-11-7-15 4-2 7 3 3-5 7-3 10 4-7 15" />
    </svg>
  )
}

const scenes = [
  ['보내지 못한 편지', '헤어진 네가', '첫눈이 오니 또 생각나.'],
  ['X우체국 · 빨간 편지', '우리의 여섯 가지 기억을', '각자 편지에 적어요.'],
  ['X 매칭 · 추후 예정', '두 편지의 기억이 닮으면', '서로에게 연결을 제안해요.'],
  ['익명 대화 · 추후 예정', '둘 다 동의하면', '첫인사를 건넬 수 있어요.'],
  ['사연 게시판 · 재회 후기 예시', '“첫눈 오던 날, 우리', '다시 손을 잡았어요.”'],
]

export function LetterIntro() {
  return (
    <section className="letter-intro" aria-label="보내지 못한 편지">
      <WinterTown />
      <div className="li-glow" />
      <div className="li-pair" aria-hidden>
        <img src={art('sol-side1')} alt="" />
        <img src={art('jun-side1')} alt="" />
      </div>
      <div className="li-notes">
        <Envelope />
        <Envelope />
      </div>
      <div className="li-stars" aria-hidden>
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i} style={{ animationDelay: 4.4 + i * 0.27 + 's' }}>
            ✦
          </span>
        ))}
      </div>
      <div className="li-hello" aria-hidden>
        <span>잘 지냈어?</span>
        <span>보고 싶었어.</span>
      </div>
      <img className="li-reunion" src={art('hug8')} alt="손을 잡은 두 사람" />
      <div className="li-snow" aria-hidden />
      {scenes.map(([label, a, b], i) => (
        <div className="li-words" key={label} style={{ animationDelay: i * 3.6 + 's' }}>
          <span>{label}</span>
          {a}
          <br />
          {b}
        </div>
      ))}
    </section>
  )
}
