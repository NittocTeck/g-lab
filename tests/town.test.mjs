import {test} from 'node:test'
import assert from 'node:assert/strict'
import {generateTown,placeShops,newChallenge,roadAverage} from '../src/townChallenge.ts'
import {homes,finalShops,nearest,distance,walkingLimit} from '../src/clustering.ts'

const layout=points=>points.map(p=>p.join(',')).sort().join(';')
const covers=(houses,shops)=>houses.every(p=>distance(p,shops[nearest(p,shops,'medians')],'medians')<=walkingLimit)
test('town generator draws fresh, reachable neighborhoods with a matching lower bound',()=>{
  let seed=747
  const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/2**32)
  for(const mode of ['two','three','free']){
    const counts=new Set()
    let previous=homes
    const seen=new Set()
    for(let i=0;i<300;i++){
      const points=generateTown(mode,previous,random)
      assert.equal(points.length,mode==='two'?6:9)
      assert.equal(new Set(points.map(String)).size,points.length)
      assert.notEqual(layout(points),layout(homes))
      assert.notEqual(layout(points),layout(previous))
      seen.add(layout(points))
      assert.ok(points.flat().every(x=>Number.isInteger(x)&&x>=1&&x<=12))
      // A triple farther than 4 km apart proves two stores cannot cover everyone.
      const separated=arr=>arr.every((x,i)=>arr.slice(i+1).every(y=>distance(x,y,'medians')>4))
      const three=points.some(x=>points.some(y=>points.some(z=>separated([x,y,z]))))
      const k=three?3:2
      assert.ok(points.some(x=>points.some(y=>separated([x,y]))))
      counts.add(k)
      assert.ok(covers(points,finalShops(points,k,'medians')))
      previous=points
    }
    assert.ok(seen.size>290)
    assert.deepEqual([...counts].sort(),mode==='free'?[2,3]:mode==='two'?[2]:[3])
  }
})
test('a repeated random value cannot stall generation or repeat the last layout',()=>{
  for(const mode of ['two','three','free']){
    let last=[]
    for(let i=0;i<5;i++){
      const points=generateTown(mode,last,()=>0)
      assert.notEqual(layout(points),layout(last))
      assert.ok(covers(points,finalShops(points,mode==='three'?3:2,'medians')))
      last=points
    }
  }
})
test('best placements are scoped to a single town and store count',()=>{
  const t=newChallenge('two')
  const best=finalShops(t.points,2,'medians')
  const worse=[[1,1],[1,2]]
  const saved=placeShops(placeShops(placeShops(t,best),worse),[[1,1]])
  assert.ok(roadAverage(t.points,worse)>roadAverage(t.points,best))
  assert.deepEqual(saved.best,{1:[[1,1]],2:best})
  const fresh=newChallenge('three',{...saved,unlocked:true})
  assert.ok(fresh.unlocked)
  assert.deepEqual(fresh.mine,[])
  assert.deepEqual(fresh.best,{})
})
