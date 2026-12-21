import {useMemo,useState} from 'react'
import {ArrowRight,ChevronRight,ChevronLeft,Database,SlidersHorizontal,Activity} from 'lucide-react'
import {Avatar} from './Mascot'
import {Back} from './Back'
import {Linked} from './Terms'
import {Diagram} from './Explorer'
import {ast,basic,evaluate,Search,inspect,type Metric} from './search'
import './guide.css'

export function LabHome(){
  return <div className="reading labhome">
    <Back/><h1>AI実験室</h1>
    <section className="panel start-guide">
      <div className="guide-label"><Avatar/>はじめての実験　・　全5ステップ</div>
      <h2>AIと法則当てクイズ</h2>
      <p>数字のクイズを解いて、AIと答えを比べよう。<br/>最後は君が先生になって、例題を1つ追加するよ。</p>
      <a className="primary" href="#lab/guide">ガイド付き実験を始める <ArrowRight size={18}/></a>
    </section>
    <details className="panel p-3 mb-2"><summary>AI-001 の仕組み</summary><p>四則演算で候補の式を作り、重複を確認し、訓練用の入力を代入します。正解との誤差を集計し、成績順に並べます。探索範囲にない式は発見できません。</p><a className="keyword" href="#learn/1">人工知能とは何か</a></details>
    <div className="flex gap-2 mb-4"><a className="primary grow" href="#lab/tasks">実験課題</a><a className="secondary grow" href="#lab/history">実験履歴</a></div>
    <a href="#learn/town" className="panel row mb-4"><div className="grow"><strong>AI-003　クラスタリング</strong><p className="muted">応用編　街にコンビニを出店しよう</p></div><ChevronRight/></a>
    <a href="#lab/ai-004" className="panel row mb-4"><div className="grow"><strong>AI-004　配達ロボット</strong><p className="muted">Q学習とSARSAで道を覚えよう</p></div><ChevronRight/></a>
    <h3>自分で試す</h3>
    <div className="panel">
      {([['search','自由実験','AI-001の探索条件を自分で決める',SlidersHorizontal],
        ['data','データセット管理','例題を作る・読み込む',Database],
        ['neuron','単純パーセプトロン','重みを動かして判定を変える',Activity]] as const).map(([path,label,desc,Icon])=>
        <a className="row" key={path} href={'#lab/'+path}><Icon/><div className="grow"><strong>{label}</strong><p className="muted">{desc}</p></div><ChevronRight/></a>)}
    </div>
  </div>
}

