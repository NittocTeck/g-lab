import {useEffect,useMemo,useState,type ReactNode} from 'react'
import {ArrowRight,ChevronLeft,RotateCcw} from 'lucide-react'
import {Back} from './Back'
import {Town} from './Town'
import {StoreDistance,storeOptions} from './StoreDistance'
import {PointPlot} from './PointPlot'
import {Linked} from './Terms'
import {center,homes,traceFrom,xy,type Frame,type Point,type Method} from './clustering'
import './cluster-basics.css'

const triangle:Point[]=[[1,2],[5,5]]
const trio=homes.slice(0,3)
const middle=center(trio,'means')
const labels=['6組の数字','点のまとまり','近さの測り方','代表の位置','最初の2点','もう一度比べる','終わりの条件','仕組みを動かす']

// Only retain complete partitions for the learner's replay.
function experiment(picks:number[],method:Method){
  const start=picks.map(i=>homes[i])
  const frames=traceFrom(homes,start,method)
  return frames.filter(f=>f.phase!=='check'&&(f.active===undefined||f.active===homes.length-1))
}

function PlotFrame({frame,previous,walking=false}:{frame:Frame;previous?:Frame;walking?:boolean}){
  return <PointPlot groups={frame.groups} centers={frame.shops} highlight={frame.changed} walking={walking}
    previous={frame.phase==='move'?previous?.shops:undefined}/>
}

