import type {Row} from './dataset'

export const example=(a:number,b:number,answer:number):Row=>({a,b,answer,test:false})
export const initial=[1,2,3,4,5].map(n=>example(n,n,n*2))
export const extra=example(2,3,5)
export const pretty=(s:string)=>s.replace('+','＋').replace('-','−').replace('*','×').replace('/','÷')
export const substitute=(s:string,r:Row)=>pretty(s).replaceAll('A',String(r.a)).replaceAll('B',String(r.b))
export const lookupPair=(rows:Row[],a:number,b:number)=>rows.find(r=>r.a===a&&r.b===b)
export const types=['計算型','記憶型','ルールベース型','学習型']
export const letters=['A','B','C','D']
