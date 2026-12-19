export function PostCounter() {
  return (
    <svg width="100%" height="100%" viewBox="0 0 1200 800" aria-hidden="true">
      <defs>
        <linearGradient id="pc-oak" x2="0" y2="1">
          <stop stopColor="#703320" />
          <stop offset=".27" stopColor="#b15b32" />
          <stop offset="1" stopColor="#873f27" />
        </linearGradient>
        <linearGradient id="pc-honey" x2="0" y2="1">
          <stop stopColor="#df8950" />
          <stop offset=".85" stopColor="#ffbd71" />
          <stop offset="1" stopColor="#ffdb94" />
        </linearGradient>
        <linearGradient id="pc-brass">
          <stop stopColor="#9d5022" />
          <stop offset=".27" stopColor="#ffbe43" />
          <stop offset=".42" stopColor="#fff5a9" />
          <stop offset=".7" stopColor="#ee9934" />
          <stop offset="1" stopColor="#aa551c" />
        </linearGradient>
        <linearGradient id="pc-green" x2="0" y2="1">
          <stop stopColor="#298071" />
          <stop offset="1" stopColor="#164839" />
        </linearGradient>
        <g id="pc-letter">
          <rect x="-33" y="-16" width="66" height="32" rx="3" fill="#fff3cd" stroke="#c77f49" />
          <path d="M-31 15 0-6 31 15M-32-14-3 4Q0 6 3 4L32-14" fill="none" stroke="#db9b65" strokeWidth="2" />
          <circle cy="4" r="6" fill="#bb3530" />
          <circle cy="3" r="4" fill="#ec5840" />
        </g>
        <g id="pc-sprig">
          <path d="M0 0Q-4-10-15-9Q-13-16-23-23Q-10-25-7-31Q-5-22 4-24Q1-12 0 0" fill="#23735a" stroke="#134837" strokeWidth="2" />
          <path d="M0 0-13-19" stroke="#70a861" strokeWidth="2" />
        </g>
        <g id="pc-holly">
          <use href="#pc-sprig" transform="rotate(-41)" />
          <use href="#pc-sprig" transform="rotate(27)" />
          <use href="#pc-sprig" transform="rotate(98)" />
          {[-7, 0, 7].map((x) => (
            <g key={x} transform={`translate(${x} ${x ? 0 : -8})`}>
              <circle r="7" fill="#db3931" stroke="#912b1f" strokeWidth="2" />
              <circle cx="-2" cy="-3" r="2" fill="#ffac79" />
            </g>
          ))}
        </g>
      </defs>
      <g strokeLinejoin="round" strokeLinecap="round">
        <ellipse cx="600" cy="527" rx="290" ry="24" fill="#56251e" opacity=".28" />
        <rect x="339" y="425" width="522" height="109" rx="10" fill="#57281f" />
        <rect x="343" y="430" width="514" height="92" rx="5" fill="url(#pc-oak)" />
        {Array.from({ length: 14 }, (_, i) => (
          <path key={i} d={`M${366 + i * 36} 441v75`} stroke="#70311f" strokeWidth="3" />
        ))}
        <rect x="335" y="512" width="530" height="17" rx="7" fill="#9c4829" stroke="#6e3123" strokeWidth="3" />
        <path d="M341 515H859" stroke="#eb9850" strokeWidth="4" />
        {[358, 474, 726, 842].map((x) => (
          <g key={x} transform={`translate(${x} 440)`}>
            <rect x="-11" width="22" height="74" rx="4" fill="url(#pc-oak)" stroke="#71311e" strokeWidth="3" />
            <path d="M-6 12v55" stroke="#de8044" strokeWidth="3" />
            <rect x="-13" y="63" width="26" height="8" rx="3" fill="url(#pc-brass)" />
          </g>
        ))}
        <path d="M320 423H880v10q0 10-11 10H331q-11 0-11-10Z" fill="url(#pc-oak)" stroke="#693122" strokeWidth="4" />
        <path d="M347 393H853q8 0 13 8l13 19q4 8-7 8H328q-11 0-7-8l13-19q5-8 13-8Z" fill="url(#pc-honey)" stroke="#874225" strokeWidth="3" />
        <path d="M337 402H863M329 414H871" stroke="#bd6d39" opacity=".42" strokeWidth="2" />
        <path d="M327 425H873" stroke="#ffe1a2" strokeWidth="3" />
        <rect x="492" y="450" width="216" height="61" rx="18" fill="#602b1e" />
        <rect x="492" y="446" width="216" height="60" rx="18" fill="url(#pc-green)" stroke="#ffca6b" strokeWidth="4" />
        <rect x="498" y="452" width="204" height="48" rx="13" fill="none" stroke="#eab972" />
        <text x="601" y="489" textAnchor="middle" fontFamily="Pretendard Variable, sans-serif" fontWeight="700" fontSize="34" letterSpacing="3" fill="#fff2be">X우체국</text>
        {[513, 687].map((x) => <circle key={x} cx={x} cy="476" r="4" fill="url(#pc-brass)" />)}
        <use href="#pc-holly" transform="translate(416 485)" />
        <use href="#pc-holly" transform="translate(784 485) scale(-1 1)" />
        <ellipse cx="412" cy="411" rx="51" ry="10" fill="#75351e" opacity=".32" />
        {[3, -7, 5, -4].map((angle, i) => (
          <use key={angle} href="#pc-letter" transform={`translate(406 ${405 - i * 4}) rotate(${angle}) scale(1.2 .78)`} />
        ))}
        <use href="#pc-letter" transform="translate(536 410) rotate(-9) scale(.93 .59)" />
        <g transform="translate(713 404)">
          <ellipse cy="7" rx="32" ry="8" fill="#823f23" opacity=".36" />
          <rect x="-24" y="-5" width="48" height="15" rx="5" fill="#562f31" />
          <rect x="-24" y="-12" width="48" height="17" rx="5" fill="#a34d2d" stroke="#773724" strokeWidth="2" />
          <path d="M-10-7Q-3-20-12-29C-25-52 25-52 12-29Q3-20 10-7Z" fill="url(#pc-green)" stroke="#233c2a" strokeWidth="2" />
          <ellipse cx="-5" cy="-38" rx="5" ry="3" fill="#a7d596" />
          <rect x="-11" y="-13" width="22" height="7" rx="3" fill="url(#pc-brass)" />
        </g>
        <g transform="translate(800 404)">
          <ellipse cy="7" rx="39" ry="10" fill="#743c27" opacity=".4" />
          <ellipse cy="3" rx="33" ry="10" fill="#522c25" />
          <ellipse cy="-1" rx="33" ry="9" fill="#85482a" />
          <path d="M0-29v-10" stroke="#98571c" strokeWidth="6" />
          <rect x="-10" y="-43" width="20" height="8" rx="4" fill="url(#pc-brass)" stroke="#9c4e26" />
          <path d="M-27-3C-24-43 24-43 27-3Q0 7-27-3Z" fill="url(#pc-brass)" stroke="#a75f23" strokeWidth="2" />
          <path d="M-16-14q1-6 8-10" stroke="#fffad4" strokeWidth="4" fill="none" />
          <path d="M-27-4Q0 5 27-4" stroke="#ffde76" strokeWidth="3" fill="none" />
        </g>
      </g>
    </svg>
  )
}
