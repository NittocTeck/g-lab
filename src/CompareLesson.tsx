import {useRef,useState} from 'react'
import {Calculator,Database,ListChecks,Search as Lens,ChevronRight} from 'lucide-react'
import {Back} from './Back'
import {Decisions,evaluateRule} from './RuleLesson'
import {ast,basic,evaluate,Search} from './search'
import {example,initial,extra,pretty,substitute,lookupPair,types,letters} from './calculatorData'
import './comparison.css'

const icons=[Calculator,Database,ListChecks,Lens]
const steps=[
  {pair:[2,2],focus:[],ask:'全員が同じ答えだね。答えの出し方も同じかな？',next:'10 ＋ 10 を試す'},
  {pair:[10,10],focus:[1],ask:'なぜ電卓Bだけが答えられなかったんだろう？',next:'3 ＋ 5 を試す'},
  {pair:[3,5],focus:[2,3],ask:'Cは答えが出ず、Dは3通り。どんなルールや式を使ったのかな？',next:'2 ＋ 3 を試す'},
  {pair:[2,3],focus:[1,3],ask:'BとDに同じ「2 ＋ 3 ＝ 5」を教えたら、何が変わるかな？',next:'BとDに 2 ＋ 3 ＝ 5 を追加'},
  {pair:[2,3],focus:[1,3],ask:'今教えた問題だよ。追加前と追加後を切り替えて比べよう。',next:'もう一度 3 ＋ 5 を試す'},
  {pair:[3,5],focus:[1,3],ask:'同じ例を教えたBとD。なぜDは初めての組でも答えを絞れたのかな？',next:'自由に試す'},
  {pair:[3,5],focus:[],ask:'数字を変えてみよう。例えば、教えた2と3を逆にすると？',next:'第1回を振り返る'}
]
function train(rows:typeof initial){
  const search=new Search(rows,{...basic,depth:1})
  search.advance(Infinity)
  return {rows,formulas:search.results.filter(c=>c.accuracy===1).map(c=>c.formula)}
}
function compare(model:ReturnType<typeof train>,a:number,b:number){
  const match=lookupPair(model.rows,a,b)
  const rule=evaluateRule(a,b)
  const input=example(a,b,a+b)
  const predictions=model.formulas.map(f=>({f,expression:substitute(f,input),value:evaluate(ast(f),input)}))
  const results=[String(a+b),String(match?.answer??'不明'),String(rule.value??'不明'),[...new Set(predictions.map(p=>p.value))].join('・')]
  return {results,match,rule,predictions,rows:model.rows,a,b}
}
function Details({index,data}:{index:number,data:ReturnType<typeof compare>}){
  const {a,b,results,match,rows,rule,predictions}=data
  if(index===0)return <><p>指定された足し算をそのまま実行するよ。</p><h2>{a} ＋ {b} ＝ {results[0]}</h2></>
  if(index===1)return <>
    <p>左が{a}、右が{b}の組を順番どおりに探すよ。</p>
    <table><thead><tr><th>左</th><th>右</th><th>答え</th><th>照合</th></tr></thead>
      <tbody>{rows.map((r,i)=><tr key={i} className={r===match?'match':''}><td>{r.a}</td><td>{r.b}</td><td>{r.answer}</td><td>{r===match?'一致':'×'}</td></tr>)}</tbody>
    </table>
    <p>{match?'記憶した答えは '+match.answer+'。':'一致する組がないので答えは不明だよ。'}</p>
  </>
  if(index===2)return <Decisions trace={rule}/>
  return <>
    <p>AI-001が{rows.length}件すべてに正解した式で、{a}と{b}を使って予測するよ。</p>
    <table><thead><tr><th>満点の式</th><th>代入</th><th>予測</th></tr></thead>
      <tbody>{predictions.map(p=><tr key={p.f}><td>{pretty(p.f)}</td><td>{p.expression}</td><td>{p.value}</td></tr>)}</tbody>
    </table>
    <p>{rows.length===initial.length?'どの例も左右が同じ。3つの式はどれも満点だったね。':'2と3を入れると、A＋Aは4、B＋Bは6。正解の5を出せたのはA＋Bだけだね。'}</p>
  </>
}
export function CompareLesson(){
  const [stage,setStage]=useState(0)
  const [after,setAfter]=useState(false)
  const [inputs,edit]=useState(['3','5'])
  const [detail,select]=useState<number>()
  const dialog=useRef<HTMLDialogElement>(null)
  const [models]=useState(()=>[train(initial),train([...initial,extra])])
  const free=stage===steps.length-1
  const {pair,ask,focus,next}=steps[stage]
  const [a,b]=free?inputs.map(Number):pair
  const valid=!free||inputs.every(s=>/^\d{1,4}$/.test(s))
  const versions=models.map(m=>compare(m,a,b))
  const data=versions[Number(after)]
  const [flash,setFlash]=useState<number[]>([])
  function switchTo(value:boolean){
    if(value===after)return
    setFlash(valid?data.results.flatMap((r,i)=>r!==versions[Number(value)].results[i]?[i]:[]):[])
    setAfter(value)
  }
  function advance(){
    if(stage===3)switchTo(true)
    else setFlash([])
    if(stage===4)setAfter(true)
    setStage(stage+1)
  }
  return <div className="reading calc-lesson compare">
    <div className="flex justify-between items-center"><Back href="#learn/1">第1章に戻る</Back><span className="chapter-label">STEP 06　{free?'自由実験':(stage+1)+' / 6'}</span></div>
    <h1>4台の電卓を比べよう</h1>
    <p className="compare-prompt" aria-live="polite">{valid?ask:'左右に0〜9999の整数を入力してね。'}</p>
    <div className="compare-controls">
      {free?<div className="pair">{inputs.map((val,i)=><label key={i}>{i?'右':'左'}<input value={val} inputMode="numeric" onFocus={e=>e.target.select()} onChange={e=>{
        const text=e.target.value
        edit(inputs.map((v,j)=>j===i?text:v));setFlash([])
      }}/></label>)}</div>:<b className="pair">{a} ＋ {b}</b>}
      {stage<4?<span className="muted">B・Dは初期の5件</span>:<div className="switch-data" role="group" aria-label="2＋3＝5の追加">
        {['追加前','追加後'].map((s,i)=><button key={s} aria-pressed={after===!!i} onClick={()=>switchTo(!!i)}>{s}</button>)}
      </div>}
    </div>
    <div className="machines">
      {types.map((name,i)=>{
        const Icon=icons[i],result=valid?data.results[i]:'—'
        return <button key={name} disabled={!valid} className={'panel machine'+(focus.includes(i)?' focus-machine':'')} onClick={()=>{select(i);dialog.current?.showModal()}}>
          <span className="machine-name"><Icon size={17}/><b>{letters[i]}</b>{i===2?"ルール型":name}<ChevronRight size={15}/></span>
          <strong key={String(after)} className={(flash.includes(i)?'pulse-result ':'')+(result.length>8?'many':'')}>{result}</strong>
        </button>
      })}
    </div>
    <p className="muted text-center">{stage>=4?'追加例は 2＋3＝5。':''}タップで仕組みを見る</p>
    <div className="flex gap-2">
      {stage>0&&<button className="secondary" onClick={()=>{setFlash([]);setStage(stage-1);if(stage===4)setAfter(false)}}>戻る</button>}
      {free?<a className="primary grow" href="#learn/reflection">{next}</a>:<button className="primary grow" onClick={advance}>{next}</button>}
    </div>
    <dialog ref={dialog} className="panel p-4 memory" aria-label="答えの出し方" onClose={()=>select(undefined)}>
      {detail!==undefined&&<div className="grid gap-3">
        <div className="flex items-center justify-between"><b>電卓{letters[detail]}　{types[detail]}</b><button className="tag" onClick={()=>dialog.current?.close()}>閉じる</button></div>
        <Details index={detail} data={data}/>
      </div>}
    </dialog>
  </div>
}
