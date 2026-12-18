const pictures = {
  learn: <g transform="rotate(-8 50 50)">
    <path d="M8 23Q33 17 50 32Q68 17 92 23V78Q67 75 55 85H45Q30 75 8 78Z" fill="#3b93ee" />
    <path d="M15 20Q36 15 50 28Q65 15 85 20V71Q67 69 50 81Q33 69 15 71Z" fill="#fff"/>
    <path d="M19 24Q33 21 46 30V73Q33 66 19 67Z" fill="#d5eaff" stroke="none"/>
    <path d="M50 29V80M24 35l13 3m-13 7 13 3m-13 7 10 2M61 48l14-3m-14 13 14-3" strokeWidth="2.5"/>
    <path d="M63 21V41L70 35L76 39V19Z" fill="#ffbc3d" strokeWidth="2.6"/>
  </g>,
  quiz: <g transform="rotate(-9 50 50)">
    <rect x="16" y="13" width="60" height="76" rx="8" fill="#ffb545"/>
    <rect x="23" y="21" width="46" height="60" rx="3" fill="#fffdf5" strokeWidth="2.4"/>
    <path d="M34 24V13H40C40 4 53 4 53 13H59V24Z" fill="#ffdd87" strokeWidth="3"/>
    <path d="M30 36l4 4 6-8M30 51l4 4 6-8M30 66l4 4 6-8" stroke="#119e89" strokeWidth="3.7" />
    <path d="M47 37h13M47 52h13M47 67h6" strokeWidth="2.6"/>
    <g transform="rotate(39 74 69)" strokeWidth="3">
      <path d="M67 41Q74 38 81 41V82L74 94L67 82Z" fill="#ff9054"/>
      <path d="M67 52H81M67 82H81L74 94Z" fill="#fff2ca"/>
      <path d="M73 56v21" stroke="#ffce70"/>
    </g>
  </g>,
  lab: <g transform="rotate(9 50 50)">
    <path d="M38 24H62V46L85 77Q91 90 77 90H23Q9 90 15 77L38 46Z" fill="#fafbff"/>
    <path d="M36 58Q44 52 53 57Q61 60 65 59L79 79Q81 84 76 84H24Q19 84 21 79Z" stroke="none" fill="#ac8bff"/>
    <rect x="32" y="17" width="36" height="10" rx="5" fill="#ceb7ff"/>
    <path d="M34 65h7M28 74h8" strokeWidth="2.5"/>
    <circle cx="59" cy="74" r="4" stroke="none" fill="white"/>
    <circle cx="50" cy="65" r="2.5" stroke="none" fill="white"/>
    <circle cx="42" cy="6" r="3.5" fill="#bb9dff" strokeWidth="2.5"/>
    <circle cx="70" cy="7" r="6" fill="#bc9dff" strokeWidth="3"/>
    <path d="M80 31l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z" fill="#ffce56" strokeWidth="2.3"/>
  </g>,
  terms: <g transform="rotate(-10 50 50)">
    <path d="M29 13H77V85H25Q16 85 16 76V25Q16 13 29 13Z" fill="#53d6b6" />
    <path d="M25 70H76V85H25C13 85 13 70 25 70Z" fill="white"/>
    <path d="M28 14V70M29 77H65" strokeWidth="2.4"/>
    <path d="M45 77V95L52 90L59 95V77Z" fill="#ff966a" strokeWidth="2.4"/>
    <path d="M77 24H85V36H77Z" fill="#ffcd54" strokeWidth="2.4"/>
    <path d="M77 40H85V52H77Z" fill="#9aabff" strokeWidth="2.4"/>
    <rect x="37" y="26" width="31" height="26" rx="4" fill="#edfffa" strokeWidth="2.6"/>
    <path d="M44 45l5-12 5 12m-8-4h6M61 33v12" strokeWidth="2.5"/>
  </g>,
}

export function Artwork({ name }: { name: keyof typeof pictures }) {
  return <svg viewBox="0 0 100 100" aria-hidden="true" fill="none" stroke="#20394e" strokeWidth="3.6" strokeLinejoin="round" strokeLinecap="round">
    {pictures[name]}
  </svg>
}
