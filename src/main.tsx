import {ClusterBasics} from './ClusterBasics'
import {ClusterLesson} from './ClusterLesson'
import {CompareLesson} from "./CompareLesson"
import {ReflectionLesson} from "./ReflectionLesson"
import {DiscoveryLesson} from "./DiscoveryLesson"
import {RuleLesson} from "./RuleLesson"
import {MemoryLesson} from './MemoryLesson'
import {CalculatorLesson} from './Calculator'
import {Tasks} from './Tasks'
import {History} from './History'
import {Guide, LabHome} from './Guide'
import {Explorer} from './Explorer'
import {Datasets} from './Datasets'
import { Glossary, TermProvider } from './Terms'
import { lazy, StrictMode, Suspense, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BookOpen, ClipboardCheck, FlaskConical, House, NotebookText, Settings } from 'lucide-react'
import { Avatar } from './Mascot'
import { Home, Records } from './Dashboard'
import { CourseList, Lesson, Practice, Quiz, Lab } from './Learning'
import { Preferences } from './Preferences'
import { course } from './course'
import { useProgress } from './progress'
import './style.css'

const Delivery = lazy(() => import('./Delivery'))

const navigation = [
  ['home', 'ホーム', House],
  ['learn', '学習コース', BookOpen],
  ['quiz', '問題演習', ClipboardCheck],
  ['lab', 'AI実験室', FlaskConical],
  ['terms', '用語集', NotebookText],
] as const

function currentRoute() {
  return location.hash.slice(1) || 'home'
}

function App() {
  const [route, setRoute] = useState(currentRoute)
  const { data, unsaved, record, next, saveReflection } = useProgress()
  const [view, id] = route.split('/')
  const chapter = Number(id) - 1

  useEffect(() => {
    function navigate() {
      setRoute(currentRoute())
      window.scrollTo(0, 0)
      document.querySelector('main')?.focus({preventScroll: true})
    }
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [])

  useEffect(() => {
    const title = navigation.find(([key]) => key === view)?.[1] ??
      (view === 'records' ? '学習記録' : view === 'settings' ? '設定' : 'ホーム')
    document.title = title + ' | G-Lab'
  }, [view])

  function content() {
    if (!data) return <p role="status">学習記録を読み込んでいます…</p>
    switch (view) {
      case 'learn':
        if(id==='clustering')return <ClusterBasics/>
        if(id==='town')return <ClusterLesson/>
        if(id==='compare')return <CompareLesson/>
        if(id==='reflection')return <ReflectionLesson save={saveReflection}/>
        if(id==='calculator-d')return <DiscoveryLesson/>
        if(id==='calculator-c')return <RuleLesson/>
        if(id==='calculator-b')return <MemoryLesson/>
        if(id==='calculator')return <CalculatorLesson/>
        return course[chapter]
          ? <Lesson index={chapter} finished={data.completed.includes(chapter)} complete={() => record({ chapter })} />
          : <CourseList progress={data} />
      case 'quiz':
        return id === 'all' || course[chapter]
          ? <Quiz key={route} chapter={id === 'all' ? undefined : chapter}
              answer={(index, correct, question) => record({ chapter: index, correct, question })} />
          : <Practice />
      case 'lab':
        if(id==='ai-004')return <Suspense fallback={<p role="status">配達の街を読み込んでいます…</p>}><Delivery/></Suspense>
        return id === 'tasks' ? <Tasks id={route.split('/')[2]} /> : id === 'history' ? <History /> : id === 'search' ? <Explorer /> : id === 'data' ? <Datasets /> : id === 'guide' ? <Guide /> : id === 'neuron' ? <Lab /> : <LabHome />
      case 'terms': return <Glossary />
      case 'records': return <Records progress={data} />
      case 'settings': return <Preferences unsaved={unsaved} />
      default: return <Home progress={data} next={next} />
    }
  }

  return <>
    <header>
      <div className="shell header-row">
        <a className="brand" href="#home"><img src="./flask.svg" alt=""/>G-Lab</a>
        <nav aria-label="メインメニュー">
          {navigation.map(([key, title, Icon]) => <a href={'#' + key} key={key}
            aria-current={key === view ? 'page' : undefined}><Icon />{title}</a>)}
        </nav>
        <div className="toolbar">
          <a aria-label="設定" href="#settings" aria-current={view === 'settings' ? 'page' : undefined}><Settings /></a>
          <a aria-label="学習記録" className="avatar" href="#records"><Avatar /></a>
        </div>
      </div>
    </header>
    <main className="shell" tabIndex={-1}>
      {unsaved && <p role="alert" className="mb-5 text-orange-900">学習記録を保存できません。ブラウザのストレージ設定や空き容量を確認してください。</p>}
      {data ? <TermProvider key={route} data={data} record={record}>{content()}</TermProvider> : content()}
    </main>
  </>
}


createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)

// Check the active scope on every online page load, including installed PWAs.
import { registerSW } from 'virtual:pwa-register'
registerSW({
  immediate: true,
  onRegisteredSW(_, registration) {
    if (registration?.active && navigator.onLine) {
      registration.update().catch(() => { /* offline: keep the cached build */ })
    }
  },
})
