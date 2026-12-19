import {useLayoutEffect,useRef} from 'react'
import {ast,evaluate,type Frame,type Metric} from './search'
import type {Row} from './dataset'

export type GuideState={task:number;run:number;open:boolean;toggle:(open:boolean)=>void;complete:boolean}
const topics=[
  ['法則を見つける','A＋A と A＋B を見比べよう。入力のどちらを使うかで、予測と正解の差はどう変わる？'],
  ['入力の偏り','データを左右に切り替えて、AとBの組を確認しよう。AとBが同じとき、A＋A と A＋B は区別できるかな？'],
  ['探索範囲','上の条件を切り替え、数式の演算記号を数えよう。条件を変えると作れる式はどう変わる？'],
  ['重複判定','B＋A が出たら A＋B と比べよう。条件を切り替えると「重複」の右側まで計算されるかな？'],
  ['評価方法','「集計」で MAE と MSE を切り替えよう。A×A と A−A の両方が採点されたら順位を比較。数字を押すと、どのデータが効いたか分かるよ。'],
  ['訓練とテストの差','各条件の「集計」で首位の訓練誤差を見よう。結果画面では同じ式のテスト誤差も確認。どちらも小さくなるかな？'],
  ['データリーク','ここに表示されるのは訓練データ。A＋A がどの入力に合うか確かめ、結果ではテストに同じ入力が何件あるか考えよう。']
]
const names={accuracy:'正答率',mae:'MAE',mse:'MSE',mape:'MAPE'}
const math=(s:string)=>s.replaceAll('*','×').replaceAll('/','÷')
export function observation(g:GuideState,f:Frame,all:boolean,r:Row,metric:Metric,dedup:boolean,labels:string[]){
  const step=f.phase
  const value=step>=2?evaluate(ast(f.formula),r):NaN
  const [title,topic]=topics[g.task]
  const beginning=[
    'どちらの入力を使う式かな？','AとBは同じ数字かな？','演算記号はいくつある？','順序を入れ替えた式はある？',
    '集計で MAE と MSE を比べよう','式が長くなると誤差はどうなる？','この入力の組を覚えておこう'
  ][g.task]
  const rank=[
    '前の式と順位を比べよう','同じ順位の式は何個ある？','条件を変えると首位は変わる？','重複を省くと首位は変わる？',
    '集計で評価方法を変えると何位？','首位の訓練誤差を覚えておこう','訓練で同点でもテストでは？'
  ][g.task]
  const cues=[beginning,
    !dedup?'判定オフ。計算は省かれる？':f.duplicate?'「有」の右が空く理由は？':'「無」なら次は計算へ',
    all?'予測の平均だけで正しさは分かる？':Number.isFinite(value)?'計算と上の正解を比べよう':'この式は計算できるかな？',
    !f.item?'なぜこの式は除外される？':all?names[metric]+'の値を押して内訳を見よう':value===r.answer?'誤差0。他のデータでも合う？':'誤差の符号はプラス？ マイナス？',
    all?labels[4]+'と左の値の違いは？':r.answer===0?'正解0で「—」になる理由は？':'正解に対して何％ずれた？',
    rank]
  const detail=[
    '「次へ」で式が左から埋まるよ。まずはこの式に数字を入れた結果を予想してみよう。',
    !dedup?'重複判定はオフ。同じ意味の式もそのまま計算するよ。':f.duplicate?math(f.duplicate)+' と同じ計算になるので、採点を省いて次の式に進むよ。':'重複する式が見つからなかったので、次は数字を代入するよ。',
    all?'各データの予測を平均した値だよ。数値を押して、平均する前の予測も見てみよう。':'A＝'+r.a+'、B＝'+r.b+' を入れた予測を、正解 '+r.answer+' と見比べよう。',
    !f.item?'訓練データの中に、ゼロ除算などで計算できない行があるよ。':all?'評価値をタップすると、訓練データごとの計算と集計を追えるよ。':'誤差は予測から正解を引いた値。緑色は今選んだ1件での一致を示すよ。',
    all?'列名を押すと計算方法、数値を押すとこの式での計算過程が分かるよ。':'誤差の大きさを正解の大きさで割った割合だよ。正解が0のときは割れないので「—」になるよ。',
    'この式は採点済みの'+f.count+'式中'+f.rank+'位。訓練全体の'+names[metric]+(metric==='accuracy'?'が高い順':'が低い順')+'で、今の首位は'+math(f.best?.formula??'—')+'。'
  ][step]
  return {title,topic,cue:g.complete?'観察終了。「結果へ」で確認しよう':cues[step],detail,heading:math(f.formula)+' ・ '+labels[step]}
}
export function ObservationHelp({guide,info}:{guide:GuideState;info:ReturnType<typeof observation>}){
  const dialog=useRef<HTMLDialogElement>(null)
  useLayoutEffect(()=>{dialog.current?.showModal()},[])
  return <dialog className="column-help" aria-label="観察ガイド" ref={dialog} onClose={()=>guide.toggle(false)}>
    <div className="flex items-center justify-between"><h2>実験{String(guide.task+1).padStart(2,'0')}　{info.title}</h2><button className="tag" onClick={()=>dialog.current?.close()}>閉じる</button></div>
    <h3>今見るところ　{info.heading}</h3>
    <p>{info.detail}</p>
    <div className="help-rule">{info.topic}</div>
    <p className="muted">評価方法の切替は観察用です。結果は開始時の条件で採点します。</p>
  </dialog>
}
