import {Robot} from './Mascot'
import {coord,type Board} from './delivery'

const x=(s:number)=>54+(s%5)*62
const y=(s:number)=>54+Math.floor(s/5)*62
function Landmark({tile}:{tile:string}){
  if(tile==='#')return <g>
    <rect x="-28" y="-28" width="56" height="56" rx="10" fill="var(--park)"/>
    {[[-9,7],[10,-6]].map(([a,b])=><g key={a} transform={'translate('+a+' '+b+')'}>
      <ellipse cy="8" rx="13" ry="8" fill="#265747" opacity=".25"/>
      <rect x="-2" width="4" height="12" rx="1" fill="#976448"/>
      <circle cy="-3" r="11" fill="#288164"/><circle cx="-2" cy="-6" r="9" fill="#57b884"/>
      <circle cx="-5" cy="-9" r="3" fill="#96daa2"/>
    </g>)}
  </g>
  if(tile==='!'||tile==='D')return <g>
    <rect x="-27" y="-27" width="54" height="54" rx="9" fill="#a23c38"/>
    <path d="M-22 -20h44M-22 20h44" stroke="#ffcb86" strokeWidth="6" strokeDasharray="6 4"/>
    <text textAnchor="middle" y="5" fontSize="14" fill="white" fontWeight="bold">{tile==='D'?'行止':'崖'}</text>
  </g>
  if(tile==='S')return <g stroke="#194956" strokeWidth="1.6" strokeLinejoin="round">
    <rect x="-19" y="-12" width="38" height="30" rx="3" fill="white"/>
    <path d="M-14 18V1H-4V18M1 1H14V12H1Z" fill="#96dfe9"/>
    <path d="M-18 -18H18L23 -6V-3H-23V-6Z" fill="#029384"/>
    <path d="M-11 -17L-14 -5M0 -17V-5M11 -17L14 -5" stroke="white" strokeWidth="6"/>
  </g>
  if(tile==='G')return <g stroke="#804a2a" strokeWidth="1.8" strokeLinejoin="round">
    <path d="M-17 -3L0 -19L17 -3V18H-17Z" fill="#fff2bd"/>
    <path d="M-22 -4L0 -23L22 -4L19 1L0 -14L-19 1Z" fill="#f07b3d"/>
    <path d="M-11 18V3H-2V18M4 3H12V11H4Z" fill="#e9964e"/>
  </g>
  return null
}
export function DeliveryMap({board,path,inspect,review=false}:{
  board:Board;path:number[];inspect?:(s:number)=>void;review?:boolean
}){
  const current=path.at(-1)!
  const nodes=Array.from(board.tiles)
  const line=path.map(s=>x(s)+','+y(s)).join(' ')
  const sharing=nodes[current]!=='.'
  return <svg className="delivery-map" viewBox={'0 0 348 '+(board.height*62+38)} aria-label={review?'評価の経路':'配達マップ　現在地 '+coord(current)}>
    <rect x="21" y="21" width="314" height={board.height*62+4} rx="16" fill="var(--street)"/>
    {nodes.map((tile,i)=><g key={i}>
      {i<5&&<text x={x(i)} y="15" className="d-axis">{i+1}</text>}
      {i%5===0&&<text x="9" y={y(i)+4} className="d-axis">{i/5+1}</text>}
      <rect x={x(i)-28} y={y(i)-28} width="56" height="56" rx="10" fill="var(--road)" stroke={i===current?'var(--brand)':'none'} strokeWidth="3"/>
      {tile==='.'&&<circle cx={x(i)} cy={y(i)} r="3.4" fill="var(--dot)"/>}
    </g>)}
    <g fill="none" strokeLinejoin="round" strokeLinecap="round">
      <polyline points={line} stroke="var(--trail)" strokeWidth="8" opacity=".8"/>
      <polyline points={line} stroke="white" strokeWidth="2" strokeDasharray="3 9"/>
    </g>
    {nodes.map((tile,i)=><g key={i} transform={'translate('+x(i)+' '+y(i)+')'}>
      <Landmark tile={tile}/>
      {inspect&&board.actions[i].length>0&&<rect role="button" tabIndex={0} aria-label={coord(i)+' のQ値'} fill="transparent"
        x="-30" y="-30" width="60" height="60" onClick={()=>inspect(i)}
        onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();inspect(i)}}}/>}
    </g>)}
    {!review&&<g className="delivery-bot" style={{transform:'translate('+x(current)+'px,'+y(current)+'px)'}} pointerEvents="none">
      <g transform={sharing?'translate(12 13) scale(.16)':'scale(.225)'}>
        <circle cy="-6" r="111" fill="#ffdb83" stroke="#a0691e" strokeWidth="5"/>
        <Robot/>
      </g>
    </g>}
  </svg>
}
