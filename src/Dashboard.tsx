import {ReflectionHistory} from "./ReflectionLesson"
import {
  ArrowRight, BookOpen, ChevronRight, CircleCheckBig, Flame, GraduationCap, Target,
} from 'lucide-react'
import { course } from './course'
import { Artwork } from './Artwork'
import { StudyIllustration } from './Mascot'
import { streak, totals, type Progress } from './progress'
import { Back } from './Back'

const menu = [
  ['learn', '学習コース', '章ごとに基礎から学ぶ'],
  ['quiz', '問題演習', 'クイズで理解度をチェック'],
  ['lab', 'AI実験室', '触ってAIの仕組みを体験'],
  ['terms', '用語集', '気になる用語を調べる'],
] as const

type Props = { progress: Progress }

function Metrics({ progress }: Props) {
  const { total, accuracy } = totals(progress)
  const stats = [
    [Flame, '連続学習', streak(progress.days), '日', 'orange'],
    [CircleCheckBig, '解答数', total, '問', 'blue'],
    [Target, '正答率', accuracy, '%', 'pink'],
    [BookOpen, '修了した章', progress.completed.length, '/ ' + course.length + ' 章', 'green'],
  ] as const
  return <dl className="panel metrics">
    {stats.map(([Icon, label, value, unit, color]) => <div key={label}>
      <dt><span className={'stat-icon ' + color}><Icon /></span>{label}</dt>
      <dd>{value}<small>{unit}</small></dd>
    </div>)}
  </dl>
}

export function Home({ progress, next }: Props & {next: number}) {
  const lesson = course[next]
  return <>
    <section className="hero">
      <div className="hero-copy">
        <div className="flex items-center gap-3 font-bold text-sm">
          <span className="badge"><GraduationCap size={19}/>G検定 基礎コース</span>
          <span>{lesson ? '第' + (next + 1) + '章' : '全章修了'}</span>
        </div>
        <h1>{lesson?.title ?? '基礎コース修了！'}</h1>
        <p>{lesson?.summary ?? '総合演習で、学んだ知識を確かめてみましょう。'}</p>
        <a className="primary" href={lesson ? '#learn/' + (next + 1) : '#quiz/all'}>
          {lesson ? (progress.completed.length ? '学習をつづける' : '学習をはじめる') : '総合演習に挑戦'}<ArrowRight size={20}/>
        </a>
      </div>
      <StudyIllustration />
    </section>
    <section className="dashboard-section">
      <div className="section-title">
        <h2>学習状況</h2>
        <a href="#records">詳しく見る<ChevronRight size={17}/></a>
      </div>
      <Metrics progress={progress} />
    </section>
    <section className="dashboard-section">
      <div className="section-title"><h2>学習メニュー</h2></div>
      <div className="menu">
        {menu.map(([key, title, summary]) => <a key={key} href={'#' + key} className={'panel menu-item ' + key}>
          <div className="picture"><Artwork name={key}/></div>
          <ChevronRight className="menu-arrow" size={21}/>
          <h3>{title}</h3>
          <p>{summary}</p>
        </a>)}
      </div>
    </section>
  </>
}

export function Records({ progress }: Props) {
  return <>
    <Back />
    <h1>学習記録</h1>
    <p className="intro">章を修了するか、問題に解答すると学習日として記録されます。累計 {progress.days.length} 日</p>
    <Metrics progress={progress} />
    <ReflectionHistory entries={progress.reflections}/>
    <div className="section-title mt-8"><h2>章別の記録</h2></div>
    <div className="panel divide-y divide-slate-100">
      {course.map(({title}, i) => {
        const { correct, total } = totals(progress, i)
        return <a key={title} href={'#learn/' + (i + 1)} className="row">
          <span className="grow">{i + 1}. {title}</span>
          <span className="muted">{progress.completed.includes(i) ? '修了' : '未修了'}</span>
          <span className="muted">{correct} / {total} 問正解</span><ChevronRight />
        </a>
      })}
    </div>
  </>
}
