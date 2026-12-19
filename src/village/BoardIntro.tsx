import { art } from './world'
import './BoardIntro.css'

function Umbrella() {
  return (
    <svg className="bi-umbrella" viewBox="0 0 240 160" fill="none">
      <path d="M120 8v123c0 25 28 25 28 4" stroke="#824725" strokeWidth="6" strokeLinecap="round" />
      <path
        d="M120 15Q23 14 5 85Q28 72 59 87Q87 73 120 87Q150 73 181 87Q212 72 235 85Q219 14 120 15"
        fill="#f3a21c"
      />
      <path d="M120 15Q68 14 59 87Q87 73 120 87Q150 73 181 87Q170 14 120 15" fill="#ffcf3c" />
      <path d="M120 15V87Q87 73 59 87Q68 14 120 15" fill="#ffe47d" />
      <path d="M31 54Q51 28 87 24" stroke="#fff1a5" strokeWidth="5" strokeLinecap="round" />
    </svg>
  )
}

function Snapshot() {
  return (
    <div className="bi-photo" aria-hidden="true">
      <div>
        <Umbrella />
        <img src={art('sol-front')} alt="" />
        <img src={art('jun-front')} alt="" />
      </div>
      <span>12. 25　♥　첫눈</span>
    </div>
  )
}

function Paper({ other }: { other: boolean }) {
  return (
    <div className={'bi-paper ' + (other ? 'bi-right' : 'bi-left')}>
      <div className="bi-page">
        <span>{other ? '너의 기억' : '나의 기억'}</span>
        <strong>처음 만난 곳</strong>
        <em>도서관 앞</em>
        <div>
          {Array.from({ length: 6 }, (_, i) => (
            <i key={i} />
          ))}
        </div>
      </div>
      <svg viewBox="0 0 200 120" aria-hidden="true">
        <path d="M0 0L100 65L200 0V120H0Z" fill="#ba3936" />
        <path d="M0 119L89 56Q100 47 111 56L200 119" fill="#df5543" />
        <circle cx="100" cy="57" r="17" fill="#ffc760" stroke="#ed9736" strokeWidth="3" />
        <path d="M100 65Q84 54 94 51Q98 50 100 54Q102 50 106 51Q116 54 100 65" fill="#ab3226" />
      </svg>
    </div>
  )
}

// One 18-second CSS timeline, controlled by the shared introduction player.
export function BoardIntro() {
  return (
    <div className="bi-intro">
      <div className="bi-snow" aria-hidden="true" />
      <div className="bi-stage">
        <div className="bi-board">
          <img src={art('story-board')} alt="" />
          <span>X를 찾습니다</span>
          <Snapshot />
        </div>
        <div className="bi-past">
          <Snapshot />
          <span>◀◀　그날의 편지</span>
        </div>
        <div className="bi-pair">
          <Paper other={false} />
          <Paper other />
        </div>
        <div className="bi-chat">
          <span>✓ 나도 동의　 ✓ 너도 동의</span>
          <div>그 노란 우산, 기억나?</div>
          <div>응, 아직 갖고 있어.</div>
        </div>
      </div>
      <div className="bi-summary">
        X와 각자 기억 여섯 가지를 적어 보세요.
        <br />
        X 매칭과 익명 대화는 추후 예정이에요.
        <br />
        사연 게시판에서 재회 후기도 읽어 보세요.
      </div>
      <div className="bi-lines">
        <div>
          <small>사연 게시판　·　재회 후기 예시</small>“6년 만에 만나서
          <br />
          우산을 돌려줬어.”
        </div>
        <div>
          <small>그날 밤, 우리 둘 다</small>헤어진 X가 그리웠어.
        </div>
        <div>
          <small>각자 우체국에 보낸 편지</small>우리의 기억 여섯 가지를 적었어.
        </div>
        <div>
          <small>X 매칭과 익명 대화 · 추후 예정</small>둘 다 동의해야
          <br />
          익명 대화가 열려요.
        </div>
        <div>
          <small>중앙 광장　·　사연 게시판</small>그리운 마음을 남기고
          <br />
          재회 후기도 읽어 봐요.
        </div>
      </div>
    </div>
  )
}