type Runs=Record<Method,Frame[]>
function Replay({runs,back,reselect}:{runs:Runs;back:()=>void;reselect:()=>void}){
  const [method,setMethod]=useState<Method>('means')
  const [compare,showComparison]=useState(false)
  const [index,seek]=useState(0)
  const [running,run]=useState(false)
  const walking=method==='medians'
  const frames=runs[method]
  const frame=frames[index]
  const end=index===frames.length-1
  useEffect(()=>{
    if(!running||end||compare)return
    const timer=setTimeout(()=>seek(index+1),2800)
    return ()=>clearTimeout(timer)
  },[running,end,index,compare])
  function start(m:Method){
    run(false);seek(0);setMethod(m);showComparison(false)
  }
  if(compare){
    const last=frames.at(-1)!
    // Initial choices can swap the colors. Follow point 1 to identify the lower group.
    const left=last.shops[last.groups[0]]
    return <>
      <h1>同じ組でも、中心は同じ？</h1>
      <p className="core-prompt">左下の3点を拡大したよ。下のボタンで切り替えて、◆の位置と線の形を比べよう。</p>
      <div className="core-figure"><PointPlot points={trio} size={4} groups={[0,0,0]} centers={[left]} walking={walking}/></div>
      <div className="core-reply">
        <div className="core-options">
          <button aria-pressed={!walking} onClick={()=>setMethod('means')}>k-means法</button>
          <button aria-pressed={walking} onClick={()=>setMethod('medians')}>k-medians法</button>
        </div>
        <b className="text-center" aria-live="polite">{walking?'道のりと中央値':'直線と平均値'}　◆ {xy(left)}</b>
      </div>
      <div className="core-actions">
        <button className="secondary" onClick={()=>start(method)}>再実行</button>
        <button className="secondary" onClick={reselect}>別の2点</button>
        <a className="primary" href="#learn/town">応用編へ <ArrowRight size={17}/></a>
      </div>
    </>
  }
  const caption=frame.phase==='start'?(walking?'同じ2点からもう一度。今度は縦と横の道のりで近い方を選ぼう。':'選んだ2点が最初の◆だよ。まずは直線の長さで近い方を選ぼう。'):
    frame.phase==='move'?'同じ色の点の横と縦で'+(walking?'中央値':'平均値')+'を求めたよ。点線の丸が前の位置、◆が新しい中心。':
    frame.phase==='done'?'前の周と同じ組分けで終了。左下の組の中心は '+xy(frame.shops[frame.groups[0]])+' だよ。':
    (walking?'道のり':'直線距離')+'が短い方の◆と同じ色にしたよ。'+(frame.changed.length?'オレンジの輪の点は色が変わったね。':'')
  return <>
    <h1>{walking?'② 道のりと中央値':'① 直線と平均値'}</h1>
    <p className="core-prompt" aria-live="polite">{frame.round}周目　{caption}</p>
    <div className="core-figure"><PlotFrame frame={frame} previous={frames[index-1]} walking={walking}/></div>
    <div className="core-reply">
      {end?<p><Linked>{walking?'これがk-medians法！ マンハッタン距離の合計を小さくするよ。両方とも教師なし学習だね。':'これがk-means法！ kは組の数。各点から中心までの直線距離を二乗した合計を小さくするよ。'}</Linked></p>:
        <div className="core-options">
          <button disabled={!index} onClick={()=>{run(false);seek(index-1)}}>1つ戻す</button>
          <button aria-pressed={running} onClick={()=>run(!running)}>{running?'一時停止':'自動再生'}</button>
        </div>}
    </div>
    <div className="core-actions">
      {end?<><button className="secondary" onClick={()=>start(method)}><RotateCcw size={16}/>もう一度</button>
        <button className="primary" onClick={()=>walking?showComparison(true):start('medians')}>{walking?'結果を比べる':'道のりで試す'}<ArrowRight size={16}/></button></>:
        <><button className="secondary" onClick={()=>walking?start('means'):back()}>{walking?'①に戻る':'前の問い'}</button>
          <button className="primary" onClick={()=>{run(false);seek(index+1)}}>{!index?'AIを動かす':frame.phase==='assign'?(walking?'中央値を計算する':'重心を計算する'):'近い方に分ける'}</button></>}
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
  const [walkChoice,chooseWalk]=useState('')
  const runs=useMemo(()=>picks.length===2?{means:experiment(picks,'means'),medians:experiment(picks,'medians')}:null,[picks])
  const frames=runs?.means??[]
  function go(n:number){
    show(n);step(0);choose('');chooseWalk('');look(false);window.scrollTo(0,0)
  }
  function options(values:string[],selected=choice,setChoice=choose){
    return <div className="core-options">{values.map(v=><button key={v} aria-pressed={selected===v} onClick={()=>setChoice(v)}>{v}</button>)}</div>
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
    title=part<3?'鳥がまっすぐ飛んだら？':part===3?'人が道を歩いたら？':'同じ2点でも距離は違う！'
    prompt=[
      '(1, 2) から (5, 5) まで飛ぶ鳥を想像してみよう。斜めの線の長さはどう測る？',
      '横に4、縦に3。直角三角形の斜めの辺は、いくつになるかな？',
      '斜めに飛べる鳥は、長さ5の近道を通れるね。',
      '縦と横の道だけを歩くよ。オレンジ色の最短ルートの長さはいくつかな？',
      '鳥は点線をまっすぐ、人はオレンジ色の道を歩くよ。どちらの近さを使いたい？'
    ][part]
    figure=<PointPlot size={6} points={triangle} triangle={(['line','hint','result','walk','both'] as const)[part]}/>
    reply=!part?<p>2点を結んだ線に注目。横と縦に補助線を引いたら、どんな形になるだろう？</p>:
      part===1?options(['5','7','分からない']):part===3?options(['5','7','分からない'],walkChoice,chooseWalk):
      part===2?<p>{choice==='7'?'7は横と縦を足した長さだね。':choice==='5'?'その通り！ ':''}
        <Linked>三平方の定理で √(4²＋3²)＝5。この直線の長さをユークリッド距離というよ。</Linked></p>:
      <p>{walkChoice==='5'?'5は鳥の近道だね。':walkChoice==='7'?'その通り！ ':''}<Linked>道のりは横4＋縦3＝7。縦横の差の絶対値を足すのがマンハッタン距離だよ。</Linked></p>
    forward=part===4?next:action(['補助線を引く','長さを確かめる','道を歩いてみる','道のりを確かめる'][part],()=>step(part+1),part===1&&!choice||part===3&&!walkChoice)
  }
  if(page===3){
    title=part<2?'3点の代表をどこに置く？':part===2?'一本道に店を出すなら？':part===3?'歩く距離が短いのは？':part===4?'距離を二乗したら？':'グラフで中央値を使うと？'
    prompt=[
      '左下の3点を拡大したよ。1点でこの組の位置を表すなら、どこがよさそう？',
      '横と縦の平均をとったよ。もし1点だけ遠くに離れていたら、どうなるかな？',
      '道の起点から1、2、100 kmに家があるよ。3人が歩く距離の合計を短くするなら、店はどこ？',
      '家から店までの距離を足したよ。緑の棒が短い方。小数は表示のときだけ丸めているよ。',
      '家ごとの距離を二乗してから足すと、どちらの棒が短い？ 小数は表示のときだけ丸めたよ。',
      '左下の3点に戻ろう。横も縦も、小さい順に並べて真ん中の値を取ると？'
    ][part]
    if(part<2){
      figure=<PointPlot points={trio} size={4} mark={mark} groups={[0,0,0]} place={!part?place:undefined} centers={part?[middle]:[]}/>
      reply=part?<p>横は (1＋2＋2)÷3 ≈ 1.67、縦は (2＋1＋3)÷3＝2。<Linked>各座標の平均値で決めた◆を重心と呼ぶよ。</Linked></p>:
        <p>{mark?'あなたの予想　'+xy(mark)+'　タップで置き直せるよ。':'グラフをタップして予想を置こう。迷ったら、3点の真ん中を想像してみて。'}</p>
    }else if(part<=4){
      figure=<StoreDistance reveal={part>=3} squared={part===4}/>
      reply=part===2?options([...storeOptions,'迷う']):
        part===3?<p>{choice===storeOptions[1]?'平均は遠い家に引っ張られるね。':choice===storeOptions[0]?'予想どおり！ ':''}<Linked>1、2、100の真ん中は2。これが中央値。ここなら合計は99 kmだよ。</Linked></p>:
        <p>遠い家の影響が大きくなったね。<Linked>二乗した距離の合計は、平均値 (1＋2＋100)÷3 ≈ 34.33 km の位置で最小になるよ。</Linked></p>
    }else{
      figure=<PointPlot points={trio} size={4} groups={[0,0,0]} centers={[center(trio,'medians')]} walking/>
      reply=<p>横は 1、<b>2</b>、2。縦は 1、<b>2</b>、3。<Linked>各座標の中央値で決めた◆は (2, 2)。重心とは少し違うね。</Linked></p>
    }
    forward=part===5?next:action([mark?'平均の位置と比べる':'平均の位置を見る','一本道で考える','歩く距離を比べる','二乗して比べる','3点で試す'][part],()=>step(part+1),part===2&&!choice)
  }
  if(page===4){
    title='最初の中心はどう決める？'
    prompt=part?'それぞれ近い◆に分けたよ。中心の選び方を変えたら、色の分かれ方も変わるかな？':'まずは直線と平均値で2組に分けよう。両方のAIで使う仮の中心を2点選んでね。'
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
    {page===7&&runs?<Replay runs={runs} back={()=>go(6)} reselect={()=>{select([]);go(4)}}/>:<>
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
