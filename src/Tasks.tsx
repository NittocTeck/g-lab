import {TaskTrace} from './TaskTrace'
import {useEffect,useRef,useState} from 'react'
import {Back} from './Back'
import {Config} from './Explorer'
import {defaults,distribution,type Dataset} from './dataset'
import {basic,estimate,Search,type Metric,type Options,type Candidate} from './search'
import {library,datasets,recordRun,copyData,completeTask,type Summary} from './library'

const tasks=[
  ['法則を見つけよう','違う数字の組から、全問に合う式を探そう。','A＋B と A×B、両方とも全問に合うかな？','どの入力で式の違いが分かった？','全問に一致するのは A＋B。例題を一つずつ照合すると、偶然の一致を見抜けるよ。','この探索で見つけられる式は？','候補として作れる式','あらゆる数式'],
  ['データの偏り','AとBがいつも同じだと何が起こるか調べよう。','全問正解の式は一つに決まるかな？','同点の式がテストで違う点を取る理由は？','A＋A、A＋B、B＋B は訓練で同点。3と5を入れると6、8、10に分かれる。テスト1件だけでは汎化性能を十分に測れないよ。','候補を絞れる追加データは？','A=2、B=3','A=6、B=6'],
  ['探索範囲を広げる','最大演算回数を1回から2回に変えよう。','演算1回で全問に合う式を作れる？','候補の数と正答率はどう変わった？','A＋B＋B には演算が2回必要。探索範囲を広げると表せる式が増え、計算量も増えるよ。','範囲を広げれば未知の入力でも必ず正解？','保証されない','必ず正解'],
  ['重複判定の効果','同じ意味の式を省く前後で計算回数を比べよう。','A＋B と B＋A を両方計算する必要はある？','生成した数と、実際に計算した数のどちらが減った？','交換・結合法則で同じ式をまとめるよ。枝を残すので生成数は同じでも評価回数は減る。端末の処理時間は変動するよ。','重複として省ける組は？','A×B と B×A','A−B と B−A'],
  ['評価方法を比べる','同じ予測をMAEとMSEで採点しよう。','1回だけ大きく外れたら、どちらが強く反応する？','A×A と A−A のどちらが上になる？','A×A の MAE は5.4、MSE は59.8。A−A は6と44。誤差を2乗すると、大きな外れが効いて順序が逆転するよ。','誤差を2倍にしたとき、二乗誤差は？','4倍','2倍'],
  ['過学習を体験する','訓練の正解だけに1を加えた例で、簡単な式と複雑な式を比べよう。','訓練の誤差が0ならテストでも0かな？','演算を増やしたら、どちらの誤差が大きくなった？','複雑な式は訓練だけのずれまで拾った。訓練MAEは1から0、テストMAEは0から1へ。これは人工的なずれを使った過学習の例だよ。','汎化性能を見るには？','未使用のデータで評価','訓練の誤差だけを確認'],
  ['データリーク','訓練と重なるテストと、新しい入力を比べよう。','見たことのある問題を混ぜると点数はどうなる？','A＋A のテスト正答率と、未知の1件の正答率は同じ？','A＋A は訓練と同じ3件で正解、新しい1件で不正解。見かけの75%に対して未知の1件は0%。同じ入力が重ならない分割も試そう。','最終評価用の問題は？','選択にも使っていない問題','選択に使った問題']
]
const taskName=(i:number)=>'実験'+String(i+1).padStart(2,'0')
const chapter=(i:number)=>[1,2,1,1,7,7,7][i]
const metrics={accuracy:'正答率',mae:'MAE',mse:'MSE',mape:'MAPE'}
const format=(s:string)=>s.replaceAll('*','×').replaceAll('/','÷')
function preset(i:number){
  const pairs=[1,4,6].includes(i)?[[1,1],[2,2],[3,3],[4,4],[5,5]]:[[2,3],[4,2],[5,7],[7,3]]
  const tests=i===6?[[1,1],[2,2],[3,3],[3,5]]:i===5?[[3,5],[4,7]]:[[3,5]]
  const rows=[...pairs,...tests].map(([a,b],j)=>({a,b,test:j>=pairs.length,answer:a+b+(i===2?b:i===5&&j<pairs.length?1:0)}))
  const data:Dataset={id:'task-'+i,version:1,name:taskName(i)+'・'+tasks[i][0],rows,config:{...defaults,count:rows.length,formula:i===2?'A+B+B':'A+B',experiment:i===6,train:Math.round(100*pairs.length/rows.length)}}
  const option={...basic,depth:1}
  const settings=i===2?[option,basic]:i===3?[basic,{...basic,dedup:false}]:i===5?[option,{...basic,depth:3}]:[option]
  const metric:Metric=i===4||i===5?'mae':'accuracy'
  return {data,settings,metric}
}
function score(c:Candidate['test'],m:Metric){
  if(!c||!Number.isFinite(c[m]))return '—'
  const pct=m==='accuracy'||m==='mape'
  return (c[m]*(pct?100:1)).toLocaleString('ja-JP',{maximumFractionDigits:2})+(pct?'%':'')
}
function MetricPair({d}:{d:Dataset}){
  const [m,choose]=useState<'mae'|'mse'>('mae')
  const search=new Search(d.rows,{...basic,depth:1})
  search.advance(Infinity)
  const pair=search.results.filter(t=>t.formula==='A*A'||t.formula==='A-A').sort((a,b)=>a[m]-b[m])
  return <div>
    <h3>2つの式だけを比べよう</h3>
    <div className="appearance">{(['mae','mse'] as const).map(k=><button key={k} aria-pressed={k===m} onClick={()=>choose(k)}>{metrics[k]}</button>)}</div>
    {pair.map((t,index)=><p key={t.formula}>{index+1}位　{format(t.formula)}　{score(t,m)}</p>)}
  </div>
}
function Results({summary,metric}:{summary:Summary[];metric:Metric}){
  return <>{summary.map((s,i)=><div key={i} className="my-3">
    <b>{summary.length>1?'条件'+(i+1)+' ・ ':''}{metrics[metric]}　首位 {s.ties}式</b>
    <p className="muted">生成 {s.generated}式 ・ 重複 {s.duplicates}式 ・ {s.calls}計算</p>
    <div className="rankrow muted"><span>式</span><span>訓練</span><span>検証</span><span>テスト</span></div>
    {s.top?.slice(0,3).map(c=><div className="rankrow" key={c.formula}><b>{format(c.formula)}</b><span>{score(c,metric)}</span><span>{score(c.validation,metric)}</span><span>{score(c.test,metric)}</span></div>)}
  </div>)}</>
}
function execute(data:Dataset,settings:Options[],metric:Metric,workers:Worker[],simple=true){
  return new Promise<Summary[]>((resolve,reject)=>{
    const w=new Worker(new URL('./search.worker.ts',import.meta.url),{type:'module'})
    workers.push(w)
    w.onmessage=({data})=>{w.terminate();if(data.error)reject(Error(data.error));else resolve(data.summaries)}
    w.onerror=()=>{w.terminate();reject(Error('探索を開始できません'))}
    w.postMessage({rows:data.rows,options:settings,metric,simple})
  })
}
export function Tasks({id}:{id?:string}){
  const [done,set]=useState<string[]>([])
  useEffect(()=>{library().then(m=>set(m.completed)).catch(()=>{})},[])
  if(id&&tasks[+id-1])return <Task key={id} i={+id-1}/>
  return <div className="reading labhome"><Back href="#lab">AI実験室</Back>
    <h1>実験課題</h1><p className="muted mb-3">AI-001　標準実験の修了 {done.length} / {tasks.length}</p>
    <div className="panel">{tasks.map((t,i)=><a className="row" key={i} href={'#lab/tasks/'+(i+1)}><span className="chapter-label">{taskName(i)}</span><b className="grow">{t[0]}</b>{done.includes(taskName(i))?'✓ 修了':'›'}</a>)}</div>
    <a className="keyword block mt-4" href="#lab/history">実験履歴</a>
  </div>
}
function Task({i}:{i:number}){
  const [title,goal,guess,prompt,explanation,quiz,right,wrong]=tasks[i]
  const spec=preset(i)
  const [sets,list]=useState<Dataset[]>([])
  const [variant,arrange]=useState(false),[manual,change]=useState(false)
  const [id,choose]=useState(spec.data.id)
  const [short,prefer]=useState(true)
  const [opts,options]=useState(spec.settings)
  const [metric,scoreBy]=useState<Metric>(spec.metric)
  const [step,go]=useState(0),[busy,wait]=useState(false),[notice,say]=useState('')
  const [prediction,predict]=useState(''),[thought,think]=useState(''),[answer,reply]=useState('')
  const [rowPage,turn]=useState(0)
  const [results,show]=useState<Summary[]>([]),[baseline,compare]=useState<Summary[]>([])
  const workers=useRef<Worker[]>([])
  useEffect(()=>{datasets().then(list).catch(()=>say('端末のデータを開けません'));return ()=>workers.current.forEach(w=>w.terminate())},[])
  const d=sets.find(x=>x.id===id)??spec.data
  const matches=metric===spec.metric&&opts.every((o,k)=>o.depth===spec.settings[k].depth&&o.dedup===spec.settings[k].dedup&&!o.fast&&!o.dfs)
  const blocked=estimate(opts,d.rows.length).blocked||!d.rows.some(r=>!r.test&&!r.validation&&(metric!=='mape'||r.answer!==0))
  function reset(){turn(0);options(spec.settings);scoreBy(spec.metric);choose(spec.data.id);change(false);prefer(true);say('')}
  function move(n:number){go(n);window.scrollTo(0,0)}
  const [watch,observe]=useState(false)
  async function run(result:Summary[]){
    observe(false)
    wait(true);say('');reply('')
    try{
      show(result)
      if(variant)compare(await execute(spec.data,spec.settings,spec.metric,workers.current))
      try{await recordRun(d,{id:crypto.randomUUID(),date:new Date().toISOString(),settings:opts,summary:result,metric,simple:short,basis:'train',task:taskName(i),variant})}catch{say('履歴を保存できませんでした')}
      move(3)
    }catch(e){say(String(e))}finally{wait(false)}
  }
  if(watch)return <TaskTrace task={i} name={taskName(i)} data={d} options={opts} metric={metric} simple={short}
    finish={run} exit={msg=>{observe(false);say(msg??'');move(2)}}/>
  const condition=spec.settings.map(o=>o.depth+'回・重複'+(o.dedup?'除外':'判定なし')).join(' → ')
  return <div className="reading explorer labhome">
    <Back href="#lab/tasks">実験課題</Back>
    <p className="chapter-label">{taskName(i)}　{step+1} / 7　{['目的','予想','実験','結果','考察','解説','理解度確認'][step]}</p>
    <h1>{title}</h1>
    <section className="panel p-4 my-3 break-words">
      {step===0&&<><h2>{goal}</h2>
        <div className="appearance">{['標準実験','アレンジ実験'].map((v,k)=><button key={v} aria-pressed={variant===!!k} onClick={()=>{reset();arrange(!!k)}}>{v}</button>)}</div>
        <p>{variant?'条件やデータを変えて標準結果と比べます。修了記録は変わりません。':'指定条件を自動で用意します。最後の確認問題に正解すると修了です。'}</p>
        <a className="keyword block mt-4" href={'#learn/'+chapter(i)}>関連する学習コースへ</a></>}
      {step===1&&<><h2>{guess}</h2><p className="muted">{distribution(d.rows,false)}</p>
        <textarea className="w-full border rounded p-2 my-3" placeholder="予想（任意・保存しません）" value={prediction} onChange={e=>predict(e.target.value)}/></>}
      {step===2&&<fieldset disabled={busy}>
        <p className="chapter-label">標準条件</p><p>幅優先・全探索・{metrics[spec.metric]}<br/>{condition}（同点なら短い式を優先）</p>
        {variant&&<><select className="w-full mt-3" aria-label="課題データ" value={id} onChange={e=>{turn(0);choose(e.target.value)}}>
          {[spec.data,...sets].map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <button className="keyword my-2" onClick={async()=>{try{const copy=await copyData(spec.data,spec.data.name+' のコピー');list([...sets,copy]);turn(0);choose(copy.id);say('コピーを選択しました。データセット管理で編集できます。')}catch{say('保存できません')}}}>教材原本を複製</button>　<a className="keyword" href="#lab/data">データ管理</a></>}
        <details className="my-3"><summary>{d.name} ・ {d.rows.length}件</summary>
          <div style={{maxHeight:'25vh',overflow:'auto'}}>{d.rows.slice(rowPage*20,rowPage*20+20).map((r,n)=><p key={n}>{r.test?'テスト':r.validation?'検証':'訓練'}　{r.a} , {r.b} → {r.answer}</p>)}</div>
          {d.rows.length>20&&<div className="flex justify-between items-center">
            <button className="tag" disabled={!rowPage} onClick={()=>turn(rowPage-1)}>前へ</button>
            {rowPage+1} / {Math.ceil(d.rows.length/20)}
            <button className="tag" disabled={(rowPage+1)*20>=d.rows.length} onClick={()=>turn(rowPage+1)}>次へ</button>
          </div>}
        </details>
        {!manual?<button className="keyword" onClick={()=>{change(true);if(!variant)options(opts.map(o=>({...o,depth:o.depth===1?2:1})))}}>自分で設定する</button>:<>
          {opts.map((o,k)=><section key={k} className="my-3"><b>条件{k+1}</b><Config o={o} change={v=>options(opts.map((a,j)=>j===k?v:a))}/></section>)}
          <select aria-label="課題の評価方法" value={metric} onChange={e=>scoreBy(e.target.value as Metric)}>{Object.entries(metrics).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
          {variant&&<label className="block my-2"><input type="checkbox" checked={short} onChange={e=>prefer(e.target.checked)}/> 同点なら短い式を優先</label>}
          {!variant&&<p>{matches?'✓ 指定条件と一致':'標準条件と異なります。演算回数・探索順・終了条件・重複判定・評価方法を確認しよう。'}</p>}
          <button className="keyword my-2" onClick={reset}>自動設定に戻す</button></>}
        {blocked&&<p>探索上限、訓練件数、MAPEを計算できる正解があるかを確認してください。</p>}
        <p className="muted mt-3">「次へ」で1手ずつ、「再生」で自動で進みます。途中でも「結果へ」で最後まで計算できます。</p>
      </fieldset>}
      {step===3&&<><div className="flex items-center justify-between"><h2>{variant?'アレンジ結果':'実験結果'}</h2><a className="keyword" href="#lab/history">実験履歴</a></div><p>{d.name}{prediction&&" ・ "}{prediction&&'予想　'+prediction}</p><Results summary={results} metric={metric}/>
        {variant&&<><h3>標準結果</h3><Results summary={baseline} metric={spec.metric}/></>}
        {i===4&&!variant&&<MetricPair d={spec.data}/>}</>}
      {step===4&&<><h2>{variant?'標準結果とどこが変わった？':prompt}</h2><textarea className="w-full border rounded p-2 mt-3" placeholder="考察（任意・保存しません）" value={thought} onChange={e=>think(e.target.value)}/></>}
      {step===5&&<><h3>{variant?'標準条件での解説':'解説'}</h3><p>{explanation}</p>{variant&&<p className="mt-3">自分の実験では、変えた条件や入力が結果にどう影響したかを確かめよう。</p>}</>}
      {step===6&&<><h2>{quiz}</h2>{(i%2?[right,wrong]:[wrong,right]).map(v=><button key={v} className="secondary w-full mt-2" onClick={async()=>{reply(v);if(v===right&&!variant)try{await completeTask(taskName(i))}catch{say('修了を記録できませんでした')}}}>{v}</button>)}
        {answer&&<p role="status">{answer===right?variant?'正解！':'正解！ 標準実験を修了しました':'もう一度考えてみよう'}</p>}
        {answer===right&&<a className="primary mt-3" href="#lab/tasks">課題一覧へ</a>}</>}
    </section>
    {notice&&<p role="status">{notice}</p>}
    <div className="flex gap-2">{step>0&&<button className="secondary" disabled={busy} onClick={()=>move(step-1)}>戻る</button>}
      {step<6&&<button className="primary grow" disabled={busy||step===2&&(blocked||!variant&&!matches)} onClick={()=>{if(step===2){say('');observe(true);window.scrollTo(0,0)}else move(step+1)}}>{busy?'計算中…':['予想する','条件を確認','実験を開始する','考察する','解説を見る','理解度確認へ'][step]}</button>}</div>
  </div>
}
