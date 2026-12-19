import {Search,inspect,estimate} from './search'
import type {Candidate,Metric,Options} from './search'
import type {Row} from './dataset'
let lastStep=0
let runs:Search[]=[]
let sorted:Candidate[][]=[]
let metric:Metric='accuracy',simple=false
let basis:'train'|'validation'|'test'='train'
function value(a:Candidate){return (basis==='train'?a:a[basis])?.[metric]}
function cmp(a:Candidate,b:Candidate){
  const x=value(a),y=value(b)
  if(!Number.isFinite(x)||!Number.isFinite(y))return Number(Number.isFinite(y))-Number(Number.isFinite(x))
  return (metric==='accuracy'?y!-x!:x!-y!)||(simple?a.formula.length-b.formula.length:0)
}
function rank(run:number){
  sorted=runs.map(r=>r.results.slice().sort(cmp))
  postMessage({run,summaries:runs.map((r,i)=>{
    const items=sorted[i],best=items.find(t=>Number.isFinite(value(t)))
    return {...r.stats,top:items.slice(0,5),best,total:items.length,ties:best?items.filter(x=>cmp(x,best)===0).length:0}
  })})
}
self.onmessage=({data})=>{
  try{
    if(data.rows){
      const options:Options[]=data.options
      const rows:Row[]=data.rows
      if(estimate(options,rows.length).blocked)throw Error('負荷上限を超えています')
      runs=options.map(o=>new Search(rows,o))
      sorted=[]
    }
    if(data.basis)basis=data.basis
    if(data.metric){metric=data.metric;simple=data.simple}
    if(data.rerank)data.step=lastStep
    if(data.page!==undefined){
      const list=sorted[data.run],start=data.page*20
      let rankAt=start
      while(rankAt>0&&!cmp(list[rankAt],list[rankAt-1]))rankAt--
      postMessage({items:list.slice(start,start+20).map((item,i)=>{
        if(i&&cmp(item,list[start+i-1]))rankAt=start+i
        return {...item,rank:Number.isFinite(value(item))?rankAt+1:'—'}
      })})
    }else if(data.step!==undefined){
      const r=runs[data.run??0]
      if(!r.finished&&r.frames.length<6000&&r.stats.generated<=1000)r.advance(data.step)
      const frame=r.frames[data.step]
      if(!frame){postMessage({end:true});return}
      lastStep=data.step
      postMessage({run:data.run??0,frame:inspect(r.frames,data.step,metric,simple),step:data.step})
    }else{
      runs.forEach(r=>{if(!r.finished)r.advance(Infinity)})
      rank(data.rows?0:data.run??0)
    }
  }catch(e){postMessage({error:(e as Error).message})}
}
