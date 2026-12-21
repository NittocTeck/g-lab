import { test } from 'node:test'
import assert from 'node:assert/strict'
import { boardFor, coord, createExperiment, defaults, epsilonAt, evaluate, limit, oneStep, policy,
  stepLimit, tests, trainTo, updateValue, valid } from '../src/delivery.ts'

const town=boardFor('town'), cliff=boardFor('cliff')
test('AI-004 coordinates, mask, boundaries and numeric example',()=>{
  assert.deepEqual(town.actions[0],[1,3])
  assert.deepEqual(town.actions[4],[1,2])
  assert.deepEqual(town.actions[20],[])
  assert.equal(coord(23),'(4, 5)')
  assert.equal(town.shortest,8)
  assert.equal(cliff.shortest,4)
  const {target,after}=updateValue(80,-1,.9,99,.5)
  assert.ok(Math.abs(target-88.1)<1e-10)
  assert.ok(Math.abs(after-84.05)<1e-10)
  for(const change of [{interval:0},{interval:1.1},{seed:-1},{map:'invalid'},{alpha:0},{gamma:1.1},{epsilonMin:0},{alphaMin:.6}]){
    assert.equal(valid({...defaults,...change}),false)
  }
  assert.equal(epsilonAt(defaults,0),1)
  assert.ok(Math.abs(epsilonAt(defaults,50)-.525)<1e-10)
  assert.equal(epsilonAt(defaults,150),.05)
})

test('AI-004 maximizes over legal actions for Q learning and follows the sampled action for SARSA',()=>{
  const e=createExperiment(defaults)
  const next=policy(town,e.runs[0].q,1,1,defaults.seed,1)
  for (const id of [0,2]){
    const r=e.runs[id]
    r.pending={a:3,explore:true}
    r.q.fill(200,4,8)
    for(const a of town.actions[1])r.q[4+a]=a===next.a?20:99
    oneStep(e,town,id)
    assert.deepEqual(r.pending,next)
    assert.equal(r.last.future,id===0?99:20)
    assert.equal(r.visits[3],1)
    assert.equal(r.last.alpha,.5)
    oneStep(e,town,id)
    assert.equal(r.last.a,next.a)
  }
})

test('AI-004 no future reward at goal, dead end, cliff or cutoff',()=>{
  for(const [map,src,a,reward,outcome] of [
    ['town',23,3,99,'配達成功'],['town',15,1,-101,'行き止まり'],['cliff',11,1,-101,'崖に転落'],['town',0,1,-1,'歩数上限']
  ]){
    const e=createExperiment({...defaults,map}), r=e.runs[2]
    r.path=Array(outcome==='歩数上限'?stepLimit:1).fill(src)
    r.pending={a,explore:false}
    r.last={total:0}
    r.q.fill(80)
    r.visits[4*src+a]=999
    oneStep(e,boardFor(map),2)
    assert.equal(r.last.r,reward)
    assert.equal(r.last.target,reward)
    assert.equal(r.last.outcome,outcome)
    assert.equal(r.last.alpha,.05)
    assert.equal(r.pending,null)
  }
})

test('AI-004 manual steps, switching agents and resuming match batch runs',()=>{
  let e=createExperiment(defaults)
  const other=createExperiment(defaults)
  assert.ok(e.runs[1].q.some(v=>v>0))
  assert.ok(e.runs[1].q.every(v=>v>=0&&v<1))
  assert.deepEqual(e.runs[1].q,e.runs[3].q)
  for(const id of [2,0,3,1,2])oneStep(e,town,id)
  e=JSON.parse(JSON.stringify(e))
  while(e.runs[0].training.n<10)oneStep(e,town,2)
  trainTo(other,town,10)
  assert.deepEqual(e,other)
})

test('AI-004 changing evaluation frequency does not train or shift random choices',()=>{
  const e=createExperiment({...defaults,interval:1}), other=createExperiment(defaults)
  for(const exp of [e,other])trainTo(exp,town,30)
  e.runs.forEach((r,id)=>{
    const frozen=structuredClone(r)
    const result=evaluate(town,r.q,defaults.seed,30)
    assert.equal(result.score.n,tests)
    assert.deepEqual(r,frozen)
    assert.equal(r.reports.length,30)
    assert.deepEqual({...r,reports:r.reports.filter(x=>x.round%10===0)},other.runs[id])
  })
  const more=createExperiment({...defaults,interval:600})
  trainTo(more,town,limit+1)
  assert.deepEqual(more.runs[0].reports.map(x=>x.round),[600,limit])
  const saved=structuredClone(more)
  oneStep(more,town,0)
  assert.deepEqual(more,saved)
})

test('AI-004 reproducible cliff routes with the default seed and zero start',()=>{
  const exp=createExperiment({...defaults,map:'cliff'})
  trainTo(exp,cliff,100)
  for(const [id,distance] of [[0,4],[2,6]]){
    const run=exp.runs[id],report=run.reports.at(-1)
    assert.equal(report.steps,distance*tests)
    assert.equal(report.total,(100-distance)*tests)
    assert.equal(report.wins,tests)
    assert.equal(report.optimal,id===0?tests:0)
    assert.equal(run.sample.length,distance+1)
    assert.equal(run.sample.at(-1),cliff.goal)
  }
})
