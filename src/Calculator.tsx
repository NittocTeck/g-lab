import {useRef,useState} from 'react'
import {Back} from './Back'
import './calculator.css'

const signs=['＋','−','×','÷']
const choices=['AIだと思う','AIではないと思う','分からない']
const reasons=[
  ['人の代わりに計算する','洗濯機も人の代わりに働くよね。どこからAIだと思う？'],
  ['自分で判断している','どのキーを押すか決めたのは誰だった？'],
  ['答えを知っている','答えをたくさん載せた辞書にも知能はあるかな？'],
  ['使うほど学習しそう','何回も同じ計算をしたら、次の動きが変わるかな？'],
  ['決められた手順で動く','ルールに従って先を読む将棋のプログラムはどうかな？'],
  ['直感・その他','どの動きが印象に残った？'],
  ['まだ分からない','数字を入れただけで、何の計算をするか決まるかな？']
]
const storage='glab-calculator-first'
type Response={choice:string;note:string;selected:string[];main:string}
const empty:Response={choice:'',note:'',selected:[],main:''}
export function previous():Response{
  try{return JSON.parse(localStorage.getItem(storage)??'null')??empty}catch{return empty}
}
export function CalculatorPad({onResult,lookup}:{onResult?:(s:string)=>void;lookup?:(a:number,b:number)=>number|undefined}){
  const [value,set]=useState('0'),[op,operator]=useState(''),[left,keep]=useState('')
  const [done,finish]=useState(false),[line,show]=useState('')
  function key(k:string){
    if(k==='AC'){set('0');operator('');keep('');finish(false);show('');return}
    if(lookup&&value==='わかりません'&&!/^[0-9]$/.test(k))return
    if(value==='計算不可'&&(!/^[0-9.]$/.test(k)))return
    if(k==='⌫'){
      if(done){key('AC');return}
      if(!value&&op){set(left);operator('');keep('');return}
      set(value.slice(0,-1).replace(/^(-?)$/,'0'));return
    }
    if(k==='±'){if(value&&Number(value)!==0)set(value.startsWith('-')?value.slice(1):'-'+value);show('');return}
    if(signs.includes(k)||k==='＝'){
      let answer=value
      if(op&&value){
        const a=Number(left),b=Number(value)
        if(lookup){
          if(k!=='＝')return
          const stored=lookup(a,b)
          show(left+' ＋ '+value+' ＝');operator('');finish(true)
          set(stored===undefined?'わかりません':String(stored))
          return
        }
        const n=op==='＋'?a+b:op==='−'?a-b:op==='×'?a*b:a/b
        const expression=left+' '+op+' '+value
        if(!Number.isFinite(n)){
          set('計算不可');show(b===0&&op==='÷'?'0では割れません':'数値が大きすぎます');operator('');finish(true);return
        }
        answer=String(Number(n.toPrecision(12)))
        onResult?.(expression+' ＝ '+answer)
        if(k==='＝'){show(expression+' ＝');operator('');set(answer);finish(true);return}
      }
      if(k==='＝')return
      if(answer)keep(answer)
      operator(k);set('');finish(false);show('');return
    }
    const s=done?'':value
    if(s.length>=12||(k==='.'&&s.includes('.')))return
    show('');finish(false)
    set(k==='.'?(s||'0')+'.':s==='0'?k:s+k)
  }
  return <div className="pad panel">
    <div className="screen"><div>{op?left+' '+op:line}</div><output aria-label="計算結果">{value||left}</output></div>
    <div className="keys">{['AC','±','⌫','÷','7','8','9','×','4','5','6','−','1','2','3','＋','0','.','＝'].map(k=>
      <button key={k} disabled={!!lookup&&['±','−','×','÷','.'].includes(k)} aria-label={k==='⌫'?'1文字消す':k} className={signs.includes(k)?'operator':k==='＝'?'equals':''} onClick={()=>key(k)}>{k}</button>)}</div>
  </div>
}
export function CalculatorLesson(){
  const [saved,save]=useState(previous),[draft,edit]=useState(saved)
  const [second,next]=useState(false),[part,move]=useState(0)
  const [last,remember]=useState(''),[who,answer]=useState(''),[warning,warn]=useState('')
  const sheet=useRef<HTMLDialogElement>(null)
  const question=reasons.find(([key])=>key===draft.main)?.[1]
  function commit(){
    try{localStorage.setItem(storage,JSON.stringify(draft));warn('')}catch{warn('この画面を離れると回答は消えます。')}
    save(draft);sheet.current?.close();next(true);answer('');window.scrollTo(0,0)
  }
  return <div className="calc-lesson reading">
    <div className="flex justify-between items-center"><Back href="#learn/1">第1章に戻る</Back><span className="chapter-label">STEP 0{second?2:1}</span></div>
    <h1>{second?'電卓A　計算型':'電卓はAIなのか？'}</h1>
    <p>{second?'足し算と掛け算で、同じ数字を試してみよう。':'まずは好きな計算をしてみよう。例えば 3 ＋ 5 は？'}</p>
    <CalculatorPad onResult={s=>{remember(s);answer('')}}/>
    {!second?<><h2>この電卓、AIだと思う？</h2>
      <div className="votes">{choices.map(choice=><button key={choice} aria-pressed={choice===saved.choice} onClick={()=>{
        edit(choice===saved.choice?saved:{...empty,choice});move(0);sheet.current?.showModal()
      }}>{choice}</button>)}</div>
      {saved.choice&&<button className="keyword" onClick={()=>next(true)}>前の回答で電卓Aに進む</button>}</>:
      <><h2>計算方法を選んだのは誰？</h2>
      <div className="votes">{['自分','電卓','分からない'].map(v=><button key={v} aria-pressed={who===v} onClick={()=>answer(v)}>{v}</button>)}</div>
      {who&&<div className="panel p-3"><b>{last||'3 ＋ 5 ＝ 8'}</b><p>{who==='自分'?'そう、':''}演算記号を選んだのは使う人。電卓は指定された計算を実行したね。速く正確に計算できることだけで、知能があると言えるかな？</p></div>}
      <button className="keyword" onClick={()=>next(false)}>最初の回答を見直す</button>
      <a className="primary" href="#learn/calculator-b">電卓Bを試す</a>
      <a className="secondary" href="#learn/1">第1章の解説へ</a></>}
    {warning&&<p role="status">{warning}</p>}
    <dialog className="panel p-4" ref={sheet} aria-label="最初の考え">
      <div className="flex justify-between items-center"><b>{draft.choice}</b><button className="tag" onClick={()=>sheet.current?.close()}>閉じる</button></div>
      {part===0?<><h2>どうしてそう思った？</h2><textarea className="w-full border rounded p-2 my-3" rows={3} value={draft.note} placeholder="自由に書いてみよう（任意）" onChange={e=>edit({...draft,note:e.target.value})}/><p className="muted">正解・不正解はありません。回答はこの端末に保存します。</p></>:
      part===1||part===2?<><h2>{part===1?'近い理由を選ぼう（複数可）':'一番大きな理由は？'}</h2>
        {(part===1?reasons.map(([v])=>v):draft.selected).map(v=><label className="block py-2" key={v}>
          <input type={part===1?'checkbox':'radio'} name="reason" checked={part===1?draft.selected.includes(v):draft.main===v} onChange={e=>{
            const selected=e.target.checked?[...draft.selected,v]:draft.selected.filter(x=>x!==v)
            edit(part===2?{...draft,main:v}:{...draft,selected,main:selected.length===1?selected[0]:''})
          }}/> {v}</label>)}</>:
      <><h2>{draft.main}</h2>{draft.note&&<p className="break-words">{draft.note}</p>}<details className="my-3"><summary>もう少し深掘りする</summary><p className="mt-2">{question}</p></details></>}
      <div className="flex gap-2 mt-3">{part>0&&<button className="secondary" onClick={()=>move(part===3&&draft.selected.length===1?1:part-1)}>戻る</button>}
        <button className="primary grow" disabled={part===1&&!draft.selected.length||part===2&&!draft.main} onClick={()=>part===3?commit():move(part===1&&draft.selected.length===1?3:part+1)}>{part===3?'電卓Aに進む':'次へ'}</button>
      </div>
    </dialog>
  </div>
}
