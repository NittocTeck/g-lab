export type Point=[number,number]
export type Method='means'|'medians'
export const homes:Point[]=[[1,2],[2,1],[2,3],[10,11],[11,10],[12,12]]
export const distance=([x,y]:Point,[u,v]:Point,method:Method)=>
  method==='means'?Math.hypot(x-u,y-v):Math.abs(x-u)+Math.abs(y-v)

export function nearest(p:Point,shops:Point[],method:Method){
  const ds=shops.map(s=>distance(p,s,method))
  return ds.indexOf(Math.min(...ds))
}
export function measure(points:Point[],shops:Point[],method:Method){
  const ds=points.map(p=>distance(p,shops[nearest(p,shops,method)],method))
  return {average:ds.reduce((s,d)=>s+d,0)/ds.length, squared:ds.reduce((s,d)=>s+d*d,0)}
}
export function center(group:Point[],method:Method):Point{
  function middle(axis:0|1){
    const v=group.map(p=>p[axis]).sort((a,b)=>a-b)
    if(method==='means')return v.reduce((s,x)=>s+x,0)/v.length
    return (v[Math.floor((v.length-1)/2)]+v[Math.floor(v.length/2)])/2
  }
  return [middle(0),middle(1)]
}

// 両手法を同じ出発点で比較するため、初期配置だけは共通の直線距離を使う。
function seeds(points:Point[],k:number){
  if(!Number.isInteger(k)||k<1||k>points.length)throw Error('店舗数を確認してください')
  if(k===1)return [points[0]]
  let longest=-1
  let shops:Point[]=[]
  for(const a of points)for(const b of points){
    const d=distance(a,b,'means')
    if(d>longest){shops=[a,b];longest=d}
  }
  while(shops.length<k){
    const gaps=points.map(p=>Math.min(...shops.map(s=>distance(p,s,'means'))))
    shops.push(points[gaps.indexOf(Math.max(...gaps))])
  }
  return shops
}

export type Frame={
  round:number
  phase:'start'|'check'|'assign'|'move'|'done'|'limit'
  shops:Point[]
  groups:number[]
  active?:number
  changed:number[]
}
export function cluster(points:Point[],k:number,method:Method){
  return traceFrom(points,seeds(points,k),method)
}

export function traceFrom(points:Point[],start:Point[],method:Method){
  const frames:Frame[]=[]
  let shops=start
  let groups=points.map(()=>-1)
  frames.push({round:1,phase:'start',shops,groups,changed:[]})
  for(let round=1;round<=50;round++){
    const next=points.map(p=>nearest(p,shops,method))
    if(round===1){
      const partial=[...groups]
      for(let active=0;active<points.length;active++){
        frames.push({round,phase:'check',shops,groups:[...partial],active,changed:[]})
        partial[active]=next[active]
        frames.push({round,phase:'assign',shops,groups:[...partial],active,changed:[]})
      }
    }else{
      const changed=next.flatMap((n,i)=>n!==groups[i]?[i]:[])
      frames.push({round,phase:changed.length?'assign':'done',shops,groups:next,changed})
      if(!changed.length)return frames
    }
    groups=next
    shops=shops.map((s,j)=>{
      const members=points.filter((_,i)=>groups[i]===j)
      return members.length?center(members,method):s
    })
    frames.push({round,phase:'move',shops,groups,changed:[]})
  }
  frames.push({round:50,phase:'limit',shops,groups,changed:[]})
  return frames
}
export function finalShops(points:Point[],k:number,method:Method){
  return cluster(points,k,method).at(-1)!.shops
}

export const expanded:Point[]=[...homes,[8,5],[4,9],[10,4],[11,6],[6,9],[6,11]]
export const fmt=(v:number)=>String(Number(v.toFixed(2)))
export const xy=(p:Point)=>'('+p.map(fmt).join(', ')+')'
export const palette=['#008571','#3265cd','#c75120','#8052c7','#b02c65','#846412']
export const label=(n:number)=>'ABCDEF'[n]

// Evaluate each proposed layout against the same walking-distance target.
export const walkingLimit=2
export function planFor(k:number){
  const shops=finalShops(expanded,k,'medians')
  const groups=expanded.map(h=>nearest(h,shops,'medians'))
  const lengths=expanded.map((h,i)=>distance(h,shops[groups[i]],'medians'))
  const outside=lengths.flatMap((d,i)=>d>walkingLimit?[i]:[])
  const average=measure(expanded,shops,'medians').average
  const wcss=measure(expanded,finalShops(expanded,k,'means'),'means').squared
  return {shops,groups,outside,average,wcss}
}
