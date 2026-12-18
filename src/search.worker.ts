import {Search,compare,estimate} from './search'
import type {Candidate,Metric,Options} from './search'
import type {Row} from './dataset'
let runs:Search[]=[]
let sorted:Candidate[][]=[]
let metric:Metric='accuracy',simple=false
function cmp(a:Candidate,b:Candidate){return compare(a,b,metric,simple)}
function rank(){
  sorted=runs.map(r=>r.results.slice().sort(cmp))
  postMessage({summaries:runs.map((r,i)=>{
    const items=sorted[i],best=items[0]
    return {...r.stats,best,total:items.length,ties:items.filter(x=>cmp(x,best)===0).length}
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
    if(data.metric){metric=data.metric;simple=data.simple}
    if(data.page!==undefined){
      const list=sorted[data.run],start=data.page*20
      let rankAt=start
      while(rankAt>0&&!cmp(list[rankAt],list[rankAt-1]))rankAt--
      postMessage({items:list.slice(start,start+20).map((item,i)=>{
        if(i&&cmp(item,list[start+i-1]))rankAt=start+i
        return {...item,rank:rankAt+1}
      })})
    }else if(data.step!==undefined){
      const r=runs[0]
      if(!r.finished&&r.frames.length<6000&&r.stats.generated<=1000)r.advance(data.step)
      const frame=r.frames[data.step]
      if(!frame){postMessage({end:true});return}
      const best=r.frames.slice(0,data.step+1).reduce<Candidate|undefined>((b,f)=>
        f.phase===5&&f.item&&(!b||cmp(f.item,b)<0)?f.item:b,undefined)
      postMessage({frame:{...frame,best},step:data.step})
    }else{
      runs.forEach(r=>r.advance(Infinity))
      rank()
    }
  }catch(e){postMessage({error:(e as Error).message})}
}
