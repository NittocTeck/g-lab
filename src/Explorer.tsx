import {observation,ObservationHelp,type GuideState} from './Observation'
import {ValueHelp,type Selection} from './ValueHelp'
import {ColumnHelp} from './ColumnHelp'
import {useLayoutEffect,useEffect,useRef,useState} from 'react'
import {datasets,recordRun,type Summary,type Run} from './library'
import {Back} from './Back'
import {defaults,validationLeaks,distribution,leakage,type Dataset} from './dataset'
import {ast,basic,estimate,evaluate,type Candidate,type Frame,type Metric,type Options} from './search'
import './explorer.css'

type Ranking=Candidate & {rank:number}
const scores={accuracy:'正答率',mae:'MAE',mse:'MSE',mape:'MAPE'}
const names={accuracy:'正答率',mae:'MAE（平均絶対誤差）',mse:'MSE（平均二乗誤差）',mape:'MAPE（平均絶対パーセント誤差）'}
const metrics=Object.keys(scores) as Metric[]
const oneDecimal=new Intl.NumberFormat('ja-JP',{maximumFractionDigits:1})
const fmt=(n:number)=>n.toLocaleString('ja-JP',{maximumFractionDigits:5})
const math=(s:string)=>s.replaceAll('*','×').replaceAll('/','÷')
const sample:Dataset={config:{...defaults},version:1,id:'demo',name:'例題・足し算',rows:[1,2,3,4,5].map(a=>({a,b:a,answer:a+a,test:false})).concat([{a:3,b:5,answer:8,test:true}])}
function describe(o:Options){
  return [o.depth+'回',o.dfs?'深さ優先':'幅優先',o.fast?'高速':'全探索',o.dedup?'重複除外':'除外なし'].join(' · ')
}
export function Config({o,change}:{o:Options;change:(o:Options)=>void}){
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
export function Diagram({guide,frame,rows,metric,onMetric,pause,dedup=true}:{guide?:GuideState;pause?:()=>void;metric:Metric;onMetric:(m:Metric)=>void;dedup?:boolean;frame:Frame;rows:Dataset['rows']}){
  const [all,toggle]=useState(false)
  const [i,select]=useState(0)
  const train=rows.filter(r=>!r.test&&!r.validation),r=train[i]
  const viewport=useRef<HTMLDivElement>(null)
  const thumb=useRef<HTMLSpanElement>(null)
  const followed=useRef<number|null>(null)
  function indicateScroll(){
    const box=viewport.current,bar=thumb.current
    if(!box||!bar)return
    const {scrollTop,scrollHeight,clientHeight}=box
    const automatic=scrollTop===followed.current
    followed.current=null
    if(automatic||scrollHeight<=clientHeight)return
    const header=box.querySelector('thead')?.offsetHeight??0
    const track=clientHeight-header
    const size=Math.min(track,Math.max(24,track*track/(scrollHeight-header)))
    const progress=Math.max(0,Math.min(1,scrollTop/(scrollHeight-clientHeight)))
    bar.style.height=size+'px'
    bar.style.transform='translateY('+(header+progress*(track-size))+'px)'
    bar.getAnimations().forEach(a=>a.cancel())
    bar.animate([{opacity:.55},{opacity:.55,offset:.72},{opacity:0}],650)
  }
  const {phase,formula}=frame
  useLayoutEffect(()=>{
    const box=viewport.current
    if(box){
      box.scrollTop=box.scrollHeight
      followed.current=box.scrollTop
      thumb.current?.getAnimations().forEach(a=>a.cancel())
    }
  },[phase,formula,all,i])
  const available=metrics.filter(m=>m!=='mape'||train.some(t=>t.answer!==0))
  const cycle=(by:number)=>onMetric(available[(available.indexOf(metric)+available.length+by)%available.length])
  const labels=all?['数式','重複','平均値',scores[metric],metric==='mape'?'MAE':'平均誤差率','順位']:['数式','重複','計算','誤差','誤差率','順位']
  const info=guide&&observation(guide,frame,all,r,metric,dedup,labels)
  const hints=['式を追加',!dedup?'判定オフ':frame.duplicate?math(frame.duplicate)+' と重複。計算を省略':'重複なし。計算へ',all?'予測値の平均':'AとBを代入',!frame.item?'無効な式を除外':all?names[metric]:'計算 − 正解',all?labels[4]:'誤差 ÷ 正解 の絶対値', '今のところ '+frame.rank+' 位']
  const [selection,selectValue]=useState<Selection>()
  const [help,setHelp]=useState<string>()
  return <><div className="trace">
    <div className="mx-head">
      <button aria-pressed={!all} onClick={()=>toggle(false)}>個別</button>
      <button aria-pressed={all} onClick={()=>toggle(true)}>集計</button>
      <strong className="sr-only" aria-live="polite">{phase+1} / 6　{hints[phase]}</strong>
    </div>
    {all?<div className="mx-teacher">
        <button aria-label="前の評価方法" onClick={()=>cycle(-1)}>‹</button>
        <select aria-label="評価方法" value={metric} onChange={e=>onMetric(e.target.value as Metric)}>
          {metrics.map(m=><option key={m} value={m} disabled={!available.includes(m)}>{available.includes(m)?names[m]:'MAPE（正解がすべて0）'}</option>)}
        </select>
        <button aria-label="次の評価方法" onClick={()=>cycle(1)}>›</button>
      </div>:
      <div className="mx-teacher">
        <button aria-label="前のデータ" disabled={train.length===1} onClick={()=>select(j=>(j+train.length-1)%train.length)}>‹</button>
        <select aria-label="データ（訓練用）" value={i} onChange={e=>select(Number(e.target.value))}>{train.map((t,j)=><option key={j} value={j}>データ {j+1}/{train.length} A={t.a} B={t.b} 正解={t.answer}</option>)}</select>
        <button aria-label="次のデータ" disabled={train.length===1} onClick={()=>select(j=>(j+1)%train.length)}>›</button>
      </div>}
    <div className="mx-window">
      <div className="mx-scroll" ref={viewport} onScroll={indicateScroll}>
      <table aria-label="探索マトリックス">
        <thead><tr>{labels.map((label,j)=><th scope="col" key={j} aria-current={phase===j?'step':undefined}><button aria-haspopup="dialog" onClick={()=>{pause?.();setHelp(label)}}>{label}</button></th>)}</tr></thead>
        <tbody>{frame.matrix?.map(f=>{
          const v=f.phase>=2?evaluate(ast(f.formula),r):NaN
          const diff=v-r.answer
          const valid=Number.isFinite(diff)
          const z=f.summary
          const calc=all?z?.mean:v
          const error=all?f.item?.mae:diff
          const rate=all?z?.n?z.relative/z.n:undefined:valid&&r.answer!==0?Math.abs(diff/r.answer):undefined
          const num=(n?:number)=>n===undefined||!Number.isFinite(n)?'—':all?oneDecimal.format(n):n!==0&&Math.abs(n)<0.00001?n.toExponential(1):fmt(n)
          const pct=(n?:number)=>n===undefined||!Number.isFinite(n)?'—':oneDecimal.format(n*100)+'%'
          const selected=metric==='accuracy'?pct(f.item?.accuracy):metric==='mape'?pct(rate):num(f.item?.[metric])
          const cells=[math(f.formula),!dedup?'—':f.duplicate?'有':'無',num(calc),all?selected:num(error),all&&metric==='mape'?num(error):pct(rate),f.rank]
          return <tr key={f.formula} className={f.phase>=3&&error===0?'exact':''}>
            {cells.map((value,j)=>{
              const content=j<=f.phase?value:f.duplicate||f.phase===3&&!f.item?'—':''
              const clickable=j>=2&&j<=4&&content&&content!=='—'
              return <td key={j} aria-current={formula===f.formula&&phase===j?'step':undefined}>
                {clickable?<button className="mx-value" aria-haspopup="dialog" onClick={()=>{
                  pause?.()
                  const kind=all?(j===2?'mean':j===3?metric:metric==='mape'?'mae':'mape'):(j===2?'prediction':j===3?'error':'rate')
                  selectValue({formula:f.formula,kind,index:all?undefined:i,display:String(content)})
                }}>{content}</button>:content}
              </td>
            })}
          </tr>
        })}</tbody>
      </table>
      </div>
      <span className="mx-thumb" aria-hidden="true" ref={thumb}/>
    </div>
    {guide&&info?<button className="mx-foot task-cue" onClick={()=>guide.toggle(true)} aria-haspopup="dialog">注目　{labels[phase]} ｜ {info.cue} ›</button>:<div className="mx-foot">暫定順位は{scores[metric]}{metric==='accuracy'?'が高い順':'が低い順'}{metric==='mape'?'（正解0を除外）':''}</div>}
  </div>
  {guide?.open&&info&&<ObservationHelp guide={guide} info={info}/>}
  {selection&&<ValueHelp selection={selection} train={train} close={()=>selectValue(undefined)}/>}
  {help&&<ColumnHelp label={help} frame={frame} names={names} close={()=>setHelp(undefined)}/>}
  </>
}
export function Explorer({replay,back}:{replay?:{d:Dataset;run:Run};back?:()=>void}={}){
  const execution=useRef({id:'',date:''})
  const [sets,list]=useState<Dataset[]>([])
  const [id,choose]=useState('demo')
  const [a,first]=useState(basic),[b,second]=useState({...basic,dedup:false})
  const [mode,select]=useState(0)
  const [metric,score]=useState<Metric>(replay?.run.metric??'accuracy'),[simple,prefer]=useState(replay?.run.simple??false)
  const [stage,view]=useState('設定')
  const [busy,wait]=useState(false),[notice,say]=useState('')
  const [summary,report]=useState<Summary[]>([]),[items,show]=useState<Ranking[]>([])
  const [run,pick]=useState(0),[page,turn]=useState(0)
  const [x,setX]=useState('3'),[y,setY]=useState('5')
  const [frame,display]=useState<Frame>(),[step,jump]=useState(0)
  const [playing,play]=useState(false),[delay,speed]=useState(600)

  const conditions=useRef<HTMLDialogElement>(null)
  const worker=useRef<Worker|null>(null)
  const d=replay?.d??sets.find(t=>t.id===id)??sample
  const settings=replay?.run.settings??(mode===0?[a]:mode===1?[a,b]:Array.from({length:a.depth},(_,i)=>({...a,depth:i+1})))
  const {total,calls,blocked}=estimate(settings,d.rows.length)
  const train=d.rows.filter(r=>!r.test&&!r.validation).length
  const [basis,order]=useState('train')
  const validation=d.rows.some(r=>r.validation)
  const testing=d.rows.some(r=>r.test)
  const active=summary[run]
  useEffect(()=>{
    if(replay)start(false)
    else datasets().then(list).catch(()=>say('例題のみ利用できます'))

    return ()=>worker.current?.terminate()
  },[])
  function reset(){
    order('train')
    worker.current?.terminate();worker.current=null;wait(false);view('設定');say('');play(false);display(undefined);report([]);show([]);jump(0);turn(0);pick(0)
  }
  function send(payload:object){
    wait(true)
    worker.current?.postMessage({run,...payload})
  }
  function start(watch:boolean){
    if(blocked||!train)return
    reset()
    execution.current={id:crypto.randomUUID(),date:new Date().toISOString()}
    const initialBasis=replay?.run.basis??'train'
    order(initialBasis)
    if(watch)window.scrollTo(0,0)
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
      if(data.summaries){report(data.summaries);pick(data.run);turn(0);show([]);send({run:data.run,page:0})}
      if(data.items)show(data.items)
    }
    send({basis:initialBasis,rows:d.rows,options:settings,metric,simple,...watch?{step:0}:{}})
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
      {Object.entries(scores).map(([k,v])=><option key={k} value={k} disabled={k==='mape'&&!d.rows.some(t=>!t.test&&!t.validation&&t.answer!==0)}>{v}</option>)}
    </select>
    <label><input type="checkbox" disabled={busy} checked={simple} onChange={e=>ranking(metric,e.target.checked)}/> 同点なら短い式を優先</label>
  </div>
  async function save(manual=false){
    const entry={...execution.current,basis,settings,summary,metric,simple}
    try{
      await recordRun(d,entry)
      if(manual)say('実験の概要を保存しました')
    }catch{say('履歴を保存できません。空き容量を確認してください')}
  }
  useEffect(()=>{if(summary.length)void save()},[summary])
  return <div className={stage==="観察"?"reading explorer watching":"reading explorer"}>
    <div className="flex items-center justify-between">
      <Back href="#lab">AI実験室</Back>
      {stage==="観察"&&<><h1>AI-001 法則発見</h1><button className="tag" aria-haspopup="dialog" onClick={()=>{play(false);conditions.current?.showModal()}}>条件</button></>}
      {replay?<button className="tag" onClick={back}>履歴へ</button>:stage!=='設定'&&<button className="tag" onClick={reset}>{busy&&stage!=='観察'?'停止':'設定へ'}</button>}
    </div>
    {stage!=="観察"&&<h1>AI-001　法則発見</h1>}
    {stage==="設定"&&<a className="keyword block my-2" href="#lab/guide">初めての方はこちら → ガイド付き実験</a>}
    {notice&&stage!=="観察"&&<p role="status" className="chapter-label my-2">{notice}</p>}
    {stage==='設定'?<>
      <select className="w-full mt-3" aria-label="データセット" value={id} onChange={e=>{
        const next=[sample,...sets].find(t=>t.id===e.target.value)
        if(metric==='mape'&&!next?.rows.some(t=>!t.test&&!t.validation&&t.answer!==0))score('accuracy')
        choose(e.target.value)
      }}>
        {[sample,...sets].map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
      </select>
      <p className="muted mt-2">{distribution(d.rows,validation)}　<a href="#lab/data" className="keyword">データ管理</a></p>
      {!!validationLeaks(d.rows)&&<p>注意：検証のうち{validationLeaks(d.rows)}件が他の用途と重複</p>}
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
      <a className="keyword block mt-4" href="#lab/history">実験履歴を開く</a>
    </>:stage==='観察'?<>
<section className="panel p-4 mt-3">{frame&&<Diagram pause={()=>play(false)} frame={frame} rows={d.rows} metric={metric} onMetric={m=>{score(m);send({metric:m,simple,rerank:true})}} dedup={settings[run].dedup}/>}</section>
      <div className="grid grid-cols-4 my-3 gap-1">
        <button className="tag" disabled={!step||busy} onClick={()=>{play(false);send({step:step-1})}}>戻る</button>
        <button className="tag" onClick={()=>play(!playing)}>{playing?'一時停止':'再生'}</button>
        <button className="tag" disabled={busy} onClick={()=>{play(false);send({step:step+1})}}>次へ</button>
        <button className="tag" disabled={busy} onClick={()=>{play(false);say('');view('結果');report([]);send({metric,simple})}}>結果へ</button>
      </div>
      {notice&&<p role="status">{notice}</p>}
      <dialog ref={conditions} aria-label="探索条件" className="p-5">
        <div className="flex items-center justify-between mb-3"><h2>探索条件</h2><button className="tag" onClick={()=>conditions.current?.close()}>閉じる</button></div>
      <p className="muted trace-meta">{summary.length?"処理履歴":"ステップ観察"} ・ {step+1}手目<span>{describe(settings[run])}</span></p>
        <p className="my-3">{d.name} ・ 訓練 {train}件 ・ {scores[metric]}</p>
        <label>再生間隔 {delay}ms<input type="range" min={100} max={1500} step={100} value={delay} onChange={e=>speed(+e.target.value)}/></label>
      <p className="muted">観察は先頭1,000候補まで。待ち時間は計測外です。</p>
      </dialog>
    </>:<>
      {busy&&<p role="status">計算中…</p>}
      {!!summary.length&&<>
        <button className="primary w-full my-2" disabled={busy} onClick={()=>{say('');display(undefined);view('観察');send({step:0});window.scrollTo(0,0)}}>実際の処理を1ステップずつ見る</button>
        <div className="appearance">{[['train','訓練'],['validation','検証'],['test','テスト']].map(([k,label])=>
          (k==='train'||(k==='validation'?validation:testing))&&<button key={k} disabled={busy} aria-pressed={basis===k} onClick={()=>{order(k);send({basis:k,metric,simple})}}>{label}順</button>)}</div>
        <p className="muted">{distribution(d.rows,validation)}</p>
        {basis==='test'&&<p className="chapter-label">テスト結果で式を選ぶと、最終評価には別の未使用データが必要です。</p>}
        {summary.length>1&&<select aria-label="実験条件" className="w-full" disabled={busy} value={run} onChange={e=>pageAt(+e.target.value,0)}>{settings.map((o,i)=><option key={i} value={i}>{i+1}. {describe(o)}</option>)}</select>}
        <h2 className="mt-3">{active.ties>1?'同率1位が'+active.ties+'式':active.best?'1位　'+math(active.best.formula):'評価可能な式なし'}</h2>
        {active.ties>1&&<p>同じ順位でも「予測」はどう違うかな？</p>}
        <details className="my-2"><summary>採点方法・処理統計・保存（{scores[metric]}）</summary>
        {controls}
        {summary.length>1&&<p className="muted">上段は計算回数、下段は処理時間。各条件を押すと順位表が切り替わります。</p>}
        {summary.map((r,i)=><button key={i} className="panel run" aria-pressed={run===i} disabled={busy} onClick={()=>pageAt(i,0)}>
          <span>{i+1}. {describe(settings[i])}</span>
          <strong>{math(r.best?.formula??'評価可能な式なし')}　{r.ties}式首位　{fmt(r.ms)} ms</strong>
          <span>生成 {r.generated} ／ 重複 {r.duplicates} ／ 評価 {r.total+r.invalid}（無効 {r.invalid}）</span>
          {summary.length>1&&<><progress aria-label="計算回数" value={r.calls} max={Math.max(1,...summary.map(s=>s.calls))}/>
          <progress aria-label="処理時間" value={r.ms} max={Math.max(.01,...summary.map(s=>s.ms))}/></>}
          <span>{fmt(r.calls)}計算 ・ 評価削減 {fmt(100*r.duplicates/r.generated)}% {r.early?'・途中終了':''}</span>
        </button>)}
        <p className="muted">計算回数は全用途の合計。時間は端末や実行ごとに変わります。</p>
        <a className="keyword mr-3" href="#lab/history">実験履歴</a><button className="keyword my-3" disabled={busy} onClick={()=>save(true)}>実験の概要を保存</button>
        </details>
        {active?.early&&<p>高速モードで未探索の候補があります。</p>}
        {basis==="train"&&active?.best&&active.best.accuracy<1&&<p>完全一致なし。最良候補を表示します。</p>}

        <div className="flex gap-3 my-3">
          <label>予測 A<input type="number" value={x} onChange={e=>setX(e.target.value)}/></label>
          <label>予測 B<input type="number" value={y} onChange={e=>setY(e.target.value)}/></label>
        </div>
        <div className={validation?"panel p-2 three-results":"panel p-3"}>
          <div className="rankrow muted"><span>順位・式</span><span>訓練</span>{validation&&<span>検証</span>}<span>テスト</span><span>予測</span></div>
          {items.map(t=>{
            const pred=evaluate(ast(t.formula),{a:+x,b:+y,answer:0,test:false})
            const value=(r:Candidate['test'])=>!r||!Number.isFinite(r[metric])?'—':metric==='accuracy'||metric==='mape'?oneDecimal.format(r[metric]*100)+'%':fmt(r[metric])
            return <div key={t.formula} className="rankrow"><strong>{t.rank}　{math(t.formula)}</strong><span>{value(t)}</span>{validation&&<span>{value(t.validation)}</span>}<span>{value(t.test)}</span><span>{x&&y&&Number.isFinite(pred)?fmt(pred):'—'}</span></div>
          })}
          {active.total>20&&<div className="ds-pages"><button disabled={busy||!page} onClick={()=>pageAt(run,page-1)}>前へ</button>{page+1}/{Math.ceil(active.total/20)}<button disabled={busy||(page+1)*20>=active.total} onClick={()=>pageAt(run,page+1)}>次へ</button></div>}
        </div>
      </>}
    </>}
  </div>
}
