import {useState,type PointerEvent,type CSSProperties} from 'react'
import {distance,fmt,label,palette,type Point} from './clustering'

const ticks=Array.from({length:12},(_,i)=>i+1)
const x=(a:number)=>30+27*(a-1)
const y=(b:number)=>330-27*(b-1)
const snap=(v:number)=>Math.max(1,Math.min(12,Math.round(v)))
function inside([a,b]:Point,path:Point[]){
  let yes=false
  for(let i=0,j=path.length-1;i<path.length;j=i++){
    const [u,v]=path[i],[s,t]=path[j]
    if((v>b)!==(t>b)&&a<(s-u)*(b-v)/(t-v)+u)yes=!yes
  }
  return yes
}

function Streets(){
  return <g className="streets">
    <defs>
      <pattern id="town-block" width="27" height="27" patternUnits="userSpaceOnUse" x="30" y="33">
        <rect width="27" height="27" fill="var(--lane)"/>
        <rect x="4" y="4" width="19" height="19" rx="3" fill="var(--block)"/>
        <path d="M0 0H27M0 0V27" stroke="var(--dash)" strokeWidth="1.8" strokeDasharray="4 4" fill="none"/>
      </pattern>
      <g id="park">
        <rect x="4" y="4" width="19" height="19" rx="3" fill="var(--park)"/>
        <circle cx="11" cy="13" r="5" fill="#409c79"/><circle cx="11" cy="11" r="4.5" fill="#74c197"/>
        <circle cx="17" cy="17" r="3.6" fill="#338764"/><circle cx="17" cy="16" r="3" fill="#65b78d"/>
      </g>
    </defs>
    <rect x="18" y="18" width="324" height="324" rx="11" fill="url(#town-block)"/>
    {[[1,10],[2,9],[4,11],[5,8],[7,12],[7,7],[8,7],[11,8],[2,5],[3,5],[5,3],[7,2],[10,3],[11,3],[9,10],[8,4]].map(([a,b])=>
      <use key={a+','+b} href="#park" x={x(a)} y={y(b)}/>)}
  </g>
}
function House({color}:{color:string}){
  return <g strokeLinejoin="round" stroke="#203e51" strokeWidth="1">
    <path d="M-8 -1V9H8V-1L0 -9Z" fill="#fff9df"/>
    <path d="M-11 -1L0 -11L11 -1L9 2L0 -5L-9 2Z" fill={color}/>
    <path d="M-6 9V3H-1V9M2 2H6V6H2Z" fill={color} strokeWidth=".6"/>
  </g>
}
function Shop({i,shared}:{i:number;shared:boolean}){
  return <g strokeLinejoin="round">
    <rect x="-12" y="-8" width="24" height="19" rx="3" fill="white" stroke={palette[i]} strokeWidth="2"/>
    <path d="M-10 -13H10L14 -5H-14Z" fill={palette[i]} stroke="white" strokeWidth="1.5"/>
    <path d="M-6 -12L-8 -6M0 -12V-6M6 -12L8 -6" stroke="white" strokeWidth="2.5"/>
    {shared&&<path d="M-10 2L-6 -2L-2 2V7H-5V4H-7V7H-10Z" fill={palette[i]}/>}
    <text x={shared?5:0} y="7" fontSize={shared?11:13} fontWeight="900" textAnchor="middle" fill={palette[i]}>{label(i)}</text>
  </g>
}

type Drag={id:number;start:Point;point:Point;moved:boolean}
const intersection=([a,b]:Point):Point=>[snap(a),snap(b)]
function track(drag:Drag,point:Point):Drag{
  return {...drag,point,moved:drag.moved||distance(drag.start,point,'means')>=.3}
}
// Use the same snapped intersection for the preview and the committed placement.
function preview(shops:Point[],drag:Drag){
  const to=intersection(drag.point)
  if(shops.some(p=>p[0]===to[0]&&p[1]===to[1]))return shops
  if(drag.id===shops.length)return [...shops,to]
  return drag.moved?shops.map((s,i)=>i===drag.id?to:s):shops
}

