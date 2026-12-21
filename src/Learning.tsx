import {Linked} from './Terms'
import { ArrowRight, Check, ChevronRight, CircleCheck, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { course } from './course'
import { Back } from './Back'
import type { Progress } from './progress'

export function CourseList({ progress }: {progress: Progress}) {
  return <div className="reading">
    <Back />
    <h1>学習コース</h1>
    <p className="intro">G検定 基礎コース　全{course.length}章のうち {progress.completed.length} 章修了</p>
    <div className="grid gap-3">
      {course.map(({ title, summary }, i) => <a key={title} href={'#learn/' + (i+1)} className="row panel">
        <span className="chapter-label">第{i+1}章</span>
        <div className="grow"><h3>{title}</h3><p className="muted mt-1">{summary}</p></div>
        {progress.completed.includes(i) && <span className="text-teal-700 text-sm"><CircleCheck size={19} />修了</span>}
        <ChevronRight />
      </a>)}
    </div>
  </div>
}

export function Lesson({ index, finished, complete }: {index: number; finished: boolean; complete: () => void}) {
  const lesson = course[index]
  return <div className="reading">
    <Back href="#learn">学習コース</Back>
    <article className="panel paper">
      <div className="chapter-label mb-3">第{index+1}章　{finished && '修了済み'}</div>
      <h1>{lesson.title}</h1>
      {index===0&&<a className="primary mt-3" href="#learn/calculator">体験　電卓はAIなのか？ <ArrowRight size={17}/></a>}
      {index===0&&<a className="secondary mt-3" href="#learn/compare">4台の電卓を比べる</a>}
      {index===1&&<a className="primary mt-3" href="#learn/clustering">本編　点の分け方を考えよう <ArrowRight size={17}/></a>}
      {index===1&&<a className="secondary mt-3" href="#learn/town">応用編　コンビニを出店しよう</a>}
      {index===1&&<a className="secondary mt-3" href="#lab/ai-004">強化学習　配達ロボットを育てよう</a>}
      {[0,1,6].includes(index)&&<a className="secondary mt-3" href={"#lab/tasks/"+(index===0?1:index===1?2:5)}>AI-001 で実験する</a>}
      {lesson.sections.map(([heading, text]) => <section key={heading} className="mt-7">
        <h2>{heading}</h2><p className="mt-2 leading-loose"><Linked>{text}</Linked></p>
      </section>)}
      <div className="mt-8 flex flex-wrap gap-3">
        <a href={'#quiz/' + (index+1)} className="primary" onClick={complete}>確認問題に進む<ArrowRight size={19}/></a>
        <a href="#learn" className="secondary" onClick={complete}><Check size={18}/>修了して一覧へ</a>
      </div>
    </article>
    <p className="muted mt-3">どちらを選んでもこの章は修了になります。</p>
  </div>
}

const questions = course.flatMap(({questions}, chapter) => questions.map(q => ({...q, chapter})))

export function Practice() {
  return <div className="reading">
    <Back />
    <h1>問題演習</h1>
    <p className="intro">G-Labオリジナルの四択問題です。解答するとすぐに解説を読めます。</p>
    <a className="primary" href="#quiz/all">総合演習に挑戦（全{questions.length}問）<ArrowRight size={19}/></a>
    <h2 className="mt-8 mb-4">章を選んで練習</h2>
    <div className="panel divide-y divide-slate-100">
      {course.map(({ title, questions }, i) => <a key={title} href={'#quiz/' + (i+1)} className="row">
        <span className="grow">{i+1}. {title}</span><span className="muted">{questions.length}問</span><ChevronRight />
      </a>)}
    </div>
  </div>
}

export function Quiz({ chapter, answer }: {chapter?: number; answer: (chapter: number, correct: boolean, id: string) => void}) {
  const bank = questions.filter(q => chapter === undefined || q.chapter === chapter)
  const [index, setIndex] = useState(0)
  const [responses, setResponses] = useState<number[]>([])
  const current = bank[index]
  const selection = responses[index]

  function choose(option: number) {
    if (selection !== undefined) return
    setResponses([...responses, option])
    answer(current.chapter, option === current.correct, current.id)
  }

  return <div className="reading">
    <Back href="#quiz">問題演習</Back>
    <section className="panel paper" aria-live="polite">
      {current ? <>
        <div className="chapter-label">第{current.chapter+1}章　問題 {index+1} / {bank.length}</div>
        <h2 className="my-5">{current.prompt}</h2>
        <div className="grid gap-3">
          {current.choices.map((option, n) => <button key={n} disabled={selection !== undefined}
            className={'choice ' + (selection === undefined ? '' : n === current.correct ? 'correct' : selection === n ? 'wrong' : '')}
            onClick={() => choose(n)}>{'ABCD'[n]}.　{option}{selection === n && '（選択）'}</button>)}
        </div>
        {selection !== undefined && <>
          <div className="my-6 leading-relaxed">
            <h3>{selection === current.correct ? '正解！' : '不正解　正解は ' + 'ABCD'[current.correct]}</h3>
            <p className="mt-2"><Linked>{current.explanation}</Linked></p>
          </div>
          <button className="primary" onClick={() => { setIndex(index+1); window.scrollTo(0,0) }}>
            {index + 1 === bank.length ? '結果を見る' : '次の問題'}<ArrowRight size={18}/>
          </button>
        </>}
      </> : <>
        <h1>演習結果</h1>
        <p className="text-xl mt-4">{bank.length}問中 {responses.filter((n,i) => n === bank[i].correct).length}問正解</p>
        <div className="flex gap-3 flex-wrap mt-7">
          <a className="primary" href={chapter !== undefined && course[chapter+1] ? '#learn/' + (chapter+2) : '#home'}>
            {chapter !== undefined && course[chapter+1] ? '次の章へ' : 'ホームへ'}<ArrowRight size={19}/></a>
          <button className="secondary" onClick={() => { setIndex(0); setResponses([]) }}><RotateCcw size={18}/>もう一度</button>
        </div>
      </>}
    </section>
  </div>
}

export function Lab() {
  const [weight, setWeight] = useState(2)
  const [threshold, setThreshold] = useState(4)
  const sum = 2 * weight + 1
  const active = sum >= threshold
  return <div className="reading">
    <Back href="#lab">AI実験室</Back>
    <h1>単純パーセプトロン</h1>
    <section className="panel paper">
      <h2>どこで判定が変わる？</h2>
      <p className="mt-3 leading-relaxed"><Linked>入力を 2 と 1 に固定します。最初の入力の重みを調整して、合計がしきい値以上になると出力が 1 になることを確かめましょう。</Linked></p>
      <div className={'simulation ' + (active ? 'active' : '')} aria-live="polite">
        <div>2 × ({weight}) ＋ 1 × 1 ＝ {sum}</div>
        <strong>{sum} {active ? '≥' : '＜'} {threshold}　→　出力 {Number(active)}</strong>
      </div>
      <label className="slider">重み　{weight}
        <input type="range" min="-3" max="3" value={weight} onChange={e => setWeight(+e.target.value)}/>
      </label>
      <label className="slider">しきい値　{threshold}
        <input type="range" min="-5" max="8" value={threshold} onChange={e => setThreshold(+e.target.value)}/>
      </label>
      <div className="flex gap-3 flex-wrap">
        <button className="secondary" onClick={() => { setWeight(2); setThreshold(4) }}><RotateCcw size={18} />初期値に戻す</button>
        <a className="secondary" href="#learn/3">第3章で学ぶ<ArrowRight size={18}/></a>
      </div>
    </section>
  </div>
}
