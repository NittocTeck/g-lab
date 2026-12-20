import {useEffect,useMemo,useState,type ReactNode} from 'react'
import {ArrowRight,ChevronLeft,RotateCcw} from 'lucide-react'
import {Back} from './Back'
import {Town} from './Town'
import {PointPlot} from './PointPlot'
import {Linked} from './Terms'
import {center,homes,traceFrom,xy,type Frame,type Point} from './clustering'
import './cluster-basics.css'

const triangle:Point[]=[[1,2],[5,5]]
const trio=homes.slice(0,3)
const middle=center(trio,'means')
const labels=['6組の数字','点のまとまり','近さの測り方','代表の位置','最初の2点','もう一度比べる','終わりの条件','仕組みを動かす']

// Only retain complete partitions for the learner's replay.
function experiment(picks:number[]){
  const start=picks.map(i=>homes[i])
  const frames=traceFrom(homes,start,'means')
  return frames.filter(f=>f.phase!=='check'&&(f.active===undefined||f.active===homes.length-1))
}

function PlotFrame({frame,previous}:{frame:Frame;previous?:Frame}){
  return <PointPlot groups={frame.groups} centers={frame.shops} highlight={frame.changed}
    previous={frame.phase==='move'?previous?.shops:undefined}/>
}
function Replay({frames,back,reselect}:{frames:Frame[];back:()=>void;reselect:()=>void}){
  const [index,seek]=useState(0)
  const [running,run]=useState(false)
  const frame=frames[index]
  const end=index===frames.length-1
  useEffect(()=>{
    if(!running||end)return
    const timer=setTimeout(()=>seek(index+1),2800)
    return ()=>clearTimeout(timer)
  },[running,end,index])
  const caption=frame.phase==='start'?'自分で選んだ2点から始めよう。2つの◆が最初の中心だよ。':
    frame.phase==='move'?'同じ色の点の平均を計算したよ。点線の丸が前の位置、◆が新しい重心。':
    frame.phase==='done'?'前の周と同じ分け方になったよ。':'それぞれの点を近い◆の色にしたよ。'+(frame.changed.length?'オレンジの輪は所属が変わった点。':'')
  return <>
    <h1>{end?'この方法の名前は？':'考えた手順を動かそう'}</h1>
    <p className="core-prompt" aria-live="polite">{frame.round}周目　{caption}</p>
    <div className="core-figure"><PlotFrame frame={frame} previous={frames[index-1]}/></div>
    <div className="core-reply">
      {end?<p><Linked>これがk-means法！ kはグループの数。正解を教えず、近い点を集めて重心を更新する教師なし学習の一例だよ。</Linked></p>:
        <div className="core-options">
          <button disabled={!index} onClick={()=>{run(false);seek(index-1)}}>1つ戻す</button>
          <button aria-pressed={running} onClick={()=>run(!running)}>{running?'一時停止':'自動再生'}</button>
        </div>}
    </div>
    <div className="core-actions">
      {end?<><button className="secondary" onClick={()=>{run(false);seek(0)}}><RotateCcw size={16}/>もう一度</button>
        <button className="secondary" onClick={reselect}>別の2点</button>
        <a className="primary" href="#learn/town">応用編へ <ArrowRight size={17}/></a></>:
        <><button className="secondary" onClick={back}>前の問い</button>
          <button className="primary" onClick={()=>{run(false);seek(index+1)}}>{!index?'AIを動かす':frame.phase==='assign'?'重心を計算する':'近い方に分ける'}</button></>}
    </div>
  </>
}