// Use the grid all the way to the shop, with a short access lane for a center
// lying inside a block. Never change the model's learned coordinates.
function streetPath(a:number,b:number,u:number,v:number){
  const start='M'+x(a)+' '+y(b)
  if(Number.isInteger(v))return start+'V'+y(v)+'H'+x(u)
  if(Number.isInteger(u))return start+'H'+x(u)+'V'+y(v)
  const approach=b<v?Math.floor(v):Math.ceil(v)
  return start+'V'+y(approach)+'H'+x(u)+'V'+y(v)
}

type Props={
  points:Point[];shops:Point[];groups:number[];previous?:Point[];paused?:boolean;speed?:number
  active?:number;checking?:boolean;changed?:number[]
  draw?:(members:number[])=>void
  provisional?:boolean;maxShops?:number
  place?:(shops:Point[])=>void
  inspect?:(type:'house'|'shop',index:number)=>void
}
export function Town({points,shops,groups,active,checking,changed=[],draw,place,provisional=false,maxShops=6,inspect,previous,paused,speed=1}:Props){
  const [path,line]=useState<Point[]>([])
  const [drag,move]=useState<Drag>()
  function coord(e:PointerEvent<SVGSVGElement>):Point{
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(e.currentTarget.getScreenCTM()!.inverse())
    return [(p.x-30)/27+1,(330-p.y)/27+1]
  }
  function start(e:PointerEvent<SVGSVGElement>){
    if(!(draw||place)||!e.isPrimary||e.button!==0)return
    const pt=coord(e)
    e.currentTarget.setPointerCapture(e.pointerId)
    if(draw)line([pt])
    else {
      const [a,b]=intersection(pt)
      const id=shops.findIndex(p=>p[0]===a&&p[1]===b)
      if(id<0&&shops.length>=maxShops)return
      move({start:pt,point:pt,id:id<0?shops.length:id,moved:false})
    }
  }
  function update(e:PointerEvent<SVGSVGElement>){
    if(!e.currentTarget.hasPointerCapture(e.pointerId))return
    const pt=coord(e)
    if(draw)line(old=>[...old,pt])
    else if(drag)move(track(drag,pt))
  }
  function end(e:PointerEvent<SVGSVGElement>){
    if(!e.currentTarget.hasPointerCapture(e.pointerId))return
    const pt=coord(e)
    if(draw){
      const members=points.flatMap((p,i)=>(path.length>3?inside(p,path):distance(pt,p,'means')<.55)?[i]:[])
      if(members.length)draw(members)
      line([])
    }else if(drag&&place){
      const last=track(drag,pt)
      if(last.id<shops.length&&!last.moved)place(shops.filter((_,i)=>i!==last.id))
      else {
        const next=preview(shops,last)
        if(next!==shops)place(next)
      }
      move(undefined)
    }
  }
  function target(kind:'shop'|'house',i:number){
    if(!inspect)return {}
    return {role:'button',tabIndex:0,'aria-label':kind==='house'?'住宅'+(i+1):'店舗'+label(i),
      onClick:()=>inspect(kind,i),onKeyDown:(e:React.KeyboardEvent)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();inspect(kind,i)}}}
  }
  const locations=drag?preview(shops,drag):shops
  const cancel=()=>{line([]);move(undefined)}
  return <svg className={'town-map'+(place||draw?' interactive':'')} viewBox="0 0 360 360" aria-label={draw?'座標グラフ':'出店マップ'}
    onPointerDown={start} onPointerMove={update} onPointerUp={end} onPointerCancel={cancel} onLostPointerCapture={cancel}>
    {!draw&&<Streets/>}
    {ticks.map(n=><g key={n}>
      {draw&&<path d={'M'+x(n)+' 24V335M24 '+y(n)+'H335'} stroke="var(--edge)"/>}
      <text x={x(n)} y="354" textAnchor="middle" fill="var(--soft)" fontSize="11">{n}</text>
      <text x="9" y={y(n)+4} textAnchor="middle" fill="var(--soft)" fontSize="11">{n}</text>
    </g>)}
    {draw&&<><text x="18" y="17" fill="currentColor" fontSize="12">B</text><text x="346" y="335" fill="currentColor" fontSize="12">A</text>
      <polygon points={path.map(([a,b])=>x(a)+','+y(b)).join(' ')} fill="#1dbca332" stroke="var(--brand)" strokeWidth="2"/></>}
    {!draw&&locations.map(([u,v],j)=>!Number.isInteger(u)&&!Number.isInteger(v)&&
      <path key={j} d={'M'+x(u)+' '+y(Math.floor(v))+'V'+y(Math.ceil(v))} stroke="var(--lane)" strokeWidth="7"/>)}
    {!draw&&points.map(([a,b],i)=>locations.map(([u,v],j)=>{
      if(!(checking&&i===active)&&groups[i]!==j)return null
      const d=streetPath(a,b,u,v)
      const moving=i===active&&checking
      return <g key={i+'-'+j} pointerEvents="none">
        <path className="walking-path" d={d} strokeWidth={i===active?3.6:2.6} stroke={palette[j]}
          opacity={active===undefined||i===active ? .95 : .35} fill="none"/>
        {moving&&<circle r="4" stroke="white" strokeWidth="1.5" fill={palette[j]} className="walker"
          style={{offsetPath:'path("'+d+'")',animationDuration:1.65/speed+'s',animationPlayState:paused?'paused':'running'}}/>}
      </g>
    }))}
    {points.map(([a,b],i)=>{
      const color=palette[groups[i]]??'#8095ac'
      return <g key={i} transform={'translate('+x(a)+' '+y(b)+')'} {...target('house',i)}>
        {draw?<circle r="7" fill={groups[i]<0?'currentColor':color} stroke="var(--surface,white)" strokeWidth="2"/>:<>
          <circle r="13" fill="transparent"/>
          {(i===active||changed.includes(i))&&<circle r="14" stroke="#db7700" fill="#ffdb8188" strokeWidth="3"/>}
          <House color={color}/>
        </>}
      </g>
    })}
    {locations.map(([a,b],i)=>{
      const pending=provisional||drag?.id===i
      const shared=points.some(([u,v])=>a===u&&b===v)
      const from=previous?.[i]
      const style={
        opacity:pending ? 0.55 : 1,
        transform:'translate('+x(a)+'px,'+y(b)+'px)',
        '--start-x':x(from?.[0]??a)+'px','--start-y':y(from?.[1]??b)+'px','--end-x':x(a)+'px',
        animationDuration:1.6/speed+'s',animationPlayState:paused?'paused':'running'
      } as CSSProperties
      return <g key={i} data-shop={i} {...target('shop',i)} className={from?'shop-relocate':'shop-pin'} style={style}>
        <circle r="13" fill="transparent"/>
        <Shop i={i} shared={shared&&!pending}/>
      </g>
    })}
    {checking&&active!==undefined&&<g pointerEvents="none">
      <text x="180" y={points[active][1]>6?275:38} textAnchor="middle" fontWeight="bold" fontSize="12" fill="currentColor" stroke="var(--surface,white)" strokeWidth="4" paintOrder="stroke">道路距離（km）</text>
      {shops.map((s,i)=><g key={i} transform={'translate('+(180+(i-(shops.length-1)/2)*53)+' '+(points[active][1]>6?298:59)+')'}>
        <rect x="-26" y="-11" width="52" height="22" rx="6" fill={palette[i]}/>
        <text textAnchor="middle" y="4" fill="white" fontSize="11" fontWeight="bold">{label(i)} {fmt(distance(points[active],s,'medians'))}</text>
      </g>)}
    </g>}
  </svg>
}
