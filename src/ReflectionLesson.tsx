import {useState} from 'react'
import {Back} from './Back'
import {previous} from './Calculator'
import {types,letters} from './calculatorData'
import {Linked} from './Terms'
import type {Reflection} from './progress'

const opinions=['AIだと思う','AIではないと思う','分からない']

function Answers({first,votes}:Pick<Reflection,'first'|'votes'>){
  return <div className="grid gap-3">
    <div className="panel p-4 grid gap-1">
      <h2>学習前のあなた</h2>
      {first.choice?<><b>{first.choice}</b>
        {first.note&&<p className="personal-text">{first.note}</p>}
        {first.main&&<p>一番の理由　{first.main}</p>}
        {first.selected.length>1&&<p className="muted">ほかの理由　{first.selected.filter(x=>x!==first.main).join('、')}</p>}
      </>:<p>この端末には最初の回答がありません。今の考えだけでも記録できるよ。</p>}
    </div>
    <div className="panel p-4 grid gap-2">
      <h2>4台を比べた後のあなた</h2>
      {types.map((name,i)=><p key={name} className="flex justify-between gap-1 text-sm"><span>{letters[i]}　{name}</span><b>{votes[i]}</b></p>)}
    </div>
  </div>
}

export function ReflectionHistory({entries}:{entries?:Reflection[]}){
  if(!entries?.length)return null
  return <section className="grid gap-3 mt-6">
    <h2>第1回の振り返り</h2>
    {entries.map(entry=><article key={entry.date} className="panel p-4 grid gap-2">
      <p className="muted">{new Date(entry.date).toLocaleString('ja-JP')}</p>
      <h3>私にとっての人工知能</h3>
      <p className="personal-text">{entry.definition}</p>
      <details><summary className="chapter-label cursor-pointer">学習前後の回答を見る</summary>
        <div className="mt-3"><Answers {...entry}/></div>
      </details>
    </article>)}
  </section>
}

export function ReflectionLesson({save}:{save:(value:Reflection)=>Promise<void>}){
  const [first]=useState(previous)
  const [votes,setVotes]=useState(()=>types.map(()=>''))
  const [stage,setStage]=useState(0)
  const [definition,write]=useState('')
  const [busy,setBusy]=useState(false)
  const [failed,setFailed]=useState(false)
  function go(n:number){setStage(n);window.scrollTo(0,0)}
  async function submit(){
    if(busy||!definition.trim())return
    setBusy(true)
    try{
      await save({date:Date.now(),first,votes,definition})
      go(4)
    }catch{setFailed(true)}finally{setBusy(false)}
  }
  return <div className="calc-lesson reading reflection">
    <div className="flex justify-between items-center"><Back href="#learn/1">第1章に戻る</Back><span className="chapter-label">第1回の振り返り</span></div>
    {stage===0&&<>
      <h1>電卓はAIなのか？</h1>
      <p>今の考えを4台それぞれについて選ぼう。正解・不正解はないよ。</p>
      {types.map((name,i)=><fieldset className="ballot" key={name}>
        <legend>{letters[i]}　{name}</legend>
        <div className="votes">{opinions.map(v=><button key={v} aria-pressed={votes[i]===v}
          onClick={()=>setVotes(votes.map((old,j)=>i===j?v:old))}>{v}</button>)}</div>
      </fieldset>)}
      <button className="primary" disabled={!votes.every(Boolean)} onClick={()=>go(1)}>最初の回答と比べる</button>
    </>}
    {stage===1&&<>
      <h1>どこにAIらしさを感じた？</h1>
      <Answers first={first} votes={votes}/>
      <p>知っている答えの数？　知識の使い方？　それとも、自分で法則を見つけること？</p>
    </>}
    {stage===2&&<>
      <h1>仕組みを知ったら？</h1>
      <p><Linked>人工知能の定義は研究者によっても違うよ。同じ答えを出す仕組みを比べてみよう。</Linked></p>
      <section className="panel p-4 grid gap-3">
        <p>Aは指定された計算を実行し、Bは記憶した答えを検索したね。</p>
        <p><Linked>Cは人が作ったルールを使ったね。単純な条件分岐だけでAIとは言い切れないけれど、推論を使うエキスパートシステムのように、学習しないAIもあるよ。</Linked></p>
        <p><Linked>Dは機械学習の例。人が用意した候補の中から、データに合う式を探したね。</Linked></p>
      </section>
      <p><Linked>知的に見えた処理も、仕組みを知ると普通のプログラムに感じることがある。これをAI効果と呼ぶよ。</Linked></p>
    </>}
    {stage===3&&<>
      <h1>あなたにとって、人工知能とは何ですか？</h1>
      <label>今の自分の言葉で書いてみよう。
        <textarea className="panel w-full p-3 mt-3" rows={5} value={definition} disabled={busy} onChange={e=>write(e.target.value)}/>
      </label>
      <p className="muted">学習前後の回答と一緒に、このブラウザの「学習記録」に保存します。サイトデータを消すと記録も消えます。</p>
      {failed&&<p role="alert">保存できませんでした。文章をコピーしてから、ブラウザの保存設定や空き容量を確認してください。</p>}
    </>}
    {stage>0&&stage<4&&<div className="flex gap-2">
      <button className="secondary" disabled={busy} onClick={()=>go(stage-1)}>戻る</button>
      {stage===3?<button className="primary grow" disabled={!definition.trim()||busy} onClick={submit}>{busy?'保存中…':'振り返りを保存'}</button>:
        <button className="primary grow" onClick={()=>go(stage+1)}>{stage===1?'G検定の視点で整理する':'自分の言葉でまとめる'}</button>}
    </div>}
    {stage===4&&<>
      <h1>第1回の振り返りを保存しました</h1>
      <div className="panel p-4"><h2>私にとっての人工知能</h2><p className="personal-text mt-2">{definition}</p></div>
      <p>全範囲を学び終えたときや、自分で生成AIを作ったときに、学習記録から読み返してみよう。</p>
      <a className="primary" href="#records">学習記録を見る</a>
      <a className="secondary" href="#learn/1">第1章の解説へ</a>
    </>}
  </div>
}
