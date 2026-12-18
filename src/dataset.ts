export const defaults = {
  formula:'A+B', low:0, high:100, from:0, to:100, count:100, seed:12345,
  pattern:'ランダム', rounding:'除外', noise:0, min:-3, max:3,
  train:80, experiment:false, overlap:0
}
export type Config = typeof defaults & {validation?:number}
export type Row = { a:number; b:number; answer:number; test:boolean; validation?:boolean }
export type Dataset = {version?:number;id:string; name:string; rows:Row[]; config:Config}
export const key = (r:Row)=> r.a+','+r.b
export function leakage(rows:Row[]) {
  const training = new Set(rows.filter(r=>!r.test&&!r.validation).map(key))
  return rows.filter(r=>r.test && training.has(key(r))).length
}
export function check(rows:Row[], experiment:boolean) {
  if (!Array.isArray(rows) || !rows.length || rows.length>10000) throw Error('1〜10,000件を指定してください')
  const seen=new Set<string>()
  for(const r of rows){
    if(!r || ![r.a,r.b,r.answer].every(Number.isSafeInteger)||typeof r.test!=='boolean') throw Error('A・B・正解には安全な整数が必要です')
    if(r.validation!==undefined&&(typeof r.validation!=='boolean'||(r.validation&&r.test)))throw Error('用途を確認してください')
    if(!experiment && seen.has(key(r))) throw Error('入力が重複しています。分割タブで実験モードを選べます')
    seen.add(key(r))
  }
}
export function validate(c:Config){
  for(const k of Object.keys(defaults) as (keyof typeof defaults)[]){
    if(typeof c[k]!==typeof defaults[k] || (typeof c[k]==='number'&&!Number.isSafeInteger(c[k]))) throw Error('設定値を確認してください。数値は整数です')
  }
  if(c.validation!==undefined&&(!Number.isInteger(c.validation)||c.validation<0||c.validation+c.train>100))throw Error('訓練・検証の割合を確認してください')
  if(c.count<1||c.count>10000||c.low>c.high||c.from>c.to||c.min>c.max||
    [c.low,c.high,c.from,c.to,c.min,c.max].some(v=>Math.abs(v)>1000000)||
    [c.noise,c.train,c.overlap].some(v=>v<0||v>100) || c.seed<0||c.seed>4294967295)
    throw Error('範囲は±100万以内、件数は1〜10,000、割合は0〜100、シードは0〜4294967295です')
  if(!['ランダム','連番','同一値','全組み合わせ'].includes(c.pattern)||!['除外','四捨五入','切り上げ','切り捨て'].includes(c.rounding))throw Error('生成方法が不正です')
}
type Expr=(a:number,b:number)=>number
const functions = new Map<string,(x:number)=>number>([['sqrt',x=>{
  if(x<0) throw Error('負数の平方根')
  return Math.sqrt(x)
}]])
export function parse(formula:string):Expr{
  if(formula.length>160) throw Error('数式は160文字まで')
  const tokens=formula.normalize('NFKC').replaceAll('×','*').replaceAll('÷','/').replaceAll('−','-')
    .toLowerCase().match(/[a-z]+|\d+(?:\.\d+)?|\S/g)??[]
  let i=0
  function expression(limit=0):Expr {
    const t=tokens[i++]
    let left:Expr
    if(t==='a') left=a=>a
    else if(t==='b') left=(_,b)=>b
    else if(t==='-'||t==='+'){
      const value=expression(3)
      left=(a,b)=>t==='-'?-value(a,b):value(a,b)
    }else if(t==='('||functions.has(t)){
      if(t!=='('&&tokens[i++]!=='(') throw Error('関数には括弧が必要です')
      const inner=expression()
      if(tokens[i++]!==')') throw Error('閉じ括弧が必要です')
      const fn=functions.get(t)
      left=fn?(a,b)=>fn(inner(a,b)):inner
    }else if(Number.isFinite(Number(t))) left=()=>Number(t)
    else throw Error('数式を確認してください。例 A+B*2')
    while(i<tokens.length){
      const op=tokens[i]
      const priority=op==='^'?4:['*','/'].includes(op)?2:['+','-'].includes(op)?1:0
      if(priority<=limit) break
      i++
      const lhs=left, rhs=expression(op==='^'?3:priority)
      left=(a,b)=>{
        const x=lhs(a,b),y=rhs(a,b)
        if(op==='/'&&y===0) throw Error('ゼロ除算')
        const z=op==='+'?x+y:op==='-'?x-y:op==='*'?x*y:op==='/'?x/y:x**y
        if(!Number.isFinite(z)||Math.abs(z)>Number.MAX_SAFE_INTEGER) throw Error('範囲外')
        return z
      }
    }
    return left
  }
  const result=expression()
  if(i!==tokens.length)throw Error('演算子や括弧を確認してください')
  return result
}

