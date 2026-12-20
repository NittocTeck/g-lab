import { get, update } from 'idb-keyval'
import { useEffect, useState } from 'react'
import { course } from './course'

export interface Reflection {
  date:number
  first:{choice:string;note:string;selected:string[];main:string}
  votes:string[]
  definition:string
}

export interface Progress {
  reflections?: Reflection[]
  reviews?: Record<string, Review>
  days: string[]
  completed: number[]
  attempts: Record<string, { total: number; correct: number }>
}

const empty: Progress = { days: [], completed: [], attempts: {} }
const key = 'g-lab-v1'

function dateKey(date: Date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].join('-')
}

export function streak(days: string[]) {
  const active = new Set(days)
  const current = new Date()
  let count = 0
  if (!active.has(dateKey(current))) current.setDate(current.getDate() - 1)
  while (active.has(dateKey(current))) {
    count++
    current.setDate(current.getDate() - 1)
  }
  return count
}

export function totals(progress: Progress, chapter?: number) {
  let total = 0
  let correct = 0
  for (const [id, score] of Object.entries(progress.attempts)) {
    if (chapter === undefined || id === String(chapter)) {
      total += score.total
      correct += score.correct
    }
  }
  return { total, correct, accuracy: total ? Math.round(correct / total * 100) : '—' }
}

export type Activity = { chapter: number; correct?: boolean; question?: string }
  | { term: string; patch: Pick<Review, 'level' | 'star'> }
  | { term: string; question: string; correct: boolean }

function addActivity(data: Progress, activity: Activity): Progress {
  const reviews = {...data.reviews}
  if ('patch' in activity) {
    reviews[activity.term] = {...reviews[activity.term], ...activity.patch}
    return {...data, reviews}
  }
  const { correct, question } = activity
  if (correct !== undefined && question) {
    const key = 'term' in activity ? activity.term : question
    const prior = reviews[key]
    reviews[key] = {...prior, answers: [...(prior?.answers ?? []), {id: question, correct, date: Date.now()}]}
  }
  const chapter = 'chapter' in activity ? activity.chapter : -1
  const today = dateKey(new Date())
  const next = { ...data, reviews, days: Array.from(new Set([...data.days, today])) }
  if (correct === undefined) {
    next.completed = Array.from(new Set([...data.completed, chapter]))
  } else {
    const prior = data.attempts[chapter] ?? { total: 0, correct: 0 }
    next.attempts = { ...data.attempts, [chapter]: { total: prior.total + 1, correct: prior.correct + Number(correct) } }
  }
  return next
}

export function useProgress() {
  const [data, setData] = useState<Progress>()
  const [unsaved, setUnsaved] = useState(false)
  useEffect(() => {
    let mounted = true
    get<Progress>(key).then(result => {
      if (mounted) setData(result ?? empty)
    }).catch(() => {
      if (mounted) { setUnsaved(true); setData(empty) }
    })
    return () => { mounted = false }
  }, [])

  function record(activity: Activity) {
    setData(previous => addActivity(previous ?? empty, activity))
    update<Progress>(key, previous => addActivity(previous ?? empty, activity)).catch(() => setUnsaved(true))
  }

  async function saveReflection(entry: Reflection) {
    function append(previous:Progress=empty) {
      return {...previous,reflections:[entry,...previous.reflections??[]]}
    }
    await update<Progress>(key,append)
    setData(append)
  }

  const next = course.findIndex((_, index) => !data?.completed.includes(index))
  return { data, unsaved, record, next, saveReflection }
}

export interface Review {
  level?: number
  star?: boolean
  answers?: { id: string; correct: boolean; date: number }[]
}

export function assessment(review: Review) {
  const unique = new Map<string, boolean>()
  const answers = review.answers ?? []
  for (let i = answers.length - 1; i >= 0 && unique.size < 10; i--) {
    const {id, correct} = answers[i]
    if (!unique.has(id)) unique.set(id, correct)
  }
  const total = unique.size
  const correct = [...unique.values()].filter(Boolean).length
  const level = total < 3 ? undefined : Math.floor(correct * 5 / total)
  return {total, correct, level}
}
