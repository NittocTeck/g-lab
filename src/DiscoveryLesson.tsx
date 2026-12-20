import {useEffect,useRef,useState} from 'react'
import {Back} from './Back'
import {Linked} from './Terms'
import {Search,ast,basic,evaluate,type Candidate} from './search'
import type {Row} from './dataset'

const example=(a:number,b:number,answer:number):Row=>({a,b,answer,test:false})
const initial=[1,2,3,4,5].map(n=>example(n,n,n*2))
const extras=[example(6,6,12),example(2,3,5),example(7,7,14)]
const query=example(3,5,8)
const pretty=(s:string)=>s.replace('+','＋').replace('-','−').replace('*','×').replace('/','÷')
const substitute=(s:string,r:Row)=>pretty(s).replaceAll('A',String(r.a)).replaceAll('B',String(r.b))
const perfect=(c:Candidate)=>c.accuracy===1

function Data({rows}:{rows:Row[]}){
  return <table><thead><tr><th>A</th><th>B</th><th>正解</th></tr></thead>
    <tbody>{rows.map(r=><tr key={r.a+':'+r.b}><td>{r.a}</td><td>{r.b}</td><td>{r.answer}</td></tr>)}</tbody></table>
}
function Breakdown({rows,item}:{rows:Row[],item:Candidate}){
  const tree=ast(item.formula)
  return <table><caption>{pretty(item.formula)}　正解率 {Math.round(item.accuracy*100)}%</caption>
    <thead><tr>{['データ','代入','結果','正解','判定'].map(v=><th key={v}>{v}</th>)}</tr></thead>
    <tbody>{rows.map((r,i)=>{
      const result=evaluate(tree,r),hit=result===r.answer
      return <tr key={i} className={hit?'hit':''}><td>{i+1}</td><td>{substitute(item.formula,r)}</td><td>{Number(result.toFixed(3))}</td><td>{r.answer}</td><td>{hit?'○':'×'}</td></tr>
    })}</tbody></table>
}
function Matrix({rows,previous,done}:{rows:Row[],previous:Candidate[],done:(winners:Candidate[])=>void}){
  const [search]=useState(()=>new Search(rows,{...basic,depth:1}))
  const [items,setItems]=useState<Candidate[]>([])
  const [paused,pause]=useState(false)
  const [detail,open]=useState<Candidate|'data'|null>(null)
  const area=useRef<HTMLDivElement>(null)
  const dialog=useRef<HTMLDialogElement>(null)
  const retry=previous.length>0
  const winners=items.filter(perfect)
  const finished=search.finished
  useEffect(()=>{
    if(detail){dialog.current?.showModal();return}
    if(paused||finished)return
    const timer=setTimeout(()=>{
      const count=search.results.length
      do {search.advance(search.frames.length)}
      while(!search.finished&&search.results.length===count)
      setItems(search.results.filter(c=>!retry||previous.some(p=>p.formula===c.formula)))
    },retry?160:450)
    return ()=>clearTimeout(timer)
  },[detail,paused,finished,items,search,retry,previous])
  useEffect(()=>{
    const el=area.current
    if(el)el.scrollTop=el.scrollHeight
  },[items.length])
  return <>
    <div className="flex justify-between items-center"><h2>{finished?'全問正解は'+winners.length+'式':retry?'前の候補を再評価中':'法則を探索中'}</h2>
      <button className="keyword" onClick={()=>open('data')}>学習データ {rows.length}件</button></div>
    <div ref={area} className="panel discovery-table">
      <table><thead><tr><th>数式</th><th>正解数</th><th>判定</th></tr></thead>
        <tbody>{items.map(c=><tr key={c.formula} className={perfect(c)?'hit':''}>
          <td>{pretty(c.formula)}</td><td><button onClick={()=>open(c)}>{Math.round(c.accuracy*rows.length)}/{rows.length}</button></td><td>{perfect(c)?'○':'×'}</td></tr>)}</tbody>
      </table>
      {retry&&finished&&<p className="p-4">{winners.length===1?'左右が違う例を加えたら、式によって答えが分かれたね。':'データを増やしても3式とも満点だね。AとBの関係に注目してみよう。'}</p>}
    </div>
    <p className="muted">正解数をタップすると計算の内訳が見られます。</p>
    {finished?<button className="primary" onClick={()=>done(winners)}>{!retry?'3と5で予測する':winners.length===1?'もう一度予測する':'別のデータを選ぶ'}</button>:
      <button className="secondary" onClick={()=>pause(!paused)}>{paused?'再開':'一時停止'}</button>}
    <dialog ref={dialog} aria-label={detail==='data'?'学習データ':'計算の内訳'} className="p-4" onClose={()=>open(null)}>
      {detail==='data'?<><h2>学習データ</h2><Data rows={rows}/></>:detail&&<Breakdown item={detail} rows={rows}/>}
      <button className="secondary w-full mt-3" onClick={()=>dialog.current?.close()}>閉じる</button>
    </dialog>
  </>
}
export function DiscoveryLesson(){
  const [stage,set]=useState(1)
  const [guess,predict]=useState('')
  const [rows,store]=useState(initial)
  const [best,keep]=useState<Candidate[]>([])
  const matrix=stage===2
  function go(n:number){set(n);window.scrollTo(0,0)}
  return <div className={'calc-lesson reading memory discovery'+(matrix?' playing':'')}>
    <div className="flex justify-between items-center"><Back href="#learn/1">第1章に戻る</Back><span className="chapter-label">STEP 05　{matrix&&best.length?4:stage} / 6</span></div>
    <h1>電卓D　学習型</h1>
    {stage===1&&<>
      <p>電卓Dに、この5件だけを教えます。</p>
      <div className="panel px-3"><Data rows={rows}/></div>
      <h2>A＝3、B＝5なら、何と答えると思う？</h2>
      <div className="flex gap-2">{['6','8','10','不明'].map(v=><button className="secondary grow" aria-pressed={guess===v} key={v} onClick={()=>predict(v)}>{v}</button>)}</div>
      <button className="primary" disabled={!guess} onClick={()=>go(2)}>法則を探す</button>
    </>}
    {matrix&&<Matrix rows={rows} previous={best} done={w=>{keep(w);go(!best.length?3:w.length===1?5:4)}}/>}
    {(stage===3||stage===5)&&<>
      <h2>A＝3、B＝5　あなたの予想は「{guess}」</h2>
      <div className="panel p-3"><table><thead><tr><th>満点の式</th><th>代入</th><th>予測</th></tr></thead>
        <tbody>{best.map(({formula:f})=><tr key={f}><td>{pretty(f)}</td><td>{substitute(f,query)}</td><td>{evaluate(ast(f),query)}</td></tr>)}</tbody></table></div>
      <p>{stage===3?'全部100点なのに、予測が違うのはなぜだろう？ どんな例を加えれば違いが分かるかな？':'今回試した式の中で、すべての例に合うのはこの1つ。違う数字の組を加えたことが決め手だったね。'}</p>
      <button className="primary" onClick={()=>go(stage+1)}>{stage===3?'データを追加する':'振り返る'}</button>
    </>}
    {stage===4&&<>
      <h2>どのデータを追加して学習する？</h2>
      <p>今は{rows.length}件。どの例も正解付きだよ。</p>
      {extras.filter(r=>!rows.includes(r)).map(r=><button key={r.a} className="secondary" onClick={()=>{store([...rows,r]);go(2)}}>A＝{r.a}　B＝{r.b}　正解＝{r.answer}</button>)}
    </>}
    {stage===6&&<>
      <h2>電卓CとDの違いは何だった？</h2>
      <p className="panel p-4">Cには人がルールを教えたね。Dには候補の作り方と採点方法を用意して、例に合う式を探してもらったよ。</p>
      <p><Linked>データから規則性を学ぶのが機械学習。今回のように入力と正解の組を使う方法を教師あり学習というよ。</Linked></p>
      <p><Linked>初めて見るデータにも対応できる力が汎化性能。学習で満点でも、新しい問題に正解できるとは限らないね。</Linked></p>
      <a className="primary" href="#lab/tasks/1">実験01　法則を見つけよう</a>
      <a className="secondary" href="#learn/1">第1章の解説へ</a>
    </>}
  </div>
}