function random(seed:number){
  return ()=> {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return seed/4294967296
  }
}
export function allocation(size:number,c:Config){
  const v=c.validation??0
  const weights=[c.train,v,100-c.train-v]
  const counts=weights.map(w=>Math.floor(size*w/100))
  const order=[0,1,2].sort((a,b)=>(size*weights[b])%100-(size*weights[a])%100)
  for(const i of order.slice(0,size-counts.reduce((a,b)=>a+b,0)))counts[i]++
  return counts
}
export const part=(r:Row)=>r.test?'test':r.validation?'validation':'train'
export function distribution(rows:Row[],three:boolean){
  const test=rows.filter(r=>r.test).length,valid=rows.filter(r=>r.validation).length
  return '訓練 '+(rows.length-test-valid)+'件'+(three||valid?' ／ 検証 '+valid+'件':'')+' ／ テスト '+test+'件'
}
export function validationLeaks(rows:Row[]){
  const other=new Set(rows.filter(r=>!r.validation).map(key))
  return rows.filter(r=>r.validation&&other.has(key(r))).length
}
export function split(rows:Row[],c:Config){
  validate(c)
  check(rows,c.experiment)
  const rng=random(c.seed)
  const ids=rows.map((_,i)=>i)
  for(let i=ids.length-1;i>0;i--){
    const j=Math.floor(rng()*(i+1))
    ;[ids[i],ids[j]]=[ids[j],ids[i]]
  }
  const [n,v,t]=allocation(rows.length,c)
  const output:Row[]=rows.map(r=>({...r,test:true,validation:false}))
  for(const i of ids.slice(0,n))output[i].test=false
  for(const i of ids.slice(n,n+v))output[i]={...rows[i],test:false,validation:true}
  if(c.experiment && c.overlap && n){
    const copies=Math.round(t*c.overlap/100)
    for(let i=0;i<copies;i++)output[ids[n+v+i]]={...rows[ids[i%n]],test:true,validation:false}
  }
  return output
}
export function generate(c:Config,progress:(n:number)=>void){
  validate(c)
  const calc=parse(c.formula), rng=random(c.seed)
  const width=c.high-c.low+1,height=c.to-c.from+1,start=Math.max(c.low,c.from)
  const size=c.pattern==='同一値'?Math.max(0,Math.min(c.high,c.to)-start+1):width*height
  const rows:Row[]=[], seen=new Set<string>(), reasons:Record<string,number>={}, samples:string[]=[]
  let attempts=0
  const max=c.count*100
  while(attempts<max && rows.length<c.count && seen.size<size){
    const i=attempts++
    if(i%1000===0) progress(i)
    let a=c.low+i%width,b=c.from+Math.floor(i/width)
    if(c.pattern==='ランダム'){
      a=c.low+Math.floor(rng()*width)
      b=c.from+Math.floor(rng()*height)
    }else if(c.pattern==='同一値') a=b=start+i
    else if(c.pattern==='連番') b=c.from+i%height
    const pair=a+','+b
    if(c.pattern==='連番'&&seen.has(pair)) {attempts--;break}
    try{
      if(seen.has(pair)) throw Error('重複')
      seen.add(pair)
      let answer=calc(a,b)
      if(!Number.isInteger(answer)){
        if(c.rounding==='除外')throw Error('小数')
        answer=c.rounding==='切り上げ'?Math.ceil(answer):c.rounding==='切り捨て'?Math.floor(answer):Math.sign(answer)*Math.round(Math.abs(answer))
      }
      if(rng()*100<c.noise) answer+=c.min+Math.floor(rng()*(c.max-c.min+1))
      if(!Number.isSafeInteger(answer))throw Error('範囲外')
      rows.push({a,b,answer,test:false})
    }catch(e){
      const reason=(e as Error).message
      reasons[reason]=(reasons[reason]??0)+1
      if(samples.length<20)samples.push(pair+' → '+reason)
    }
  }
  return {rows:rows.length?split(rows,c):[],attempts,reasons,samples}
}
export function readFile(text:string,csv:boolean,base:Dataset):Dataset{
  const clean=text.trim()
  if(!csv){
    const {rows,name,config}=JSON.parse(clean)
    validate(config)
    check(rows,config.experiment)
    if(typeof name!=='string'||!name.trim())throw Error('名前が必要です')
    return {...base,name,config,rows}
  }
  const lines=clean.split(/\r?\n/)
  if(!/^a,b,answer(,split)?$/i.test(lines.shift()??''))throw Error('先頭行は A,B,answer,split にしてください')
  const rows=lines.map((line,i)=>{
    const [a,b,y,part='train',...extra]=line.split(',').map(v=>v.trim())
    if(extra.length||![a,b,y].every(v=>/^-?\d+$/.test(v))||!['train','validation','test'].includes(part))throw Error((i+2)+'行目を確認してください')
    return {a:+a,b:+b,answer:+y,test:part==='test',validation:part==='validation'}
  })
  check(rows,base.config.experiment)
  const config={...base.config}
  if(rows.some(r=>r.validation)){
    config.train=Math.round(100*rows.filter(r=>!r.validation&&!r.test).length/rows.length)
    config.validation=Math.min(100-config.train,Math.round(100*rows.filter(r=>r.validation).length/rows.length))
  }else delete config.validation
  return {...base,config,rows}
}
