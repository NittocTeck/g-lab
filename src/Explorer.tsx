import {useEffect,useRef,useState} from 'react'
import {values,createStore,set} from 'idb-keyval'
import {Back} from './Back'
import {leakage,type Dataset} from './dataset'
import {ast,basic,estimate,evaluate,type Candidate,type Frame,type Metric,type Options,type Stats,type Tree} from './search'
import './explorer.css'

type Summary=Stats & {total:number;ties:number;best?:Candidate}
type Ranking=Candidate & {rank:number}
const scores={accuracy:'正答率',mae:'MAE',mse:'MSE'}
const phases=['数式生成','重複判定','代入','誤差','評価','順位更新']
const fmt=(n:number)=>n.toLocaleString('ja-JP',{maximumFractionDigits:5})
const math=(s:string)=>s.replaceAll('*','×').replaceAll('/','÷')
const sample={id:'demo',name:'例題・足し算',rows:[1,2,3,4,5].map(a=>({a,b:a,answer:a+a,test:false})).concat([{a:3,b:5,answer:8,test:true}])}
const archive=createStore('glab-search','history')
type RecordData={name:string;date:string;settings:Options[];summary:Summary[];metric:Metric;simple:boolean;rows:Dataset['rows']}
function describe(o:Options){
  return [o.depth+'回',o.dfs?'深さ優先':'幅優先',o.fast?'高速':'全探索',o.dedup?'重複除外':'除外なし'].join(' · ')
}
function Config({o,change}:{o:Options;change:(o:Options)=>void}){
  return <div className="search-config">
    <div className="flex justify-between">
      <label>最大演算 <strong>{o.depth}回</strong></label>
      <label><input type="checkbox" checked={o.advanced} onChange={e=>change({...o,advanced:e.target.checked,depth:e.target.checked?o.depth:Math.min(o.depth,4)})}/> 上級</label>
    </div>
    <input aria-label="最大演算回数" type="range" min="1" max={o.advanced?6:4} value={o.depth} onChange={e=>change({...o,depth:+e.target.value})}/>
    <div className="flex gap-2">
      <select aria-label="探索順序" value={+o.dfs} onChange={e=>change({...o,dfs:!!+e.target.value})}><option value="0">幅優先</option><option value="1">深さ優先</option></select>
      <select aria-label="終了条件" value={+o.fast} onChange={e=>change({...o,fast:!!+e.target.value})}><option value="0">全探索</option><option value="1">高速</option></select>
    </div>
    <label><input type="checkbox" checked={o.dedup} onChange={e=>change({...o,dedup:e.target.checked})}/> 重複判定</label>
  </div>
}
function Branch({t}:{t:Tree}){
  return <li><span>{math(t.op)}</span>{!!t.children.length&&<ul>{t.children.map((n,i)=><Branch key={i} t={n}/>)}</ul>}</li>
}
export function Diagram({frame,rows,metric="accuracy",dedup=true}:{metric?:Metric;dedup?:boolean;frame:Frame;rows:Dataset['rows']}){
  const {formula,phase,item,duplicate,best}=frame
  const tree=ast(formula)
  const train=rows.filter(r=>!r.test)
  const [i,select]=useState(0)
  const r=train[i]??train[0]
  const value=evaluate(tree,r)
  return <>
    <div className="trace" aria-live="polite">
      <div className="flex justify-between">{phases.map((name,n)=><span key={n} aria-current={n===phase?'step':undefined}>{name}</span>)}</div>
      <h2>{math(formula)}</h2>
      <strong>{phase+1} / 6　{[
        '式の末尾に演算子と文字を追加',
        !dedup?'重複判定はオフ。すべて計算します':duplicate?math(duplicate)+' と同じ式。計算を省いて次へ':'同じ式はまだないので計算へ',
        'AとBに訓練例の数字を入れよう',
        item?'計算結果から正解を引こう':'計算できない例があるので除外',
        '訓練'+train.length+'件をまとめて採点',
        'この式は今のところ '+frame.rank+' 位（全'+frame.count+'式）'
      ][phase]}</strong>
      {phase===0&&<><p>{Array.from({length:(formula.length+1)/2},(_,i)=>math(formula.slice(0,2*i+1))).join(' → ')}</p><ul className="ast"><Branch t={tree}/></ul></>}
      {(phase===2||phase===3)&&<>
        <p>例 {i+1} / {train.length}　A = {r.a}　B = {r.b}</p>
        <b>{math(formula).replaceAll('A','('+r.a+')').replaceAll('B','('+r.b+')')} ＝ {Number.isFinite(value)?fmt(value):'計算不可'}</b>
        {phase===3&&item&&<p>誤差 ＝ {fmt(value)} − ({r.answer}) ＝ {fmt(value-r.answer)}</p>}
        {train.length>1&&<input aria-label="訓練例" type="range" min={0} max={train.length-1} value={i} onChange={e=>select(+e.target.value)}/>}
      </>}
      {phase>=4&&item&&<p>{metric==='accuracy'?'正答率　'+Math.round(item.accuracy*train.length)+'問正解 ／ '+train.length+'問 ＝ '+fmt(item.accuracy*100)+'%':(metric==='mae'?'絶対誤差の平均':'二乗誤差の平均')+' ＝ '+fmt(item[metric])+'（小さいほど上位）'}</p>}
      <p className="chapter-label">暫定首位　{best?math(best.formula)+(frame.ties!>1?' ほか'+(frame.ties!-1)+'式':''):'まだ採点前'}</p>
    </div>
  </>
}
export function Explorer(){
  const [sets,list]=useState<Dataset[]>([])
  const [id,choose]=useState('demo')
  const [a,first]=useState(basic),[b,second]=useState({...basic,dedup:false})
  const [mode,select]=useState(0)
  const [metric,score]=useState<Metric>('accuracy'),[simple,prefer]=useState(false)
  const [stage,view]=useState('設定')
  const [busy,wait]=useState(false),[notice,say]=useState('')
  const [summary,report]=useState<Summary[]>([]),[items,show]=useState<Ranking[]>([])
  const [run,pick]=useState(0),[page,turn]=useState(0)
  const [x,setX]=useState('3'),[y,setY]=useState('5')
  const [frame,display]=useState<Frame>(),[step,jump]=useState(0)
  const [playing,play]=useState(false),[delay,speed]=useState(600)
  const [history,load]=useState<RecordData[]>([])
  const worker=useRef<Worker|null>(null)
  const d=sets.find(t=>t.id===id)??sample
  const settings=mode===0?[a]:mode===1?[a,b]:Array.from({length:a.depth},(_,i)=>({...a,depth:i+1}))
  const {total,calls,blocked}=estimate(settings,d.rows.length)
  const train=d.rows.filter(r=>!r.test).length
  const active=summary[run]
  useEffect(()=>{
    values<Dataset>(createStore('glab-datasets','sets')).then(list).catch(()=>say('例題のみ利用できます'))
    values<RecordData>(archive).then(load).catch(()=>say('保存先を確認してください'))
    return ()=>worker.current?.terminate()
  },[])
  function reset(){
    worker.current?.terminate();worker.current=null;wait(false);view('設定');say('');play(false);display(undefined);report([]);show([]);jump(0);turn(0);pick(0)
  }
  function send(payload:object){
    wait(true)
    worker.current?.postMessage({run,...payload})
  }
  function start(watch:boolean){
    if(blocked||!train)return
    reset()
    const w=new Worker(new URL('./search.worker.ts',import.meta.url),{type:'module'})
    worker.current=w
    view(watch?'観察':'結果')
    w.onerror=()=>{reset();say('探索を開始できませんでした')}
    w.onmessage=({data})=>{
      if(worker.current!==w)return
      wait(false)
      if(data.error){reset();say(data.error)}
      if(data.frame){display(data.frame);jump(data.step);say('')}
      if(data.end){play(false);say('観察終了。「結果へ」で全結果を表示できます。')}
      if(data.summaries){report(data.summaries);pick(0);turn(0);show([]);send({run:0,page:0})}
      if(data.items)show(data.items)
    }
    send({rows:d.rows,options:settings,metric,simple,...watch?{step:0}:{}})
  }
  useEffect(()=>{
    if(playing&&!busy){
      const timer=setTimeout(()=>send({step:step+1}),delay)
      return ()=>clearTimeout(timer)
    }
  },[playing,busy,step,delay])
  function pageAt(n:number,p:number){pick(n);turn(p);send({run:n,page:p})}
  function ranking(m:Metric,s:boolean){
    score(m);prefer(s)
    if(stage==='結果')send({metric:m,simple:s})
  }
  const controls=<div className="flex flex-wrap items-center gap-3 my-2">
    <select disabled={busy} aria-label="評価指標" value={metric} onChange={e=>ranking(e.target.value as Metric,simple)}>
      {Object.entries(scores).map(([k,v])=><option key={k} value={k}>{v}</option>)}
    </select>
    <label><input type="checkbox" disabled={busy} checked={simple} onChange={e=>ranking(metric,e.target.checked)}/> 同点なら短い式を優先</label>
  </div>
  async function save(){
    const date=new Date().toISOString()
    const entry={date,settings,summary,metric,simple,rows:d.rows,name:d.name}
    try{await set(date,entry,archive);load([...history,entry]);say('実験の概要を保存しました')}catch{say('保存先の空き容量を確認してください')}
  }
  return <div className="reading explorer">
    <div className="flex items-center justify-between">
      <Back href="#lab">AI実験室</Back>
      {stage!=='設定'&&<button className="tag" onClick={reset}>{busy?'停止':'設定へ'}</button>}
    </div>
    <h1>AI-001　法則発見</h1>
    {stage==="設定"&&<a className="keyword block my-2" href="#lab/guide">初めての方はこちら → ガイド付き実験</a>}
    {notice&&stage!=="観察"&&<p role="status" className="chapter-label my-2">{notice}</p>}
    {stage==='設定'?<>
      <select className="w-full mt-3" aria-label="データセット" value={id} onChange={e=>choose(e.target.value)}>
        {[sample,...sets].map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
      </select>
      <p className="muted mt-2">訓練 {train}件　テスト {d.rows.length-train}件　<a href="#lab/data" className="keyword">データ管理</a></p>
      {!!leakage(d.rows)&&<p>注意：テストのうち{leakage(d.rows)}件が訓練と重複</p>}
      <div className="appearance">{['単体','比較','一括'].map((m,i)=><button key={m} aria-pressed={mode===i} onClick={()=>select(i)}>{m}</button>)}</div>
      <div className="panel p-4">
        {mode===2&&<p className="muted">1回から指定した深さまで順番に比較します。</p>}
        <Config o={a} change={first}/>
        {mode===1&&<><hr className="my-3 border-slate-200"/><Config o={b} change={second}/></>}
        {controls}
        <p className="muted">候補 {fmt(total)}式　最大 {fmt(calls)}計算</p>
        {(!train||blocked||calls>=1000000)&&<p role="alert">{!train?'訓練例が必要です':blocked?'上限超過（100万式・2,000万計算）。深さか件数を減らしてください。':'高負荷です。実行中も停止できます。'}</p>}
        <div className="flex gap-2 mt-3">
          {mode===0&&<button className="primary grow" disabled={blocked||!train} onClick={()=>start(true)}>ステップ観察</button>}
          <button className="secondary grow" disabled={blocked||!train} onClick={()=>start(false)}>結果まで一気に計算</button>
        </div>
      </div>
      <details className="mt-4"><summary>保存した実験（{history.length}）</summary>
        {history.slice().reverse().map(h=><div key={h.date} className="panel p-3 mt-2">
          <strong>{h.name} ・ {scores[h.metric]}</strong> {new Date(h.date).toLocaleString('ja-JP')}
          {h.summary.map((r,i)=><p key={i}>{describe(h.settings[i])} → {math(r.best?.formula??'—')} ／ {r.calls}計算 ／ {fmt(r.ms)}ms</p>)}
        </div>)}
      </details>
    </>:stage==='観察'?<>
      <p className="muted trace-meta">{summary.length?"処理履歴":"ステップ観察"} ・ {step+1}手目<span>{describe(settings[run])}</span></p><section className="panel p-4 mt-3">{frame&&<Diagram key={frame.formula} frame={frame} rows={d.rows} metric={metric} dedup={settings[run].dedup}/>}</section>
      <div className="grid grid-cols-4 my-3 gap-1">
        <button className="tag" disabled={!step||busy} onClick={()=>{play(false);send({step:step-1})}}>戻る</button>
        <button className="tag" onClick={()=>play(!playing)}>{playing?'一時停止':'再生'}</button>
        <button className="tag" disabled={busy} onClick={()=>{play(false);send({step:step+1})}}>次へ</button>
        <button className="tag" disabled={busy} onClick={()=>{play(false);say('');view('結果');if(!summary.length)send({metric,simple})}}>結果へ</button>
      </div>
      {notice&&<p role="status">{notice}</p>}
      <label>間隔 {delay}ms<input type="range" min={100} max={1500} step={100} value={delay} onChange={e=>speed(+e.target.value)}/></label>
      <p className="muted">観察は先頭1,000候補まで。待ち時間は計測外です。</p>
    </>:<>
      {busy&&<p role="status">計算中…</p>}
      {!!summary.length&&<>
        <button className="primary w-full my-2" disabled={busy} onClick={()=>{say('');display(undefined);view('観察');send({step:0});window.scrollTo(0,0)}}>実際の処理を1ステップずつ見る</button>
        <p className="muted">式の生成 → 計算 → 採点 → 順位更新</p>
        {summary.length>1&&<select aria-label="実験条件" className="w-full" disabled={busy} value={run} onChange={e=>pageAt(+e.target.value,0)}>{settings.map((o,i)=><option key={i} value={i}>{i+1}. {describe(o)}</option>)}</select>}
        <h2 className="mt-3">{active.ties>1?'同率1位が'+active.ties+'式':active.best?'1位　'+math(active.best.formula):'有効な式なし'}</h2>
        {active.ties>1&&<p>同じ順位でも「予測」はどう違うかな？</p>}
        <details className="my-2"><summary>採点方法・処理統計・保存（{scores[metric]}）</summary>
        {controls}
        {summary.length>1&&<p className="muted">上段は計算回数、下段は処理時間。各条件を押すと順位表が切り替わります。</p>}
        {summary.map((r,i)=><button key={i} className="panel run" aria-pressed={run===i} disabled={busy} onClick={()=>pageAt(i,0)}>
          <span>{i+1}. {describe(settings[i])}</span>
          <strong>{math(r.best?.formula??'有効な式なし')}　{r.ties}式首位　{fmt(r.ms)} ms</strong>
          <span>生成 {r.generated} ／ 重複 {r.duplicates} ／ 評価 {r.total+r.invalid}（無効 {r.invalid}）</span>
          {summary.length>1&&<><progress aria-label="計算回数" value={r.calls} max={Math.max(1,...summary.map(s=>s.calls))}/>
          <progress aria-label="処理時間" value={r.ms} max={Math.max(.01,...summary.map(s=>s.ms))}/></>}
          <span>{fmt(r.calls)}計算 ・ 評価削減 {fmt(100*r.duplicates/r.generated)}% {r.early?'・途中終了':''}</span>
        </button>)}
        <p className="muted">計算回数は訓練とテストの合計。時間は端末や実行ごとに変わります。</p>
        <button className="keyword my-3" disabled={busy} onClick={save}>実験の概要を保存</button>
        </details>
        {active?.early&&<p>高速モードで未探索の候補があります。</p>}
        {active?.best&&active.best.accuracy<1&&<p>完全一致なし。最良候補を表示します。</p>}

        <div className="flex gap-3 my-3">
          <label>予測 A<input type="number" value={x} onChange={e=>setX(e.target.value)}/></label>
          <label>予測 B<input type="number" value={y} onChange={e=>setY(e.target.value)}/></label>
        </div>
        <div className="panel p-3">
          <div className="rankrow muted"><span>順位・式</span><span>訓練</span><span>テスト</span><span>予測</span></div>
          {items.map(t=>{
            const pred=evaluate(ast(t.formula),{a:+x,b:+y,answer:0,test:false})
            const value=(r:Candidate['test'])=>!r?'—':metric==='accuracy'?fmt(r.accuracy*100)+'%':fmt(r[metric])
            return <div key={t.formula} className="rankrow"><strong>{t.rank}　{math(t.formula)}</strong><span>{value(t)}</span><span>{value(t.test)}</span><span>{x&&y&&Number.isFinite(pred)?fmt(pred):'—'}</span></div>
          })}
          {active.total>20&&<div className="ds-pages"><button disabled={busy||!page} onClick={()=>pageAt(run,page-1)}>前へ</button>{page+1}/{Math.ceil(active.total/20)}<button disabled={busy||(page+1)*20>=active.total} onClick={()=>pageAt(run,page+1)}>次へ</button></div>}
        </div>
      </>}
    </>}
  </div>
}