const example=(a:number,b:number)=>({a,b,answer:a+b,test:false})
const examples=[1,2,3,4,5].map(n=>example(n,n))
const target=example(3,5)
function explore(rows:typeof examples){
  const search=new Search(rows,{...basic,depth:1})
  search.advance(Infinity)
  return search
}
const initial=explore(examples)
const candidates=initial.results
const matches=candidates.filter(t=>t.accuracy===1)
const pretty=(s:string)=>s.replace('*','×').replace('/','÷').replace('-','−')
const substitute=(s:string,r:typeof target)=>pretty(s).replaceAll('A',String(r.a)).replaceAll('B',String(r.b))
const stages=['予想','探索','比較','追加','結果']
const titles=['Aが3、Bが5なら？','AIはどうやって式を選ぶ？','全問正解なのに、答えが違う？','君ならどの例題を足す？','もう一度、3と5で試そう']
const actions=['AIの探し方を見る','残った式を比べる','AIに例題を追加する','もう一度探索する']
const extras=[example(6,6),example(2,3),example(4,1)]
export function Guide(){
  const [metric,setMetric]=useState<Metric>('accuracy')
  const [step,go]=useState(0)
  const [guess,predict]=useState('')
  const [pos,focus]=useState(0)
  const [added,teach]=useState(-1)
  const [why,reason]=useState('')
  const current=candidates[pos]
  const extra=extras[added]
  const [index,seek]=useState(-1)
  const rows=step===4?[...examples,extra]:examples
  const search=useMemo(()=>step===4?explore([...examples,extra]):initial,[step,extra])
  const after=search.results.filter(t=>t.accuracy===1)
  if(index>=0)return <div className="reading explorer watching">
    <div className="flex items-center justify-between">
    <button className="keyword" onClick={()=>seek(-1)}>← ガイドに戻る</button>
    <h1>AI-001 の処理履歴</h1></div>
    <section className="panel p-4 my-3"><Diagram frame={inspect(search.frames,index,metric,false)} rows={rows} metric={metric} onMetric={setMetric}/></section>
    <div className="flex gap-2"><button className="secondary grow" disabled={!index} onClick={()=>seek(index-1)}>前の処理</button>
    <button className="primary grow" onClick={()=>seek(index+1===search.frames.length?-1:index+1)}>{index+1===search.frames.length?'ガイドに戻る':'次の処理'}</button></div>
  </div>
  const resolved=after.length===1
  const single=current.accuracy===1
  function move(next:number){go(next);window.scrollTo(0,0)}
  const hints=[
    '下の5行で、AとBから答えを作る法則を探してみて。まずは直感でOK！',
    'AIは四則演算を1回使う式を順に試すよ。「計算」と「正解」を横に見比べてね。',
    '右端の予測に注目！ 5問とも合った式に、今度は違う数字を入れてみたよ。',
    '今まではAとBがいつも同じだったね。3つの式で答えが分かれそうな例を選ぼう。',
    resolved?'新しい例題で、どの式が残ったかな？ 最後の予測と君の予想を比べてね。':'また全部の式が当たったね。AとBが同じだと、どちらを足したのか区別できないんだ。'
  ]
  return <div className="guide reading">
    <div className="flex justify-between items-center">
      <a href="#lab" className="guide-label"><ChevronLeft size={17}/>実験室</a>
      <span className="muted">ガイド付き実験　{step+1} / 5</span>
    </div>
    <ol>{stages.map((s,i)=><li key={s} aria-current={i===step?'step':undefined} className={i<=step?'done':''}>{s}</li>)}</ol>
    <section className="panel" key={step}>
      <h1>{titles[step]}</h1>
      <div className="coach"><Avatar/><p>{hints[step]}</p></div>
      {step<=1&&<>
        {step===1&&<div className="probe" aria-live="polite">
          <span>候補 {pos+1} / {candidates.length}</span><b>{pretty(current.formula)}</b>
          <strong>{single?'✓ 残す':'× 外す'}</strong>
        </div>}
        <table>
          <thead><tr><th>A</th><th>B</th>{step===1&&<th>計算</th>}<th>正解</th>{step===1&&<th>判定</th>}</tr></thead>
          <tbody>{examples.map(r=>{
            const v=evaluate(ast(current.formula),r)
            return <tr key={r.a}><td>{r.a}</td><td>{r.b}</td>
              {step===1&&<td className="accent">{substitute(current.formula,r)} = {v}</td>}
              <td className="accent">{r.answer}</td>{step===1&&<td>{v===r.answer?'○':'×'}</td>}</tr>
          })}</tbody>
        </table>
      </>}
      {!step&&<>
        <div className="guide-options">{['6','8','10','その他'].map(g=><button key={g} aria-pressed={guess===g} onClick={()=>{predict(g);reason('')}}>{g}</button>)}</div>
        {guess&&<label className="muted">どんな法則を考えた？（任意）<input placeholder="例　2つの数字を足した" value={why} onChange={e=>reason(e.target.value)}/></label>}
      </>}
      {step===1&&<>
        <div className="guide-options">{[0,1,2].map(i=><button key={i} aria-pressed={pos===i} onClick={()=>focus(i)}>{pretty(candidates[i].formula)}</button>)}
          <button onClick={()=>focus((pos+1)%candidates.length)}>次の式</button></div>
        <p className="muted" aria-live="polite">{single?'5行とも一致。この式は候補に残るよ。':'正解と違う行があるので、この式は外すよ。'}<br/>入れ替えで同じになる式を省くと、全{candidates.length}式中{matches.length}式が残ったよ。</p>
      </>}
      {step===2&&<>
        <div className="probe"><span>君の予想　{guess}</span><b>A＝3　B＝5</b></div>
        <table><thead><tr><th>残った式</th><th>例題</th><th>予測</th></tr></thead>
          <tbody>{matches.map(t=><tr key={t.formula}><td>{pretty(t.formula)}</td><td>5 / 5</td><td className="accent">{substitute(t.formula,target)} = {evaluate(ast(t.formula),target)}</td></tr>)}</tbody></table>
        <p className="lesson-note">{guess==='8'?'君の8はA＋Bなら正解！ ':guess==='6'?'君の6はA＋Aで説明できるね。':guess==='10'?'君の10はB＋Bで説明できるね。':'ほかの法則も考えられるね。'}この5問だけだと、AIはどの式を選べばいいか決められないんだ。</p>
      </>}
      {step===3&&<div className="extra">
        {extras.map((r,i)=><button key={i} aria-pressed={i===added} onClick={()=>teach(i)}>A ＝ {r.a}　 B ＝ {r.b}　 →　正解 {r.answer}</button>)}
      </div>}
      {step===4&&<>
        <div className="probe">追加した例　A＝{extra.a}　B＝{extra.b}　正解 {extra.answer}</div>
        <table><thead><tr><th>式</th><th>追加例での計算</th><th>判定</th></tr></thead>
          <tbody>{matches.map(t=><tr key={t.formula}><td>{pretty(t.formula)}</td><td>{substitute(t.formula,extra)} = {evaluate(ast(t.formula),extra)}</td><td className="accent">{after.some(u=>t.formula===u.formula)?'○ 残る':'× 外れる'}</td></tr>)}</tbody></table>
        <div className="lesson-note" aria-live="polite"><strong>{matches.length}式 → {after.length}式　{resolved?'3 ＋ 5 ＝ '+evaluate(ast(after[0].formula),target):'予測は6・8・10のまま'}</strong>
          <p>君の予想　{guess} {why}</p></div>
        {resolved&&<p><Linked>訓練データ</Linked>の偏りを減らすと、初めて見る問題も解けたね。別の問題にも対応できる力を「<Linked>汎化性能</Linked>」と呼ぶよ。</p>}
      </>}
    </section>
    {(step===1||step===4)&&<button className="keyword" onClick={()=>{seek(step===1?search.frames.findIndex(f=>f.formula===current.formula):0);window.scrollTo(0,0)}}>{step===1?pretty(current.formula):'追加後'}の処理を1ステップずつ見る</button>}
    <div className="guide-next">
      {step>0&&<button className="secondary" onClick={()=>move(step-1)}>戻る</button>}
      {step<4?<button className="primary" disabled={(!step&&!guess)||(step===3&&!extra)} onClick={()=>move(step+1)}>{actions[step]}<ArrowRight size={17}/></button>
        :resolved?<a className="primary" href="#lab/search">自由実験で試す<ArrowRight size={17}/></a>
        :<button className="primary" onClick={()=>{teach(-1);move(3)}}>別の例を選ぶ</button>}
    </div>
    {step===4&&<button className="keyword" onClick={()=>{predict('');reason('');teach(-1);focus(0);move(0)}}>最初からやり直す</button>}
  </div>
}
