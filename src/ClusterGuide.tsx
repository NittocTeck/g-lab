import {useEffect,useRef} from 'react'
import {ArrowRight,Footprints,MapPin,Route,Store,ScanEye,ChartLine,Group,Map,House} from 'lucide-react'

const pages=[
  ['6組の数字を見てみよう','正解の列はありません。何か気づいたらメモして、同じ数字をグラフで見てみよう。',ScanEye],
  ['点を囲んでみよう','近いと思う点を、指でぐるっと囲もう。いくつのまとまりが見えるかな？',Group],
  ['街にお店を出そう','点が住宅に、線が道路に変わります。まずは好きな交差点をタップして、道路沿いの平均距離を見てみよう。',Store],
  ['どの店が近いかな？','最初は1軒ずつ調べます。色の付いた線は歩く道。k-means法で屋根の色を決めるときは、直線距離を使います。',Route],
  ['歩く距離を確かめよう','今の店舗を動かさずに、家から店までの直線距離と道路距離を比べよう。住宅をタップすると計算が見られます。',Footprints],
  ['道路距離で選び直そう','今度はk-medians法。道路を歩いて一番近い店に住宅を割り当てます。同じ家の屋根の色に注目しよう。',MapPin],
  ['自分とAIの案を比べよう','店舗数と費用をそろえたよ。道路沿いの平均距離が一番短いのはどの案かな？',ScanEye],
  ['住宅が12軒に増えたよ','2店舗で再実験。店舗が移動するたびに、担当が変わった家をオレンジの輪で示します。',House],
  ['全員が2km以内で行ける？','同じ12軒の街で店舗を増やそう。オレンジの輪が付いた家は、お店まで道路沿いに2kmを超えています。',Map],
  ['何店から効果が小さくなる？','店舗を増やすと費用も増えます。折れ線が急に緩やかになる場所を探してみよう。',ChartLine]
] as const
export type GuideType='intro'|'move'|'check'
export function ClusterGuide({page,kind,speed,change,proceed}:{
  page:number;kind:GuideType;speed:number;change:(speed:number)=>void;proceed:()=>void
}){
  const dialog=useRef<HTMLDialogElement>(null)
  useEffect(()=>{dialog.current?.showModal()},[])
  const [title,description,Icon]=kind==='intro'?pages[page]:kind==='move'?
    ['お店を移動しよう',page===5?'同じ色の住宅を集め、縦と横それぞれの中央値へお店を移します。':'同じ色の住宅を集め、その中心（重心）へお店を移します。移動した先の丸印を見てね。',MapPin] as const:
    ['もう一度、近さを調べよう','新しい位置から全住宅をまとめて判定します。屋根の色が変わったら、もう一度お店を移すよ。',Route] as const
  return <dialog className="panel lesson-guide" aria-labelledby="guide-title" ref={dialog}
    onCancel={e=>{e.preventDefault();proceed()}}>
    <div className="guide-kicker"><Icon size={29}/> {kind==='intro'?'これからやること':'次に見るところ'}</div>
    <h2 id="guide-title">{title}</h2>
    <p>{description}</p>
    {[3,5,7].includes(page)&&<div className="pace">
      <b>再生速度</b>
      {[.5,1,2].map((n,i)=><button key={n} aria-pressed={speed===n} onClick={()=>change(n)}>{['ゆっくり','標準','速く'][i]}</button>)}
    </div>}
    <button className="primary w-full" onClick={proceed}>進む <ArrowRight size={18}/></button>
  </dialog>
}
