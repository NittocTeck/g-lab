export function Robot() {
  return <g stroke="#1b394e" strokeWidth="4.2" strokeLinejoin="round" strokeLinecap="round">
    <path d="M-4-53v-21" />
    <circle cx="-4" cy="-82" r="10.5" fill="#ffb43d" />
    <path d="M-9-84l2-3" stroke="white" strokeWidth="3" />
    <rect x="-100" y="-16" width="31" height="51" rx="14" fill="#18bfbb" />
    <rect x="-95" y="-9" width="15" height="34" rx="7" fill="#078c9b" stroke="none" />
    <path d="M-85 0c0-44 26-62 79-62 52 0 90 16 90 66 0 44-27 57-84 57S-85 44-85 0" fill="#fff"/>
    <path d="M40-53Q79-37 72 8C69 52-1 59-55 50c27 14 111 16 129-15 16-24 9-73-34-88" fill="#cce5ed" stroke="none"/>
    <rect x="72" y="-15" width="26" height="49" rx="13" fill="#0fa9aa" />
    <path d="M78 19V-1q0-6 6-7" stroke="#78efdc" strokeWidth="5" />
    <path d="M-74 3q0-35 40-35H6q46 0 46 35 0 38-45 38h-41q-40 0-40-38" fill="#173348" />
    <path d="M-66-6Q-61-24-35-24H5q23 0 32 9Q-18-2-66-6" fill="#27495f" stroke="none" />
    <g stroke="none" fill="#55f7df">
      <rect x="-49" y="-10" width="13" height="25" rx="6.5"/>
      <rect x="11" y="-10" width="13" height="25" rx="6.5"/>
      <ellipse cx="-57" cy="17" rx="8" ry="4.2" fill="#ff9f92"/>
      <ellipse cx="32" cy="17" rx="8" ry="4.2" fill="#ff9f92"/>
    </g>
    <path d="M-22 14q9 13 19 0" fill="none" stroke="#55f7df" strokeWidth="4" />
  </g>
}

export function Avatar() {
  return <svg viewBox="-120 -113 240 240" aria-hidden="true">
    <g stroke="#1b394e" strokeWidth="7">
      <path d="M-80 130V118Q-82 38 0 42Q82 38 80 118V130Z" fill="#fff"/>
      <rect x="-36" y="87" width="72" height="51" rx="16" fill="#1ebbb4"/>
    </g>
    <g transform="rotate(-6)"><Robot /></g>
  </svg>
}

