import {useEffect,useState} from 'react'
import {Back} from './Back'
import {Explorer} from './Explorer'
import {cleanup,copyData,favorite,library,removeLogs,setLimit,snapshot,type Run} from './library'
import type {Dataset} from './dataset'
import type {Candidate,Metric} from './search'

const label=(m:Metric)=>m==='accuracy'?'正答率':m.toUpperCase()
function value(r:Candidate['test'],m:Metric){
  if(!r||!Number.isFinite(r[m]))return '—'
  const pct=m==='accuracy'||m==='mape'
  return (r[m]*(pct?100:1)).toLocaleString('ja-JP',{maximumFractionDigits:3})+(pct?'%':'')
}
export function History({settings=false}:{settings?:boolean}){
  const [state,set]=useState<Awaited<ReturnType<typeof library>>>()
  const [notice,say]=useState(''),[limit,input]=useState('100'),[only,filter]=useState(false)
  const [replay,play]=useState<{d:Dataset;run:Run}>()
  const [page,turn]=useState(0)
  async function refresh(action?:()=>Promise<unknown>,msg=''){
    try{
      await action?.()
      const m=await library()
      set(m);input(String(m.limit));say(msg)
    }catch{say('端末の保存先を確認し、もう一度お試しください。')}
  }
  useEffect(()=>{void refresh()},[])
  if(replay)return <Explorer replay={replay} back={()=>{play(undefined);void refresh()}}/>
  if(!state)return <p>{notice||'履歴を読み込んでいます…'}</p>
  const {logs,sizes,bytes}=state
  const favorites=logs.filter(h=>h.favorite)
  const shown=only?favorites:logs
  const start=Math.min(page*15,Math.max(0,Math.floor((shown.length-1)/15)*15))
  const total=logs.length-favorites.length
  const stats=<p className="muted">履歴 {logs.length}件 ・ お気に入り {favorites.length}件 ・ データ {Object.keys(sizes).length}版 ・ 約{(bytes/1024).toLocaleString('ja-JP',{maximumFractionDigits:1})} KB</p>
  const bulk=<button className="keyword" disabled={!total} onClick={()=>{if(confirm('お気に入り以外の履歴 '+total+'件を削除しますか？ 参照のなくなる旧版も削除されます。'))void refresh(()=>removeLogs(),'通常履歴を削除しました')}}>お気に入り以外を一括削除</button>
  const message=notice&&<p className="chapter-label" role="status">{notice}</p>
  if(settings)return <div className="grid gap-3">
    <h2>実験履歴とデータ</h2>{stats}
    <p>通常履歴は古い順に整理します。お気に入りは上限に含みません。容量は実験とデータセットの概算です。</p>
    <div className="flex items-center gap-2 flex-wrap"><label>保存上限 <input className="border rounded p-2 w-24" type="number" min="1" value={limit} onChange={e=>input(e.target.value)}/> 件</label>
    <button className="tag" disabled={!Number.isSafeInteger(+limit)||+limit<1} onClick={()=>{
      if(+limit<total&&!confirm('古い通常履歴を'+(total-Number(limit))+'件削除しますか？ 参照のなくなる旧版も削除されます。'))return
      void refresh(()=>setLimit(+limit),'保存上限を変更しました')
    }}>上限を適用</button></div>
    <a className="keyword" href="#lab/history">実験履歴を開く</a>
    <button className="keyword" onClick={()=>refresh(cleanup,'最新版と参照中の版を残して整理しました')}>不要なデータ版を整理</button>
    {bulk}{message}
  </div>
  return <div className="reading">
    <Back href="#lab">AI実験室</Back><h1>実験履歴</h1>{stats}
    <div className="flex gap-3 items-center my-3 flex-wrap"><label><input type="checkbox" checked={only} onChange={e=>{filter(e.target.checked);turn(0)}}/> お気に入りのみ</label><a className="keyword" href="#settings">上限 {state.limit}件・設定</a></div>
    {message}{!shown.length&&<p>該当する履歴はありません。</p>}
    {shown.slice(start,start+15).map(h=><details key={h.id} className="panel p-3 mb-2 break-words">
      <summary>{h.favorite?'★ ':''}{h.task&&h.task+(h.variant?' アレンジ':' 標準')+' ・ '}{h.task&&h.name.startsWith(h.task+'・')?h.name.slice(h.task.length+1):h.name} v{h.ref.split(':').at(-1)}<br/><small>{new Date(h.date).toLocaleString('ja-JP')} ・ {label(h.metric)}</small></summary>
      <div className="flex flex-wrap gap-2 my-3">
        <button className="tag" onClick={()=>{if(h.favorite&&total>=state.limit&&!confirm('解除すると古い通常履歴が1件削除されます。続けますか？'))return;void refresh(()=>favorite(h.id))}}>{h.favorite?'★ 解除':'☆ お気に入り'}</button>
        <button className="tag" onClick={async()=>{try{play({d:await snapshot(h.ref),run:h});window.scrollTo(0,0)}catch{say('データを読み込めません')}}}>再実行</button>
        <button className="tag" onClick={()=>refresh(async()=>copyData(await snapshot(h.ref),h.name+'（復元 v'+h.ref.split(':').at(-1)+'）'),'データセット管理に新しいコピーを保存しました')}>複製して復元</button>
        <button className="keyword" onClick={()=>{if(confirm('この履歴を削除しますか？ 他から参照されていない旧版も削除されます。'))void refresh(()=>removeLogs(h.id))}}>削除</button>
      </div>
      <a className="keyword" href="#lab/data">データセット管理へ</a>
      <p className="muted">{h.engine} ・ {h.basis==='test'?'テスト':h.basis==='validation'?'検証':'訓練'}順 {h.simple?'・短い式優先':''}</p>
      {h.engine==='旧版'&&<p>旧履歴の行と探索条件を使用します。生成条件は同じデータの設定または初期値です。</p>}
      {h.summary.map((r,i)=>{
        const o=h.settings[i]
        return <section className="explorer my-3" key={i}>
          <h3>{o.depth}回 ・ {o.dfs?'深さ':'幅'}優先 ・ {o.dedup?'重複除外':'除外なし'} ・ {o.fast?'高速':'全探索'}</h3>
          <p>{r.calls.toLocaleString()}計算 ・ {r.ms.toFixed(2)} ms ・ 首位 {r.ties}式</p>
          <div className="rankrow muted"><span>上位式</span><span>訓練</span><span>検証</span><span>テスト</span></div>
          {(r.top??(r.best?[r.best]:[])).map(t=><div className="rankrow" key={t.formula}><b>{t.formula}</b><span>{value(t,h.metric)}</span><span>{value(t.validation,h.metric)}</span><span>{value(t.test,h.metric)}</span></div>)}
        </section>
      })}
    </details>)}
    {shown.length>15&&<div className="flex justify-between"><button disabled={!start} onClick={()=>turn(start/15-1)}>前へ</button>{start/15+1} / {Math.ceil(shown.length/15)}<button disabled={start+15>=shown.length} onClick={()=>turn(start/15+1)}>次へ</button></div>}
    {bulk}
  </div>
}
