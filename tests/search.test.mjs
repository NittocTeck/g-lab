import { test } from 'node:test'
import assert from 'node:assert/strict'
import {Search,basic,ast,canonical,estimate,size,compare} from '../src/search.ts'

const rows=[1,2,3,4,5].map(a=>({a,b:a,answer:2*a,test:false})).concat({a:3,b:5,answer:8,test:true})
function run(settings={}){
  const s=new Search(rows,{...basic,...settings})
  s.advance(Infinity)
  return s
}
test('AC keys, precedence, no pruning, identical best',()=>{
  const key=s=>canonical(ast(s))
  assert.equal(key('B+B+A'),key('A+B+B'))
  assert.equal(key('A+B*A'),key('A+A*B'))
  assert.notEqual(key('A+B*A'),key('B+A*A'))
  assert.notEqual(key('A/B'),key('B/A'))
  const a=run(),b=run({dedup:false})
  assert.equal(a.stats.generated,144)
  assert.equal(b.stats.generated,144)
  assert.ok(a.stats.calls<b.stats.calls)
  assert.ok(a.frames.some(f=>f.formula==='B+A*A'&&f.phase===0))
  assert.ok(a.results.some(r=>key(r.formula)===key('B+A*A')))
  assert.deepEqual(a.results.filter(r=>r.accuracy===1).map(t=>t.test.accuracy),[0,1,0])
  for(const m of ['accuracy','mae','mse']){
    const best=s=>s.results.slice().sort((x,y)=>compare(x,y,m,true))[0][m]
    assert.equal(best(a),best(b))
  }
})
test('lazy step history and depth limits',()=>{
  const s=new Search(rows,basic)
  s.advance(0)
  assert.equal(s.stats.calls,0)
  s.advance(5)
  s.advance(0)
  assert.equal(s.stats.calls,rows.length)
  assert.equal(run({fast:true}).stats.generated,1)
  assert.equal(run({dfs:true}).results[1].formula,'A+A+A')
  assert.equal(size(6),599184)
  const opts={...basic,depth:6,advanced:true}
  assert.equal(estimate([opts],10).blocked,false)
  assert.equal(estimate([opts],100).blocked,true)
  assert.equal(estimate([{...basic,depth:5}],1).blocked,true)
})
