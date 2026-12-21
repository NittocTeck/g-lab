import {createContext, useContext, useEffect, useRef, useState, type ReactNode} from 'react'
import {Bookmark, ChevronRight, Search, X} from 'lucide-react'
import terms from './glossary.json'
import {assessment, type Activity, type Progress} from './progress'
import {Back} from './Back'

type Term = typeof terms[number]
type Props = {data: Progress; record: (event: Activity) => void}
const Context = createContext<(Props & {open:(id:string)=>void}) | null>(null)
const names = new Map(terms.flatMap(t => [t.name,...t.aliases].map(n=>[n,t.id] as const)))
const match = new RegExp('(' + [...names.keys()].sort((a,b)=>b.length-a.length)
  .map(n=>n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|') + ')','g')
const find = (id:string) => terms.find(t=>t.id===id)!
const levels = ['まだ知らない','聞いたことがある','意味がわかる','自分の言葉で説明できる','実際に使える','人に教えられる']
const label = (value?:number) => value === undefined ? '未評価' : 'Lv.'+value

export function Linked({children}:{children:string}) {
  const context=useContext(Context)
  if (!context) return children
  return children.split(match).map((part,i)=> i%2 ?
    <button type="button" key={i} className="keyword" onClick={()=>context.open(names.get(part)!)}>{part}</button> : part)
}

export function TermProvider({data,record,children}:Props & {children:ReactNode}) {
  const [stack,setStack]=useState<string[]>([])
  const dialog=useRef<HTMLDialogElement>(null)
  const current=stack.at(-1)
  useEffect(()=>{
    if(current) {
      dialog.current?.showModal()
      dialog.current?.scrollTo(0,0)
      dialog.current?.querySelector('h2')?.focus({preventScroll:true})
    }
  },[current])
  function open(id:string){setStack(old=>[...old,id])}
  return <Context.Provider value={{data,record,open}}>
    {children}
    <dialog ref={dialog} aria-labelledby="word" onClose={()=>setStack([])}
      onClick={e=>{if(e.target===dialog.current)dialog.current.close()}}>
      {current && <div className="word-content" key={current}>
        <div className="flex justify-between items-center">
          {stack.length>1 ? <button className="keyword" onClick={()=>setStack(stack.slice(0,-1))}>← 前の用語</button> :
            <span className="chapter-label">用語解説</span>}
          <button aria-label="閉じる" className="p-2" onClick={()=>dialog.current?.close()}><X/></button>
        </div>
        <Detail term={find(current)}/>
      </div>}
    </dialog>
  </Context.Provider>
}

function Detail({term:t}:{term:Term}) {
  const {data,record,open}=useContext(Context)!
  const review=data.reviews?.[t.id] ?? {}
  const score=assessment(review)
  const [practice,setPractice]=useState(false)
  return <>
    {!practice && <>
    <h2 tabIndex={-1} id="word">{t.name}</h2>
    {t.topic && <p className="text-sm text-teal-700 mt-1">G検定関連 ・ {t.topic}</p>}
    <p className="my-3 leading-relaxed">{t.definition}</p>
    <p className="muted">例　{t.example}</p>
    <button className="save" aria-pressed={!!review.star} onClick={()=>record({term:t.id,patch:{star:!review.star}})}>
      <Bookmark size={17} fill={review.star?'currentColor':'none'}/>{review.star?'復習リストに追加済み':'復習リストに追加'}</button></>}
    {practice ? <Drill term={t} done={()=>setPractice(false)}/> : <>
      <section className="scores">
        <strong>自己評価　{label(review.level)}</strong>
        <div className="flex gap-1 my-2">{levels.map((name,i)=><button key={name} aria-pressed={review.level===i}
          title={name} aria-label={'Lv.'+i+' '+name} onClick={()=>record({term:t.id,patch:{level:i}})}>{i}</button>)}</div>
        <p className="muted">{review.level===undefined?'0〜5で今の理解度を選ぼう':levels[review.level]}</p>
        <hr className="my-4 border-teal-100"/>
        <strong>自動評価　{label(score.level)}</strong>
        <p className="muted">{score.total}問中 {score.correct}問正解　{score.total<3?'あと'+(3-score.total)+'問で評価':Math.round(score.correct/score.total*100)+'%'}</p>
        <details><summary>評価の仕組み・解答履歴</summary>
          異なる直近10問の最新解答を集計。3問から評価し、正答率が20%上がるごとに1段階、100%でLv.5です。演習成績の目安です。
          {review.answers?.slice().reverse().map((a,i)=><p key={i}>{new Date(a.date).toLocaleString('ja-JP')}　{a.id.includes('/')?'用語 '+a.id.split('/')[1]:'章末'}　{a.correct?'正解':'不正解'}</p>)}
        </details>
      </section>
      <button className="primary w-full my-4" onClick={()=>setPractice(true)}>この用語を練習する（3問）</button>
      <div className="flex gap-2 flex-wrap items-center text-sm">関連用語
        {t.related.map(id=><button className="tag" key={id} onClick={()=>open(id)}>{find(id).name}</button>)}
      </div>
      <a className="back mt-5" href={t.chapter?'#learn/'+t.chapter:'#settings'} onClick={e=>e.currentTarget.closest('dialog')?.close()}>
        {t.chapter?'第'+t.chapter+'章を読む':'設定を見る'}<ChevronRight size={16}/></a>
    </>}
  </>
}

function Drill({term,done}:{term:Term;done:()=>void}) {
  const {record}=useContext(Context)!
  const [index,setIndex]=useState(0)
  const [picked,setPicked]=useState<Term>()
  const [options]=useState(()=>Array.from({length:3},()=>{
    const pool=terms.filter(t=>t!==term && !t.example.includes(term.name) && !t.definition.includes(term.name))
    const rows=[term]
    while(rows.length<4) rows.push(...pool.splice(Math.floor(Math.random()*pool.length),1))
    const n=Math.floor(Math.random()*4)
    return rows.slice(n).concat(rows.slice(0,n))
  }))
  const field=(['definition','example','name'] as const)[index]
  return <section className="grid gap-2">
    <h2 id="word">{index===2?"用語の確認":term.name}</h2><h3>{index+1}/3　{['正しい説明は？','該当する例は？','次の説明が表す用語は？'][index]}</h3>
    {index===2 && <p>{term.definition}</p>}
    {options[index].map(t=><button className={'choice '+(picked?t===term?'correct':picked===t?'wrong':'':'')}
      key={t.id} disabled={!!picked} onClick={()=>{
        setPicked(t)
        record({term:term.id,question:term.id+'/'+(index+1),correct:t===term})
      }}>{t[field]}</button>)}
    {picked && <><p role="status">{picked===term?'正解！':'正解は「'+term[field]+'」'}</p>
      <button className="primary" onClick={()=>{if(index===2)done();else{setIndex(index+1);setPicked(undefined)}}}>{index===2?'評価を見る':'次へ'}</button></>}
  </section>
}

export function Glossary(){
  const {data,open}=useContext(Context)!
  const [query,setQuery]=useState('')
  const [filter,setFilter]=useState(0)
  const normalize=(s:string)=>s.normalize('NFKC').trim().toLowerCase()
  const found=terms.filter(t=>(!filter || (filter===1?data.reviews?.[t.id]?.star:t.topic)) &&
    normalize([t.name,t.definition,...t.aliases].join(' ')).includes(normalize(query)))
    .sort((a,b)=>a.name.localeCompare(b.name,'ja'))
  return <div className="reading"><Back/><h1>用語集</h1>
    <label className="flex items-center panel p-4 my-5 gap-3"><Search size={21}/>
      <input type="search" className="w-full" aria-label="用語や説明を検索" placeholder="用語や説明を検索" value={query} onChange={e=>setQuery(e.target.value)}/>
    </label>
    <div className="flex flex-wrap gap-2 mb-4">{['すべて','復習リスト','G検定'].map((v,i)=>
      <button className="tag" key={v} aria-pressed={filter===i} onClick={()=>setFilter(i)}>{v}</button>)}</div>
    <p className="muted mb-3" role="status">{found.length}件の用語</p>
    {!found.length && <p>{filter===1&&!query?'用語を開き「復習リストに追加」を押すと、ここに表示されます。':'検索条件を変えてみよう。'}</p>}
    <div className="grid gap-3">{found.map(t=>{
      const r=data.reviews?.[t.id]??{}
      return <button key={t.id} className="panel p-5 text-left hover:border-teal-500" onClick={()=>open(t.id)}>
        <span className="flex items-center gap-2 font-bold text-lg">{t.name}{t.topic&&<small className="exam">G検定</small>}
          {r.star&&<Bookmark size={17} fill="#008879" color="#008879"/>}<ChevronRight className="ml-auto" size={18}/></span>
        <span className="block my-2">{t.definition}</span>
        <span className="muted">自己 {label(r.level)}　自動 {label(assessment(r).level)}</span>
      </button>
    })}</div>
  </div>
}
