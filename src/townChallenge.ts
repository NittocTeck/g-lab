import {distance,finalShops,homes,measure,nearest,walkingLimit,type Point} from './clustering.ts'

export type Course='two'|'three'|'free'
export const courses={
  two:{name:'2店舗コース',houses:6,required:2},
  three:{name:'3店舗コース',houses:9,required:3},
  free:{name:'店舗数を自分で決める',houses:9,required:0}
}
export type Challenge={
  course:Course
  points:Point[]
  mine:Point[]
  best:Record<number,Point[]>
  unlocked:boolean
}
export const challengeKey='glab-town-challenge-v1'
const grid:Point[]=Array.from({length:144},(_,i)=>[i%12+1,Math.floor(i/12)+1])
const interior=grid.filter(p=>p.every(n=>n>=2&&n<=11))
const addresses=(points:Point[])=>points.map(p=>p.join(',')).sort().join(';')
function shuffle(points:Point[],random:()=>number){
  const result=points.slice()
  for(let i=result.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1))
    const temp=result[i];result[i]=result[j];result[j]=temp
  }
  return result
}

// Each anchor is itself a house. Two anchors more than 4 km apart cannot
// both be within a single store's 2 km walking radius.
export function generateTown(course:Course,previous:Point[]=[],random=Math.random):Point[]{
  const {required,houses}=courses[course]
  const k=required||(random()<.5?2:3)
  const avoid=[addresses(previous),addresses(homes)]
  for(let attempt=0;attempt<32;attempt++){
    const anchors:Point[]=[]
    for(const point of shuffle(interior,random)){
      if(anchors.every(a=>distance(a,point,'medians')>=7))anchors.push(point)
      if(anchors.length===k)break
    }
    if(anchors.length!==k)continue
    const points=anchors.flatMap((a,i)=>{
      const nearby=grid.filter(p=>{
        const d=distance(p,a,'medians')
        return d>0&&d<=walkingLimit
      })
      const size=Math.floor(houses/k)+(i<houses%k?1:0)
      return [a,...shuffle(nearby,random).slice(0,size-1)]
    })
    if(avoid.includes(addresses(points)))continue
    const shops=finalShops(points,k,'medians')
    if(points.some(p=>distance(p,shops[nearest(p,shops,'medians')],'medians')>walkingLimit))continue
    return points
  }
  // Two distinct layouts guarantee a fresh town even for a constant random source.
  const fallback=(y:number)=>[[2,y],[11,11],[11,2]].slice(0,k).flatMap(([a,b],i)=>{
    const block:Point[]=[[a,b],[a+1,b],[a,b+1],[a-1,b],[a,b-1]]
    return block.slice(0,Math.floor(houses/k)+(i<houses%k?1:0))
  })
  const points=fallback(2)
  return avoid.includes(addresses(points))?fallback(5):points
}

export function newChallenge(course:Course,previous?:Challenge):Challenge{
  return {course,points:generateTown(course,previous?.points),mine:[],best:{},unlocked:previous?.unlocked??false}
}
export function roadAverage(points:Point[],shops:Point[]){
  return measure(points,shops,'medians').average
}
export function placeShops(town:Challenge,mine:Point[]):Challenge{
  const best=town.best[mine.length]
  if(!mine.length||best&&roadAverage(town.points,best)<=roadAverage(town.points,mine))return {...town,mine}
  return {...town,mine,best:{...town.best,[mine.length]:mine}}
}

function validPoints(list:Point[],count:number){
  return Array.isArray(list)&&list.length===count&&list.every(p=>Array.isArray(p)&&p.length===2&&
    p.every(n=>Number.isInteger(n)&&n>=1&&n<=12))&&new Set(list.map(p=>p.join(','))).size===count
}
export function loadChallenge():Challenge{
  try{
    const t:Challenge=JSON.parse(localStorage.getItem(challengeKey)??'null')
    if(t&&Object.hasOwn(courses,t.course)&&typeof t.unlocked==='boolean'&&(t.unlocked||t.course==='two')){
      const {required,houses}=courses[t.course]
      const cap=required||6
      if(validPoints(t.points,houses)&&t.mine.length<=cap&&validPoints(t.mine,t.mine.length)&&
        Object.entries(t.best).every(([n,list])=>+n>=1&&+n<=cap&&validPoints(list,+n))&&
        (!t.mine.length||t.best[t.mine.length]))return t
    }
  }catch{/* A blocked or damaged store should not prevent a new experiment. */}
  return newChallenge('two')
}
