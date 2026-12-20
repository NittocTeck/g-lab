import {useEffect,useMemo,useRef,useState} from 'react'
import {ChevronLeft,ChevronRight,Play,Pause,RotateCcw,Store} from 'lucide-react'
import {Back} from './Back'
import {Linked} from './Terms'
import {Town} from './Town'
import {challengeKey,courses,loadChallenge,newChallenge,placeShops,roadAverage,type Course} from './townChallenge'
import {expanded,planFor,nearest,measure,cluster,finalShops,center,distance,label,fmt,xy,walkingLimit,type Point,type Frame,type Method} from './clustering'
import {ClusterGuide,type GuideType} from './ClusterGuide'
import './cluster.css'

const cost=(n:number)=>(n*1000).toLocaleString('ja-JP')+'万円'
type Target={kind:'house'|'shop';index:number}
type Inspect=Target|{kind:'best'}|{kind:'course'}
const titles=['コンビニを出店しよう','AIの出店を観察しよう','歩くと何km？','道路に沿って再配置','同じ条件で比べよう','12軒の街で再実験','お店を増やしてみよう','何店舗がよさそう？']
const instructions=[
  '',
  'k-means法の判定は直線距離。地図の線は道路沿いの経路だよ。',
  '同じ配置でも、直線距離と道路距離で平均はどう変わるかな？',
  'k-medians法で縦横の距離を比べ、各座標の中央値へ店舗を動かすよ。',
  'マンハッタン距離で比較したよ。道路平均が短く、2km以内の家が多いのはどの案かな？',
  '12軒に2店舗。k-means法の判定は直線距離。色の変わる屋根を見よう。',
  '目標は全12軒が道路沿いに2km以内。店舗数を選ぶとk-medians法で再配置するよ。',
  '12軒の街で、店舗数と移動距離の関係を見よう。どこでグラフが曲がるかな？'
]
function message(f:Frame){
  const i=f.active
  switch(f.phase){
    case 'start':return f.shops.length===1?'住宅1に仮の店舗を置いたよ。':'最も離れた2軒から仮の店舗を配置。'
    case 'check': return '住宅'+(i!+1)+'から各店舗へ。道路をたどろう。'
    case 'assign':return i===undefined?'住宅'+f.changed.map(n=>n+1).join('・')+'の所属が変わったよ。':'住宅'+(i+1)+'は店舗'+label(f.groups[i])+'のグループへ。'
    case 'move':return '各グループの代表点へ店舗を移動。'
    case 'done':return '所属の変化は0軒。ここで収束！'
    case 'limit':return '50周で停止。まだ収束していません。'
  }
}
function Inspection({detail,points,shops,method,groups}:{detail:Target;points:Point[];shops:Point[];method:Method;groups:number[]}){
  const i=detail.index
  if(detail.kind==='house'){
    const p=points[i],closest=nearest(p,shops,method)
    return <>
      <h2>住宅{i+1}　{xy(p)}</h2>
      <p>{method==='means'?'直線':'道路'}距離で一番近いのは店舗{label(closest)}。同距離なら先の記号を選ぶよ。</p>
      <table><thead><tr><th>店舗</th><th>直線 km</th><th>道路 km</th></tr></thead>
        <tbody>{shops.map((s,j)=><tr key={j}><th>{label(j)}</th>{(['means','medians'] as const).map(m=>
          <td key={m} className={m===method&&j===closest?'best-cell':''}>{fmt(distance(p,s,m))}</td>)}</tr>)}</tbody>
      </table>
      <details><summary>距離の計算式を見る</summary>
        {shops.map(([a,b],j)=>{
          const dx=fmt(Math.abs(a-p[0])),dy=fmt(Math.abs(b-p[1]))
          return <p key={j} className="mt-2">店舗{label(j)}　{xy([a,b])}<br/>直線　√({dx}² ＋ {dy}²) ≈ {fmt(distance(p,[a,b],'means'))}<br/>道路　{dx} ＋ {dy} ≈ {fmt(distance(p,[a,b],'medians'))}</p>
        })}
      </details>
    </>
  }
  const members=points.filter((_,j)=>groups[j]===i)
  return <>
    <h2>店舗{label(i)}　{xy(shops[i])}</h2>
    {!members.length?<p>まだ所属する住宅がないので、位置を保ちます。</p>:<>
      <p>現在の所属は{members.length}軒。判定途中は、決まった住宅だけで計算するよ。</p>
      {(['A','B'] as const).map((axis,d)=>{
        const values=members.map(p=>p[d]).sort((a,b)=>a-b)
        const mid=Math.floor(values.length/2)
        const expression=method==='means'?'('+values.join('＋')+') ÷ '+values.length:
          values.length%2?'中央の '+values[mid]:'中央の2つ ('+values[mid-1]+'＋'+values[mid]+') ÷ 2'
        return <p key={d}><b>{axis}座標</b>　{values.join('、')}<br/>{expression} ≈ {fmt(center(members,method)[d])}</p>
      })}
      <b>{method==='means'?'重心':'各座標の中央値'}　{xy(center(members,method))}</b>
    </>}
  </>
}
const plans=Array.from({length:6},(_,i)=>planFor(i+1))
function StorePicker({pick,set}:{pick:number;set:(n:number)=>void}){
  return <div className="elbow-pick">{plans.map((_,i)=><button key={i} aria-pressed={pick===i+1} onClick={()=>set(i+1)}>{i+1}店</button>)}</div>
}
function Elbow({initial}:{initial:number}){
  const [pick,set]=useState(initial)
  const [wcss,toggle]=useState(false)
  const values=plans.map(p=>wcss?p.wcss:p.average)
  const height=(v:number)=>177-v/values[0]*142
  return <section className="panel elbow">
    <div className="flex justify-between items-center"><b>{wcss?'クラスタ内平方和':'道路の平均距離（km）'}</b>
      <button className="keyword" onClick={()=>toggle(!wcss)}>{wcss?'道路距離へ':'WCSSへ'}</button></div>
    <svg viewBox="0 0 320 205" aria-label={wcss?'店舗数とクラスタ内平方和':'店舗数と道路の平均距離'}>
      <path d="M25 12V177H304" fill="none" stroke="var(--soft)"/>
      <polyline points={values.map((v,i)=>(39+50*i)+','+height(v)).join(' ')} fill="none" strokeWidth="3" stroke="var(--brand)"/>
      {values.map((v,i)=><g key={i} transform={'translate('+(39+50*i)+' '+height(v)+')'} onClick={()=>set(i+1)} className="cursor-pointer">
        <circle r="15" fill="transparent"/><circle r={pick===i+1?8:5} fill={pick===i+1?'#e67c24':'var(--brand)'}/>
        <text y="-13">{fmt(v)}</text><text y={197-height(v)}>{i+1}店</text>
      </g>)}
    </svg>
    <StorePicker pick={pick} set={set}/>
    <p><b>{pick}店舗　{cost(pick)}　{fmt(values[pick-1])}{wcss?'':' km'}</b><br/>
      {wcss?<Linked>k-means法で測ったWCSSも4店から緩やかだね。</Linked>:<Linked>4店を過ぎると改善はわずか。こうした折れ曲がりを目安にするのがエルボー法だよ。</Linked>}</p>
  </section>
}
export function ClusterLesson(){
  const [page,show]=useState(0)
  const [town,setTown]=useState(loadChallenge)
  const {points:houses,mine,best,unlocked,course}=town
  const {required}=courses[course]
  const limit=required||6
  const ready=required?mine.length===required:mine.length>0
  const road=(shops:Point[])=>roadAverage(houses,shops)
  const [cleared,setCleared]=useState(false)
  const [warning,warn]=useState(false)
  const [index,seek]=useState(0)
  const [play,run]=useState(false)
  const [animateMove,setAnimateMove]=useState(false)
  const [guide,explain]=useState<GuideType|undefined>('intro')
  const [speed,change]=useState(1)
  const [count,choose]=useState(2)
  const plan=plans[count-1]
  const [detail,open]=useState<Inspect>()
  const dialog=useRef<HTMLDialogElement>(null)
  const points=page>=5?expanded:houses
  const k=page===5?2:Math.max(1,mine.length)
  const method:Method=page===3||page===2||page===6?'medians':'means'
  const trace=useMemo(()=>cluster(points,k,method),[points,k,method])
  const f=trace[index]??trace[0]
  const end=index>=trace.length-1
  const animation=page===1||page===3||page===5
  const shops=page===6?plan.shops:animation?f.shops:page===2?finalShops(houses,k,'means'):page===0?mine:[]
  const groups=page===6?plan.groups:animation?f.groups:points.map(p=>shops.length?nearest(p,shops,page===0?'medians':method):-1)
  useEffect(()=>{
    if(detail)dialog.current?.showModal()
  },[detail])
  function forward(){
    setAnimateMove(play)
    if(trace[index+1]?.phase==='move'&&f.round===1)explain('move')
    else if(f.phase==='move'&&f.round===1)explain('check')
    else seek(index+1)
  }
  useEffect(()=>{
    if(detail||guide||!play||end)return
    const ms=(f.phase==='check'?2400:f.active!==undefined?1700:3200)/speed
    const t=setInterval(()=>{
      if(!document.querySelector('dialog[open]'))forward()
    },ms)
    return ()=>clearInterval(t)
  },[play,end,detail,guide,speed,f])
  useEffect(()=>{
    try{localStorage.setItem(challengeKey,JSON.stringify(town));warn(false)}catch{warn(true)}
  },[town])
  function go(to:number){
    if(to===4&&!unlocked&&course==='two'&&ready){
      setTown({...town,unlocked:true})
      setCleared(true)
    }
    show(to);seek(0);run(false);setAnimateMove(false)
    if(to>page)explain('intro')
    window.scrollTo(0,0)
  }
  function proceed(){
    if(guide!=='intro')seek(index+1)
    explain(undefined)
  }
  function startCourse(next:Course){
    if(next!=='two'&&!unlocked)return
    dialog.current?.close()
    open(undefined)
    setTown(newChallenge(next,town))
    setCleared(false);choose(2);go(0);explain('intro')
  }
  const challenge=(required?
    '住宅'+houses.length+'軒の街に'+required+'店舗を出そう。':'住宅9軒の街だよ。費用と歩く距離を考えて、1〜6店舗から自分で決めよう。')+
    '全員が道沿いに2km以内で行けるかな？ お店は指を離すまで半透明だよ。'+
    (!unlocked?'2店舗を置いて2つのAIと比べると、ほかのコースも遊べるよ。':'')
  const withinReach=(stores:Point[])=>stores.length?houses.filter(p=>
    distance(p,stores[nearest(p,stores,'medians')],'medians')<=walkingLimit).length:0
  const covered=withinReach(mine)
  const prompt=page===0?(mine.length===limit?limit+'店舗を置いたよ。ドラッグで移動、タップで撤去。道路平均は短くできそう？':
    <>{required?'あと'+(required-mine.length)+'店舗。':'1〜6店舗。'}交差点で指を離すと出店。<span className="block">1区画1km・1店1,000万円</span></>)
    :page===6?<>{plan.outside.length?'2kmを超える家があと'+plan.outside.length+'軒（オレンジの輪）':'全12軒が2km以内！'}<br/>{count}店舗　{cost(count)}　道路平均 {plan.average.toFixed(2)} km</>:instructions[page]
  const active=f.active
  const checkingMeans=animation&&method==='means'&&active!==undefined&&f.phase==='check'
  // A fractional center can also obscure the tap target of a nearby house.
  const inspected=detail?.kind==='house'?points[detail.index]:detail?.kind==='shop'?shops[detail.index]:undefined
  const overlaps=(p:Point)=>inspected&&distance(inspected,p,'means')<.95
  const next=['同じ店舗数でAIに任せる','距離を比べる','中央値で試す','結果を比べる','12軒の街へ','店舗数を考える','グラフで比べる']
  return <div className="reading cluster-lab">
    <div className="cluster-header">
      <Back href="#learn/2">第2章へ</Back><button className="chapter-label" onClick={()=>explain('intro')}>応用編　{page+1} / 8　説明を見る</button>
    </div>
    {page===0?<div className="town-title">
      <h1>{required?required+'店舗をどこに出す？':'何店舗出そう？'}</h1>
      <button className="keyword" onClick={()=>open({kind:'course'})}>{unlocked?'コース選択':'街を変更'}</button>
    </div>:<h1>{titles[page]}</h1>}
    <div className="cluster-question"> {checkingMeans?<><Linked>k-means法の判定に使う直線距離</Linked>（km）<br/>
      {shops.map((s,i)=>label(i)+' '+fmt(distance(points[active],s,'means'))).join('　')}</>:typeof prompt==='string'?<Linked>{prompt}</Linked>:prompt}</div>
    <div className="cluster-body">
      {page===4?<section className="panel comparison-score">
        <h2>{k}店舗　{cost(k)}</h2>
        <table><thead><tr><th>配置</th><th>道路平均</th><th>2km以内</th></tr></thead><tbody>
          {([['自分のベスト',best[k]],['k-means法',finalShops(houses,k,'means')],['k-medians法',finalShops(houses,k,'medians')]] as const).map(([name,s])=>
            <tr key={name}><th>{name}</th><td>{road(s).toFixed(2)} km</td><td>{withinReach(s)} / {houses.length}軒</td></tr>)}
        </tbody></table>
        <p><Linked>k-means法は直線距離の二乗の合計、k-medians法は縦横の距離の合計を小さくするよ。</Linked></p>
      </section>:page===7?<Elbow initial={count}/>:
      <Town points={points} shops={shops} groups={groups} speed={speed} previous={animation&&animateMove&&f.phase==='move'?trace[index-1]?.shops:undefined} paused={!play||!!detail||!!guide}
        provisional={animation&&f.phase!=='done'} maxShops={limit} place={page===0?list=>setTown(placeShops(town,list)):undefined} active={animation?f.active:undefined} checking={animation&&f.phase==='check'} changed={page===6?plan.outside:animation?f.changed:[]}
        inspect={animation||page===2||page===6?(kind,index)=>open({kind,index}):undefined}/>}
    </div>
    <div className="cluster-info">
      {page===0&&<><span aria-live="polite"><Store size={16}/>{mine.length}店　{cost(mine.length)}<br/>道路平均 {mine.length?road(mine).toFixed(2):'—'} km</span>
        <span className="coverage" data-complete={covered===houses.length}>2km以内<br/>{covered} / {houses.length}軒</span>
        <button className="keyword" onClick={()=>open({kind:'best'})}>{warning?'一時記録':'ベスト記録'}</button></>}
      {animation&&<div className="trace-status"><b>{f.round}周目　<Linked>{message(f)}</Linked></b><br/>住宅や店舗をタップで内訳　・　{speed}倍速</div>}
      {page===2&&<p>平均　<Linked>直線距離</Linked> {measure(houses,shops,'means').average.toFixed(2)} km → 道路 <b>{road(shops).toFixed(2)} km</b></p>}
      {page===4&&<>
        <b>{cleared?'クリア！ 新しいコースを選べるよ':'別の街でも試してみよう'}</b>
        <button className="keyword" onClick={()=>open({kind:'course'})}>コース選択</button>
      </>}
      {page===6&&<StorePicker pick={count} set={choose}/>}
      {page===7&&<p>店舗数の目安は、予算や目標でも変わるよ。</p>}
    </div>
    <div className="cluster-controls">
      {page===0?<a href="#learn/clustering" className="secondary">本編</a>:<button className="secondary" aria-label="前の場面" onClick={()=>go(page-1)}><ChevronLeft size={19}/></button>}
      {page===7&&<button className="secondary" onClick={()=>open({kind:'course'})}>コース選択</button>}
      {animation&&<>
        <button className="secondary" aria-label="1ステップ戻す" disabled={!index} onClick={()=>{run(false);setAnimateMove(false);seek(index-1)}}>◀︎|</button>
        <button className="secondary" aria-label={end?'最初から再生':play?'一時停止':'再生'} onClick={()=>{if(end){seek(0);explain('intro')}run(end||!play)}}>
          {end?<RotateCcw size={18}/>:play?<Pause size={18}/>:<Play size={18}/>}{!end&&(play?'停止':'再生')}
        </button>
        {!end&&<button className="secondary" aria-label="1ステップ進む" onClick={()=>{run(false);forward();setAnimateMove(false)}}>|▶︎</button>}
      </>}
      {page===7?<a href="#learn/2" className="primary grow">第2章の解説へ</a>:
        (!animation||end)?<button className="primary grow" disabled={page===0&&!ready} onClick={()=>go(page+1)}>{page===0&&!ready?(required?"あと"+(required-mine.length)+"店舗を出そう":"まず1店舗を出そう"):next[page]}<ChevronRight size={17}/></button>:null}
    </div>
    {guide&&<ClusterGuide challenge={challenge} page={page} kind={guide} speed={speed} change={change} proceed={proceed}/>}
    <dialog className="panel cluster-popup" ref={dialog} aria-label="実験の詳細" onClose={()=>open(undefined)}>
      <div className="flex justify-between items-center"><b>{detail?.kind==='course'?'新しい街で挑戦':detail?.kind==='best'?'この街のベスト':'計算の内訳'}</b><button className="tag" onClick={()=>dialog.current?.close()}>閉じる</button></div>
      {detail?.kind==='course'?<>
        <p>コースを選ぶと住宅の位置が変わり、今の配置とベスト記録はリセットされます。</p>
        {(['two','three','free'] as const).map(id=>
          <button key={id} className="secondary w-full" disabled={!unlocked&&id!=='two'} onClick={()=>startCourse(id)}>
            {courses[id].name}　{courses[id].houses}軒
          </button>)}
        {!unlocked&&<p>2店舗を出して両方のAIと比べると、残りのコースが選べるよ。</p>}
      </>:detail?.kind==='best'?<>
        <p>試した中で道路の平均距離が最短の案を店舗数ごとに自動保存。行をタップすると配置を呼び出せます。</p>
        <p>1店1,000万円の想定。最大{limit}店舗。{warning?'保存できないため、この画面内だけの記録です。':''}</p>
        {Object.values(best).length?Object.values(best).map(s=><button className="secondary w-full" key={s.length} onClick={()=>{setTown({...town,mine:s});dialog.current?.close()}}>{s.length}店　{road(s).toFixed(2)} km　{cost(s.length)}</button>):<p>まだ出店していません。</p>}
      </>:detail&&<>
        {detail.kind==='shop'?points.map((p,i)=>overlaps(p)&&
          <button className="secondary" key={i} onClick={()=>open({kind:'house',index:i})}>住宅{i+1}の内訳を見る</button>):
          shops.map((p,i)=>overlaps(p)&&
          <button className="secondary" key={i} onClick={()=>open({kind:'shop',index:i})}>店舗{label(i)}の内訳を見る</button>)}
        <Inspection detail={detail} points={points} shops={shops} method={method} groups={groups}/>
      </>}
    </dialog>
  </div>
}
