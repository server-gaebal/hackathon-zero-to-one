import { useId } from 'react'

export function PostMusician({ active }: { active: boolean }) {
  const id = useId()
  const paint = (name: string) => `url(#${id}-${name})`
  return (
    <svg
      viewBox="0 0 240 240"
      width="100%"
      height="100%"
      aria-hidden="true"
      style={{ overflow: 'visible' }}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <defs>
        {[
          ['fur', '#fffef1', '#ffe9bc', '#d89a61'],
          ['ear', '#da8a49', '#a85732', '#643027'],
          ['cap', '#56ab91', '#186459', '#103f42'],
          ['scarf', '#ff7554', '#d23934', '#851934'],
          ['wood', '#ffda86', '#ed9538', '#ad4922'],
        ].map(([name, light, mid, dark]) => (
          <radialGradient key={name} id={id + '-' + name} cx=".39" cy=".28" r=".78">
            <stop stopColor={light} />
            <stop offset=".69" stopColor={mid} />
            <stop offset="1" stopColor={dark} />
          </radialGradient>
        ))}
      </defs>
      <g fill="#ffdc78" stroke="#914425" strokeWidth="1.5" paintOrder="stroke">
        <path
          className="post-note"
          d="M12 77V57l17-5v18a6 4 -20 1 1-3-3V58l-11 3v14a6 4 -20 1 1-3-3Z"
        />
        <path
          className="post-note"
          style={{ animationDelay: '-1.3s' }}
          d="M218 54V31q14 7 10 15l-7-6v14a6 4 -20 1 1-3-3Z"
        />
      </g>
      <ellipse cx="120" cy="200" rx="65" ry="72" fill={paint('cap')} />
      <path
        d="M76 132Q119 117 165 132Q181 143 163 158Q119 178 76 154Q63 148 76 132"
        fill={paint('scarf')}
      />
      <path d="M77 148Q113 165 162 150" fill="none" stroke="#ffcb70" strokeWidth="3" />
      <g className={active ? 'post-listen' : 'post-sway'}>
        <path
          d="M66 51C34 37 10 100 23 126Q39 146 68 116M174 51C208 41 230 97 217 121Q196 146 171 112"
          fill={paint('ear')}
        />
        <path
          d="M47 83C48 16 183 12 191 78Q210 144 123 147C65 150 31 126 47 83"
          fill={paint('fur')}
        />
        <path d="M152 58Q181 55 183 89C181 114 146 114 139 96Q131 74 152 58" fill="#df9858" />
        <g transform="rotate(-10 116 41)">
          <circle cx="117" cy="10" r="7" fill="#184f4b" />
          <path d="M50 51C10 32 83 4 132 11S200 46 173 50Q112 39 50 51" fill={paint('cap')} />
          <path d="M54 46Q109 27 178 44L174 55Q106 42 55 56Z" fill="#154743" />
          <path d="M56 51Q113 35 175 49" stroke="#fbc666" strokeWidth="2" fill="none" />
          <rect
            x="72"
            y="25"
            width="27"
            height="19"
            rx="4"
            fill="#fff2c7"
            stroke="#d68c34"
            strokeWidth="2"
          />
          <path d="M74 28l12 9 11-9" fill="none" stroke="#c74e32" strokeWidth="2.5" />
        </g>
        <path d="M71 75q9-7 20-3M142 71q10-4 19 2" stroke="#623526" strokeWidth="6" fill="none" />
        {active ? (
          <g fill="#382122">
            <ellipse cx="83" cy="91" rx="5" ry="8" />
            <ellipse cx="152" cy="91" rx="5" ry="8" />
          </g>
        ) : (
          <path d="M74 89q8 9 18 0m50 0q9 8 18-1" stroke="#402120" strokeWidth="4.5" fill="none" />
        )}
        <g fill="#ee8a67" opacity=".68">
          <ellipse cx="70" cy="106" rx="10" ry="5" />
          <ellipse cx="167" cy="106" rx="10" ry="5" />
        </g>
        <ellipse cx="118" cy="116" rx="33" ry="23" fill="#fff9e4" />
        <path d="M105 103C106 95 132 95 131 103Q119 123 105 103" fill="#392323" />
        <path d="M111 102l5-1" stroke="#95756a" strokeWidth="3" />
        <path
          d="M118 111v6m-12 2q6 6 12-2 7 7 13 1"
          stroke="#5c3426"
          strokeWidth="2.7"
          fill="none"
        />
        {!active && <ellipse cx="118" cy="125" rx="5" ry="4" fill="#803428" />}
      </g>
      <g transform="rotate(-14 115 182)">
        <path
          d="M56 152C17 157 18 218 58 221C87 223 78 204 109 210C150 221 146 148 111 157C79 164 87 146 56 152Z"
          fill={paint('wood')}
          stroke="#8e4224"
          strokeWidth="4"
        />
        <path d="M103 176H210V192H103Z" fill="#6c3726" />
        <path d="M205 172h26v24h-26Z" fill="#a4562a" stroke="#763b20" strokeWidth="2" />
        {[123, 136, 149, 162, 175, 188, 201].map((x) => (
          <path key={x} d={`M${x} 177v14`} stroke="#dda877" strokeWidth="2" />
        ))}
        <circle cx="94" cy="184" r="16" fill="#49291e" stroke="#ffe6aa" strokeWidth="3" />
        <rect x="55" y="172" width="9" height="25" rx="3" fill="#663522" />
        <path d="M60 181H226M60 184H226M60 187H226" stroke="#ffecc1" opacity=".83" />
        <path d="M162 193q9-19 16-8 7-4 9 3 8 3 0 13-23 11-25-8" fill={paint('fur')} />
        <ellipse
          className={active ? '' : 'post-strum'}
          cx="65"
          cy="171"
          rx="21"
          ry="15"
          fill={paint('fur')}
        />
      </g>
    </svg>
  )
}