export function StudyIllustration() {
  return <svg className="scene" viewBox="0 0 540 300" aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
    <defs>
      <path id="glint" d="M0-13Q2-2 11 0Q2 2 0 13Q-2 2-11 0Q-2-2 0-13" />
      <pattern id="dots" width="13" height="13" patternUnits="userSpaceOnUse">
        <circle r="1.6" cx="2" cy="2" fill="#63d1c2"/>
      </pattern>
    </defs>
    <path d="M81 258C0 203 168 120 325 71C515 12 591 125 401 201Q148 305 81 258Z" stroke="white" strokeWidth="2.5" opacity=".9" strokeDasharray="8 9"/>
    <circle cx="403" cy="109" r="80" fill="url(#dots)" opacity=".65"/>
    <circle cx="115" cy="203" r="74" fill="url(#dots)" opacity=".65"/>
    <g stroke="#fff" strokeWidth="3.5" opacity=".97">
      {[0,60,120].map(a=><ellipse key={a} cx="119" cy="98" rx="43" ry="16" transform={`rotate(${a+15} 119 98)`}/>)}
      <circle cx="119" cy="98" r="6" fill="#fff"/>
    </g>
    <g fill="#ffc247" stroke="#193c4d" strokeWidth="2.8">
      <use href="#glint" x="175" y="71"/>
      <use href="#glint" x="376" y="148"/>
      <use href="#glint" x="55" y="175"/>
      <use href="#glint" x="498" y="135"/>
    </g>
    <g fill="white">
      <use href="#glint" x="81" y="48" />
      <use href="#glint" x="342" y="35"/>
      <use href="#glint" x="455" y="173"/>
      <circle cx="59" cy="121" r="5"/><circle cx="191" cy="36" r="4"/>
      <circle cx="354" cy="75" r="6"/><circle cx="462" cy="121" r="5"/>
    </g>
    <g stroke="#1b394e" strokeWidth="3.5" transform="translate(414 80) rotate(18)">
      <path d="M-12 26Q-12 17-20 10A28 28 0 1 1 20 10Q12 17 12 26Z" fill="#ffca48"/>
      <path d="M-15-9Q-14-18-5-19" stroke="white" strokeWidth="5"/>
      <path d="M0 25V6L-7-2M0 6L7-2" strokeWidth="3"/>
      <path d="M-12 25H12V35Q10 42 0 42Q-11 42-12 35Z" fill="white"/>
      <path d="M-11 33H11M-41-7h-7M-30-34l-6-6M0-47v-9M30-34l6-6M41-7h7" />
    </g>
    <ellipse cx="268" cy="261" rx="218" ry="14" fill="#38bdaa" opacity=".25"/>
    <g stroke="#1b394e" strokeWidth="4">
      <path d="M63 260h416M45 260h5M491 260h12"/>
      <g transform="translate(83 195)">
        <path d="M5 34H114V64H5Q-9 49 5 34" fill="#ffbe45"/>
        <path d="M17 41H113V57H17Q10 49 17 41" fill="#fff9e9" strokeWidth="2.5"/>
        <path d="M21 2H124V34H21Q5 18 21 2" fill="#57a6ff"/>
        <path d="M31 9H125V27H31Q24 18 31 9" fill="white" strokeWidth="2.5"/>
        <path d="M39 18H81M26 49H65" stroke="#a9c1cf" strokeWidth="2.5"/>
        <path d="M46 18H61V41L54 36L46 41Z" fill="#ff805c" strokeWidth="2.8"/>
      </g>
      <path d="M187 246Q187 153 270 153Q353 153 353 246" fill="white"/>
      <path d="M232 173Q270 201 309 173" stroke="#0ca69c" strokeWidth="15"/>
      <g transform="translate(265 117) rotate(-7)"><Robot /></g>
      <g transform="translate(418 216) rotate(7)" strokeWidth="3.7">
        <path d="M-14-32H14V-5L37 29Q42 41 28 41H-28Q-42 41-37 29L-14-5Z" fill="#f7ffff"/>
        <path d="M-20 11Q-14 5 0 10T20 11L31 30Q34 35 28 35H-28Q-34 35-31 30Z" fill="#19d4b8" stroke="none"/>
        <rect x="-19" y="-39" width="38" height="9" rx="4.5" fill="white"/>
        <path d="M-10 14h9M-16 23h9" strokeWidth="2.8"/>
        <circle cx="12" cy="25" r="4" fill="#fff" stroke="none"/>
        <circle cx="-6" cy="-54" r="5" fill="#56e5c7" strokeWidth="3"/>
        <circle cx="5" cy="-72" r="8" fill="#56e5c7" strokeWidth="3"/>
      </g>
      <path d="M154 198Q206 198 261 222Q295 198 366 198L368 257Q301 254 275 265Q262 272 247 265Q217 255 154 257Z" fill="#18b6aa"/>
      <path d="M163 189Q222 186 261 214Q298 186 357 189V247Q303 245 261 262Q218 245 163 247Z" fill="#d4e7ee" strokeWidth="3"/>
      <path d="M169 180Q223 176 261 208Q305 176 351 180V240Q309 236 261 257Q219 235 169 240Z" fill="#fffdf6" strokeWidth="3.5"/>
      <path d="M261 209V256" strokeWidth="3"/>
      <path d="M190 201q27 0 51 13M203 216q23 4 38 13M279 214q24-13 51-13M279 229q14-9 36-12" strokeWidth="3.5" stroke="#aac2cd"/>
      <path d="M301 242V269L310 262L318 267V239Z" fill="#ff946a" strokeWidth="3"/>
      <path d="M174 207q16 7 8 25-7 16-27 8-18-9-8-27 6-10 27-6Z" fill="white"/>
      <path d="M348 207q-17 8-8 25 9 17 27 8 17-9 8-27-6-10-27-6Z" fill="white"/>
      <path d="M154 229q6 7 16 6M368 229q-5 7-15 6" stroke="#cde4eb" strokeWidth="5"/>
    </g>
  </svg>
}
