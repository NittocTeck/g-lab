import {useEffect,useRef,useState,type ReactNode} from 'react'
import {X} from 'lucide-react'
import {Linked} from './Terms'
import {DeliveryMap} from './DeliveryMap'
import {arrows,coord,defaults,directions,fmt,limit,methods,starts,tests,valid,
  type Board,type Experiment,type Settings,type Transition,type Run,type Score} from './delivery'

export function Sheet({title,close,children}:{title:string;close:()=>void;children:ReactNode}){
  const ref=useRef<HTMLDialogElement>(null)
  useEffect(()=>{ref.current?.showModal()},[])
  return <dialog className="delivery-sheet" aria-label={title} ref={ref} onClose={close}
    onClick={e=>{if(e.target!==ref.current)return
      const bounds=ref.current!.getBoundingClientRect()
      if(e.clientX<bounds.left||e.clientX>bounds.right||e.clientY<bounds.top||e.clientY>bounds.bottom)close()}}>
    <div className="d-line"><h2>{title}</h2><button className="secondary" onClick={close} aria-label="パネルを閉じる"><X size={18}/></button></div>
    {children}
  </dialog>
}
export function Choices({labels,value,change}:{labels:string[];value:number;change:(i:number)=>void}){
  return <div className="d-segment">{labels.map((text,i)=>
    <button type="button" key={text} aria-pressed={i===value} onClick={()=>change(i)}>{text}</button>)}</div>
}
export function Variant({id,set}:{id:number;set:(id:number)=>void}){
  return <>
    <b>学習方法</b><Choices labels={methods} value={Math.floor(id/2)} change={v=>set(v*2+id%2)}/>
    <p><Linked>Q学習は次のマスの最大Q値を使う方策オフ型。SARSAは実際に選んだ次の行動のQ値を使う方策オン型だよ。</Linked></p>
    <b>Q値の初期設定</b><Choices labels={starts} value={id%2} change={v=>set(id-id%2+v)}/>
    <p>同じ街で4通りを並行して学習。切り替えても、それぞれの続きから試せるよ。</p>
  </>
}
export function Conditions({cfg,apply,speed,setSpeed}:{cfg:Settings;apply:(cfg:Settings)=>void;speed:number;setSpeed:(n:number)=>void}){
  const [draft,set]=useState(cfg)
  const [confirm,ask]=useState(false)
  const input=(key:Exclude<keyof Settings,'map'>,label:string,min=0,max=1,step=.01)=>
    <label className="d-input"><span>{label}</span><input aria-label={label} type="number" required min={min} max={max} step={step}
      inputMode={step===1?'numeric':'decimal'} value={Number.isNaN(draft[key])?'':draft[key]}
      onChange={e=>{set({...draft,[key]:e.target.valueAsNumber});ask(false)}}/></label>
  return <form onSubmit={e=>{e.preventDefault();if(valid(draft)){if(confirm)apply(draft);else ask(true)}}}>
    <b>再生間隔</b>
    <Choices labels={['ゆっくり','標準','速い']} value={speed} change={setSpeed}/>
    <p>再生間隔だけなら、変更して閉じると反映されるよ。</p>
    <b>新しい実験の条件</b>
    <Choices labels={['配達の街','崖沿いの道']} value={draft.map==='town'?0:1}
      change={i=>{set({...draft,map:i?'cliff':'town'});ask(false)}}/>
    {input('interval','評価間隔（回）',1,limit,1)}
    {input('seed','乱数シード',0,999999,1)}
    {input('gamma','割引率 γ')}
    <details><summary>探索率と学習率を調整</summary>
      {input('epsilon','最初の探索率 ε',.01)}
      {input('epsilonMin','探索率の下限',.01)}
      {input('decay','下限までの配達回数',1,limit,1)}
      {input('alpha','最初の学習率 α',.01)}
      {input('alphaMin','学習率の下限',.01)}
      <p><Linked>探索率は配達ごとに、学習率はそのマスで同じ方向を選ぶたびに下がるよ。下限を初期値と同じにすると固定できるよ。</Linked></p>
    </details>
    <p><Linked>初期値のランダム設定は0以上1未満。乱数シードをそろえると同じ実験を再現できるよ。</Linked></p>
    <button className="keyword" type="button" onClick={()=>{set(defaults);ask(false)}}>初期設定に戻す</button>
    {!valid(draft)&&<p role="alert">入力範囲と、下限が初期値以下になっているか確認してね。</p>}
    {confirm&&<p role="alert">今の街の4通りのQテーブルと成績を消して、最初から学習します。</p>}
    <button type="submit" className="primary" disabled={!valid(draft)}>{confirm?'記録を消して開始':'この条件でやり直す'}</button>
  </form>
}
export function Update({t,id,gamma,board,q}:{t:Transition;id:number;gamma:number;board:Board;q:number[]}){
  const sarsa=id>=2
  return <>
    <b>{t.round}回目・{t.step}歩目　{coord(t.s)} {arrows[t.a]} {coord(t.to)}</b>
    <p><Linked>{'探索率 ε は '+fmt(t.epsilon*100)+'%。'+(t.explore?'今回は探索。通れる方向からランダムに選んだよ。':'今回は活用。最大のQ値を選んだよ。同点なら抽選するよ。')}</Linked></p>
    <section><b>① 今の報酬　{t.r} 点</b>
      <p>移動 −1{t.r===99?' ＋ 配達成功 100':t.r===-101?' − '+t.outcome+' 100':''}</p>
    </section>
    <section><b>② 次のマスの価値　{fmt(t.future)}</b>
      {t.next?<p><Linked>{sarsa?'SARSAは次に選んだ行動のQ値を使うよ。':'Q学習は次にどこへ進むかに関係なく、最大のQ値を使うよ。'}</Linked>次の行動は{directions[t.next.a]}（{t.next.explore?'探索':'活用'}）。</p>:<p>今回はここで終了。未来の価値は0だよ。</p>}
      {t.next&&<div className="d-options">{board.actions[t.to].map(a=>{
        const value=q[4*t.to+a]
        const used=sarsa?a===t.next!.a:value===t.future
        return <span key={a} className={used?'used':''}>{directions[a]} {fmt(value)}{used?' ✓':''}</span>
      })}</div>}
      <p><Linked>報酬 ＋ 割引率 γ × 次の価値</Linked></p>
      <strong>{t.r} ＋ {gamma} × {fmt(t.future)} ≈ {fmt(t.target)}</strong>
    </section>
    <section><b>③ {directions[t.a]}のQ値を更新</b>
      <p><Linked>{'このマスで'+directions[t.a]+'を選ぶのは'+t.visits+'回目。学習率 α は約'+fmt(t.alpha)+'。'}</Linked></p>
      <p>元の値 ＋ α ×（今回の評価 − 元の値）</p>
      <strong>{fmt(t.before)} ＋ {fmt(t.alpha)} ×（{fmt(t.target)} − {fmt(t.before)}）≈ {fmt(t.after)}</strong>
    </section>
    <small>表示だけ小数第3位までに丸めているよ。</small>
  </>
}
export function QTable({run,board,pick,inspect}:{run:Run;board:Board;pick:number;inspect:(s:number)=>void}){
  const ref=useRef<HTMLTableRowElement>(null)
  useEffect(()=>{
    const row=ref.current,viewport=row?.closest('.d-scroll')
    if(row&&viewport){
      const y=row.getBoundingClientRect().top-viewport.getBoundingClientRect().top
      if(y<36||y>viewport.clientHeight-40)viewport.scrollTop+=y-viewport.clientHeight/2
    }
  },[pick])
  return <div className="d-scroll">
    <table className="d-table d-q"><thead><tr>{['座標',...directions].map(d=><th key={d}>{d}</th>)}</tr></thead>
      <tbody>{board.actions.map((choices,i)=>choices.length>0&&
        <tr key={i} ref={pick===i?ref:null} className={pick===i?'selected':''} onClick={()=>inspect(i)}>
          <th><button>{coord(i)}</button></th>
          {directions.map((d,a)=><td key={d} className={run.last?.s===i&&run.last.a===a?'updated':''}>
            {choices.includes(a)?run.q[i*4+a].toFixed(1):'×'}</td>)}
        </tr>)}</tbody>
    </table>
  </div>
}
export function Cell({run,board,s}:{run:Run;board:Board;s:number}){
  return <>
    <p><Linked>このマスでどちらに進むとよさそう？ Q値が大きいほど、先々まで含めた報酬の見込みが高いよ。</Linked></p>
    <table className="d-table"><thead><tr><th>方向</th><th>Q値</th><th>選んだ回数</th></tr></thead>
      <tbody>{directions.map((d,a)=><tr key={d}><th>{arrows[a]} {d}</th>
        {board.actions[s].includes(a)?<><td>{fmt(run.q[4*s+a])}</td><td>{run.visits[4*s+a]} 回</td></>:<td colSpan={2}>通行不可</td>}
      </tr>)}</tbody>
    </table>
    <small>座標は（横, 縦）。左上が (1, 1) で、右と下に向かって増えるよ。</small>
  </>
}
const pct=(n:number,total:number)=>+(100*n/total).toFixed(1)+'%'
const rate=(score:Score)=>pct(score.optimal,score.n)
export function Comparison({exp,board,id,train}:{exp:Experiment;board:Board;id:number;train:()=>void}){
  const [byInit,choose]=useState(0)
  const [checkpoint,select]=useState<number>()
  const [route,show]=useState<number>()
  const ids=byInit?[id-id%2,id-id%2+1]:[id%2,id%2+2]
  const names=byInit?starts:methods
  const pair=ids.map(i=>exp.runs[i])
  const last=pair[0].reports.length-1
  const index=Math.min(last,checkpoint??last)
  const scores=pair.map(r=>r.reports[index])
  const history=pair[0].reports
  const n=pair[0].training.n
  const metrics:[string,(s:Score)=>string][]=[
    ['最短達成率',rate],['配達成功率',s=>pct(s.wins,s.n)],
    ['平均歩数',s=>fmt(s.steps/s.n)],['平均累積報酬',s=>fmt(s.total/s.n)]
  ]
  const [training,mode]=useState(0)
  return <>
    <Choices labels={['手法を比較','初期値を比較']} value={byInit} change={choose}/>
    <p>{byInit?methods[Math.floor(id/2)]+'で比較':'初期値は両方とも'+starts[id%2]}　最短 {board.shortest} 歩　シード {exp.settings.seed}</p>
    {!n?<p>同じ街と条件で4通りを学習するよ。まずは最初の評価まで進めよう。</p>:<>
      <table className="d-table"><thead><tr><th>学習 {n} 回</th>{names.map(name=><th key={name}>{name}</th>)}</tr></thead>
        <tbody><tr><th>初の最短配達</th>{pair.map((r,i)=><td key={i}>{r.first?r.first+'回目':'未発見'}</td>)}</tr></tbody>
      </table>
      <small>上は探索も含む学習中の記録。探索を止めたら、何回最短で届くかな？</small>
      <Choices labels={['評価の成績','学習中の成績']} value={training} change={mode}/>
      {!training&&last<0?<p>最初の評価は{exp.settings.interval}回後。学習中に偶然うまくいっても、同じ道を覚えたとは限らないよ。</p>:<>
        {!training&&<>
          <label className="d-input">評価時点<select value={index} onChange={e=>select(+e.target.value)}>
            {history.map((h,i)=><option key={h.round} value={i}>{h.round}回後</option>)}
          </select></label>
          <p>同じ街で学習を止めて{tests}回配達。探索率0％、Q値は固定。同点のときだけ抽選するよ。</p>
        </>}
        <table className="d-table"><thead><tr><th>{training?'全'+n+'回':'評価'+tests+'回'}</th>{names.map(name=><th key={name}>{name}</th>)}</tr></thead>
          <tbody>{metrics.map(([name,value])=><tr key={name}><th>{name}</th>{pair.map((r,i)=><td key={i}>{value(training?r.training:scores[i])}</td>)}</tr>)}</tbody>
        </table>
        <small>失敗も含む全配達の平均。最短達成率は、最短歩数で届けた割合だよ。</small>
        {!training&&<>
          <b>最短達成率の推移</b>
          <svg viewBox="0 0 320 98" className="d-chart" aria-label="評価ごとの最短達成率">
            {[0,50,100].map(v=><g key={v}><text x="0" y={83-v*.72}>{v}%</text><path d={'M36 '+(79-v*.72)+'H310'} stroke="var(--edge)"/></g>)}
            {pair.map((r,i)=>{
              const points=r.reports.map(h=>[36+274*h.round/history[last].round,79-h.optimal/h.n*72])
              return <g key={i} stroke={i?'#e58126':'var(--brand)'}><polyline points={points.map(p=>p.join(',')).join(' ')} fill="none" strokeWidth="3" strokeDasharray={i?'6 4':undefined}/>
                <circle cx={points[index][0]} cy={points[index][1]} r={i?3:5} fill={i?'#e58126':'var(--brand)'}/></g>
            })}
          </svg>
          <small>実線 {names[0]} ／ 破線 {names[1]}　横軸は学習回数</small>
          {exp.settings.map==='cliff'&&!byInit&&<p>崖のすぐ横で、探索中に下へ進んだら？ 2台の道順と、学習中の平均累積報酬を比べよう。</p>}
          <b>直近の評価経路（{history[last].round}回後の1例目）</b>
          <Choices labels={names} value={route??ids.indexOf(id)} change={show}/>
          {(()=>{
            const path=pair[route??ids.indexOf(id)].sample
            return <><DeliveryMap board={board} path={path} review/><p>{path.length-1}歩　{path.at(-1)===board.goal?'配達成功':'配達失敗'}</p></>
          })()}
        </>}
      </>}
    </>}
    {n<limit&&<button className="primary" onClick={train}>次の評価まで学習</button>}
  </>
}
