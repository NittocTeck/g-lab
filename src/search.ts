import type {Row} from './dataset'
export type Options={depth:number; advanced:boolean; dfs:boolean; fast:boolean; dedup:boolean}
export const basic:Options={depth:2,advanced:false,dfs:false,fast:false,dedup:true}
export type Metric='accuracy'|'mae'|'mse'
export type Score=Record<Metric,number>
export type Candidate=Score & {formula:string;test:Score|null}
export type Stats={generated:number;duplicates:number;invalid:number;calls:number;ms:number;early:boolean}
export const size=(depth:number)=>16*(8**depth-1)/7
export function estimate(settings:Options[],count:number){
  const total=settings.reduce((n,o)=>n+size(o.depth),0)
  const calls=total*count
  return {total,calls,blocked:!count||total>1000000||calls>20000000||
    settings.some(o=>!Number.isInteger(o.depth)||o.depth<1||o.depth>(o.advanced?6:4))}
}
function* branch(prefix:string,remaining:number,dfs:boolean):Generator<string>{
  for(const op of '+-*/')for(const variable of 'AB'){
    const formula=prefix+op+variable
    if(dfs||remaining===1)yield formula
    if(remaining>1)yield* branch(formula,remaining-1,dfs)
  }
}
export function* formulas(o:Options){
  for(let depth=o.dfs?o.depth:1;depth<=o.depth;depth++)
    for(const v of 'AB')yield* branch(v,depth,o.dfs)
}
export type Tree={op:string; children:Tree[]}
export function ast(s:string):Tree{
  for(const group of ['+-','*/']){
    for(let i=s.length-2;i>0;i-=2)if(group.includes(s[i]))
      return {op:s[i],children:[ast(s.slice(0,i)),ast(s.slice(i+1))]}
  }
  return {op:s,children:[]}
}
export function canonical(t:Tree):string{
  const {op,children}=t
  if(!children.length)return op
  if(op==='+'||op==='*'){
    const parts:string[]=[]
    function collect(n:Tree){
      if(n.op===op)n.children.forEach(collect)
      else parts.push(canonical(n))
    }
    collect(t)
    return op+'('+parts.sort().join(',')+')'
  }
  return op+'('+children.map(canonical).join(',')+')'
}
export function evaluate(t:Tree,r:Row):number{
  if(t.op==='A')return r.a
  if(t.op==='B')return r.b
  const x=evaluate(t.children[0],r),y=evaluate(t.children[1],r)
  const z=t.op==='+'?x+y:t.op==='-'?x-y:t.op==='*'?x*y:y===0?NaN:x/y
  return Number.isFinite(z)?z:NaN
}
function score(tree:Tree,rows:Row[],stats:Stats):Score|null{
  if(!rows.length)return null
  let hits=0,abs=0,squared=0
  for(const row of rows){
    stats.calls++
    const diff=evaluate(tree,row)-row.answer
    if(!diff)hits++
    abs+=Math.abs(diff)
    squared+=diff*diff
    if(!Number.isFinite(squared))return null
  }
  return {accuracy:hits/rows.length,mae:abs/rows.length,mse:squared/rows.length}
}
export function compare(a:Candidate,b:Candidate,m:Metric,simple:boolean){
  return (m==='accuracy'?b[m]-a[m]:a[m]-b[m])||(simple?a.formula.length-b.formula.length:0)
}
export type Frame={rank?:number;count?:number;ties?:number;formula:string;phase:number;duplicate?:string;item?:Candidate;best?:Candidate}
export class Search {
  stats:Stats={generated:0,duplicates:0,invalid:0,calls:0,ms:0,early:false}
  results:Candidate[]=[]
  frames:Frame[]=[]
  finished=false
  iterator:Generator<Frame>
  constructor(rows:Row[],o:Options){
    if(estimate([o],rows.length).blocked||!rows.some(r=>!r.test))throw Error('訓練データまたは負荷を確認してください')
    this.iterator=this.steps(rows,o)
  }
  private *steps(rows:Row[],o:Options):Generator<Frame>{
    const train=rows.filter(r=>!r.test),test=rows.filter(r=>r.test)
    const seen=new Map<string,string>()
    for(const formula of formulas(o)){
      this.stats.generated++
      yield {formula,phase:0}
      const tree=ast(formula)
      if(o.dedup){
        const key=canonical(tree),duplicate=seen.get(key)
        if(duplicate){
          this.stats.duplicates++
          yield {formula,phase:1,duplicate}
          continue
        }
        seen.set(key,formula)
      }
      yield {formula,phase:1}
      yield {formula,phase:2}
      const values=score(tree,train,this.stats)
      if(!values){
        this.stats.invalid++
        yield {formula,phase:3}
        continue
      }
      const item={formula,...values,test:score(tree,test,this.stats)}
      yield {formula,phase:3,item}
      yield {formula,phase:4,item}
      this.results.push(item)
      yield {formula,phase:5,item}
      if(o.fast&&item.accuracy===1){
        this.stats.early=this.stats.generated<size(o.depth)
        break
      }
    }
  }
  advance(target:number){
    const start=performance.now()
    while(!this.finished&&this.frames.length<=target){
      const step=this.iterator.next()
      if(step.done)this.finished=true
      else if(this.stats.generated<=1000)this.frames.push(step.value)
      else if(target!==Infinity)break
    }
    this.stats.ms+=performance.now()-start
  }
}

export function inspect(frames:Frame[],step:number,metric:Metric,simple:boolean):Frame {
  const frame=frames[step]
  const ranked=frames.slice(0,step+1).flatMap(f=>f.phase===5&&f.item?[f.item]:[])
  const cmp=(a:Candidate,b:Candidate)=>compare(a,b,metric,simple)
  const best=ranked.reduce<Candidate|undefined>((b,a)=>!b||cmp(a,b)<0?a:b,undefined)
  const item=frame.item
  const rank=frame.phase===5&&item?1+ranked.filter(a=>cmp(a,item)<0).length:undefined
  return {...frame,best,rank,count:ranked.length,ties:best?ranked.filter(a=>!cmp(a,best)).length:0}
}
