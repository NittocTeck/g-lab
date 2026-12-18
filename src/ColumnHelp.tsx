import {useLayoutEffect,useRef} from 'react'
import type {Frame,Metric} from './search'

const lessons={
  正答率:['予測が正解と一致した割合。高いほど上位です。','正解した件数 ÷ 全件数 × 100','一致したのは1件目だけ。','1 ÷ 3 × 100 ≈ 33.3%'],
  MAE:['予測が平均でどれだけ外れたかを表します。符号を外すので、プラスとマイナスの誤差が打ち消し合いません。小さいほど上位です。','|予測 − 正解| の合計 ÷ 件数','誤差 0、+2、−1 の絶対値は 0、2、1。','(0 ＋ 2 ＋ 1) ÷ 3 ＝ 1'],
  MSE:['誤差を2乗してから平均します。誤差が2倍になると、2乗した値は4倍になります。大きな外れを重く評価し、小さいほど上位です。','(予測 − 正解)² の合計 ÷ 件数','誤差 0、+2、−1 を2乗すると 0、4、1。','(0 ＋ 4 ＋ 1) ÷ 3 ≈ 1.7'],
  MAPE:['正解に対して何％ずれたかを平均します。小さいほど上位です。正解が0の行は分母と集計から除き、全件が0なら計算できません。','各行の |(予測 − 正解) ÷ 正解| × 100 の平均','誤差率は 0%、2 ÷ 4 で50%、1 ÷ 10 で10%。','(0% ＋ 50% ＋ 10%) ÷ 3 ＝ 20%'],
  平均値:['訓練データに対する予測の平均です。これだけでは予測の正確さは分かりません。','予測の合計 ÷ 件数','3件の予測を足して3で割ります。','(2 ＋ 6 ＋ 9) ÷ 3 ≈ 5.7'],
}
const other={
  数式:['AIが試している計算のルールです。','演算子と入力を順に追加','A → A＋B → A＋B×B'],
  重複:['同じ計算がすでにあれば「有」と表示し、採点を省きます。判定オフなら「—」です。','足し算・掛け算の順序やまとめ方をそろえて比較','A＋B ＝ B＋A なので、後の式は「有」'],
  計算:['選択中のデータを式に入れた予測値です。','A＋B に A＝2、B＝4 を代入','2 ＋ 4 ＝ 6'],
  誤差:['正なら予測が大きく、負なら小さく、0なら正解です。','予測 − 正解','予測6、正解4なら 6 − 4 ＝ ＋2'],
  誤差率:['正解に対するずれの大きさです。正解が0なら「—」になります。','|(予測 − 正解) ÷ 正解| × 100','予測6、正解4なら |2 ÷ 4| × 100 ＝ 50%'],
  順位:['訓練全体で採点済みの式を比較します。正答率は高い順、ほかは低い順。「短い式を優先」がオンなら同点時に短い式が上位です。','自分より上位の式の数 ＋ 1','同率1位が2式なら、その次は 2 ＋ 1 ＝ 3位'],
}
export function ColumnHelp({label,frame,names,close}:{label:string;frame:Frame;names:Record<Metric,string>;close:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null)
  useLayoutEffect(()=>{dialog.current?.showModal()},[])
  const key=label==='平均誤差率'?'MAPE':label
  const method=(Object.keys(names) as Metric[]).find(m=>m.toUpperCase()===key||(m==='accuracy'&&key==='正答率'))
  const lesson=lessons[key as keyof typeof lessons]
  const [meaning,formula,example,result]=lesson??other[key as keyof typeof other]
  const value=method&&frame.phase>=4?frame.item?.[method]:undefined
  const percent=method==='accuracy'||method==='mape'
  return <dialog className="column-help" ref={dialog} aria-labelledby="column-title" onClose={close}>
    <div className="flex items-center justify-between gap-2">
      <h2 id="column-title">{method?names[method]:label}</h2>
      <button className="tag" onClick={()=>dialog.current?.close()}>閉じる</button>
    </div>
    <p>{meaning}</p>
    <div className="help-rule">{formula}</div>
    <h3>具体例</h3>
    {lesson&&<table><thead><tr><th>データ</th><th>正解</th><th>予測</th><th>誤差</th></tr></thead>
      <tbody>{[[2,2,0],[4,6,'+2'],[10,9,'−1']].map(([y,p,e],i)=><tr key={i}><td>{i+1}</td><td>{y}</td><td>{p}</td><td>{e}</td></tr>)}</tbody></table>}
    <p>{example}</p>
    {result&&<strong>{result}</strong>}
    {value!==undefined&&Number.isFinite(value)&&<p className="help-rule">現在の式 {frame.formula.replaceAll('*','×').replaceAll('/','÷')} の{key}　{(value*(percent?100:1)).toLocaleString('ja-JP',{maximumFractionDigits:1})}{percent?'%':''}</p>}
  </dialog>
}
