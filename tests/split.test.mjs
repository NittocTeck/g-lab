import {test} from 'node:test'
import assert from 'node:assert/strict'
import {defaults,split,part,allocation,readFile} from '../src/dataset.ts'
import {Search,basic} from '../src/search.ts'
test('split rounds reliably and supports old JSON and validation CSV',()=>{
 const c={...defaults,train:60,validation:20}
 const rows=Array.from({length:7},(_,a)=>({a,b:a,answer:a+a,test:false}))
 assert.deepEqual(allocation(7,c),[4,2,1])
 assert.deepEqual(split(rows,c),split(rows,c))
 assert.deepEqual(allocation(100,defaults),[80,0,20])
 const old={config:defaults,name:'a',id:'a',rows}
 const loaded=readFile(JSON.stringify(old),false,old)
 assert.deepEqual(loaded.rows,rows)
 const imported=readFile('A,B,answer,split\n1,1,2,train\n2,3,5,validation\n3,5,8,test',true,old)
 assert.deepEqual(imported.rows.map(part),['train','validation','test'])
 const search=new Search(imported.rows,basic)
 search.advance(Infinity)
 const a=search.results[0]
 assert.deepEqual([a.mae,a.validation.mae,a.test.mae],[0,1,2])
})