export function ClusterBasics(){
  const [page,show]=useState(0)
  const [part,step]=useState(0)
  const [thought,write]=useState('')
  const [circles,group]=useState<number[][]>([])
  const [mark,place]=useState<Point>()
  const [picks,select]=useState<number[]>([])
  const [choice,choose]=useState('')
  const [preview,look]=useState(false)
  const frames=useMemo(()=>picks.length===2?experiment(picks):[],[picks])
  function go(n:number){
    show(n);step(0);choose('');look(false);window.scrollTo(0,0)
  }
  function options(values:string[]){
    return <div className="core-options">{values.map(v=><button key={v} aria-pressed={choice===v} onClick={()=>choose(v)}>{v}</button>)}</div>
  }
  function action(text:string,fn:()=>void,disabled=false){
    return <button className="primary" disabled={disabled} onClick={fn}>{text}<ArrowRight size={16}/></button>
  }
  const next=action('次の問いへ',()=>go(page+1))
  let title='',prompt='',figure:ReactNode,reply:ReactNode,forward:ReactNode
  const groups=homes.map((_,i)=>circles.findIndex(c=>c.includes(i)))
  if(page===0){
    title=part?'点はどこに集まっている？':'この数字、何か気づく？'
    prompt=part?'横がA、縦がB。表と同じ6組だよ。いくつのまとまりが見えるかな？':'今回は正解の列がないよ。AとBの組を眺めて、気づいたことを考えてみよう。'
    figure=part?<PointPlot/>:<table className="core-data panel"><thead><tr><th>A</th><th>B</th></tr></thead><tbody>{homes.map(([a,b],i)=><tr key={i}><td>{a}</td><td>{b}</td></tr>)}</tbody></table>
    reply=part?<p><Linked>数字を図にすると、点が集まった場所や空白が見えてくる。これがデータの可視化だよ。</Linked></p>:
      <textarea value={thought} onChange={e=>write(e.target.value)} aria-label="気づいたこと" placeholder="気づいたこと（任意）　分からなくてもOK！" rows={2}/>
    forward=part?next:action('グラフにする',()=>step(1))
  }
  if(page===1){
    title=part?'何を手がかりにした？':'どう分けたい？'
    prompt=part?'同じ色の点を見てみよう。仲間だと感じる理由はどれに近いかな？':'仲間だと思う点を指で囲もう。残った点も同じように試せるよ。'
    figure=part?<PointPlot groups={groups}/>:<Town points={homes} shops={[]} groups={groups} draw={indices=>{
      const added=indices.filter(i=>groups[i]===-1)
      if(added.length)group([...circles,added])
    }}/>
    reply=!part?<div className="core-options"><b>{circles.length}組　残り{groups.filter(g=>g<0).length}点</b>
      <button disabled={!circles.length} onClick={()=>group(circles.slice(0,-1))}>1つ戻す</button></div>:
      part===1?options(['点の近さ','空白','両方','その他']):
      <p>{choice==='空白'?'空白をまたぐ点どうしは、離れているね。':choice==='点の近さ'?'近い点を仲間と考えたんだね。':choice==='両方'?'近さと空白の両方が手がかりになるね。':'分け方は一つとは限らないね。'}
        <Linked>似たものを集めて組を作るのがクラスタリングだよ。</Linked></p>
    forward=!part?action(circles.length?'理由を考える':'分け方の例を見る',()=>{if(!circles.length)group([[0,1,2],[3,4,5]]);step(1)}):
      part===1?action('分け方を振り返る',()=>step(2),!choice):next
  }
  if(page===2){
    title='この2点、どれくらい近い？'
    prompt=!part?'「近い」を数字で表すには？ (1, 2) と (5, 5) の間の長さを考えよう。':'横に4、縦に3。直角三角形の斜めの辺は、いくつになるかな？'
    figure=<PointPlot size={6} points={triangle} triangle={!part?'line':part===1?'hint':'result'}/>
    reply=!part?<p>2点を結んだ線に注目。横と縦に補助線を引いたら、どんな形になるだろう？</p>:
      part===1?options(['5','7','分からない']):
      <p>{choice==='7'?'7は横と縦をたどった長さだね。':choice==='5'?'その通り！ ':''}
        <Linked>三平方の定理で √(4²＋3²)＝5。この直線の長さをユークリッド距離というよ。</Linked></p>
    forward=part===2?next:action(part?'長さを確かめる':'補助線を引く',()=>step(part+1),part===1&&!choice)
  }
  if(page===3){
    title='3点の代表をどこに置く？'
    prompt='左下の3点を拡大したよ。1点でこの組の位置を表すなら、どこがよさそう？'
    figure=<PointPlot points={trio} size={4} mark={mark} groups={[0,0,0]} place={!part?place:undefined} centers={part?[middle]:[]}/>
    reply=part?<p>横は (1＋2＋2)÷3 ≈ 1.67、縦は (2＋1＋3)÷3＝2。<Linked>この平均の位置◆を重心と呼ぶよ。</Linked></p>:
      <p>{mark?'あなたの予想　'+xy(mark)+'　タップで置き直せるよ。':'グラフをタップして予想を置こう。迷ったら、3点の真ん中を想像してみて。'}</p>
    forward=part?next:action(mark?'平均の位置と比べる':'平均の位置を見る',()=>step(1))
  }
  if(page===4){
    title='最初の中心はどう決める？'
    prompt=part?'それぞれ近い◆に分けたよ。中心の選び方を変えたら、色の分かれ方も変わるかな？':'まだ組がないから重心は計算できないね。今回は2組に分けるよ。仮の中心を2点選ぼう。'
    figure=part?<PlotFrame frame={frames[1]}/>:<PointPlot picks={picks} select={i=>select(picks.includes(i)?picks.filter(j=>i!==j):[...picks.slice(-1),i])}/>
    reply=part?<p><Linked>最初に置く仮の中心を初期値というよ。</Linked>同じ距離なら先に選んだ方の色にするよ。</p>:
      <div className="core-options"><b>{picks.length}/2 点</b><button onClick={()=>select([0,2])}>近い2点</button><button onClick={()=>select([0,5])}>遠い2点</button></div>
    forward=part?next:action('近い方に分ける',()=>step(1),picks.length!==2)
  }
  if(page===5){
    const moved=frames[2],assigned=frames[3],changed=assigned.changed.length
    title=!part?'今の中心のままでいい？':'もう一度分けたら？'
    prompt=!part?'選んだ◆と同じ色の点を見よう。今の組の真ん中に、◆を動かしたらどうなる？':
      part===1?'点線の丸が元の位置、◆が新しい重心。より近い◆に色を合わせたら、変わる点はあるかな？':'移動した重心から距離を測り直したよ。判定の前後で、点の色を見比べよう。'
    figure=part===0?<PlotFrame frame={frames[1]}/>:part===1||preview?<PlotFrame frame={moved} previous={frames[1]}/>:<PlotFrame frame={assigned}/>
    reply=part===0?<p>同じ色の点の横と縦を、それぞれ平均してみよう。</p>:part===1?options(['変わる','変わらない','分からない']):
      <p>{choice!=='分からない'&&'予想は「'+choice+'」。'}{changed?changed+'点が別の組に移ったよ。オレンジの輪に注目。':'今回は同じ組のままだね。'}<Linked>この分け直しが再割り当てだよ。</Linked></p>
    forward=!part?action('重心へ動かす',()=>step(1)):part===1?action('分け直す',()=>step(2),!choice):next
  }
  if(page===6){
    const changes=frames.filter(f=>f.phase==='assign'||f.phase==='done')
    title='いつ終わりにする？'
    prompt=part?'1〜6は最初の表の順だよ。前の周から色が変わった点はいくつあるかな？':'1〜6は最初の表の順。重心を動かし、近い方に分ける。いつまで繰り返す？'
    figure=<section className="core-rounds">{changes.map((f,i)=>!part&&i>1?null:<div key={i}>
      <b>{f.round}周目</b><div className="round-points">{f.groups.map((g,j)=><span key={j} data-group={g} className={f.changed.includes(j)?'changed':''}>{j+1}</span>)}</div>
      <span>{i?'変更 '+f.changed.length+'点':'最初の組分け'}</span></div>)}</section>
    reply=!part?options(['必ず2周','色が変わらない','迷う']):
      <p>{choice==='必ず2周'?'必要な回数は初期値で変わるよ。':''}<Linked>前の周と全員同じ組なら、重心も変わらない。ここで収束したと判断して止めるよ。</Linked></p>
    forward=part?action('手順をつなげる',()=>go(7)):action('最後まで確かめる',()=>step(1),!choice)
  }

  function back(){
    if(part){step(part-1);look(false)}
    else go(page-1)
  }
  return <div className="reading core-lesson">
    <div className="cluster-header"><Back href="#learn/2">第2章へ</Back><b className="chapter-label">本編　{page+1} / 8</b></div>
    <div className="core-progress" aria-label={labels[page]}>{labels.map((name,i)=><span key={name} className={i<=page?'reached':''}/>)}</div>
    {page===7?<Replay frames={frames} back={()=>go(6)} reselect={()=>{select([]);go(4)}}/>:<>
      <h1>{title}</h1>
      <p className="core-prompt">{prompt}</p>
      <div className="core-figure">{figure}</div>
      <div className="core-reply" aria-live="polite">{reply}</div>
      <div className="core-actions">
        {(page>0||part>0)&&!(page===4&&part===1)&&<button aria-label="戻る" className="secondary" onClick={back}><ChevronLeft size={19}/></button>}
        {page===4&&part===1&&<button className="secondary" onClick={()=>step(0)}>選び直す</button>}
        {page===5&&part===2&&<button className="secondary" onClick={()=>look(!preview)}>{preview?'判定後':'判定前'}</button>}
        {forward}
      </div>
    </>}
  </div>
}
