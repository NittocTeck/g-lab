import {useEffect,useState} from 'react'
import {CalculatorPad} from './Calculator'
import {Back} from './Back'
import {Linked} from './Terms'

export function evaluateRule(a:number,b:number){
  const rules=[
    {label:'どちらかが0 → もう片方を返す',match:a===0||b===0,value:a===0?b:a},
    {label:'同じ数 → 片方を2倍する',match:a===b,value:a*2},
    {label:'それ以外 → わかりません',match:true,value:undefined}
  ]
  const index=rules.findIndex(r=>r.match)
  return {a,b,rules,index,value:rules[index].value}
}
type Trace=ReturnType<typeof evaluateRule>
export function Decisions({trace}:{trace:Trace}){
  const {a,b,rules,index,value}=trace
  const [row,set]=useState(0)
  useEffect(()=>{
    if(row>index)return
    const t=setTimeout(()=>set(row+1),550)
    return ()=>clearTimeout(t)
  },[row,index])
  return <section className="panel p-4">
    <h2>{a} ＋ {b}</h2>
    {rules.map(({label,match},i)=><div className="rule-line" key={label} aria-current={i===row&&i<=index?'step':undefined}>
      {label}<b>{i<row?match?'適用':'×':i===row&&i<=index?'確認中':'—'}</b>
    </div>)}
    <p role="status">{row<=index?'上から順に確認中…':index===1?a+' × 2 ＝ '+value:index===0?'もう片方の数字は '+value:'使えるルールがないので、わかりません'}</p>
  </section>
}

export function RuleLesson(){
  const [step,set]=useState(0)
  const [trace,save]=useState<Trace>()
  const [vote,choose]=useState('')
  const [idea,write]=useState('')
  const [reveal,show]=useState(false)
  function go(n:number){set(n);window.scrollTo(0,0)}
  function lookup(a:number,b:number){
    const result=evaluateRule(a,b)
    if(step===0&&a===3&&b===3)go(1)
    else if(step===1&&a===100&&b===100){save(result);go(2)}
    else if(step===4||step===6){save(result);go(step+1)}
    return result.value
  }
  const next=(label:string,n=step+1)=><button className="primary" onClick={()=>go(n)}>{label}</button>
  const page=[1,1,1,2,2,2,2,2,3,4,5,5,6,7][step]
  return <div className="calc-lesson reading memory">
    <div className="flex justify-between items-center"><Back href="#learn/1">第1章に戻る</Back><span className="chapter-label">STEP 04　{page} / 7</span></div>
    <h1>電卓C{step>=3&&'　ルールベース型'}</h1>
    {[0,1,4,6].includes(step)&&<>
      <p aria-live="polite">{step===0?'まずは 3 ＋ 3 ＝ を押してみよう。':step===1?'次は 100 ＋ 100 ＝ 。電卓Bの表にはなかったね。':step===4?'違う数字でも答えられる？ 3 ＋ 5 ＝ を試そう。':'好きな整数で試そう。片方を0にすると？'}</p>
      <CalculatorPad lookup={lookup}/>
    </>}
    {step===2&&<>
      <div className="screen">100 ＋ 100 ＝<output>{trace?.value}</output></div>
      <h2>覚えさせていないのに、なぜ答えられたんだろう？</h2>
      {next('電卓の中を見る')}
    </>}
    {step===3&&trace&&<><Decisions trace={trace}/><p>条件に合うルールが見つかったら、そこで判定を止めるよ。</p>{next('違う数字で試す')}</>}
    {(step===5||step===7)&&trace&&<>
      <Decisions trace={trace}/>
      {step===5&&(trace.a!==3||trace.b!==5)?next('3 ＋ 5 を試す',4):<>
        {next('電卓Bと比べる',8)}
        <button className="secondary" onClick={()=>go(6)}>別の数字で試す</button></>}
    </>}
    {step===8&&<>
      <h2>どちらがAIっぽく感じる？</h2>
      <p>たとえば、電卓Bが1兆件の答えを覚えていたらどうだろう。100 ＋ 100 は未登録とするよ。</p>
      {['B　1兆件から答えを探す','C　2つのルールを使う','まだ決められない'].map(v=><button className="secondary" key={v} aria-pressed={vote===v} onClick={()=>choose(v)}>{v}</button>)}
      {vote&&<><p className="panel p-4">Bは1兆件あっても、この組がなければ答えられない。Cは「同じ数」という共通点を使って200を導けたね。</p>{next('知識の使い方を見る')}</>}
    </>}
    {step===9&&<>
      <h2>200にたどり着くまで</h2>
      <section className="panel p-4 grid gap-3"><p>事実　左右がどちらも100</p><p>ルール　同じ数なら片方を2倍</p><h2>結論　100 × 2 ＝ 200</h2></section>
      <p><Linked>事実と知識から結論を導くことを推論というよ。電卓Cは人が決めた条件を使うルールベースの例だね。</Linked></p>
      <p><Linked>専門家の知識を使って推論し、判断を助ける仕組みがエキスパートシステム。第2次AIブームで注目されたよ。</Linked></p>
      {next('犬と猫を見分けてみよう')}
    </>}
    {(step===10||step===11)&&<>
      <h2>「耳が三角なら猫」で見分けられる？</h2>
      <div className="panel p-4 text-center"><span className="text-6xl" aria-hidden="true">🐱</span><p>三角の耳の猫 → 猫</p></div>
      {step===10?next('柴犬にも当てはめる'):<>
        <div className="panel p-4 text-center"><h2>三角の耳の柴犬 → 猫？</h2><p>犬も同じ条件に当てはまった！</p></div>
        <p>鼻の長さやひげも見ればいいかな？　どう組み合わせれば、例外にも対応できるだろう。</p>
        {next('人がルールを書く難しさ')}
    </>}</>}
    {step===12&&<>
      <h2><Linked>知識獲得のボトルネック</Linked></h2>
      <p>ひと目で犬と猫を見分けられる人でも、どこをどんな順番で見たか、全部説明できるかな？</p>
      <p className="panel p-4">専門家の判断の手がかりを聞き出して、コンピューターが使えるルールに整理する。この作業が難しくて、開発がなかなか進まないことがあるんだ。</p>
      {next('別の方法を考える')}
    </>}
    {step===13&&<>
      <label>人がルールを全部書くのが難しいなら、どうする？
        <textarea className="w-full border rounded p-2 mt-2" placeholder="自分の考えを書こう（任意）" value={idea} onChange={e=>write(e.target.value)}/></label>
      {!reveal?<button className="primary" onClick={()=>show(true)}>ひとつの方法を見る</button>:<>
        <h2>コンピューターに規則を探してもらおう！</h2>
        <p><Linked>犬や猫の写真に正解を付けて、見分ける手がかりを学んでもらう。こうした機械学習の方法を教師あり学習というよ。</Linked></p>
        <p className="panel p-3">次の電卓Dでは、入力と正解の組から、AI-001がどんな式を見つけるか考えよう。</p>
        <a className="primary" href="#learn/calculator-d">電卓Dを試す</a><a className="secondary" href="#learn/1">第1章の解説へ</a>
      </>}
    </>}
  </div>
}
