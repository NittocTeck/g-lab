import {type PointerEvent} from 'react'
import {distance,fmt,homes,palette,xy,type Point} from './clustering'

type PlotProps={
  points?:Point[]
  size?:number
  groups?:number[]
  centers?:Point[]
  previous?:Point[]
  picks?:number[]
  highlight?:number[]
  select?:(i:number)=>void
  mark?:Point
  place?:(point:Point)=>void
  triangle?:'line'|'hint'|'result'|'walk'|'both'
  walking?:boolean
}

export function PointPlot({points=homes,size=12,groups=[],centers=[],previous=[],picks=[],highlight=[],select,mark,place,triangle,walking=false}:PlotProps){
  // Keep the six points in the same place when switching to the lasso and town.
  const first=size===12?1:0
  const scale=size===12?27:300/size
  const ticks=Array.from({length:size+1-first},(_,i)=>i+first)
  const x=(a:number)=>30+scale*(a-first)
  const y=(b:number)=>330-scale*(b-first)
  const pos=([a,b]:Point)=>'translate('+x(a)+' '+y(b)+')'
  function locate(e:PointerEvent<SVGSVGElement>){
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(e.currentTarget.getScreenCTM()!.inverse())
    const snap=(n:number)=>Math.max(first,Math.min(size,first+Math.round(n*10/scale)/10))
    place?.([snap(p.x-30),snap(330-p.y)])
  }
  const [start,finish]=points
  const road=triangle==='walk'||triangle==='both'
  function route(a:number,b:number,c:Point){
    const endX=x(c[0]),endY=y(c[1])
    return 'M'+x(a)+' '+y(b)+(walking?'H'+endX+'V'+endY:'L'+endX+' '+endY)
  }
  return <svg viewBox="0 0 360 360" className={'point-plot'+(place?' marking':'')} aria-label="点と中心の位置" onPointerDown={place?locate:undefined}>
    {ticks.map(n=><g key={n}>
      <path d={'M'+x(n)+' 30V330M30 '+y(n)+'H330'} stroke="var(--edge)"/>
      <text x={x(n)} y="354">{n}</text><text x="10" y={y(n)+4}>{n}</text>
    </g>)}
    <path d="M30 19V330H342" stroke="var(--soft)" fill="none"/>
    <text x="30" y="14">B</text><text x="350" y="334">A</text>
    {triangle&&<>
      {triangle!=='line'&&<g className="triangle-hint">
        <path d="M80 230 H280 V80 Z" fill="#14b8a61a" stroke="var(--brand)" strokeWidth="2.5" strokeDasharray="6 4"/>
        <path d="M266 230V216H280" fill="none" stroke="var(--brand)" strokeWidth="2"/>
        <text x="180" y="254">横 4</text><text x="305" y="160">縦 3</text>
      </g>}
      {road&&<>
        <path d="M80 230H280V80" fill="none" stroke="#de7926" strokeWidth="6" strokeLinejoin="round"/>
        <text className="walk-label" x="180" y="295">道のり　{triangle==='both'?fmt(distance(start,finish,'medians')):'？'}</text>
      </>}
      <line x1={x(start[0])} y1={y(start[1])} x2={x(finish[0])} y2={y(finish[1])} stroke="var(--brand)" strokeWidth="4" strokeDasharray={road?'7 6':undefined}/>
      <text className="side" x="159" y="145">{road||triangle==='result'?fmt(distance(start,finish,'means')):'？'}</text>
    </>}
    {points.map(([a,b],i)=>{
      const c=centers[groups[i]]
      return c&&<path key={i} className="point-link" d={route(a,b,c)} fill="none" stroke={palette[groups[i]]} strokeWidth="2.6"/>
    })}
    {previous.map(([a,b],i)=>{
      const c=centers[i]
      return c&&<g key={i}>
        <path d={route(a,b,c)} fill="none" stroke={palette[i]} strokeWidth="2" strokeDasharray="4 5"/>
        <circle cx={x(a)} cy={y(b)} r="12" stroke={palette[i]} fill="none" strokeDasharray="4 3"/>
      </g>
    })}
    {points.map((p,i)=>{
      const pick=picks.indexOf(i)
      const color=palette[pick>=0?pick:groups[i]]??'currentColor'
      const description='点'+(i+1)+' '+xy(p)
      return <g key={i} transform={pos(p)}
        {...select?{role:'button',tabIndex:0,'aria-label':description,'aria-pressed':pick>=0,
          onClick:()=>select(i),onKeyDown:(e:React.KeyboardEvent)=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();select(i)}}}:{}}>
        {highlight.includes(i)&&<circle r="14" stroke="#e88d17" fill="#ecac2822" strokeWidth="3"/>}
        {pick>=0&&<circle r="13" fill="none" stroke={color} strokeWidth="3"/>}
        <circle r={select?9:8} fill={color} stroke="var(--surface,white)" strokeWidth="2"/>
        {size<12&&<text className="coord" y="-16">{xy(p)}</text>}
        {select&&<circle r="15" fill="transparent"/>}
      </g>
    })}
    {centers.map((p,i)=><g key={i} transform={pos(p)}>
      <path d="M0 -13 L13 0 L0 13 L-13 0Z" fill={palette[i]} stroke="var(--surface,white)" strokeWidth="2.5"/>
      <path d="M-5 0H5M0 -5V5" stroke="white" strokeWidth="2"/>
    </g>)}
    {mark&&<g transform={pos(mark)} fill="none" stroke="#e78a13" strokeWidth="3"><circle r="13"/><path d="M0 -18V-8M0 8V18M-18 0H-8M8 0H18"/></g>}
  </svg>
}
