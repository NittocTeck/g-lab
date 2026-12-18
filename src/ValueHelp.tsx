import {useLayoutEffect,useRef,useState} from 'react'
import {ast,evaluate,type Metric} from './search'
import type {Row} from './dataset'

type Kind=Metric|'mean'|'prediction'|'error'|'rate'
export type Selection={formula:string;kind:Kind;index?:number;display:string}
const titles={accuracy:'正答率',mae:'MAE',mse:'MSE',mape:'MAPE',mean:'平均値',prediction:'計算',error:'誤差',rate:'誤差率'}
const rules={accuracy:'正解数 ÷ 件数 × 100',mae:'絶対誤差の合計 ÷ 件数',mse:'二乗誤差の合計 ÷ 件数',mape:'誤差率の合計 ÷ 対象件数',mean:'予測の合計 ÷ 件数',prediction:'式に A と B を代入',error:'予測 − 正解',rate:'|(予測 − 正解) ÷ 正解| × 100'}
const fmt=(n:number)=>n!==0&&Math.abs(n)<0.00001?n.toExponential(2):n.toLocaleString('ja-JP',{maximumFractionDigits:5})
const operand=(n:number)=>n<0?'('+fmt(n)+')':fmt(n)
const math=(s:string)=>s.replaceAll('*','×').replaceAll('/','÷')
export function ValueHelp({selection,train,close}:{selection:Selection;train:Row[];close:()=>void}){
  const {formula,kind,index,display}=selection
  const dialog=useRef<HTMLDialogElement>(null)
  const [page,setPage]=useState(0)
  const scroll=useRef<HTMLDivElement>(null)
  useLayoutEffect(()=>{dialog.current?.showModal()},[])
  useLayoutEffect(()=>{if(scroll.current)scroll.current.scrollTop=0},[page])
  const tree=ast(formula)
  const individual=index!==undefined
  const data=individual?[train[index]]:train
  const size=20
  let total=0,count=0
  const details=[]
  for(const [i,row] of data.entries()){
    const prediction=evaluate(tree,row),d=prediction-row.answer
    const value=kind==='accuracy'?Number(d===0):kind==='mae'?Math.abs(d):kind==='mse'?d*d:
      kind==='mape'||kind==='rate'?row.answer===0?null:Math.abs(d/row.answer)*100:kind==='error'?d:prediction
    if(value!==null){total+=value;count++}
    if(i<page*size||i>=(page+1)*size)continue
    const expression=math(formula).replaceAll('A',operand(row.a)).replaceAll('B',operand(row.b))
    const contribution=value===null?'除外':kind==='accuracy'?value?'○':'×':kind==='mse'?operand(d)+'² → '+fmt(value):
      kind==='mae'?'|'+fmt(d)+'| → '+fmt(value):kind==='mape'||kind==='rate'?'|'+fmt(d)+' ÷ '+operand(row.answer)+'| × 100 → '+fmt(value)+'%':fmt(value)
    details.push({row,prediction,d,expression,contribution,i})
  }
  const first=details[0]
  const last=kind==='accuracy'?'一致':kind==='mse'?'誤差²':kind==='mae'?'絶対誤差':kind==='mape'?'誤差率':'予測'
  return <dialog ref={dialog} className="column-help value-help" aria-labelledby="value-name" onClose={close}>
    <div className="flex items-center justify-between gap-2">
      <h2 id="value-name">{math(formula)}　{titles[kind]} {display}</h2>
      <button className="tag" onClick={()=>dialog.current?.close()}>閉じる</button>
    </div>
    <p>{individual?'データ '+(index+1)+' / '+train.length:'訓練データ '+train.length+'件'}　{rules[kind]}</p>
    {individual?<div className="help-rule">
      <div>A = {first.row.a}　B = {first.row.b}　正解 {first.row.answer}</div>
      <div>予測　{first.expression} → {fmt(first.prediction)}</div>
      {kind!=='prediction'&&<div>誤差　{fmt(first.prediction)} − {operand(first.row.answer)} → {fmt(first.d)}</div>}
      {kind==='rate'&&<div>誤差率　{first.contribution}</div>}
    </div>:<>
      <div className="value-rows" ref={scroll}>
        <table><thead><tr><th>代入 → 予測</th><th>正解</th><th>誤差</th><th>{last}</th></tr></thead>
        <tbody>{details.map(t=><tr key={t.i}>
          <td><small>#{t.i+1}　A={t.row.a} B={t.row.b}</small><br/>{t.expression} → {fmt(t.prediction)}</td>
          <td>{fmt(t.row.answer)}</td><td>{fmt(t.d)}</td><td>{t.contribution}</td>
        </tr>)}</tbody></table>
      </div>
      {train.length>size&&<div className="flex justify-between items-center"><button className="tag" disabled={!page} onClick={()=>setPage(page-1)}>前へ</button>{page+1} / {Math.ceil(train.length/size)}<button className="tag" disabled={(page+1)*size>=train.length} onClick={()=>setPage(page+1)}>次へ</button></div>}
      {count<train.length&&<p>正解が0の{train.length-count}件は誤差率の平均から除外。</p>}
      <div className="help-rule">{fmt(total)}{kind==='mape'?'%':''} ÷ {count}{kind==='accuracy'?' × 100':''} → {display}</div>
    </>}
    <small>表示は丸めています。計算には丸める前の値を使います。</small>
  </dialog>
}
