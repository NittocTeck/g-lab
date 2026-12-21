import {useEffect,useReducer,useRef,useState} from 'react'
import {ChevronDown,ChevronRight,ChevronsRight,HelpCircle,Pause,Play,SlidersHorizontal} from 'lucide-react'
import {Back} from './Back'
import {Linked} from './Terms'
import {boardFor,coord,createExperiment,defaults,directions,epsilonAt,fmt,limit,methods,oneStep,starts,stepLimit,trainTo,valid,
  type Experiment,type Settings} from './delivery'
import {DeliveryMap} from './DeliveryMap'
import {Cell,Choices,Comparison,Conditions,QTable,Sheet,Update,Variant} from './DeliveryPanels'
import './delivery.css'

const storageKey='glab-ai004-v1'
const titles={guide:'配達のルール',config:'実験条件',variant:'表示するAI',step:'この一歩の計算',batch:'どこまで学習する？',results:'学習結果を比較',cell:'マスの内訳'}
type Panel=keyof typeof titles
function restore():{exp:Experiment;id:number;speed:number}{
  try{
    const data=JSON.parse(localStorage.getItem(storageKey)??'null')
    if(data&&valid(data.exp.settings)&&data.exp.runs.length===4&&data.exp.runs[data.id]&&
      data.exp.runs.every((r:Experiment['runs'][number])=>r.q.length===boardFor(data.exp.settings.map).tiles.length*4&&
        r.visits.length===r.q.length&&r.training.n===data.exp.runs[0].training.n&&
        r.training.n<=limit&&r.path.length&&Array.isArray(r.reports)))return data
  }catch{/* Default to a fresh experiment when browser storage is unavailable. */}
  return {exp:createExperiment(defaults),id:0,speed:1}
}
export default function Delivery(){
  const [initial]=useState(restore)
  const engine=useRef(initial.exp)
  const exp=engine.current,cfg=exp.settings
  const [revision,refresh]=useReducer(n=>n+1,0)
  const [id,setId]=useState(initial.id)
  const [speed,setSpeed]=useState(initial.speed)
  const [view,tab]=useState(0)
  const [panel,show]=useState<Panel>()
  const [playing,play]=useState(false)
  const [warning,warn]=useState(false)
  const [cell,setCell]=useState(0)
  const [guess,predict]=useState<number>()
  const [until,setUntil]=useState(0)
  const run=exp.runs[id],board=boardFor(cfg.map)
  const n=run.training.n,last=run.last
  const first=!last&&!view&&!until
  const next=Math.min(limit,(Math.floor(n/cfg.interval)+1)*cfg.interval)
  const label=methods[Math.floor(id/2)]+'・'+starts[id%2]
  const done=n>=limit
  function modal(name:Panel){play(false);show(name)}
  function inspect(s:number){if(!until){setCell(s);modal('cell')}}
  function step(){
    oneStep(exp,board,id)
    if(run.last?.outcome)play(false)
    refresh()
  }
  function start(settings:Settings){
    engine.current=createExperiment(settings)
    show(undefined);tab(0);predict(undefined);refresh()
  }
  function batch(target:number){
    setUntil(target);show(undefined);play(false);predict(undefined)
  }
  useEffect(()=>{
    if(!until)return
    const handle=setTimeout(()=>{
      // Yield between small batches so long runs can be stopped on mobile.
      trainTo(exp,board,Math.min(n+10,until))
      refresh()
      if(run.training.n>=until){setUntil(0);show('results')}
    },12)
    return ()=>clearTimeout(handle)
  },[until,revision])
  useEffect(()=>{
    if(!playing||panel||done)return
    const handle=setTimeout(step,[2200,1100,360][speed])
    return ()=>clearTimeout(handle)
  },[playing,panel,revision,speed,done])
  useEffect(()=>{
    function save(){
      try{localStorage.setItem(storageKey,JSON.stringify({exp,id,speed}));warn(false)}catch{warn(true)}
    }
    if(!playing&&!until)save()
    window.addEventListener('pagehide',save)
    return ()=>window.removeEventListener('pagehide',save)
  },[revision,id,speed,playing,until])
  useEffect(()=>()=>{try{localStorage.setItem(storageKey,JSON.stringify({exp:engine.current,id,speed}))}catch{/* unavailable */}},[id,speed])
  const actions=board.actions[board.start]
  return <div className="reading delivery">
    <div className="d-line d-header">
      <Back href="#lab">実験室</Back>
      <h1>AI-004　配達ロボット</h1>
      <button onClick={()=>modal('config')} disabled={!!until}><SlidersHorizontal size={16}/>条件</button>
    </div>
    <div className="d-line">
      <button className="d-agent" onClick={()=>modal('variant')} disabled={!!until}>{label}<ChevronDown size={16}/></button>
      <button onClick={()=>modal('guide')} disabled={!!until}><HelpCircle size={16}/>遊び方</button>
    </div>
    <div className="d-line d-tabs">
      <Choices labels={['地図','Qテーブル']} value={view} change={tab}/>
      <button className="secondary" onClick={()=>modal('results')} disabled={!!until}>成績を比較</button>
    </div>
    <div className="d-line d-status">
      <b>{until?'学習中　'+n+' / '+until+'回':last?last.round+'回目　'+last.step+'歩　'+last.total+'点':view?'初期値　× は通行不可':'お店から家まで届けよう！'}</b>
      <span>{warning?'一時保存のみ':last?.outcome||('探索率 '+fmt((last?.epsilon??epsilonAt(cfg,n))*100)+'%')}</span>
    </div>
    <div className="d-stage">
      {view?<QTable board={board} run={run} pick={last?.s??board.start} inspect={inspect}/>:
        <DeliveryMap board={board} path={run.path} inspect={until?undefined:inspect}/>}
    </div>
    {first?<div className="d-card d-first">
      <b>最初の一歩、どっちに進むと思う？</b>
      <span>{cfg.map==='town'?'木は通れないよ。赤い行き止まりに注意！':'崖に落ちると配達失敗。近道は安全かな？'}</span>
    </div>:last?<button className="d-card d-event" disabled={!!until} onClick={()=>modal('step')} aria-label="この一歩の計算を見る">
      <span>{guess!==undefined&&last.round===1&&last.step===1?'予想は'+directions[guess]+'。':''}{coord(last.s)} から{directions[last.a]}へ　{last.explore?'探索':'活用'}　{last.r>0?'+':''}{last.r}点</span>
      <span className="d-line"><b>Q値　{fmt(last.before)} → {fmt(last.after)}</b><span>計算 <ChevronRight size={15}/></span></span>
    </button>:<div className="d-card">同じマスでも、行動ごとに点数を持つよ。行をタップして詳しく見よう。</div>}
    <div className="d-actions">
      {until?<button className="secondary" onClick={()=>setUntil(0)}>学習を止める</button>:
        first?<>{actions.map(a=><button key={a} className="primary" onClick={()=>{predict(a);step()}}>{directions[a]}かな</button>)}
          <button className="secondary" onClick={step}>見てみる</button></>:
        done?<button className="primary" onClick={()=>modal('results')}>1,000回完了　結果を見る</button>:
        <>
          <button className="secondary" onClick={()=>play(!playing)}>{playing?<Pause size={16}/>:<Play size={15}/>}{playing?'停止':'再生'}</button>
          <button className="primary" onClick={()=>{play(false);step()}}>{last?.outcome?'次の配達':'1歩進む'}</button>
          <button className="secondary" onClick={()=>modal('batch')}><ChevronsRight size={17}/>まとめて</button>
        </>}
    </div>
    {panel&&<Sheet title={panel==='cell'?coord(cell)+' のQ値':titles[panel]} close={()=>show(undefined)}>
      {panel==='guide'&&<>
        <p>お店から家まで、何歩で届けられるかな？ ロボットは今の座標と通れる方向を使って、試しながら道を覚えるよ。</p>
        <section><b>1歩 −1点 ／ 配達成功 ＋100点</b>
          <p>赤い行き止まりや崖で−100点。{stepLimit}歩でも配達できなければ、そこで終了。</p>
        </section>
        <p><Linked>「1歩進む」で、Qテーブルのどこが変わるかな？ 計算をタップして、すぐもらう報酬と次のマスの価値を見てみよう。</Linked></p>
        <p><Linked>探索は通れる方向から抽選。活用は最大のQ値を選び、同点なら抽選するよ。この選び方がε-greedy法だよ。</Linked></p>
        <p>「まとめて」で学習を進めたら「成績を比較」で、最短ルートを覚えたか確認しよう。「条件」で崖沿いの道も試せるよ。</p>
        <a href="#learn/2" className="secondary">第2章　機械学習のしくみ</a>
      </>}
      {panel==='variant'&&<Variant id={id} set={v=>{setId(v);predict(undefined)}}/>}
      {panel==='config'&&<Conditions cfg={cfg} apply={start} speed={speed} setSpeed={setSpeed}/>}
      {panel==='step'&&last&&<Update t={last} id={id} gamma={cfg.gamma} board={board} q={run.q}/>}
      {panel==='cell'&&<Cell board={board} run={run} s={cell}/>}
      {panel==='batch'&&<>
        <p>今は{n}回完了。{cfg.interval}回ごとに学習を止めて、最短で届くか評価するよ。</p>
        {[...new Set([next,Math.min(n+100,limit),Math.min(n+500,limit),limit])].sort((a,b)=>a-b).map(v=>
          <button key={v} className={v===next?'primary':'secondary'} onClick={()=>batch(v)}>{v===next?'次の評価　':''}{v}回まで学習</button>)}
      </>}
      {panel==='results'&&<Comparison exp={exp} board={board} id={id} train={()=>batch(next)}/>}
      {panel==='variant'&&<button className="primary" onClick={()=>show(undefined)}>このAIを見る</button>}
    </Sheet>}
  </div>
}
