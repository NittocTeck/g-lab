import {test} from 'node:test'
import assert from 'node:assert/strict'
import {planFor,homes,expanded,center,distance,cluster,traceFrom,nearest,finalShops,measure} from '../src/clustering.ts'

test('AI-003 uses matching distances, means and coordinate medians',()=>{
  assert.equal(distance([1,2],[5,5],'means'),5)
  assert.equal(distance([1,2],[5,5],'medians'),7)
  assert.deepEqual(center([[1,3],[100,2],[2,1]],'medians'),[2,2])
  assert.deepEqual(center([[1,2],[8,12]],'medians'),[4.5,7])
  assert.equal(nearest([1,2],[[1,1],[1,3]],'means'),0)
  assert.deepEqual(finalShops(homes,2,'means'),[[5/3,2],[11,11]])
  assert.deepEqual(finalShops(homes,2,'medians'),[[2,2],[11,11]])
  assert.equal(measure(homes,[[6,6]],'medians').average,55/6)
  assert.equal(measure(homes,[[2,2],[11,11]],'medians').average,7/6)
})
test('AI-003 trace retains each assignment, two later changes and stable elbow values',()=>{
  for(const method of ['means','medians'])for(let k=1;k<=6;k++){
    const frames=cluster(homes,k,method)
    const last=frames.at(-1)
    assert.equal(last.phase,'done')
    assert.equal(new Set(last.groups).size,k)
    assert.equal(frames.filter(f=>f.phase==='check').length,6)
    assert.deepEqual(frames[2].groups,[0,-1,-1,-1,-1,-1])
    assert.equal(frames[0].shops.length,k)
    assert.ok(last.groups.every((j,i)=>j===nearest(homes[i],last.shops,method)))
  }
  const big=cluster(expanded,2,'means')
  assert.deepEqual(big.flatMap(f=>f.changed),[6,7])
  assert.equal(big.at(-1).round,4)
  const curve=homes.map((_,i)=>measure(homes,finalShops(homes,i+1,'means'),'means').squared.toFixed(2))
  assert.deepEqual(curve,['258.83','6.67','3.67','2.00','1.00','0.00'])
})

test('AI-003 service target uses walking distance on the same twelve homes',()=>{
 const plans=[1,2,3,4,5,6].map(planFor)
 assert.deepEqual(plans.map(p=>p.outside.length),[12,7,6,0,0,0])
 assert.deepEqual(plans.map(p=>p.average.toFixed(2)),['6.83','3.58','2.58','1.33','1.17','1.00'])
 assert.equal(plans[3].wcss.toFixed(2),'18.67')
})

test('AI-003 uses the chosen centers for assignments and convergence',()=>{
  const close=traceFrom(homes,[homes[0],homes[2]],'means')
  assert.deepEqual(close.filter(f=>f.active===5&&f.phase==='assign')[0].groups,[0,0,1,1,1,1])
  assert.deepEqual(close.flatMap(f=>f.changed),[2])
  assert.equal(close.at(-1).round,3)
  const far=traceFrom(homes,[homes[0],homes[5]],'means')
  assert.equal(far.at(-1).round,2)
  assert.deepEqual(far.at(-1).groups,[0,0,0,1,1,1])
  assert.deepEqual(far.at(-1).groups,close.at(-1).groups)
})

test('AI-003 compares the same lower cluster for every ordered pair of points',()=>{
  for(const a of homes)for(const b of homes)if(a!==b){
    for(const method of ['means','medians']){
      const frames=traceFrom(homes,[a,b],method)
      const last=frames.at(-1)
      assert.deepEqual(frames[0].shops,[a,b])
      assert.equal(last.phase,'done')
      assert.deepEqual(last.groups.map(g=>g===last.groups[0]),[true,true,true,false,false,false])
      assert.deepEqual(last.shops[last.groups[0]],method==='means'?[5/3,2]:[2,2])
    }
  }
})
