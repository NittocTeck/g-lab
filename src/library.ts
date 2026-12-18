import {createStore,entries,delMany,get,getMany,promisifyRequest} from 'idb-keyval'
import {defaults,key,type Dataset} from './dataset'
import type {Candidate,Metric,Options,Stats} from './search'

export type Summary=Stats & {total:number;ties:number;best?:Candidate;top?:Candidate[]}
export type Run={id:string;date:string;engine:string;name:string;ref:string;basis:string;settings:Options[];summary:Summary[];metric:Metric;simple:boolean;favorite?:boolean;task?:string;variant?:boolean}
type Index={heads:Record<string,string>;sizes:Record<string,number>;logs:Run[];limit:number;completed:string[]}
const db=createStore('glab-library','lab')
const bytes=(value:unknown)=>new Blob([JSON.stringify(value)]).size
const refOf=(d:Dataset)=>d.id+':'+(d.version??1)
function put(s:IDBObjectStore,m:Index,d:Dataset){
  const ref=refOf(d)
  if(!m.sizes[ref]){
    s.put(d,ref)
    m.sizes[ref]=bytes(d)
  }
  return ref
}
function collect(s:IDBObjectStore,m:Index){
  const keep=new Set([...Object.values(m.heads),...m.logs.map(h=>h.ref)])
  for(const ref of Object.keys(m.sizes))if(!keep.has(ref)){s.delete(ref);delete m.sizes[ref]}
}
function trim(m:Index){
  let count=0
  m.logs=m.logs.filter(h=>h.favorite||++count<=m.limit)
}
// Serialize the reference change, snapshot writes and garbage collection in one transaction.
function commit(change:(s:IDBObjectStore,m:Index)=>void,initial?:Index){
  return db('readwrite',async s=>{
    const done=promisifyRequest(s.transaction)
    const request=s.get('index')
    let failure:unknown
    request.onsuccess=()=>{
      try{
        if(initial&&request.result)return
        const m:Index=request.result??initial
        change(s,m)
        collect(s,m)
        s.put(m,'index')
      }catch(e){failure=e;s.transaction.abort()}
    }
    try{await done}catch(e){throw failure??e}
  })
}
async function migrate(){
  if(await get('index',db))return
  const sets=createStore('glab-datasets','sets'),archive=createStore('glab-search','history')
  const datasets=await entries<string,Dataset>(sets)
  const records=await entries<string,Run & {rows:Dataset['rows']}>(archive)
  const initial:Index={heads:{},sizes:{},logs:[],limit:100,completed:[]}
  await commit((s,m)=>{
    const seen=new Map<string,string>()
    const signature=(d:Pick<Dataset,'name'|'rows'>)=>JSON.stringify([d.name,d.rows])
    for(const [,d] of datasets){
      const ref=put(s,m,{...d,version:1})
      m.heads[d.id]=ref
      seen.set(signature(d),ref)
    }
    for(const [id,old] of records.reverse()){
      const {rows,...h}=old
      const sig=signature(old)
      let ref=seen.get(sig)
      if(!ref){
        const experiment=new Set(rows.map(key)).size!==rows.length
        ref=put(s,m,{id:crypto.randomUUID(),version:1,name:h.name,rows,config:{...defaults,experiment,...rows.some(r=>r.validation)?{train:60,validation:20}:{}}})
        seen.set(sig,ref)
      }
      m.logs.push({...h,id,engine:'旧版',basis:h.basis??'train',ref})
    }
    m.limit=Math.max(100,m.logs.length)
  },initial)
  // Retire only the imported keys after the new database is durable.
  await Promise.allSettled([delMany(datasets.map(([id])=>id),sets),delMany(records.map(([id])=>id),archive)])
}
let ready:Promise<void>|undefined
function init(){return ready??=migrate().catch(e=>{ready=undefined;throw e})}
async function change(fn:(s:IDBObjectStore,m:Index)=>void){await init();await commit(fn)}
export async function library(){
  await init()
  const m=(await get<Index>('index',db))!
  return {...m,bytes:bytes(m)+Object.values(m.sizes).reduce((a,b)=>a+b,0)}
}
export async function datasets(){
  const m=await library()
  return (await getMany<Dataset>(Object.values(m.heads),db)).filter((d):d is Dataset=>!!d)
}
export async function snapshot(ref:string){
  await init()
  const d=await get<Dataset>(ref,db)
  if(!d)throw Error('この版は削除されました')
  return d
}
export function saveData(d:Dataset){
  return change((s,m)=>{
    const current=m.heads[d.id]
    if(current!==undefined?current!==refOf(d):!!d.version)throw Error('別の画面で変更されました。一覧から開き直してください')
    m.heads[d.id]=put(s,m,{...d,version:(d.version??0)+1})
  })
}
export function removeData(d:Dataset){
  return change((_,m)=>{if(m.heads[d.id]===refOf(d))delete m.heads[d.id]})
}
export async function copyData(d:Dataset,name:string){
  const copy={...d,id:crypto.randomUUID(),version:undefined,name}
  await saveData(copy)
  return {...copy,version:1}
}
export function recordRun(d:Dataset,run:Omit<Run,'ref'|'name'|'engine'>){
  return change((s,m)=>{
    const previous=m.logs.find(h=>h.id===run.id)
    const h={...run,name:d.name,engine:'AI-001 v0.9.0',ref:put(s,m,d),favorite:previous?.favorite}
    m.logs=m.logs.filter(x=>x.id!==h.id)
    m.logs.unshift(h)
    m.logs.sort((a,b)=>b.date.localeCompare(a.date))
    trim(m)
  })
}
export function favorite(id:string){return change((_,m)=>{
  const h=m.logs.find(h=>h.id===id)
  if(h){h.favorite=!h.favorite;trim(m)}
})}
export function removeLogs(id?:string){return change((_,m)=>{m.logs=m.logs.filter(h=>id?h.id!==id:h.favorite)})}
export function setLimit(n:number){return change((_,m)=>{
  if(!Number.isSafeInteger(n)||n<1)throw Error('1以上の整数を指定してください')
  m.limit=n;trim(m)
})}
export function cleanup(){return change(()=>{})}
export function completeTask(id:string){return change((_,m)=>{if(!m.completed.includes(id))m.completed.push(id)})}
