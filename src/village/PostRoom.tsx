import { memo } from 'react'

const range = (n: number) => Array.from({ length: n }, (_, i) => i)
const arch = 'M-72 204V0a72 72 0 0 1 144 0v204Z'

function Room() {
  return (
    <svg width="100%" height="100%" viewBox="0 0 1200 800" aria-hidden="true">
      <defs>
        <radialGradient id="po-wall" cy=".62" r=".66">
          <stop stopColor="#ffe5a8" />
          <stop offset=".65" stopColor="#ecab66" />
          <stop offset="1" stopColor="#975135" />
        </radialGradient>
        <linearGradient id="po-oak" x2="0" y2="1">
          <stop stopColor="#edaa5e" />
          <stop offset=".16" stopColor="#bc6837" />
          <stop offset="1" stopColor="#783820" />
        </linearGradient>
        <linearGradient id="po-sky" x2="0" y2="1">
          <stop stopColor="#243561" />
          <stop offset=".68" stopColor="#719ecf" />
          <stop offset="1" stopColor="#ffc5ac" />
        </linearGradient>
        <linearGradient id="po-floor" x2="0" y2="1">
          <stop stopColor="#804025" />
          <stop offset=".15" stopColor="#c07844" />
          <stop offset="1" stopColor="#f1b568" />
        </linearGradient>
        <radialGradient id="po-light">
          <stop stopColor="#fffdeb" />
          <stop offset=".25" stopColor="#ffda66" />
          <stop offset="1" stopColor="#ffba44" stopOpacity="0" />
        </radialGradient>
        <pattern id="po-panel" width="48" height="100" patternUnits="userSpaceOnUse">
          <path d="M0 0v100" stroke="#672715" strokeWidth="5" />
          <path d="M4 0v100" stroke="#ffe998" strokeWidth="3" />
          <ellipse cx="26" cy="52" rx="4" ry="17" stroke="#7a3617" fill="none" />
        </pattern>
        <clipPath id="po-arch"><path d={arch} /></clipPath>
        <g id="po-window">
          <path d={arch} fill="url(#po-sky)" stroke="#783f2c" strokeWidth="32" />
          <g clipPath="url(#po-arch)">
            {[-54, 9, 54].map((x, i) => (
              <g key={x} transform={`translate(${x} ${78 + i * 16})`}>
                <path fill="#295877" d="M0 0l-46 86h15l-33 46H60l-28-46h12Z" />
                <path fill="#dceafa" d="M0 0l-28 52 21-9 12 8 5-13 15 10Z" />
              </g>
            ))}
            <path d="M-80 166Q-55 144 5 166T80 151V210H-80Z" fill="#e6f5ff" />
            {range(42).map((i) => (
              <circle key={i} cx={(i * 91) % 143 - 71} cy={(i * 53) % 252 - 61}
                r={1.2 + (i % 3)} fill="#fff" opacity=".86" />
            ))}
            <path d="M-80 51H80M-80 127H80M0-75V210" stroke="#633228" strokeWidth="10" />
            <path d="M-80 54H80M-80 130H80M2-75V210" stroke="#c77a46" strokeWidth="4" />
            <path d="M-90 65L40-70M-90 91L65-70" stroke="white" opacity=".12" strokeWidth="14" />
          </g>
          <path d={arch} fill="none" stroke="#e6a359" strokeWidth="5" />
          <rect x="-99" y="205" width="198" height="20" rx="7" fill="url(#po-oak)" />
        </g>
        <g id="po-letter">
          <rect width="57" height="32" rx="3" />
          <path d="M0 0l28 19L57 0" fill="none" stroke="#bc825b" strokeWidth="2" />
          <circle cx="28" cy="18" r="5" fill="#bc3942" />
        </g>
        <g id="po-flake" stroke="#ffdea1" strokeWidth="3" strokeLinecap="round" fill="none">
          {range(6).map((i) => (
            <path key={i} transform={`rotate(${i * 60})`} d="M0 0V-22M-6-16l6 6 6-6" />
          ))}
        </g>
      </defs>
      <rect width="1200" height="420" fill="url(#po-wall)" />
      <rect y="320" width="1200" height="100" fill="#8d462a" />
      <rect width="1200" height="420" fill="url(#po-panel)" opacity=".21" />
      <path d="M0 309H1200v18H0ZM0 397H1200v23H0ZM0 0H1200v44H0Z" fill="url(#po-oak)" />
      <rect y="420" width="1200" height="380" fill="url(#po-floor)" />
      {range(20).map((i) => (
        <path key={i} d={`M${i * 60} 420l${(i - 10) * 74} 380`} stroke="#662c1c" opacity=".33" strokeWidth="3" />
      ))}
      {[457, 507, 578, 675, 793].map((y) => (
        <g key={y}>
          <path d={`M0 ${y}h1200`} stroke="#884323" strokeWidth="4" opacity=".5" />
          <path d={`M0 ${y + 3}h1200`} stroke="#ffd589" strokeWidth="3" opacity=".55" />
        </g>
      ))}
      <g transform="translate(600 614) scale(1 .48)">
        <circle cy="11" r="355" fill="#713022" />
        <circle r="350" fill="#982f39" stroke="#efae61" strokeWidth="8" />
        <circle r="319" stroke="#ffdc98" strokeDasharray="6 12" fill="none" strokeWidth="5" />
        <circle r="249" fill="#bb4243" stroke="#f6bd73" strokeWidth="7" />
        {range(24).map((i) => (
          <use key={i} href="#po-flake" transform={`rotate(${15 * i}) translate(0 285)`} />
        ))}
        <use href="#po-flake" transform="scale(7)" opacity=".23" />
      </g>
      {[0, 1].map((side) => (
        <g key={side} transform={side ? 'translate(1200 0) scale(-1 1)' : undefined}>
          <use href="#po-window" x="421" y="129" />
          <ellipse cx="148" cy="450" rx="185" ry="28" fill="#552416" opacity=".4" />
          <rect x="13" y="90" width="277" height="368" rx="12" fill="#6b3020" />
          <rect x="25" y="93" width="254" height="347" rx="5" fill="#bc6b39" />
          {range(15).map((i) => (
            <g key={i} transform={`translate(${34 + (i % 3) * 80} ${111 + Math.floor(i / 3) * 62})`}>
              <rect width="73" height="54" rx="4" fill="#55281d" />
              {i < 9 ? (
                <>
                  <path d="M1 53l9-15h53l9 15Z" fill="#925032" />
                  {(i + side) % 4 !== 0 && (
                    <use href="#po-letter" transform={`translate(8 14) rotate(${(i % 3 - 1) * 8} 28 16)`}
                      fill={['#ffedca', '#bed6c3', '#f8bf9c'][(i + side) % 3]} />
                  )}
                </>
              ) : (
                <>
                  <rect x="2" y="1" width="69" height="49" rx="4" fill="url(#po-oak)" />
                  <rect x="19" y="9" width="35" height="15" rx="3" fill="#fff1c2" stroke="#c79041" strokeWidth="4" />
                  <circle cx="36" cy="36" r="6" fill="#ffc86a" />
                </>
              )}
            </g>
          ))}
          <rect y="77" width="303" height="27" rx="8" fill="url(#po-oak)" />
          <rect y="426" width="303" height="26" rx="8" fill="url(#po-oak)" />
        </g>
      ))}
      {[0, 300, 600, 900].map((start) => (
        <g key={start} transform={`translate(${start} 17)`}>
          <path d="M0 0Q150 126 300 0" stroke="#18453a" strokeWidth="33" fill="none" />
          {range(21).map((i) => (
            <g key={i} transform={`translate(${15 * i} ${.63 * i * (20 - i)})`}>
              <circle r="16" fill={i % 2 ? '#2b674a' : '#397850'} />
              {i % 2 ? <circle cy="12" r="23" fill="url(#po-light)" /> :
                <circle r="6" fill="#d84736" />}
            </g>
          ))}
        </g>
      ))}
      <g transform="translate(600 119)">
        <circle cy="5" r="66" fill="#6f3524" />
        <circle r="61" fill="#fff0bc" stroke="#d69945" strokeWidth="7" />
        {range(12).map((i) => (
          <path key={i} transform={`rotate(${30 * i})`} d="M0-48v7" stroke="#78442b" strokeWidth="5" strokeLinecap="round" />
        ))}
        <path d="M-22-14L0 0 30-19" stroke="#603625" strokeWidth="7" strokeLinecap="round" fill="none" />
        <circle r="6" fill="#d04832" />
      </g>
    </svg>
  )
}

export const PostRoom = memo(Room)
