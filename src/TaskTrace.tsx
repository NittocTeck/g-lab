import {useEffect,useRef,useState} from 'react'
import {Diagram} from './Explorer'
import type {Dataset} from './dataset'
import type {Frame,Metric,Options} from './search'
import type {Summary} from './library'

type Props={
  task:number;name:string; data:Dataset; options:Options[]; metric:Metric; simple:boolean
  finish:(results:Summary[])=>void; exit:(message?:string)=>void
}
export function TaskTrace({task,name,data,options,metric,simple,finish,exit}:Props){
  const [open,show]=useState(false)
  function toggle(value:boolean){play(false);show(value)}
  const worker=useRef<Worker|null>(null)
  const dialog=useRef<HTMLDialogElement>(null)
  const positions=useRef(options.map(()=>0))
  const [run,pick]=useState(0)
  const [frame,display]=useState<Frame>()
  const [playing,play]=useState(false)
  const [busy,wait]=useState(true)
  const [ending,end]=useState(false)
  const [complete,mark]=useState(false)
  const [delay,speed]=useState(600)
  const [preview,score]=useState(metric)
  const pos=positions.current[run]
  const o=options[run]
  const label=(m:Metric)=>m==='accuracy'?'正答率':m.toUpperCase()
  useEffect(()=>{
    const w=new Worker(new URL('./search.worker.ts',import.meta.url),{type:'module'})
    worker.current=w
    w.onmessage=({data:msg})=>{
      if(worker.current!==w)return
      if(msg.error){exit(msg.error);return}
      if(msg.summaries){finish(msg.summaries);return}
      if(msg.frame){
        positions.current[msg.run]=msg.step
        display(msg.frame)
        mark(false)
      }
      if(msg.end){play(false);mark(true)}
      wait(false)
    }
    w.onerror=()=>exit('探索を開始できませんでした')
    w.postMessage({rows:data.rows,options,metric,simple,step:0,run:0})
    return ()=>{worker.current=null;w.terminate()}
  },[])
  function seek(step:number,index=run,m=preview){
    wait(true)
    worker.current?.postMessage({step,run:index,metric:m,simple})
  }
  useEffect(()=>{
    if(!playing||busy||complete)return
    const timer=setTimeout(()=>seek(pos+1),delay)
    return ()=>clearTimeout(timer)
  },[playing,busy,complete,pos,delay,run,preview])
  return <div className="reading explorer watching guided-trace">
    <div className="flex gap-1 items-center justify-between">
      <button className="keyword" onClick={()=>exit()}>設定へ</button>
      {options.length===1?<h1>{name}</h1>:
        <select aria-label="観察する条件" className="min-w-0" value={run} disabled={busy}
          onChange={e=>{const n=Number(e.target.value);play(false);pick(n);seek(positions.current[n],n)}}>
          {options.map((v,k)=><option key={k} value={k}>条件{k+1}・{v.depth}回・重複{v.dedup?'除外':'あり'}</option>)}
        </select>}
      <button className="tag" aria-haspopup="dialog" disabled={!frame} onClick={()=>toggle(true)}>ガイド</button>
      <button className="tag" onClick={()=>{play(false);dialog.current?.showModal()}}>条件</button>
    </div>
    <section className="panel">
      {frame?<Diagram guide={{task,run,open,toggle,complete}} frame={frame} rows={data.rows} dedup={o.dedup} metric={preview} pause={()=>play(false)}
        onMetric={m=>{if(!busy){score(m);seek(pos,run,m)}}}/>:<p>最初の数式を作っています…</p>}
    </section>
    <div className="grid grid-cols-4 gap-1">
      <button className="tag" disabled={busy||!pos} onClick={()=>{play(false);seek(pos-1)}}>戻る</button>
      <button className="tag" disabled={!frame||ending} onClick={()=>{if(complete)seek(0);play(!playing)}}>{playing?'一時停止':complete?'再度再生':'再生'}</button>
      <button className="tag" disabled={busy||complete} onClick={()=>{play(false);seek(pos+1)}}>次へ</button>
      <button className="tag" disabled={busy} onClick={()=>{
        play(false);wait(true);end(true)
        worker.current?.postMessage({metric,simple,run:0})
      }}>{ending?'計算中':'結果へ'}</button>
    </div>
    <dialog ref={dialog} className="p-5" aria-label="探索条件">
      <div className="flex justify-between items-center"><h2>{name} ・ {pos+1}手目</h2><button className="tag" onClick={()=>dialog.current?.close()}>閉じる</button></div>
      <p className="my-3">{data.name} ・ 最大{o.depth}回 ・ {o.dfs?'深さ':'幅'}優先 ・ {o.fast?'高速':'全探索'} ・ 重複{o.dedup?'除外':'判定なし'}</p>
      <label>再生間隔 {delay}ms<input type="range" min={100} max={1500} step={100} value={delay} onChange={e=>speed(+e.target.value)}/></label>
      <p className="muted">各条件の先頭1,000候補まで観察できます。集計の切替は観察用です。「結果へ」で残りを計算し、課題の{label(metric)}で採点します。</p>
    </dialog>
  </div>
}
