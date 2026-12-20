import {initial as known,example,lookupPair} from './calculatorData'
import {useEffect,useState} from 'react'
import {CalculatorPad} from './Calculator'
import {Back} from './Back'

const prompts=[
  'まずは 3 ＋ 3 ＝ を押してみよう。',
  '今度は 3 ＋ 5 ＝ を試そう。',
  'さっきは答えられたのに、どうしてだろう？',
  '3 ＋ 5 と同じ組はあるかな？',
  '登録できたよ。もう一度 3 ＋ 5 ＝ を試そう。',
  '順番を逆にしたら？ 5 ＋ 3 ＝ を試そう。',
  '同じ数字なのに、順番を変えるとどうなった？'
]
export function MemoryLesson(){
  const [step,go]=useState(0)
  const [rows,store]=useState(known)
  const [input,enter]=useState(''),[error,warn]=useState('')
  const [checked,scan]=useState(0)
  const [reflection,think]=useState('')
  const [choice,choose]=useState('')
  useEffect(()=>{
    if(step!==3||checked>=known.length)return
    const timer=setTimeout(()=>scan(checked+1),450)
    return ()=>clearTimeout(timer)
  },[step,checked])
  function lookup(a:number,b:number){
    const match=lookupPair(rows,a,b)
    if(step===0&&match)go(1)
    if(step===1&&a===3&&b===5)go(2)
    if(step===4&&a===3&&b===5&&match)go(5)
    if(step===5&&a===5&&b===3)go(6)
    return match?.answer
  }
  const ready=checked===known.length
  return <div className="calc-lesson reading memory">
    <div className="flex justify-between items-center"><Back href="#learn/1">第1章に戻る</Back><span className="chapter-label">STEP 03</span></div>
    <h1>{step<3?'電卓B':'電卓B　記憶型'}</h1>
    <p aria-live="polite">{prompts[step]}</p>
    {[0,1,4,5].includes(step)&&<><CalculatorPad lookup={lookup}/><p className="muted">この電卓では整数の足し算を試せます。</p></>}
    {step===2&&<>
      <div className="screen"><div>3 ＋ 5 ＝</div><output aria-label="計算結果">わかりません</output></div>
      <label>どうして答えられなかったと思う？<textarea className="w-full border rounded p-2 mt-2" placeholder="予想を書いてみよう（任意）" value={reflection} onChange={e=>think(e.target.value)}/></label>
      <button className="primary" onClick={()=>go(3)}>電卓の中を見る</button>
    </>}
    {step===3&&<>
      <section className="panel p-3">
        <table><caption>入力　3 ＋ 5</caption><thead><tr><th>左</th><th>右</th><th>答え</th><th>照合</th></tr></thead>
        <tbody>{known.map(({a,b,answer:y},i)=><tr key={a} aria-current={checked===i?'step':undefined}><td>{a}</td><td>{b}</td><td>{y}</td><td>{i<checked?'不一致':i===checked?'確認中':'—'}</td></tr>)}</tbody></table>
        <p role="status">{ready?'5件とも一致しなかったよ。':'上から1件ずつ調べています…'}</p>
      </section>
      <p>電卓Bは、左と右の数字が両方とも一致する行を探し、そこに書かれた答えを返すよ。</p>
      <form onSubmit={e=>{
        e.preventDefault()
        if(!ready)return
        if(input.trim()!=='8'){warn('もう一度、3に5を足してみよう。まだ登録していないよ。');return}
        store([...known,example(3,5,8)]);go(4);window.scrollTo(0,0)
      }}>
        <label className="flex items-center gap-2"><b>3 ＋ 5 ＝</b><input aria-label="登録する答え" inputMode="numeric" className="min-w-0 w-16 border rounded p-2" value={input} onChange={e=>{enter(e.target.value);warn('')}}/>
        <button className="primary grow" disabled={!ready||!input.trim()}>登録する</button></label>
        {error&&<p role="alert">{error}</p>}
      </form>
    </>}
    {step===6&&<>
      <section className="panel p-4"><h2>3 ＋ 5 ＝ 8</h2><p className="muted">登録した組</p><hr className="my-3"/><h2>5 ＋ 3 ＝ わかりません</h2><p className="muted">順番を逆にした組</p></section>
      <h2>電卓Bは足し算の方法を覚えたのかな？</h2>
      {['足し算の方法を覚えた','入力と答えの組を覚えた','まだ分からない'].map(v=><button key={v} className="secondary" aria-pressed={choice===v} onClick={()=>choose(v)}>{v}</button>)}
      {choice&&<><p className="panel p-3">{choice==='入力と答えの組を覚えた'?'その通り！ ':''}電卓Aは足し算を実行するから、順番を変えても8になる。電卓Bが覚えたのは「左が3、右が5なら8」という1件だけ。左が5、右が3の答えは登録されていなかったね。</p>
      <a className="primary" href="#learn/calculator-c">電卓Cを試す</a><a className="secondary" href="#learn/1">第1章の解説へ</a></>}
    </>}
  </div>
}
