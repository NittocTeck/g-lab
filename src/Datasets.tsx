import {useState,useRef,useEffect,type ReactNode} from 'react'
import {datasets,removeData,saveData} from './library'
import {Calculator, ChevronLeft, MoreHorizontal, X, Plus} from 'lucide-react'
import {Back} from './Back'
import {allocation,distribution,part,validationLeaks,defaults,generate,readFile,split,check,leakage,validate,type Dataset,type Config,type Row} from './dataset'
import './dataset.css'

const blank=():Dataset=>({id:crypto.randomUUID(),name:'新しいデータセット',config:{...defaults},rows:[]})
const tips:Record<string,string>={'小数':'丸め方法を変更','ゼロ除算':'分母の範囲を変更','負数の平方根':'根号の中を0以上に','範囲外':'数値を小さく','重複':'範囲を広げる'}
const message=(e:unknown)=>e instanceof SyntaxError?'JSON形式を確認してください':String((e as Error).message)
function Sheet({title,close,children}:{title:string;close:()=>void;children:ReactNode}){
  const ref=useRef<HTMLDialogElement>(null)
  useEffect(()=>{ref.current?.showModal()},[])
  return <dialog className="ds-sheet" ref={ref} onCancel={close} aria-label={title}>
    <div className="flex justify-between items-center mb-3"><h2>{title}</h2><button aria-label="閉じる" onClick={close}><X/></button></div>
    {children}
  </dialog>
}
export function Datasets(){
  const [list,update]=useState<Dataset[]>([])
  const [draft,edit]=useState<Dataset>()
  const [error,report]=useState('')
  function refresh(){datasets().then(update).catch(()=>report('保存先が利用できません'))}
  useEffect(refresh,[])
  if(draft)return <Editor key={draft.id} initial={draft} leave={()=>{edit(undefined);refresh()}}/>
  return <div className="reading datasets">
    <Back href="#lab">AI実験室</Back><h1>データセット</h1>
    <div className="flex gap-2 my-4 flex-wrap">
      <button className="primary" onClick={()=>edit(blank())}><Plus size={18}/>新規作成</button>
      <button className="secondary" onClick={()=>edit({...blank(), name:'足し算の法則',rows:[1,2,3,4,5,6].map(a=>({a,b:a,answer:a+a,test:false})).concat([{a:3,b:5,answer:8,test:true}])})}>サンプルを試す</button>
    </div>
    <p className="muted mb-4">新規作成から手入力・自動生成・CSV／JSONの読み込みができます。</p>
    {error&&<p role="alert">{error}</p>}
    <h2>保存したデータ（{list.length}）</h2>
    {list.map(d=><div className="panel mt-3 p-4 flex gap-3 items-center" key={d.id}>
      <button className="grow text-left min-w-0" onClick={()=>edit(d)}><strong className="block truncate">{d.name}</strong>
        <span className="muted">v{d.version??1} ・ {d.rows.length}件 ・ {d.config.experiment?'実験':'通常'}</span></button>
      <button className="tag" onClick={()=>edit({...d,version:undefined,id:crypto.randomUUID(),name:d.name+' のコピー'})}>複製</button>
      <button onClick={async()=>{if(confirm(d.name+' を一覧から削除しますか？ 履歴で使用中の版は残ります。'))try{await removeData(d);refresh()}catch{report('削除できません')}}}>削除</button>
    </div>)}
  </div>
}
type Result=ReturnType<typeof generate>
function Editor({initial,leave}:{initial:Dataset;leave:()=>void}){
  const [name,title]=useState(initial.name)
  const [rows,replace]=useState(initial.rows)
  const [c,configure]=useState<Config>(initial.config)
  const [tab,show]=useState('データ')
  const [filter,select]=useState('全件')
  const [page,turn]=useState(0)
  const [modal,open]=useState('')
  const [index,choose]=useState(-1)
  const [notice,say]=useState('')
  const [result,preview]=useState<Result>()
  const [busy,count]=useState<number>()
  const worker=useRef<Worker|null>(null)
  const input=useRef<HTMLInputElement>(null)
  const formula=useRef<HTMLInputElement>(null)
  const file=useRef<HTMLInputElement>(null)
  const [cursor,move]=useState(0)
  const [meta,remember]=useState<Config>(initial.config)
  const [pending,setPending]=useState(false)
  const dirty=rows!==initial.rows||name!==initial.name||c!==initial.config
  useEffect(()=>()=>worker.current?.terminate(),[])
  useEffect(()=>{
    function guard(e:BeforeUnloadEvent){if(dirty)e.preventDefault()}
    window.addEventListener('beforeunload',guard)
    return ()=>window.removeEventListener('beforeunload',guard)
  },[dirty])
  function patch(values:Partial<Config>){
    if('train' in values||'validation' in values)setPending(true)
    configure({...c,...values})
  }
  function numeric(k:keyof Config,label:string){
    const v=Number(c[k])
    return <label>{label}<input type="number" value={Number.isNaN(v)?'':v} onChange={e=>patch({[k]:e.target.valueAsNumber})}/></label>
  }
  function options(k:'pattern'|'rounding',label:string,items:string[]){
    return <label>{label}<select value={c[k]} onChange={e=>patch({[k]:e.target.value})}>{items.map(v=><option key={v}>{v}</option>)}</select></label>
  }
  const test=rows.filter(r=>r.test).length
  const leaks=leakage(rows)
  const valid=rows.filter(r=>r.validation).length
  const three=c.validation!==undefined
  const roles={train:'訓練',validation:'検証',test:'テスト'}
  const counts=allocation(tab==='生成'||!rows.length?c.count:rows.length,c)
  const v=c.validation??0
  const ratios=<div className="ds-ratios">
    <div className="flex gap-2">{['2分割','3分割'].map((label,i)=><button key={label} className="tag grow" aria-pressed={three===!!i} onClick={()=>{if(three!==!!i)patch(i?{train:60,validation:20}:{train:80,validation:undefined})}}>{label}</button>)}</div>
    {[c.train,v,100-c.train-v].map((pct,i)=>i===1&&!three?null:<label key={i}>
      <span>{['訓練','検証','テスト'][i]} {pct}%</span>
      <input aria-label={['訓練','検証','テスト'][i]+'の割合'} type="range" min={0} max={100} value={pct} onChange={e=>{
        const x=+e.target.value
        if(i===1)patch({validation:x,train:Math.min(c.train,100-x)})
        else{
          const validation=three?Math.min(v,100-x):undefined
          patch({validation,train:i===0?x:100-x-(validation??0)})
        }
      }}/>
      <span>{Number.isFinite(counts[i])?counts[i]:'—'}件</span>
    </label>)}
    <p className="muted">合計100% ・ {tab==='生成'||!rows.length?'生成予定数での目安':'適用後の件数'}{!counts[0]?'（訓練0件では探索不可）':''}</p>
  </div>
  const filtered=rows.map((r,i)=>({r,i})).filter(({r})=>filter==='全件'||roles[part(r)]===filter)
  const last=Math.max(0,Math.ceil(filtered.length/50)-1), current=Math.min(last,page)
  const data={name:name.trim(),id:initial.id,config:c,rows}
  function accept(next:Row[]){
    setPending(false);replace(next);turn(0);select('全件');show('データ');open('');say('変更を反映しました。保存で確定します。')
  }
  function stop(){worker.current?.terminate();worker.current=null;count(undefined)}
  function run(){
    say('');preview(undefined);remember(c)
    const w=new Worker(new URL('./generate.worker.ts',import.meta.url),{type:'module'})
    worker.current=w;count(0)
    w.postMessage(c)
    w.onerror=()=>{stop();say('生成処理を開始できません')}
    w.onmessage=({data})=>{
      if(w!==worker.current)return
      if(data.attempts!==undefined){count(data.attempts);return}
      stop()
      if(data.error)say(data.error)
      else{preview(data.result);open('生成結果')}
    }
  }
  async function save(keep=false){
    try{
      if(!data.name)throw Error('名前を入力してください')
      if(pending&&rows.length&&!keep){show('分割');say('割合が未適用です。自動分割を適用するか、今の用途のまま保存してください。');return}
      if(!three&&valid)throw Error('検証データが残っています。分割タブで自動分割を適用してください')
      validate(c);check(rows,c.experiment)
      await saveData({...data,version:initial.version});leave()
    }catch(e){say(message(e))}
  }
  function download(csv:boolean){
    const text=csv?['A,B,answer,split',...rows.map(r=>[r.a,r.b,r.answer,part(r)].join(','))].join('\r\n'):JSON.stringify(data)
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([text],{type:csv?'text/csv':'application/json'}))
    a.download=name+(csv?'.csv':'.json');a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),10000)
  }
  const row=rows[index]
  const close=()=>{open('');say('')}
  return <div className="reading datasets editor">
    <div className="flex gap-2 items-center">
      <button aria-label="一覧へ" onClick={()=>{if(!dirty||confirm('未保存の変更を破棄しますか？'))leave()}}><ChevronLeft/></button>
      <input aria-label="データセット名" className="font-bold min-w-0 grow" value={name} onChange={e=>title(e.target.value)}/>
      <button aria-label="入出力" onClick={()=>open('ファイル')}><MoreHorizontal/></button>
      <button className="tag" onClick={()=>save()}>保存</button>
    </div>
    <div className="appearance">{['データ','生成','分割'].map(t=><button key={t} aria-pressed={tab===t} onClick={()=>{show(t);say('')}}>{t}</button>)}</div>
    {!modal&&notice&&<p role="status">{notice}</p>}
    {busy!==undefined&&<div>計算中 {busy}回 <button className="tag" onClick={stop}>停止</button></div>}
    <fieldset disabled={busy!==undefined} className="panel ds-body">
      {tab==='データ'&&<>
        <div className="flex items-center justify-between">
          <select aria-label="表示対象" value={filter} onChange={e=>{select(e.target.value);turn(0)}}>
            {['全件','訓練',...(three||valid?['検証']:[]),'テスト'].map((v,i)=><option key={v} value={v}>{v}（{[rows.length,rows.length-test-valid,...(three||valid?[valid]:[]),test][i]}）</option>)}
          </select>
          <button className="keyword" onClick={()=>open('ファイル')}>入出力</button>
          <button className="tag" onClick={()=>{choose(-1);say('');open('例題を追加')}}>＋ 追加</button>
        </div>
        {!rows.length&&<p className="my-8 text-center muted">「＋ 追加」で1件ずつ入力<br/>「生成」で数式からまとめて作成</p>}
        {!!validationLeaks(rows)&&<p>他の用途と重複する検証例が{validationLeaks(rows)}件あります</p>}
        {leaks>0&&<p>訓練と重複するテスト例が{leaks}件あります</p>}
        <div className="ds-line muted"><span>A</span><span>B</span><span>正解</span><span>用途</span></div>
        {filtered.slice(current*50,current*50+50).map(({r,i})=><button className="ds-line" key={i} onClick={()=>{choose(i);say('');open('例題を編集')}}>
          <span>{r.a}</span><span>{r.b}</span><span>{r.answer}</span><span className={r.test?'':'chapter-label'}>{roles[part(r)]}</span>
        </button>)}
        {last>0&&<div className="ds-pages"><button disabled={!current} onClick={()=>turn(current-1)}>前へ</button>{current+1}/{last+1}<button disabled={current===last} onClick={()=>turn(current+1)}>次へ</button></div>}
      </>}
      {tab==='生成'&&<>
        <div className="flex items-end gap-2">
          <label className="grow min-w-0">正解の数式<input ref={formula} value={c.formula} onChange={e=>patch({formula:e.target.value})}/></label>
          <button aria-label="電卓" className="tag" onClick={()=>{move(formula.current?.selectionStart||c.formula.length);open('電卓')}}><Calculator/></button>
        </div>
        <div className="ds-grid">
          {numeric('low','A 最小')}{numeric('high','A 最大')}{numeric('from','B 最小')}{numeric('to','B 最大')}
          {numeric('count','件数（最大1万）')}{numeric('seed','乱数シード')}
          {options('pattern','生成方法',['ランダム','連番','同一値','全組み合わせ'])}
          {options('rounding','小数の処理',['除外','四捨五入','切り上げ','切り捨て'])}
        </div>
        <details><summary>{three?'3分割':'2分割'} ・ 訓練 {c.train}% {three?'検証 '+v+'% ':''}テスト {100-c.train-v}%　変更</summary>{ratios}</details>
        <details><summary>ノイズ・ずれ幅（{c.noise}%）</summary>
          <p className="muted">全データに指定確率で整数を加算します。</p>
          <div className="ds-grid">{numeric('noise','確率 %')}{numeric('min','最小')}{numeric('max','最大')}</div>
        </details>
        <button className="primary w-full mt-3" onClick={run}>生成して確認</button>
      </>}
      {tab==='分割'&&<>
        <div className="appearance">{['通常','実験'].map((t,i)=><button key={t} aria-pressed={c.experiment===!!i} onClick={()=>patch({experiment:!!i})}>{t}</button>)}</div>
        {!!rows.length&&<p className="muted">現在　{distribution(rows,three)}</p>}
        {!!test&&<p className="my-3">訓練と重複するテスト例　{leaks}件（{test?Math.round(leaks/test*100):0}%）</p>}
        {ratios}
        <p className="muted">訓練で学習、検証で式を選び、テストで最終確認。{!!rows.length&&"割合変更後は「自動分割を適用」を押してください。"}</p>
        {c.experiment&&<><label className="slider">訓練例で置き換える割合 {c.overlap}%<input type="range" value={c.overlap} onChange={e=>patch({overlap:+e.target.value})}/></label>
          <p className="muted">テスト例の一部が上書きされます。比較には一覧で複製してから使ってね。</p></>}
        {numeric('seed','乱数シード')}
        {!rows.length?<button className="primary w-full my-3" onClick={()=>show('生成')}>この割合で生成へ</button>:<button className="primary w-full my-3" onClick={()=>{try{accept(split(rows,c))}catch(e){say(message(e))}}}>自動分割を適用</button>}
        {pending&&!!rows.length&&(three||!valid)&&<button className="keyword mb-2" onClick={()=>save(true)}>今の用途のまま保存</button>}
        <p className="muted">手動で調整するには「データ」で行をタップし、用途を変更します。通常モードでは同じ入力を登録できません。</p>
      </>}
    </fieldset>
    {modal&&<Sheet title={modal} close={close}>
      {modal==='ファイル'?<>
        <p className="muted">CSVの先頭行は A,B,answer,split 。用途は train / validation / test。JSONは設定も含みます。読み込みは編集中の内容を置き換えます。</p>
        <input type="file" hidden ref={file} accept=".csv,.json" onChange={async e=>{
          const f=e.target.files?.[0];e.target.value=''
          if(!f)return
          try{
            if(f.size>5000000)throw Error('5MB以内で指定してください')
            const next=readFile(await f.text(),/\.csv$/i.test(f.name),data)
            configure(next.config);title(next.name);accept(next.rows)
          }catch(e){say(message(e))}
        }}/>
        <button className="primary my-4 w-full" onClick={()=>file.current?.click()}>CSV / JSON を読み込む</button>
        <div className="flex gap-2">{['CSV','JSON'].map(t=><button key={t} disabled={!rows.length} className="tag" onClick={()=>download(t==='CSV')}>{t}を書き出す</button>)}</div>
      </>:modal==='電卓'?<>
        <input ref={input} readOnly aria-label="電卓の式" value={c.formula} onClick={e=>move(e.currentTarget.selectionStart??0)}/>
        <div className="ds-keys">{'A B ( ) ⌫ 7 8 9 ÷ C 4 5 6 × ^ 1 2 3 − √ 0 . ← → +'.split(' ').map(k=><button key={k} className="tag" onClick={()=>{
          const s=c.formula, v=k==='√'?'sqrt(':k
          let pos=cursor
          if(k==='C'){patch({formula:''});pos=0}
          else if(k==='←'||k==='→')pos=Math.max(0,Math.min(s.length,pos+(k==='←'?-1:1)))
          else if(k==='⌫'){patch({formula:s.slice(0,Math.max(0,pos-1))+s.slice(pos)});pos=Math.max(0,pos-1)}
          else {patch({formula:s.slice(0,pos)+v+s.slice(pos)});pos+=v.length}
          move(pos);requestAnimationFrame(()=>{input.current?.focus();input.current?.setSelectionRange(pos,pos)})
        }}>{k}</button>)}</div><button className="primary w-full" onClick={close}>完了</button>
      </>:modal==='生成結果'&&result?<>
        <h3>{result.rows.length} / {meta.count} 件　{result.rows.length<meta.count?'件数不足':'生成完了'}</h3>
        <p>{distribution(result.rows,three)}</p>
        <p>試行 {result.attempts}回 ・ 除外 {result.attempts-result.rows.length}件</p>
        {result.rows.length<meta.count&&<p className="chapter-label">{result.attempts===meta.count*100?'試行上限です':'候補を使い切りました'}。範囲を広げるか件数を減らそう。</p>}
        {Object.entries(result.reasons).map(([reason,n])=><p key={reason}>{reason} {n}件 → {tips[reason]}</p>)}
        {!!result.samples.length&&<details><summary>除外例（先頭20件まで）</summary>{result.samples.map((v,i)=><div key={i}>{v}</div>)}</details>}
        <div className="my-3">{result.rows.slice(0,3).map((r,i)=><p key={i}>A {r.a}　B {r.b}　→　{r.answer}</p>)}</div>
        <p className="muted">反映すると現在の表を置き換えます。保存は次の画面で行います。</p>
        <button className="primary my-3 w-full" disabled={!result.rows.length} onClick={()=>accept(result.rows)}>この{result.rows.length}件を反映</button>
        <div className="flex gap-3"><button className="tag" onClick={close}>条件変更</button><button className="tag" onClick={()=>{close();run()}}>再生成（同じシード）</button></div>
      </>:<form onSubmit={e=>{
        e.preventDefault()
        const f=new FormData(e.currentTarget)
        const r={a:Number(f.get('a')),b:Number(f.get('b')),answer:Number(f.get('answer')),test:f.get('part')==='test',validation:f.get('part')==='validation'}
        const next=rows.slice();next[index<0?next.length:index]=r
        try{check(next,c.experiment);replace(next);close()}catch(e){say(message(e))}
      }}>
        <div className="ds-grid">{(['a','b','answer'] as const).map((k,i)=><label key={k}>{['A','B','正解'][i]}<input required name={k} type="number" defaultValue={row?.[k]}/></label>)}
          <label>用途<select name="part" defaultValue={row?part(row):filter==='テスト'?'test':filter==='検証'?'validation':'train'}><option value="train">訓練</option>{(three||valid>0)&&<option value="validation">検証</option>}<option value="test">テスト</option></select></label>
        </div>
        <button className="primary">反映</button>
        {row&&<button type="button" className="ml-6" onClick={()=>{replace(rows.filter((_,i)=>i!==index));close()}}>行を削除</button>}
      </form>}
      {notice&&<p role="status">{notice}</p>}
    </Sheet>}
  </div>
}
